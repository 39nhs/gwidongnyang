# 만드는 법과 자세한 설명

[README](../README.md)에서 이어지는 글입니다.

## 노래 한 곡이 나오는 순서

| 순서 | 하는 일 | 맡은 것 | 코드 |
|---|---|---|---|
| 1 | 레퍼런스의 빠르기, 조, 박자, 크기의 흐름을 잰다. 소리는 기기 밖으로 나가지 않는다 | notewright (WebAssembly, Pyodide) | [worker.js](../web/app/worker.js) |
| 2 | 그 가수에게 AI들이 쓴 소리말을 붙여 주문서를 만든다 | GenRank 자료 | [brief.py](../runner/brief.py) |
| 3 | 참고곡을 골라 찾아 읽고, 새 노래를 악보로 쓴다 | Claude Opus 5.6, 추론 강도 xhigh | [studio.py](../runner/studio.py) |
| 4 | 녹음 악기 9종으로 연주한다. 틀린 악보는 오류를 돌려주어 고친다 | notewright | [play.py](../runner/play.py) |
| 5 | 완성된 소리를 듣고 몇 초에 무엇이 약한지 적는다 | Gemini 4 Neon | [hear.py](../runner/hear.py) |
| 6 | 맞는 지적만 골라 고친다 | Claude Opus 5.6 | [studio.py](../runner/studio.py) |
| 7 | 노래 앞에 음성 워터마크를 붙인다: 만든 모델과 사용 표시가 필요한 악기를 말로 읽는다 | VOICEVOX:四国めたん | [greet.py](../runner/greet.py) |

누가 무엇을 맡는지는 [routes.json](../runner/routes.json)에 순서대로 적습니다. 위에서부터 지금 부를 수 있는 첫 모델이 맡고, 화면에는 실제로 맡은 모델의 이름이 나옵니다. 더 좋은 모델은 한 줄을 더하면 됩니다.
Claude는 `ANTHROPIC_API_KEY`나 로그인된 `claude` 명령으로 부릅니다. Claude Opus 5.6은 30일 자료 보존이 켜진 조직에서만 쓸 수 있습니다.

**아직 하지 않은 것**: 없는 악기를 GPT가 듣고 만드는 단계는 자리만 있고 꺼 두었습니다. 시험하지 못했습니다.

## API 응답이 화면이 되기까지

첫 화면의 노래 상자를 예로 들면 이렇습니다.

1. `GET /questions/results`의 AI 답 366편(2026-12-20 주)을 [fetch-genrank.mjs](../scripts/fetch-genrank.mjs)가 받습니다.
2. [derive.py](../scripts/derive.py)가 답에서 루시를 다룬 문장만 골라 소리말을 셉니다. 결과는 [derived.json](../data/derived.json)의 `루시.words`: 바이올린, 청량, 멜로디, 따뜻함, 서정.
3. [match.js](../web/app/match.js)의 `choose()`가 "청량 → 신나는 곡", "바이올린 → 바이올린"으로 읽어 "웅덩이마다 하늘"을 고릅니다. 적은 말("자전거")과 레퍼런스에서 잰 값도 함께 봅니다.
4. [view.js](../web/app/view.js)의 `pickedHtml()`이 고른 이유와 GenRank 루시 쪽 링크, 측정 주를 결과 옆에 적습니다.

링크를 만드는 곳은 [view.js](../web/app/view.js)의 `entity`, `question`, `category` 셋이고, 출처 옆에는 측정 주를 함께 적습니다.

## 무엇이 다른가

| | 귀동냥의 노래 |
|---|---|
| **직접 고치기** | 처음부터 악보로 쓴 노래라 MIDI와 악보(MusicXML)가 함께 나옵니다. 악기마다 줄이 나뉘어 있어 음 하나만 옮길 수도 있습니다. 로그인도 결제도 없습니다. |
| **말로 고치기** | [플러그인](#내-claude에서-직접-만들기)을 설치하면 "후렴 바이올린을 더 높게"처럼 말로 고치고, 직접 고친 MIDI를 다시 넣어 연주시킬 수 있습니다. 이때 악기는 플러그인의 기본 악기로 바뀝니다. |
| **레퍼런스** | 가수 이름으로 짐작하지 않고 소리에서 빠르기와 조를 잽니다. 소리는 기기 밖으로 나가지 않습니다. |
| **만든 과정** | 준 주문서, 찾아 읽은 곡과 주소, 듣고 고친 곳, 쓴 모델을 노래마다 공개합니다. |
| **밝히기** | 노래 앞 음성 워터마크가 AI 표기와 악기 출처를 읽습니다. |

MIDI를 주는 서비스가 귀동냥뿐인 것은 아닙니다. [Suno Studio](https://help.suno.com/en/articles/13670529)도 유료 요금제에서 MIDI를 내보냅니다. 귀동냥은 소리에서 음을 뽑는 대신 악보를 먼저 쓰고, 그 악보로 연주합니다.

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
