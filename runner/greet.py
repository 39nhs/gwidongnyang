"""The spoken credit before every song: who wrote it, which instruments ask for credit (CC BY), and whose voice this is.
VOICEVOX speaks Japanese only, so the Korean sentence is spelled in kana with words it can pronounce; the page shows the sentence and the full credits as text.
A sentence is spoken once and kept in web/voice/, so a computer without VOICEVOX still has the usual ones.   python runner/greet.py   makes them all."""
import hashlib, io, json, os, subprocess, sys, urllib.parse, urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
VOICES = ROOT / "web" / "voice"
ENGINE = os.environ.get("VOICEVOX_URL", "http://127.0.0.1:50021")
VOICE = {"credit": "VOICEVOX:四国めたん", "ko": "시코쿠 메탄", "kana": "シコクメタン、イエヨ", "speaker": 2}
GAP = 1.4                                                    # silence between the voice and the first note
MODELS = {"claude": ("클로드가", "クロドゥガ"), "gemini": ("제미나이가", "ジェミナイガ"), "gpt": ("지피티가", "ジピティガ")}
# CC BY asks for the name of the work, so the voice says it: (what the page shows, what VOICEVOX reads, where the recordings come from, the licence)
PARTS = {"piano": ("피아노는 Salamander Grand Piano", "ピアノヌン、サラマンド、グレンドゥピアノ", "https://archive.org/details/SalamanderGrandPianoV3", "https://creativecommons.org/licenses/by/3.0/"),
         "drums": ("드럼은 MuldjordKit", "ドゥロムン、ムルヨルドゥ、キッ", "https://github.com/freepats/muldjordkit", "https://creativecommons.org/licenses/by/4.0/")}


def words(model, instruments):
    """(what the page shows, what VOICEVOX reads)."""
    who = next((v for k, v in MODELS.items() if k in model.lower()), ("인공지능이", "インゴンジヌンイ"))
    pack = json.loads((ROOT / "web" / "instruments" / "pack.json").read_text("utf-8"))
    by = [i for i in PARTS if i in instruments and "CC BY" in pack[i]["credit"]]
    if by:
        ko, kana = ", ".join(PARTS[i][0] for i in by) + ", CC BY 악기예요", "、".join(PARTS[i][1] for i in by) + "、シシバイ、アッキエヨ"
    else:
        ko, kana = "녹음한 악기로 연주했어요", "ノグマン、アッキロ、ヨンジュヘッソヨ"
    return f"이 노래는 {who[0]} 만들었어요. {ko}. 저는 {VOICE['ko']}이에요.", f"イ、ノレヌン、{who[1]}、マンドゥロッソヨ。{kana}。チョヌン、{VOICE['kana']}。"


def ask(path, query, body=None):
    request = urllib.request.Request(f"{ENGINE}{path}?{urllib.parse.urlencode(query)}", data=json.dumps(body).encode() if body else b"", headers={"content-type": "application/json"})
    return urllib.request.urlopen(request, timeout=60).read()


def speak(kana):
    """The sentence as an MP3 in web/voice/, or None when it is new and VOICEVOX is not running."""
    path = VOICES / f"{hashlib.sha256(json.dumps([kana, VOICE['speaker']]).encode()).hexdigest()[:12]}.mp3"
    if not path.exists():
        try:
            query = json.loads(ask("/audio_query", {"text": kana, "speaker": VOICE["speaker"]}))
            query |= {"speedScale": 1.0, "pauseLengthScale": .35, "outputSamplingRate": 44100, "outputStereo": True, "prePhonemeLength": .1, "postPhonemeLength": .1}
            wav = ask("/synthesis", {"speaker": VOICE["speaker"]}, query)
        except OSError:
            return None
        VOICES.mkdir(parents=True, exist_ok=True)
        subprocess.run([ffmpeg(), "-v", "error", "-y", "-i", "-", "-af", "loudnorm=I=-18:TP=-2", "-ar", "44100", "-b:a", "128k", str(path)], input=wav, check=True)
    return path


def ffmpeg():
    import imageio_ffmpeg
    return imageio_ffmpeg.get_ffmpeg_exe()


def credits(instruments):
    pack = json.loads((ROOT / "web" / "instruments" / "pack.json").read_text("utf-8"))
    return list(dict.fromkeys(pack[i]["credit"] for i in instruments if i in pack))


def tag(instruments):
    """The credits for the file itself: a page can link, a file has to carry the addresses and say what was changed."""
    pack = json.loads((ROOT / "web" / "instruments" / "pack.json").read_text("utf-8"))
    links = {pack[i]["credit"]: f"{pack[i]['credit']} {PARTS[i][2]} {PARTS[i][3]}" for i in PARTS if "CC BY" in pack[i]["credit"]}
    return "; ".join([links.get(c, c) for c in credits(instruments)] + ["악기는 mp3로 줄이고 음역마다 골라 묶어 썼습니다"])


def publish(wav, mp3, title, model, instruments):
    """Voice, a pause, then the song, in one MP3, so the credit travels with the file. Says what the page needs to line its picture up."""
    text, kana = words(model, instruments)
    voice, tags = speak(kana), ["-metadata", f"title={title}", "-metadata", f"artist=귀동냥, {model}", "-metadata", f"comment={tag(instruments)}; {VOICE['credit']}"]
    if not voice:
        subprocess.run([ffmpeg(), "-v", "error", "-y", "-i", str(wav), *tags[:-1], f"comment={tag(instruments)}", "-b:a", "192k", str(mp3)], check=True)
        return {"lead": 0, "greeting": "", "credits": credits(instruments)}
    raw = subprocess.run([ffmpeg(), "-v", "error", "-i", str(voice), "-f", "s16le", "-ac", "2", "-ar", "44100", "-"], capture_output=True, check=True).stdout
    lead = len(raw) / 176400 + GAP
    subprocess.run([ffmpeg(), "-v", "error", "-y", "-i", str(voice), "-i", str(wav), "-filter_complex",
                    f"[0:a]aresample=44100,aformat=channel_layouts=stereo,apad=pad_dur={GAP}[v];[1:a]aresample=44100,aformat=channel_layouts=stereo[s];[v][s]concat=n=2:v=0:a=1[o]",
                    "-map", "[o]", *tags, "-b:a", "192k", str(mp3)], check=True)
    return {"lead": round(lead, 3), "greeting": text, "credits": credits(instruments) + [VOICE["credit"]]}


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    for model in MODELS:
        for used in ((), ("piano",), ("drums",), ("piano", "drums")):
            text, kana = words(model, used)
            print(speak(kana), text)
