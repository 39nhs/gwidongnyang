"""A recording → the facts the order sheet needs (tempo, key, density, shape).   python runner/measure.py song.wav > measured.json
The same code the page runs, with the notewright engine on this computer."""
import importlib.util, os, sys, tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, os.environ.get("NOTEWRIGHT") or str(ROOT.parent / "notewright-src"))
INST = ROOT / "work" / "inst"                                  # the site's recordings as WAV; the bridge reads this once, when it loads
os.environ["GWIDONGNYANG_INSTRUMENTS"] = INST.as_posix() + "/"
spec = importlib.util.spec_from_file_location("bridge", ROOT / "web" / "app" / "bridge.py")
bridge = importlib.util.module_from_spec(spec)
spec.loader.exec_module(bridge)
# The compiled renderer is shared with the notewright on this computer; everything else stays in the temporary folder.
from notewright import engine, paths  # noqa: E402
_user = Path(os.environ.get("GWIDONGNYANG_ENGINE") or Path.home() / ".notewright")
_build = engine.build


def _shared_build(force=False, rt=None):
    os.environ["NOTEWRIGHT_HOME"], own = str(_user), os.environ["NOTEWRIGHT_HOME"]
    try:
        return _build(force, rt)
    finally:
        os.environ["NOTEWRIGHT_HOME"] = own


engine.build = _shared_build


def heard(source, bpm=0):
    source = str(source)
    if source.lower().endswith(".wav"):
        return bridge.heard(source, bpm)
    import imageio_ffmpeg, subprocess
    with tempfile.TemporaryDirectory(prefix="gwidongnyang-") as folder:
        wav = str(Path(folder) / "a.wav")
        subprocess.run([imageio_ffmpeg.get_ffmpeg_exe(), "-v", "error", "-i", source, "-ar", "44100", "-c:a", "pcm_s16le", wav], check=True)
        return bridge.heard(wav, bpm)


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    print(heard(sys.argv[1], float(sys.argv[2]) if len(sys.argv) > 2 else 0))
