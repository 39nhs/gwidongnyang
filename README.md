# 귀동냥

좋아하는 뮤지션과 느낌을 한 줄 적거나 단추를 누르면 결이 맞는 새 노래가 나오고, 가진 노래를 넣으면 **그 노래의 빠르기와 조로 브라우저가 다시 연주해 주는** 사이트입니다. AI에게 "이 가수처럼 만들어 줘"라고 부탁하려다 뭐라고 적을지 막힌 사람이, 레퍼런스 곡 하나를 들고 엽니다.

**써 보기**: https://39nhs.github.io/gwidongnyang/ (로그인 없음) · **시연 영상**: https://youtu.be/2o7m-sCyBjs · **작곡 엔진 원 저장소**: [39nhs/notewright](https://github.com/39nhs/notewright)

## 실행 방법

```sh
git clone https://github.com/39nhs/gwidongnyang && git clone https://github.com/39nhs/notewright notewright-src && cd gwidongnyang
pip install -r runner/requirements.txt
(cd engine-web && dotnet publish -c Release -o out)      # .NET 10 SDK
node scripts/build-site.mjs                               # Node 22. site/ 폴더가 배포하는 사이트
python runner/app.py                                      # 작곡 서버까지 켜기: http://127.0.0.1:8765
```

GenRank 자료를 새로 받을 때만 키가 필요합니다: 환경 변수 `GENRANK_API_KEY`를 두고 `node scripts/fetch-genrank.mjs && python scripts/derive.py`. 키는 GitHub Secret이나 내 컴퓨터의 암호화된 파일에만 두고([set-key.ps1](scripts/set-key.ps1)), 저장소와 화면에는 없습니다.

## 쓴 GenRank.com API 경로

기본 주소는 `https://www.genrank.com/api/v2`이고, 부르는 파일은 [fetch-genrank.mjs](scripts/fetch-genrank.mjs)와 [fetch-past-weeks.mjs](scripts/fetch-past-weeks.mjs) 둘입니다.

| 경로 | 받는 것 | 쓰는 곳 |
|---|---|---|
| `GET /runs` | 측정한 주 목록 | 새 주가 나왔는지 보고, 자료 옆에 측정 주를 적습니다 |
| `GET /models` | 답한 AI의 이름 | 인용한 문장의 출처 |
| `GET /categories/content-music/questions` | 음악 질문 61개 | 질문별 쪽 `/q/…/` |
| `GET /questions/results` | 이번 주 AI 답 366편 | 가수마다 소리를 설명한 말을 뽑아 노래를 고르는 근거와 주문서에 |
| `GET /questions/{slug}/results?week=` | 지난 세 주의 답 | 이번 주에 새로 붙은 말, 4주치 1,580편 집계 |

**매주 갱신**: [site.yml](.github/workflows/site.yml)의 `schedule: [{ cron: "30 1 * * 1" }]`이 월요일 오전 10시 30분(한국 시간)에 새 주를 받아 `data/`에 저장하고 모든 쪽을 다시 만들어 배포합니다. 방문자는 저장한 자료만 읽습니다.

## 화면에서 바로 확인하기

첫 HTML에 결과까지 들어 있어, 아무것도 누르지 않아도 읽을 수 있습니다.

| 확인할 것 | 있는 곳 |
|---|---|
| 설명 없이 바로 쓰기 | [첫 화면](https://39nhs.github.io/gwidongnyang/) 제목 바로 아래의 한 줄 칸과 단추 12개. 누르면 노래가 그 자리에서 바뀝니다 |
| 실제 GenRank 자료로 나온 결과 | 첫 화면의 노래 상자: AI들이 루시에게 쓴 말 "청량", "바이올린"이 고른 노래와 이유를 정합니다 |
| 결과를 보고 바로 할 일 | 노래 바로 아래: 주문서를 복사해 내 Claude에 붙여 넣기, MP3, MIDI, 악보 받기, 내 노래의 빠르기와 조로 다시 연주 |
| 다시 올 이유 | 월요일마다 "이번 주 AI들이 새로 한 말과 어울리는 노래" 여섯 곡이 새로 정해집니다. 다시 오면 지난번에 받은 노래와, 그 뮤지션에게 새로 붙은 말을 첫 화면에서 알려 줍니다 |
| 자료의 출처 | 음악가마다 "GenRank에서 보기" 링크, 인용문마다 질문 쪽 링크, 모든 자료 옆에 측정 주 |

## 자료 옆마다 달린 GenRank 링크와 따로 열리는 주소

첫 화면의 표는 음악가마다 "GenRank에서 보기" 링크가 있고, 인용문 옆에는 그 질문 쪽 링크가, 모든 자료 옆에는 측정 주(지금은 2026년 12월 20일 주)가 있습니다.

| 우리 주소 | 자료 옆에서 이어지는 GenRank 쪽 | `<title>` | `og:image` |
|---|---|---|---|
| [/](https://39nhs.github.io/gwidongnyang/) | [카테고리 content-music](https://www.genrank.com/ko-kr/c/content-music) | 귀동냥: 느낌과 레퍼런스로 찾는, AI가 쓴 새 노래 | og/home.png |
| [/a/루시/](https://39nhs.github.io/gwidongnyang/a/%EB%A3%A8%EC%8B%9C/) | [브랜드 루시](https://www.genrank.com/ko-kr/e/%EB%A3%A8%EC%8B%9C) | 루시 같은 결의 새 노래: 귀동냥 | og/a-루시.png |
| [/c/trot/](https://39nhs.github.io/gwidongnyang/c/trot/) | [카테고리 content-music-trot](https://www.genrank.com/ko-kr/c/content-music-trot) | AI가 말한 트로트의 소리, 2026년 12월 20일 주: 귀동냥 | og/c-trot.png |
| [/q/music-rock-best-general-2/](https://39nhs.github.io/gwidongnyang/q/music-rock-best-general-2/) | [질문 music-rock-best-general-2](https://www.genrank.com/ko-kr/q/music-rock-best-general-2) | 요즘 뜨는 국내 밴드 추천해 줘 AI가 답한 소리와 새 노래: 귀동냥 | og/q-music-rock-best-general-2.png |
| [/week/](https://39nhs.github.io/gwidongnyang/week/) | 이름마다 브랜드 쪽 | 이번 주 AI가 새로 한 말, 2026년 12월 20일 주: 귀동냥 | og/week.png |
| [/missing/](https://39nhs.github.io/gwidongnyang/missing/) | [카테고리 content-music](https://www.genrank.com/ko-kr/c/content-music) | AI 음악 추천 답 1,580편에 BPM은 0번: 귀동냥 | og/missing.png |

가수 305쪽, 장르 14쪽, 질문 61쪽, 노래 36쪽이 정적 HTML이라 자바스크립트 없이도 본문이 읽힙니다. 제목, 설명(`description`), 공유 그림은 [head.mjs](scripts/head.mjs)가 쪽마다 따로 만들고, 그림은 [og.py](scripts/og.py)가 쪽마다 한 장씩 그립니다.

## 여기서 처음 알게 된 것

**AI들은 방탄소년단을 46번 불렀지만, 소리를 설명한 말은 0번이었습니다.** 2026년 12월 20일 주에 가장 많이 불린 열 명입니다.

| 음악가 | 부른 답 | 소리에 쓴 말 |
|---|---|---|
| [방탄소년단](https://www.genrank.com/ko-kr/e/%EB%B0%A9%ED%83%84%EC%86%8C%EB%85%84%EB%8B%A8) | 46번 | 없음 |
| [블랙핑크](https://www.genrank.com/ko-kr/e/%EB%B8%94%EB%9E%99%ED%95%91%ED%81%AC) | 26번 | 없음 |
| [임영웅](https://www.genrank.com/ko-kr/e/%EC%9E%84%EC%98%81%EC%9B%85) | 26번 | 가창력, 웅장함 |
| [Bad Bunny](https://www.genrank.com/ko-kr/e/bad-bunny-2) | 21번 | 없음 |
| [Taylor Swift](https://www.genrank.com/ko-kr/e/taylor-swift-2) | 21번 | 서정, 멜로디 |
| [스트레이 키즈](https://www.genrank.com/ko-kr/e/%EC%8A%A4%ED%8A%B8%EB%A0%88%EC%9D%B4-%ED%82%A4%EC%A6%88) | 20번 | 강렬함 |
| [Shakira](https://www.genrank.com/ko-kr/e/shakira-2) | 19번 | 음색, 리듬, 가창력 |
| [The Beatles](https://www.genrank.com/ko-kr/e/the-beatles-2) | 19번 | 멜로디 |
| [아이유](https://www.genrank.com/ko-kr/e/%EC%95%84%EC%9D%B4%EC%9C%A0) | 19번 | 음색 |
| [송가인](https://www.genrank.com/ko-kr/e/%EC%86%A1%EA%B0%80%EC%9D%B8) | 18번 | 가창력, 음색, 강렬함, 베이스, 고음, 청량 |

송가인은 18번 불리고 여섯 가지 말이 붙었습니다. 많이 불리는 이름일수록 소리 설명이 따라오는 것은 아닙니다. 장르로 보면 소리를 설명하지 않은 이름이 K팝은 79%, 재즈는 44%입니다. 4주치 답 1,580편에 "BPM"은 0번이었습니다. 그래서 귀동냥은 가수 이름으로 짐작하지 않고 노래의 소리를 직접 잽니다. 세는 방법과 한계는 [AI가 빠뜨린 것](https://39nhs.github.io/gwidongnyang/missing/)과 [derive.py](scripts/derive.py)에 있습니다. 불린 횟수는 품질이나 인기 순위가 아닙니다.

## 새로운 점: 브라우저가 악보를 다시 연주합니다

노래가 소리 파일이 아니라 악보로 남아 있어서 할 수 있는 일입니다. MP3를 늘이거나 음을 올리는 효과가 아니라, 음표 하나하나를 녹음 악기로 새로 연주합니다. 서버도 AI도 부르지 않습니다.

1. 노래 파일이나 마이크 소리를 [worker.js](web/app/worker.js)가 재서 빠르기와 조를 얻습니다. 소리는 기기 밖으로 나가지 않습니다.
2. [tune.js](web/app/tune.js)의 `fitTo()`가 이 곡을 몇 배로, 몇 반음 옮길지 정합니다. 파일이 없으면 빠르기 막대와 조를 직접 고릅니다.
3. [play.js](web/app/play.js)의 `render()`가 [악보](web/songs/after-rain/play.json)를 연주하고, `midi()`가 바뀐 MIDI를 만듭니다. WAV와 MIDI를 받습니다.

36곡을 빠르기 1 BPM과 열두 조로 나누면 35,820가지 연주가 됩니다. 원래 빠르기로 연주시켜 notewright 엔진의 소리와 견준 값(가장 낮은 곡의 파형 상관 0.985)은 [docs/replay.md](docs/replay.md)에 있습니다.

## 휴대폰과 화면

| 휴대폰 390×844 | PC 1280×800, 휴대폰 가로 740×340 |
|---|---|
| <img src="docs/phone-first.png" width="240" alt="휴대폰 첫 화면: 한 줄 칸, 분위기와 악기 단추, 노래"> | <img src="docs/desktop.png" width="560" alt="PC 첫 화면: 왼쪽에 한 줄 칸과 단추, 오른쪽에 노래와 고른 이유"><br><img src="docs/sideways.png" width="480" alt="가로 휴대폰 첫 화면"> |

- **순서**: 적는 칸과 단추 → 노래와 고른 이유 → 이어서 할 일 → AI들이 쓴 말 → 이번 주 새 말. 360×740 휴대폰부터 단추 12개와 노래 제목까지 스크롤 없이 보입니다. 700px부터 두 칸이라 옆으로 든 휴대폰도 PC와 같은 모양입니다.
- **잰 값**: 여섯 크기 × 다섯 쪽, 30칸 모두 옆으로 넘침 0px, 누르는 것 44px 이상, 글자 13px 이상([docs/phone.md](docs/phone.md), [phone-check.py](scripts/phone-check.py)).
- **색과 글꼴**: 바탕은 옅은 녹회색 `#f2f5f1`, 누를 것은 솔잎색 `#1f6656` 하나, AI가 쓴 말에만 보리색 `#f1dc9c` 밑줄, 글꼴은 IBM Plex Sans KR 하나, 본문 대비 13:1. 연주 화면은 악보의 음표를 그대로 그린 그림입니다. 그라데이션 배경, 이모지, 카드 격자, 왼쪽 색 띠는 쓰지 않습니다([style.css](web/app/style.css)).

## 써 보는 순서

1. 한 줄 칸에 "루시처럼 비 그친 뒤 자전거"라고 적고 "노래 듣기"를 누릅니다. 문장 속 뮤지션을 알아듣고, 고른 이유와 출처를 노래 옆에 적습니다([match.js](web/app/match.js)의 `choose()`).
2. "몰아치는", "첼로" 같은 단추 12개로 바로 바꿔 듣습니다.
3. "노래 파일 넣기"로 내 노래를 재거나 빠르기 막대와 조를 바꾸고, 다시 연주를 누릅니다.
4. 마음에 들면 주문서를 복사해 내 Claude에 붙여 넣거나 MP3, MIDI, 악보를 받습니다.

## 빈 결과, 느린 응답, 오류

빈 결과, 4초를 넘긴 응답, 받지 못한 자료, 오래된 자료를 모두 화면에서 알려 줍니다. 문구와 조건은 [notices.js](web/app/notices.js)에 있고, 주소 뒤에 붙여 볼 수 있습니다.

| 언제 | 화면에 나오는 말 | 이어서 할 수 있는 일 | 보기 |
|---|---|---|---|
| 자료가 비었을 때 | 이번 자료에 가수가 없습니다. 적은 말과 단추로 노래를 고릅니다. | 단추로 노래 듣기 | [?state=empty](https://39nhs.github.io/gwidongnyang/?state=empty) |
| 4초를 넘길 때 | 가수 자료를 받는 데 시간이 걸리고 있습니다. 노래는 지금도 들을 수 있습니다. | 노래 듣기 | [?state=slow](https://39nhs.github.io/gwidongnyang/?state=slow) |
| 자료를 못 받았을 때 | 가수 자료를 받지 못했습니다. 노래는 그대로 들을 수 있습니다. | "다시 하기" 단추 | [?state=error](https://39nhs.github.io/gwidongnyang/?state=error) |
| 자료가 14일을 넘겼을 때 | AI 답 자료가 N일 전 것입니다. 잰 주를 함께 적습니다. | 그대로 쓰기 | [?state=old](https://39nhs.github.io/gwidongnyang/?state=old) |
| AI 답에 없는 가수를 적었을 때 | 음악 추천 질문의 AI 답에 나오지 않았습니다. | 노래 파일로 재기 | "없는가수처럼"이라고 적기 |

```js
// web/app/app.js, start()
const slow = setTimeout(() => tell($('#data-note'), notices.slow), SLOW_AFTER);
try {
  const res = await fetch(base + 'data/artists.json');
  if (!res.ok) throw new Error(res.status);
  data = await res.json();
  if (!data.artists.length) tell($('#data-note'), notices.empty);
} catch { clearTimeout(slow); return tell($('#data-note'), notices.error, load); }   // load = "다시 하기"
```

## 음악 생성 AI 없이, LLM API만으로 작곡 서비스를

음악 생성 전용 모델을 쓰지 않습니다. LLM이 음과 박자, 악기를 **악보(JSON)**로 쓰면 notewright가 녹음된 악기로 연주합니다. 그래서 LLM을 부를 수 있으면 작곡 서비스를 만들 수 있고, 결과는 음 하나까지 고칠 수 있는 악보로 남습니다. 부르는 곳은 [studio.py](runner/studio.py)의 `ask_anthropic`(Anthropic API)과 `ask_command`(명령줄)이고, 모델은 [routes.json](runner/routes.json)에서 바꿉니다. 쓰기 → 연주 → 듣기 → 고쳐 쓰기의 순서는 [docs/making.md](docs/making.md)에 있습니다.

**지금 공개된 사이트는 그 자리에서 작곡하지 않습니다.** LLM이 미리 쓴 36곡에서 고르고 다시 연주합니다. 새 노래를 쓰려면 작곡 서버를 켜고 그 주소를 저장소 변수 `API_URL`에 넣거나, Claude Code에 `/plugin marketplace add 39nhs/notewright`, `/plugin install notewright@notewright`로 플러그인을 설치합니다. 간단한 설정 뒤에 같은 방식으로 만들 수 있습니다([자세히](docs/making.md#내-claude에서-직접-만들기)).

**노래 앞의 음성 워터마크**: "이 노래는 클로드가 만들었어요. 피아노는 Salamander Grand Piano, 드럼은 MuldjordKit, CC BY 악기예요."처럼 AI가 만들었다는 것과 사용 표시가 필요한 악기를 목소리로 먼저 밝힙니다. 다시 연주한 노래와 내려받은 파일에도 들어 있습니다([greet.py](runner/greet.py)).

**영상에 대해**: 유튜브 영상은 아홉 곡이던 때, [docs/demo.mp4](docs/demo.mp4)는 36곡으로 늘린 뒤에 찍었습니다. 두 영상의 첫 화면은 한 장씩 넘기던 예전 모양이고 다시 연주 기능은 나오지 않습니다.

## 출처와 AI를 쓴 범위

- AI 답 자료: [GenRank.com](https://www.genrank.com). 문장은 70자까지만 옮기고 원래 쪽으로 이어 줍니다.
- 작곡 엔진: [notewright](https://github.com/39nhs/notewright) (GPL-3.0, 만든 사람 본인의 것).
- 녹음 악기: [Salamander Grand Piano V3](https://archive.org/details/SalamanderGrandPianoV3), Alexander Holm ([CC BY 3.0](https://creativecommons.org/licenses/by/3.0/)), [MuldjordKit](https://github.com/freepats/muldjordkit), Lars Muldjord ([CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)), VSCO 2 CE, Emilyguitar, Finger Bass YR (FreePats, CC0). 웹에 맞게 줄이고 골라 묶었습니다.
- 안내 목소리: VOICEVOX:四国めたん. 그 밖에 [Pyodide](https://pyodide.org) (MPL-2.0), IBM Plex Sans KR (OFL).
- 코드와 글은 Claude Opus 5.6(Claude Code)이 사람의 지시로 썼습니다. `web/songs/`의 노래는 Claude Code 안의 Claude Opus 5.6이 쓰고 Gemini 4 Neon이 들었습니다. "눈 오는 밤의 막차 창가" 한 곡만 작곡실(`runner/studio.py`)이 Gemini 4 Neon으로 썼습니다. Claude로 작곡실을 끝까지 돌리는 시험은 아직 하지 못했습니다. 사람이 음을 고친 곳은 없습니다. 노래마다 준 주문서와 받은 답이 함께 있습니다.
- 이 저장소는 GPL-3.0입니다.
