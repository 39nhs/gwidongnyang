"""Puts a finished song on the site: python scripts/add-song.py <id> <final.json> <order.md> --about "…" --model "Claude Opus 5.6" [--listener "Gemini 4 Neon"] [--hear hear.json]
Needs final.wav, final.mid, final.musicxml and final.report.json beside final.json (runner/play.py writes them)."""
import argparse, json, shutil, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "runner"))
import greet  # noqa: E402

p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
p.add_argument("id"), p.add_argument("answer", type=Path), p.add_argument("order", type=Path)
p.add_argument("--mood", choices=["calm", "lonely", "dreamy", "groove", "bright", "fierce"]), p.add_argument("--star", choices=["piano", "violin", "guitar", "flute", "cello", "harp"])
p.add_argument("--reference", default="", help="the artist as GenRank writes the name"), p.add_argument("--form", default="", help="how the song is built"), p.add_argument("--pace", default="", help="the speed in words of numbers when it moves through the song, such as 50~185")
p.add_argument("--hero", default="", help="the track that carries the tune, when it is not the lead of the answer"), p.add_argument("--about", required=True), p.add_argument("--model", required=True), p.add_argument("--listener", default=""), p.add_argument("--hear", type=Path), p.add_argument("--note", default="", help="what a reader should know about the order below"), p.add_argument("--made", default="2026-12-22")
a = p.parse_args()
out, base = ROOT / "web" / "songs" / a.id, a.answer.with_suffix("")
out.mkdir(parents=True, exist_ok=True)
page = json.loads(Path(f"{base}.report.json").read_text("utf-8"))["page"]
song = {"id": a.id, "about": a.about, "made": a.made, "model": a.model, "form": a.form, "reference": a.reference, **({"pace": a.pace} if a.pace else {}), "listener": a.listener, "audio": "song.mp3",
        **{k: page[k] for k in ("title", "bpm", "meter", "key", "seconds", "sections", "tracks", "research", "changes")},
        "heard": json.loads(a.hear.read_text("utf-8"))["notes"].get("fix", []) if a.hear else [], "order": a.order.read_text("utf-8"), "note": a.note, "hero": a.hero or json.loads(a.answer.read_text("utf-8")).get("lead", ""), **({"case": {"mood": a.mood, "star": a.star}} if a.mood and a.star else {})}
song |= greet.publish(f"{base}.wav", out / "song.mp3", song["title"], a.model, [t["instrument"] for t in song["tracks"]])
(out / "song.json").write_text(json.dumps(song, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
for kind in ("mid", "musicxml"):
    shutil.copyfile(f"{base}.{kind}", out / f"song.{kind}")
shutil.copyfile(a.answer, out / "answer.json")
if Path(f"{base}.web.json").exists():                          # performed by runner/perform.py: the page plays the same performance again
    shutil.copyfile(f"{base}.web.json", out / "played.json")
print(song["title"], song["seconds"], "lead", song["lead"], song["greeting"], len(song["research"]), "songs read,", len(song["changes"]), "changes")
