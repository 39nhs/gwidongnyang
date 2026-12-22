"""The site and its studio on one address.   python runner/app.py [--port 8765] [--host 127.0.0.1]
GET /…                    the pages in site/
GET /api/hello            {"ok": true, "week": …}
POST /api/songs           {"wish", "reference", "heard", "parent"} → {"id"}
GET /api/songs/<id>       {"state": "waiting|working|done|failed", "ahead": n, "steps": […], "song": {…}}
GET /api/songs/<id>/song.mp3|song.mid|song.musicxml|final.json
Keys and sign-ins stay in this process; no answer here carries one."""
import argparse, json, os, queue, re, sys, threading, time
from collections import defaultdict, deque
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import studio  # noqa: E402

SITE = studio.ROOT / "site"
ORIGINS = {o for o in os.environ.get("GWIDONGNYANG_ORIGINS", "https://39nhs.github.io").split(",") if o}
PER_DAY = int(os.environ.get("GWIDONGNYANG_PER_DAY", 5))        # songs one address may ask for in 24 hours
WAITING = int(os.environ.get("GWIDONGNYANG_QUEUE", 10))
line, order, asked = queue.Queue(), [], defaultdict(deque)
FILES = {"song.mp3": "audio/mpeg", "song.mid": "audio/midi", "song.musicxml": "application/vnd.recordare.musicxml+xml", "final.json": "application/json"}


def work():
    while True:
        folder = line.get()
        try:
            studio.run(folder)
        finally:
            order.remove(folder.name)


def clean(heard):
    """Only the numbers the sheet uses, each of the kind it should be: nothing else from a page reaches the model."""
    if not isinstance(heard, dict) or not heard.get("ok"):
        return None
    number = lambda v, lo, hi: min(hi, max(lo, float(v)))  # noqa: E731
    out = {"ok": True, "bpm": number(heard["bpm"], 30, 300), "bpmSure": number(heard.get("bpmSure", 1), 0, 1), "meter": int(number(heard.get("meter", 4), 2, 12)),
           "onsetsPerSecond": round(number(heard.get("onsetsPerSecond", 0), 0, 60), 1), "energy": [None if v is None else number(v, -90, 0) for v in (heard.get("energy") or [])[:400]]}
    if re.fullmatch(r"[A-G][#b]? [a-z]{3,12}", str(heard.get("key"))):
        out |= {"key": heard["key"], "keySure": number(heard.get("keySure", 1), 0, 1)}
    if heard.get("high"):
        out["high"] = [int(number(k, 0, 127)) for k in heard["high"][:2]]
    if heard.get("width") is not None:
        out["width"] = number(heard["width"], 0, 2)
    return out


class Handler(SimpleHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def end_headers(self):
        origin = self.headers.get("Origin")
        if origin in ORIGINS:
            self.send_header("Access-Control-Allow-Origin", origin)
            self.send_header("Vary", "Origin")
        self.send_header("X-Content-Type-Options", "nosniff")
        super().end_headers()

    def send_error(self, code, message=None, explain=None):
        page = SITE / "404.html"
        if code != 404 or not page.exists():
            return super().send_error(code, message, explain)
        body = page.read_bytes()
        self.send_response(404)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def reply(self, body, code=200):
        body = json.dumps(body, ensure_ascii=False).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_OPTIONS(self):
        self.send_response(204)
        self.send_header("Access-Control-Allow-Headers", "content-type")
        self.send_header("Access-Control-Allow-Methods", "GET, POST")
        self.send_header("Content-Length", "0")
        self.end_headers()

    def do_GET(self):
        path = self.path.split("?")[0]
        if path == "/api/hello":
            return self.reply({"ok": True, "ahead": len(order)})
        m = re.fullmatch(r"/api/songs/([\w-]{8,20})(?:/([\w.]+))?", path)
        if not m:
            if path.startswith("/api/"):
                return self.reply({"error": "없는 주소입니다"}, 404)
            local = Path(self.translate_path(path))
            return self.file(local, "audio/mpeg") if local.suffix == ".mp3" and local.is_file() else super().do_GET()
        folder = studio.JOBS / m[1]
        if not (folder / "request.json").exists():
            return self.reply({"error": "없는 노래입니다"}, 404)
        if m[2]:
            if m[2] not in FILES or not (folder / m[2]).exists():
                return self.reply({"error": "없는 파일입니다"}, 404)
            return self.file(folder / m[2], FILES[m[2]])
        log = folder / "log.jsonl"
        steps = [json.loads(x) for x in log.read_text("utf-8").splitlines()] if log.exists() else []
        done, failed = any(s.get("done") for s in steps), any(s.get("failed") for s in steps)
        state = "done" if done else "failed" if failed else "working" if steps else "waiting"
        if state in ("working", "waiting") and m[1] not in order:
            state, steps = "failed", steps + [{"at": time.time(), "text": "작곡실이 다시 켜지면서 멈췄습니다"}]
        self.reply({"state": state, "ahead": order.index(m[1]) if m[1] in order else 0, "steps": [{k: s[k] for k in ("at", "text", "who") if k in s} for s in steps],
                    **({"song": json.loads((folder / "song.json").read_text("utf-8"))} if done else {})})

    def file(self, path, kind):
        """With byte ranges: without them a phone cannot skip inside the song."""
        body = path.read_bytes()
        m = re.fullmatch(r"bytes=(\d*)-(\d*)", self.headers.get("Range", ""))
        a, b = 0, len(body) - 1
        if m and (m[1] or m[2]):
            a = int(m[1]) if m[1] else max(0, len(body) - int(m[2]))
            b = min(b, int(m[2])) if m[1] and m[2] else b
        self.send_response(206 if m else 200)
        if m:
            self.send_header("Content-Range", f"bytes {a}-{b}/{len(body)}")
        self.send_header("Accept-Ranges", "bytes")
        self.send_header("Content-Type", kind)
        self.send_header("Content-Length", str(max(0, b - a + 1)))
        self.end_headers()
        self.wfile.write(body[a:b + 1])

    def do_POST(self):
        size = int(self.headers.get("Content-Length") or 0)
        origin, host = self.headers.get("Origin"), self.headers.get("Host")
        if self.path != "/api/songs" or size > 60000:
            self.close_connection = True
            return self.reply({"error": "받을 수 없는 요청입니다"}, 413 if size > 60000 else 404)
        if origin and origin not in ORIGINS and origin.split("//")[-1] != host:
            self.close_connection = True
            return self.reply({"error": "다른 사이트에서 온 요청입니다"}, 403)
        try:
            ask = json.loads(self.rfile.read(size))
            wish, reference, heard, parent = str(ask.get("wish") or "").strip()[:1000], str(ask.get("reference") or "").strip()[:120], clean(ask.get("heard")), ask.get("parent")
        except (ValueError, TypeError, KeyError, AttributeError):
            return self.reply({"error": "주문을 읽지 못했습니다"}, 400)
        if not (wish or reference or heard):
            return self.reply({"error": "어떤 노래를 원하는지 적거나 레퍼런스를 하나 골라 주세요"}, 400)
        if parent and not (re.fullmatch(r"[\w-]{8,20}", str(parent)) and (studio.JOBS / parent / "final.json").exists()):
            return self.reply({"error": "고칠 노래를 찾지 못했습니다"}, 404)
        mine = asked[self.client_address[0]]
        while mine and time.time() - mine[0] > 86400:
            mine.popleft()
        if len(mine) >= PER_DAY:
            return self.reply({"error": f"하루에 {PER_DAY}곡까지 만들 수 있습니다. 내일 다시 와 주세요"}, 429)
        if len(order) >= WAITING:
            return self.reply({"error": "기다리는 노래가 많습니다. 잠시 뒤에 다시 눌러 주세요"}, 503)
        mine.append(time.time())
        folder = studio.create({"wish": wish, "reference": reference, "heard": heard, **({"parent": parent} if parent else {})})
        order.append(folder.name)
        line.put(folder)
        self.reply({"id": folder.name}, 202)


if __name__ == "__main__":
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--port", type=int, default=8765), p.add_argument("--host", default="127.0.0.1")
    a = p.parse_args()
    threading.Thread(target=work, daemon=True).start()
    print(f"http://{a.host}:{a.port}/", flush=True)
    ThreadingHTTPServer((a.host, a.port), partial(Handler, directory=str(SITE))).serve_forever()
