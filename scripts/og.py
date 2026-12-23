"""Draws the share picture of every page from site/og/cards.json (written by build-site.mjs), and the record of every song
(site/discs/<song>.png in lists, site/discs/big/<song>.webp at the top of pages): the same drawing as web/app/disc.js, its grooves are the notes. Needs Pillow and a Korean font.
python scripts/og.py [font file]"""
import json, math, sys
from concurrent.futures import ProcessPoolExecutor
from functools import lru_cache
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

SITE = Path(__file__).resolve().parent.parent / "site"
FONTS = [*sys.argv[1:2], "C:/Windows/Fonts/NotoSansKR-VF.ttf", "/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc", "/System/Library/Fonts/AppleSDGothicNeo.ttc"]
FONT = next(f for f in FONTS if Path(f).exists())
BOOTH, WHITE, SOFT, PINE, BARLEY = "#17302b", "#eef3ef", "#b4c6bf", "#34504a", "#f1dc9c"
COLORS = {"violin": "#f2c46d", "flute": "#f6dba6", "violins": "#d9a95b", "piano": "#eef3ef", "guitar-clean": "#8fc7b5", "harp": "#bcdcb6", "cellos": "#b98f5a", "bass-finger": "#5f9c8c", "drums": "#7d8b86", "guitar-steel": "#a9d0a0", "violins-short": "#d9a95b", "cellos-short": "#b98f5a", "violins-pizz": "#e3bd84", "cellos-pizz": "#c9a577", "perc": "#93a29c"}
HIT = {"drums", "perc"}


def record(song, size):
    """One turn is the whole song, clockwise from the top; high notes run near the edge, drums near the label."""
    big = size * 2 if size > 300 else size * 3
    c, d = big / 2, Image.new("RGBA", (big, big), (0, 0, 0, 0))
    g = ImageDraw.Draw(d)
    ring = lambda r: [c - r, c - r, c + r, c + r]
    g.ellipse(ring(c), "#0c1b17")
    tuned = [n[2] for t in song["tracks"] if t["instrument"] not in HIT for n in t["notes"]]
    low, high, unit = min(tuned) - 1, max(tuned) + 1, max(big / 340, big / size * .55)
    for i in range(9):
        g.ellipse(ring(c * (.42 + .53 * i / 8)), None, "#1b332d", max(1, round(unit * .6)))
    for t in reversed(song["tracks"]):
        hit = t["instrument"] in HIT
        for a, b, k in t["notes"]:
            r = c * (.335 + (k * 7 % 5) * .014 if hit else .42 + (k - low) / (high - low) * .53)
            start = a / song["seconds"] * 360 - 90
            g.arc(ring(r), start, max(start + math.degrees(unit * 1.6 / r), b / song["seconds"] * 360 - 90), COLORS.get(t["instrument"], "#fff"), max(1, round(unit * 2.4)))
    g.ellipse(ring(c * .3), BARLEY)
    g.ellipse(ring(c * .035), BOOTH)
    return d.resize((size, size), Image.LANCZOS)


def font(size, bold=True):
    f = ImageFont.truetype(FONT, size)
    if FONT.endswith("VF.ttf"):
        f.set_variation_by_axes([700 if bold else 500])
    return f


def lines(draw, text, face, width):
    out = []
    for part in text.split("\n"):
        row = ""
        for word in part.split(" "):
            if row and draw.textlength(f"{row} {word}", face) > width:
                out.append(row)
                row = word
            else:
                row = f"{row} {word}".strip()
        out.append(row)
    return out


@lru_cache(4)
def big_record(song):
    return record(json.loads((SITE / "songs" / song / "song.json").read_text("utf-8")), 640)


def small_record(song):
    path = SITE / "discs" / f"{song}.png"
    path.parent.mkdir(parents=True, exist_ok=True)
    notes = json.loads((SITE / "songs" / song / "song.json").read_text("utf-8"))
    record(notes, 132).quantize(48).save(path, optimize=True)
    big = SITE / "discs" / "big" / f"{song}.webp"
    big.parent.mkdir(exist_ok=True)
    record(notes, 640).save(big, quality=78, method=4)


def draw(card):
    picture = Image.new("RGB", (1200, 630), BOOTH)
    d = ImageDraw.Draw(picture)
    disc = big_record(card["song"])
    picture.paste(disc, (790, -5), disc)                     # the record of the song this page plays, half in the picture
    for size in (96, 82, 68, 56, 46):
        face = font(size)
        rows = lines(d, card["title"], face, 660)
        if len(rows) <= 3:
            break
    y = 78
    for row in rows[:4]:
        d.text((72, y), row, WHITE, face)
        y += size * 1.3
    small = font(32, False)
    for row in lines(d, card["sub"], small, 660)[:3]:
        d.text((72, y + 26), row, SOFT, small)
        y += 46
    d.text((72, 540), "귀동냥", BARLEY, font(36))
    d.text((210, 550), "AI 답 자료 출처: GenRank.com", SOFT, font(24, False))
    path = SITE / card["file"]
    path.parent.mkdir(parents=True, exist_ok=True)
    picture.quantize(64).save(path, optimize=True)


if __name__ == "__main__":
    cards = json.loads((SITE / "og" / "cards.json").read_text("utf-8"))
    songs = sorted(p.parent.name for p in (SITE / "songs").glob("*/song.json"))
    with ProcessPoolExecutor(4) as pool:
        list(pool.map(small_record, songs))
        list(pool.map(draw, sorted(cards, key=lambda c: c["song"]), chunksize=16))      # pages with the same record together, so it is drawn once
    print(len(cards), "pictures")
