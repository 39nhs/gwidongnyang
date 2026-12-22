"""Draws the share picture of every page from site/og/cards.json (written by build-site.mjs). Needs Pillow and a Korean font.
python scripts/og.py [font file]"""
import json, sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

SITE = Path(__file__).resolve().parent.parent / "site"
FONTS = [*sys.argv[1:2], "C:/Windows/Fonts/NotoSansKR-VF.ttf", "/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc", "/System/Library/Fonts/AppleSDGothicNeo.ttc"]
FONT = next(f for f in FONTS if Path(f).exists())
GROUND, INK, SOFT, PINE, BARLEY = "#f2f5f1", "#1c2e2a", "#4d605a", "#1f6656", "#f1dc9c"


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


def draw(card):
    picture = Image.new("RGB", (1200, 630), GROUND)
    d = ImageDraw.Draw(picture)
    for size in (88, 74, 62, 50):
        face = font(size)
        rows = lines(d, card["title"], face, 1040)
        if len(rows) <= 3:
            break
    y = 90
    for i, row in enumerate(rows[:3]):
        if i == len(rows[:3]) - 1:
            d.rectangle([80, y + size * .84, 80 + d.textlength(row, face), y + size * 1.18], fill=BARLEY)
        d.text((80, y), row, INK, face)
        y += size * 1.36
    small = font(34, False)
    for row in lines(d, card["sub"], small, 1040)[:2]:
        d.text((80, y + 24), row, SOFT, small)
        y += 50
    d.rectangle([80, 520, 1120, 523], fill=PINE)
    d.text((80, 542), "귀동냥", PINE, font(36))
    source = "AI 답 자료 출처: GenRank.com"
    d.text((1120 - d.textlength(source, font(26, False)), 550), source, SOFT, font(26, False))
    path = SITE / card["file"]
    path.parent.mkdir(parents=True, exist_ok=True)
    picture.quantize(32).save(path, optimize=True)


if __name__ == "__main__":
    cards = json.loads((SITE / "og" / "cards.json").read_text("utf-8"))
    with ProcessPoolExecutor(4) as pool:
        list(pool.map(draw, cards, chunksize=16))
    print(len(cards), "pictures")
