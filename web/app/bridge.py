"""What the browser asks notewright: compile a song spec, describe a recording, lay down a sketch, write MIDI and MusicXML.
Runs in Pyodide next to the WebAssembly renderer; engine_run(args) is set by worker.js."""
import json, os, re, tempfile
from pathlib import Path

WORK = Path(tempfile.mkdtemp(prefix="gwidongnyang-"))     # of this run only: its own catalog, never the one in ~/.notewright
os.environ["NOTEWRIGHT_HOME"] = str(WORK / "home")
from notewright import catalog, engine, listen, midi, musicxml, musiccheck, spec as specs  # noqa: E402

PACK = {}
LIB = "local:web/"
INST = os.environ.get("GWIDONGNYANG_INSTRUMENTS", "/inst/")
# Asked for something the site has no recording of: the nearest one, by the words people and models use.
NEAREST = [
 (r"drum|kit|perc|beat|808|드럼|타악|비트", "drums"), (r"bass|베이스|808", "bass-finger"),
 (r"strings?-?ens|violins|section|ensemble|pad|choir|현악|스트링|패드|합창", "violins"), (r"cello|viola|contrabass|첼로|비올라|콘트라", "cellos"),
 (r"violin|fiddle|erhu|haegeum|바이올린|해금|lead|vox|vocal|voice|보컬", "violin"),
 (r"flute|sax|clarinet|oboe|trumpet|horn|brass|recorder|whistle|daegeum|플루트|관악|색소폰|트럼펫|대금", "flute"),
 (r"harp|glock|bell|vibra|marimba|celesta|kalimba|music.?box|gayageum|koto|하프|가야금|벨|마림바|오르골", "harp"),
 (r"guitar|ukulele|banjo|mandolin|sitar|기타|우쿨렐레", "guitar-clean"), (r"", "piano")]


def setup(pack_text):
    PACK.update(json.loads(pack_text))
    items = {}
    for name, p in PACK.items():
        items[LIB + name] = {"id": LIB + name, "name": name, "kind": p["kind"], "tags": [name], "description": p["words"], "source": "local",
                             "license": "", "credit": p["credit"], "attack": p["attack"], "release": p["release"],
                             "regions": [{"sample": INST + r["file"].replace(".mp3", ".wav"), "lo": r["lo"], "hi": r["hi"], "key": r["key"],
                                          "lovel": 0, "hivel": 127, "volume": r["volume"], "seq": 1} for r in p["regions"]]}
    if WORK not in catalog._catalog_path().parents:
        raise RuntimeError("refusing to replace an instrument catalog outside the working folder")
    catalog.save({"version": 1, "instruments": items})
    engine._command = lambda args, rt=None: _answer(engine_run([str(a) for a in args]))  # noqa: F821
    return ",".join(PACK)


def _answer(text):
    report = json.loads(text)
    if not report.get("ok"):
        raise engine.EngineError(report.get("error", "render failed"))
    return report


def _json_in(text):
    """The spec inside an answer: with or without a code fence, with talk around it, with smart quotes."""
    text = text.replace("\u201c", '"').replace("\u201d", '"').replace("\ufeff", "")
    fence = re.search(r"```(?:json[c5]?)?\s*\n(.*?)```", text, re.S | re.I)
    if fence and "{" in fence.group(1):
        text = fence.group(1)
    a, b = text.find("{"), text.rfind("}")
    if a < 0:
        raise ValueError("붙여넣은 글에 { 로 시작하는 악보가 없습니다")
    if b < a:
        raise ValueError("악보가 중간에 끊겼습니다. 마지막 } 까지 복사됐는지 보세요")
    return text[a:b + 1]


def _nearest(words):
    low = words.lower()
    for pattern, name in NEAREST:
        if re.search(pattern, low):
            return name


def _fit(spec):
    """Every instrument becomes one of the recorded ones; returns what was swapped."""
    swapped, used = [], set()
    known = {}
    for alias, value in dict(spec.get("instruments") or {}).items():
        ref = value if isinstance(value, str) else (value.get("use") or value.get("find") or value.get("synthPreset") or value.get("vst3") or "") \
            if isinstance(value, dict) else str(value)
        bare = ref.split("/")[-1].split(":")[-1].strip()
        name = bare if bare in PACK else _nearest(f"{ref} {alias}")
        if bare not in PACK:
            swapped.append({"asked": ref or alias, "got": PACK[name]["ko"]})
        known[alias] = LIB + name
        used.add(name)
    spec["instruments"] = known
    for track, t in dict(spec.get("tracks") or {}).items():
        t = {"instrument": t} if isinstance(t, str) else t
        ref = t.get("instrument", track)
        if ref not in known:
            bare = ref.split("/")[-1].split(":")[-1]
            name = bare if bare in PACK else _nearest(f"{ref} {track}")
            if bare not in PACK:
                swapped.append({"asked": ref, "got": PACK[name]["ko"]})
            t["instrument"] = LIB + name
            used.add(name)
        for key in ("plugin", "impulse", "audio"):
            t.pop(key, None)
        spec["tracks"][track] = t
    spec.pop("masterImpulse", None)
    return swapped, used


def _clock(beat, meta):
    from notewright import cli                               # the engine's own clock, slowing and hurrying included
    return cli._seconds_at(beat, meta["bpm"], meta["tempo"])


def _research(rows):
    """What the model says it read before writing: song, what it took, the page. Only web addresses are kept as links."""
    out = []
    for r in rows if isinstance(rows, list) else []:
        if isinstance(r, dict) and r.get("song"):
            url = str(r.get("source") or "")
            out.append({"song": str(r["song"])[:120], "learned": str(r.get("learned") or "")[:240], "source": url if re.match(r"https?://[^\s\"<>]+$", url) else ""})
    return out[:8]


KO_ERRORS = [
 (r"expected|JSON|delimiter|Expecting", "악보 글자가 깨졌습니다. 쉼표나 괄호가 빠졌을 때 나는 오류입니다."),
 (r"unknown pattern", "없는 악구(pattern) 이름을 불렀습니다."), (r"is not a note|not a pitch", "읽을 수 없는 음 이름이 있습니다."),
 (r"unknown chord", "읽을 수 없는 화음 이름이 있습니다."), (r"unknown keys?", "악보에 없는 항목 이름을 썼습니다."), (r"", "악보를 읽다가 막혔습니다.")]


def prepare(answer):
    """An answer from any model → the renderer's song file, or what to tell the model so it fixes it."""
    try:
        text = _json_in(answer)
        path = WORK / "spec.json"
        path.write_text(text, encoding="utf-8")
        spec = specs.load(path)
        research = _research(spec.pop("research", None))
        changes = [str(c)[:240] for c in spec.pop("changes", None) or []][:6]
        swapped, used = _fit(spec)
        spec.setdefault("output", {})
        song, meta = specs.compile(spec, spec_dir=WORK, auto_fetch=False)
    except Exception as error:  # every kind of mistake goes back to the model in its own words
        message = str(error).replace(str(WORK / "spec.json"), "악보")[:600]
        ko = next(k for p, k in KO_ERRORS if re.search(p, message))
        return json.dumps({"ok": False, "ko": ko, "error": message}, ensure_ascii=False)
    prepare.meta = meta
    seconds, text = _clock(meta["loop"], meta), json.dumps(song, ensure_ascii=False)
    try:
        music = musiccheck.check(meta)
        notes = [str(w.get("message", w) if isinstance(w, dict) else w) for w in (music.get("warnings") or [])][:8]
    except Exception:
        notes = []
    return json.dumps({"ok": True, "song": text, "title": meta["title"], "bpm": meta["bpm"], "meter": meta["meter"],
                       "key": str(spec.get("key", "")), "seconds": seconds, "research": research, "changes": changes, "swapped": swapped, "used": sorted(used),
                       "files": sorted({r["file"] for n in used for r in PACK[n]["regions"] if "/" + r["file"].replace(".mp3", ".wav") in text}),
                       "sections": [{"name": s["name"], "at": _clock(s["beat"], meta), "to": _clock(s["beat"] + s["beats"], meta)} for s in meta["sections"]],
                       "tracks": [{"name": t["name"], "instrument": t["instrument"].split("/")[-1],
                                   "notes": [[round(_clock(n[0], meta), 3), round(_clock(n[0] + n[1], meta), 3), n[2]] for n in t["notes"]]}
                                  for t in meta["tracks"]],
                       "warnings": [str(w) for w in meta["warnings"]][:6], "music": notes,
                       "spec": {**spec, "research": research, "changes": changes}}, ensure_ascii=False)


def score(kind):
    path = WORK / ("song." + kind)
    (midi if kind == "mid" else musicxml).write(path, prepare.meta)
    return path.read_bytes()


KEYS_KO = {"C": "다", "D": "라", "E": "마", "F": "바", "G": "사", "A": "가", "B": "나"}


def heard(wav, bpm=None):
    """A recording as the facts a brief needs. Nothing here can be turned back into the melody."""
    report, full = listen.analyze(wav, bpm=bpm or None, voices=4)
    if report.get("kind") != "music":
        return json.dumps({"ok": False, "why": "short", "seconds": report.get("seconds", 0)})
    tempo, bars = report["tempo"], full["barsFull"]
    levels = [b["levelDb"] for b in bars if b["levelDb"] is not None]
    top = max(levels) if levels else 0
    notes = [dict(zip(full["noteFields"], n)) for n in full["notes"]]
    high = sorted(n["key"] for n in notes if n["key"] >= 60)
    onsets = len(full["onsets"]) / max(1, report["overview"]["seconds"])
    kinds = [o[1] for o in full["onsets"]]
    width = report["overview"].get("width")
    return json.dumps({
        "ok": True, "seconds": report["overview"]["seconds"], "bpm": tempo["bpm"], "bpmSure": tempo.get("confidence", 0), "meter": tempo["beatsPerBar"],
        "key": report.get("key"), "keySure": report.get("keyConfidence", 0), "onsetsPerSecond": round(onsets, 1),
        "drums": {k: kinds.count(k) for k in set(kinds)}, "bright": report["overview"].get("brightHz"), "width": width,
        "high": [high[len(high) // 10], high[-max(1, len(high) // 20)]] if len(high) > 8 else None,
        "energy": [None if b["levelDb"] is None else round(b["levelDb"] - top, 1) for b in bars],
        "sections": [{"bars": s["to"] - s["from"] + 1 if isinstance(s["to"], int) else s.get("bars"), "level": s.get("levelDb"), "role": s.get("role") or s.get("name")}
                     for s in full["sections"]]}, ensure_ascii=False, default=str)
