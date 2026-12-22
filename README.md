# 귀동냥

**좋아하는 뮤지션과 느낌을 한 줄 적거나 단추를 누르면, 결이 맞는 새 노래가 바로 나오는 사이트입니다.** 로그인은 필요 없습니다.
가진 노래를 넣으면 빠르기와 조를 재고, 고른 곡을 **그 빠르기와 조로 처음부터 다시 연주**합니다. 서버 없이 방문자의 브라우저가 연주하고, 바뀐 MIDI와 WAV를 내려받습니다.
노래는 AI가 참고곡을 조사해 쓰고, 들어 보고, 고친 것입니다.

> **지금 공개된 사이트는 그 자리에서 작곡하지 않습니다.** LLM이 악보로 써 둔 36곡(분위기 6가지 × 주인공 악기 6가지) 가운데 적은 말, 레퍼런스에서 잰 값, AI들이 쓴 소리말에 맞는 곡을 고르고, 무엇을 보고 골랐는지 함께 보여 줍니다. 규칙은 [match.js](web/app/match.js)에 있습니다. 작곡실 서버(`runner/app.py`)를 켜고 주소를 저장소 변수 `API_URL`에 넣으면 같은 버튼이 그 자리에서 새 노래를 씁니다.

- **써 보기**: https://39nhs.github.io/gwidongnyang/
- **시연 영상**: https://youtu.be/2o7m-sCyBjs (3분 58초, 아홉 곡이던 때). 36곡으로 늘린 뒤 찍은 영상은 [docs/demo.mp4](docs/demo.mp4)(3분 48초)입니다. 두 영상의 첫 화면은 한 장씩 넘기던 예전 모양이고, 노래와 고르는 규칙은 지금과 같습니다.
- **원 저장소**: 이 사이트의 작곡 엔진은 [39nhs/notewright](https://github.com/39nhs/notewright)입니다. 악보를 녹음 악기로 연주하고 소리를 재는 일을 맡으며, 여기서는 고치지 않고 가져다 씁니다.

> **노래 앞에는 음성 워터마크가 붙습니다.** "이 노래는 클로드가 만들었어요. 피아노는 Salamander Grand Piano, 드럼은 MuldjordKit, CC BY 악기예요."처럼 AI가 만들었다는 것과 사용 표시가 필요한 악기의 이름을 목소리로 먼저 밝힙니다. AI 표기는 모든 곡에, 악기 표시는 그런 악기를 쓴 곡에 붙습니다. 내려받은 MP3에도 들어 있고, 파일 정보에도 모델과 출처 전체(악기 이름, 만든 사람, 라이선스, 원본 주소)를 적습니다. 규칙은 [greet.py](runner/greet.py)에 있습니다.

**쓰는 사람과 순간**: AI에게 "이 가수처럼 만들어 줘"라고 부탁하려다 뭐라고 적을지 막힌 사람이, 레퍼런스 곡 하나를 들고 엽니다. 들어 볼 노래와 그대로 붙여 넣을 주문서를 받아 갑니다.

## 화면에서 바로 확인하기

첫 HTML에 결과까지 들어 있어, 아무것도 누르지 않아도 읽을 수 있습니다.

| 확인할 것 | 있는 곳 |
|---|---|
| 설명 없이 바로 쓰기 | [첫 화면](https://39nhs.github.io/gwidongnyang/) 제목 아래의 한 줄 칸, 예시 단추, 분위기 단추 6개와 악기 단추 6개. 누르면 옆(휴대폰은 아래)의 노래가 그 자리에서 바뀝니다 |
| 실제 GenRank 자료로 나온 결과 | 첫 화면의 노래 상자. "루시 노래처럼 비 그친 뒤 자전거 타고 나가는 느낌"에 고른 곡, 고른 이유, AI들이 루시에게 쓴 말의 출처 |
| 다른 곳에서 못 해 본 것 | 노래 밑의 "빠르기와 조를 바꿔 다시 연주". 빠르기 막대와 조를 고르고 누르면 됩니다. MP3를 늘이거나 음을 올리는 효과가 아니라, 악보의 음표를 녹음 악기로 새로 연주합니다([아래 설명](#브라우저가-다시-연주합니다)) |
| 결과를 보고 할 일 | 같은 자리의 "마음에 들면 이어서": 주문서 복사, MP3, MIDI, 악보 |
| 다시 올 이유 | 첫 화면의 "이번 주 AI들이 새로 한 말과 어울리는 노래". 이름 여섯과 노래 여섯이 그 주 자료로 정해지고, 다음 측정 날짜를 함께 적습니다. 전체는 [이번 주 AI가 새로 한 말](https://39nhs.github.io/gwidongnyang/week/). 노래를 받은 뒤 다시 오면 그 뮤지션에게 새로 붙은 말이 첫 화면에 나옵니다 |
| 여기서 처음 알게 되는 사실 | 첫 화면의 "AI가 46번 부른 방탄소년단, 소리를 설명한 말은 0번". 이번 주 가장 많이 불린 음악가인데 그 이름이 나온 줄에서 소리말을 찾지 못했습니다. 블랙핑크 26번, Bad Bunny 21번, 세븐틴 17번도 같습니다. [AI가 빠뜨린 것](https://39nhs.github.io/gwidongnyang/missing/): 답 1,580편에 BPM 0번, 다섯 곳 이상이 같은 소리말을 쓴 음악가는 162명 가운데 3명, AI별로 소리를 말한 비율. [장르마다 다른 AI의 말](https://39nhs.github.io/gwidongnyang/c/): 소리를 설명하지 않은 이름이 K팝은 79%, 재즈는 44% (2026-12-20 주) |
| 노래마다 다른 짜임 | [만든 노래](https://39nhs.github.io/gwidongnyang/songs/): 분위기와 악기 표, 곡마다 형식·박자·빠르기 |

### 자료마다 달린 GenRank 링크

| 우리 화면 | 이어지는 GenRank 쪽 |
|---|---|
| 첫 화면, 자료 출처 | [카테고리 content-music(음악 아티스트)](https://www.genrank.com/ko-kr/c/content-music) |
| [루시](https://39nhs.github.io/gwidongnyang/a/%EB%A3%A8%EC%8B%9C/) 등 가수별 쪽 | [브랜드 루시](https://www.genrank.com/ko-kr/e/%EB%A3%A8%EC%8B%9C), 인용한 문장마다 그 질문 쪽 |
| [록 음악 질문](https://39nhs.github.io/gwidongnyang/q/music-rock-best-general-2/) 등 질문별 쪽 | [질문 music-rock-best-general-2](https://www.genrank.com/ko-kr/q/music-rock-best-general-2), 이름마다 브랜드 쪽 |
| [장르별 쪽](https://39nhs.github.io/gwidongnyang/c/trot/) 14개 | [카테고리 content-music-trot](https://www.genrank.com/ko-kr/c/content-music-trot)처럼 그 장르의 카테고리 쪽 |
| 가수 목록, 이번 주 새로 붙은 말, 소리말 없는 이름 | 이름마다 브랜드 쪽 |

### API 응답이 화면이 되기까지

첫 화면의 노래 상자를 예로 들면 이렇습니다.

1. `GET /questions/results`의 AI 답 366편(2026-12-20 주)을 [fetch-genrank.mjs](scripts/fetch-genrank.mjs)가 받습니다.
2. [derive.py](scripts/derive.py)가 답에서 루시를 다룬 문장만 골라 소리말을 셉니다. 결과는 [derived.json](data/derived.json)의 `루시.words`: 바이올린, 청량, 멜로디, 따뜻함, 서정.
3. [match.js](web/app/match.js)의 `choose()`가 "청량 → 신나는 곡", "바이올린 → 바이올린"으로 읽어 "웅덩이마다 하늘"을 고릅니다. 적은 말("자전거")과 레퍼런스에서 잰 값도 함께 봅니다.
4. [view.js](web/app/view.js)의 `pickedHtml()`이 고른 이유와 GenRank 루시 쪽 링크, 측정 주를 결과 옆에 적습니다.

링크를 만드는 곳은 [view.js](web/app/view.js)의 `entity`, `question`, `category` 셋이고, 출처 옆에는 측정 주를 함께 적습니다.

## 음악 생성 AI 없이, LLM API만으로 작곡 서비스를

음악 생성 전용 모델을 쓰지 않습니다. LLM이 음과 박자, 악기를 **악보(JSON)**로 쓰면 notewright가 녹음된 악기로 연주합니다. 그래서 LLM을 부를 수 있으면 작곡 서비스를 만들 수 있고, 결과는 MP3만이 아니라 고칠 수 있는 악보로 남습니다.

사이트의 36곡이 그 결과입니다. 절과 후렴이 있는 노래만이 아니라 왈츠, 주제와 변주, 론도, 오스티나토처럼 형식과 박자를 곡마다 다르게 주문했고, 주문서와 LLM이 낸 악보([answer.json](web/songs/after-rain/answer.json))를 노래마다 남겼습니다.

- **부르는 곳**: [studio.py](runner/studio.py)의 `ask_anthropic`(Anthropic API)과 `ask_command`(명령줄). 쓰기 → 연주 → 듣기 → 고쳐 쓰기를 한 번에 잇습니다.
- **모델 바꾸기**: [routes.json](runner/routes.json)에 한 줄을 더합니다.
- **웹 서비스로 열기**: [app.py](runner/app.py)를 켜고 저장소 변수 `API_URL`에 주소를 넣으면, 사이트의 같은 버튼이 그 자리에서 새 노래를 씁니다.

## 브라우저가 다시 연주합니다

노래가 소리 파일이 아니라 악보로 남아 있어서 할 수 있는 일입니다. "내 노래와 같은 빠르기, 같은 조"로 맞추면 이어 틀거나 겹쳐 부를 수 있습니다.

1. 노래 파일이나 마이크 소리를 [worker.js](web/app/worker.js)가 재서 `{bpm, key}`를 얻습니다. 소리는 기기 밖으로 나가지 않습니다.
2. [tune.js](web/app/tune.js)의 `fitTo()`가 이 곡을 몇 배로, 몇 반음 옮길지 정합니다. 두 배나 절반 빠르기가 더 가까우면 그쪽으로, 장조와 단조가 만나면 같은 음을 쓰는 조로 맞춥니다.
3. [play.js](web/app/play.js)의 `render()`가 악보([play.json](web/songs/after-rain/play.json))의 음표를 녹음 악기로 하나씩 다시 연주합니다. 서버도 AI도 부르지 않습니다. 노래 앞의 음성 워터마크는 그대로 붙습니다.
4. `midi()`가 원래 MIDI의 빠르기 표시와 음을 같은 만큼 옮깁니다. 드럼은 옮기지 않습니다.

원래 빠르기와 조로 연주시켜 notewright 엔진의 출력과 견주었습니다. 결과는 [docs/replay.md](docs/replay.md)에 있습니다.

## 무엇이 다른가

| | 귀동냥의 노래 |
|---|---|
| **직접 고치기** | 처음부터 악보로 쓴 노래라 MIDI와 악보(MusicXML)가 함께 나옵니다. 악기마다 줄이 나뉘어 있어 음 하나만 옮길 수도 있습니다. 로그인도 결제도 없습니다. |
| **말로 고치기** | [플러그인](#내-claude에서-직접-만들기)을 설치하면 "후렴 바이올린을 더 높게"처럼 말로 고치고, 직접 고친 MIDI를 다시 넣어 연주시킬 수 있습니다. 이때 악기는 플러그인의 기본 악기로 바뀝니다. |
| **레퍼런스** | 가수 이름으로 짐작하지 않고 소리에서 빠르기와 조를 잽니다. 소리는 기기 밖으로 나가지 않습니다. |
| **만든 과정** | 준 주문서, 찾아 읽은 곡과 주소, 듣고 고친 곳, 쓴 모델을 노래마다 공개합니다. |
| **밝히기** | 노래 앞 음성 워터마크가 AI 표기와 악기 출처를 읽습니다. |

MIDI를 주는 서비스가 귀동냥뿐인 것은 아닙니다. [Suno Studio](https://help.suno.com/en/articles/13670529)도 유료 요금제에서 MIDI를 내보냅니다. 귀동냥은 소리에서 음을 뽑는 대신 악보를 먼저 쓰고, 그 악보로 연주합니다.

## 써 보기와 실행

| 휴대폰 390×844 | PC 1280×800 |
|---|---|
| <img src="docs/phone-first.png" width="240" alt="휴대폰 첫 화면: 한 줄 칸, 분위기와 악기 단추, 노래"> | <img src="docs/desktop.png" width="560" alt="PC 첫 화면: 왼쪽에 한 줄 칸과 단추, 오른쪽에 노래와 고른 이유"><br>휴대폰 가로 740×340 (PC와 같은 두 칸)<br><img src="docs/sideways.png" width="480" alt="가로 휴대폰 첫 화면"> |

1. 한 줄 칸에 "루시처럼 비 그친 뒤 자전거"라고 적고 "노래 듣기"를 누릅니다. 문장 속 뮤지션을 알아듣습니다(`named`, [match.js](web/app/match.js)). 빈 칸으로 눌러도 예시 문장의 노래가 나옵니다.
2. "몰아치는", "첼로" 같은 단추를 누르면 노래가 바로 바뀝니다([app.js](web/app/app.js)의 `offer()`).
3. "주문서 복사"를 누르면 적은 말이나 누른 단추가 담긴 글이 복사되고, MP3, MIDI, 악보를 받을 수 있습니다.
4. 가진 노래가 있으면 "노래 파일 넣기"로 빠르기와 조를 재서 고르고, "내 노래에 맞춰 다시 연주"를 누릅니다.
5. 파일이 없어도 노래 밑의 빠르기 막대와 조를 바꾸고 "이대로 다시 연주"를 누르면 몇 초 뒤 새 연주가 나옵니다.

```sh
git clone https://github.com/39nhs/gwidongnyang && git clone https://github.com/39nhs/notewright notewright-src && cd gwidongnyang
pip install -r runner/requirements.txt
(cd engine-web && dotnet publish -c Release -o out)      # .NET 10 SDK
node scripts/build-site.mjs                               # Node 22
python runner/app.py                                      # http://127.0.0.1:8765
```

- **쓰는 GenRank API**: `/api/v2`의 `/runs`, `/models`, `/categories/content-music/questions`, `/questions/results`, `/questions/{slug}/results?week=`. 부르는 곳은 [fetch-genrank.mjs](scripts/fetch-genrank.mjs), [fetch-past-weeks.mjs](scripts/fetch-past-weeks.mjs) 둘뿐입니다.
- **주간 갱신**: [site.yml](.github/workflows/site.yml)의 `schedule: cron "30 1 * * 1"`이 월요일 오전 10시 30분(한국 시간)에 돕니다. 새 주가 있으면 `fetch-genrank.mjs` → `fetch-past-weeks.mjs` → `derive.py` 순서로 받아 `data/`에 저장하고 모든 쪽을 다시 만듭니다. 방문자는 저장한 자료만 읽습니다.
- **키**: GitHub Secret이나 이 컴퓨터의 암호화된 파일에만 둡니다([set-key.ps1](scripts/set-key.ps1)). 화면이 받는 파일에는 키도 AI 답 원문도 없습니다.

### 빈 결과, 느린 응답, 오류

문구와 조건은 [notices.js](web/app/notices.js) 한 파일에 있습니다. 첫 화면 주소 뒤에 붙여 직접 볼 수 있습니다.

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

### 쪽마다 다른 주소, 제목, 미리보기

모든 쪽의 `<title>`, `description`, `og:title`, `og:image`는 [head.mjs](scripts/head.mjs)가 쪽마다 따로 만들고, 그림은 [og.py](scripts/og.py)가 쪽마다 한 장씩 그립니다.

| 주소 | `<title>` | `og:image` |
|---|---|---|
| [/](https://39nhs.github.io/gwidongnyang/) | 귀동냥: 느낌과 레퍼런스로 찾는, AI가 쓴 새 노래 | og/home.png |
| [/a/루시/](https://39nhs.github.io/gwidongnyang/a/%EB%A3%A8%EC%8B%9C/) | 루시 같은 결의 새 노래: 귀동냥 | og/a-루시.png |
| [/q/music-rock-best-general-2/](https://39nhs.github.io/gwidongnyang/q/music-rock-best-general-2/) | 요즘 뜨는 국내 밴드 추천해 줘 AI가 답한 소리와 새 노래: 귀동냥 | og/q-music-rock-best-general-2.png |
| [/c/trot/](https://39nhs.github.io/gwidongnyang/c/trot/) | AI가 말한 트로트의 소리, 2026년 12월 20일 주: 귀동냥 | og/c-trot.png |
| [/songs/after-rain/](https://39nhs.github.io/gwidongnyang/songs/after-rain/) | 웅덩이마다 하늘, Claude Opus 5.6이 쓴 노래: 귀동냥 | og/songs-after-rain.png |
| [/missing/](https://39nhs.github.io/gwidongnyang/missing/) | AI 음악 추천 답 1,580편에 BPM은 0번: 귀동냥 | og/missing.png |
| [/week/](https://39nhs.github.io/gwidongnyang/week/) | 이번 주 AI가 새로 한 말, 2026년 12월 20일 주: 귀동냥 | og/week.png |


## 내 Claude에서 직접 만들기

공개 사이트는 미리 만든 노래를 들려주지만, 작곡 플러그인 [notewright](https://github.com/39nhs/notewright)를 Claude Code에 설치하면 간단한 설정 뒤에 같은 방식으로 새 노래를 만들 수 있습니다.

```
/plugin marketplace add 39nhs/notewright
/plugin install notewright@notewright
```

그다음 이렇게 부탁합니다: "비 그친 뒤 자전거 타고 나가는 느낌으로 1분 30초짜리 노래를 만들어 줘. 레퍼런스는 이 폴더의 song.mp3야. 빠르기와 조를 재고, 참고곡을 찾아 읽은 뒤에 써 줘."

- 필요한 것: 로그인된 Claude Code, Python 3.9 이상. macOS와 Linux는 .NET 8 SDK나 Mono도 필요합니다. Windows는 .NET 8 SDK가 있으면 더 빠릅니다.
- 같은 점: 재기, 조사, 작곡, 연주, 고치기.
- 다른 점: Gemini가 듣는 단계와 노래 앞 음성 워터마크는 플러그인에 없습니다. 노래를 나눌 때 AI 표기와 악기 출처를 직접 적어야 합니다. 듣는 단계까지 쓰려면 이 저장소의 `runner/`를 씁니다. 쓰는 모델과 악기에 따라 결과는 달라집니다.

## GenRank 자료로 알게 된 것

네 주 동안 AI들이 음악 추천 질문에 쓴 답 **1,580편, 약 174만 자에 "BPM"은 한 번도 나오지 않았습니다.** 2026-12-20 주에는 방탄소년단이 46번 불렸지만, 소리를 설명한 말은 찾지 못했습니다. AI에게 "이 가수처럼 만들어 줘"라고만 하면 AI는 빠르기와 소리를 짐작해서 써야 합니다. 그래서 귀동냥은 소리를 먼저 잽니다.
세는 방법과 한계는 사이트의 "AI가 빠뜨린 것"과 [derive.py](scripts/derive.py)에 있습니다. 답에 나온 횟수는 음악의 품질이나 인기 순위가 아닙니다.

## 노래 한 곡이 나오는 순서

| 순서 | 하는 일 | 맡은 것 | 코드 |
|---|---|---|---|
| 1 | 레퍼런스의 빠르기, 조, 박자, 크기의 흐름을 잰다. 소리는 기기 밖으로 나가지 않는다 | notewright (WebAssembly, Pyodide) | [worker.js](web/app/worker.js) |
| 2 | 그 가수에게 AI들이 쓴 소리말을 붙여 주문서를 만든다 | GenRank 자료 | [brief.py](runner/brief.py) |
| 3 | 참고곡을 골라 찾아 읽고, 새 노래를 악보로 쓴다 | Claude Opus 5.6, 추론 강도 xhigh | [studio.py](runner/studio.py) |
| 4 | 녹음 악기 9종으로 연주한다. 틀린 악보는 오류를 돌려주어 고친다 | notewright | [play.py](runner/play.py) |
| 5 | 완성된 소리를 듣고 몇 초에 무엇이 약한지 적는다 | Gemini 4 Neon | [hear.py](runner/hear.py) |
| 6 | 맞는 지적만 골라 고친다 | Claude Opus 5.6 | [studio.py](runner/studio.py) |
| 7 | 노래 앞에 음성 워터마크를 붙인다: 만든 모델과 사용 표시가 필요한 악기를 말로 읽는다 | VOICEVOX:四国めたん | [greet.py](runner/greet.py) |

누가 무엇을 맡는지는 [routes.json](runner/routes.json)에 순서대로 적습니다. 위에서부터 지금 부를 수 있는 첫 모델이 맡고, 화면에는 실제로 맡은 모델의 이름이 나옵니다. 더 좋은 모델은 한 줄을 더하면 됩니다.
Claude는 `ANTHROPIC_API_KEY`나 로그인된 `claude` 명령으로 부릅니다. Claude Opus 5.6은 30일 자료 보존이 켜진 조직에서만 쓸 수 있습니다.

**아직 하지 않은 것**: 없는 악기를 GPT가 듣고 만드는 단계는 자리만 있고 꺼 두었습니다. 시험하지 못했습니다.

## 화면

- 노래를 고르면 넣은 느낌, 레퍼런스에서 잰 값, GenRank 답의 소리말을 한 글로 묶은 주문서가 나옵니다. 복사해서 notewright를 설치한 Claude Code에 붙여 넣으면 됩니다(`orderText`, [view.js](web/app/view.js)).
- **정보의 순서**: 적는 칸과 단추 → 노래와 고른 이유 → 이어서 할 일 → 이번 주 새 말 → 가수별 → 센 결과. 만든 과정과 설치 방법은 접어 둡니다. 자료의 출처는 언제나 그 자료 바로 아래에 둡니다.
- **색**: 바탕은 옅은 녹회색, 누를 것은 솔잎색 하나, AI가 쓴 말에만 보리색 밑줄, 연주 화면만 짙은 청록입니다. 그라데이션 배경, 이모지, 카드 격자, 왼쪽에 색 띠를 두른 상자는 쓰지 않습니다.
- **휴대폰**: 여섯 크기에서 다섯 쪽을 열어 잰 표가 [docs/phone.md](docs/phone.md)에 있습니다. 30칸 모두 옆으로 넘침 0px, 누르는 것 44px 이상, 글자 13px 이상입니다. 360×740부터 단추 12개와 노래 제목까지 스크롤 없이 보입니다. 700px부터 두 칸이라 옆으로 든 휴대폰도 PC와 같은 모양입니다([style.css](web/app/style.css) 맨 아래). 재는 스크립트는 [phone-check.py](scripts/phone-check.py)입니다.

![390px에서 본 첫 화면, 가수, 질문, 이번 주, 노래](docs/screens.png)

- **글자**: IBM Plex Sans KR 한 가지. 본문 대비 13:1, 버튼 6.4:1입니다.
- 토큰(색, 글꼴, 간격)은 [style.css](web/app/style.css) 맨 위 `:root`에, 화면 크기별 규칙은 맨 아래에 있습니다.
- 가수 305쪽, 장르 14쪽, 질문 61쪽, 노래 36쪽이 따로 열리고, 처음 받는 HTML에 본문이 들어 있습니다.

## 출처와 AI를 쓴 범위

- AI 답 자료: [GenRank.com](https://www.genrank.com). 문장은 70자까지만 옮기고 원래 쪽으로 이어 줍니다.
- 작곡 엔진: [notewright](https://github.com/39nhs/notewright) (GPL-3.0, 만든 사람 본인의 것).
- 녹음 악기: [Salamander Grand Piano V3](https://archive.org/details/SalamanderGrandPianoV3), Alexander Holm ([CC BY 3.0](https://creativecommons.org/licenses/by/3.0/)), [MuldjordKit](https://github.com/freepats/muldjordkit), Lars Muldjord ([CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)), VSCO 2 CE, Emilyguitar, Finger Bass YR (FreePats, CC0). 웹에 맞게 줄이고 골라 묶었습니다.
- 안내 목소리: VOICEVOX:四国めたん. 그 밖에 [Pyodide](https://pyodide.org) (MPL-2.0), IBM Plex Sans KR (OFL).
- 코드와 글은 Claude Opus 5.6(Claude Code)이 사람의 지시로 썼습니다. `web/songs/`의 노래는 Claude Code 안의 Claude Opus 5.6이 쓰고 Gemini 4 Neon이 들었습니다. "눈 오는 밤의 막차 창가" 한 곡만 작곡실(`runner/studio.py`)이 Gemini 4 Neon으로 썼습니다. Claude로 작곡실을 끝까지 돌리는 시험은 아직 하지 못했습니다. 사람이 음을 고친 곳은 없습니다. 노래마다 준 주문서와 받은 답이 함께 있습니다.
- 이 저장소는 GPL-3.0입니다.
