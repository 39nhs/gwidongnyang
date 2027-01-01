// Which finished song answers an order when no studio is open. Six moods by six leading instruments; every choice can say why.
export const MOODS = { calm: '잔잔한 곡', lonely: '쓸쓸한 곡', dreamy: '몽환적인 곡', groove: '그루브 있는 곡', bright: '신나는 곡', fierce: '몰아치는 곡' };
export const STARS = { piano: '피아노', violin: '바이올린', guitar: '기타', flute: '플루트', cello: '첼로', harp: '하프' };
/* Words that name the mood or the instrument itself */
export const WISH = {
  calm: '잔잔|조용|차분|느린|느리|천천히|편안|포근|따뜻|따듯|위로|명상|은은|부드러|자기 전|고요',
  lonely: '쓸쓸|슬프|슬픈|슬픔|이별|그리운|그리움|외로|외롭|눈물|우는|울고|애절|애틋|허전|헤어|서글|서러',
  dreamy: '몽환|꿈|떠다니|떠도|떠오르|부유|신비|아련|물속|바닷속|우주|구름|안개|나른|흐릿|환상|아득',
  groove: '그루브|그루비|펑크|펑키|힙합|알앤비|R&B|재즈|보사노바|들썩|리듬감|리듬 타|어깨춤|소울|둠칫|흐느적|춤추',
  bright: '신나|신난|밝|경쾌|상쾌|청량|통통|즐거|행복|설레|소풍|시원|맑은|발랄|씩씩',
  fierce: '몰아|강렬|강하|강한|격렬|보스|전투|싸우|싸움|긴장|쫓|폭풍|비장|웅장|분노|화난|메탈|하드|동방|질주|천둥|번개|긴박|압도|마지막 판|결전|거친|거칠|휘몰',
  piano: '피아노|건반', violin: '바이올린|현악|스트링|해금', guitar: '기타|밴드|록 ?음악|록밴드|하드록|리프|어쿠스틱', flute: '플루트|플룻|피리|대금|관악|휘파람', cello: '첼로|낮은 현', harp: '하프|가야금|거문고',
};
/* Scenes that lean one way */
const SCENE = {
  calm: '밤|새벽|잠들|잠이|눈 오|눈이|겨울|왈츠|발라드|공부|카페|호수|벽난로', lonely: '혼자|텅 빈|빈 |떠난|막차|첫차|항구|편지|발라드', dreamy: '별빛|달빛|낮잠|졸린|오로라|멍하|창에 기대',
  groove: '비트|드라이브|농구|장터|부엌|야시장', bright: '여름|봄|아침|자전거|여행|산책|달리|시장|바다|바닷|주말|팝|축제|운동장', fierce: '빠르|빠른|경주|탈출|성문',
};
/* What the AIs said about the artist */
const SAID = {
  calm: ['따뜻함', '미니멀', '미성'], lonely: ['서정', '허스키'], dreamy: ['몽환', '사이키델릭'], groove: ['그루브', '랩'], bright: ['청량', '경쾌함'], fierce: ['강렬함', '웅장함', '거친 소리', '리프'],
  piano: ['피아노', '건반'], violin: ['바이올린', '현악'], guitar: ['기타', '리프', '어쿠스틱'], flute: [], cello: [], harp: ['국악기'],
};
/* The kind of music whose questions the AIs named the artist in (GenRank's categories): a weak sign, for when the words leave it open */
const GENRE = {
  kpop: ['K팝', 'bright'], pop: ['팝', 'bright', 'piano'], ballad: ['발라드', 'lonely', 'piano'], trot: ['트로트', 'lonely', 'violin'], rock: ['록', 'fierce', 'guitar'], hiphop: ['힙합', 'groove', 'guitar'], jazz: ['재즈', 'groove', 'piano'],
  classical: ['클래식', 'calm', 'piano'], electronic: ['전자 음악', 'dreamy', 'flute'], country: ['컨트리', 'bright', 'guitar'], latin: ['라틴 음악', 'groove', 'flute'], african: ['아프리카 음악', 'groove', 'flute'], indian: ['인도 음악', 'dreamy', 'flute'], world: ['국악과 월드 뮤직', 'dreamy', 'harp'],
  indie: ['인디', 'dreamy', 'guitar'], rnb: ['알앤비', 'groove', 'piano'], ost: ['OST', 'lonely', 'piano'], jpop: ['J팝', 'bright', 'guitar'], ccm: ['CCM', 'calm', 'piano'],
};
const NOT = /^[가-힣]{0,3}\s*(?:거|것|건)?\s*(?:소리)?\s*(?:말고|빼|없이|없는|없게|싫|줄여|줄이|않|아닌|아니|지 말|덜)/;

export const ORDERED = '이 가수를 참고해 쓴 노래', GENRED = 'AI들이 추천한 장르';
/** Every sign for one side of the choice: [weight, where it was found, the word]. A word that is turned down counts against it. */
function signs(kind, { wish = '', words = [], genres = [], genre = '', heard = null, made = null }) {
  const out = [];
  for (const [list, weight] of [[WISH, 3], [SCENE, 2]]) if (list[kind]) for (const m of wish.matchAll(new RegExp(list[kind], 'gi'))) out.push([NOT.test(wish.slice(m.index + m[0].length)) ? -weight : weight, '적은 말', (list === WISH && MOODS[kind] ? wish.slice(m.index).match(new RegExp(`^${m[0].replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}[가-힣]{0,3}(?![가-힣])`))?.[0] || m[0] : m[0]).trim()]);
  for (const w of words) if (SAID[kind].includes(w)) out.push([1, 'AI들이 쓴 말', w]);
  const near = genres.find(g => GENRE[g]?.indexOf(kind, 1) > 0);      // once, however many of the kinds agree: what was said about the sound weighs more
  if (near) out.push([.5, GENRED, GENRE[near][0]]);
  if (GENRE[genre]?.indexOf(kind, 1) > 0) out.push([2, '고른 장르', GENRE[genre][0]]);
  if (made && (made.mood === kind || made.star === kind)) out.push([2, ORDERED, made.title]);
  if (heard?.ok) {
    const sure = heard.bpmSure >= .2, bpm = Math.round(heard.bpm), dense = heard.onsetsPerSecond, slow = sure ? bpm < 100 : dense < 3, minor = /min/i.test(heard.key || '') && !(heard.keySure < .1);
    const fits = { calm: slow && !minor, lonely: slow && minor, bright: sure ? bpm >= 100 && bpm < 155 : dense >= 3 && dense <= 6, fierce: sure ? bpm >= 155 : dense > 6 }[kind];
    if (fits) out.push([2, '소리에서 잰 값', (sure ? `${bpm} BPM` : `1초에 소리 ${dense}번`) + (slow && minor ? ', 단조' : '')]);
  }
  return out;
}
function pick(kinds, order, spare) {
  const all = kinds.map(k => { const s = signs(k, order); return { k, s, sum: s.reduce((a, b) => a + b[0], 0) }; });
  const best = Math.max(...all.map(a => a.sum)), top = all.filter(a => a.sum === best);
  const won = top.find(a => a.k === spare) || top[0];
  return { key: won.k, why: won.sum > 0 ? won.s.filter(s => s[0] > 0) : [] };
}
/** {wish, words, genres, genre, heard, made} → which mood, which leading instrument, and the signs that led there. made: a finished song ordered with this artist as its reference. */
export function choose(order) {
  const mood = pick(Object.keys(MOODS), order, 'bright');
  const star = pick(Object.keys(STARS), order, order.made?.mood === mood.key ? order.made.star : { calm: 'piano', lonely: 'cello', dreamy: 'harp', groove: 'guitar', bright: 'violin', fierce: 'guitar' }[mood.key]);
  // The ordered song is named only when it is the one that plays. Otherwise only its mood or its instrument led here, and that is what the visitor reads.
  if (order.made && !(order.made.mood === mood.key && order.made.star === star.key)) for (const [side, names, what] of [[mood, MOODS, '분위기'], [star, STARS, '악기']]) side.why = side.why.map(w => w[1] === ORDERED ? [w[0], `${ORDERED}의 ${what}`, names[side.key]] : w);
  return { mood, star };
}
/** The first order names a mood but no instrument, and the best match is the song already on the record: the next instrument in the same mood, so that asking changes what plays. */
export function another(choice, order, ready, now) {
  if (choice.star.why.some(w => w[1] === '적은 말') || !choice.mood.why.some(w => w[1] === '적은 말')) return choice;
  const next = Object.keys(STARS).filter(k => k !== choice.star.key && ready.some(s => s.mood === choice.mood.key && s.star === k && s !== now)).map(k => ({ k, s: signs(k, { ...order, made: null }).filter(s => s[0] > 0) })).sort((a, b) => b.s.reduce((x, y) => x + y[0], 0) - a.s.reduce((x, y) => x + y[0], 0))[0];
  const mood = { ...choice.mood, why: choice.mood.why.map(w => w[1] === ORDERED ? [w[0], `${ORDERED}의 분위기`, MOODS[choice.mood.key]] : w) };      // another song plays now
  return next ? { mood, star: { key: next.k, why: [...next.s, [1, '처음 놓인 노래와 다르게 고른 악기', STARS[next.k]]] } } : choice;
}
/** The finished song that was ordered with this artist, or none. Whom the AIs name changes every week, so without an artist the sentence is read for the names the songs were ordered with. */
export const madeFor = (artist, ready, wish = '') => { const name = (artist || wish && asked(wish, ready.filter(s => s.reference).map(s => ({ name: s.reference }))))?.name; return name && ready.find(s => s.reference === name) || null; };
/** The finished song for a choice: that very pair, or the same mood when the pair is not there. */
export const songFor = (mood, star, ready) => ready.find(s => s.mood === mood && s.star === star) || ready.find(s => s.mood === mood) || ready[0];
/** Every way to write the name: as GenRank lists it and in the other script, as the answers write it ("아이유", "IU"). */
export const spellings = a => [a.name.replace(/\s*\([^)]*\)/g, '').trim(), ...(a.aka ? [a.aka] : [])];
/** The artist named inside a sentence ("루시 노래 참고해서 …"), or none. Two-letter names are also everyday words, so those need a clearer sign after them. */
export function named(text, artists) {
  const sign = '처럼|노래|음악|발라드|연주|스타일|풍|레퍼런스|참고|곡', best = { at: null, long: 0, same: false };
  for (const a of artists) for (const name of spellings(a)) {
    const same = text.includes(name);      // Lisa and LiSA are two people: letter for letter goes first
    if (name.length < 2 || name.length < best.long || name.length === best.long && !(same && !best.same) || !text.toLowerCase().includes(name.toLowerCase())) continue;
    const safe = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    if (new RegExp(`(?:^|[\\s"“'‘(,.])${safe}(?:의|이|가)?\\s*(?:${name.length > 2 ? sign + '|같|느낌|분위기|결' : sign})`, 'i').test(text)) Object.assign(best, { at: a, long: name.length, same });
  }
  return best.at || single(text, artists) || family(text, artists);
}
/** The artist an order names, with "처럼" or without it: "아이유", "아이유 신나는 거", "신나는 태연". */
export const asked = (text, artists) => named(text, artists) || plainly(text, artists);
/** Names that are also everyday words stand for someone only when nothing but a mood or an instrument is said with them ("거미 쓸쓸하게", not "거미 기어가는 밤"). */
const EVERYDAY = new Set('거미 하루 신화 도시 토이 패션 프린스 하니 넥스트 양파 벅스 램프 레이 리스트 아이들 오션 오로라 오존 윈터 제로 쿨 해파 쓰다 소금 소유 수란 유라 공원 버즈 야다 업타운 와이드 워킹 이브 화사 펀치 카라 이다 진성 현인 성리 콜드 레마 연정 지수 종호 짙은 정우 정한 선미 민수 수호 산보 샛별 상자루 잔물결 창문 토지 디비전 머스크 메이 마리아 베를린 비스트 슈가 스윙스 썸데이 에피 시저 바이브 닷 전람회 적재 들국화 이랑 가을방학 빛과소금 유리상자 여행스케치 사랑이야기 옹기장이 파란노을 야광토끼 좋은이웃 문없는집 놀이도감 롤러코스터 어떤날 고래야 오름새 카이 타이코 봄여름가을겨울 car god face golden sole common rain friends say zero passion lamp crush punch prince justice buzz ben eve ida hana vibe lana queen'.split(' '));
const NOBODY = new Set(['youtube', 'spotify', 'melon', '지니뮤직', '애플뮤직']);
/** A name as a pattern: written with or without its spaces when it is long enough ("볼빨간 사춘기"). */
const loose = name => { const bare = name.replace(/\s+/g, ''), one = c => c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); return bare.length < 4 ? [...name].map(one).join('') : [...bare].map(one).join('\\s?'); };
const FRONT = '(^|[\\s"“\'‘(,.])', BACK = '(?=$|[\\s"”\'’),.!?~]|이?랑(?:\\s|$)|처럼|하고\\s|[와과의은는이가]\\s|풍|느낌|스타일|분위기|같은)';
const spare = text => Object.values(WISH).reduce((t, list) => t.replace(new RegExp(`(?:${list})[가-힣]*`, 'gi'), ' '), text).replace(/(?:비슷한|같은|처럼|이?랑|노래|음악|느낌|분위기|스타일|곡|거|것|걸로|좀|더|아주|풍|틀어|들려|만들어|추천|해|줘|주세요|요|으로|로|하게|한|의)/g, ' ').replace(/[\s"“”'‘’(),.!?~]/g, '') === '';
function plainly(text, artists) {
  let best = null, long = 0, same = false;
  for (const a of artists) for (const name of spellings(a)) {
    const key = name.replace(/\s+/g, ''), low = key.toLowerCase();
    if (key.length < long || key.length === long && !(text.includes(name) - same > 0 || (a.n || 0) - (best?.n || 0) > 0 && text.includes(name) === same) || NOBODY.has(low) || LIKE.test(key) || key.length < 2 && !a.n) continue;
    const m = text.match(new RegExp(FRONT + loose(name) + BACK, 'i')); if (!m) continue;
    const from = m.index + m[1].length, rest = text.slice(m.index + m[0].length), left = text.slice(0, from) + ' ' + rest;
    if (/^\s*(?:은|는|이|가)?\s*(?:말고|빼|싫|아닌|아니|없|안 )/.test(rest)) continue;
    if ((key.length < 2 || EVERYDAY.has(low)) && !spare(left)) continue;
    best = a; long = key.length; same = text.includes(name);
  }
  return best;
}
/** The order without the name in it: the "조용" of 조용필 is not a mood. */
export const wishOnly = (text, artist) => { if (!artist) return text; for (const name of spellings(artist)) { const cut = text.replace(new RegExp(FRONT + loose(name), 'i'), '$1 '); if (cut !== text) return cut; } return text; };
/** One-letter names ("퀸처럼", "린 노래처럼") are read only at the start of the line, and only when three AIs or more named them. */
function single(text, artists) {
  const one = text.match(/^\s*["“]?([가-힣])["”]?\s*(?:노래|음악)?\s*처럼/)?.[1];
  return one && !LIKE.test(one) && artists.find(a => a.n && spellings(a)[0] === one) || null;
}
/** People write "비발디처럼" for 안토니오 비발디. Last parts that are everyday words do not stand for anyone. The one named most answers when several share it. */
const NOT_FAMILY = /^(?:구미|그레이스|나나|디스코|듀오|라인|레이크|마이|밴드|샤니|소울|스트레이트|에그|위브|위시|이기|이어|케이씨|클럽|펑크|폴스|헤즈|화이트|힐링보이스|걸스|게이|데이|레전드|레코드|라이트|리라|마스|몽키|뮤직|밸리|버니|베이브|보이|북스토어|브라더스|비버|선교단|소닉|스카이|스타|스톤스|스테레오|스파이스|시가렛츠|아이들|앙상블|애플|양키|어반|어스|어게인|언더그라운드|엽전들|오렌지스|오션|울프|워십|원더|유나이티드|유스|자유|주니어|찬양|찬양팀|캐슬|컬처|클랜|키스|키즈|타이거|테이블|트윈|트윈즈|파이브|파이터스|파크|페퍼스|풍류|프로젝트|피스|하우스|힐스)$/;
function family(text, artists) {
  const name = stranger(text).toLowerCase();
  if (name.length < 2 || NOT_FAMILY.test(name)) return null;
  return artists.filter(a => spellings(a).some(s => s.includes(' ') && s.split(' ').at(-1).toLowerCase() === name)).sort((a, b) => (b.n || 0) - (a.n || 0))[0] || null;
}
/** Whom "…처럼" asks for when no such musician is in the answers: the word in front of it, unless it is a scene ("비처럼", "꿈처럼"). */
const LIKE = /^(?:이|그|저|것|이것|그것|저것|전|위|예전|평소|처음|언제나|마치|비|눈|별|달|해|불|물|바람|파도|하늘|햇살|노을|안개|새|나비|꽃|나무|숲|강|산|영화|드라마|동화|만화|게임|광고|축제|파티|클럽|콘서트|라디오|천사|악마|아이|어른|사람|친구|연인|엄마|아빠|자장가|행진곡|왈츠|재즈|발라드|트로트|클래식|힙합|댄스|락|록|디스코|펑크|펑키|소울|하우스|테크노|밴드|듀오|솔로|오케스트라|합창|라인|화이트|블랙)$/;
export function stranger(text) {
  const m = text.match(/(?:^|[\s"“'‘(,.])([가-힣A-Za-zÀ-ÿ0-9.&'’-]{2,20})["”'’]?\s*처럼/), name = m?.[1];
  return !name || LIKE.test(name) || /(?:[은는한던을를의에서]|것|때|날|밤|시절)$/.test(name) || [WISH, SCENE].some(list => Object.values(list).some(rx => new RegExp(rx, 'i').test(name))) ? '' : name;
}
/** Words that name a part of the sound without saying what it is like. */
export const VAGUE = new Set(['음색', '멜로디', '리듬', '빠르기', '가창력']);
/** Every musician whose sound the AIs described with exactly these words, two words or more. Read side by side, "like this singer" says the same thing for all of them. */
const wordsOf = a => (a?.words || []).map(w => w[0]).sort().join();
export const twins = (artist, artists) => (artist?.words?.length || 0) < 2 ? [] : artists.filter(a => a.slug !== artist.slug && a.words.length === artist.words.length && wordsOf(a) === wordsOf(artist));
export function twinGroups(artists) {
  const by = new Map();
  for (const a of artists) if (a.words.length >= 2) by.set(wordsOf(a), [...(by.get(wordsOf(a)) || []), a]);
  return [...by.values()].filter(g => g.length > 1);
}
/** Musicians only one of the six AIs named this week, who came up in the same genre and were described with the same words as this artist: ask any other AI and they do not come up.
 *  Needs GenRank's answers side by side; no single AI can tell which names the others leave out. */
/** Everybody knows these, or nobody can hear them: not names to discover. */
const NOT_NEW = /라흐마니노프|모차르트|베토벤|쇼팽|비발디|드뷔시|차이콥스키|요한 제바스티안 바흐|왕산악|우륵|박연/;
export function rare(artist, artists) {
  const mine = new Set((artist?.words || []).map(w => w[0]).filter(w => !VAGUE.has(w)));
  return artists.filter(a => a.only !== undefined && !NOT_NEW.test(a.name) && a.slug !== artist?.slug && a.in?.some(c => artist?.in?.includes(c))).map(a => ({ ...a, shared: a.words.map(w => w[0]).filter(w => mine.has(w)) })).filter(a => a.shared.length)
    .sort((a, b) => b.shared.length - a.shared.length || !!b.quotes.length - !!a.quotes.length || /^[가-힣]/.test(b.name) - /^[가-힣]/.test(a.name) || (a.name < b.name ? -1 : 1));
}
/* Kinds of music whose listeners overlap: tried first when nobody in the artist's own kind shares a word */
const KIN = { rock: ['indie', 'jpop'], indie: ['rock', 'rnb'], jpop: ['rock', 'indie'], ballad: ['ost', 'rnb'], ost: ['ballad', 'kpop'], kpop: ['pop', 'rnb'], pop: ['kpop', 'rnb'], rnb: ['hiphop', 'pop'], hiphop: ['rnb'], trot: ['ballad', 'world'], jazz: ['rnb', 'classical'], classical: ['jazz'], electronic: ['pop', 'jpop'], country: ['indie', 'pop'], latin: ['pop', 'jazz'], african: ['pop', 'jazz'], indian: ['world', 'classical'], world: ['classical', 'trot'], ccm: ['ballad', 'ost'] };
/** Names to try next: from the same kind of question if there are any, or else from another kind but described with the same word (apart: true, and the page says so). */
export function nextUp(artist, artists) {
  const near = rare(artist, artists); if (near.length || !artist) return near;
  const mine = new Set((artist.words || []).map(w => w[0]).filter(w => !VAGUE.has(w))), kin = new Set((artist.in || []).flatMap(c => KIN[c] || []));
  const far = artists.filter(a => a.only !== undefined && !NOT_NEW.test(a.name) && a.slug !== artist.slug && a.quotes?.length).map(a => ({ ...a, apart: true, shared: a.words.map(w => w[0]).filter(w => mine.has(w)) })).filter(a => a.shared.length);
  const close = a => !!a.in?.some(c => kin.has(c));
  return far.sort((a, b) => close(b) - close(a) || /^[가-힣]/.test(b.name) - /^[가-힣]/.test(a.name) || b.shared.length - a.shared.length || (a.name < b.name ? -1 : 1));
}
export const tryNext = (artist, artists) => nextUp(artist, artists)[0] || null;
/** The signs worth reading. A genre counts for so little that it is named only when nothing else led there. */
export const main = why => why.some(w => w[1] !== GENRED) ? why.filter(w => w[1] !== GENRED) : why;
export function reason({ key, why }, names) {
  if (!why.length) return `단서가 없어 ${names[key]}${/[가-힣]$/.test(names[key]) && (names[key].charCodeAt(names[key].length - 1) - 0xac00) % 28 ? '으로' : '로'} 골랐습니다`;
  const by = new Map();
  for (const [, from, word] of main(why)) by.set(from, [...new Set([...(by.get(from) || []), word])]);
  return [...by].map(([from, words]) => from.startsWith(ORDERED) ? from : `${from} ${words.slice(0, 3).map(w => `“${w}”`).join(' ')}`).join(', ');
}
