// "어떻게 바꿔 볼까요?": one line in the visitor's words becomes changes to this song's tempo, key, instruments and effect.
// Rules read the line, no LLM is asked. A singer's name is answered from GenRank's data: the words the six AIs used for them this week.
import { named, choose, WISH } from './match.js';
import { NAMES, keyKo, josa, esc, said, entity, day } from './view.js';
import { HIT } from './disc.js';
import { moved, paced } from './tune.js';
import { FX } from './sound.js';

/* What a visitor calls an instrument → the tracks it means. Longer names first. */
const PARTS = [
  ['현악기|현악|스트링|오케스트라', ['violin', 'violins', 'violins-short', 'violins-pizz', 'cellos', 'cellos-short', 'cellos-pizz']], ['바이올린 ?합주', ['violins', 'violins-short', 'violins-pizz']], ['첼로 ?합주', ['cellos', 'cellos-short', 'cellos-pizz']],
  ['통기타|어쿠스틱 ?기타', ['guitar-steel']], ['손 ?타악기|퍼커션|탬버린|쉐이커|셰이커', ['perc']], ['타악기|타악', ['drums', 'perc']], ['드럼|북소리', ['drums']], ['베이스', ['bass-finger']], ['피아노|건반', ['piano']],
  ['일렉 ?기타|전기 ?기타', ['guitar-clean']], ['기타', ['guitar-clean', 'guitar-steel']], ['바이올린', ['violin', 'violins', 'violins-short', 'violins-pizz']], ['첼로', ['cellos', 'cellos-short', 'cellos-pizz']], ['플루트|플룻', ['flute']], ['하프', ['harp']],
];
const PART = new RegExp(PARTS.map(([w]) => `(${w})`).join('|'), 'g');
const VERBS = { keep: /빼지|남기|남겨|두고|놔두|살리|살려|그대로|좋/, off: /빼(?!지)|뺀|뺐|없이|없애|없는|없게|없으면|말고|꺼|끄고|끄면|지우|지워|제거|싫|줄여|줄이|시끄|거슬/, on: /넣|추가|다시|켜/, loud: /크게|키워|키우|작게|잘 들리/ };
const LINK = new RegExp(`${PART.source}|이랑|랑|하고|그리고|및|소리|모두|전부|좀|조금|은|는|을|를|이|가|도|과|와|다|더|너무|[\\s,·+/&]`, 'g');      // what may stand between an instrument and its verb

const PACE = { up: '빠르|빠른|빨리|빨라|급하|업템포|(?:템포|빠르기|속도)(?:를|을)? ?(?:좀 |더 |조금 |살짝 )*(?:올|높)', down: '느리|느린|느릿|느려|천천|여유|(?:템포|빠르기|속도)(?:를|을)? ?(?:좀 |더 |조금 |살짝 )*(?:내|낮|줄)' };
const TONE = { up: '높게|높여|높이|높은|(?:키|조|음)(?:를|을)? ?(?:좀 |더 |조금 |살짝 )*(?:올|높)|올려', down: '낮게|낮춰|낮추|낮은|저음|(?:키|조|음)(?:를|을)? ?(?:좀 |더 |조금 |살짝 )*(?:내|낮)|내려' };
const EFFECT = { hall: '울리|울림|잔향|리버브|공간감|넓게|넓은 곳|홀에서|성당|콘서트', echo: '메아리|에코', radio: '라디오|낡은|낡게|오래된|옛날|레트로|빈티지|로파이|복고', amp: '거칠|거친|앰프|찌그러|디스토션|록 ?느낌|록처럼|메탈' };
const plain = k => WISH[k].split('|').filter(w => !/느린|느리|천천|빠르|메탈|거친|거칠|하드|록|시원/.test(w)).join('|');
const MOOD = { calm: plain('calm'), lonely: plain('lonely') + '|어둡|어두|우울', dreamy: plain('dreamy'), groove: plain('groove'), bright: plain('bright') + '|활기|힘차|에너지', fierce: plain('fierce') };
/* How each mood is reached with what can be changed in a finished score */
const REACH = { calm: { pace: -1, off: ['drums', 'perc'] }, lonely: { pace: -1, shift: -2 }, dreamy: { pace: -.7, fx: 'hall' }, groove: { pace: .5, on: ['drums', 'perc'] }, bright: { pace: 1, shift: 2 }, fierce: { pace: 1, fx: 'amp' } };
/* What each word the AIs use for a singer's sound does to this song. Words that only name a part (음색, 멜로디, 가창력) do nothing. */
const WORD = {
  강렬함: { pace: 1 }, 청량: { pace: .8, shift: 2 }, 경쾌함: { pace: 1 }, 그루브: { pace: .4, on: ['drums', 'perc'] }, 랩: { on: ['drums', 'perc'] }, 드럼: { on: ['drums', 'perc'] }, 베이스: { on: ['bass-finger'] },
  서정: { pace: -.8 }, 따뜻함: { pace: -.6 }, 몽환: { pace: -.5, fx: 'hall' }, 사이키델릭: { fx: 'echo' }, 웅장함: { fx: 'hall' }, '거친 소리': { fx: 'amp' }, 리프: { fx: 'amp' }, 빈티지: { fx: 'radio' },
  어쿠스틱: { off: ['drums', 'perc'] }, 미니멀: { off: ['drums', 'perc'] }, 미성: { shift: 2 }, 고음: { shift: 2 }, 가성: { shift: 2 }, 저음: { shift: -2 }, 허스키: { shift: -2 }, 피아노: { on: ['piano'] }, 현악: { on: ['violin', 'violins', 'cellos'] }, 바이올린: { on: ['violin', 'violins'] }, 기타: { on: ['guitar-clean', 'guitar-steel'] },
};
const AWAY = { calm: 'bright', lonely: 'bright', dreamy: 'bright', groove: 'calm', bright: 'calm', fierce: 'calm' };
const DULL = /심심|지루|밋밋|처지|축 ?처|졸려|힘이? ?없/, LOUD = /시끄|정신없|산만|복잡/, BACK = /원래대로|처음대로|처음으로|되돌|원래 ?(?:노래|곡|연주)|취소/, HUM = /선율|멜로디|흥얼|콧노래/;
const CANNOT = [[/가사|보컬|노래 ?불러|목소리로/, '가사와 보컬은 넣지 못합니다. 내 목소리는 아래 “내 소리로 만든 악기”에서 악기로 넣을 수 있습니다.'], [/단조|마이너|장조로|메이저/, '장조와 단조는 서로 바꾸지 못합니다. 조의 높낮이는 바꿀 수 있습니다.'], [/짧게|길게|늘려|줄여서? ?\d|[0-9]분/, '길이는 따로 바꾸지 못합니다. 빠르기를 바꾸면 그만큼 길어지거나 짧아집니다.']];

/** Does this word mean the opposite here? "너무 빨라", "안 빠르게", "빠르지 않게", "신나는 거 말고". */
const flipped = (text, at, end) => /(?:너무|지나치게|왜 ?이렇게|왜 ?이리|안|덜) ?$/.test(text.slice(Math.max(0, at - 8), at)) || /^[가-힣]{0,2} ?(?:거|것|건)? ?(?:말고|지 ?않|지 ?말|싫)/.test(text.slice(end));
function find(text, words) {
  for (const m of text.matchAll(new RegExp(words, 'g'))) return flipped(text, m.index, m.index + m[0].length) ? -1 : 1;
  return 0;
}
const list = keys => keys.map(k => NAMES[k] || k).join(', ');

/** now = { value, min, max, first: the tempo dial, shift, off: Set, fx, sung: the instrument a hummed tune sits on, or null }.
 *  Gives { steps: what will change, in words; to: the same for the dials; say: what it cannot do or did not need to; artist; words; back; hum }. */
export function read(line, song, now, artists = []) {
  const wish = line.trim().toLowerCase(), who = artists.length ? named(line.trim(), artists) : null, out = { line: line.trim(), steps: [], say: [], artist: who, words: [], to: null };
  if (!wish) return out;
  if (BACK.test(wish)) return { ...out, back: true };
  const text = who ? wish.replace(who.name.replace(/\s*\([^)]*\)/g, '').toLowerCase(), ' ').replace(/ (?:의|이|가)?\s*(?:노래|음악)?\s*처럼/, ' ') : wish;
  const have = [...new Set(song.tracks.map(t => t.instrument))], off = new Set(now.off), shown = v => paced(song, v / now.first);
  let pace = 0, shift = 0, fx = null, value = null, known = false;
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
  if (DULL.test(text)) reach('bright'); else if (LOUD.test(text) && !text.match(PART)) reach('calm');
  /* 3. tempo, key and effect, said outright */
  const much = /아주|많이|훨씬|확 |엄청|완전|매우|두 ?배/.test(text) ? 1.7 : /조금|살짝|약간|쪼금|좀/.test(text) ? .55 : 1;
  pace *= much;
  const quick = find(text, PACE.up) - find(text, PACE.down); if (quick) { pace = Math.sign(quick) * much; known = true; }
  const exact = text.match(/(\d{2,3}) ?(?:bpm|비피엠)/) || text.match(/(?:빠르기|템포|속도)\D{0,4}(\d{2,3})/);
  if (exact) { value = +exact[1]; pace = 0; known = true; }
  const rest = text.replace(new RegExp(PACE.up + '|' + PACE.down, 'g'), ' '), high = find(rest, TONE.up) - find(rest, TONE.down);
  if (high) known = true;
  if (high) shift = Math.sign(high) * (/반음/.test(text) ? +(text.match(/(\d) ?반음/)?.[1] || text.match(/반음 ?(\d)/)?.[1] || 1) : 2);
  for (const k of Object.keys(EFFECT)) { const d = find(text, EFFECT[k]); if (d) { fx = d > 0 && !new RegExp(`(?:${EFFECT[k]})[가-힣]{0,2} ?(?:빼|없|꺼|지워)`).test(text) ? k : 'none'; known = true; break; } }
  if (/이펙터 ?(?:는|를|도)? ?(?:빼|꺼|없)/.test(text)) { fx = 'none'; known = true; }
  if (/어쿠스틱(?! ?기타)|언플러그드/.test(text)) { known = true; ['drums', 'perc', 'guitar-clean'].filter(k => have.includes(k)).forEach(k => off.add(k)); }
  /* 4. instruments */
  const seen = [...text.matchAll(PART)].map(m => ({ at: m.index, end: m.index + m[0].length, word: m[0], keys: PARTS[m.slice(1).findIndex(Boolean)][1] })), only = [];
  for (const p of seen) {
    const after = text.slice(p.end), mine = p.keys.filter(k => have.includes(k));
    let verb = /^ ?(?:소리)?만/.test(after) ? 'only' : /^ ?(?:소리)?(?:으로|로)(?! ?남)/.test(after) ? 'swap' : null;
    if (!verb) { const near = Object.entries(VERBS).map(([k, r]) => [after.search(r), k]).filter(([i]) => i >= 0).sort((a, b) => a[0] - b[0])[0]; if (near && !after.slice(0, near[0]).replace(LINK, '')) verb = near[1]; }
    if (verb === 'swap' || (verb === 'on' && !mine.length)) { out.other = p.keys[0]; if (!mine.length || verb === 'swap') out.say.push(mine.length ? `주인공 악기를 ${p.word}${josa(p.word, '으로/로')} 바꾸려면 다른 노래를 고르는 편이 빠릅니다.` : `이 노래에는 ${p.word}${josa(p.word, '이/가')} 없습니다.`); continue; }
    if (verb && !mine.length) { out.say.push(`이 노래에는 ${p.word}${josa(p.word, '이/가')} 없습니다.`); continue; }
    if (verb && verb !== 'loud') known = true;
    if (verb === 'only') only.push(...mine);
    if (verb === 'off') mine.forEach(k => off.add(k));
    if (verb === 'on' || verb === 'keep') mine.forEach(k => off.delete(k));
    if (verb === 'loud') out.say.push('악기마다 크기를 바꾸지는 못합니다. 다른 악기를 빼면 더 또렷하게 들립니다.');
  }
  if (!known && !seen.length) { const { mood } = choose({ wish: text }); if (mood.why.length) reach(mood.key); }      // a scene: "비 오는 밤처럼"
  if (only.length) { off.clear(); have.filter(k => !only.includes(k)).forEach(k => off.add(k)); }
  if (now.sung && off.has(now.sung) && !now.off.has(now.sung)) { off.delete(now.sung); out.say.push(`${NAMES[now.sung]}${josa(NAMES[now.sung], '은/는')} 내가 흥얼거린 선율을 연주하고 있어 남깁니다.`); }
  const left = have.filter(k => !HIT.has(k) && !off.has(k));
  if (!left.length) { const k = have.find(k => !HIT.has(k) && !now.off.has(k)) || have.find(k => !HIT.has(k)); off.delete(k); out.say.push(`모두 뺄 수는 없어 ${NAMES[k]}${josa(NAMES[k], '은/는')} 남깁니다.`); }
  /* 5. what that comes to */
  if (value === null) value = now.value * (1 + .12 * pace);
  const held = Math.max(now.min, Math.min(now.max, Math.round(value)));
  if (pace || exact) {
    if (held !== now.value) out.steps.push(`빠르기 ${shown(now.value)} → ${shown(held)} BPM`);
    if (Math.abs(value - held) > 1.5) out.say.push(`이 노래의 빠르기는 ${shown(now.min)}부터 ${shown(now.max)} BPM까지 바꿀 수 있습니다.`);
  }
  const key = Math.max(-5, Math.min(6, now.shift + shift));
  if (shift && key !== now.shift) out.steps.push(`조 ${keyKo(moved(song.key, now.shift))} → ${keyKo(moved(song.key, key))}`);
  else if (shift) out.say.push('조는 이미 바꿀 수 있는 끝까지 갔습니다.');
  const gone = have.filter(k => off.has(k) && !now.off.has(k)), back = have.filter(k => !off.has(k) && now.off.has(k));
  if (gone.length) out.steps.push(`${list(gone)} 빼기`);
  if (back.length) out.steps.push(`${list(back)} 다시 넣기`);
  if (fx && fx !== now.fx) out.steps.push(fx === 'none' ? '이펙터 빼기' : `주인공 악기에 ${FX[fx][0]}`);
  for (const [r, words] of CANNOT) if (r.test(text)) out.say.push(words);
  if (!out.steps.length && HUM.test(text)) out.hum = true;
  else if (!out.steps.length && !out.say.length && known) out.say.push(fx === 'none' ? '지금은 걸어 둔 이펙터가 없습니다.' : '이 노래는 이미 그렇게 되어 있습니다.');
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
const chips = list => list.length ? `<div class="deck-row">${list.map(t => `<button type="button" data-say="${esc(t)}">${esc(t)}</button>`).join('')}</div>` : '';
/** The box under the record. In the first HTML too, with the questions this song would be asked. */
export const talkHtml = (list = []) => `<form class="talk"><label for="talk">${ASK}</label><div class="talk-line"><input id="talk" type="text" maxlength="80" autocomplete="off" enterkeyhint="send" placeholder="${HINT}"><button type="submit">말하기</button></div><div class="talk-say" aria-live="polite">${chips(list)}</div></form>`;
export const PEOPLE = ['태연', '크러쉬', '임영웅', '아이유', '루시'];

const quoted = words => words.map(said).join(', '), short = a => a.name.replace(/\s*\([^)]*\)/g, '');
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
/** w = { s, now(), people(): Promise of {artists, week}, not: the singer already asked for, other(star), apply(to), back(), hum(), state: kept while this song is on }. */
export function talk(form, w) {
  const box = form.querySelector('input'), out = form.querySelector('.talk-say'), st = w.state; let who = { artists: [], week: '' };
  const list = after => ideas(w.s, w.now(), who.artists, PEOPLE.filter(n => n !== w.not), after);
  const wire = () => {
    for (const b of out.querySelectorAll('[data-say]')) b.onclick = () => { box.value = b.dataset.say; ask(); };
    for (const b of out.querySelectorAll('[data-back]')) b.onclick = w.back;
    const on = (k, f) => { const b = out.querySelector(`[data-${k}]`); if (b) b.onclick = f; };
    on('yes', () => { st.asked = st.reply; w.apply(st.reply.to); }); on('no', () => { box.value = ''; tell(chips(list(st.reply?.line))); box.focus({ preventScroll: true }); }); on('hum', w.hum);
  };
  const tell = html => { out.innerHTML = html; wire(); };
  async function ask() {
    const line = box.value.trim(); if (!line) return box.focus();
    who = await w.people(); if (!form.isConnected) return;
    const r = st.reply = read(line, w.s, w.now(), who.artists);
    if (r.back) return w.back();
    tell(answerHtml(r, who.week, r.steps.length ? [] : list(line), r.other && w.other(r.other)));
  }
  form.onsubmit = e => { e.preventDefault(); ask(); };
  const hello = () => { if (st.asked && st.done) tell(`<p><b>바꿨습니다.</b> ${st.asked.steps.map(esc).join(', ')}. 또 어떻게 바꿔 볼까요?</p>${chips(list(st.asked.line))}${st.done}`); else if (!st.reply) tell(chips(list())); };
  wire(); if (st.asked) hello();
  w.people().then(d => { who = d; if (form.isConnected && !box.value) hello(); });
  return { busy: html => { if (st.asked && !st.done) tell(html); } };
}
