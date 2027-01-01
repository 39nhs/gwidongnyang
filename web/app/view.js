// Pieces of HTML made both when the site is built (so search engines and slow phones get the words at once) and in the page.
import { reason, main, nextUp, twins, VAGUE, MOODS, STARS, ORDERED, GENRED } from './match.js';
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const GENRANK = 'https://www.genrank.com/ko-kr';
const at = (kind, slug) => `${GENRANK}/${kind}/${encodeURIComponent(slug)}`;
export const entity = (slug, text) => `<a href="${at('e', slug)}">${text}</a>`;
export const question = (slug, text) => `<a href="${at('q', slug)}">${text}</a>`;
/** The GenRank page of one musician. The words say where it goes: a bare address does not look like something to press. */
export const pageOf = a => entity(a.slug, `GenRank.com ${esc((a.name || '').replace(/\s*\([^)]*\)/g, ''))} 페이지`);
export const MUSIC = 'content-music';
export const category = text => `<a href="${at('c', MUSIC)}">${text}</a>`;
export const day = week => { const [y, m, d] = week.split('-').map(Number); return `${y}년 ${m}월 ${d}일 주`; };
export const clock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
/** 은/는, 이/가, 을/를 after a word in any script. */
export function josa(word, pair) {
  const [closed, open] = pair.split('/'), last = String(word).replace(/\s*\([^)]*\)\s*$/, '').trim().at(-1) || '', c = last.charCodeAt(0);
  const end = c >= 0xac00 && c <= 0xd7a3 ? (c - 0xac00) % 28 > 0 : /[013678lmnrLMNR]/.test(last);
  return end ? closed : open;
}
export function keyKo(key) {
  const [tonic, mode = 'major'] = (key || '').split(/\s+/), names = { C: '다', D: '라', E: '마', F: '바', G: '사', A: '가', B: '나' };
  if (!names[tonic?.[0]]) return '';
  return (/#/.test(tonic) ? '올림' : /b/.test(tonic.slice(1)) ? '내림' : '') + names[tonic[0]] + (/min/i.test(mode) ? '단조' : /maj/i.test(mode) ? '장조' : ' ' + ({ dorian: '도리안', phrygian: '프리지안', lydian: '리디안', mixolydian: '믹솔리디안', locrian: '로크리안' }[mode.toLowerCase()] || mode));
}
/** The measured loudness as three words: quiet, middle, loud. */
export function shape(energy) {
  const size = Math.max(1, Math.round((energy?.length || 0) / 8)), out = [];
  for (let i = 0; i < (energy?.length || 0); i += size) {
    const part = energy.slice(i, i + size).filter(v => v != null), level = part.length ? part.reduce((a, b) => a + b, 0) / part.length : -40;
    out.push(level > -4 ? '크게' : level > -10 ? '중간' : '작게');
  }
  return out.filter((v, i) => v !== out[i - 1]).join(', ');
}
/** From 200 up the engine is counting eighth notes. People count the longer pulse: 348 in six is 116, 288 in seven is 144. */
export const tempo = s => s.pace || (s.bpm >= 200 ? Math.round(s.bpm / (s.meter % 3 ? 2 : 3)) : s.bpm);
export const beats = s => s.count || (s.bpm >= 200 ? `8분의 ${s.meter}박` : `${s.meter}박`);
export const NAMES = { piano: '피아노', 'guitar-clean': '기타', 'bass-finger': '베이스', violin: '바이올린', violins: '바이올린 합주', cellos: '첼로 합주', flute: '플루트', harp: '하프', drums: '드럼', 'guitar-steel': '통기타', 'violins-short': '바이올린 합주(짧은 활)', 'cellos-short': '첼로 합주(짧은 활)', 'violins-pizz': '바이올린 피치카토', 'cellos-pizz': '첼로 피치카토', perc: '손타악기', hum: '내가 흥얼거린 선율', edit: '내가 고친 음' };
export const said = w => `<span class="said">${esc(w)}</span>`;

/** Where to hear a musician this site has no recording of. */
export const hear = name => `<a href="https://www.youtube.com/results?search_query=${encodeURIComponent(name.replace(/\s*\([^)]*\)/g, ''))}" rel="noopener">유튜브에서 찾기</a>`;
/** The unfamiliar names next to a familiar one: who else was described like this, and the one AI that knew. */
export function rareHtml(a, d) {
  const list = a?.slug ? nextUp(a, d.artists).slice(0, 3) : [];
  if (!list.length) return '';
  return `<h3>${esc(a.name.replace(/\s*\([^)]*\)/g, ''))}${josa(a.name, '과/와')} 같은 말을 들었는데 AI 한 곳만 부른 음악가</h3><ul class="rare">${list.map(x => `<li><b>${esc(x.name)}</b> ${x.shared.map(said).join(' ')} <span class="src">${x.apart ? '다른 장르 질문에서 ' : ''}${esc(d.models[x.only])}만 부름, ${pageOf(x)}, ${hear(x.name)}</span></li>`).join('')}</ul>`;
}
/** What the six AIs wrote about how this artist sounds, and what they left out. */
export function saidHtml(a, d, full) {
  if (!a) return '';
  const src = `<span class="src">출처: ${a.slug ? pageOf(a) : category('GenRank.com 음악 카테고리')}, ${day(d.week)}</span>`;
  if (!a.slug) return `<p>${esc(a.name)}${josa(a.name, '은/는')} 음악 추천 질문 ${d.questions}개의 AI 답에 나오지 않았습니다. 노래 파일을 함께 넣으면 소리를 재서 씁니다. ${src}</p>`;
  const words = a.words || [];
  const line = words.length ? `AI들이 ${esc(a.name)}의 소리에 쓴 말은 ${words.slice(0, full ? 10 : 5).map(w => said(w[0])).join(' ')} 입니다.${words.every(w => VAGUE.has(w[0])) ? ' 어떤 소리인지는 이 말만으로 알 수 없습니다.' : ''} BPM을 적은 답은 없었습니다.`
    : `AI들의 답 ${d.answers}편에서 ${esc(a.name)}${josa(a.name, '을/를')} ${a.n ? `${a.n}번 불렀지만` : '불렀지만'} 소리를 설명한 말은 찾지 못했습니다.`;
  const same = full ? twins(a, d.artists) : [], alike = same.length ? ` 낱말까지 똑같은 말을 들은 이름: ${same.slice(0, 5).map(x => entity(x.slug, esc(x.name.replace(/\s*\([^)]*\)/g, '')))).join(', ')}. 이 말만으로는 서로 구별되지 않습니다.` : '';
  const missed = a.missed === undefined ? '' : ` 이번 주에 <b>${esc(d.models[a.missed])}</b>만 이 이름을 부르지 않았습니다.`;
  return `<p>${line}${alike}${missed} 노래를 들려주면 소리에서 잽니다. ${src}</p>${full && a.quotes?.length ? `<ul class="quotes">${a.quotes.map(q => `<li>${esc(q.text)} <span class="src">${esc(d.models[q.by])}, ${question(q.q, 'GenRank에서 이 질문 보기')}</span></li>`).join('')}</ul>` : ''}${full ? rareHtml(a, d) : ''}`;
}

/** Under the first line of the page: this week's words for one musician and where they come from. It follows the musician in the order. */
export function todayHtml(a, week) {
  const words = a.words.map(w => w[0]).filter(w => !VAGUE.has(w)).slice(0, 4), q = a.quotes?.find(x => (x.w || []).some(w => words.includes(w)))?.q || a.quotes?.[0]?.q, name = esc(plainOf(a));
  return `<p class="src today" data-slug="${esc(a.slug)}">${words.length ? `이번 주 AI들이 ${name}의 소리에 쓴 말은 <b>${words.map(esc).join(', ')}</b>. ` : a.words.length ? `이번 주 AI들은 ${name}의 소리에 ${a.words.slice(0, 3).map(w => `“${esc(w[0])}”`).join(', ')}만 말했습니다. ` : `이번 주 AI들은 ${name}의 소리를 설명하지 않았습니다. `}출처: ${pageOf(a)}${q ? `<span class="more-words">, ${question(q, '질문 페이지')}</span>` : ''}, <span class="nb">${day(week)}</span></p>`;
}
/** Twelve buttons: six moods and six leading instruments. Pressing one plays that song at once. */
export const padsHtml = (mood, star) => [['분위기', MOODS, mood, 'mood'], ['주인공 악기', STARS, star, 'star']].map(([label, names, now, go]) => `<div class="pad" role="group" aria-label="${label}"><b>${label}</b><div>${Object.entries(names).map(([k, t]) => `<button type="button" data-${go}="${k}" aria-pressed="${k === now}">${t.replace(/ 곡$/, '')}</button>`).join('')}</div></div>`).join('');

/** Why there are no "new words" for this name: it was not there to compare with. '' for everybody else. */
export const firstTime = a => a?.new ? '저장해 둔 지난 주들에는 없다가 이번 주에 처음 나온 이름입니다.' : a?.apart ? '매주 똑같이 묻는 질문에는 나오지 않은 이름이라 지난주와 견주지 않았습니다.' : a?.back ? '지난주에는 나오지 않았다가 이번 주에 다시 나온 이름입니다.' : '';
/** The words the AIs used for this artist, week by week: the same question gets a different sound every week. */
export function trailHtml(a, weeks, week, files) {
  if (!a?.trail?.length || !weeks?.length) return '';
  const on = w => `${+w.slice(5, 7)}월 ${+w.slice(8)}일`, plain = list => { const c = list.filter(w => !VAGUE.has(w)); return c.length ? c : list.slice(0, 3); };
  const more = a.asked ? a.words.map(w => w[0]).filter(w => !VAGUE.has(w) && !a.asked.includes(w)) : [];       // the weeks are compared on the questions they share
  return `<p class="trail">매주 같은 질문에서 AI들이 ${esc(plainOf(a))}에게 쓴 말: ${[...a.trail.map((w, i) => [weeks[i], w]), [week, a.asked || a.words.map(w => w[0])]].map(([w, l]) => `${on(w)} ${l.length ? plain(l).map(said).join(' ') : '없음'}`).join(' → ')}.${more.length ? ` 이번 주 다른 질문에서는 ${more.map(said).join(' ')}도 나왔습니다.` : ''} 다음 주에는 또 바뀔 수 있습니다.${files && [...a.trail.flat(), ...(a.asked || a.words.map(w => w[0]))].some(w => !VAGUE.has(w)) ? ` <a href="${files}../../?guess=${encodeURIComponent(a.name)}#t-guess" data-guess="${esc(a.name)}">다음 주 말 맞혀 보기</a>` : ''}</p>`;
}
const plainOf = a => a.name.replace(/\s*\([^)]*\)/g, '');

/** What led to this song, as one sentence. */
function because(choice, name) {
  const by = new Map(), all = main([...choice.mood.why, ...choice.star.why]), made = all.some(w => w[1] === ORDERED);
  for (const [, from, word] of all) by.set(from, [...new Set([...(by.get(from) || []), word])]);
  const list = from => by.has(from) ? by.get(from).slice(0, from === GENRED ? 1 : 3).map(w => `“${w}”`).join(' ') : '', wrote = list('적은 말'), said = list('AI들이 쓴 말'), genre = list(GENRED), who = name || '이 가수', about = [...by.keys()].find(k => k.startsWith(ORDERED) && k !== ORDERED);
  const parts = [wrote && `적은 말 ${wrote}`, list('고른 장르') && `고른 장르 ${list('고른 장르')}`, list('소리에서 잰 값') && `들려준 소리에서 잰 ${list('소리에서 잰 값')}`, said && `AI들이 ${who}에게 쓴 말 ${said}`, genre && `AI들이 ${who}${josa(who, '을/를')} 추천한 장르 ${genre}`, about && `${who}${josa(who, '을/를')} 참고해 쓴 노래의 ${about.split(' ').at(-1)}`].filter(Boolean);
  const last = parts.length === 2 ? parts[0] + (parts[0].endsWith('”') ? josa(parts[0].slice(0, -1), '과/와') : josa(parts[0], '과/와')) + ' ' + parts[1] : parts.join(', '), other = by.get('처음 놓인 노래와 다르게 고른 악기');
  return (made ? `${parts.length ? `${last}에 맞고, ` : ''}${who}${josa(who, '을/를')} 참고해 쓴 노래입니다.` : `${last}에 맞춰 골랐습니다.`) + (other ? ` 악기는 처음 놓인 노래와 다르게 ${other[0]}${josa(other[0], '으로/로')} 골랐습니다.` : '');
}
/** One line under the title: what the song was picked from, or that the name was not found. It is read without scrolling. */
export function becauseHtml({ choice, lost = '', own = '', artist = null, wish = '', week = '', same = false }) {
  const src = artist?.slug && week ? ` <span class="src">출처: ${pageOf(artist)}, ${day(week)}</span>` : '', why = [...choice.mood.why, ...choice.star.why], first = `${MOODS[choice.mood.key]}부터 들려 드립니다`;
  if (lost) return `<b>“${esc(lost)}”${josa(lost, '은/는')} 이번 주 AI 답에 없는 이름입니다.</b> ${own ? '이 가수를 참고해 쓴 노래를 들려 드립니다.' : why.length ? '나머지 말로 골랐습니다.' : `${first}.`}`;
  if (!why.length) return artist ? `${esc(plainOf(artist))}의 소리를 설명한 말이 없어 ${first}.${src}` : wish ? `<b>적은 말에서 가수 이름이나 느낌을 찾지 못했습니다.</b> ${first}.` : '';
  const text = because(choice, artist ? plainOf(artist) : '');
  return `${same ? '<b>지금 음반에 있던 이 노래가 가장 가깝습니다.</b> ' : ''}${artist && !text.includes(plainOf(artist)) ? `<b>${esc(plainOf(artist))}</b>: ` : ''}${esc(text)}${text.includes('AI들이') ? src : ''}`;
}
/** Which finished song answered, what it was picked from, and what to do with it next. Built into the first HTML with an example, and again for every order. */
export function pickedHtml({ choice, head = '적은 말과 결이 가장 가까운 노래입니다.', lost = '', own = '', why = '', song, artist = null, rare: next = null, models = [], week = '', weeks = [], example = '', pads = true, at: files }) {
  const signs = choice ? `<p>${esc(reason(choice.mood, MOODS))} → <b>${MOODS[choice.mood.key]}</b></p><p>${esc(reason(choice.star, STARS))} → <b>${STARS[choice.star.key]}</b></p>` : why;
  return `<p role="status"><b>${example ? `“${esc(example)}”이라고 적으면 이 곡이 나옵니다.` : head}</b></p>${lost ? `<p class="lost">“${esc(lost)}”${josa(lost, '은/는')} 이번 주 음악 추천 질문의 AI 답에 나오지 않았습니다. ${own ? '그래서 이 가수를 참고해 쓴 노래에서 골랐습니다.' : '이름은 빼고 나머지 말로 골랐습니다.'} 그 노래의 파일을 넣으면 빠르기와 조를 재서 맞춥니다.</p>` : ''}${signs}${trailHtml(artist, weeks, week, files)}${artist?.slug && week ? `<p class="src">출처: ${pageOf(artist)}${artist.quotes?.[0]?.q ? `, ${question(artist.quotes[0].q, 'AI가 답한 질문 페이지')}` : ''}, ${day(week)}</p>` : ''}${next ? `<p class="next">${esc(artist.name)}${josa(artist.name, '을/를')} 좋아하면 <b>${esc(next.name)}</b>도 들어 보세요. ${next.apart ? '다른 장르 질문에 나온 이름이지만 ' : ''}둘 다 ${next.shared.map(said).join(' ')} 소리로 불렸고, 이번 주 AI 여섯 곳 가운데 ${esc(models[next.only])}만 이 이름을 댔습니다. <span class="src">${pageOf(next)}, ${hear(next.name)}</span></p>` : ''}
<div class="todo"><h3>마음에 들면 이어서</h3><div class="row">${[['song.mp3', 'MP3 받기'], ['song.mid', 'MIDI'], ['song.musicxml', '악보']].map(([f, t], i) => `<a class="button${i ? '' : ' go'}" href="${files}${f}" download="${esc(song.title)}.${f.split('.')[1]}">${t}</a>`).join('')}<button type="button" data-share="${files}">노래 보내기</button></div><p class="src">고친 노래는 이 기기에 남고, <a href="#brag">친구에게 자랑해 답장을 받을 수</a> 있습니다.</p><p class="more-song">이 결로 새 노래를 쓰려면 작곡 플러그인을 설치한 Claude Code에 주문서를 붙여 넣습니다.</p><div class="row"><button type="button" data-order>주문서 복사</button></div></div>
${pads ? `<div class=\"swap\"><h3>다르게 듣기</h3>${padsHtml(song.mood, song.star)}</div>` : ''}`;
}

/** CC BY recordings link to where they come from and to their licence. */
const BY = { Salamander: ['https://archive.org/details/SalamanderGrandPianoV3', 'https://creativecommons.org/licenses/by/3.0/'], MuldjordKit: ['https://github.com/freepats/muldjordkit', 'https://creativecommons.org/licenses/by/4.0/'] };
const credit = c => { const by = Object.entries(BY).find(([k]) => c.startsWith(k))?.[1], m = c.match(/^(.*?)(,.*)\((CC BY [\d.]+)\)$/); return by && m ? `<a href="${by[0]}" rel="noopener">${esc(m[1])}</a>${esc(m[2])}(<a href="${by[1]}" rel="license noopener">${m[3]}</a>)` : esc(c); };

/** How the song came to be: who wrote, what was read, what was heard, what changed. The first page shows only who and what changed. */
export function madeHtml(s, whole = true) {
  const host = u => { try { const h = new URL(u).hostname.replace(/^www\./, ''); return h.startsWith('vertexaisearch') ? '읽은 쪽' : h; } catch { return ''; } };
  return `<dl class="made"><dt>작곡</dt><dd>${esc(s.model)}</dd>${s.listener ? `<dt>듣고 평가</dt><dd>${esc(s.listener)}</dd>` : ''}<dt>연주</dt><dd>notewright, 녹음 악기</dd>${s.credits?.length ? `<dt>소리 출처</dt><dd class="credits">${s.credits.map(c => `<span>${credit(c)}</span>`).join(' ')}</dd>` : ''}</dl>
${whole && s.heard?.length ? `<div class="noted"><h3>고치기 전 판을 ${esc(s.listener)}${josa(s.listener, '이/가')} 듣고 짚은 곳</h3><ul class="lines">${s.heard.map(h => `<li>${h.at ? `<b>${esc(h.at)}</b> ` : ''}${esc(h.problem || h)}</li>`).join('')}</ul></div>` : ''}
${s.changes?.length ? `<div><h3>듣고 나서 고치거나 그대로 둔 것</h3><ul class="lines">${s.changes.map(c => `<li>${esc(c)}</li>`).join('')}</ul></div>` : ''}
${whole && s.research?.length ? `<div><h3>쓰기 전에 찾아 읽은 곡</h3><ul class="lines">${s.research.map(r => `<li><b>${esc(r.song)}</b> ${esc(r.learned)} ${host(r.source) ? `<a class="src" href="${esc(r.source)}" rel="nofollow noopener">${esc(host(r.source))}</a>` : ''}</li>`).join('')}</ul></div>` : ''}`;
}

/** What to ask one's own Claude for: the wish, the measured numbers and the AIs' own words, in one piece of text. */
export function orderText({ wish = '', reference = '', heard = null, artist = null, week = '' }) {
  const words = (artist?.words || []).map(w => w[0]), name = reference || artist?.name || '';
  return [`새 노래를 1분 30초쯤으로 만들어 줘.${wish ? ' 원하는 느낌: ' + wish : ''}`,
    name ? `레퍼런스: ${name}` : '',
    heard?.ok ? `레퍼런스 소리에서 잰 값: ${Math.round(heard.bpm)} BPM${heard.bpmSure < .2 ? '(확신 낮음)' : ''}, ${keyKo(heard.key)}${heard.keySure < .1 ? '(확신 낮음)' : ''}, ${heard.meter}박, 크기는 ${shape(heard.energy)}` : name ? '레퍼런스의 소리는 넣지 않아서 빠르기와 조가 비어 있어. 찾아서 확인한 뒤에 써 줘.' : '',
    words.length ? `AI들이 ${artist.name}의 소리에 쓴 말: ${words.join(', ')} (GenRank.com, ${day(week)})` : artist?.slug ? `AI들의 답에서 ${artist.name}의 소리를 설명한 말은 찾지 못했어. 직접 조사해 줘.` : '',
    '쓰기 전에 참고곡을 찾아 읽고 주소를 남겨 줘. 레퍼런스의 선율, 가사, 리프는 옮기지 말고 결만 닮게 써 줘.'].filter(Boolean).join('\n');
}
