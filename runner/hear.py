"""The second pair of ears: a model that can really listen to a file says how the song came out.
python runner/hear.py song.wav order.md > notes.json      ({"ok": true, "model": ..., "notes": {...}})
Uses the first "listen" route in routes.json that can be called here. Without one, the engine's own measurements are all there is."""
import json, os, re, shutil, subprocess, sys, tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
ASK = """Open the audio file {name} in the current folder with your file viewing tool and listen to all of it. Do not run programs, do not search the web, do not write files.
It is a new song, written to this order (Korean):
---
{order}
---
You are a strict producer. Judge only what you hear. Answer with one JSON object and nothing else, texts in Korean:
{{"heard": ["mm:ss 무엇이 들리는지" x4-8, in time order], "instruments": ["들리는 악기"], "good": ["잘된 점" x1-3],
"fix": [{{"at": "mm:ss-mm:ss", "problem": "귀에 거슬리거나 약한 점", "change": "작곡가가 바꿀 것 한 가지"}} x2-6, 가장 중요한 것부터],
"likes_kept": "좋아함 주문을 지켰는지 한 문장", "dislikes_avoided": "싫어함 주문을 피했는지 한 문장", "score": 0-10}}
If you could not actually hear the file, answer {{"heard": []}}."""


def routes(role):
    return json.loads((ROOT / "runner" / "routes.json").read_text("utf-8"))[role]


def find(program):
    path = shutil.which(program) or os.path.expandvars(program)
    return path if Path(path).exists() else None


def hear(wav, order=""):
    for route in routes("listen"):
        exe = find(route["run"][0])
        if route.get("off") or not exe:
            continue
        with tempfile.TemporaryDirectory(prefix="gwidongnyang-ear-", ignore_cleanup_errors=True) as folder:
            name = "song.mp3"                              # small enough to send, no title in the file name to lean on
            import imageio_ffmpeg
            subprocess.run([imageio_ffmpeg.get_ffmpeg_exe(), "-v", "error", "-i", str(Path(wav).resolve()), "-b:a", "192k", str(Path(folder) / name)], check=True)
            ask = ASK.format(name=name, order=order.split("## 6.")[0])
            done = subprocess.run([exe] + [a.replace("{prompt}", ask) for a in route["run"][1:]], cwd=folder, capture_output=True, text=True, encoding="utf-8", timeout=420, stdin=subprocess.DEVNULL)
        text = done.stdout
        try:
            text = json.loads(text).get("response", text)
        except ValueError:
            pass
        found = re.search(r"\{.*\}", text, re.S)
        try:
            notes = json.loads(found.group(0)) if found else {}
        except ValueError:
            notes = {}
        if notes.get("heard"):
            return {"ok": True, "model": route["name"], "notes": notes}
        print(f"{route['name']}: 듣지 못함 {(done.stderr or text)[-300:]}", file=sys.stderr)
    return {"ok": False}


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    print(json.dumps(hear(sys.argv[1], Path(sys.argv[2]).read_text("utf-8") if len(sys.argv) > 2 else ""), ensure_ascii=False, indent=1))
