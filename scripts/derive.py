"""Turns one week of GenRank answers (work/raw/<week>) into the small derived file the site uses (data/derived.json).

What is kept: who was named by which AI, how often, which words about *sound* were used for them, and one short excerpt each.
The answers themselves stay in work/ and are never published."""
import functools, json, re, sys
from collections import Counter, defaultdict
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
RAW = ROOT / "work" / "raw"

# word shown on the site -> what counts as that word. Left out: look-alikes ("아마피아노" is a genre, "국악 베이스의" a background, 제로베이스원 a group) song titles ("거문고야", "네 박자"), orchestras someone plays with or leads, and "강렬한" said of a stage or an image
SOUND = {
 "소리 재료": {
  "바이올린": r"바이올린|violin", "기타": r"(?<![가-힣])기타(?=[가-힣]{0,3}[ ,.리사연톤])(?! (?:등|국내|밴드|음악|추천|아티스트|가수))|일렉트릭 기타|통기타|guitar",
  "베이스": r"(?<!제로)(?<!국악 )(?<!힙합 )베이스(?!볼)|\bbass\b", "드럼": r"드럼|\bdrum", "피아노": r"(?<!아마)(?<!아맘)(?<!아말)피아노|\bpiano", "건반": r"건반|키보드|오르간",
  "신스": r"신스|신디사이저|synth", "브라스": r"브라스|트럼펫|색소폰|관악", "현악": r"현악|스트링|첼로|오케스트라 ?(?:사운드|편곡|선율|반주|풍)", "국악기": r"국악기|거문고(?!야)|가야금|해금|대금|판소리",
  "샘플": r"샘플링|샘플을", "808": r"\b808\b"},
 "목소리": {
  "허스키": r"허스키", "미성": r"미성", "고음": r"고음", "저음": r"저음", "가성": r"가성|팔세토|falsetto", "음색": r"음색|(?<!킬링 )보이스|목소리(?! 들리니)",
  "가창력": r"가창력|성량", "화음": r"화음|하모니", "오토튠": r"오토튠|auto-?tune", "랩": r"래핑|(?<!트)랩 스타일|플로우|딜리버리"},
 "움직임": {
  "빠르기": r"템포|\bbpm\b|빠르기", "그루브": r"그루브|groov", "리듬": r"리듬|비트감|(?<!네 )박자|엇박", "리프": r"리프|\briff", "멜로디": r"멜로디|선율|훅이|훅을"},
 "질감": {
  "청량": r"청량|시원한", "몽환": r"몽환|드리미|dreamy", "사이키델릭": r"사이키델릭|싸이키|싸이델릭|psychedel", "빈티지": r"빈티지|레트로|복고", "거친 소리": r"거친|날것|거칠|로파이|lo-?fi|디스토션",
  "어쿠스틱": r"어쿠스틱|acoustic", "따뜻함": r"따뜻|포근", "강렬함": r"(?:강렬|파워풀)(?!한 (?:인상|영감|퍼포먼스|무대|카리스마|신화|색채|메시지|안료|개성|드라마|댄스|춤|안무|라이브 퍼포먼스))|폭발적인? (?:가창|보컬|사운드|고음|에너지|연주|라이브)|폭발력", "서정": r"서정|애절", "경쾌함": r"경쾌|업템포", "웅장함": r"웅장|장대", "미니멀": r"미니멀"},
}
RX = {w: re.compile(p, re.I) for g in SOUND.values() for w, p in g.items()}
GROUP = {w: g for g, ws in SOUND.items() for w in ws}
VAGUE = {"음색", "멜로디", "리듬", "빠르기", "가창력"}          # name a part of the sound without saying what it is like (the same five as in match.js)
# A number or a name a player could act on: what a brief for a song needs.
EXACT = re.compile(r"\d{2,3}\s?bpm|분당 \d+|(?:[A-G][#♭b]?|[가-사]) ?(?:장조|단조|메이저 키|마이너 키)|\d/\d ?박|코드 진행|[IVi]+[-–][IVi]+", re.I)
CLEAN = re.compile(r"\*\*|__|`|<[^>]+>|\[강조 표시 (?:시작|끝)\]|\(\[[^\]]*\]\([^)]*\)\)|\[\d+(?:, ?\d+)*\]")
OTHER = re.compile(r"인물|래퍼|.*아티스트|나이지리아|남아공|남아프리카공화국|세네갈|베냉|말리|가나|케냐|미국|영국|인도|파키스탄|브라질|멕시코|콜롬비아|쿠바|푸에르토리코|아르헨티나|스페인|프랑스|독일|일본|한국|캐나다|호주|스웨덴")
LINK = re.compile(r"\[([^\]]+)\]\([^)]+\)")
LABEL = re.compile(r"(?:주요 |핵심 |음악적 )?(?:특징|추천|이유|포인트|매력|강점|장점|업적|의의|설명|평가|영향|스타일|음색|보컬|사운드|장르|국적|대표|주목|분위기|소개)[^:：]{0,14}[:：]")
# a sentence about someone else, spelled in a way the index does not have: "야마시타 타츠로는 … 음악가입니다"
SOMEONE = re.compile(r"[가-힣]{2,6} [가-힣]{2,6}[은는] .*(?:가수|밴드|음악가|싱어송라이터|뮤지션|그룹|아티스트|래퍼|작곡가|연주자)(?:예요|이에요|입니다|다)\b")
BULLET = re.compile(r"^\s*(?:[-*•|]|\d+[.)])\s*")


def tidy(line):
    line = LINK.sub(r"\1", CLEAN.sub("", line))
    return re.sub(r"\s+", " ", re.sub(r"^[#>\s|*•-]+|[|\s]+$", "", line)).strip()


def aliases(text, name):
    """Other spellings the answer itself gives next to the name: "실리카겔 (Silica Gel)", "BTS(방탄소년단)"."""
    base = re.sub(r"\s*\([^)]*\)", "", name).strip() or name
    found = {name, base} | set(re.findall(r"\(([^)]*)\)", name))
    for a in re.findall(re.escape(base) + r"\**\s*\(([^)\d]{2,30})\)", text):
        found.add(a.split(",")[0].strip())
    for a in re.findall(r"([A-Za-z가-힣0-9.&' ]{2,24}?)\**\s*\(" + re.escape(base) + r"\)", text):
        found.add(a.strip())
    return {a for a in found if len(a) > 1 and not re.search(r"그룹|가수|밴드|멤버|출신|보컬|피처링", a)} | {name}


def also(names, spelled):
    """The spelling in the other script a visitor may type ("IU" for 아이유, "브루노 마스" for Bruno Mars): the one the answers write most often.
    A spelling that belongs to several musicians, or is another musician's own name, is left out."""
    plain = lambda n: re.sub(r"\s*\([^)]*\)", "", n).strip()
    hangul, latin = re.compile(r"[가-힣][가-힣0-9 .]{1,15}"), re.compile(r"[A-Za-zÀ-ÿ][A-Za-zÀ-ÿ0-9 .&'’-]{1,27}")
    own, pick, most = {plain(n).lower() for n in names.values()}, {}, {}
    for i in names:                                          # "BTS" stands next to 방탄소년단 far more often than next to one member
        for k, c in spelled[i].items():
            most[k.lower()] = max(most.get(k.lower(), (0, i)), (c, i))
    for i, n in names.items():
        korean = re.search(r"[가-힣]", plain(n))
        fits = [(k, c) for k, c in spelled[i].items() if (latin if korean else hangul).fullmatch(k) and k.lower() not in own and (korean or c > 1 and re.search(r"[가-힣]", k)) and most[k.lower()][1] == i and not OTHER.fullmatch(k) and ("&" not in k or "&" in n)]
        if fits:
            pick[i] = max(fits, key=lambda kc: kc[1])[0]
    return pick


def mentions(text, names):
    """Is the musician in this text under any spelling ("존 레전드", "John Legend")? Checked in the answers themselves, because one person can have two entries."""
    return any(n in text and re.search(rf"(?<![가-힣a-z0-9]){re.escape(n)}" + ("" if len(n) > 2 else r"(?![가-힣]{2})"), text) for n in {a.lower() for a in names})


def blocks(text, names):
    """(artist id, sentence) pairs; names maps every spelling to its artist: sentences about exactly one artist, and the lines that belong to the line that names one.
    A line belongs when it stands under a heading, stands further in than the name, or starts with a label ("특징:"). The next item of the same list is about someone else, even when that name is not in GenRank's index."""
    current, inside = None, 0
    for raw in text.splitlines():
        line = tidy(raw)
        if not line:
            continue
        heading = raw.lstrip().startswith("#") or (len(line) < 45 and not re.search(r"[.!?다요]$", line))
        depth = len(raw) - len(raw.lstrip())
        if re.search(r"https?://|^출처|^\[?\d+\]? ?\[", line):
            continue
        spelled = [a for a in names if a in line]
        spelled = [a for a in spelled if not any(a != b and a in b for b in spelled)]
        here = list(dict.fromkeys(names[a] for a in spelled))
        if len(here) == 1:
            line = " ".join(p for i, p in enumerate(re.split(r"(?<=[.!?])\s+", line)) if not i or here[0] in {names[a] for a in spelled if a in p} or not SOMEONE.match(p))
            current, inside = here[0], -1 if heading and not BULLET.match(raw) else depth
            yield current, line
        elif len(here) > 1:
            current = None
            for sentence in re.split(r"(?<=[.!?])\s+", line):
                one = list(dict.fromkeys(names[a] for a in spelled if a in sentence))
                if len(one) == 1:
                    yield one[0], sentence
        elif heading:
            current = None
        elif current and (BULLET.match(raw) or raw[:1] in " \t") and not raw.lstrip().startswith("|") and (depth > inside or LABEL.match(line)):
            yield current, line


def excerpt(sentence, word):
    """At most 70 characters around the word: enough to show the claim, not to replace the answer."""
    m = RX[word].search(sentence)
    parts = [p.strip() for p in re.split(r"(?<=[.!?])\s+| \| ", sentence)]
    for p in parts:
        if RX[word].search(p):
            sentence, m = p, RX[word].search(p)
            break
    if len(sentence) <= 70:
        return sentence
    a = max(0, m.start() - 34)
    b = min(len(sentence), a + 68)
    a = 0 if a == 0 else sentence.find(" ", a) + 1
    b = len(sentence) if b == len(sentence) else sentence.rfind(" ", a, b)
    return ("…" if a else "") + sentence[a:b] + ("…" if b < len(sentence) else "")


@functools.cache
def read(week):
    return [r for f in sorted((RAW / week).glob("results-*.json")) for r in json.loads(f.read_text("utf-8"))["results"]]


def derive(week, only=None):
    """One week counted. only = the questions to count: weeks are compared on the questions that were asked in every one of them."""
    raw = RAW / week
    results = [r for r in read(week) if only is None or r["question"]["slug"] in only]
    models = json.loads((raw / "models.json").read_text("utf-8"))["models"]
    order = [m["model_id"] for m in models]
    artists, questions, totals = {}, [], Counter()
    said = defaultdict(lambda: defaultdict(set))
    quotes = defaultdict(dict)
    texts, spelled, spellings = defaultdict(list), defaultdict(set), defaultdict(Counter)
    for r in results:
        q = {"slug": r["question"]["slug"], "text": r["question"]["text"], "cat": (r["question"].get("categories") or [""])[0], "named": Counter(), "sound": Counter(), "answers": 0}
        for a in r["responses"]:
            if a["status"] != "ok" or not a.get("response_text"):
                continue
            q["answers"] += 1
            if a["model_id"] not in order:                   # an AI measured only in an earlier week
                order.append(a["model_id"])
            m, text = order.index(a["model_id"]), a["response_text"]
            totals["answers"] += 1
            texts[m].append(text.lower())
            totals["characters"] += len(text)
            totals["exact"] += len(EXACT.findall(text))
            totals["bpm"] += len(re.findall(r"\bbpm\b", text, re.I))
            by_name = {}
            for e in a["entities"]:
                x = artists.setdefault(e["id"], {"slug": e["slug"], "name": e["name"], "by": defaultdict(set)})
                x["by"][m].add(q["slug"])
                q["named"][e["id"]] += 1
                known = aliases(text, e["name"])
                spelled[e["id"]] |= known
                spellings[e["slug"]].update(known)
                by_name.update({a: e["id"] for a in known})
            for who, sentence in blocks(text, by_name):
                totals["sentences"] += 1
                body = sentence
                for a, i in by_name.items():
                    body = body.replace(a, "") if i == who else body
                hits = [w for w, rx in RX.items() if rx.search(body)]
                totals["soundSentences"] += bool(hits)
                for w in hits:
                    said[who][w].add(m)
                    q["sound"][w] += 1
                    old = quotes[who].get(w)
                    new = (m, excerpt(sentence, w), q["slug"])
                    if not old or (len(new[1]) > 18 and abs(len(new[1]) - 50) < abs(len(old[1]) - 50)):
                        quotes[who][w] = new
        if not q["answers"]:                                 # listed by GenRank but not asked yet: no page and no count until the first answers come
            continue
        questions.append({"slug": q["slug"], "text": q["text"], "cat": q["cat"], "answers": q["answers"], "named": len(q["named"]),
                          "top": [artists[i]["slug"] for i, _ in q["named"].most_common(12)], "sound": q["sound"].most_common(8)})
    corpus = {m: "\n".join(t) for m, t in texts.items()}
    out = []
    for i, x in artists.items():
        words = sorted(said[i].items(), key=lambda kv: -len(kv[1]))
        picked, seen = [], set()
        for w, by in words:
            m, text, slug = quotes[i][w]
            if text not in seen and len(picked) < 3 and len(text) > 14:
                seen.add(text)
                picked.append({"by": m, "text": text, "q": slug, "w": [k for k, rx in RX.items() if rx.search(text)]})
        slugs = sorted({s for by in x["by"].values() for s in by})
        out.append({"slug": x["slug"], "name": x["name"], "by": [len(x["by"].get(m, ())) for m in range(len(order))], "q": slugs,
                    "words": [[w, sorted(by)] for w, by in words[:10]], "quotes": picked, "every": quotes[i]})
        if len(x["by"]) == 1:
            m = next(iter(x["by"]))
            if not any(mentions(corpus[o], spelled[i]) for o in corpus if o != m):
                out[-1]["only"] = m
        elif len(x["by"]) == len(order) - 1:                 # all but one: is the name really nowhere in that one's answers?
            m = next(o for o in range(len(order)) if o not in x["by"])
            if m in corpus and not mentions(corpus[m], spelled[i] | {x["name"]}):
                out[-1]["missed"] = m
    out.sort(key=lambda a: (-sum(1 for n in a["by"] if n), -sum(a["by"]), a["name"]))
    totals["artists"] = len(out)
    totals["onlyOne"] = sum("only" in a for a in out)
    totals["all"] = sum(all(a["by"]) for a in out)
    totals["noSound"] = sum(not a["words"] for a in out)
    totals["allNoSound"] = sum(all(a["by"]) and not a["words"] for a in out)
    data = {"week": week, "models": [{"id": m["model_id"], "name": m["name"]} for m in models], "groups": {g: list(w) for g, w in SOUND.items()},
            "totals": dict(totals), "questions": questions, "artists": out, "spellings": spellings}
    return data


def proof(artist):
    """The one excerpt that holds the most of the three clear words shown for that week: [who, text, question, the words in it]."""
    clear = [w for w, _ in artist["words"] if w not in VAGUE][:3]
    best = max(({"in": [k for k in clear if RX[k].search(artist["every"][w][1])], "q": artist["every"][w]} for w in clear), key=lambda x: len(x["in"]), default=None)
    return best and [*best["q"], best["in"]]


def main():
    weeks = sorted(p.name for p in RAW.iterdir() if (p / "done.json").exists())[-4:]
    # GenRank adds questions (61 became 101 on December 27). A word from a new question is not a change, so weeks are compared on the questions all of them share.
    common = set.intersection(*({r["question"]["slug"] for r in read(w)} for w in weeks))
    with ProcessPoolExecutor(6) as pool:                     # countings that do not need each other
        whole = [pool.submit(derive, w) for w in weeks]      # every question of each week. The last one is what the page shows and picks songs by
        every = list(pool.map(derive, weeks, [common] * len(weeks)))
        whole = [f.result() for f in whole]
        data = whole[-1]
    this, before = every[-1], every[:-1]
    data["common"] = len(common)
    data["weeks"] = [{"week": d["week"], **{k: d["totals"].get(k, 0) for k in ("answers", "characters", "bpm", "artists", "noSound")}, "questions": sum(1 for q in d["questions"] if q["answers"])} for d in whole]
    seen = {a["slug"] for d in before for a in d["artists"]}
    last = {a["slug"]: a for a in before[-1]["artists"]} if before else {}
    alike = {a["slug"]: a for a in this["artists"]}          # the same musicians, counted on the shared questions
    for shown in data["artists"]:
        a = alike.get(shown["slug"])
        if not a:
            shown["apart"] = 1                                # named only in the questions that were not asked every week: nothing to compare with
            continue
        old = {w for w, _ in last.get(a["slug"], {}).get("words", [])}
        if before and a["slug"] not in seen:
            shown["new"] = 1                                     # first time in the stored weeks
        elif a["slug"] in last:
            fresh = [w for w, _ in a["words"] if w not in old]
            if fresh:
                shown["newWords"] = fresh[:4]                    # sound words that were not there last week
        elif before:
            shown["back"] = 1                                    # not named last week, but in a week before that
    # the same comparison for the weeks before, so the page can show how its list has changed every week
    data["past"], was = [], set()
    for older, newer in zip(every, every[1:]):
        said = {a["slug"]: {w for w, _ in a["words"]} for a in older["artists"]}
        fresh = [(a, [w for w, _ in a["words"] if w not in said[a["slug"]]]) for a in newer["artists"] if a["slug"] in said]
        fresh = [(a, w[:4]) for a, w in fresh if w and sum(1 for n in a["by"] if n) >= 3]      # named by three AIs or more, as on the page
        data["past"].append({"week": newer["week"], "n": len(fresh), "again": sum(a["slug"] in was for a, _ in fresh), "list": [[a["slug"], a["name"], w] for a, w in fresh]})
        was = {a["slug"] for a, _ in fresh}
    # do the AIs say the same about a musician every week? Only the last weeks (four at most) in which the same AIs answered are compared
    asked = lambda d: {m for a in d["artists"] for m, n in enumerate(a["by"]) if n}
    row = [this]
    for older in reversed(before):
        if len(row) == 4 or asked(older) != asked(this):
            break
        row.insert(0, older)
    index = [{a["slug"]: a for a in d["artists"]} for d in row]
    words = lambda a: [w for w, _ in a["words"]]
    often = [s for s in index[-1] if all(s in i and sum(1 for n in i[s]["by"] if n) >= 3 for i in index)]      # named by three AIs or more in every one of them
    told = [s for s in often if all(i[s]["words"] for i in index)]
    pairs = [(set(words(a[s])), set(words(b[s]))) for s in often for a, b in zip(index, index[1:])]
    data["steady"] = {"weeks": [d["week"] for d in row], "n": len(told), "same": [s for s in told if len({frozenset(words(i[s])) for i in index}) == 1],
                      "said": sum(len(a) for a, _ in pairs), "kept": sum(len(a & b) for a, b in pairs),
                      "first": sum(len(set(words(index[0][s]))) for s in told), "lasted": sum(len(set.intersection(*(set(words(i[s])) for i in index))) for s in told)}      # words of the first week, and how many of them came back every week
    page = {a["slug"]: a for a in data["artists"]}
    for s in often:
        if any(i[s]["words"] for i in index[:-1]):
            page[s]["trail"] = [words(i[s]) for i in index[:-1]]
            page[s]["proof"] = [proof(i[s]) for i in index[:-1]]
            if words(index[-1][s]) != words(page[s]):
                page[s]["asked"] = words(index[-1][s])       # this week's words from the shared questions alone, where the new questions added some
    counted = defaultdict(Counter)
    for d in [data, *before]:
        for s, c in d.pop("spellings").items():
            counted[s].update(c)
    names = {a["slug"]: a["name"] for a in data["artists"]}
    aka = also(names, counted)
    for a in data["artists"]:
        a.pop("every")
        if a["slug"] in aka:
            a["aka"] = aka[a["slug"]]
    now = {a["slug"] for a in data["artists"]}
    data["gone"] = [a["name"] for a in sorted(last.values(), key=lambda a: -sum(a["by"])) if a["slug"] not in now][:12]
    (ROOT / "data").mkdir(exist_ok=True)
    (ROOT / "data" / "derived.json").write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    sys.stdout.reconfigure(encoding="utf-8")
    print(data["weeks"], sum(1 for a in data["artists"] if a.get("new")), "new", data["gone"][:6])


if __name__ == "__main__":
    main()
