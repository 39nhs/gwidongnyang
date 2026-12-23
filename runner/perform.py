"""A written score → the way people would play it. The notes stay the composer's; what changes is when, how hard and with which stroke.
python runner/perform.py answer.json out/name [--clean]     → out/name.wav .mid .musicxml .report.json   (--clean: exactly on the grid, for comparing)

 time      the whole band breathes together (a little late into a new phrase in slow songs), each player wanders by a few milliseconds of their own
 strength  every phrase swells and falls, strong beats and high notes a little more, no two strokes the same
 stroke    short bowed notes are played with short bow strokes, soft ones by the soft section; drums never hit the same recording twice in a row
 line      a lone bowed or blown line is joined note to note, leans into long notes and swells on them
"""
import json, math, os, random, sys, tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
STUDIO = ROOT / "work" / "studio"
sys.path.insert(0, str(ROOT / "runner"))
from measure import bridge  # noqa: E402  (also shares the compiled engine)
from notewright import catalog, cli, listen, midi, musiccheck, musicxml, spec as specs  # noqa: E402

LIB = "local:studio/"
BOWED, BLOWN = {"violin", "violins", "cellos"}, {"flute"}
#            wander ms, own ms, usual place ms (+ late), chord spread ms
HANDS = {"drums": (2, 2.5, 0, 0), "bass-finger": (4, 3, 4, 0), "piano": (6, 4, 2, 9), "guitar-clean": (6, 5, 5, 13), "harp": (7, 6, 0, 24),
         "violin": (9, 5, 4, 0), "violins": (7, 5, -4, 10), "cellos": (7, 5, -4, 8), "flute": (9, 5, 5, 0)}


# drums the kit has no recording of: what a drummer would hit instead, not the next key
STAND_IN = {35: 36, 37: 38, 39: 38, 40: 38, 41: 41, 43: 41, 44: 42, 47: 48, 55: 49, 56: 51, 59: 51}


# struck and plucked again within a second, a string sounds a little different: the neighbouring string's recording takes every other stroke
AGAIN = ("harp", "guitar-steel", "guitar-clean", "violins-short", "cellos-short", "violins-pizz", "cellos-pizz")


def neighbours(item):
    """The same instrument with each key played from the recording next to it."""
    rows = []
    for level in sorted({(r["lovel"], r["hivel"]) for r in item["regions"]}):
        line = sorted((r for r in item["regions"] if (r["lovel"], r["hivel"]) == level), key=lambda r: r["key"])
        for i, r in enumerate(line):
            other = line[i - 1] if i else line[min(1, len(line) - 1)]
            rows.append({**other, "lo": r["lo"], "hi": r["hi"], "volume": r.get("volume", 0) if abs(other["key"] - r["key"]) < 6 else r.get("volume", 0) - 1})
    return {**item, "id": item["id"] + "-alt", "name": item["name"] + "-alt", "regions": rows}


def drift(rng, beats, size):
    """A slow wander, one value a beat, that never runs off."""
    out, x = [], 0.0
    for _ in range(int(beats) + 3):
        x = x * .82 + rng.gauss(0, size * .57); out.append(max(-2.2 * size, min(2.2 * size, x)))
    return lambda b: (lambda i, f: out[i] * (1 - f) + out[i + 1] * f)(int(b), b - int(b))


def phrases(notes, gap):
    """Groups of notes with no rest longer than gap between them."""
    out = []
    for n in notes:
        if out and n[0] - max(m[0] + m[1] for m in out[-1][-6:]) < gap and n[0] - out[-1][0][0] < 16:
            out[-1].append(n)
        else:
            out.append([n])
    return out


def struck(name):
    """Which keys of a drum set hold the takes of each written key, softest first."""
    return {int(k): v for k, v in json.loads((STUDIO / f"{name}.json").read_text("utf-8")).items()}


def perform(spec, meta, feel):
    """feel: 0 (machine) … 1.5 (free). Returns {track: {"notes", "expression", "volume", "split"}} with times in beats."""
    meter, end = meta["meter"], meta["loop"]
    second = [cli._seconds_at(b, meta["bpm"], meta["tempo"]) for b in range(int(end) + 2)]
    pace = lambda b: 60 / (second[min(int(b), int(end)) + 1] - second[min(int(b), int(end))])          # beats a minute right here
    kits = {n: struck(n) for n in ("drums", "perc")}
    rng = random.Random(str(meta["title"]))
    marks = sorted({s["beat"] for s in meta["sections"]} | {float(b) for b in range(0, int(end), meter * 4)})
    has_drums = lambda b: any(t["drums"] and any(b - meter <= n[0] < b + meter for n in t["notes"]) for t in meta["tracks"])
    lean = {m: (0 if m == 0 or has_drums(m) else (30 if pace(m) < 100 else 14) * feel) for m in marks}

    def breath(b):
        """Everyone slows into a new phrase and catches up over the next two beats, unless a drummer keeps time."""
        late = 0.0
        for m, size in lean.items():
            if size and m - 1.5 <= b < m + 2:
                late = max(late, size * (1 - (m - b) / 1.5 if b < m else 1 - (b - m) / 2))
        return late
    out, shared = {}, drift(rng, end, 3 * feel)
    for t in meta["tracks"]:
        name, inst = t["name"], t["instrument"].split("/")[-1]
        wander, own, place, spread = HANDS.get(inst) or HANDS.get(inst.rsplit("-", 1)[0]) or HANDS["guitar-clean" if "guitar" in inst else "drums" if inst == "perc" else "piano"]
        rng = random.Random(f"{meta['title']}/{name}")
        mine = drift(rng, end, wander * feel)
        notes = [list(n) for n in t["notes"]]
        on_grid = sum(min(n[0] * f % 1, -n[0] * f % 1) < .02 for n in notes for f in (12,)) / max(1, len(notes))
        loose = feel * (1 if on_grid > .9 else .5)               # a part already written with its own timing is moved less
        starts = {}
        for n in notes:
            starts.setdefault(round(n[0], 3), []).append(n)
        if inst in kits:
            kit = kits[inst]
            last, played, seen = {}, [], {}
            for n in notes:
                b, d, k, v = n
                off = b * 4 % 4
                v *= 1 + rng.gauss(0, .045)
                if k in (42, 44, 51):                             # hats and rides: the hand falls on the beat and lifts between
                    seen[k] = seen.get(k, 0) + 1
                    v *= (1.0 if off % 4 < .1 else .9 if abs(off % 2) < .1 else .78)
                v = max(.05, min(1, v))
                late = 0 if inst == "perc" else {38: 5, 37: 5, 40: 5}.get(k, 0) + (2 if k in (42, 51) and off % 2 > .5 else 0)
                at = b + (breath(b) + shared(b) + mine(b) + late * feel + rng.gauss(0, own * loose)) * pace(b) / 60000
                levels = kit.get(k) or kit[STAND_IN[k] if STAND_IN.get(k) in kit else min(kit, key=lambda x: abs(x - k))]
                takes = levels[min(len(levels) - 1, int(v ** 1.15 * len(levels)))]
                use = takes[(last.get(k, -1) + 1) % len(takes)]; last[k] = last.get(k, -1) + 1
                played.append([max(0, at), d, use, round(v, 4), k])
            out[name] = {"notes": played, "split": inst}
            continue
        single = max(len(g) for g in starts.values()) == 1 if starts else True
        singing = single and inst in BOWED | BLOWN
        ranked = sorted(k for _, _, k, _ in notes) or [60]
        low, high = ranked[len(ranked) // 10], ranked[-1 - len(ranked) // 10]
        volume, expression, result = [], [], []
        for group in phrases(sorted(notes), .74 if pace(end / 2) > 90 else .5):
            a, z = group[0][0], max(n[0] + n[1] for n in group)
            long = z - a
            for n in group:
                b, d, k, v = n
                bpm = pace(b)
                x = (b - a) / long if long else 0
                arc = 1 + ((.13 * math.sin(math.pi * min(1, x * .85 + .12)) - .06) if long > 1.5 else 0) * feel
                tilt = 1 + .07 * feel * ((k - low) / max(4, high - low) - .5)
                beat = b % meter
                accent = 1 + feel * (.035 if beat < .05 else .015 if abs(beat % 1) < .05 else -.035)
                chord = starts[round(b, 3)]
                pos = sorted(m[2] for m in chord).index(k)
                top = len(chord) > 1 and pos == len(chord) - 1
                v2 = v * arc * tilt * accent * (1 + rng.gauss(0, .035 * feel)) * (1.04 if top else .95 if len(chord) > 2 else 1)
                up = "guitar" in inst and abs(b * 2 % 1) > .2   # off-beats are strummed upwards
                roll = (len(chord) - 1 - pos if up else pos) * spread * feel * (1.6 if d > 1.9 and bpm < 100 else 1 if d > .6 else .45) * (.55 if "guitar" in inst and bpm > 110 else 1)
                at = b + (breath(b) + shared(b) + mine(b) + place * loose + roll + rng.gauss(0, own * loose)) * bpm / 60000
                result.append([max(0, at), d, k, round(max(.05, min(1, v2)), 4), k, b])
        result.sort()
        if singing:
            for i, n in enumerate(result):
                bpm = pace(n[5])
                after = result[i + 1] if i + 1 < len(result) else None
                space = after[0] - n[0] if after else 99
                if after and space - n[1] < .13:                   # joined: the bow or the breath does not stop between them
                    n[1] = space + (.03 if d_ok(inst, n[1], bpm) else -.02)
                else:
                    n[1] *= 1.0
                seconds = n[1] * 60 / bpm
                before = result[i - 1] if i else None
                if seconds > .42:
                    joined = before is not None and n[0] - before[0] - before[1] < .05
                    step = n[2] - before[2] if before else 0
                    mark = {"beat": round(n[0], 6), "note": n[2]}
                    if joined and 2 < abs(step) < 8:
                        mark |= {"bendFrom": round(-.7 if step > 0 else .5, 2), "bendTo": 0, "bendStart": 0, "bendEnd": round(min(.09 / 60 * bpm, n[1] * .4), 3)}
                    elif rng.random() < .3 * feel:
                        mark |= {"bendFrom": -.3, "bendTo": 0, "bendStart": 0, "bendEnd": round(min(.07 / 60 * bpm, n[1] * .4), 3)}
                    if len(mark) > 2:
                        expression.append(mark)
                if seconds > .75:                                 # a long note opens slowly and lets go
                    volume += [[n[0], -2.6 * feel, "smooth"], [n[0] + n[1] * .5, 1.1 * feel, "smooth"], [n[0] + n[1] * .97, -2.2 * feel, "linear"]]
                else:
                    volume += [[n[0], 0, "linear"]]
        else:
            for n in result:
                n[1] = max(.05, n[1] * (1 + rng.gauss(0, .04 * feel)))
        out[name] = {"notes": result, "expression": expression, "volume": volume, "split": inst, "singing": singing}
    return out


def d_ok(inst, beats, bpm):
    return beats * 60 / bpm > .2


def stroke(inst, note, bpm, singing=False):
    """Which of the recordings of an instrument plays this note."""
    seconds = note[1] * 60 / bpm
    if inst in ("violins", "cellos"):
        return inst + ("-short" if seconds < .27 else "-soft" if note[3] < .42 and not singing else "")   # a lone line keeps one player
    return inst


def tidy(points, step=.02):
    out = []
    for p in sorted(points, key=lambda p: p[0]):
        if out and p[0] - out[-1][0] < step:
            continue
        out.append([round(p[0], 4), round(p[1], 2), p[2]])
    return out


def for_page(new, owner, written):
    """The same performance for the page's small pack: one recording a key, the soft bow played by the usual one, drums on their written keys."""
    back = {n: {k: key for key, levels in struck(n).items() for takes in levels for k in takes} for n in ("drums", "perc")}
    spec = {**{k: v for k, v in new.items() if k not in ("tracks", "notes", "instruments")}, "tracks": {}, "notes": {}, "instruments": {}}
    for track, t in new["tracks"].items():
        track_, inst = track.removesuffix(" alt") if t["instrument"].endswith("-alt") else track, t["instrument"].removesuffix("-alt").removesuffix("-soft")
        home = owner[track] if t["instrument"].endswith("-soft") else track_
        spec["instruments"][inst] = inst
        if home not in spec["tracks"] or home == track:
            spec["tracks"][home] = {**t, "instrument": inst}
        rows = new["notes"][track]["notes"]
        spec["notes"].setdefault(home, {"notes": []})["notes"] += [[b, d, back[inst][k], v] for b, d, k, v in rows] if inst in back else rows
    return spec


def play(answer, out, feel=None, rate=44100):
    raw = json.loads(bridge._json_in(Path(answer).read_text("utf-8")))
    extra = {k: raw.pop(k, None) or [] for k in ("research", "changes")}
    style = raw.pop("feel", None)
    feel = feel if feel is not None else float(style if style is not None else 1)
    home = Path(tempfile.mkdtemp(prefix="gwidongnyang-studio-"))
    os.environ["NOTEWRIGHT_HOME"] = str(home)
    shelf = json.loads((STUDIO / "catalog.json").read_text("utf-8"))
    packs = json.loads((ROOT / "web" / "instruments" / "pack.json").read_text("utf-8"))
    for name in ("drums", "perc"):                                   # as they are written: one key a drum (General MIDI for the kit)
        takes, keys = {r["key"]: r for r in shelf["instruments"][LIB + name]["regions"]}, struck(name)
        rows = packs[name]["regions"] if name in packs else [{"lo": k, "hi": k, "key": k} for k in keys]
        shelf["instruments"][LIB + name + "-written"] = {**shelf["instruments"][LIB + name], "id": LIB + name + "-written", "name": name,
            "regions": [{**takes[keys[min(keys, key=lambda k: abs(k - r["key"]))][-1][0]], "lo": k, "hi": k, "key": k} for r in rows for k in range(r["lo"], r["hi"] + 1)]}
    for name in AGAIN:
        shelf["instruments"][LIB + name + "-alt"] = neighbours(shelf["instruments"][LIB + name])
    catalog.save(shelf)
    raw["instruments"] = {a: (LIB + (r if isinstance(r, str) else r["use"]).split("/")[-1].split(":")[-1]) for a, r in raw["instruments"].items()}
    raw["instruments"] = {a: r + "-written" if r in (LIB + "drums", LIB + "perc") else r for a, r in raw["instruments"].items()}
    for t in raw["tracks"]:
        if isinstance(raw["tracks"][t], str):
            raw["tracks"][t] = {"instrument": raw["tracks"][t]}
    written, tracks = dict(raw), raw["tracks"]
    marks = {n: t.pop("expression", None) for n, t in tracks.items()}      # placed on written beats; put back on the played ones
    _, clean = specs.compile(json.loads(json.dumps(written)), spec_dir=home, auto_fetch=False)
    swing, grid = float(raw.pop("swing", 0) or 0), float(raw.pop("swingGrid", .5) or .5)
    for t in clean["tracks"]:
        t["instrument"] = t["instrument"].replace("-written", "")
    if swing:                                                       # the swing is played into the notes, so the free timing is not swung twice
        for t in clean["tracks"]:
            for n in t["notes"]:
                if abs(n[0] / grid - round(n[0] / grid)) < .02 and round(n[0] / grid) % 2:
                    n[0] += swing * grid
    acted = perform(raw, clean, feel)
    pace = lambda b: 60 / (cli._seconds_at(b + 1, clean["bpm"], clean["tempo"]) - cli._seconds_at(b, clean["bpm"], clean["tempo"]))
    new = {k: v for k, v in raw.items() if k not in ("patterns", "sections", "notes", "tracks")}
    new["sections"] = [{"name": s["name"], "beats": s["beats"], "play": {}} for s in clean["sections"]]
    new["instruments"], new["tracks"], new["notes"], owner = {}, {}, {}, {}
    for t in clean["tracks"]:
        name, part, base = t["name"], acted[t["name"]], dict(tracks[t["name"]])
        base.pop("transpose", None), base.pop("velocity", None)
        inst, before = part["split"], {}
        for n in part["notes"]:
            n[0] = min(n[0], clean["loop"] - .01)
            use = stroke(inst, n, pace(n[0]), part.get("singing"))
            if use in AGAIN:
                last, other = before.get(n[2], (-99, True))
                other = (n[0] - last) * 60 / pace(n[0]) < 1.1 and not other
                before[n[2]] = (n[0], other); use += "-alt" * other
            track = name if use == inst else name + use.removeprefix(inst).replace("-", " ")
            if track not in new["tracks"]:
                new["instruments"][use] = LIB + use if inst in ("drums", "perc") else {"use": LIB + use, "layers": "all"}
                new["tracks"][track] = {**{k: v for k, v in base.items() if use == inst or k not in ("attack",)}, "instrument": use}
                new["notes"][track] = {"notes": []}; owner[track] = name
                own_volume = (base.get("automation") or {}).get("volume")
                if part.get("volume") and use == inst and not own_volume:
                    new["tracks"][track]["automation"] = {**(base.get("automation") or {}), "volume": tidy(part["volume"])}
                if part.get("expression") and use == inst:
                    here = {(round(n[0], 6), n[2]) for n in part["notes"] if stroke(inst, n, pace(n[0]), part.get("singing")) == inst}
                    new["tracks"][track]["expression"] = [m for m in part["expression"] if (m["beat"], m["note"]) in here]
            new["notes"][track]["notes"].append([round(n[0], 6), round(max(.03, n[1]), 6), n[2], n[3]])
        if name in new["tracks"] and new["tracks"][name].get("expression"):      # only for notes that stayed with the first recording
            mine = {(round(n[0], 6), n[2]) for n in new["notes"][name]["notes"]}
            new["tracks"][name]["expression"] = [m for m in new["tracks"][name]["expression"] if (m["beat"], m["note"]) in mine]
        for m in marks.get(name) or []:                            # what the composer wrote for one note wins
            if "beat" in m and "section" not in m and "bar" not in m:
                key = specs._pitch(str(m["note"]), name)
                near = min(part["notes"], key=lambda n: abs(n[-1] - m["beat"]) + (n[2] != key) * 99, default=None)
                if near is not None and abs(near[-1] - m["beat"]) < .02 and any(abs(n[0] - near[0]) < 1e-5 and n[2] == near[2] for n in new["notes"].get(name, {"notes": []})["notes"]):
                    rows = [e for e in new["tracks"][name].get("expression", []) if abs(e["beat"] - near[0]) > .001]
                    new["tracks"][name]["expression"] = rows + [{**m, "beat": round(near[0], 6), "note": near[2]}]
    if new.get("lead") not in new["tracks"]:
        new.pop("lead", None)
    song, meta = specs.compile(new, spec_dir=home, auto_fetch=False)
    for part in song["parts"]:                                       # only the recordings somebody plays
        zones, n, used = part.get("zones") or [], part["notes"], set()
        for i in range(0, len(n), 4):
            near = min((max(z["low"] - n[i + 2], n[i + 2] - z["high"], 0) for z in zones), default=0)
            fits = [z for z in zones if max(z["low"] - n[i + 2], n[i + 2] - z["high"], 0) == near]
            if not fits:
                continue
            used.add(id(max([z for z in fits if z.get("minVelocity", 0) <= n[i + 3] + 1e-6] or fits[:1], key=lambda z: z.get("minVelocity", 0))))
            used |= {id(z) for z in fits if any(abs(z.get("minVelocity", 0) - n[i + 3]) < .02 for _ in (0,))}
        if zones:
            part["zones"] = [z for z in zones if id(z) in used]
            part["root"] = part["zones"][0]["root"]
    out = Path(out); out.parent.mkdir(parents=True, exist_ok=True)
    text = out.with_name(out.name + ".song.json"); text.write_text(json.dumps(song, ensure_ascii=False), encoding="utf-8")
    wav = out.with_name(out.name + ".wav")
    report = bridge.engine.render(text, wav, rate=rate, bits=16, tail=3)
    text.unlink()
    out.with_name(out.name + ".web.json").write_text(json.dumps(for_page(new, owner, written), ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    # one line per player on the page and in the files, whatever the strokes were
    merged = {t["name"]: dict(t, notes=[]) for t in clean["tracks"]}
    for t in meta["tracks"]:
        merged[owner[t["name"]]]["notes"] += t["notes"]
    for name, t in merged.items():
        t["notes"].sort()
        if t["drums"]:
            back = {k: gm for gm, levels in struck(t["instrument"].split("/")[-1]).items() for takes in levels for k in takes}
            t["notes"] = [[b, d, int(back[k]), v] for b, d, k, v in t["notes"]]
    played = {**meta, "tracks": list(merged.values())}
    midi.write(out.with_name(out.name + ".mid"), played)
    musicxml.write(out.with_name(out.name + ".musicxml"), clean)         # the sheet stays as written, easy to read
    clock = lambda b: cli._seconds_at(b, clean["bpm"], clean["tempo"])
    heard, _ = listen.analyze(wav, meta=played, seconds_at=clock, end_beat=clean["loop"])
    summary = {"ok": True, "wav": str(wav), "seconds": round(report["seconds"], 1), "lufs": report.get("lufs"), "limiterInputDb": report.get("limiterInputDb"), "bands": report.get("bands"),
               "warnings": [w for w in meta["warnings"] if "credit" not in w][:8], "music": musiccheck.check(clean), "sections": heard["sections"], "findings": heard["findings"],
               "audibility": heard.get("audibility")}
    page = {"title": clean["title"], "bpm": clean["bpm"], "meter": clean["meter"], "key": str(raw.get("key", "")), "seconds": clock(clean["loop"]), "research": bridge._research(extra["research"]),
            "changes": [str(c)[:240] for c in extra["changes"]][:6],
            "sections": [{"name": s["name"], "at": clock(s["beat"]), "to": clock(s["beat"] + s["beats"])} for s in clean["sections"]],
            "tracks": [{"name": t["name"], "instrument": t["instrument"].split("/")[-1], "notes": [[round(clock(n[0]), 3), round(clock(n[0] + n[1]), 3), n[2]] for n in t["notes"]]} for t in merged.values()]}
    out.with_name(out.name + ".report.json").write_text(json.dumps({**summary, "page": page}, ensure_ascii=False, default=str), encoding="utf-8")
    return summary


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    result = play(sys.argv[1], sys.argv[2], 0 if "--clean" in sys.argv else None)
    print(json.dumps(result, ensure_ascii=False, indent=1, default=str)[:9000])
