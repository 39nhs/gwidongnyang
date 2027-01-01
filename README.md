# 귀동냥

좋아하는 뮤지션과 느낌을 **신청곡 쪽지**에 한 줄 적으면, AI 여섯 곳이 그 뮤지션에게 쓴 말로 결이 맞는 새 노래를 틉니다. **"수정하기"를 누르면 음반이 펼쳐져 음 하나까지 고치고, 15초 흥얼거리면 주인공 악기가 내 선율을 연주합니다.** 악보는 LLM이 쓰고 엔진이 녹음 악기로 연주합니다. AI들의 말이 매주 바뀌어, "태연처럼"이라고 똑같이 적어도 지난주와 다른 노래입니다. 다음 주 말을 맞히고, 고친 노래를 자랑해 답장도 받습니다. AI에게 "이 가수처럼 만들어 줘" 다음에 뭐라고 적을지 막힌 사람이 엽니다.

**써 보기**: https://39nhs.github.io/gwidongnyang/ (로그인 없음) · **시연 영상**: https://youtu.be/UMEjykMhqb8

## 실행 방법

```sh
git clone https://github.com/39nhs/gwidongnyang && git clone https://github.com/39nhs/notewright notewright-src && cd gwidongnyang
(cd engine-web && dotnet publish -c Release -o out)  # .NET 10 SDK
node scripts/build-site.mjs && python scripts/og.py  # Node 22, Pillow. 배포판은 site/
```

새 자료는 환경 변수 `GENRANK_API_KEY`를 두고 `node scripts/fetch-genrank.mjs && node scripts/fetch-past-weeks.mjs 3 && python scripts/derive.py`. [작곡 서버와 키 보관](#작곡-서버까지-켜기)

## 쓴 GenRank.com API 경로

`https://www.genrank.com/api/v2` 아래 다섯 곳입니다([fetch-genrank.mjs](scripts/fetch-genrank.mjs)).

| 경로 | 받아서 쓰는 곳 |
|---|---|
| `GET /runs` | 새로 잰 주가 있는지, 자료 옆의 측정 주 |
| `GET /models` | 인용한 문장이 어느 AI의 말인지 |
| `GET /categories/content-music/questions` | 질문 101개의 쪽 |
| `GET /questions/results` | 답 605편에서 뽑은 소리말: 노래를 고르는 근거 |
| `GET /questions/{slug}/results?week=` | 지난 세 주의 답: 이번 주에 새로 붙은 말 |

월요일마다 [site.yml](.github/workflows/site.yml)이 새 주를 받아 저장하고 모든 쪽을 다시 만듭니다.

## 쪽마다 다른 주소와 제목, 오류 안내, 휴대폰

- 가수 467쪽 [/a/루시/](https://39nhs.github.io/gwidongnyang/a/루시/) "루시 같은 결의 새 노래", 장르 19쪽 [/c/trot/](https://39nhs.github.io/gwidongnyang/c/trot/) "AI가 말한 트로트의 소리", 질문 101쪽. 제목, 설명, `og:image`가 쪽마다 다릅니다.
- 자료 옆마다 "출처: GenRank.com"과 그 [가수](https://www.genrank.com/ko-kr/e/루시), [질문](https://www.genrank.com/ko-kr/q/music-rock-best-general-2), [장르](https://www.genrank.com/ko-kr/c/content-music-trot) 쪽 링크, 측정 주가 있습니다.
- 자료가 비었을 때, 4초 넘게 늦을 때, 못 받았을 때, API가 오류를 줄 때 [화면에서 알리고](https://39nhs.github.io/gwidongnyang/status/) 노래는 계속 들립니다.
- 휴대폰은 한 칸(위 쪽지, 아래 음반)이고, 여섯 크기 넘침 0px, 단추와 칸 44px 이상입니다([잰 표](docs/phone.md)).

## 여기서 처음 알게 된 것: AI가 말하는 태연의 소리는 매주 바뀝니다

GenRank가 AI 여섯 곳에 똑같은 음악 질문 61개를 물은 네 주의 답을 견줬습니다. 네 주 모두 소리말을 들은 음악가 96명 가운데 **내내 같은 말을 들은 사람은 8명**(에픽하이, 임윤찬, 안숙선, 황병기, 마일스 데이비스, 로버트 존슨, 자키르 후세인, The Rolling Stones)뿐이고, 나온 말의 43%는 다음 주에 사라졌습니다. 그래서 "태연처럼"이라고 똑같이 적어도 매주 지난주와 다른 노래가 나옵니다.

| 똑같이 적은 말 | 12월 6일 주 | 12월 13일 주 | 12월 20일 주 | 12월 27일 주 |
|---|---|---|---|---|
| "[태연](https://www.genrank.com/ko-kr/e/태연)처럼" | 고음, 청량 → 토요일 아침 장바구니 | 서정, 고음, 강렬함 → 유리문 안쪽 | 강렬함 → 천둥새가 건너는 밤 | 고음, 강렬함, 청량, 서정 → 토요일 아침 장바구니 |
| "[이센스](https://www.genrank.com/ko-kr/e/이센스)처럼" | 거친 소리, 저음 → 마지막 한 판 | 랩, 거친 소리 → 림 맞고 나온 공 | 거친 소리 → 마지막 한 판 | 랩, 거친 소리 → 림 맞고 나온 공 |

첫 화면의 신청곡 쪽지 아래에 이 네 주의 노래와 다음 월요일 칸이 나란히 있고, AI 세 곳 이상이 부른 가수(467명)를 적으면 그 가수의 것으로 바뀝니다([weeks.js](web/app/weeks.js)). 주마다 그 말이 나온 AI의 문장과 질문 링크는 "매주 바뀌는 소리"에 있습니다.

한 AI에 한 번 물어서는 알 수 없고, 여러 AI의 답을 매주 같은 질문으로 쌓은 GenRank 자료가 있어야 셀 수 있습니다([derive.py](scripts/derive.py)의 `steady`). 12월 27일 주에 질문이 61개에서 101개로 늘었지만, 주끼리 견줄 때는 네 주에 모두 물은 61개만 씁니다. AI 세 곳 이상이 부른 음악가만 셌습니다. AI의 답은 물을 때마다 달라질 수 있어, 그 가수의 소리가 바뀌었다는 뜻은 아닙니다. 모두가 매주 다른 노래로 가지는 않습니다: 네 주 모두 또렷한 말을 들은 70명 가운데 32명의 노래가 바뀌었습니다.

### AI가 쓴 소리말만 보면 홍진영과 비발디가 똑같습니다

2026년 12월 27일 주의 답 605편에서 소리를 설명한 낱말만 모으면, 트로트 가수 [홍진영](https://www.genrank.com/ko-kr/e/홍진영)과 바로크 작곡가 [안토니오 비발디](https://www.genrank.com/ko-kr/e/안토니오-비발디)는 둘 다 "경쾌함, 리듬"입니다. 소리말을 두 가지 이상 들은 음악가 319명 가운데 **134명에게 낱말까지 똑같은 다른 음악가가 있습니다**([46묶음 모두 보기](https://39nhs.github.io/gwidongnyang/same/)).

| 이 둘이 | 똑같이 들은 말 |
|---|---|
| 박정현 = 박지현 | 가창력, 고음, 음색, 강렬함, 청량 |
| 에픽하이 = 장윤정 | 서정, 멜로디 |
| 영탁 = 터치드 | 가창력, 청량, 강렬함 |
| Billie Eilish = Wizkid | 음색, 몽환 |

이런 말만 주고받아서는 누구 같은 소리인지 전해지지 않습니다. 그래서 귀동냥은 빈칸으로 남은 빠르기와 조를 내 노래에서 잽니다. 여러 AI의 답을 같은 질문으로 나란히 모은 GenRank 자료에서 소리말을 뽑아야 셀 수 있고, 매주 다시 셉니다([match.js](web/app/match.js)의 `twinGroups()`). 정해 둔 소리말 39가지로 견준 것이라, 사전에 없는 표현의 차이는 놓칠 수 있습니다.

<img src="docs/same.png" width="640" alt="홍진영과 안토니오 비발디의 신청곡 쪽지 두 장. 적힌 말이 경쾌함, 리듬으로 똑같다">

## 휴대폰과 디자인: 음악다방의 쪽지와 음반

![휴대폰 390px: 첫 화면, 가수, 질문, 이번 주, 노래](docs/screens.png)

화면 전체를 신청곡을 적어 내는 음악다방으로 봤습니다. 구멍 난 메모지에 초록 한 가지 잉크로 찍은 쪽지에 적고 펜으로 동그라미를 치면, 아래에서 음반이 돕니다. **음반의 홈은 그 노래의 음표입니다.** 홈 하나가 음 하나, 한 바퀴가 노래 한 곡이라 음반이 노래마다 다르고, 음반을 누르면 그 자리부터 들립니다([disc.js](web/app/disc.js)). "수정하기"를 누르면 그 홈이 펴져 고칠 수 있는 음표가 됩니다.

모든 쪽의 첫 HTML `<style>`에 들어가는 규칙입니다([style.css](web/app/style.css)에서 그대로 옮김, 일부).

```css
:root {
  --booth: #17302b; --on-booth: #eef3ef;      /* 부스 초록 = 노래가 도는 곳 */
  --paper: #fdfdf8; --ink: #1c2e2a;           /* 쪽지 흰색 = 손님이 적는 곳 */
  --pine: #1f6656;  --barley: #f1dc9c;        /* 솔잎 = 누르는 것, 보리 = 음반 라벨과 AI가 쓴 말 */
  --sign: "Black Han Sans"; --hand: "Nanum Pen Script"; --text: "IBM Plex Sans KR";   /* 간판, 손님의 손글씨, 본문 */
  --touch: 46px;                              /* 엄지로 누르는 높이 */
}
.request { background: radial-gradient(circle at 50% 11px, var(--hole, var(--ground)) 4px, #0000 4.6px) 50% 0 / 22px 22px repeat-x, var(--paper); }   /* 메모지 구멍 */
.pad button[aria-pressed=true]::after { border: 2.5px solid var(--pine); border-radius: 48% 52% 46% 54% / 55% 48% 52% 45%; transform: rotate(-2.5deg); }   /* 펜 동그라미 */
@media (max-width: 699px) { .request { margin-inline: -8px; } #now .disc { width: min(100%, 60vh); } .todo .row > .go { flex: 1 0 100%; } }   /* 휴대폰: 한 칸 */
@media (max-width: 359px) { #home h1 { font-size: 25px; } .pad { grid-template-columns: 2.9em 1fr; } }                                      /* 작은 휴대폰 */
@media (min-width: 700px) { #home { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); } }                                             /* 가로 휴대폰과 PC: 왼쪽 쪽지, 오른쪽 음반 */
@media (min-width: 700px) and (max-height: 480px) { .more-words, .request-head span { display: none; } }                              /* 옆으로 든 휴대폰: 적는 칸까지 한 화면 */
```

390×844 휴대폰의 첫 화면을 브라우저로 잰 자리입니다. 쪽지 전체와 음반 윗부분까지 스크롤 없이 보입니다.

```
위(px) 높이
    0    53  탭 아홉 개. 내려도 창 위에 남음  (17px IBM Plex Sans KR)
   65    69  제목  (28px Black Han Sans)
  140    45  언제 여는 곳인지 한 줄  (15px IBM Plex Sans KR)
  191    42  이번 주 AI들의 말과 GenRank.com 링크  (14px IBM Plex Sans KR)
  245   404  신청곡 쪽지  (17px IBM Plex Sans KR)
  325    56  적는 칸. 손글씨 글꼴  (26px Nanum Pen Script)
  325    56  노래 듣기  (16px IBM Plex Sans KR)
  444    95  분위기 여섯. 고른 것에 펜 동그라미  (17px IBM Plex Sans KR)
  538    95  주인공 악기 여섯  (17px IBM Plex Sans KR)
  669    36  고른 노래 이름  (29px Black Han Sans)
  749   350  음반  (17px IBM Plex Sans KR)
  887    74  듣기 단추  (16px IBM Plex Sans KR)
 1721   711  해설지: 고른 까닭과 이어서 할 일  (17px IBM Plex Sans KR)
```

여섯 크기(320×568부터 412×915, 옆으로 든 740×340)에서 다섯 쪽씩 음반이 돌아간 채로 재어 **30칸 모두 옆으로 넘침 0px, 단추와 입력칸 44px 이상, 글자 13px 이상**이고 글자 대비는 5.8:1 이상입니다([잰 표](docs/phone.md), [재는 코드](scripts/phone-check.py)). 탭 아홉 개는 내려도 창 위에 남고, 노래를 틀고 내려가면 같은 줄에 "멈추기"가 나옵니다. 색이 번지는 배경, 이모지, 카드 격자, 왼쪽 색 띠는 쓰지 않습니다.

아래로 내려가면 절마다 바탕색이 화면 양끝까지 바뀌어 어디쯤인지 보입니다: 초록(노래, 고치기, 그림과 영상) → 쪽지 흰색(매주 바뀌는 소리) → 연두(말이 같은 가수) → 보리(출석부) → 연두(낯선 음악가) → 초록(BPM 0번) → 연두(만드는 법). 가수와 질문 같은 다른 쪽의 머리에는 그 쪽에서 들을 노래의 음반이 떠오릅니다. **출석부**는 동그라미 하나가 AI 한 곳이고, 숫자와 크기가 부른 횟수입니다. 한 번도 부르지 않은 AI만 쪽지에서처럼 펜으로 친 빈 동그라미로 남습니다. 휴대폰에서는 AI 이름을 세로로 세워 여섯 칸이 다 들어옵니다.

<img src="docs/roll.png" width="640" alt="출석부: 에일리, David Guetta, 홍진영 줄에서 GPT-6 Luna 칸만 빈 동그라미"> <img src="docs/roll-phone.png" width="200" alt="휴대폰의 출석부">

```js
// web/app/disc.js, press(): 음표 하나를 홈 하나로. a, b = 시작과 끝(초), k = 음높이
const at = t => t / s.seconds * 2 * Math.PI - Math.PI / 2;                      // 노래 한 곡 = 한 바퀴
const r = R * (hit ? LABEL + .035 + (k * 7 % 5) * .014                          // 드럼은 라벨 옆
                   : IN + (k - lo) / (hi - lo) * (OUT - IN));                   // 높은 음은 바깥
g.arc(c, c, r, at(a), Math.max(at(a) + unit * 1.3 / r, at(b) - .004)); g.stroke();
```

| PC 1280×800 | 옆으로 든 휴대폰 740×340 |
|---|---|
| <img src="docs/desktop.png" width="520" alt="PC: 왼쪽에 신청곡 쪽지, 오른쪽에 음반"> | <img src="docs/sideways.png" width="380" alt="가로 휴대폰: 왼쪽에 쪽지, 오른쪽에 음반"> |

## GPT-6 Luna는 에일리를 한 번도 부르지 않았습니다

2026년 12월 27일 주에 음악 질문 101개를 똑같이 물었을 때, 다른 AI 다섯 곳은 모두 [에일리](https://www.genrank.com/ko-kr/e/에일리)를 불렀고(합쳐서 13번) GPT-6 Luna의 답 101편에는 "에일리"도 "Ailee"도 없습니다. 이렇게 **한 곳만 빼놓은 음악가가 88명**입니다. 첫 화면의 "숨은 음악가"에서 자기가 쓰는 AI를 누르면 그 AI가 부르지 않은 이름과, 그 결의 새 노래가 나옵니다.

| 부르지 않은 AI | 명 | 다른 다섯 곳이 많이 부른 이름 |
|---|---|---|
| GPT-6 Luna | 27 | 에일리 13번, David Guetta 11번, 홍진영 10번 |
| Naver AI Tab | 20 | Angélique Kidjo 11번, 킹누 11번, Tems 10번 |
| Naver AI Briefing | 17 | 박서진 12번, The Weeknd 9번, 펠라 쿠티 9번 |
| Claude Haiku 5.5 | 10 | Vaundy 15번, 최유리 10번, 유우리 9번 |
| Gemini 3.5 Flash-Lite | 9 | 김용빈 13번, 리센느 12번, 백예린 11번 |
| Google AI Overviews | 5 | 김태연 8번, Hank Williams 7번, 조수미 7번 |

질문마다 답 한 편씩을 본 것이라 그 AI가 모르는 이름이라는 뜻은 아닙니다. GenRank의 이름표에 없더라도 답 원문에 한글이나 영문 표기가 있으면 뺐습니다([derive.py](scripts/derive.py)의 `missed`).

### 거꾸로, AI 한 곳에만 물었다면 몰랐을 음악가 798명

2026년 12월 27일 주에 AI 여섯 곳이 부른 음악가는 1668명이고, **그 가운데 798명(48%)은 한 곳의 답에만 나왔습니다.** 이름을 가장 많이 댄 Claude Haiku 5.5도 797명이었습니다. 어느 AI에게 묻느냐에 따라 만날 수 있는 음악가가 달라진다는 뜻이고, 여러 AI의 답을 같은 질문으로 나란히 잰 GenRank 자료가 있어야 셀 수 있습니다.

귀동냥은 이 798명에서 **좋아하는 가수와 같은 장르 질문에 나오고 같은 소리말로 불린 낯선 이름**을 찾아 줍니다([match.js](web/app/match.js)의 `nextUp()`). 그런 이름이 없으면 다른 장르 질문에서 찾고, 그렇다고 적습니다. 가수를 고르면 그 가수에 맞는 이름이 나오고, 첫 화면에는 여섯 짝(휴대폰은 세 짝)이 있습니다.

| 이 가수를 | 낯선 이름 | 겹친 소리말 | AI가 쓴 문장 | 부른 AI |
|---|---|---|---|---|
| 아이유를 좋아하면 | [남궁송옥](https://www.genrank.com/ko-kr/e/남궁송옥) | 청량 | "남궁송옥 — 시원한 고음과 성악 느낌의 풍성한 음색을 좋아하면 잘 맞을 거예요." ([질문](https://www.genrank.com/ko-kr/q/female-christian-singers-ko)) | GPT-6 Luna |
| 자우림을 좋아하면 | [김수영](https://www.genrank.com/ko-kr/e/김수영) | 기타 | "김수영 — 통기타와 담백한 보컬이 잘 어울려요." ([질문](https://www.genrank.com/ko-kr/q/acoustic-indie-folk-singers)) | GPT-6 Luna |

세는 방법: 답 605편의 원문에서 한글과 영문 표기를 모두 찾아, 다른 AI의 답에 한 번이라도 나온 이름은 뺐습니다([derive.py](scripts/derive.py)의 `mentions()`). GenRank의 이름표로는 939명이 한 곳에만 있지만, 그중 141명은 다른 AI의 글에도 이름이 나와서 뺐습니다. 답에 적히지 않은 표기까지는 찾지 못합니다. 인기나 품질 순위가 아닙니다. [소리말이 붙은 181명 보기](https://39nhs.github.io/gwidongnyang/only/)

같은 주에 가장 많이 불린 방탄소년단은 50번 나왔지만 소리를 설명한 말은 0번이었고, 4주치 답 1,701편에 "BPM"은 0번이었습니다. 그래서 귀동냥은 이름으로 짐작하지 않고 노래의 소리를 직접 잽니다([AI가 빠뜨린 것](https://39nhs.github.io/gwidongnyang/missing/)).

## 두 자료를 엮어 노래를 고릅니다

| | 어디서 | 무엇을 | 결과 |
|---|---|---|---|
| 1 | GenRank.com의 AI 답 605편 | AI들이 [루시](https://www.genrank.com/ko-kr/e/루시)에게 쓴 말: "바이올린", "청량" | 주인공 악기는 바이올린, 분위기는 신나는 곡 |
| 2 | 방문자가 넣은 노래 파일이나 마이크 | AI 답에 한 번도 없는 BPM, 그리고 조 | 1에서 고른 노래를 그 빠르기와 조로 다시 연주 |

소리말이 모자라면 AI들이 그 이름을 부른 장르(GenRank 카테고리)를 약한 근거로 씁니다. 그래서 말이 적은 가수도 저마다 다른 노래로 갈리고, 고른 까닭이 노래 옆에 나옵니다: “AI들이 쓴 말 “피아노”, AI들이 부른 장르 “클래식””.

AI의 음악 추천 답 1,701편에 "BPM"은 0번 나옵니다. 그래서 말은 GenRank에서 얻고, 빈칸은 내 기기가 소리에서 잽니다([match.js](web/app/match.js)의 `choose()`, [tune.js](web/app/tune.js)의 `fitTo()`). 노래를 넣으면 화면에 이렇게 함께 나옵니다: "AI들은 루시의 소리를 “바이올린”, “청량”이라고 했지만 빠르기는 적지 않았습니다. 빈칸은 들려준 소리에서 채웠습니다."

## 월요일마다 다시 올 이유

첫 화면의 "이번 주에 새로 붙은 말과 어울리는 노래"는 지난주에 없던 말만 모읍니다. 12월 27일 주에 새 말이 붙은 111명 가운데 61명은 그 앞주 목록에 없던 이름입니다. 지난 주들의 목록은 [이번 주](https://39nhs.github.io/gwidongnyang/week/) 쪽에 함께 있습니다.

| 주 | 새 말이 붙은 음악가 | 목록 맨 위 |
|---|---|---|
| 12월 27일 | 111명 | [임영웅](https://www.genrank.com/ko-kr/e/임영웅) “음색”, [송가인](https://www.genrank.com/ko-kr/e/송가인) “서정”, [박정현](https://www.genrank.com/ko-kr/e/박정현) “강렬함” |
| 12월 20일 | 110명 | [임영웅](https://www.genrank.com/ko-kr/e/임영웅) “웅장함”, [송가인](https://www.genrank.com/ko-kr/e/송가인) “강렬함”, [시나위](https://www.genrank.com/ko-kr/e/시나위) “강렬함” |
| 12월 13일 | 125명 | [임영웅](https://www.genrank.com/ko-kr/e/임영웅) “따뜻함”, [송가인](https://www.genrank.com/ko-kr/e/송가인) “청량”, [리센느](https://www.genrank.com/ko-kr/e/리센느) “몽환” |

- 가수를 적으면 결과 옆에 그 가수가 최근 네 주 동안 들은 말이 주별로 나옵니다.
- **다음 주에 AI들이 그 가수에게 할 말을 맞힙니다.** 주별 노래 칸 바로 밑에서 세 개까지 고르면 기기에 남고, 새 주가 오면 첫 화면에서 몇 개를 맞혔는지 알려 줍니다([guess.js](web/app/guess.js)). 네 주 모두 AI 세 곳 이상이 부른 가수는 매주 똑같이 물은 질문의 답으로, 나머지는 그 주의 답 전체로 채점하고, 그 주에 아무도 부르지 않은 가수는 세지 않습니다. "음색"처럼 어떤 소리인지 알 수 없는 말을 빼면, 한 번 나온 말이 바로 다음 주에도 나온 것은 54%라 쉽지도 어렵지도 않습니다.
- **고친 노래를 이어서 고칩니다.** 빠르기, 조, 뺀 악기, 옮긴 음, 흥얼거려 읽은 음이 노래마다 여덟 판까지 방문자의 기기에 남고, 다시 오면 신청곡 쪽지의 "내가 고친 노래"에서 이어 듣습니다([app.js](web/app/app.js)의 `keepChange()`). 녹음한 소리는 남기지 않습니다.
- **고친 노래를 자랑하고 답장을 받습니다.** 고친 내용(빠르기, 조, 뺀 악기, 옮긴 음, 흥얼거린 선율)과 별명, 한마디를 주소 하나에 담습니다. 받은 사람은 로그인 없이 같은 악보를 자기 기기에서 연주해 고친 그대로 듣고, 하나 더 고쳐 돌려보냅니다. 화면에는 "민지 → 준호 → 나"처럼 고친 차례가 남습니다. 답장 주소를 한 번 열면 그 기기에 남아, 다시 왔을 때 첫 화면에 나옵니다([brag.js](web/app/brag.js)). 서버에 올리는 것은 없습니다. 모두가 보는 게시판은 아니고, 주소를 받은 사람만 듣습니다.
- 받은 노래도 기기에 남습니다. 다시 오면 그 노래와, 그 뮤지션에게 새로 붙은 말을 첫 화면에서 알려 줍니다. "월요일 알림을 달력에 넣기"도 있습니다.
- **갱신은 GitHub에서 돕니다.** [site.yml](.github/workflows/site.yml)의 `schedule: [{ cron: "30 1 * * 1" }]`이 월요일마다 API를 부르고, 자료를 저장하고, 모든 쪽을 다시 만들어 배포합니다. 예약된 첫 실행은 12월 28일에 성공했습니다([그 실행 기록](https://github.com/39nhs/gwidongnyang/actions/runs/52256461601), [저장한 자료](https://github.com/39nhs/gwidongnyang/commit/4a9c7025847b4d17706aa52038302530d2087fac)). 예약은 오전 10시 30분(한국 시간)이지만 GitHub이 몇 시간 늦게 돌리기도 합니다.

## 자료 옆마다 달린 GenRank 링크와 따로 열리는 주소

첫 화면 맨 위의 루시 소리말부터 낯선 음악가 목록까지, 이름마다 "GenRank.com 루시 페이지"처럼 그 가수의 GenRank.com 페이지로 가는 링크가 있고, 인용문 옆에는 그 질문 페이지 링크가, 모든 자료 옆에는 측정 주(지금은 2026년 12월 27일 주)가 있습니다.

| 우리 주소 | 자료 옆에서 이어지는 GenRank 쪽 | `<title>` | `og:image` |
|---|---|---|---|
| [/](https://39nhs.github.io/gwidongnyang/) | [카테고리 content-music](https://www.genrank.com/ko-kr/c/content-music) | 귀동냥: 느낌과 레퍼런스로 찾는, AI가 쓴 새 노래 | og/home.png |
| [/a/루시/](https://39nhs.github.io/gwidongnyang/a/루시/) | [브랜드 루시](https://www.genrank.com/ko-kr/e/루시) | 루시 같은 결의 새 노래: 귀동냥 | og/a-루시.png |
| [/c/trot/](https://39nhs.github.io/gwidongnyang/c/trot/) | [카테고리 content-music-trot](https://www.genrank.com/ko-kr/c/content-music-trot) | AI가 말한 트로트의 소리, 2026년 12월 27일 주: 귀동냥 | og/c-trot.png |
| [/q/music-rock-best-general-2/](https://39nhs.github.io/gwidongnyang/q/music-rock-best-general-2/) | [질문 music-rock-best-general-2](https://www.genrank.com/ko-kr/q/music-rock-best-general-2) | 요즘 뜨는 국내 밴드 추천해 줘 AI가 답한 소리와 새 노래: 귀동냥 | og/q-music-rock-best-general-2.png |
| [/week/](https://39nhs.github.io/gwidongnyang/week/) | 이름마다 브랜드 쪽 | 이번 주 AI가 새로 한 말, 2026년 12월 27일 주: 귀동냥 | og/week.png |
| [/same/](https://39nhs.github.io/gwidongnyang/same/) | 이름마다 브랜드 쪽 | AI가 똑같은 말로 설명한 음악가 134명, 2026년 12월 27일 주: 귀동냥 | og/same.png |
| [/only/](https://39nhs.github.io/gwidongnyang/only/) | 이름마다 브랜드 쪽 | AI 한 곳만 부른 음악가 798명, 2026년 12월 27일 주: 귀동냥 | og/only.png |
| [/missing/](https://39nhs.github.io/gwidongnyang/missing/) | [카테고리 content-music](https://www.genrank.com/ko-kr/c/content-music) | AI 음악 추천 답 1,701편에 BPM은 0번: 귀동냥 | og/missing.png |

가수 467쪽, 장르 19쪽, 질문 101쪽과 노래 쪽이 모두 정적 HTML이라 자바스크립트 없이도 본문이 읽힙니다. 제목, 설명(`description`), 공유 그림은 [head.mjs](scripts/head.mjs)가 쪽마다 따로 만들고, 그림은 [og.py](scripts/og.py)가 쪽마다 한 장씩 그립니다.

```js
// scripts/build-site.mjs: 가수 467명마다 한 쪽. page()가 제목, 설명, 공유 그림을 그 쪽의 내용으로 쓴다
for (const x of pages) page(`a/${x.slug}/`, { title: `${a.name} 같은 결의 새 노래: 귀동냥`, desc, card: [`${a.name}\n같은 결의\n새 노래`, …], … });
for (const g of genres) page(`c/${g.id}/`, …);  for (const q of d.questions) page(`q/${q.slug}/`, …);  for (const s of songs) page(`songs/${s.id}/`, …);
// 주소 하나를 받는 그대로:  curl -s https://39nhs.github.io/gwidongnyang/c/trot/ | grep -E "<title>|og:image|description"
```

## 빈 결과, 느린 응답, 오류

빈 결과, 4초를 넘긴 응답, 받지 못한 자료, GenRank API의 오류, 오래된 자료를 모두 화면에서 알려 줍니다. 다섯 안내와 마지막으로 API를 부른 때는 [자료 상태](https://39nhs.github.io/gwidongnyang/status/) 쪽에 모았고, 문구와 조건은 [notices.js](web/app/notices.js)에 있습니다.

| 언제 | 화면에 나오는 말 | 이어서 할 수 있는 일 | 보기 |
|---|---|---|---|
| 자료가 비었을 때 | 이번 자료에 가수가 없습니다. 적은 말과 단추로 노래를 고릅니다. | 단추로 노래 듣기 | [?state=empty](https://39nhs.github.io/gwidongnyang/?state=empty) |
| 4초를 넘길 때 | 가수 자료를 받는 데 시간이 걸리고 있습니다. 노래는 지금도 들을 수 있습니다. | 노래 듣기 | [?state=slow](https://39nhs.github.io/gwidongnyang/?state=slow) |
| 자료를 못 받았을 때 | 가수 자료를 받지 못했습니다. 노래는 그대로 들을 수 있습니다. | "다시 하기" 단추 | [?state=error](https://39nhs.github.io/gwidongnyang/?state=error) |
| GenRank API가 401, 429, 503을 주거나 끊길 때 | GenRank.com에서 새 자료를 받지 못했습니다. API가 오류(503)를 돌려주어 지난 주 자료로 보여 드립니다. | 노래와 단추 그대로 쓰기 | [?state=api](https://39nhs.github.io/gwidongnyang/?state=api) |
| 자료가 14일을 넘겼을 때 | AI 답 자료가 N일 전 것입니다. 잰 주를 함께 적습니다. | 그대로 쓰기 | [?state=old](https://39nhs.github.io/gwidongnyang/?state=old) |
| AI 답에 없는 가수를 적었을 때 | “없는가수”는 이번 주 음악 추천 질문의 AI 답에 나오지 않았습니다. 이름은 빼고 나머지 말로 골랐습니다. | 노래 파일로 재기 | "없는가수처럼"이라고 적기 |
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

## 새로운 점: 방문자의 선율과 소리로 브라우저가 다시 연주합니다

노래가 소리 파일이 아니라 음표와 악기로 남아 있어서 할 수 있는 일입니다. 서버도 AI도 부르지 않고, 녹음한 소리는 기기 밖으로 나가지 않습니다. 음반 밑의 "수정하기"와 그 아래 "이 노래를 내 노래로 고치기"에서 합니다.

<img src="docs/unroll.png" width="720" alt="수정하기를 누르면 둥근 음반이 바늘 맞은편에서 갈라져 곧게 펴지고, 음표 띠와 고치는 단추가 나오는 네 장면">

| 바꾸는 것 | 일어나는 일 | 코드 |
|---|---|---|
| 말로 | 음반 밑의 "어떻게 바꿔 볼까요?"에 "조금 느리게, 드럼은 빼고"라고 적으면 "빠르기 148 → 138 BPM, 드럼 빼기. 이렇게 바꿔 볼까요?"라고 답하고, 누르면 다시 연주합니다. **"태연처럼"이라고 적으면 이번 주 GenRank 답에서 AI들이 태연에게 쓴 말(고음, 강렬함, 청량, 서정)이 바꿀 것을 정합니다.** 자료가 바뀌면 답도 바뀝니다. 말은 정해 둔 규칙으로 읽고 LLM을 부르지 않습니다. 못 알아들으면 할 수 있는 것을 들어 되묻습니다 | [talk.js](web/app/talk.js) |
| 음 하나하나와 악기 | "수정하기"를 누르면 음반의 홈이 바늘 아래에서 곧게 펴져 음표 띠가 됩니다. 음을 골라 반음씩 옮기거나 빼고, 악기를 통째로 빼고, 그 대목만 바로 듣습니다. 접으면 다시 음반으로 감깁니다. 고친 음은 소리, MIDI, 음반 그림에 똑같이 들어갑니다 | [deck.js](web/app/deck.js), [edit.js](web/app/edit.js), [disc.js](web/app/disc.js)의 `spread()` |
| 흥얼거린 선율 | 15초까지 부르면 음높이를 음표로 읽고, 이 노래의 박자와 화음에 맞는 자리와 조를 찾아 주인공 악기가 연주합니다. 부딪히는 음은 옆 음으로 옮기고, 겹치던 악기는 비켜섭니다 | [hum.js](web/app/hum.js) |
| 내 목소리를 잘라 만든 악기 | "아, 오, 쿵, 치"처럼 8초까지 녹음하면 소리가 끊긴 곳에서 조각으로 자릅니다. 부른 조각은 음높이를 재고 가운데를 이어 붙여 주인공 악기의 음을 돌아가며 연주하고, 짧은 소리는 드럼의 쿵, 탁, 치 자리에 들어갑니다(샘플링). 조각마다 들어 보고, 시작과 끝을 당기고, 둘로 더 자르고, 쓸 곳을 바꿉니다 | [chop.js](web/app/chop.js), [sound.js](web/app/sound.js) |
| 이펙터 | 주인공 악기에 기타 앰프와 캐비닛, 큰 홀, 박자에 맞춘 메아리, 낡은 라디오를 겁니다. 크기는 걸기 전과 같게 맞춥니다 | [play.js](web/app/play.js) |
| 빠르기와 조 | MP3를 늘이지 않고 음표를 다시 연주합니다. 내 노래를 넣으면 그 빠르기와 조에 맞춥니다 | [tune.js](web/app/tune.js) |

바뀐 노래는 WAV와 MIDI로 받습니다. 내 목소리 대신 "작은 별로 해 보기"를 누르면 마이크 없이 볼 수 있습니다.

**LLM이 음표만 쓰지 않고 소리까지 만집니다.** 작곡 엔진 [notewright](https://github.com/39nhs/notewright)에는 LLM이 글로 부리는 작곡 도구가 들어 있습니다. 사이트의 노래에는 샘플링한 녹음 119개와 이퀄라이저, 컴프레서, 빠르기 변화, 기타 앰프와 캐비닛, 음 꺾기, 메아리를 썼습니다. 사람이 치듯 세기와 때를 흔드는 단계([perform.py](runner/perform.py))는 모든 곡에 거쳤습니다. 엔진에는 이 밖에도 VST3 악기(Windows), 사이드체인, 테이프 스톱, 내 녹음을 박자에 맞춰 얹기 같은 기능이 있습니다.

빠르기는 1 BPM씩, 조는 열두 가지로 바꿔 연주합니다. 원래 빠르기로 연주시켜 notewright 엔진의 소리와 견준 값(가장 낮은 곡의 파형 상관 0.986)은 [docs/replay.md](docs/replay.md)에 있습니다.

## 노래에 맞춰 움직이는 그림과 영상

노래마다 분위기와 제목에 맞춘 장면이 하나씩 있습니다. **빗방울 하나가 음 하나입니다.** 낮은 음은 왼쪽, 높은 음은 오른쪽에 떨어지고, 소리가 나는 순간에 땅에 닿습니다. 곡에 따라 눈송이, 꽃잎, 나뭇잎, 불티, 불빛, 물방울이 됩니다. 반주가 많은 곡은 화면이 넘치지 않게 반주 음의 일부를 그리지 않습니다. 그림 생성 AI를 부르지 않고 악보의 음표로 방문자의 기기가 그립니다([scene.js](web/app/scene.js)).

<img src="docs/film.png" width="720" alt="노래 여섯 곡의 장면: 비 그친 거리의 자전거, 벽난로, 눈 오는 밤의 막차, 농구 골대, 물속의 달, 지붕 위 고양이">

- **내 사진**을 넣으면 그 사진 위로 음이 떨어집니다. 사진의 밝기, 대비, 색을 재서 어울리는 분위기의 노래도 권합니다. 밝기와 색만 보고 무엇이 찍혔는지는 알지 못합니다. 사진은 기기 밖으로 나가지 않습니다.
- 세로, 정사각, 가로 가운데 고르고 적을 말을 바꿔 PNG 그림이나 15초, 30초 영상으로 저장합니다. 흥얼거린 선율로 다시 연주한 노래도 됩니다([film.js](web/app/film.js)).
- 영상은 노래를 틀면서 그대로 담으므로 15초 영상에 15초가 걸립니다. 영상 담기를 지원하지 않는 브라우저에서는 그림만 저장합니다.
- 노래 앞의 음성 안내가 영상에는 들어가지 않으므로, AI가 만든 노래라는 말과 작곡한 모델, CC BY 악기 이름을 그림 아래에 글로 적습니다.

## 음악 생성 AI 없이, LLM API만으로 작곡 서비스를

음악 생성 전용 모델을 쓰지 않습니다. LLM이 음과 박자, 악기를 **악보(JSON)**로 쓰면 notewright가 녹음된 악기로 연주합니다. 그래서 LLM을 부를 수 있으면 작곡 서비스를 만들 수 있고, 결과는 음 하나까지 고칠 수 있는 악보로 남습니다. 부르는 곳은 [studio.py](runner/studio.py)의 `ask_anthropic`(Anthropic API)과 `ask_command`(명령줄)이고, 모델은 [routes.json](runner/routes.json)에서 바꿉니다. 쓰기 → 연주 → 듣기 → 고쳐 쓰기의 순서는 [docs/making.md](docs/making.md)에 있습니다.

**작곡 서버를 켜면 이렇게 작동합니다.** 첫 화면의 같은 단추가 적은 말을 LLM API에 보내고, LLM이 악보를 쓰고, 엔진이 연주하고, AI가 듣고 고친 새 노래가 나옵니다. 더 좋은 LLM이 나오면 `routes.json`의 이름 한 줄만 바꿉니다. 한 곡에 10분 넘게 걸리고 서버가 있어야 해서, 지금 열린 사이트는 같은 순서로 먼저 쓴 노래를 들려주는 시연판입니다. 새로 쓰려면 서버 주소를 저장소 변수 `API_URL`에 넣거나, Claude Code에 `/plugin marketplace add 39nhs/notewright`, `/plugin install notewright@notewright`로 플러그인을 설치합니다. 간단한 설정 뒤에 같은 방식으로 만들 수 있습니다([자세히](docs/making.md#내-claude에서-직접-만들기)).

**노래 앞의 음성 워터마크**: "이 노래는 클로드가 만들었어요. 피아노는 Salamander Grand Piano, 드럼은 MuldjordKit, CC BY 악기예요."처럼 AI가 만들었다는 것과 사용 표시가 필요한 악기를 목소리로 먼저 밝힙니다. 다시 연주한 노래와 내려받은 파일에도 들어 있습니다([greet.py](runner/greet.py)).

**영상에 대해**: 사이트를 직접 조작해 담았고, 다시 연주하기를 기다린 시간만 잘랐습니다. 목소리 악기 장면에 넣은 소리는 사람 녹음이 아니라 합성 목소리(VOICEVOX:四国めたん)입니다. [docs/demo.mp4](docs/demo.mp4)는 같은 영상을 작게 줄인 것입니다.

## 작곡 서버까지 켜기

```sh
pip install -r runner/requirements.txt
python runner/app.py                                   # http://127.0.0.1:8765
```

키는 GitHub Secret이나 내 컴퓨터의 암호화된 파일에만 두고([set-key.ps1](scripts/set-key.ps1)), 저장소와 화면에는 없습니다. 방문자는 저장한 자료만 읽습니다. GenRank API가 오류를 주면 지난 주 자료를 그대로 두고 [까닭을 화면에 알립니다](#빈-결과-느린-응답-오류).

## 출처와 AI를 쓴 범위

- AI 답 자료: [GenRank.com](https://www.genrank.com). 문장은 70자까지만 옮기고 원래 쪽으로 이어 줍니다.
- 작곡 엔진: [notewright](https://github.com/39nhs/notewright) (GPL-3.0, 만든 사람 본인의 것).
- 녹음 악기: [Salamander Grand Piano V3](https://archive.org/details/SalamanderGrandPianoV3), Alexander Holm ([CC BY 3.0](https://creativecommons.org/licenses/by/3.0/)), [MuldjordKit](https://github.com/freepats/muldjordkit), Lars Muldjord ([CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)). VSCO 2 CE, Emilyguitar, Meta Steel Guitar, Finger Bass YR과 World percussion(FreePats)은 모두 CC0입니다. 웹에 맞게 줄이고 골라 묶었습니다.
- 안내 목소리: VOICEVOX:四国めたん. 그 밖에 [Pyodide](https://pyodide.org) (MPL-2.0), 글꼴 Black Han Sans, Nanum Pen Script, IBM Plex Sans KR (모두 OFL).
- 코드와 글은 Claude Opus 5.6(Claude Code)이 사람의 지시로 썼습니다. `web/songs/`의 노래는 Claude Code 안의 Claude Opus 5.6이 쓰고 Gemini 4 Neon이 들었습니다. 작곡실(`runner/studio.py`)은 Gemini 4 Neon으로 한 곡을 끝까지 돌려 보았고, 그 곡은 지금 사이트에 없습니다. Claude로 끝까지 돌리는 시험은 아직 하지 못했습니다. 사람이 음을 고친 곳은 없습니다. 노래마다 준 주문서와 받은 답이 함께 있습니다.
- 이 저장소는 GPL-3.0입니다.
