"""The order sheet: everything the composing model is told. Built from one text box and one reference.
python runner/brief.py options.json      options: {"wish": "...", "reference": "루시", "heard": {...} or "measured.json"}"""
import json, re, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
NAMES = ["C", "C#", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B"]
KO = {"C": "다", "D": "라", "E": "마", "F": "바", "G": "사", "A": "가", "B": "나"}
PLAY = {"piano": (28, 100), "guitar-clean": (40, 88), "bass-finger": (28, 49), "violin": (55, 96), "violins": (55, 93), "cellos": (36, 76), "flute": (60, 96), "harp": (31, 96)}


def note(key):
    return f"{NAMES[key % 12]}{key // 12 - 1}"


def key_ko(key):
    tonic, _, mode = (key or "").partition(" ")
    if not tonic or tonic[0] not in KO:
        return ""
    return ("올림" if "#" in tonic else "내림" if "b" in tonic[1:] else "") + KO[tonic[0]] + ("단조" if "min" in mode.lower() else "장조" if not mode or "maj" in mode.lower() else f" {mode}")


def shape(energy):
    size, out = max(1, round(len(energy or []) / 8)), []
    for i in range(0, len(energy or []), size):
        part = [v for v in energy[i:i + size] if v is not None]
        level = sum(part) / len(part) if part else -40
        word = "크게" if level > -4 else "중간" if level > -10 else "작게"
        if not out or out[-1] != word:
            out.append(word)
    return " → ".join(out)


def find_artist(text, data):
    """The artist a reference names: "루시", "루시 - 개화", "Lucy (밴드)"."""
    plain = lambda s: re.sub(r"\s*\([^)]*\)", "", s).strip().lower()  # noqa: E731
    low = (text or "").strip().lower()
    if not low:
        return None
    parts = [low, plain(low)] + [plain(p) for p in re.split(r"\s[-–—:/]\s|의 |,", low)]
    for a in data["artists"]:
        if a["name"].lower() in parts or plain(a["name"]) in parts or a["slug"] == low:
            return a
    return None


FORMAT = """{
  "title": "곡 이름",
  "research": [{"song": "가수 - 곡", "learned": "이 곡에서 배운 편곡 습관 한 줄", "source": "https://읽은-페이지"}],
  "bpm": 128, "meter": 4, "key": "E minor", "targetLufs": -14, "lead": "vln",
  "instruments": {"pf": "piano", "gt": "guitar-clean", "bs": "bass-finger", "vln": "violin", "dr": "drums"},
  "tracks": {
    "dr":  {"instrument": "dr", "gain": 0.5},
    "bs":  {"instrument": "bs", "layer": "Bass", "gain": 0.5, "release": 0.1},
    "pf":  {"instrument": "pf", "layer": "Harmony", "gain": 0.4, "pan": -0.15, "sends": [{"bus": "room", "db": -12}]},
    "gt":  {"instrument": "gt", "layer": "Harmony", "gain": 0.3, "pan": 0.35, "effects": {"HighPassHz": 150}},
    "vln": {"instrument": "vln", "gain": 0.45, "attack": 0.03, "sends": [{"bus": "room", "db": -8}]}
  },
  "buses": {"room": {"effects": {"Reverb": true, "ReverbMix": 1, "ReverbSize": 0.6, "ReverbDamping": 0.5}}},
  "patterns": {
    "beatA": {"drums": {"kick": "x... ..x. x... ....", "snare": ".... x... .... x..g", "hat": "x.o. x.o. x.o. x.oo"}},
    "fillA": {"drums": {"kick": "x... ..x. x... ....", "snare": ".... x... ..oo xxXX", "tom-low": ".... .... .... ..x."}},
    "bsA":   {"bars": 2, "notes": "0 1.5 E2 | 1.5 0.5 B2 @0.7 | 2 1 E2 | 3 1 G2 | 4 1.5 C2 | 5.5 0.5 G2 @0.7 | 6 1.5 C2 | 7.5 0.5 D2"},
    "pfA":   {"bars": 2, "notes": "0 2 E3,B3,G4 @0.6 | 2 2 D4,G4 @0.5 | 4 4 C3,G3,E4 @0.6"},
    "tune":  {"bars": 4, "melody": "@0.75 r:0.5 B4:1 G4:0.5 E5:2 | D5:0.5 r:0.5 B4:1 A4:2 | r:1 G4:0.5 B4:0.5 F#5:1.5 E5:0.5 | D5:3 r:1"}
  },
  "sections": [
    {"name": "intro", "bars": 4, "play": {"pf": "pfA"}},
    {"name": "verse", "bars": 8, "play": {"dr": ["beatA", "beatA", "beatA", "fillA"], "bs": "bsA", "pf": {"pattern": "pfA", "velocity": 0.8}, "vln": {"pattern": "tune", "octave": 0}}}
  ]
}"""


def order(o, data, pack):
    heard, artist = o.get("heard") or {}, find_artist(o.get("reference"), data)
    out = ["# 작곡 주문서 (귀동냥)", "",
           "당신은 이 곡의 작곡가이자 편곡가입니다. 아래 주문에 맞는 새 곡을 처음부터 끝까지 쓰고, 7번 형식의 JSON 하나만 답하세요. JSON은 작곡 엔진 notewright가 바로 연주합니다.", "",
           "## 1. 주문한 사람의 말", f"\"{(o.get('wish') or '').strip()[:1000] or '레퍼런스와 같은 결로 새 노래를 써 줘.'}\"",
           "- 길이를 말하지 않았으면 1분 30초 안팎.", "", "## 2. 레퍼런스"]
    if o.get("reference"):
        out.append(f"- 이름: {o['reference'].strip()[:120]}")
    if artist:
        words = [(w, len(by)) for w, by in artist["words"]]
        out.append(f"- AI 여섯 곳의 추천 답이 {artist['name']}에게 붙인 소리말 (GenRank.com, {data['week']} 주): " + ", ".join(f"{w}({n}곳)" for w, n in words) if words else
                   f"- AI 여섯 곳의 추천 답 {data['totals']['answers']}편(GenRank.com, {data['week']} 주)에는 {artist['name']}의 소리를 설명한 말이 없었습니다.")
        out.append("- 그 답들 어디에도 BPM은 없었습니다. 기억나는 값을 지어내지 말고 3번의 잰 값을 따르세요.")
    if not o.get("reference") and not heard:
        out.append("- 정하지 않음. 1번의 말만 보고 쓰세요.")
    out += ["- 레퍼런스의 선율·가사·리프를 옮기지 않습니다. 결만 닮은 새 곡입니다.", "", "## 3. 소리에서 잰 값"]
    if heard.get("ok"):
        out.append(f"- 빠르기: {round(heard['bpm'])} BPM" + (" (확신 낮음. 두 배나 절반일 수 있다)" if heard.get("bpmSure", 1) < .3 else ""))
        out.append(f"- 박자: {heard['meter']}/4")
        if heard.get("key"):
            out.append(f"- 조: {heard['key']} ({key_ko(heard['key'])})" + (". 확신이 낮으니 나란한조로 써도 된다" if heard.get("keySure", 1) < .1 else ""))
        if shape(heard.get("energy")):
            out.append(f"- 크기의 흐름: {shape(heard['energy'])}")
        dense = heard["onsetsPerSecond"]
        out.append(f"- 촘촘함: 1초에 소리 {dense}번" + (" (빽빽함)" if dense > 6 else " (성김)" if dense < 3 else ""))
        if heard.get("high"):
            out.append(f"- 윗성부가 머무는 음역: {note(heard['high'][0])}–{note(heard['high'][1])}")
        if heard.get("width") is not None:
            out.append(f"- 좌우 넓이: {'넓게 벌어짐' if heard['width'] > .45 else '거의 가운데' if heard['width'] < .15 else '보통'}")
    else:
        out.append("- 받은 소리가 없음. 4번 조사에서 확인하거나 결에 맞게 정해 \"bpm\", \"key\"에 적는다.")
    out += ["", "## 4. 쓰기 전에 조사할 것",
            "- 웹 검색을 할 수 있으면 1번과 2번의 결, 3번의 값에 가까운 곡을 3~5곡 골라, 편성·구성·리듬 습관을 다룬 글(인터뷰, 평, 제작기, 악보 해설)을 읽는다. 어떤 곡이 필요한지는 직접 정한다.",
            "- 배운 것은 \"research\"에 곡마다 한 줄씩, 읽은 페이지 주소와 함께 적는다. 읽지 않은 주소나 확인하지 못한 수치를 적지 않는다. 검색할 수 없으면 \"research\": [] 로 둔다.",
            "- 선율·가사·코드 악보를 옮기려고 찾지 않는다. 가져오는 것은 편곡 습관뿐이다.", "", "## 5. 지킬 것",
            "- 구간을 넷 이상(예: intro, verse, chorus, bridge, last chorus, outro) 두고, 같은 구간이 다시 나올 때는 악기나 리듬을 하나 이상 바꾼다.",
            "- 짧은 동기 하나를 정해 절에서 내놓고 후렴에서 넓힌다. 후렴은 절보다 높고 크게. 선율에는 쉼표를 넣어 숨을 쉬게 한다.",
            "- 한 음씩 차례로 오르내리는 선율을 세 음 넘게 잇지 않고, 소절마다 으뜸음에 주저앉지 않는다. 센박 음은 그때 화음의 구성음으로, 아니면 바로 풀리게 쓴다.",
            "- 화음 진행은 뻔한 네 화음의 순서 바꾸기를 피하고, 화음이 바뀌는 간격과 치는 리듬을 구간마다 다르게 한다.",
            "- 베이스는 근음만 치지 않고 5도·옥타브·경과음을 섞는다. 킥과 겹치는 긴 저음을 피한다.",
            "- 드럼을 쓰면 악구를 넷 이상 쓰고 네 마디마다 필을 넣는다. 하이햇과 크래시는 거슬리지 않게 작게.",
            "- 바이올린·플루트 선율은 반 박보다 짧은 음을 피한다. 피아노와 하프의 C6 위 음을 세게 치지 않는다.",
            "- 끝은 뚝 끊지 말고 마지막 화음을 길게 울린다.", "", "## 6. 악기 (이 이름만 쓸 수 있음)"]
    for name, p in pack.items():
        lo, hi = PLAY.get(name, (0, 127))
        out.append(f"- \"{name}\": {p['ko']}" + (" — kick snare hat hat-open ride ride-bell crash crash2 china tom-high tom-mid tom-low tom-floor" if p["kind"] == "drums"
                                              else f", {note(max(p['range'][0], lo))}–{note(min(p['range'][1], hi))}"))
    out.append("- 드라이브 걸린 기타가 필요하면 기타 트랙에 \"effects\": {\"Amp\": true, \"AmpModel\": \"Crunch\", \"AmpGainDb\": 24, \"Cabinet\": \"Open2x12\", \"CabinetMix\": 1}을 건다. 트랙 gain은 앰프보다 먼저 걸리므로 gain이 0.2보다 작으면 거의 찌그러지지 않는다. gain이나 AmpGainDb를 더 올리고 소리 크기는 버스에서 낮춘다.")
    out += ["", "## 7. 답하는 형식", "아래는 형식을 보여 주는 짧은 예입니다. 음과 구성은 새로 쓰세요.", "```json", FORMAT, "```",
            "- 시간 단위는 박. \"notes\"는 \"시작박 길이 음[,음] @세기\"를 | 로 잇고, \"melody\"는 \"음:길이\"를 차례로 잇는다(r은 쉼표, @0.7은 그 뒤 음의 세기). \"drums\"는 한 글자가 16분음표(X 강하게, x 보통, o 약하게, g 아주 약하게, . 쉼).",
            "- \"bars\"에 적은 마디 수와 음 길이의 합을 맞춘다. 구간보다 짧은 악구는 저절로 되풀이되고, [\"a\",\"b\"]는 차례로 연주된다.",
            "- \"play\" 안에서 {\"pattern\": \"tune\", \"transpose\": 2, \"octave\": 1, \"velocity\": 0.8}처럼 옮겨 쓸 수 있다. 빠르기를 바꾸려면 \"tempo\": [{\"beat\": 64, \"bpm\": 84}].",
            "- 새 항목 이름을 만들지 않는다. 설명 글 없이 JSON만, 끝까지 적는다."]
    return "\n".join(out)


def load():
    return json.loads((ROOT / "data" / "derived.json").read_text("utf-8")), json.loads((ROOT / "web" / "instruments" / "pack.json").read_text("utf-8"))


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    source = Path(sys.argv[1])
    options = json.loads(source.read_text("utf-8"))
    if isinstance(options.get("heard"), str):
        options["heard"] = json.loads((source.parent / options["heard"]).read_text("utf-8"))
    print(order(options, *load()))
