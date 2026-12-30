// "어떻게 바꿔 볼까요?": one line in the visitor's words becomes changes to this song's tempo, key, instruments and effect.
// Rules read the line, no LLM is asked. A singer's name is answered from GenRank's data: the words the six AIs used for them this week.
import { named, spellings, choose, WISH } from './match.js';
import { NAMES, keyKo, josa, esc, said, entity, day } from './view.js';
import { HIT } from './disc.js';
import { moved, paced } from './tune.js';
import { FX } from './sound.js';

/* What a visitor calls an instrument → the tracks it means. Longer names first. */
const PARTS = [
  ['현악기|현악|스트링|현(?= ?(?:을|은|소리)? ?(?:빼|없))', ['violin', 'violins', 'violins-short', 'violins-pizz', 'cellos', 'cellos-short', 'cellos-pizz']], ['바이올린 ?합주', ['violins', 'violins-short', 'violins-pizz']], ['첼로 ?합주', ['cellos', 'cellos-short', 'cellos-pizz']],
  ['통기타|어쿠스틱 ?기타', ['guitar-steel']], ['손 ?타악기|퍼커션|탬버린|쉐이커|셰이커', ['perc']], ['타악기|타악', ['drums', 'perc']], ['드럼|북소리|심벌|하이햇|스네어|북(?= ?(?:을|은)? ?(?:빼|없))', ['drums']], ['베이스 ?기타|베이스', ['bass-finger']], ['피아노|건반', ['piano']],
  ['일렉 ?기타|전기 ?기타', ['guitar-clean']], ['기타', ['guitar-clean', 'guitar-steel']], ['바이올린', ['violin', 'violins', 'violins-short', 'violins-pizz']], ['첼로', ['cellos', 'cellos-short', 'cellos-pizz']], ['플루트|플룻', ['flute']], ['하프', ['harp']],
];
const PART = new RegExp(PARTS.map(([w]) => `(${w})`).join('|'), 'g');
/** The verb itself is refused: "없애지 마", "빼면 안 돼", "빼기 싫어". "빼면 안 돼?" is a request. */
const REFUSED = /^[가-힣]{0,3}?(?:지(?:는|도)?|진|기(?:는|도)?|면|고 싶지) ?(?:마|말|않|싫|안 ?(?:돼|되|됩)(?![가-힣]{0,3} ?\?))/;
const VERBS = { keep: /빼지|남기|남겨|두고|놔두|살리|살려 ?두|그대로|좋/, off: /빼(?!지)|대신|별로|커(?!졌|지)|크(?!게)|많아|뺀|뺐|없이|없애|없는|없게|없으면|말고|꺼|끄고|끄면|지우|지워|제거|싫|줄여|줄이|시끄|거슬/, on: /없으니|없어서|넣|추가|다시|원래대로|켜|있으면|있었으면|나오게/, loud: /크게|키워|키우|커졌|커지|작게|잘 들리|살려(?! ?두)|강조|부각|돋보|안 ?들/ };
const LINK = new RegExp(`${PART.source}|이랑|랑|하고|그리고|및|소리|모두|전부|많이|좀|잘|조금|은|는|을|를|이|가|도|과|와|다|더|너무|[\\s,·+/&]`, 'g');      // what may stand between an instrument and its verb

const PACE = { up: '빠르(?!기)|빠른|빨리|빨라|빨랐|급하|업템포|fast|(?:템포|빠르기|속도|bpm|비피엠)(?:를|을|만|는|도)? ?(?:좀 |더 |조금 |살짝 )*(?:올|높|업)', down: '느리|느린|느릿|느려|느렸|늦춰|늦추|늦게|천천|slow|여유|(?:템포|빠르기|속도|bpm|비피엠)(?:를|을|만|는|도)? ?(?:좀 |더 |조금 |살짝 )*(?:내|낮|줄|다운)' };
const TONE = { up: '높게|높여|높이|높은|(?:키|조|음)(?:를|을|는|도|만)? ?(?:좀 |더 |조금 |살짝 )*(?:올|높)|올려', down: '낮게|낮춰|낮추|낮은|저음|(?:키|조|음)(?:를|을|는|도|만)? ?(?:좀 |더 |조금 |살짝 )*(?:내|낮)|내려' };
const EFFECT = { hall: '웅장|장엄|(?<!어)울리|울림|잔향|리버브|공간감|넓게|넓은 곳|홀에서|성당|콘서트', echo: '메아리|에코', radio: '라디오|낡은|낡게|오래된|옛날|레트로|빈티지|로파이|복고', amp: '거칠|거친|앰프|찌그러|디스토션|[록락] ?(?:느낌|처럼|스타일|풍)|메탈' };
const plain = k => WISH[k].split('|').filter(w => !/느린|느리|천천|빠르|메탈|거친|거칠|하드|록|시원|웅장/.test(w)).join('|');
const MOOD = { calm: plain('calm') + '|비 ?오는|비 ?내리|재울|자장가|잘 때', lonely: plain('lonely') + '|슬퍼|어둡|어두|우울', dreamy: plain('dreamy'), groove: plain('groove'), bright: plain('bright') + '|활기|힘차|에너지|운동할|헬스|러닝|달리기', fierce: plain('fierce') };
/* How each mood is reached with what can be changed in a finished score */
const REACH = { calm: { pace: -1, off: ['drums', 'perc'] }, lonely: { pace: -1, shift: -2 }, dreamy: { pace: -.7, fx: 'hall' }, groove: { pace: .5, on: ['drums', 'perc'] }, bright: { pace: 1, shift: 2 }, fierce: { pace: 1, fx: 'amp' } };
/* What each word the AIs use for a singer's sound does to this song. Words that only name a part (음색, 멜로디, 가창력) do nothing. */
const WORD = {
  강렬함: { pace: 1 }, 청량: { pace: .8, shift: 2 }, 경쾌함: { pace: 1 }, 그루브: { pace: .4, on: ['drums', 'perc'] }, 랩: { on: ['drums', 'perc'] }, 드럼: { on: ['drums', 'perc'] }, 베이스: { on: ['bass-finger'] },
  서정: { pace: -.8 }, 따뜻함: { pace: -.6 }, 몽환: { pace: -.5, fx: 'hall' }, 사이키델릭: { fx: 'echo' }, 웅장함: { fx: 'hall' }, '거친 소리': { fx: 'amp' }, 리프: { fx: 'amp' }, 빈티지: { fx: 'radio' },
  어쿠스틱: { off: ['drums', 'perc'] }, 미니멀: { off: ['drums', 'perc'] }, 미성: { shift: 2 }, 고음: { shift: 2 }, 가성: { shift: 2 }, 저음: { shift: -2 }, 허스키: { shift: -2 }, 피아노: { on: ['piano'] }, 현악: { on: ['violin', 'violins', 'cellos'] }, 바이올린: { on: ['violin', 'violins'] }, 기타: { on: ['guitar-clean', 'guitar-steel'] },
};
/* A kind of music, by what can be taken away and what can be put on the leading instrument */
const STYLE = [[/(?:오케스트라|클래식|관현악) ?(?:처럼|느낌|풍|스타일|으로|로)/, { fx: 'hall', off: ['drums', 'perc', 'bass-finger', 'guitar-clean', 'guitar-steel'] }]];
const AWAY = { calm: 'bright', lonely: 'bright', dreamy: 'bright', groove: 'calm', bright: 'calm', fierce: 'calm' };
const DULL = /심심|지루|밋밋|처지|축 ?처|졸려|힘이? ?없/, LOUD = /시끄|정신없|산만|복잡/, BACK = /^(?:다시 ?|전부 ?|모두 ?|다 ?|그냥 ?)*(?:원래대로|원래처럼|처음대로|처음으로|처음처럼|원상 ?복구|원래 ?(?:노래|곡|연주)(?:로|대로)?|되돌려|되돌리기|취소)(?: |해|돌려|돌아|되돌려|가|줘|주세요|요|놓|놔|들려|틀어)*[.!~]*$/, HUM = /선율|멜로디|흥얼|콧노래/;
const CANNOT = [[/가사|보컬|노래 ?불러|목소리로|목소리(?:를|도)? ?(?:넣|추가)/, '가사와 보컬은 넣지 못합니다. 내 목소리는 아래 “내 소리로 만든 악기”에서 악기로 넣을 수 있습니다.'], [/단조|마이너|장조로|메이저/, '장조와 단조는 서로 바꾸지 못합니다. 조의 높낮이는 바꿀 수 있습니다.'], [/짧게|길게|늘려|줄여서? ?\d|[0-9]분(?!의)/, '길이는 따로 바꾸지 못합니다. 빠르기를 바꾸면 그만큼 길어지거나 짧아집니다.'],
  [/\d ?분의 ?\d|\d ?박자|왈츠/, '박자는 바꾸지 못합니다. 빠르기와 악기는 바꿀 수 있습니다.'],
  [/(?:빗|파도|바람|새|물|천둥|박수) ?소리|효과음/, '빗소리 같은 배경 소리는 넣지 못합니다. 노래의 악기와 울림은 바꿀 수 있습니다.'], [/볼륨|음량|^(?:전체 ?)?소리(?:를|가|좀|만| )*(?:크게|작게|키워|키우|줄여|커|작)/, '전체 소리 크기는 재생 막대나 기기의 음량으로 바꿔 주세요.'], [/후렴|도입부|전주|간주/, '듣고 싶은 대목은 음반의 그 자리를 누르면 바로 들립니다.'], [/\d+ ?비트|칩튠|전자음|신스|신시사이저|edm|일렉트로닉/, '녹음한 악기로만 연주해서 전자음 소리는 내지 못합니다.']];
const COUNT = { 한: 1, 하나: 1, 두: 2, 둘: 2, 세: 3, 셋: 3, 네: 4, 넷: 4, 다섯: 5 }, YES = /^(?:네|넵|넹|예|응|어|웅|ㅇㅇ|ㅇㅋ|오케이|ok|okay|yes|좋아요?|좋습니다|그래요?|맞아요?|해 ?줘요?|해 ?주세요|바꿔 ?줘요?|바꿔 ?주세요|그렇게 ?(?:해 ?줘요?|해 ?주세요|바꿔 ?줘요?)|(?:네|응|예),? ?(?:좋아요?|다시 ?연주|바꿔 ?줘요?|해 ?줘요?))[.!~ ]*$/i, NO = /^(?:아니요?|아뇨|아니오|ㄴㄴ|싫어요?|no|다르게|말고|다른 ?거)[.!~ ]*$/i;

/** Does this word mean the opposite here? "너무 빨라", "안 빠르게", "빠르지 않게", "신나는 거 말고". */
const flipped = (text, at, end) => /(?:너무|지나치게|왜 ?이렇게|왜 ?이리|안|덜) ?$/.test(text.slice(Math.max(0, at - 8), at)) || /^[가-힣]{0,2} ?(?:거|것|건)? ?(?:말고|(?:지(?:는|도)?|진) ?않|싫)/.test(text.slice(end)) || /^[가-힣]{0,2} ?하(?:지(?:는)?|진) ?않/.test(text.slice(end)) || /^[가-힣]?(?: ?음| ?소리)(?:은|는|을|를|이|가)? ?(?:빼|줄|없|싫)/.test(text.slice(end));
/** "빠르게 하지 마": not the opposite, just leave it. */
const barred = (text, end) => /^[가-힣]{0,2} ?(?:하|되|넣|걸)?(?:지(?:는|도)?|진) ?(?:마|말)/.test(text.slice(end));
function find(text, words) {
  for (const m of text.matchAll(new RegExp(words, 'g'))) if (!barred(text, m.index + m[0].length)) return flipped(text, m.index, m.index + m[0].length) ? -1 : 1;
  return 0;
}
const leftOut = (text, words) => [...text.matchAll(new RegExp(words, 'g'))].some(m => barred(text, m.index + m[0].length));
/** What is said about the song as it is ("좀 빠르네요", "키가 높은 것 같아요") asks for the opposite. */
const wished = text => text
  .replace(/안 ?(신나|경쾌해|밝아)(?:요|네요?|는데|서)?[.!~ ]*$/, '$1게')
  .replace(/(^|[^더] )(빨라|느려)요?[.!~ ]*$/, '$1너무 $2')
  .replace(/(안 ?)?(빠르|느리)(?:(?:네요?|다|군요?)(?=[.!~, ]|$)|니까?(?! ?좋))/g, (m, not, w) => `${not ? '' : '너무 '}${w}게 `)
  .replace(/(안 ?)?(빠|느)(?:른|린)(?: ?(?:것|거|게) ?같[가-힣]*| ?듯(?!이)[가-힣]*| ?편(?!으로)[가-힣]*| ?감[이도]? ?있[가-힣]*|데(?! ?좋))/g, (m, not, w) => `${not ? '' : '너무 '}${w === '빠' ? '빠르' : '느리'}게 `)
  .replace(/급(?:해(?=[요.!~, ]|$)|하(?:네|다|군|니)[가-힣]*|한 ?(?:것|거|감|듯|편)[가-힣]*(?: ?[같있][가-힣]*)?)/g, '너무 빠르게 ')
  .replace(/(?:키|조|음)(?:이|가)? ?(?:너무 |좀 |조금 |살짝 |약간 )*(높|낮)(?:(?:아요?|네요?|다|군요?)(?=[.!~, ]|$)|아서|으니까?|은 ?(?:(?:것|거) ?같|듯|편)[가-힣]*)/g, '너무 $1게 ');
/** "울림 좀 줄여줘", "라디오 소리 빼고", "울림이 너무 심해": away with it. */
const taken = (text, words) => new RegExp(`(?:${words})(?:[가-힣]{0,2} )?(?:소리|느낌|효과|좀|이|가|은|는|을|를|도|만| )*(?:빼|줄|없|꺼|지워|지우|싫|별로|심|너무|과하|[가-힣]{0,2}지 ?않)`).test(text);
const short = a => a.name.replace(/\s*\([^)]*\)/g, '').trim();
const list = keys => keys.map(k => NAMES[k] || k).join(', ');

/** now = { value, min, max, first: the tempo dial, shift, off: Set, fx, sung: the instrument a hummed tune sits on, or null }.
 *  Gives { steps: what will change, in words; to: the same for the dials; say: what it cannot do or did not need to; artist; words; back; hum }. */
export function read(line, song, now, artists = []) {
  const wish = line.trim().toLowerCase(), refused = a => new RegExp(`(?:${spellings(a).map(n => n.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})(?:의|이|가)? ?(?:처럼|노래|음악|스타일|느낌|풍)*(?:은|는|처럼)? ?(?:말고|싫|하지 ?(?:마|말)|안 ?할|빼)`).test(wish);
  const meant = list => { const a = list.length ? named(line.trim(), list) || list.find(x => spellings(x).some(n => n.length > 1 && n.toLowerCase() === wish)) || null : null; return a && refused(a) ? meant(list.filter(x => x !== a)) : a; };
  const who = meant(artists), out = { line: line.trim(), steps: [], say: [], artist: who, words: [], to: null };
  if (!wish) return out;
  if (BACK.test(wish)) return { ...out, back: true };
  const text = wished(who ? spellings(who).sort((a, b) => b.length - a.length).reduce((t, n) => t.replace(n.toLowerCase(), ' '), wish).replace(/ (?:의|이|가)?\s*(?:노래|음악)?\s*처럼/, ' ') : wish);      // a complaint, not a wish
  const have = [...new Set(song.tracks.map(t => t.instrument))], off = new Set(now.off), shown = v => paced(song, v / now.first), unit = now.first / shown(now.first) || 1;      // a song whose tempo moves shows a range: then the dial itself is what counts
  let pace = 0, shift = 0, fx = null, value = null, known = false;
  if (/(?:빠르기|템포|속도)(?:를|을|만)? ?(?:두|2) ?배/.test(text) && !find(text, PACE.up) && !find(text, PACE.down)) { value = now.value * 2; known = true; }
  const reach = mood => { const r = REACH[mood]; known = true; pace = r.pace || 0; shift = r.shift || 0; fx = r.fx || null; for (const k of r.off || []) if (have.includes(k)) off.add(k); for (const k of r.on || []) off.delete(k); };
  /* 1. a singer: what the AIs said about them this week */
  if (who) {
    out.words = who.words.map(w => w[0]); out.used = out.words.filter(w => WORD[w]);
    for (const w of out.used) { const r = WORD[w]; pace += r.pace || 0; shift ||= r.shift || 0; fx ||= r.fx || null; for (const k of r.off || []) if (have.includes(k)) off.add(k); for (const k of r.on || []) off.delete(k); }
    pace = Math.max(-1.2, Math.min(1.2, pace)); known = out.used.length > 0;
    const same = !pace && !shift && !fx && have.every(k => off.has(k) === now.off.has(k));      // the words named only what this song already has
    if (same) { const [g] = choose({ genres: who.in || [] }).mood.why; if (g) { out.genre = g[2]; reach(choose({ genres: who.in }).mood.key); } }
  }
  /* 2. a mood */
  for (const k of Object.keys(MOOD)) { const d = find(text, MOOD[k]); if (d) { reach(d > 0 ? k : AWAY[k]); break; } }
  if (DULL.test(text) && !/없으니|없어서/.test(text)) reach('bright'); else if (/(?:시끄럽|복잡하|산만하)게/.test(text) && !/너무|왜|않|말|덜|안 ?(?:시끄|복잡|산만)/.test(text)) reach('fierce'); else if (LOUD.test(text) && !text.match(PART)) reach('calm');
  for (const [r, does] of STYLE) if (r.test(text)) { known = true; fx = does.fx; for (const k of does.off) if (have.includes(k)) off.add(k); }
  /* 3. tempo, key and effect, said outright */
  const much = /아주|많이|훨씬|확 |엄청|완전|매우|두 ?배/.test(text) ? 1.7 : /조금|살짝|약간|쪼금|좀/.test(text) ? .55 : 1;
  pace *= much; if (pace < 0 && leftOut(text, PACE.down) || pace > 0 && leftOut(text, PACE.up)) pace = 0;
  const quick = find(text, PACE.up) - find(text, PACE.down); if (quick) { pace = Math.sign(quick) * much; known = true; if (/두 ?배|2 ?배/.test(text)) value = now.value * (quick > 0 ? 2 : .5); }
  if (/(?:절반|반) ?(?:속도|템포|빠르기)|(?:속도|템포|빠르기)(?:를|을)? ?(?:절반|반으로)|(?:절반|반)으로 ?느리/.test(text)) { value = now.value / 2; pace = 0; known = true; }
  const asWas = w => new RegExp(`(?:${w})(?:은|는|를|을|도|만)? ?(?:원래|처음)(?:대로|으로|처럼)|(?:원래|처음) ?(?:${w})(?:대로|으로|로)`).test(text);
  const step = !/\d ?(?:bpm|비피엠)? ?(?:으로|로|까지)/.test(text) && text.match(/(\d{1,2}) ?(?:bpm|비피엠)? ?(?:만큼|정도|쯤|만|씩)? ?(?:더 ?)?(올|높|빠르|빨리|내|낮|느리|줄|늦)/), byPace = step && /bpm|비피엠|빠르|빨리|템포|속도|느리|늦/.test(text);
  if (byPace) { value = now.value + (/올|높|빠|빨/.test(step[2]) ? 1 : -1) * step[1] * unit; pace = 0; known = true; }
  if (asWas('빠르기|템포|속도')) { value = now.first; pace = 0; known = true; }
  const exact = !byPace && text.match(/(\d{2,3}) ?(?:bpm|비피엠)/) || !byPace && text.match(/(?:빠르기|템포|속도|bpm|비피엠)\D{0,4}(\d{2,3})/) || !byPace && text.match(/^(\d{2,3}) ?(?:으로|로|쯤|정도|$)/);
  if (exact) { value = +exact[1] * unit; pace = 0; known = true; }
  const rest = (byPace ? text.replace(step[0], ' ').replace(/^[가-힣]+/, ' ') : text).replace(new RegExp(PACE.up + '|' + PACE.down, 'g'), ' '); let high = byPace || exact && !/키|반음|옥타브|음/.test(text) ? 0 : find(rest, TONE.up) - find(rest, TONE.down);
  if (high && quick && !/키|조(?!금)|음(?!악)|옥타브|[높낮][게은]/.test(text)) high = 0;                                         // "빠른 편이네요, 좀 낮춰 주세요" is about the tempo
  if (high) {
    known = true;
    const n = text.match(/(\d|한|두|세|네|다섯) ?(?:반음|키|개|칸)/)?.[1] || text.match(/반음(?:을|만|씩)? ?(\d|하나|둘|셋|넷)/)?.[1];
    shift = Math.sign(high) * (/옥타브/.test(text) ? 12 : n ? COUNT[n] || +n : /반음|반 ?키/.test(text) ? 1 : 2);
  }
  if (asWas('키|조|음높이')) { shift = -now.shift; known = true; }
  for (const k of Object.keys(EFFECT)) { const d = find(text, EFFECT[k]); if (d) { fx = d > 0 && !taken(text, EFFECT[k]) ? k : 'none'; known = true; break; } }
  if (/이펙터 ?(?:는|를|도)? ?(?:빼|꺼|없)/.test(text)) { fx = 'none'; known = true; }
  if (/어쿠스틱(?! ?기타)|언플러그드/.test(text)) { known = true; ['drums', 'perc', 'guitar-clean'].filter(k => have.includes(k)).forEach(k => off.add(k)); }
  /* 4. instruments */
  const seen = [...text.matchAll(PART)].map(m => ({ at: m.index, end: m.index + m[0].length, word: m[0], keys: PARTS[m.slice(1).findIndex(Boolean)][1] })), only = [];
  for (const p of seen) {
    const after = text.slice(p.end); let verb = /대신 ?$/.test(text.slice(0, p.at)) ? 'on' : /^ ?(?:소리)?만? ?(?:빼고|말고) ?(?:나머지|다른|다|전부|모두|싹)[^,]*(?:빼|꺼|없|지워)/.test(after) ? 'only' : /^ ?(?:소리)?만 ?(?:좀 ?|다 ?)?(?:빼|꺼|없|지워|지우|제거)/.test(after) ? 'off' : /^ ?(?:소리)?(?:으로|로)?만|^ ?(?:독주|솔로)/.test(after) ? 'only' : /^ ?(?:소리)?(?:으로|로)(?! ?남)/.test(after) ? 'swap' : null;
    if (!verb) { const near = Object.entries(VERBS).map(([k, r]) => [after.search(r), k]).filter(([i]) => i >= 0).sort((a, b) => a[0] - b[0])[0]; if (near && !after.slice(0, near[0]).replace(LINK, '')) verb = near[1]; }
    if (verb === 'off' && REFUSED.test(after.slice(after.search(VERBS.off)))) verb = 'keep';
    p.verb = barred(after, 0) ? null : verb; p.not = /^ ?말고/.test(after);
  }
  if (!seen.length && /(?:전부|모두|싹|다)(?: ?다시| ?다)* ?(?:넣|켜)/.test(text)) { off.clear(); known = true; }
  for (let i = seen.length - 2; i >= 0; i--) {
    const a = seen[i], b = seen[i + 1];
    if (['only', 'off', 'keep', 'on'].includes(b.verb) && /^ ?(?:소리)? ?(?:이랑|랑|하고|와|과|및|그리고|[,·+/&])+ ?$/.test(text.slice(a.end, b.at))) a.verb = b.verb;      // "피아노랑 기타만"
    if (a.not && b.verb === 'off') a.verb = null;                                                                             // "베이스 말고 드럼 빼줘"
  }
  for (const p of seen) {
    const after = text.slice(p.end), mine = p.keys.filter(k => have.includes(k)); let { verb } = p;
    if (verb === 'swap' || (verb === 'on' && !mine.length)) { out.other = p.keys[0]; if (!mine.length || verb === 'swap') out.say.push(mine.length ? `주인공 악기를 ${p.word}${josa(p.word, '으로/로')} 바꾸려면 다른 노래를 고르는 편이 빠릅니다.` : `이 노래에는 ${p.word}${josa(p.word, '이/가')} 없습니다.`); continue; }
    if (verb && !mine.length) { out.say.push(`이 노래에는 ${p.word}${josa(p.word, '이/가')} 없습니다.`); continue; }
    if (verb && verb !== 'loud') known = true;
    if (verb === 'loud' && mine.some(k => off.has(k))) { verb = 'on'; known = true; }
    if (verb === 'off' && /^[^,]{0,8}(?:커|크|줄여|줄이)/.test(after)) out.say.push('악기마다 크기를 따로 줄이지는 못해 빼는 것을 권합니다.');
    if (verb === 'only') only.push(...mine);
    if (verb === 'off') mine.forEach(k => off.add(k));
    if (verb === 'on' || verb === 'keep') mine.forEach(k => off.delete(k));
    if (verb === 'loud') out.say.push('악기마다 크기를 바꾸지는 못합니다. 다른 악기를 빼면 더 또렷하게 들립니다.');
  }
  if (!known && !seen.length && !/지(?:는|도)? ?(?:마|말)/.test(text) && !CANNOT.some(([r]) => r.test(text))) { const { mood } = choose({ wish: text.replace(/빠르기|템포|속도/g, ' ') }); if (mood.why.length) reach(mood.key); }      // a scene: "비 오는 밤처럼"
  if (only.length) { off.clear(); have.filter(k => !only.includes(k)).forEach(k => off.add(k)); }
  if (now.sung && off.has(now.sung) && !now.off.has(now.sung)) { off.delete(now.sung); out.say.push(`${NAMES[now.sung]}${josa(NAMES[now.sung], '은/는')} 내가 흥얼거린 선율을 연주하고 있어 남깁니다.`); }
  const left = have.filter(k => !HIT.has(k) && !off.has(k));
  if (!left.length) { const k = have.find(k => !HIT.has(k) && !now.off.has(k)) || have.find(k => !HIT.has(k)); off.delete(k); out.say.push(`모두 뺄 수는 없어 ${NAMES[k]}${josa(NAMES[k], '은/는')} 남깁니다.`); }
  /* 5. what that comes to */
  if (value === null) value = now.value * (1 + .12 * pace);
  const held = Math.max(now.min, Math.min(now.max, Math.round(value)));
  if (pace || exact || value !== now.value) {
    if (held !== now.value) out.steps.push(`빠르기 ${shown(now.value)} → ${shown(held)} BPM`);
    if (Math.abs(value - held) > 1.5) out.say.push(`이 노래의 빠르기는 ${shown(now.min)}부터 ${shown(now.max)} BPM까지 바꿀 수 있습니다.`);
  }
  const key = Math.max(-5, Math.min(6, now.shift + shift));
  if (shift && key !== now.shift) out.steps.push(`조 ${keyKo(moved(song.key, now.shift))} → ${keyKo(moved(song.key, key))}`);
  if (shift && Math.abs(now.shift + shift - key) > 0 && key !== now.shift) out.say.push('조는 원래보다 반음 다섯 개 아래부터 여섯 개 위까지 바꿀 수 있습니다.');
  else if (shift && key === now.shift) out.say.push('조는 이미 바꿀 수 있는 끝까지 갔습니다.');
  const gone = have.filter(k => off.has(k) && !now.off.has(k)), back = have.filter(k => !off.has(k) && now.off.has(k));
  if (gone.length) out.steps.push(`${list(gone)} 빼기`);
  if (back.length) out.steps.push(`${list(back)} 다시 넣기`);
  if (fx && fx !== now.fx) out.steps.push(fx === 'none' ? '이펙터 빼기' : `주인공 악기에 ${FX[fx][0]}`);
  for (const [r, words] of CANNOT) if (r.test(text)) out.say.push(words);
  if (!out.steps.length && HUM.test(text)) out.hum = true;
  else if (!out.steps.length && !out.say.length && known) out.say.push(fx === 'none' ? '지금은 걸어 둔 이펙터가 없습니다.' : '이 노래는 이미 그렇게 되어 있습니다.');
  if (!out.steps.length && !out.say.length && !known && /지(?:는|도)? ?(?:마|말)(?!고)|그대로/.test(text)) out.say.push('네, 그대로 두겠습니다.');
  if (!out.steps.length && !out.say.length && !who && !known) { const m = line.trim().match(/^(.{2,24}?) ?(?:노래)?(?:처럼| ?스타일| ?느낌| ?풍)/); if (m && !/^(?:아까|지금|방금|이전|그전|전에)$|[가-힣](?:은|는|운|한|른|런|린|던)$/.test(m[1])) out.say.push(artists.length ? `이번 주 AI들의 답에서 “${m[1]}”${josa(m[1], '을/를')} 찾지 못했습니다.` : '이번 주 GenRank 자료를 받지 못해 가수 이름으로는 답하지 못합니다. 빠르기, 악기, 분위기를 넣은 말은 알아듣습니다.'); }
  if (out.steps.length) out.to = { value: held, shift: key, off, fx: fx || now.fx };
  out.say = [...new Set(out.say)];
  return out;
}

/** Things worth asking of this very song, said the way a visitor would. people: who may be suggested. */
export function ideas(song, now, artists = [], people = [], after = '') {
  const has = k => song.tracks.some(t => t.instrument === k) && !now.off.has(k), mood = song.mood || song.case?.mood;
  const who = people.map(n => artists.find(a => a.name === n)).find(a => a && read(`${a.name}처럼`, song, now, [a]).used?.length);
  return [who && `${who.name}처럼`, ['calm', 'lonely', 'dreamy'].includes(mood) ? '더 신나게' : '더 잔잔하게', has('drums') ? '드럼 빼고' : '조금 빠르게', now.fx === 'hall' ? '낡은 라디오처럼' : '넓은 홀에서 울리게', '조금 느리게'].filter(x => x && x !== after && read(x, song, now, artists).steps.length).slice(0, 4);
}
export const ASK = '어떻게 바꿔 볼까요?', HINT = '예: 조금 느리게, 드럼은 빼고', KNOWS = '빠르기, 높낮이, 악기, 울림, 분위기, 가수 이름을 넣은 말을 알아듣습니다.';
const chips = list => `<div class="deck-row">${list.slice(0, 3).map(t => `<button type="button" data-say="${esc(t)}">${esc(t)}</button>`).join('')}<button type="button" data-hum>흥얼거려서 바꾸기</button></div>`;
/** The box under the record. In the first HTML too, with the questions this song would be asked. */
export const talkHtml = (list = []) => `<form class="talk" method="dialog"><label for="talk">${ASK}</label><div class="talk-line"><input id="talk" type="text" maxlength="80" autocomplete="off" enterkeyhint="send" placeholder="${HINT}"><button type="submit">말하기</button></div><div class="talk-say" aria-live="polite">${chips(list)}</div></form>`;
export const PEOPLE = ['태연', '크러쉬', '임영웅', '아이유', '루시'];

const quoted = words => words.map(said).join(', ');
/** The answer to one line: what was understood, what will change, and the question back. */
export function answerHtml(r, week, list, other) {
  const a = r.artist, what = `<b>${r.steps.map(esc).join(', ')}</b>`;
  const heard = !a ? '' : !r.words.length && !r.genre ? `이번 주 AI들의 답에 ${esc(short(a))}의 소리를 설명한 말은 없습니다. ` : `이번 주 AI들이 ${esc(short(a))}에게 쓴 말: ${r.words.length ? quoted(r.words) : '없음'}. ${r.used?.length && !r.genre && r.steps.length ? `${quoted(r.used)}에 맞춰 ` : r.genre ? `이 말로는 바꿀 것이 없어 AI들이 부른 장르 ${said(r.genre)}에 맞춥니다. ` : ''}`;
  const src = a?.slug ? `<p class="src">출처 GenRank.com, ${day(week)}, ${entity(a.slug, `genrank.com/ko-kr/e/${esc(a.slug)}`)}</p>` : '';
  const more = `${r.say.map(esc).join(' ')}${other ? ` <a href="${other.href}" data-play="${esc(other.id)}">${esc(other.star)}${josa(other.star, '이/가')} 주인공인 “${esc(other.title)}” 듣기</a>` : ''}`;
  if (r.steps.length) return `<p>${heard}${what}. 이렇게 바꿔 볼까요?${more ? ` ${more}` : ''}</p><div class="deck-row"><button type="button" class="go" data-yes>네, 다시 연주</button><button type="button" data-no>다르게</button></div>${src}`;
  if (r.hum) return '<p>선율은 직접 불러 주세요. 15초까지 흥얼거리면 음을 읽어 주인공 악기가 연주합니다.</p><div class="deck-row"><button type="button" class="go" data-hum>흥얼거리러 가기</button></div>';
  return `<p>${heard}${more || (a ? '' : `무엇을 바꿀지 알아듣지 못했습니다. ${KNOWS}`)} 이런 건 어떨까요?</p>${chips(list)}${src}`;
}
/** w = { s, now(), people(): Promise of {artists, week}, not: the singer already asked for, other(star), apply(to), undo(): after a performance that failed, edited(), plain(): nothing has been changed, back(), hum(), state: kept while this song is on }. */
export function talk(form, w) {
  const box = form.querySelector('input'), out = form.querySelector('.talk-say'), st = w.state; let who = { artists: [], week: '' };
  const list = after => ideas(w.s, w.now(), who.artists, PEOPLE.filter(n => n !== w.not), after);
  /* The dials may have been turned since the answer: read it again, and ask again if it now comes to something else */
  const yes = () => { const r = read(st.reply.line, w.s, w.now(), who.artists), same = r.steps.join() === st.reply.steps.join(); st.reply = r; if (!r.to || !same) return answer(r); st.asked = r; st.typed = ''; w.apply(r.to); }, no = () => { const l = st.reply?.line; st.reply = st.asked; st.typed = box.value = ''; tell(chips(list(l))); box.focus({ preventScroll: true }); };
  const wire = () => {
    for (const b of out.querySelectorAll('[data-say]')) b.onclick = () => { st.typed = box.value = b.dataset.say; ask(); };
    for (const b of out.querySelectorAll('[data-back]')) b.onclick = w.back;
    const on = (k, f) => { const b = out.querySelector(`[data-${k}]`); if (b) b.onclick = f; };
    on('yes', yes); on('no', no); on('hum', w.hum);
  };
  const tell = html => {                              // the pressed button goes with the old answer: the keyboard goes to the new one
    const had = out.contains(document.activeElement); out.innerHTML = html; wire();
    if (had) { out.tabIndex = -1; (out.querySelector('button') || out).focus({ preventScroll: true }); }
  };
  const answer = r => tell(answerHtml(r, who.week, r.steps.length ? [] : list(r.line), r.other && w.other(r.other)));
  async function ask() {
    let line = box.value.trim(); if (!line) return box.focus();
    if (st.asked?.line && /^(?:조금|좀|쪼금|한 ?번)? ?더(?: ?(?:해 ?줘|해 ?주세요))?[.!~ ]*$/.test(line)) line = st.typed = box.value = st.asked.line;      // "더": the same again
    if (st.reply?.back && st.reply !== st.asked && YES.test(line)) return w.back();
    if ((st.reply?.to || st.reply?.back) && st.reply !== st.asked) { if (YES.test(line)) return yes(); if (NO.test(line)) return no(); }
    who = await w.people(); if (!form.isConnected) return;
    if (st.failed) w.undo();
    const r = st.reply = read(line, w.s, w.now(), who.artists);
    if (r.back && w.plain()) { st.reply = null; return tell(`<p>지금이 원래 연주입니다. 이런 건 어떨까요?</p>${chips(list())}`); }
    if (r.back && !w.edited()) return w.back();
    if (r.back) return tell('<p>옮긴 음과 흥얼거린 선율, 내 소리까지 모두 사라집니다. 원래 연주로 되돌릴까요?</p><div class="deck-row"><button type="button" class="go" data-back>네, 되돌리기</button><button type="button" data-no>그대로 두기</button></div>');
    answer(r); if (document.activeElement === box) box.select();                              // "네" typed now replaces the line instead of joining it
  }
  form.onsubmit = e => { e.preventDefault(); ask(); };
  /* Asked while the last change was still being played: the question stays up, read again against what is on now */
  const open = () => st.reply && st.reply !== st.asked;
  const hello = () => { if (open() && !st.reply.back) { answer(st.reply = read(st.reply.line, w.s, w.now(), who.artists)); } else if (st.asked && st.done) tell(`<p><b>바꿨습니다.</b> ${st.asked.steps.map(esc).join(', ')}. 또 어떻게 바꿔 볼까요?</p>${chips(list(st.asked.line))}${st.done}`); else if (!st.reply) tell(chips(list())); };
  box.value = st.typed || ''; box.oninput = () => { st.typed = box.value; }; wire(); if (st.asked && !open()) hello();
  w.people().then(d => { who = d; if (form.isConnected && (open() || !st.reply || st.done)) hello(); });
  return { busy: html => { if (st.asked && !st.done && !open()) tell(html); } };
}
