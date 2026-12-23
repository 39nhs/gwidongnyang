"""The recordings a finished song is played with: the same instruments as the page's small pack, with their soft and loud takes, every recorded key
and short bow strokes.   python runner/studio_inst.py      → work/studio/*.wav and work/studio/catalog.json
Needs the full libraries in ~/.notewright (read only; its catalog is never written)."""
import json, os, re, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import imageio_ffmpeg
import numpy as np

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "work" / "studio"
FF = imageio_ffmpeg.get_ffmpeg_exe()
RATE = 44100
# our name: (source, seconds kept, velocity layers, swells in slowly)
SET = {
 "piano": ("local:salamander/salamandergrand", 9, 6, False),
 "guitar-clean": ("local:emily/emily-clean", 5, 4, False),
 "bass-finger": ("local:fingerbass/fingerbassyr-20190930", 6, 1, False),
 "violin": ("vsco2:solo-violin-vib", 6, 1, True),
 "violins": ("vsco2:violin-ens-sus-vib", 7, 1, True),
 "violins-soft": ("vsco2:violin-ens-sus-vib-quiet", 7, 1, True),
 "violins-short": ("vsco2:violin-ens-spic", 2, 1, True),
 "violins-pizz": ("vsco2:violin-ens-pizz", 2, 1, False),
 "cellos": ("vsco2:cello-ens-sus-vib", 7, 1, True),
 "cellos-soft": ("vsco2:cello-ens-sus-vib-quiet", 7, 1, True),
 "cellos-short": ("vsco2:cello-ens-spic", 2, 1, True),
 "cellos-pizz": ("vsco2:cello-ens-pizz", 2, 1, False),
 "flute": ("vsco2:flute-sus-vib", 6, 2, True),
 "harp": ("vsco2:harp", 7, 1, False),
 "guitar-steel": ("local:metasteel/meta-steel-guitar", 6, 3, False),
}
SOFTER = {"piano": 1.5, "guitar-clean": 1.15}                 # a written 0.75 is played with the takes of a 0.5: warm, not brittle
KIT, PERC = "local:muldjord/muldjordkit-20201018", "local:worldperc/worldpercussion-20200905"
GM = {48: 36, 50: 38, 52: 42, 53: 46, 54: 51, 55: 53, 58: 49, 59: 57, 60: 52, 61: 50, 62: 48, 63: 45, 64: 41}
KIT_LEVELS, KIT_TAKES = {True: (.18, .36, .54, .74, .95), False: (.3, .62, .92)}, 2   # strengths of kick, snare and hats, and of the rest; two takes of each: no two strokes in a row are one recording


def read(path, seconds):
    raw = subprocess.run([FF, "-v", "error", "-i", str(path), "-t", str(seconds + 1), "-ac", "2", "-ar", str(RATE), "-f", "f32le", "-"], capture_output=True, check=True).stdout
    return np.frombuffer(raw, "<f4").reshape(-1, 2).copy()


def level(a, seconds=.6):
    """Loudness of the part that carries the note, in dB."""
    m = np.sqrt(np.convolve((a[:int(RATE * 1.5)] ** 2).mean(1), np.ones(2205) / 2205, "same"))
    top = np.sort(m)[-max(1, int(RATE * min(seconds, len(a) / RATE) * .4)):]
    return 20 * np.log10(top.mean() + 1e-6)


def onset(a, slow):
    m = np.sqrt(np.convolve((a[:RATE * 2] ** 2).mean(1), np.ones(441) / 441, "same"))
    at = int(np.argmax(m > np.percentile(m, 92) * (.45 if slow else .12))) / RATE
    return max(0, at - (.045 if slow else .003))


# a section's loud recordings alone sound like brass: the soft ones of the same players sound with them
WITH = {"cellos": "vsco2:cello-ens-sus-vib-quiet", "violins": "vsco2:violin-ens-sus-vib-quiet"}


def together(a, b):
    """The loud and the soft recording of one note as one, starting together, as loud as the first."""
    a, b = (x[max(0, int((onset(x, True) - .02) * RATE)):] for x in (a, b))
    n = min(len(a), len(b)); a, b = a[:n], b[:n]
    size = lambda x: np.sqrt((x[int(.2 * RATE):int(1.4 * RATE)] ** 2).mean()) + 1e-6
    y = a / size(a) * .42 + b / size(b) * .9
    return y * size(a) / size(y)


def write(path, a):
    import time, wave
    part = Path(path).with_suffix(f".{os.getpid()}.part")
    with wave.open(str(part), "wb") as w:
        w.setnchannels(2), w.setsampwidth(2), w.setframerate(RATE), w.writeframes((np.clip(a, -1, 1) * 32767).astype("<i2").tobytes())
    for _ in range(200):                                        # somebody may be reading the old one
        try:
            return os.replace(part, path)
        except PermissionError:
            time.sleep(.05)
    raise PermissionError(path)


def save(a, name, start, seconds, slow):
    a = a[int(start * RATE):int((start + seconds) * RATE)]
    fade = np.linspace(0, 1, max(1, int(RATE * (.022 if slow and start > .03 else .001))))[:, None]
    a[:len(fade)] *= fade
    if slow:                                                    # a player leans into the note; some takes need half a second to speak, so they are helped up to it
        env = np.sqrt(np.convolve((a[:RATE * 2] ** 2).mean(1), np.ones(2646) / 2646, "same")) + 1e-6
        t = np.arange(len(env)) / RATE; goal = np.percentile(env[:int(RATE * 1.5)], 85) * np.interp(t, [0, .05, .12, .3], [.3, .62, .84, .9])
        lift = np.where(t < 1.0, np.clip(goal / env, 1, 2.6), 1); lift = np.convolve(np.pad(lift, 882, "edge"), np.ones(1765) / 1765, "valid")
        a[:len(lift)] *= lift[:len(a[:RATE * 2]), None]
    out = min(len(a), int(RATE * .5)); a[-out:] *= np.linspace(1, 0, out)[:, None] ** 1.5
    peak = np.abs(a).max() + 1e-9
    a = a / peak * .89                                          # full scale in the file, the true level in the catalog
    write(OUT / name, a)
    return level(a)


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    source = json.loads((Path.home() / ".notewright" / "catalog.json").read_text("utf-8"))["instruments"]
    jobs, items = [], {}
    for name, (ref, seconds, layers, slow) in SET.items():
        e = source[ref]
        if name == "guitar-clean":                               # above the last fret the library holds almost nothing but noise
            e = dict(e, regions=[r for r in e["regions"] if r["key"] <= 88])
        bands = sorted({(r["lovel"], r["hivel"]) for r in e["regions"] if r["hivel"] - r["lovel"] < 127}) or [(0, 127)]
        keep = [bands[round(i * (len(bands) - 1) / max(1, layers - 1))] for i in range(layers)] if layers > 1 else [None]
        keep = sorted(set(keep)) if keep != [None] else keep
        full = [r for r in e["regions"] if r["hivel"] - r["lovel"] >= 127]
        item = items[name] = {"id": f"local:studio/{name}", "name": name, "kind": "melodic", "tags": [name], "description": name, "source": "local", "license": "", "credit": "",
                              "attack": .001, "release": {"piano": .45, "guitar-clean": .25, "bass-finger": .12, "harp": 1.2}.get(name, .16 if "short" in name or "pizz" in name else .3), "regions": []}
        for i, band in enumerate(keep):
            rows = [r for r in e["regions"] if (r["lovel"], r["hivel"]) == band] if band else e["regions"]
            seen = {}
            for r in rows + (full if band else []):
                seen.setdefault((r["lo"], r["hi"]), r)
            lo = 0 if i == 0 else (keep[i - 1][1] + band[0]) // 2 + 1 if band else 0
            hi = 127 if i == len(keep) - 1 else (band[1] + keep[i + 1][0]) // 2 if band else 127
            for r in seen.values():
                jobs.append((name, item, r, lo, hi, seconds, slow))
    maps = {}

    def struck(name, rows_of, levels_of, taken):
        """An instrument that is hit: every key becomes a few strengths, two takes of each, on keys of their own (the engine plays one recording a key)."""
        kit = items[name] = {"id": f"local:studio/{name}", "name": name, "kind": "drums", "tags": [name], "description": name, "source": "local", "license": "", "credit": "",
                             "attack": .001, "release": 1.2, "regions": []}
        keymap, free = maps.setdefault(name, {}), iter([k for k in range(0, 128) if k not in taken])
        for gm, rows in rows_of.items():
            keymap[gm] = []
            for v in levels_of(gm):
                at = min(len(rows) - KIT_TAKES, max(0, round(v * (len(rows) - 1)) - KIT_TAKES // 2)); takes = []
                for r in rows[max(0, at):max(0, at) + KIT_TAKES]:
                    old = next((k for lv in keymap[gm] for k, sample in lv if sample == r["sample"]), None)
                    if old is None:
                        old = next(free); jobs.append((name, kit, dict(r, lo=old, hi=old, key=old), 0, 127, 4, False))
                    takes.append((old, r["sample"]))
                keymap[gm].append(takes)
    number = lambda r: int(re.search(r"\d+", re.split(r"[\\/]", r["sample"])[-1])[0])
    ordered = lambda ref, src: sorted({r["sample"]: r for r in source[ref]["regions"] if r["key"] == src}.values(), key=lambda r: (r["lovel"], number(r)))
    struck("drums", {gm: ordered(KIT, src) for src, gm in GM.items()}, lambda gm: KIT_LEVELS[gm in (36, 38, 42, 46)], range(35, 58))
    struck("perc", {k: ordered(PERC, k) for k in range(48, 72)}, lambda k: (.2, .8), ())

    def cut(job):
        name, item, r, lo, hi, seconds, slow = job
        a = read(r["sample"], seconds + 1.2)
        if name in WITH:
            a = together(a, read(next(q for q in source[WITH[name]]["regions"] if q["key"] == r["key"])["sample"], seconds + 1.2))
        file = f"{name}-{r['key']}-{lo}.wav"
        got = save(a, file, onset(a, slow), seconds, slow)
        return item, {"sample": (OUT / file).as_posix(), "lo": r["lo"], "hi": r["hi"], "key": r["key"], "lovel": lo, "hivel": hi, "volume": round(-20 - got, 2), "seq": 1}
    with ThreadPoolExecutor(6) as pool:
        for item, region in pool.map(cut, jobs):
            item["regions"].append(region)
    for item in items.values():
        item["regions"].sort(key=lambda r: (r["key"], r["lovel"]))
    # a drum's strokes keep their own balance: a loud snare and a loud ride are not equally loud
    packs = json.loads((ROOT / "web" / "instruments" / "pack.json").read_text("utf-8"))
    for name, item in items.items():                             # as loud as the page's own recordings, so a song keeps its balance
        if name in ("drums", "perc"):
            continue
        if name == "guitar-steel" or packs:
            rows = packs["guitar-clean" if name == "guitar-steel" else name.rsplit("-", 1)[0] if name.split("-")[-1] in ("soft", "short", "pizz") else name]["regions"]
            loud = {r["key"]: level(read(ROOT / "web" / "instruments" / r["file"], 3)) + r["volume"] for r in rows}
            keys = sorted(k for k in loud if name != "guitar-clean" or k <= 88)
            for r in item["regions"]:                            # key by key: a grand piano's low strings are louder than its top ones
                r["volume"] = round(r["volume"] + 20 + float(np.interp(r["key"], keys, [loud[k] for k in keys])), 2)
                r["lovel"], r["hivel"] = (min(127, round(v * SOFTER.get(name, 1))) if 0 < v < 127 else v for v in (r["lovel"], r["hivel"]))
    pack = packs["drums"]["regions"]
    for gm, levels in maps["drums"].items():
        web = next(ROOT / "web" / "instruments" / p["file"] for p in pack if p["key"] == gm)
        want = level(read(web, 3))
        for r in items["drums"]["regions"]:
            if any(r["key"] == k for lv in levels for k, _ in lv):
                r["volume"] = round(r["volume"] + 20 + want, 2)
    (OUT / "catalog.json").write_text(json.dumps({"version": 1, "instruments": {i["id"]: i for i in items.values()}}, ensure_ascii=False), encoding="utf-8")
    for r in items["perc"]["regions"]:                           # hand percussion sits under the kit
        r["volume"] = round(r["volume"] + 20 - 17, 2)
    for name, keymap in maps.items():
        (OUT / f"{name}.json").write_text(json.dumps({gm: [[k for k, _ in takes] for takes in lv] for gm, lv in keymap.items()}), encoding="utf-8")
    for n, i in items.items():
        print(f"{n:14} {len(i['regions']):4} takes, layers {len({(r['lovel'], r['hivel']) for r in i['regions']})}, volume {min(r['volume'] for r in i['regions'])}..{max(r['volume'] for r in i['regions'])}")


if __name__ == "__main__":
    main()
