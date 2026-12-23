/** The composer names the parts of a song in English. This is how the page reads them. */
const EXACT = {
  // 주제와 변주, 파사칼리아
  'theme': '주제', 'theme returns': '주제 다시', 'last variations': '마지막 변주', 'ground': '낮은 선율', 'ground, all together': '낮은 선율, 다 함께', 'empty': '비움', 'gathering': '모으기', 'gate': '빗장',
  // 세도막, 거울, 론도
  'embers': '불씨', 'a second strain': 'A 둘째 가락', 'b in e major': 'B, 마장조로', 'b peak and way back': 'B 꼭대기와 돌아오는 길', "a' piano asks": '다시 A, 피아노가 묻기', "a' together": '다시 A, 함께',
  'c (turning point)': 'C, 되돌아가는 자리', 'b mirrored': 'B 거꾸로', 'a mirrored': 'A 거꾸로', 'front door': '현관', 'a first time': 'A 첫 번째', 'a second time': 'A 두 번째', 'c in f major': 'C, 바장조로', 'a third time': 'A 세 번째', 'a runs on': 'A 이어 달리기', 'last bars': '마지막 마디',
  // 쌓기, 어긋나기, 고리
  'ostinato alone': '음형 하나', 'harp enters': '하프 들어옴', 'plus low strings': '낮은 현 더하기', 'plus flute': '플루트 더하기', 'plus piano, all layers': '피아노까지 모두', 'minus strings': '현 빼기', 'minus flute': '플루트 빼기', 'minus piano, ostinato again': '다시 음형 하나', 'last ring': '마지막 울림',
  'figures': '두 음형', 'the one big change': '한 번의 큰 변화', 'change, slip 1': '바뀐 뒤 어긋남', 'asleep': '잠듦', 'loop one': '고리 하나', 'loop one again': '고리 하나 다시', 'loop two': '고리 둘', 'float': '떠 있기', 'loop three': '고리 셋', 'loop four': '고리 넷', 'last stop': '종점',
  'piano in three': '피아노 세 박', 'bass in four joins': '베이스 네 박 겹침', 'drift': '떠다님', 'drift, higher': '더 높이', 'half asleep': '반쯤 잠듦', 'drift returns': '다시 떠다님', 'all in three': '모두 세 박', 'last light': '마지막 빛',
  'letting go (d)': '놓침 (라)', 'over the roofs (f)': '지붕 위 (바)', 'inside the cloud (ab)': '구름 속 (내림가)', 'only a dot (b)': '점 하나 (나)', 'back on the ground (d)': '다시 땅 (라)',
  // 춤곡, 왈츠, 탱고
  'round the corner': '골목을 돌아', 'tune in 6, a': '6박 가락 A', 'tune in 6, a again': '6박 A 다시', 'tune in 6, b': '6박 가락 B', 'tune in 6, b again': '6박 B 다시', 'turn to 4': '4박으로 돌기', 'tune in 4': '4박 가락', 'tune in 4, trading': '4박 주고받기', 'all together': '다 함께',
  'first waltz': '첫 왈츠', 'breath': '숨', 'second waltz': '둘째 왈츠', 'running down': '태엽이 풀림',
  'a lead-in': '들어가기', 'a minor part, theme': '단조, 주제', 'a minor part, 3-3-2': '단조, 3-3-2 박', 'turn': '돌아서기', 'b major part': '장조', 'b major part, wider': '장조, 더 넓게', 'b dies away': '잦아듦', 'minor again, last bar': '다시 단조',
  // 리프, 블루스, 주고받기
  'riff': '리프', 'break 1, drums alone': '드럼만', 'riff with tune': '리프와 가락', 'break 2, guitar alone': '기타만', 'bass solo': '베이스 독주', 'riff with tune, higher': '리프와 가락, 더 높이', 'break 3, bass and ball': '베이스만', 'all on the riff': '모두 리프로', 'stop and last chord': '멈춤과 마지막 화음', 'riff break': '리프만',
  'slow beat': '느린 비트', 'slow beat, second strain': '느린 비트, 둘째 가락', 'silence': '침묵', 'fast beat': '두 배로 잘게', 'fast beat, second strain': '두 배로 잘게, 둘째 가락', 'riff, passing': '지나가는 리프',
  'chorus 1 - ask and answer': '첫 바퀴, 묻고 답하기', 'chorus 2 - piano cuts in': '둘째 바퀴, 피아노 끼어들기', 'chorus 3 - climb and sink': '셋째 바퀴, 올랐다 가라앉기', 'still waiting': '아직 기다림',
  'half-bar trades': '반 마디씩 주고받기', 'together': '함께', 'finish': '끝맺음', 'violin answer': '바이올린의 대답',
  // 한 곡에만 있는 자리
  'a again': 'A 다시', 'last a': '마지막 A', 'a trade 4s': 'A, 네 마디씩 주고받기', 'a trade 4s 2': 'A, 주고받기 둘', 'b trade 4s': 'B, 네 마디씩 주고받기', 'a trade 4s 3': 'A, 주고받기 셋',
  'deep': '깊은 곳', 'rising': '떠오름', 'light through water': '물에 비친 빛', 'surface': '수면', 'moon, alone': '달, 혼자',
  'flute alone': '플루트 혼자', 'canon in two': '두 줄 돌림노래', 'second subject': '둘째 가락', 'canon in three': '세 줄 돌림노래', 'the flute waits': '플루트가 기다림',
  'three stops': '세 번 멈춤', 'last chord': '마지막 화음', 'two bars, first time': '두 마디, 첫 번째', 'two bars, softer': '두 마디, 더 작게', 'two bars, softest': '두 마디, 가장 작게',
  '7: riff': '7박, 리프', '7: tune': '7박, 가락', '7: alley': '7박, 골목', '4: open street': '4박, 트인 길', '7: tune again': '7박, 가락 다시', '7: together': '7박, 함께', '7: harp and drums': '7박, 하프와 드럼',
  'slow turn (jinyang)': '느린 장단 (진양)', 'middle turn (jungjungmori)': '중간 장단 (중중모리)', 'quick turn (jajinmori)': '빠른 장단 (자진모리)', 'storm (hwimori)': '휘몰이 (휘모리)', 'letting go': '풀어내기',
  'four notes': '네 음', 'turned over': '뒤집기', 'murmur': '속삭임', 'stretched wide': '넓게 늘이기', 'one note missing': '한 음 비우기', 'handed to the cello': '첼로에게 넘기기', 'the last note late': '늦은 마지막 음',
  'quiet': '고요', 'burst': '폭발', 'quiet 2': '다시 고요', 'bigger burst': '더 큰 폭발', 'harp alone': '하프 혼자', 'last chorus, a tone up': '마지막 후렴, 한 음 위로', 'piano alone': '피아노 혼자', 'chase': '쫓고 쫓기기', 'tag': '덧붙임', 'bridge build': '브리지, 커지기',
  'intro fragments': '전주, 조각들', 'verse arrival': '1절', 'stillness and build': '고요와 고조', 'theme back': '주제 다시', 'open sky bridge': '브리지, 트인 하늘', 'drop 3 last chorus': '마지막 후렴', 'drop 3 last chorus high': '마지막 후렴, 더 높이',
  // 다시 쓴 판의 자리들
  'theme, first sun': '주제, 첫 햇살', 'lift': '들뜸', 'theme, riding': '주제, 달리며', 'riff, toms': '리프, 톰', 'verse, guitar': '2절, 기타', 'bridge, cloud shadow': '브리지, 구름 그림자', 'theme, one puddle': '주제, 웅덩이 하나', 'theme, whole sky': '주제, 온 하늘',
  'theme, higher': '주제, 더 높이', 'after the ride': '달린 뒤', 'bell': '종 칠 때', 'out of breath': '숨이 차서', 'wait for it': '기다려', 'line at the end': '줄 서기', 'shoes on': '신발 신기', 'a, two of us': 'A, 둘이서',
  'b, wait for me': 'B, 같이 가', 'a, the class': 'A, 우리 반', 'c, up on the hill': 'C, 언덕 위', 'steps': '계단', 'a, everybody': 'A, 모두', 'gone ahead': '먼저 간 사람', 'window down': '창문 내리기', 'tunnel': '터널',
  'two knocks': '두 번 두드림', 'out of sight': '멀어짐', 'jig': '6박 춤', 'jig, neighbours': '6박 춤, 이웃들', 'shoes off': '신발 벗기', 'jig, everybody': '6박 춤, 모두', 'the turn': '돌아서기', 'reel': '4박 춤',
  'trading': '주고받기', 'shutters up': '셔터 올리기', 'verse, haggling': '2절, 흥정', 'oranges roll': '굴러가는 귤', 'a, second strain': 'A, 둘째 가락', 'b, the room lights up': 'B, 방이 밝아짐', 'the light turns': '빛이 돌아섬', "a', piano asks": '다시 A, 피아노가 묻기',
  "a', together": '다시 A, 함께', 'it settles': '가라앉음', 'first steps': '첫걸음', 'switch': '스위치', 'theme, alone': '주제, 혼자', 'verse, low': '1절, 낮게', 'theme, two of them': '주제, 둘이서', 'shadow on the wall': '벽의 그림자',
  'theme, whole room': '주제, 온 방', 'off': '끔', 'ostinato': '되풀이 음형', 'low strings, counting': '낮은 현의 셈', 'piano, counting higher': '피아노, 더 높이', 'all layers, sun': '모두 함께, 햇볕', 'minus piano': '피아노 빼기', 'minus flute, minus strings': '플루트와 현 빼기',
  'lights': '불빛', 'lights off': '불 끔', 'over the yard (d)': '마당 위 (라)', 'over the roofs (b)': '지붕 위 (나)', 'above it (f)': '그 위 (바)', 'only a dot (d)': '점 하나 (라)', 'window': '창가', 'one flake': '눈송이 하나',
  'counting': '세기', 'which number': '몇까지 셌더라', 'counting again': '다시 세기', 'snow all at once': '한꺼번에 내리는 눈', 'lost count': '셈을 놓침', 'counting, drowsy': '졸며 세기', 'threes begin': '세 박 시작', 'in fours': '네 박으로',
  'theme, everybody': '주제, 모두', 'theme, wide': '주제, 넓게', 'the moon from below': '물속에서 본 달', 'sinking back': '다시 가라앉기', 'first ride': '첫 질주', 'harder': '더 세게', 'low talk': '낮은 말', 'empty road': '빈 길',
  'last ride': '마지막 질주', 'bolt': '빗장', 'opening call': '부르는 소리', 'one breath': '한 숨', 'mask off': '탈을 벗고', 'shout': '외침', 'shout again': '다시 외침', 'half speed': '반 빠르기',
  'one more': '한 판 더', 'done': '끝', 'ice, quiet': '얼음, 고요', 'under the ice': '얼음 밑', 'closer': '더 가까이', 'someone behind': '뒤에 누가', 'along the wall': '담을 따라', 'theme, he is closer': '주제, 더 가까이',
  'roof to roof': '지붕에서 지붕으로', 'hold your breath': '숨죽이기', 'higher': '더 높이', 'gone': '사라짐', 'wet road': '젖은 길', 'theme, slow beat': '주제, 느린 비트', 'theme, second beat': '주제, 둘째 비트', 'piano, headlights': '피아노, 전조등',
  'theme, everything': '주제, 모두', 'drives off': '멀어지는 차', 'open windows': '열린 창', 'scat': '스캣처럼', 'three times, smaller': '세 번, 점점 작게', 'the ball': '공', 'bass alone': '베이스 혼자', 'ball in the air': '뜬 공',
  'all stop': '모두 멈춤', 'the corner': '모퉁이', 'which alley': '어느 골목', 'under the lamps': '가로등 아래', 'open street': '트인 길', 'another corner': '또 모퉁이', 'the alley again': '다시 골목', 'harp and drums': '하프와 드럼',
  'the door opens': '문이 열림', 'a tune': 'A 가락', 'a tune, hands together': 'A, 두 손으로', 'b out of the window': 'B, 창밖으로', 'a tune, bass talks back': 'A, 베이스의 대꾸', 'piano four, bass four': '피아노 네 마디, 베이스 네 마디', 'bass four, piano four': '베이스 네 마디, 피아노 네 마디', 'b both': 'B, 함께',
  'a everybody': 'A, 모두', 'tag, door shut': '문 닫기', 'lamp': '등불', 'verse, cellos': '2절, 첼로', 'verse, piano': '1절, 피아노', 'verse, moving': '2절, 달리며', 'one lamp stays': '남은 불 하나', 'terminus': '종점',
  'piano remembers': '피아노의 기억', 'last chorus, a third higher': '마지막 후렴, 더 높은 조로', 'two walk': '둘이 걷기', 'whisper': '속삭임', 'three walk': '셋이 걷기', 'side by side': '나란히', 'the empty stop': '빈 정류장', 'round 1 - ask and answer': '첫 바퀴, 묻고 답하기',
  'round 2 - the piano cuts in': '둘째 바퀴, 피아노 끼어들기', 'round 3 - up and down again': '셋째 바퀴, 올랐다 내려오기', 'not yet': '아직', 'the motor': '도는 소리', 'when the lights were on': '불이 켜져 있던 때', 'both turning': '함께 돌기', 'at the door': '문 앞', 'lights as they were': '그때 그 불빛',
  'walking on': '다시 걷기', 'stamp': '발 구르기', 'minor': '단조', 'under the breath': '숨죽여', 'minor, pushed': '단조, 몰아서', 'd becomes d sharp': '반음 올라서며', 'major, wide': '장조, 넓게', 'one bar back': '한 마디 되돌아보기',
  'first wingbeat': '첫 날갯짓', 'the eye': '폭풍의 눈', 'over the ridge': '능선 너머',
};
const PARTS = [['variation', '변주'], ['round', '주고받기'], ['slip', '어긋남'], ['thinning', '덜어내기'], ['last chorus', '마지막 후렴'], ['final chorus', '마지막 후렴'], ['pre chorus', '후렴 앞'], ['prechorus', '후렴 앞'], ['chorus', '후렴'], ['bridge', '브리지'], ['intro', '전주'], ['outro', '끝'], ['coda', '끝'], ['verse', '절'],
  ['still', '고요'], ['drop', '절정'], ['rise', '고조'], ['build', '고조'], ['break', '쉼'], ['interlude', '간주'], ['solo', '독주'], ['contrast', '대비'], ['theme', '주제'], ['hook', '주제'], ['answer', '대답'], ['pre', '후렴 앞']];
/** "verse 2" → "2절", "variation 3" → "변주 3". A name nobody has translated stays as it is. */
export const place = name => {
  const low = String(name).toLowerCase().trim();
  if (EXACT[low]) return EXACT[low];
  const plain = low.replace(/[-_]/g, ' '), ko = PARTS.find(([w]) => plain.includes(w))?.[1], n = / (\d+)$/.exec(plain)?.[1];
  return !ko ? name : ko === '절' ? `${n || 1}절` : ko + (n ? ` ${n}` : '');
};
