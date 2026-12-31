"""Measures the first page and four others at six phone widths and writes docs/phone.md and docs/screens.png.   python scripts/phone-check.py [address]
Needs playwright and pillow, and Edge or Chrome on this computer."""
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright
from PIL import Image
ROOT = Path(__file__).resolve().parent.parent; URL = sys.argv[1] if len(sys.argv) > 1 else 'http://127.0.0.1:8123/'
SIZES = [(320, 568), (360, 740), (375, 812), (390, 844), (412, 915), (740, 340)]
PAGES = [('', '첫 화면'), ('a/루시/', '가수'), ('q/', '질문 목록'), ('week/', '이번 주'), ('songs/lantern-waltz/', '노래')]
MEASURE = """() => { const shown = e => e.offsetParent && e.getBoundingClientRect().width > 0, box = s => { const e = document.querySelector(s); return e ? Math.round(e.getBoundingClientRect().bottom + scrollY) : 0; };
  const keys = [...document.querySelectorAll('main button, main .button, main input:not([type=hidden]):not([type=file]), main select, .bar nav a')].filter(shown).map(e => e.getBoundingClientRect().height);
  const words = [...document.querySelectorAll('main *')].filter(e => shown(e) && [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())).map(e => parseFloat(getComputedStyle(e).fontSize));
  return { over: Math.max(0, document.documentElement.scrollWidth - innerWidth), key: Math.round(Math.min(...keys)), word: Math.min(...words), go: box('#ask .go'), pads: box('#pads'), title: box('#player h3') }; }"""
MAP = [('.bar', '탭 아홉 개. 내려도 창 위에 남음'), ('#home h1', '제목'), ('#home .lead', '언제 여는 곳인지 한 줄'), ('.today', '이번 주 AI들의 말과 GenRank.com 링크'), ('.request', '신청곡 쪽지'), ('#wish', '적는 칸. 손글씨 글꼴'), ('#ask .go', '노래 듣기'), ('#pads .pad:nth-child(1)', '분위기 여섯. 고른 것에 펜 동그라미'), ('#pads .pad:nth-child(2)', '주인공 악기 여섯'), ('#player h3', '고른 노래 이름'), ('#player .disc', '음반'), ('#player .spin', '듣기 단추'), ('#work', '해설지: 고른 까닭과 이어서 할 일')]
PLACE = """list => list.map(([s]) => { const e = document.querySelector(s), r = e.getBoundingClientRect(), c = getComputedStyle(e); return [Math.round(r.top + scrollY), Math.round(r.width), Math.round(r.height), Math.round(parseFloat(c.fontSize)), c.fontFamily.split(',')[0].replaceAll('"', '')]; })"""
where = []
(ROOT / 'work/shots').mkdir(parents=True, exist_ok=True); rows, home, shots = [], [], []
with sync_playwright() as p:
    b = p.chromium.launch(channel='msedge')
    for w, h in SIZES:
        g = b.new_page(viewport={'width': w, 'height': h}, device_scale_factor=2 if w == 390 else 1)
        for path, name in PAGES:
            g.goto(URL + path); g.wait_for_timeout(700)
            g.evaluate("() => { const a = document.querySelector('.stage audio'); if (a) a.currentTime = 20; }"); g.wait_for_timeout(300); m = g.evaluate(MEASURE)       # with the record turned, as while it plays
            rows.append((w, h, name, m))
            if not path: home.append((w, h, m))
            if not path and w == 390: where = g.evaluate(PLACE, MAP)
            if w == 390: g.screenshot(path=str(ROOT / f'work/shots/ph-{len(shots)}.png')); shots.append(Image.open(ROOT / f'work/shots/ph-{len(shots)}.png').convert('RGB'))
        g.close()
    b.close()
sheet = Image.new('RGB', (sum(s.width // 2 + 16 for s in shots) + 16, shots[0].height // 2 + 32), '#a9beb5'); x = 16
for s in shots: sheet.paste(s.resize((s.width // 2, s.height // 2), Image.LANCZOS), (x, 16)); x += s.width // 2 + 16
sheet.save(ROOT / 'docs/screens.png', optimize=True)
bad = [r for r in rows if r[3]['over'] or r[3]['key'] < 44 or r[3]['word'] < 13]
out = ['# 휴대폰 화면을 잰 값', '', f'`python scripts/phone-check.py`가 배포할 화면을 여섯 크기로 열어 잰 값입니다. {len(rows)}칸 가운데 기준을 벗어난 칸은 {len(bad)}개입니다.', '', '기준: 옆으로 넘침 0px, 단추, 입력칸, 탭의 높이 44px 이상, 글자 13px 이상.', '', '![390px에서 본 첫 화면, 가수, 질문, 이번 주, 노래](screens.png)', '',
       '## 첫 화면에서 스크롤 없이 보이는 것', '', '| 화면 | "노래 듣기" 아래 끝 | 단추 12개 아래 끝 | 노래 제목 아래 끝 | 스크롤 없이 |', '|---|---|---|---|---|']
for w, h, m in home: out.append(f"| {w}×{h} | {m['go']}px | {m['pads']}px | {m['title']}px | {'노래 제목까지' if m['title'] <= h else '단추까지' if m['pads'] <= h else '노래 듣기까지' if m['go'] <= h else '제목까지'} |")
out += ['', '## 390×844 첫 화면에 놓인 자리', '', '| 위에서 | 너비×높이 | 글자 | 무엇 |', '|---|---|---|---|'] + [f'| {y}px | {a}×{b} | {f}px {face} | {name} |' for (_, name), (y, a, b, f, face) in zip(MAP, where)]
out += ['', '## 쪽마다', '', '| 화면 | 쪽 | 옆으로 넘침 | 가장 낮은 단추 | 가장 작은 글자 |', '|---|---|---|---|---|'] + [f"| {w}×{h} | {n} | {m['over']}px | {m['key']}px | {m['word']:g}px |" for w, h, n, m in rows]
(ROOT / 'docs/phone.md').write_text('\n'.join(out) + '\n', 'utf-8', newline='\n')
print(len(rows), 'bad', [(r[0], r[2], r[3]) for r in bad]); print(home)
