# 귀동냥

**원하는 느낌 한 줄과 레퍼런스 곡 하나를 주면, 같은 결의 새 노래를 만들어 주는 사이트입니다.**
레퍼런스의 파형을 재고, 필요한 곡을 스스로 찾아 조사하고, 새로 써서 들어 본 뒤 고쳐서 줍니다.

| 휴대폰 375×812 | PC 1280×720 |
|---|---|
| <img src="docs/phone.png" width="240" alt="휴대폰 첫 화면"> | <img src="docs/desktop.png" width="560" alt="PC 첫 화면"> |

```sh
git clone https://github.com/39nhs/gwidongnyang && git clone https://github.com/39nhs/notewright notewright-src && cd gwidongnyang
pip install -r runner/requirements.txt
(cd engine-web && dotnet publish -c Release -o out)      # .NET 10 SDK
node scripts/build-site.mjs                               # Node 22
python runner/app.py                                      # http://127.0.0.1:8765
```

- **쓰는 GenRank API**: `/api/v2`의 `/runs`, `/models`, `/categories/content-music/questions`, `/questions/results`, `/questions/{slug}/results?week=`. 부르는 곳은 [fetch-genrank.mjs](scripts/fetch-genrank.mjs), [fetch-past-weeks.mjs](scripts/fetch-past-weeks.mjs) 둘뿐입니다.
- **주간 갱신**: [site.yml](.github/workflows/site.yml)이 월요일마다 새 주를 받아 다시 만듭니다. 저장한 노래의 가수에게 새 소리말이 붙으면 "내가 만든 노래"에 표시합니다.
- **키**: GitHub Secret이나 이 컴퓨터의 암호화된 파일에만 둡니다([set-key.ps1](scripts/set-key.ps1)). 화면이 받는 파일에는 키도 AI 답 원문도 없습니다.
- **안내 화면**: 주소 뒤에 `?state=error`(자료 못 받음), `slow`(4초 넘김), `empty`(빈 결과), `old`(오래된 자료), `closed`(작곡실 닫힘)를 붙이면 볼 수 있습니다. 코드는 [app.js](web/app/app.js)의 `start()`.

## GenRank 자료로 알게 된 것

네 주 동안 AI들이 음악 추천 질문에 쓴 답 **1,580편, 약 174만 자에 "BPM"은 한 번도 나오지 않았습니다.** 2026-12-20 주에는 방탄소년단이 46번 불렸지만, 소리를 설명한 말은 찾지 못했습니다. AI에게 "이 가수처럼 만들어 줘"라고만 하면 빠르기와 소리는 짐작이 됩니다. 그래서 귀동냥은 소리를 먼저 잽니다.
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
| 7 | 노래 앞에서 만든 모델과 악기 출처를 말로 읽는다 | VOICEVOX:四国めたん | [greet.py](runner/greet.py) |

누가 무엇을 맡는지는 [routes.json](runner/routes.json)에 순서대로 적습니다. 위에서부터 지금 부를 수 있는 첫 모델이 맡고, 화면에는 실제로 맡은 모델의 이름이 나옵니다. 더 좋은 모델은 한 줄을 더하면 됩니다.
Claude는 `ANTHROPIC_API_KEY`나 로그인된 `claude` 명령으로 부릅니다. Claude Opus 5.6은 30일 자료 보존이 켜진 조직에서만 쓸 수 있습니다.

**아직 하지 않은 것**: 없는 악기를 GPT가 듣고 만드는 단계는 자리만 있고 꺼 두었습니다. 시험하지 못했습니다.

## 화면

- 디자인 토큰(색, 글꼴, 간격)은 [style.css](web/app/style.css) 맨 위 `:root`에, 반응형 규칙(640px, 960px)은 맨 아래에 있습니다.
- 본문 글자 대비 13:1, 버튼 6.4:1입니다.
- 가수별 `/a/…/`, 질문별 `/q/…/`, 노래별 `/songs/…/` 주소는 처음 받는 HTML에 본문이 들어 있고, 제목, 설명, 공유 그림이 쪽마다 다릅니다.

## 출처와 AI를 쓴 범위

- AI 답 자료: [GenRank.com](https://www.genrank.com). 문장은 70자까지만 옮기고 원래 쪽으로 이어 줍니다.
- 작곡 엔진: [notewright](https://github.com/39nhs/notewright) (GPL-3.0, 만든 사람 본인의 것).
- 녹음 악기: Salamander Grand Piano V3, Alexander Holm ([CC BY 3.0](https://creativecommons.org/licenses/by/3.0/)), MuldjordKit, Lars Muldjord ([CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)), VSCO 2 CE, Emilyguitar, FreePats Finger Bass (CC0). 웹에 맞게 줄이고 골라 묶었습니다.
- 안내 목소리: VOICEVOX:四国めたん. 그 밖에 [Pyodide](https://pyodide.org) (MPL-2.0), IBM Plex Sans KR (OFL).
- 코드와 글은 Claude Opus 5.6(Claude Code)이 사람의 지시로 썼습니다. `web/songs/`의 노래는 Claude Opus 5.6이 쓰고 Gemini 4 Neon이 들었습니다. 사람이 음을 고친 곳은 없습니다. 노래마다 준 주문서와 받은 답이 함께 있습니다.
- 이 저장소는 GPL-3.0입니다.
