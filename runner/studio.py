"""The studio: Claude writes the song, notewright plays it, Gemini listens, Claude revises. One request in, one finished song out.
python runner/studio.py "비 그친 뒤 자전거 타고 나가는 느낌" --reference "루시" [--file song.mp3]     → work/jobs/<id>/

Which model does what is runner/routes.json, best first; a route that cannot be called here is skipped. Nobody is asked to copy anything."""
import argparse, json, os, re, secrets, shutil, subprocess, sys, tempfile, time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "runner"))
import brief, greet, hear, measure, play  # noqa: E402

JOBS = Path(os.environ.get("GWIDONGNYANG_JOBS") or ROOT / "work" / "jobs")


class Refused(Exception):
    """No route could write this song; the text is safe to show."""


def ask_anthropic(route, prompt):
    import anthropic
    client = anthropic.Anthropic()                         # the key or sign-in of this computer; never sent to the page
    messages = [{"role": "user", "content": prompt}]
    for _ in range(6):
        with client.beta.messages.stream(
                model=route["model"], max_tokens=64000, messages=messages, output_config={"effort": route.get("effort", "xhigh")},
                betas=["server-side-fallback-2026-07-01"], fallbacks="default",
                tools=[{"type": "web_search_20260318", "name": "web_search", "max_uses": 8}, {"type": "web_fetch_20260318", "name": "web_fetch", "max_uses": 8}]) as stream:
            message = stream.get_final_message()
        if message.stop_reason == "pause_turn":            # a long search: hand the turn back as it is
            messages = messages + [{"role": "assistant", "content": message.content}]
            continue
        if message.stop_reason != "end_turn":
            raise RuntimeError(f"stop_reason {message.stop_reason}")
        return "".join(b.text for b in message.content if b.type == "text")
    raise RuntimeError("the search did not end")


def ask_command(route, prompt):
    exe = hear.find(route["run"][0])
    if not exe:
        raise FileNotFoundError(route["run"][0])
    with tempfile.TemporaryDirectory(prefix="gwidongnyang-", ignore_cleanup_errors=True) as folder:      # an empty folder: the model sees the order and nothing else
        done = subprocess.run([exe] + [a.replace("{prompt}", prompt) for a in route["run"][1:]], cwd=folder, input=prompt if route.get("stdin") else None,
                              capture_output=True, text=True, encoding="utf-8", timeout=1500, **({} if route.get("stdin") else {"stdin": subprocess.DEVNULL}))
    text = done.stdout
    try:
        text = json.loads(text).get("response", text)
    except (ValueError, AttributeError):
        pass
    if done.returncode or "{" not in text:
        raise RuntimeError((text + done.stderr).strip()[-300:] or "no answer")
    return text


class Job:
    def __init__(self, folder):
        self.folder = Path(folder)
        self.request = json.loads((self.folder / "request.json").read_text("utf-8"))
        self.route = None

    def say(self, text, **more):
        with open(self.folder / "log.jsonl", "a", encoding="utf-8") as f:
            f.write(json.dumps({"at": round(time.time(), 1), "text": text, **more}, ensure_ascii=False) + "\n")

    def ask(self, prompt, doing):
        """The best model that answers. Once one has written the first version, it stays the composer of this song."""
        tried = set()
        for route in [self.route] if self.route else hear.routes("compose"):
            if route.get("off"):
                continue
            if route["name"] not in tried:                    # one model can have two ways in; the page hears of it once
                self.say(doing if not tried else f"이어받아 {doing}", who=route["name"])
                tried.add(route["name"])
            try:
                text = (ask_anthropic if route["kind"] == "anthropic" else ask_command)(route, prompt)
                if not self.route:
                    self.route = route
                return text
            except Exception as error:  # a missing program, no sign-in, a limit: the next route may work
                print(f"{route['name']} ({route['kind']}): {type(error).__name__} {str(error)[:300]}", file=sys.stderr)
        raise Refused("지금 부를 수 있는 작곡 모델이 없습니다")

    def version(self, n, prompt, doing):
        """One playable version: written, played, and sent back with the engine's own words while it does not play."""
        ask, said = prompt, doing
        for attempt in range(3):
            answer = self.folder / f"answer-{n}{'abc'[attempt] if attempt else ''}.json"
            answer.write_text(self.ask(ask, said), encoding="utf-8")
            self.say(f"{n}판을 연주하는 중")
            result = play.play(answer, self.folder / f"v{n}")
            if result["ok"]:
                return answer.read_text("utf-8"), result
            said = "악보에 틀린 곳이 있어 고치는 중"
            print("score:", result["error"][:300], file=sys.stderr)
            ask = f"{prompt}\n\n## 방금 답한 악보\n{answer.read_text('utf-8')}\n\n## 연주하지 못한 까닭\n{result['error']}\n\n그 부분을 고쳐 JSON 전체를 다시 적으세요."
        raise Refused("악보를 세 번 고쳐도 연주할 수 없었습니다")

    def run(self):
        data, pack = brief.load()
        order = brief.order(self.request, data, pack)
        (self.folder / "order.md").write_text(order, encoding="utf-8")
        parent = self.request.get("parent")
        first = order
        if parent:
            old = JOBS / parent / "final.json"
            first += f"\n\n## 8. 지난 판에서 고칠 것\n\"{self.request['wish'][:1000]}\"\n지난 판의 JSON입니다. 말하지 않은 부분은 되도록 그대로 두고 전체를 다시 적으세요.\n{old.read_text('utf-8')}"
        text, result = self.version(1, first, "참고할 곡을 찾아 읽고 첫 판을 쓰는 중")
        best, notes = 1, {"ok": False}
        self.say("완성된 소리를 처음부터 끝까지 듣는 중", who=next((r["name"] for r in hear.routes("listen") if not r.get("off")), ""))
        try:
            notes = hear.hear(self.folder / "v1.wav", order)
        except Exception as error:
            print("listen:", type(error).__name__, str(error)[:300], file=sys.stderr)
        engine = {k: result.get(k) for k in ("lufs", "limiterInputDb", "warnings", "findings", "audibility")}
        try:
            self.version(2, f"{order}\n\n## 당신이 쓴 첫 판\n{text}\n\n## 엔진이 잰 것\n{json.dumps(engine, ensure_ascii=False, default=str)[:5000]}\n\n"
                            f"## 소리를 들은 모델의 말\n{json.dumps(notes.get('notes', {}), ensure_ascii=False)}\n\n당신이 작곡가입니다. 맞는 지적만 골라 고치고 곡을 해칠 것은 따르지 마세요. "
                            "JSON 전체를 다시 적되 맨 위에 \"changes\": [\"들은 점 → 고친 것\", …] 2~5줄을 넣으세요.", "들은 점을 보고 고쳐 쓰는 중" if notes["ok"] else "엔진이 잰 값을 보고 고쳐 쓰는 중")
            best = 2
        except Refused:
            pass                                             # the first version plays; keep it
        return self.finish(best, notes, order)

    def finish(self, n, notes, order):
        page = json.loads((self.folder / f"v{n}.report.json").read_text("utf-8"))["page"]
        for kind in ("mid", "musicxml"):
            shutil.copyfile(self.folder / f"v{n}.{kind}", self.folder / f"song.{kind}")
        used = sorted(self.folder.glob(f"answer-{n}*.json"))[-1]
        shutil.copyfile(used, self.folder / "final.json")
        song = {k: page[k] for k in ("title", "bpm", "meter", "key", "seconds", "sections", "tracks", "research", "changes", "swapped")}
        song |= {"model": self.route["name"], "listener": notes.get("model", ""), "heard": (notes.get("notes") or {}).get("fix", []), "audio": "song.mp3",
                 "wish": self.request.get("wish", ""), "reference": self.request.get("reference", ""), "order": order}
        song |= greet.publish(self.folder / f"v{n}.wav", self.folder / "song.mp3", song["title"], song["model"], [t["instrument"] for t in song["tracks"]])
        (self.folder / "song.json").write_text(json.dumps(song, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
        self.say("다 됐습니다", done=True)
        return song


def create(request):
    folder = JOBS / secrets.token_urlsafe(9)
    folder.mkdir(parents=True)
    (folder / "request.json").write_text(json.dumps(request, ensure_ascii=False), encoding="utf-8")
    return folder


def run(folder):
    job = Job(folder)
    try:
        return job.run()
    except Refused as error:
        job.say(str(error), failed=True)
    except Exception as error:
        print(type(error).__name__, error, file=sys.stderr)
        job.say("곡을 끝내지 못했습니다", failed=True)


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("wish"), p.add_argument("--reference", default=""), p.add_argument("--file", help="a recording to measure; it stays on this computer")
    a = p.parse_args()
    folder = create({"wish": a.wish, "reference": a.reference, "heard": json.loads(measure.heard(a.file)) if a.file else None})
    print(folder)
    song = run(folder)
    print((folder / "log.jsonl").read_text("utf-8"))
    sys.exit(0 if song else 1)
