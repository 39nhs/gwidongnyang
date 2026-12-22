"""The demo video: while a song plays, the page shows what was asked and which model wrote it.
python scripts/video.py plan.json out.mp4 [--from s --to s]     Needs Pillow, NumPy, imageio-ffmpeg and a Korean and a Japanese font.
plan.json: {"scenes": [{"kind": "text|screen|song|old|edit", "seconds": …, "audio": file, "at": s, …}]}"""
import argparse, json, re, subprocess, sys
from concurrent.futures import ProcessPoolExecutor
from functools import lru_cache
from pathlib import Path
import imageio_ffmpeg
import numpy as np
from PIL import Image, ImageDraw, ImageFont

W, H, FPS, SR = 1920, 1080, 24, 44100
FF = imageio_ffmpeg.get_ffmpeg_exe()
NIGHT, PAPER, INK, SOFT, PINE, BARLEY, MIST = "#17302b", "#f2f5f1", "#1c2e2a", "#4d605a", "#1f6656", "#f1dc9c", "#b4c6bf"
COLORS = {"violin": "#f2c46d", "flute": "#f6dba6", "violins": "#d9a95b", "piano": "#eef3ef", "guitar-clean": "#8fc7b5", "harp": "#bcdcb6", "cellos": "#b98f5a", "bass-finger": "#5f9c8c", "drums": "#7d8b86"}
NAMES = {"piano": "피아노", "guitar-clean": "기타", "bass-finger": "베이스", "violin": "바이올린", "violins": "바이올린 합주", "cellos": "첼로 합주", "flute": "플루트", "harp": "하프", "drums": "드럼"}


@lru_cache(64)
def font(size, bold=True, japanese=False):
    if japanese:
        return ImageFont.truetype("C:/Windows/Fonts/YuGothB.ttc" if bold else "C:/Windows/Fonts/YuGothM.ttc", size)
    f = ImageFont.truetype("C:/Windows/Fonts/NotoSansKR-VF.ttf", size)
    f.set_variation_by_axes([700 if bold else 450])
    return f


def runs(text):
    """Pieces of one script each: kana and kanji need the Japanese font."""
    return [(m.group(0), bool(re.match(r"[\u3040-\u30ff\u4e00-\u9fff々ー]", m.group(0)))) for m in re.finditer(r"[\u3040-\u30ff\u4e00-\u9fff々ー]+|[^\u3040-\u30ff\u4e00-\u9fff々ー]+", text)]


def width(d, text, size, bold):
    return sum(d.textlength(t, font(size, bold, ja)) for t, ja in runs(text))


def put(d, xy, text, fill, size, bold=True, right=False):
    x, y = xy
    if right:
        x -= width(d, text, size, bold)
    for t, ja in runs(text):
        f = font(size, bold, ja)
        d.text((x, y + size * 1.15), t, fill, f, anchor="ls")
        x += d.textlength(t, f)


def wrap(d, text, size, bold, room):
    out = []
    for part in text.split("\n"):
        row = ""
        for word in part.split(" "):
            if row and width(d, f"{row} {word}", size, bold) > room:
                out.append(row)
                row = word
            else:
                row = f"{row} {word}" if row else word
        out.append(row)
    return out


def paragraph(d, x, y, text, fill, size, bold, room, lead=1.5):
    for row in wrap(d, text, size, bold, room):
        put(d, (x, y), row, fill, size, bold)
        y += size * lead
    return y


def notes(song, w, h):
    px, tuned = 1, [n[2] for t in song["tracks"] if t["instrument"] != "drums" for n in t["notes"]]
    lo, hi, floor = min(tuned) - 2, max(tuned) + 2, h - 46
    p = Image.new("RGB", (w, h), "#1d3a34")
    d = ImageDraw.Draw(p)
    for t in reversed(song["tracks"]):
        for a, b, k in t["notes"]:
            x, y = a / song["seconds"] * w, floor - (k - lo) / (hi - lo) * (floor - 24)
            if t["instrument"] == "drums":
                d.rectangle([x, floor + 8 + k * 7 % 5 * 6, x + 2, floor + 12 + k * 7 % 5 * 6], COLORS["drums"])
            else:
                d.rectangle([x, y, max(x + 2, b / song["seconds"] * w - 1), y + 5], COLORS.get(t["instrument"], "#ffffff"))
    return p


def wave(path, w, h, at, seconds):
    raw = subprocess.run([FF, "-v", "error", "-i", path, "-ac", "1", "-ar", "8000", "-f", "f32le", "-"], capture_output=True, check=True).stdout
    a = np.abs(np.frombuffer(raw, "<f4"))
    n = w // 6
    bars = np.array([np.sqrt((c ** 2).mean()) for c in np.array_split(a, n)])
    bars /= bars.max()
    p = Image.new("RGB", (w, h), "#1d3a34")
    d, total = ImageDraw.Draw(p), len(a) / 8000
    for i, b in enumerate(bars):
        inside = at <= i / n * total <= at + seconds
        d.rectangle([i * 6, h / 2 - b * h * .42, i * 6 + 3, h / 2 + b * h * .42], "#f2c46d" if inside else "#4f7a6f")
    return p, total


class Scene:
    def __init__(self, s):
        self.s = s
        self.base = getattr(self, s["kind"])(s)

    def text(self, s):
        p = Image.new("RGB", (W, H), PAPER)
        d = ImageDraw.Draw(p)
        y = s.get("top", 250)
        for i, row in enumerate(s["title"].split("\n")):
            if i == s.get("mark", -1):
                d.rectangle([160, y + 78, 160 + width(d, row, 92, True), y + 122], BARLEY)
            put(d, (160, y), row, INK, 92)
            y += 132
        y += 34
        for row in s.get("rows", []):
            y = paragraph(d, 160, y, row, SOFT, 40, False, 1560, 1.55) + 8
        put(d, (160, 980), "귀동냥", PINE, 40)
        put(d, (1760, 984), s.get("source", "출처: GenRank.com"), SOFT, 30, False, True)
        return p

    def screen(self, s):
        self.shots = json.loads((Path(s["folder"]) / "shots.json").read_text("utf-8"))["shots"]
        self.seen = None

    def song(self, s):
        song = self.data = json.loads(Path(s["song"]).read_text("utf-8"))
        p = Image.new("RGB", (W, H), NIGHT)
        d = ImageDraw.Draw(p)
        put(d, (80, 48), song["title"], "#ffffff", 60)
        put(d, (80, 138), f"작곡 {song['model']}   듣고 평가 {song['listener']}   연주 notewright", MIST, 30, False)
        fast = song["bpm"] >= 200          # the engine counts eighths there, as on the site
        pace = song.get("pace") or round(song["bpm"] / (1 if not fast else 2 if song["meter"] % 3 else 3))
        put(d, (1840, 66), f"{pace} BPM   {'8분의 ' if fast else ''}{song['meter']}박   {s.get('key', song['key'])}", MIST, 34, False, True)
        if s.get("form"):
            put(d, (1840, 134), "형식: " + song["form"], BARLEY, 34, True, True)
        self.top, self.high = (560, 280) if s.get("said") else (250, 520)
        self.sheet = None
        if s.get("said"):
            put(d, (80, 204), "사이트에 이 한마디만 적으면 나옵니다", BARLEY, 34)
            put(d, (1840, 210), "노래 앞에 AI 표기와 악기 출처 음성 워터마크", MIST, 26, False, True)
            d.rectangle([80, 262, 1840, 524], PAPER)
            size, rows = 66, []
            while not rows or len(rows) > 2:
                size, rows = size - 2, wrap(d, f"“{s['said']}”", size - 2, True, 1640)
            y = 393 - len(rows) * size * .75
            for row in rows:
                put(d, (140, y), row, INK, size)
                y += size * 1.45
        else:
            self.order(s, d)
        left, wide = (80, 1760) if s.get("said") else (890, 970)
        self.left, self.wide = left, wide
        p.paste(notes(song, wide, self.high), (left, self.top))
        x, y = left, self.top + self.high + 14
        for i in dict.fromkeys(t["instrument"] for t in song["tracks"]):
            d.rectangle([x, y + 18, x + 22, y + 26], COLORS[i])
            put(d, (x + 28, y), NAMES[i], MIST, 21, False)
            x += 42 + width(d, NAMES[i], 21, False)
        put(d, (80, 1024), "소리 출처: " + ", ".join(c.split(",")[0] + (" (" + c.split("(")[-1] if "(" in c else "") for c in song["credits"]), MIST, 22, False)
        return p

    def order(self, s, d):
        rows, sheet = [], ImageDraw.Draw(Image.new("RGB", (1, 1)))
        for line in s["order"].split("\n"):
            head = line.startswith("#")
            rows += [(r, head) for r in wrap(sheet, line.lstrip("# "), 27, head, 690)] if line.strip() else [("", False)]
        self.sheet = Image.new("RGB", (790, max(700, len(rows) * 44 + 60)), PAPER)
        e = ImageDraw.Draw(self.sheet)
        for i, (r, head) in enumerate(rows):
            put(e, (50, 24 + i * 44), r, INK if head else "#2f423d", 27, head)
        put(d, (80, 196), s.get("label", "작곡가에게 실제로 보낸 주문서 (발췌)"), BARLEY, 28)

    def old(self, s):
        p = Image.new("RGB", (W, H), NIGHT)
        d = ImageDraw.Draw(p)
        put(d, (80, 60), s["title"], "#ffffff", 72)
        put(d, (80, 166), f"작곡 {s['model']}", MIST, 32, False)
        put(d, (80, 252), s.get("label", "그때 한 말 그대로"), BARLEY, 34)
        d.rectangle([80, 326, 1840, 326 + 210], PAPER)
        size, rows = 60, []
        while not rows or len(rows) > 2:
            size, rows = size - 2, wrap(d, f"“{s['said']}”", size - 2, True, 1640)
        y = 431 - len(rows) * size * .75
        for row in rows:
            put(d, (140, y), row, INK, size)
            y += size * 1.45
        picture, self.total = wave(s["audio"], 1760, 320, s["at"], s["seconds"])
        p.paste(picture, (80, 600))
        put(d, (80, 950), s["credit"], MIST, 26, False)
        put(d, (80, 1000), s.get("foot", "이 사이트를 만들기 전에, 취향과 레퍼런스를 말로 주고 만든 곡"), MIST, 26, False)
        return p

    def edit(self, s):
        """One phrase of a song up close: played as it came, then again after some of its notes were moved."""
        self.data = song = json.loads(Path(s["song"]).read_text("utf-8"))
        p = Image.new("RGB", (W, H), NIGHT)
        d = ImageDraw.Draw(p)
        put(d, (80, 60), "음 하나까지 직접 고칠 수 있습니다", "#ffffff", 64)
        put(d, (80, 160), "처음부터 악보로 쓴 노래라, 소리와 함께 MIDI와 악보가 나옵니다", MIST, 34, False)
        d.rectangle([80, 330, 1840, 830], "#1d3a34")
        put(d, (80, 868), "MIDI: 작곡 프로그램에서 열기     악보(MusicXML): MuseScore 같은 악보 프로그램에서 열기", "#ffffff", 32)
        put(d, (80, 926), "Claude Code에 notewright 플러그인을 설치하면 “후렴 바이올린을 더 높게”처럼 말로도 고칩니다", MIST, 30, False)
        put(d, (80, 1000), f"예시: {song['title']}의 첫 후렴, 바이올린 줄", MIST, 26, False)
        self.notes = [n for t in song["tracks"] if t["instrument"] == s["instrument"] for n in t["notes"] if s["at"] - .05 <= n[0] < s["at"] + s["play"] - .05]
        return p

    def frame(self, t):
        s = self.s
        if s["kind"] == "edit":
            p = self.base.copy()
            d = ImageDraw.Draw(p)
            play, gap = s["play"], s["gap"]
            done = min(1, max(0, (t - play) / (gap * .7)))          # the notes slide during the pause
            done = done * done * (3 - 2 * done)
            put(d, (80, 262), "받은 그대로" if t < play else "음 여섯 개를 한 옥타브 위로 옮깁니다" if t < play + gap else "같은 악기로 다시 연주한 고친 노래", BARLEY, 36)
            low = min(n[2] for n in self.notes) - 3
            high = max(n[2] for n in self.notes) + 14
            for a, b, k in self.notes:
                moved = s["from"] < a < s["to"]
                k += 12 * done * moved
                x, y = 80 + (a - s["at"]) / play * 1760, 810 - (k - low) / (high - low) * 460
                d.rounded_rectangle([x + 2, y - 12, min(1838, 80 + (b - s["at"]) / play * 1760 - 2), y + 12], 5, "#f2c46d" if moved and done > 0 else "#d5e3dc")
            now = t if t < play else t - play - gap
            if 0 <= now <= play:
                x = 80 + now / play * 1760
                d.rectangle([x, 330, x + 3, 830], "#ffffff")
            return p
        if s["kind"] == "screen":
            name = [f for a, f in self.shots if a <= t * s.get("speed", 1)][-1]
            if name != self.seen:
                self.seen, self.base = name, Image.open(Path(s["folder"]) / name).convert("RGB").resize((W, H))
                if s.get("caption"):
                    d = ImageDraw.Draw(self.base)
                    d.rectangle([0, H - 84, W, H], NIGHT)
                    put(d, (60, H - 72), s["caption"], "#ffffff", 34, False)
            return self.base
        if s["kind"] == "text":
            return self.base
        p = self.base.copy()
        d = ImageDraw.Draw(p)
        if s["kind"] == "old":
            x = 80 + (s["at"] + t) / self.total * 1760
            d.rectangle([x, 600, x + 3, 920], "#ffffff")
            return p
        greet, song = s.get("greet", 0), self.data
        if self.sheet:
            roll = min(max(0, t - s.get("hold", 4)) * s.get("roll", 40), max(0, self.sheet.height - 700))
            p.paste(self.sheet.crop((0, int(roll), 790, int(roll) + 700)), (80, 250))
        at = s["at"] + max(0, t - greet)
        x = self.left + at / song["seconds"] * self.wide
        d.rectangle([x, self.top, x + 3, self.top + self.high], "#ffffff")
        y = self.top + self.high + 62
        if t < greet and s.get("said"):          # the spoken credit takes the big box until the music starts
            d.rectangle([80, 196, 1840, 258], NIGHT)
            put(d, (80, 204), "노래 앞에는 음성 워터마크가 붙습니다", BARLEY, 34)
            d.rectangle([80, 262, 1840, 524], PAPER)
            for i, (line, what) in enumerate(zip(re.findall(r"[^.]+\.", song["greeting"]), ("AI가 만들었다는 표기", "CC BY 악기 이름", "목소리 출처: VOICEVOX"))):
                put(d, (120, 286 + i * 78), f"“{line.strip()}”", INK, 40)
                put(d, (1800, 292 + i * 78), what, PINE, 30, True, True)
            put(d, (self.left, y), "AI 표기는 모든 곡에, 악기 표시는 그런 악기를 쓴 곡에 붙습니다", BARLEY, 26)
            put(d, (self.left, y + 40), "내려받은 MP3에도 들어 있고, 파일 정보에 만든 사람과 원본 주소까지 적습니다", "#ffffff", 28, False)
        elif t >= greet and s.get("fixes"):
            f = s["fixes"][min(len(s["fixes"]) - 1, int((t - greet) / ((s["seconds"] - greet) / len(s["fixes"]))))]
            put(d, (self.left, y), f"나머지는 AI가 맡습니다: {song['listener'].split()[0]}가 듣고 짚은 것을 {song['model'].split()[0]}가 고친 곳", BARLEY, 26)
            paragraph(d, self.left, y + 40, f, "#ffffff", 28, False, self.wide)
        return p


def part(job):
    plan, a, b, out = job
    pipe = subprocess.Popen([FF, "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-", "-c:v", "libx264", "-preset", "veryfast", "-crf", "19", "-threads", "2", "-pix_fmt", "yuv420p", out], stdin=subprocess.PIPE)
    start = 0
    for s in plan:
        n = round(s["seconds"] * FPS)
        if start + n > a and start < b:
            scene, last = Scene(s), None
            for i in range(max(0, a - start), min(n, b - start)):
                f = np.asarray(scene.frame(i / FPS))
                edge = min(1, (i + 1) / 8, (n - i) / 8)
                pipe.stdin.write((f * edge).astype("u1").tobytes() if edge < 1 else f.tobytes())
        start += n
    pipe.stdin.close()
    pipe.wait()
    return out


def sound(plan, out):
    total = np.zeros((round(sum(round(s["seconds"] * FPS) / FPS for s in plan) * SR) + SR, 2), "f4")
    at = 0
    for s in plan:
        n = round(s["seconds"] * FPS) / FPS
        for path, begin, offset, seconds, gain in s.get("sound", []):
            raw = subprocess.run([FF, "-v", "error", "-ss", str(begin), "-i", path, "-t", str(seconds), "-ac", "2", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True, check=True).stdout
            a = np.frombuffer(raw, "<f4").reshape(-1, 2) * 10 ** (gain / 20)
            f = min(len(a) // 2, int(.5 * SR))
            a = a.copy()
            a[:f // 4] *= np.linspace(0, 1, f // 4)[:, None]
            a[-f:] *= np.linspace(1, 0, f)[:, None]
            i = round((at + offset) * SR)
            total[i:i + len(a)] += a[:len(total) - i]
        at += n
    total = total[:round(at * SR)]
    subprocess.run([FF, "-v", "error", "-y", "-f", "f32le", "-ac", "2", "-ar", str(SR), "-i", "-", "-af", "alimiter=limit=0.89:level=false", "-c:a", "pcm_s16le", out], input=total.tobytes(), check=True)


if __name__ == "__main__":
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("plan"), p.add_argument("out"), p.add_argument("--still", type=float, action="append", help="only save the picture at this second")
    a = p.parse_args()
    plan = json.loads(Path(a.plan).read_text("utf-8"))["scenes"]
    if a.still:
        for t in a.still:
            start = 0
            for s in plan:
                if start <= t < start + s["seconds"]:
                    Scene(s).frame(t - start).save(f"{a.out}-{t:g}.png")
                start += s["seconds"]
        sys.exit()
    frames, workers = sum(round(s["seconds"] * FPS) for s in plan), 6
    cuts = [round(i * frames / workers) for i in range(workers + 1)]
    with ProcessPoolExecutor(workers) as pool:
        parts = list(pool.map(part, [(plan, x, y, f"{a.out}.{i}.mp4") for i, (x, y) in enumerate(zip(cuts, cuts[1:]))]))
    sound(plan, a.out + ".wav")
    Path(a.out + ".txt").write_text("".join(f"file '{Path(x).name}'\n" for x in parts), encoding="utf-8")
    subprocess.run([FF, "-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", a.out + ".txt", "-i", a.out + ".wav", "-c:v", "copy", "-c:a", "aac", "-b:a", "256k", "-movflags", "+faststart", "-shortest", a.out], check=True)
    for x in [*parts, a.out + ".txt", a.out + ".wav"]:
        Path(x).unlink()
    print(a.out, round(frames / FPS, 1), "s")
