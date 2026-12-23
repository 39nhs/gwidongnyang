"""Packs a small set of recorded instruments for the browser: trimmed, one velocity layer, 128 kbps MP3 plus a catalog.
Needs the libraries in ~/.notewright (notewright instruments fetch/scan) and imageio-ffmpeg. Output: web/instruments/."""
import json, os, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import imageio_ffmpeg
import numpy as np

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(Path(sys.argv[1] if len(sys.argv) > 1 else ROOT.parent / "notewright-src")))
sys.path.insert(1, str(ROOT / "runner"))
from notewright import catalog  # noqa: E402
from studio_inst import WITH, read, together, write  # noqa: E402

SAL = "Salamander Grand Piano V3, Alexander Holm (CC BY 3.0)"
VSCO = "VSCO 2 Community Edition, Versilian Studios (CC0)"
EMILY = "Emilyguitar, Karoryfer Samples (CC0)"
KIT = "MuldjordKit, Lars Muldjord / DrumGizmo, FreePats (CC BY 4.0)"
BASS = "Finger Bass YR, FreePats (CC0)"
# web id: (source, Korean name, words for the brief, velocity, seconds kept, key step, credit)
SET = {
 "piano": ("local:salamander/salamandergrand", "그랜드 피아노", "grand piano, recorded; soft to medium", 60, 7, 6, SAL),
 "guitar-clean": ("local:emily/emily-clean", "클린 일렉기타", "clean electric guitar, recorded; add Amp/Drive for a driven tone", 90, 5, 3, EMILY),
 "bass-finger": ("local:fingerbass/fingerbassyr-20190930", "핑거 베이스", "electric bass played with fingers", 100, 5, 3, BASS),
 "violin": ("vsco2:solo-violin-vib", "솔로 바이올린", "solo violin, slow attack, lead lines from half a beat up", 100, 5, 3, VSCO),
 "violins": ("vsco2:violin-ens-sus-vib", "바이올린 합주", "violin section, sustained", 100, 5, 4, VSCO),
 "cellos": ("vsco2:cello-ens-sus-vib", "첼로 합주", "cello section, sustained", 100, 5, 4, VSCO),
 "flute": ("vsco2:flute-sus-vib", "플루트", "flute with vibrato", 100, 5, 4, VSCO),
 "harp": ("vsco2:harp", "하프", "concert harp", 100, 5, 4, VSCO),
 "guitar-steel": ("local:metasteel/meta-steel-guitar", "통기타", "steel-string acoustic guitar, picked or strummed", 90, 5, 4, "Meta Steel Guitar (CC0)"),
 "violins-short": ("vsco2:violin-ens-spic", "바이올린 합주", "violin section, short strokes", 100, 1.5, 5, VSCO),
 "violins-pizz": ("vsco2:violin-ens-pizz", "바이올린 피치카토", "violin section, plucked", 100, 1.5, 5, VSCO),
 "cellos-short": ("vsco2:cello-ens-spic", "첼로 합주", "cello section, short strokes", 100, 1.5, 5, VSCO),
 "cellos-pizz": ("vsco2:cello-ens-pizz", "첼로 피치카토", "cello section, plucked", 100, 1.5, 5, VSCO),
 "perc": ("local:worldperc/worldpercussion-20200905", "손타악기", "hand percussion: cajon 48-50, bongos 51-53, egg shakers 54-56, tambourine 57-58, clap 59, claves 60", 100, 2, 0, "World percussion, FreePats (CC0)"),
 "drums": ("local:muldjord/muldjordkit-20201018", "드럼 세트", "acoustic drum kit, General MIDI keys", 100, 3, 0, KIT),
}
# MuldjordKit's own keys → General MIDI (it has four toms; 48 also answers for 47)
GM = {48: 36, 50: 38, 52: 42, 53: 46, 54: 51, 55: 53, 58: 49, 59: 57, 60: 52, 61: 50, 62: 48, 63: 45, 64: 41}
FF = imageio_ffmpeg.get_ffmpeg_exe()


def speaks(source):
    """Seconds to cut in front. A bowed or blown recording swells for up to half a second; written on the beat it would sound late, so the cut
    leaves 40 ms before the note reaches half its level."""
    raw = subprocess.run([FF, "-v", "error", "-i", source, "-t", "2", "-ac", "1", "-ar", "44100", "-f", "f32le", "-"], capture_output=True, check=True).stdout
    a = np.frombuffer(raw, "<f4")
    level = np.sqrt(np.convolve(a * a, np.ones(882) / 882, "same"))
    return max(0, int(np.argmax(level > np.percentile(level[:66150], 90) * .5)) / 44100 - .04)


def main():
    out = ROOT / "web" / "instruments"
    out.mkdir(parents=True, exist_ok=True)
    pack, jobs = {}, []
    for name, (ref, ko, words, velocity, seconds, step, credit) in SET.items():
        entry = catalog.resolve(ref, auto_fetch=False)
        regions = catalog.choose_regions(entry, velocity)
        if name == "guitar-clean":
            regions = [r for r in regions if r["key"] <= 88]       # above the last fret the library holds almost nothing but noise
        if name == "drums":
            regions = [dict(r, lo=k, hi=k, key=k) for r in regions if r["key"] in GM for k in ((47, 48) if GM[r["key"]] == 48 else (GM[r["key"]],))]
        elif step:
            kept = []
            for r in regions:
                if not kept or r["key"] - kept[-1]["key"] >= step:
                    kept.append(dict(r))
            for a, b in zip(kept, kept[1:]):
                a["hi"] = (a["key"] + b["key"]) // 2
                b["lo"] = a["hi"] + 1
            kept[0]["lo"] = max(0, kept[0]["key"] - 7)
            kept[-1]["hi"] = min(127, kept[-1]["key"] + 12)
            regions = kept
        if name in WITH:                                           # a section's loud recordings alone sound like brass
            soft = {r["key"]: r["sample"] for r in catalog.resolve(WITH[name], auto_fetch=False)["regions"]}
            for r in regions:
                both = ROOT / "work" / "studio" / f"both-{name}-{r['key']}.wav"
                write(both, together(read(r["sample"], seconds + 1), read(soft[r["key"]], seconds + 1)))
                r["sample"] = str(both)
        files, done = [], {}
        for r in regions:
            if r["sample"] not in done:
                done[r["sample"]] = f"{name}-{len(done)}.mp3"
                jobs.append((r["sample"], out / done[r["sample"]], seconds, entry["kind"] != "drums" and name != "perc"))
            files.append({"file": done[r["sample"]], "lo": r["lo"], "hi": r["hi"], "key": r["key"], "volume": r.get("volume", 0)})
        pack[name] = {"kind": entry["kind"], "ko": ko, "words": words, "credit": credit, "attack": entry.get("attack", .005),
                      "release": min(entry.get("release", .3), 1.2), "range": [min(r["lo"] for r in regions), max(r["hi"] for r in regions)],
                      "regions": files}

    def encode(job):
        source, target, seconds, tuned = job
        start = speaks(source) if tuned else 0
        part = target.with_suffix(".part.mp3")
        subprocess.run([FF, "-v", "error", "-y", "-ss", f"{start:.4f}", "-i", source, "-t", str(seconds),
                        "-af", (f"afade=t=in:d={.02 if start > .03 else .002}," if tuned else "") + f"afade=t=out:st={seconds - .6}:d=0.6",
                        "-ar", "44100", "-b:a", "128k", "-write_xing", "1", str(part)], check=True)
        os.replace(part, target)
    with ThreadPoolExecutor(6) as pool:
        list(pool.map(encode, jobs))
    (out / "pack.json").write_text(json.dumps(pack, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    for name, p in pack.items():
        size = sum((out / f).stat().st_size for f in {r["file"] for r in p["regions"]})
        print(f"{name:13} {len(p['regions']):3} zones  {size / 1e6:.2f} MB  keys {p['range']}")


main()
