# 귀동냥

좋아하는 뮤지션과 느낌을 한 줄 적거나 단추를 누르면 결이 맞는 새 노래가 나오고, **흥얼거린 선율과 내 목소리로 만든 악기를 넣어 브라우저가 처음부터 다시 연주해 주는** 사이트입니다. AI에게 "이 가수처럼 만들어 줘"라고 부탁하려다 뭐라고 적을지 막힌 사람이, 레퍼런스 곡 하나를 들고 엽니다.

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
| `GET /questions/results` | 이번 주 AI 답 366편 | 가수마다 소리를 설명한 말을 뽑아 노래를 고르는 근거와 주문서에, AI 한 곳만 부른 음악가 찾기에 |
| `GET /questions/{slug}/results?week=` | 지난 세 주의 답 | 이번 주에 새로 붙은 말, 4주치 1,580편 집계 |

**매주 갱신**: [site.yml](.github/workflows/site.yml)의 `schedule: [{ cron: "30 1 * * 1" }]`이 월요일 오전 10시 30분(한국 시간)에 새 주를 받아 `data/`에 저장하고 모든 쪽을 다시 만들어 배포합니다. 방문자는 저장한 자료만 읽습니다. API가 오류를 주면 지난 주 자료를 그대로 두고 [까닭을 화면에 알립니다](#빈-결과-느린-응답-오류).

## 화면에서 바로 확인하기

첫 HTML에 결과까지 들어 있어, 아무것도 누르지 않아도 읽을 수 있습니다.

| 확인할 것 | 있는 곳 |
|---|---|
| 설명 없이 바로 쓰기 | [첫 화면](https://39nhs.github.io/gwidongnyang/) 제목 바로 아래의 한 줄 칸과 단추 12개. 누르면 노래가 그 자리에서 바뀝니다 |
| 실제 GenRank 자료로 나온 결과 | 첫 화면의 노래 상자: AI들이 루시에게 쓴 말 "청량", "바이올린"이 고른 노래와 이유를 정합니다 |
| 결과를 보고 바로 할 일 | 노래 바로 아래: 주문서를 복사해 내 Claude에 붙여 넣기, MP3, MIDI, 악보 받기, "노래 보내기"로 친구에게 주소 보내기. 그 아래 작업대에서 흥얼거린 선율, 내 소리, 이펙터, 빠르기와 조를 바꿔 다시 연주 |
| 이 자료로만 알 수 있는 것 | "GPT-6 Luna는 아이유를 한 번도 부르지 않았습니다": 다른 다섯 곳은 모두 부른 음악가 66명을, 쓰는 AI마다 단추로 봅니다. "AI 한 곳에만 물었다면 몰랐을 음악가 388명": 좋아하는 가수와 장르도 소리말도 겹치는 낯선 이름 |
| 다시 올 이유 | 월요일마다 "이번 주 AI들이 새로 한 말과 어울리는 노래" 여섯 곡이 새로 정해집니다. 다시 오면 지난번에 받은 노래와, 그 뮤지션에게 새로 붙은 말을 첫 화면에서 알려 줍니다 |
| 휴대폰에서 쓰기 | 탭 일곱 개가 창 위에 남아, 아래로 내려도 한 번에 옮겨 갑니다. 노래를 틀고 내려가면 같은 줄에 "멈추기"가 나옵니다. 한 손으로 누르는 단추는 모두 높이 44px 이상이고 옆으로 넘치는 화면이 없습니다([여섯 크기로 잰 값과 사진](docs/phone.md)) |
| 자료가 비거나 늦거나 오류일 때 | 모든 쪽 맨 아래의 "자료 상태"와 [안내 다섯 가지](https://39nhs.github.io/gwidongnyang/status/). 노래는 그동안에도 들립니다 |
| 자료의 출처 | 음악가마다 "GenRank에서 보기" 링크, 인용문마다 질문 쪽 링크, 모든 자료 옆에 측정 주 |

## 자료 옆마다 달린 GenRank 링크와 따로 열리는 주소

첫 화면의 낯선 음악가 목록은 이름마다 "GenRank에서 보기" 링크가 있고, 인용문 옆에는 그 질문 쪽 링크가, 모든 자료 옆에는 측정 주(지금은 2026년 12월 20일 주)가 있습니다.

| 우리 주소 | 자료 옆에서 이어지는 GenRank 쪽 | `<title>` | `og:image` |
|---|---|---|---|
| [/](https://39nhs.github.io/gwidongnyang/) | [카테고리 content-music](https://www.genrank.com/ko-kr/c/content-music) | 귀동냥: 느낌과 레퍼런스로 찾는, AI가 쓴 새 노래 | og/home.png |
| [/a/루시/](https://39nhs.github.io/gwidongnyang/a/%EB%A3%A8%EC%8B%9C/) | [브랜드 루시](https://www.genrank.com/ko-kr/e/%EB%A3%A8%EC%8B%9C) | 루시 같은 결의 새 노래: 귀동냥 | og/a-루시.png |
| [/c/trot/](https://39nhs.github.io/gwidongnyang/c/trot/) | [카테고리 content-music-trot](https://www.genrank.com/ko-kr/c/content-music-trot) | AI가 말한 트로트의 소리, 2026년 12월 20일 주: 귀동냥 | og/c-trot.png |
| [/q/music-rock-best-general-2/](https://39nhs.github.io/gwidongnyang/q/music-rock-best-general-2/) | [질문 music-rock-best-general-2](https://www.genrank.com/ko-kr/q/music-rock-best-general-2) | 요즘 뜨는 국내 밴드 추천해 줘 AI가 답한 소리와 새 노래: 귀동냥 | og/q-music-rock-best-general-2.png |
| [/week/](https://39nhs.github.io/gwidongnyang/week/) | 이름마다 브랜드 쪽 | 이번 주 AI가 새로 한 말, 2026년 12월 20일 주: 귀동냥 | og/week.png |
| [/only/](https://39nhs.github.io/gwidongnyang/only/) | 이름마다 브랜드 쪽 | AI 한 곳만 부른 음악가 388명, 2026년 12월 20일 주: 귀동냥 | og/only.png |
| [/missing/](https://39nhs.github.io/gwidongnyang/missing/) | [카테고리 content-music](https://www.genrank.com/ko-kr/c/content-music) | AI 음악 추천 답 1,580편에 BPM은 0번: 귀동냥 | og/missing.png |

가수 305쪽, 장르 14쪽, 질문 61쪽, 노래 36쪽이 정적 HTML이라 자바스크립트 없이도 본문이 읽힙니다. 제목, 설명(`description`), 공유 그림은 [head.mjs](scripts/head.mjs)가 쪽마다 따로 만들고, 그림은 [og.py](scripts/og.py)가 쪽마다 한 장씩 그립니다.

## 여기서 처음 알게 된 것: GPT-6 Luna는 아이유를 한 번도 부르지 않았습니다

2026년 12월 20일 주에 음악 질문 61개를 똑같이 물었을 때, 다른 AI 다섯 곳은 모두 [아이유](https://www.genrank.com/ko-kr/e/%EC%95%84%EC%9D%B4%EC%9C%A0)를 불렀고(합쳐서 19번) GPT-6 Luna의 답 61편에는 "아이유"도 "IU"도 없습니다. 이렇게 **한 곳만 빼놓은 음악가가 66명**입니다. 첫 화면의 "숨은 음악가"에서 자기가 쓰는 AI를 누르면 그 AI가 부르지 않은 이름과, 그 결의 새 노래가 나옵니다.

| 부르지 않은 AI | 명 | 다른 다섯 곳이 많이 부른 이름 |
|---|---|---|
| GPT-6 Luna | 24 | 아이유 19번, 박효신 10번, 정명훈 9번 |
| Naver AI Briefing | 15 | ILLIT 9번, Nirvana 9번, 안숙선 6번 |
| Naver AI Tab | 15 | Bruno Mars 10번, TWICE 10번, 조용필 8번 |
| Claude Haiku 5.5 | 5 | 베이비몬스터 7번, NMIXX 6번, 악단광칠 6번 |
| Gemini 3.5 Flash-Lite | 5 | 리센느 9번, 산울림 6번, 추다혜차지스 5번 |
| Google AI Overviews | 2 | 소녀시대 8번, 부활 5번 |

질문마다 답 한 편씩을 본 것이라 그 AI가 모르는 이름이라는 뜻은 아닙니다. GenRank의 이름표에 없더라도 답 원문에 한글이나 영문 표기가 있으면 뺐습니다([derive.py](scripts/derive.py)의 `missed`).

### 거꾸로, AI 한 곳에만 물었다면 몰랐을 음악가 388명

2026년 12월 20일 주에 AI 여섯 곳이 부른 음악가는 901명이고, **그 가운데 388명(43%)은 한 곳의 답에만 나왔습니다.** 이름을 가장 많이 댄 Claude Haiku 5.5도 496명이었습니다. 어느 AI에게 묻느냐에 따라 만날 수 있는 음악가가 달라진다는 뜻이고, 여러 AI의 답을 같은 질문으로 나란히 잰 GenRank 자료가 있어야 셀 수 있습니다.

귀동냥은 이 388명에서 **좋아하는 가수와 같은 장르 질문에 나오고 같은 소리말로 불린 낯선 이름**을 찾아 줍니다([match.js](web/app/match.js)의 `rare()`). 가수를 고르면 그 가수에 맞는 이름이 나오고, 첫 화면에는 여섯 짝이 있습니다.

| 이 가수를 | 낯선 이름 | 겹친 소리말 | AI가 쓴 문장 | 부른 AI |
|---|---|---|---|---|
| 태연을 좋아하면 | [벤](https://www.genrank.com/ko-kr/e/%EB%B2%A4) | 강렬함 | "벤: 폭발적인 고음과 애절한 감성으로 《또 오해영》의 '꿈처럼', 《호텔 델루나》의 '내 목소리 들리니' 등을 불렀습니다." ([질문](https://www.genrank.com/ko-kr/q/music-ballad-best-general-3)) | Gemini 3.5 Flash-Lite |
| 데이식스를 좋아하면 | [킥플립](https://www.genrank.com/ko-kr/e/%ED%82%A5%ED%94%8C%EB%A6%BD) | 청량 | "킥플립은 JYP 엔터테인먼트의 신인 보이그룹으로, 활기차고 청량한 소년 콘셉트를 가지고 있습니다." ([질문](https://www.genrank.com/ko-kr/q/music-kpop-best-general-6)) | Naver AI Briefing |
| 크러쉬를 좋아하면 | [따마](https://www.genrank.com/ko-kr/e/%EB%94%B0%EB%A7%88) | 그루브 | "따마(THAMA) — 부드러운 음색과 편안한 그루브가 강점." ([질문](https://www.genrank.com/ko-kr/q/music-ballad-best-general-4)) | GPT-6 Luna |
| 조성진을 좋아하면 | [재클린 뒤 프레](https://www.genrank.com/ko-kr/e/%EC%9E%AC%ED%81%B4%EB%A6%B0-%EB%92%A4-%ED%94%84%EB%A0%88) | 현악 | "재클린 뒤 프레 (Jacqueline du Pré): 엘가의 첼로 협주곡 등으로 비극적이면서도 영혼을 울리는 연주를 남긴…" ([질문](https://www.genrank.com/ko-kr/q/classical-performers-acclaimed-ko)) | Gemini 3.5 Flash-Lite |
| 이날치를 좋아하면 | [김도연](https://www.genrank.com/ko-kr/e/%EA%B9%80%EB%8F%84%EC%97%B0) | 국악기 | "김도연: 뉴욕에서 활동하는 가야금 연주자이자 보컬이에요." ([질문](https://www.genrank.com/ko-kr/q/music-world-best-general)) | Claude Haiku 5.5 |
| 자우림을 좋아하면 | [헤이맨](https://www.genrank.com/ko-kr/e/%ED%97%A4%EC%9D%B4%EB%A7%A8-%EB%B0%B4%EB%93%9C) | 강렬함 | "헤이맨: 강렬한 밴드 사운드와 에너지 넘치는 무대가 특징이며, 12월 24일 합동 공연이 있습니다." ([질문](https://www.genrank.com/ko-kr/q/music-rock-best-general-2)) | Claude Haiku 5.5 |

세는 방법: 답 366편의 원문에서 한글과 영문 표기를 모두 찾아, 다른 AI의 답에 한 번이라도 나온 이름은 뺐습니다([derive.py](scripts/derive.py)의 `mentions()`). GenRank의 이름표로는 445명이 한 곳에만 있지만, 그중 57명은 다른 AI의 글에도 이름이 나와서 뺐습니다. 답에 적히지 않은 표기까지는 찾지 못합니다. 인기나 품질 순위가 아닙니다. [소리말이 붙은 77명 보기](https://39nhs.github.io/gwidongnyang/only/)

같은 주에 가장 많이 불린 방탄소년단은 46번 나왔지만 소리를 설명한 말은 0번이었고, 4주치 답 1,580편에 "BPM"은 0번이었습니다. 그래서 귀동냥은 이름으로 짐작하지 않고 노래의 소리를 직접 잽니다([AI가 빠뜨린 것](https://39nhs.github.io/gwidongnyang/missing/)).

## 새로운 점: 방문자의 선율과 소리로 브라우저가 다시 연주합니다

노래가 소리 파일이 아니라 음표와 악기로 남아 있어서 할 수 있는 일입니다. 서버도 AI도 부르지 않고, 녹음한 소리는 기기 밖으로 나가지 않습니다. 첫 화면의 "이 노래를 내 노래로 고치기"에서 합니다.

| 바꾸는 것 | 일어나는 일 | 코드 |
|---|---|---|
| 흥얼거린 선율 | 15초까지 부르면 음높이를 음표로 읽고, 이 노래의 박자와 화음에 맞는 자리와 조를 찾아 주인공 악기가 연주합니다. 부딪히는 음은 옆 음으로 옮기고, 겹치던 악기는 비켜섭니다 | [hum.js](web/app/hum.js) |
| 내 소리로 만든 악기 | "아" 한 번이나 컵 두드리는 소리의 음높이를 재고 가운데를 이어 붙여, 모든 음을 연주하는 악기로 만듭니다(샘플링) | [sound.js](web/app/sound.js) |
| 이펙터 | 주인공 악기에 기타 앰프와 캐비닛, 큰 홀, 박자에 맞춘 메아리, 낡은 라디오를 겁니다. 크기는 걸기 전과 같게 맞춥니다 | [play.js](web/app/play.js) |
| 빠르기와 조 | MP3를 늘이지 않고 음표를 다시 연주합니다. 내 노래를 넣으면 그 빠르기와 조에 맞춥니다 | [tune.js](web/app/tune.js) |

바뀐 노래는 WAV와 MIDI로 받습니다. 내 목소리 대신 "작은 별로 해 보기"를 누르면 마이크 없이 볼 수 있습니다.

**LLM이 음표만 쓰지 않고 소리까지 만집니다.** 작곡 엔진 [notewright](https://github.com/39nhs/notewright)에는 LLM이 글로 부리는 작곡 도구가 들어 있습니다. 36곡의 악보에서 실제로 쓴 곳을 세면 샘플링한 녹음 119개와 이퀄라이저(모든 곡), 빠르기 변화 35곡, 컴프레서 34곡, 기타 앰프와 캐비닛 14곡, 음 꺾기 14곡, 메아리 11곡입니다. 사람이 치듯 세기와 때를 흔드는 단계([perform.py](runner/perform.py))는 모든 곡에 거쳤습니다. 엔진에는 이 밖에도 VST3 악기(Windows), 사이드체인, 테이프 스톱, 내 녹음을 박자에 맞춰 얹기 같은 기능이 있습니다.

36곡을 빠르기 1 BPM과 열두 조로 나누면 35,052가지 연주가 됩니다. 원래 빠르기로 연주시켜 notewright 엔진의 소리와 견준 값(가장 낮은 곡의 파형 상관 0.986)은 [docs/replay.md](docs/replay.md)에 있습니다.

## 휴대폰과 화면

| 휴대폰 390×844 | PC 1280×800, 휴대폰 가로 740×340 |
|---|---|
| <img src="docs/phone-first.png" width="240" alt="휴대폰 첫 화면: 한 줄 칸, 분위기와 악기 단추, 노래"> | <img src="docs/desktop.png" width="560" alt="PC 첫 화면: 왼쪽에 한 줄 칸과 단추, 오른쪽에 노래와 고른 이유"><br><img src="docs/sideways.png" width="480" alt="가로 휴대폰 첫 화면"> |

- **탭**: 노래 고르기, 내 노래로 고치기, 숨은 음악가, 이번 주, 가수별 소리말, AI가 빠뜨린 것, 만드는 법. 창 위에 늘 남고 지금 보는 곳에 밑줄이 그어집니다. 휴대폰에서는 한 줄로 밀어 보며, 지금 보는 탭이 가운데로 옵니다([tabs.js](web/app/tabs.js)).
- **순서**: 적는 칸과 단추 → 노래와 고른 이유 → 이어서 할 일 → 내 노래로 고치는 작업대 → 낯선 음악가 → 이번 주 새 말. 작업대는 PC에서 세 칸(선율, 소리, 빠르기와 조)이고 휴대폰에서는 위아래로 놓입니다. 360×740 휴대폰부터 단추 12개와 노래 제목까지 스크롤 없이 보입니다. 700px부터 두 칸이라 옆으로 든 휴대폰도 PC와 같은 모양입니다.
- **잰 값**: 여섯 크기 × 다섯 쪽, 30칸 모두 옆으로 넘침 0px, 누르는 것 44px 이상, 글자 13px 이상([docs/phone.md](docs/phone.md), [phone-check.py](scripts/phone-check.py)).
- **색과 글꼴**: 바탕은 옅은 녹회색 `#f2f5f1`, 누를 것은 솔잎색 `#1f6656` 하나, AI가 쓴 말에만 보리색 `#f1dc9c` 밑줄, 글꼴은 IBM Plex Sans KR 하나, 본문 대비 13:1. 연주 화면은 악보의 음표를 그대로 그린 그림입니다. 그라데이션 배경, 이모지, 카드 격자, 왼쪽 색 띠는 쓰지 않습니다([style.css](web/app/style.css)).

## 써 보는 순서

1. 한 줄 칸에 "루시처럼 비 그친 뒤 자전거"라고 적고 "노래 듣기"를 누릅니다. 문장 속 뮤지션을 알아듣고, 고른 이유와 출처를 노래 옆에 적습니다([match.js](web/app/match.js)의 `choose()`).
2. "몰아치는", "첼로" 같은 단추 12개로 바로 바꿔 듣습니다.
3. "작은 별로 해 보기"를 누르거나 직접 흥얼거리고, 내 소리와 이펙터, 빠르기와 조를 바꿔 다시 연주합니다.
4. 마음에 들면 주문서를 복사해 내 Claude에 붙여 넣거나 MP3, MIDI, 악보를 받습니다.

## 빈 결과, 느린 응답, 오류

빈 결과, 4초를 넘긴 응답, 받지 못한 자료, GenRank API의 오류, 오래된 자료를 모두 화면에서 알려 줍니다. 다섯 안내와 마지막으로 API를 부른 때는 [자료 상태](https://39nhs.github.io/gwidongnyang/status/) 쪽에 모았고, 문구와 조건은 [notices.js](web/app/notices.js)에 있습니다.

| 언제 | 화면에 나오는 말 | 이어서 할 수 있는 일 | 보기 |
|---|---|---|---|
| 자료가 비었을 때 | 이번 자료에 가수가 없습니다. 적은 말과 단추로 노래를 고릅니다. | 단추로 노래 듣기 | [?state=empty](https://39nhs.github.io/gwidongnyang/?state=empty) |
| 4초를 넘길 때 | 가수 자료를 받는 데 시간이 걸리고 있습니다. 노래는 지금도 들을 수 있습니다. | 노래 듣기 | [?state=slow](https://39nhs.github.io/gwidongnyang/?state=slow) |
| 자료를 못 받았을 때 | 가수 자료를 받지 못했습니다. 노래는 그대로 들을 수 있습니다. | "다시 하기" 단추 | [?state=error](https://39nhs.github.io/gwidongnyang/?state=error) |
| GenRank API가 401, 429, 503을 주거나 끊길 때 | GenRank.com에서 새 자료를 받지 못했습니다. API가 오류(503)를 돌려주어 지난 주 자료로 보여 드립니다. | 노래와 단추 그대로 쓰기 | [?state=api](https://39nhs.github.io/gwidongnyang/?state=api) |
| 자료가 14일을 넘겼을 때 | AI 답 자료가 N일 전 것입니다. 잰 주를 함께 적습니다. | 그대로 쓰기 | [?state=old](https://39nhs.github.io/gwidongnyang/?state=old) |
| AI 답에 없는 가수를 적었을 때 | 음악 추천 질문의 AI 답에 나오지 않았습니다. | 노래 파일로 재기 | "없는가수처럼"이라고 적기 |
| 흥얼거린 소리나 녹음에서 음을 찾지 못했을 때 | 무엇이 모자랐는지와 다시 부르는 요령 | "다시 하기" 단추 | 조용히 "흥얼거리기" 누르기 |

API를 부르는 쪽([fetch-genrank.mjs](scripts/fetch-genrank.mjs))은 답을 60초까지 기다리고, 끊김과 5xx, 잠깐의 429는 네 번까지 부릅니다. 그래도 안 되거나 질문 목록이 비어 있으면 지난 주 자료를 덮어쓰지 않고 `data/status.json`에 까닭을 남깁니다. 503, 401, 429, 끊김, 빈 목록, 오락가락하는 응답, 지난 주만 실패하는 경우를 가짜 응답으로 시험했습니다.

```js
// web/app/app.js, start()
const slow = setTimeout(() => tell($('#data-note'), notices.slow), SLOW_AFTER);
try {
  const res = await fetch(base + 'data/artists.json', { signal: AbortSignal.timeout?.(GIVE_UP_AFTER) });   // 20초
  if (!res.ok) throw new Error(res.status);
  data = await res.json();
  if (!data.artists.length) tell($('#data-note'), notices.empty);
  else if (data.failed) tell($('#data-note'), notices.api(data.failed, data.week));
} catch { clearTimeout(slow); return tell($('#data-note'), notices.error, load); }   // load = "다시 하기"
```

## 음악 생성 AI 없이, LLM API만으로 작곡 서비스를

음악 생성 전용 모델을 쓰지 않습니다. LLM이 음과 박자, 악기를 **악보(JSON)**로 쓰면 notewright가 녹음된 악기로 연주합니다. 그래서 LLM을 부를 수 있으면 작곡 서비스를 만들 수 있고, 결과는 음 하나까지 고칠 수 있는 악보로 남습니다. 부르는 곳은 [studio.py](runner/studio.py)의 `ask_anthropic`(Anthropic API)과 `ask_command`(명령줄)이고, 모델은 [routes.json](runner/routes.json)에서 바꿉니다. 쓰기 → 연주 → 듣기 → 고쳐 쓰기의 순서는 [docs/making.md](docs/making.md)에 있습니다.

**지금 공개된 사이트는 그 자리에서 작곡하지 않습니다.** LLM이 미리 쓴 36곡에서 고르고 다시 연주합니다. 새 노래를 쓰려면 작곡 서버를 켜고 그 주소를 저장소 변수 `API_URL`에 넣거나, Claude Code에 `/plugin marketplace add 39nhs/notewright`, `/plugin install notewright@notewright`로 플러그인을 설치합니다. 간단한 설정 뒤에 같은 방식으로 만들 수 있습니다([자세히](docs/making.md#내-claude에서-직접-만들기)).

**노래 앞의 음성 워터마크**: "이 노래는 클로드가 만들었어요. 피아노는 Salamander Grand Piano, 드럼은 MuldjordKit, CC BY 악기예요."처럼 AI가 만들었다는 것과 사용 표시가 필요한 악기를 목소리로 먼저 밝힙니다. 다시 연주한 노래와 내려받은 파일에도 들어 있습니다([greet.py](runner/greet.py)).

**영상에 대해**: 유튜브 영상은 아홉 곡이던 때, [docs/demo.mp4](docs/demo.mp4)는 36곡으로 늘린 뒤에 찍었습니다. 두 영상의 첫 화면은 한 장씩 넘기던 예전 모양이고 다시 연주하기와 흥얼거리기는 나오지 않습니다. 영상 속 노래는 36곡을 다시 쓰기 전 판입니다.

## 출처와 AI를 쓴 범위

- AI 답 자료: [GenRank.com](https://www.genrank.com). 문장은 70자까지만 옮기고 원래 쪽으로 이어 줍니다.
- 작곡 엔진: [notewright](https://github.com/39nhs/notewright) (GPL-3.0, 만든 사람 본인의 것).
- 녹음 악기: [Salamander Grand Piano V3](https://archive.org/details/SalamanderGrandPianoV3), Alexander Holm ([CC BY 3.0](https://creativecommons.org/licenses/by/3.0/)), [MuldjordKit](https://github.com/freepats/muldjordkit), Lars Muldjord ([CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)). VSCO 2 CE, Emilyguitar, Meta Steel Guitar, Finger Bass YR과 World percussion(FreePats)은 모두 CC0입니다. 웹에 맞게 줄이고 골라 묶었습니다.
- 안내 목소리: VOICEVOX:四国めたん. 그 밖에 [Pyodide](https://pyodide.org) (MPL-2.0), IBM Plex Sans KR (OFL).
- 코드와 글은 Claude Opus 5.6(Claude Code)이 사람의 지시로 썼습니다. `web/songs/`의 노래는 Claude Code 안의 Claude Opus 5.6이 쓰고 Gemini 4 Neon이 들었습니다. 작곡실(`runner/studio.py`)은 Gemini 4 Neon으로 한 곡을 끝까지 돌려 보았고, 그 곡은 지금 사이트에 없습니다. Claude로 끝까지 돌리는 시험은 아직 하지 못했습니다. 사람이 음을 고친 곳은 없습니다. 노래마다 준 주문서와 받은 답이 함께 있습니다.
- 이 저장소는 GPL-3.0입니다.
