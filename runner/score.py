"""answer.json → play.json: what web/app/play.js needs to play the song again in the browser, at any tempo and in any key.
python runner/score.py                every song in web/songs
python runner/score.py id [id ...]    these songs; WAVs go to work/again/ to compare with"""
import json, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "runner"))
from measure import bridge  # noqa: E402

PLAYED = set("""OutputDb LowPassHz HighPassHz Compressor ThresholdDb Ratio AttackMs ReleaseMs SidechainTrack EchoWet EchoSeconds EchoBeats EchoFeedback
Drive DriveMode DriveDb DriveMix Amp AmpModel AmpGainDb AmpTightHz AmpBassDb AmpTrebleDb AmpPresenceDb AmpLevelDb Cabinet CabinetMix
Eq EqLowDb EqLowHz EqMidDb EqMidHz EqMidQ EqHighDb EqHighHz Chorus ChorusMix Reverb ReverbMix ReverbSize ReverbDamping ReverbPreDelayMs""".split())


def compact(song, meta, limiter_db):
    at = lambda beat: bridge._clock(beat, meta)
    r = lambda x, n=4: round(float(x), n)
    swing, grid = song.get("swing", 0), song.get("swingGrid", .5)

    def tempo_at(beat):
        now = song["bpm"]
        for c in sorted(song.get("tempo") or [], key=lambda c: c["Beat"]):
            if beat < c["Beat"]:
                break
            ramp = c.get("RampBeats") or 0
            now = now + (c["Bpm"] - now) * (beat - c["Beat"]) / ramp if ramp and beat < c["Beat"] + ramp else c["Bpm"]
        return now

    def effects(e):
        e = {k: v for k, v in (e or {}).items() if k in PLAYED or v not in (None, False, 0, "", [], {})}
        if set(e) - PLAYED or e.get("Amp") and e.get("AmpModel") != "Crunch":
            raise ValueError(f"play.js has no {set(e) - PLAYED or e['AmpModel']}")
        if e.get("EchoBeats"):
            beats = e.pop("EchoBeats")                      # an echo in time with the song follows every slowing and hurrying
            e["EchoSeconds"] = r(beats * 60 / tempo_at(0))
            if song.get("tempo"):
                line = [[r(at(b / 2), 3), r(beats * 60 / tempo_at(b / 2))] for b in range(int(meta["loop"] * 2) + 1)]
                e["EchoLine"] = [p for i, p in enumerate(line) if i in (0, len(line) - 1) or not line[i - 1][1] == p[1] == line[i + 1][1]]
        return e

    sounds, parts = [], []
    for p in song["parts"]:
        zones = []
        for z in p["zones"]:
            name = Path(z["sample"]).stem + ".mp3"
            if name not in sounds:
                sounds.append(name)
            zones.append([sounds.index(name), z["root"], z["low"], z["high"], r(10 ** (z.get("gainDb", 0) / 20))])
        n, notes = p["notes"], []
        for i in range(0, len(n), 4):
            beat, length = n[i], n[i + 1]
            step = beat / grid
            if swing and not p.get("ignoreSwing") and abs(step - round(step)) <= 1e-4 and round(step) % 2:
                length = max(1e-3, length - min(swing * grid, length * .5))
                beat += swing * grid
            notes += [r(at(beat), 5), r(at(beat + length) - at(beat)), n[i + 2], r(n[i + 3], 3)]
        bends = []
        for x in p.get("expression") or []:
            i = next(i for i in range(0, len(n), 4) if abs(n[i] - x["beat"]) < 2e-3 and n[i + 2] == x["key"])
            since = lambda beats: r(at(x["beat"] + (beats or 0)) - at(x["beat"]))
            bends.append([i // 4, x.get("bendFrom", 0), x.get("bendTo", 0), since(x.get("bendStart")), since(x.get("bendEnd")), x.get("vibrato", 0)])
        volume = []
        for lane in p.get("automation") or []:
            if lane["target"] != "volume":
                raise ValueError(f"play.js has no {lane['target']} automation")
            q = lane["points"]
            volume = [[r(at(q[i])), q[i + 1], q[i + 2]] for i in range(0, len(q), 3)]
        parts.append({k: v for k, v in {
            "name": p["name"], "drums": p.get("layer") == "Drums" or None, "gain": p["gain"], "pan": p.get("pan", 0), "attack": p["attack"], "release": p["release"],
            "effects": effects(p.get("effects")), "output": p.get("output"), "sends": {s["bus"]: r(10 ** (s["db"] / 20)) for s in p.get("sends") or []},
            "volume": volume, "bends": bends, "vibratoRate": p.get("vibratoRate"), "zones": zones, "notes": notes}.items() if v not in (None, [], {})})
    if set(k for k, v in song["master"].items() if v) - {"Limiter"}:
        raise ValueError(f"play.js has no master {song['master']}")
    return {"bpm": song["bpm"], "seconds": r(at(meta["loop"]), 3), "limiterDb": r(limiter_db, 2), "sounds": sounds,
            "buses": {b["name"]: effects(b.get("effects")) for b in song.get("buses") or []}, "parts": parts}


def write(folder):
    played = folder / "played.json"                               # the notes as they were performed (runner/perform.py), for the page's own recordings
    text = (played if played.exists() else folder / "answer.json").read_text("utf-8")
    result = json.loads(bridge.prepare(text))
    if not result["ok"]:
        raise ValueError(result["error"])
    song, out = json.loads(result["song"]), ROOT / "work" / "again"
    out.mkdir(parents=True, exist_ok=True)
    path = out / f"{folder.name}.song.json"
    wav, level = out / f"{folder.name}.wav", out / f"{folder.name}.level"          # the engine's own rendering, kept while the score and the recordings are the same
    recorded = max(f.stat().st_mtime for f in (ROOT / "work" / "inst").glob("*.wav"))
    if not all(f.exists() for f in (level, wav, path)) or wav.stat().st_mtime < recorded or path.read_text("utf-8") != result["song"]:
        path.write_text(result["song"], encoding="utf-8")
        level.write_text(str(bridge.engine.render(path, wav, rate=44100, bits=16, tail=2.5)["limiterInputDb"]))
    score = compact(song, bridge.prepare.meta, float(level.read_text()))
    (folder / "play.json").write_text(json.dumps(score, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    return f"{folder.name}: {sum(len(p['notes']) for p in score['parts']) // 4} notes, {len(score['sounds'])} recordings, limiter {score['limiterDb']} dB"


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    from play import instruments
    instruments()
    keep = bridge.engine._command
    bridge.setup((ROOT / "web" / "instruments" / "pack.json").read_text("utf-8"))
    bridge.engine._command = keep
    for f in [ROOT / "web" / "songs" / a for a in sys.argv[1:]] or sorted((ROOT / "web" / "songs").glob("*/")):
        try:
            print(write(f), flush=True)
        except Exception as e:
            print("BAD", f.name, repr(e)[:400], flush=True)
