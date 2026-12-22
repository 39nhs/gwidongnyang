// Which finished song answers an order when no studio is open. Three moods by three leading instruments; every choice can say why.
export const MOODS = { calm: '잔잔한 곡', bright: '신나는 곡', fierce: '몰아치는 곡' };
export const STARS = { piano: '피아노', violin: '바이올린', guitar: '기타' };
const WISH = {
  calm: '잔잔|조용|차분|느린|느리|천천히|편안|포근|따뜻|따듯|자기 전|잠들|잠이|밤|새벽|쓸쓸|슬프|슬픈|슬픔|이별|눈 오|눈이|겨울|위로|왈츠|발라드|명상|공부|카페|그리운|그리움|외로|서정|몽환|부드러|은은',
  bright: '신나|신난|밝|경쾌|상쾌|청량|여름|봄|아침|자전거|여행|산책|통통|즐거|행복|설레|춤|소풍|달리|시원|시장|바다|바닷|주말|맑은|팝',
  fierce: '몰아|빠르|빠른|강렬|강하|강한|격렬|보스|전투|싸우|싸움|긴장|쫓|폭풍|비장|웅장|분노|화난|메탈|하드|동방|질주|천둥|번개|긴박|압도|마지막 판|결전|거친|거칠',
  piano: '피아노|건반', violin: '바이올린|현악|스트링|첼로', guitar: '기타|밴드|록 ?음악|록밴드|하드록|리프|어쿠스틱',
};
const SAID = { calm: ['서정', '몽환', '따뜻함', '미니멀', '미성'], bright: ['청량', '경쾌함', '그루브'], fierce: ['강렬함', '웅장함', '거친 소리', '리프'], piano: ['피아노', '건반'], violin: ['바이올린', '현악'], guitar: ['기타', '리프', '어쿠스틱'] };
const NOT = /^[가-힣]{0,3}\s*(?:소리)?\s*(?:말고|빼|없이|없는|없게|싫|줄여|줄이|않|아닌|아니|지 말|덜)/;

/** Every sign for one side of the choice: [weight, where it was found, the word]. A word that is turned down counts against it. */
function signs(kind, { wish = '', words = [], heard = null }) {
  const out = [];
  for (const m of wish.matchAll(new RegExp(WISH[kind], 'g'))) out.push([NOT.test(wish.slice(m.index + m[0].length)) ? -3 : 3, '적은 말', m[0]]);
  for (const w of words) if (SAID[kind].includes(w)) out.push([1, 'AI들이 쓴 말', w]);
  if (heard?.ok) {
    const sure = heard.bpmSure >= .2, bpm = Math.round(heard.bpm), dense = heard.onsetsPerSecond;
    const fits = { calm: sure ? bpm < 100 : dense < 3, bright: sure ? bpm >= 100 && bpm < 155 : dense >= 3 && dense <= 6, fierce: sure ? bpm >= 155 : dense > 6 }[kind];
    if (fits) out.push([2, '소리에서 잰 값', sure ? `${bpm} BPM` : `1초에 소리 ${dense}번`]);
  }
  return out;
}
function pick(kinds, order, spare) {
  const all = kinds.map(k => { const s = signs(k, order); return { k, s, sum: s.reduce((a, b) => a + b[0], 0) }; });
  const best = Math.max(...all.map(a => a.sum)), top = all.filter(a => a.sum === best);
  const won = top.find(a => a.k === spare) || top[0];
  return { key: won.k, why: won.sum > 0 ? won.s.filter(s => s[0] > 0) : [] };
}
/** {wish, words, heard} → which mood, which leading instrument, and the signs that led there. */
export function choose(order) {
  const mood = pick(['calm', 'bright', 'fierce'], order, 'bright');
  const star = pick(['piano', 'violin', 'guitar'], order, { calm: 'piano', bright: 'violin', fierce: 'guitar' }[mood.key]);
  return { mood, star };
}
/** The artist named inside a sentence ("루시 노래 참고해서 …"), or none. Two-letter names are also everyday words, so those need a clearer sign after them. */
export function named(text, artists) {
  const sign = '처럼|노래|음악|발라드|연주|스타일|풍|레퍼런스|참고|곡', best = { at: null, long: 0 };
  for (const a of artists) {
    const name = a.name.replace(/\s*\([^)]*\)/g, '').trim();
    if (name.length < 2 || name.length <= best.long || !text.toLowerCase().includes(name.toLowerCase())) continue;
    const safe = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    if (new RegExp(`(?:^|[\\s"“'‘(,.])${safe}(?:의|이|가)?\\s*(?:${name.length > 2 ? sign + '|같|느낌|분위기|결' : sign})`, 'i').test(text)) Object.assign(best, { at: a, long: name.length });
  }
  return best.at;
}
export function reason({ key, why }, names) {
  if (!why.length) return `단서가 없어 ${names[key]}${/[가-힣]$/.test(names[key]) && (names[key].charCodeAt(names[key].length - 1) - 0xac00) % 28 ? '으로' : '로'} 골랐습니다`;
  const by = new Map();
  for (const [, from, word] of why) by.set(from, [...new Set([...(by.get(from) || []), word])]);
  return `${[...by].map(([from, words]) => `${from} ${words.slice(0, 3).map(w => `“${w}”`).join(' ')}`).join(', ')}`;
}
