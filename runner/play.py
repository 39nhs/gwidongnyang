"""Plays an answer the way the site does, on this computer, and says how it came out.
python runner/play.py answer.json out/name        → out/name.wav .mid .musicxml .report.json, and a summary on stdout
Same recordings, same notewright version, same instrument swaps as the page."""
import json, os, subprocess, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "runner"))
from measure import INST, bridge  # noqa: E402


def instruments():
    """The site's recordings as WAV, made again when a recording changed."""
    INST.mkdir(parents=True, exist_ok=True)
    for f in (ROOT / "web" / "instruments").glob("*-*.mp3"):
        wav = INST / f.name.replace(".mp3", ".wav")
        if ".part" in f.name or wav.exists() and wav.stat().st_mtime >= f.stat().st_mtime:
            continue
        import imageio_ffmpeg
        part = wav.with_suffix(f".{os.getpid()}.part.wav")
        subprocess.run([imageio_ffmpeg.get_ffmpeg_exe(), "-v", "error", "-y", "-i", str(f), "-ar", "44100", "-c:a", "pcm_s16le", str(part)], check=True)
        os.replace(part, wav)


def play(answer, out, rate=44100):
    instruments()
    bridge.engine_run = None
    keep = bridge.engine._command
    bridge.setup((ROOT / "web" / "instruments" / "pack.json").read_text("utf-8"))
    bridge.engine._command = keep
    result = json.loads(bridge.prepare(Path(answer).read_text("utf-8")))
    if not result["ok"]:
        return {"ok": False, "error": result["error"]}
    out = Path(out)
    out.parent.mkdir(parents=True, exist_ok=True)
    song = out.with_name(out.name + ".song.json")
    song.write_text(result["song"], encoding="utf-8")
    wav = out.with_name(out.name + ".wav")
    report = bridge.engine.render(song, wav, rate=rate, bits=16, tail=2.5)
    for kind in ("mid", "musicxml"):
        out.with_name(f"{out.name}.{kind}").write_bytes(bridge.score(kind))
    song.unlink()
    meta = bridge.prepare.meta
    from notewright import listen, cli, musiccheck
    heard, _ = listen.analyze(wav, meta=meta, seconds_at=lambda b: cli._seconds_at(b, meta["bpm"], meta["tempo"]), end_beat=meta["loop"])
    summary = {"ok": True, "wav": str(wav), "seconds": round(report["seconds"], 1), "lufs": report.get("lufs"), "limiterInputDb": report.get("limiterInputDb"),
               "bands": report.get("bands"), "swapped": result["swapped"], "warnings": result["warnings"], "music": musiccheck.check(meta),
               "sections": heard["sections"], "findings": heard["findings"], "audibility": heard.get("audibility")}
    out.with_name(out.name + ".report.json").write_text(json.dumps({**summary, "page": {k: result[k] for k in result if k not in ("song", "spec")}},
                                                                   ensure_ascii=False, default=str), encoding="utf-8")
    return summary


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    result = play(sys.argv[1], sys.argv[2])
    print(json.dumps(result, ensure_ascii=False, indent=1, default=str)[:14000])
    sys.exit(0 if result["ok"] else 1)
