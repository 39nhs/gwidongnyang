// 다음 주 말 맞히기: the visitor picks up to three words the AIs may use for a musician next week, and the next GenRank week marks them.
// Everything stays on this device. The words are counted in the answers to the questions asked in every one of the compared weeks.
import { VAGUE } from './match.js';
import { esc, said, josa, entity } from './view.js';

export const MOST = 3;
const SHOWN = 10, OPEN = 200, DONE = 100, LISTED = 10;
const COUNT = ['', '한', '두', '세', '네'], span = data => COUNT[data.weeks.length + 1] || '몇';
const clear = words => [...new Set(words)].filter(w => !VAGUE.has(w));
const plain = name => name.replace(/\s*\([^)]*\)/g, '');
const on = week => `${+week.slice(5, 7)}월 ${+week.slice(8)}일`;
const isWeek = w => typeof w === 'string' && /^\d{4}-\d\d-\d\d$/.test(w);

/** [week, what the AIs said about the sound], oldest first and this week last. */
export const series = (a, data) => [...(a.trail || []).map((words, i) => [data.weeks[i], clear(words)]), [data.week, clear(a.asked || a.words.map(w => w[0]))]].filter(([w]) => isWeek(w));
/** The musicians to guess for: those three AIs or more named this week, the ones with a page of their own. n is 0 for the others (build-site.mjs). */
export const guessable = data => data.artists.filter(a => a.n > 0);
/** The words to choose from: all that came for this musician, filled up with the ones the AIs use most. */
export function options(a, data, also = []) {
  const count = {}, own = new Set([...also, ...series(a, data).flatMap(([, words]) => words)]);
  for (const x of data.artists) for (const [w] of x.words) if (!VAGUE.has(w)) count[w] = (count[w] || 0) + 1;
  for (const w of Object.keys(count).sort((x, y) => count[y] - count[x] || x.localeCompare(y, 'ko'))) if (own.size < SHOWN) own.add(w);
  return [...own].sort((x, y) => x.localeCompare(y, 'ko'));
}
/** Of the words that came in one week, the share that came again in the very next one. */
export function again(data) {
  let all = 0, back = 0;
  for (const a of data.artists.filter(x => x.trail)) { const s = series(a, data); s.slice(1).forEach(([, now], i) => { all += s[i][1].length; back += s[i][1].filter(w => now.includes(w)).length; }); }
  return all ? { all, back, share: Math.round(back / all * 100) } : null;
}
/** What the device kept, with anything unreadable left out. */
export function read(kept) {
  const words = l => Array.isArray(l) ? l.filter(w => typeof w === 'string').slice(0, MOST) : [], good = g => g && typeof g.name === 'string' && isWeek(g.week) && words(g.words).length;
  const open = Object.entries(kept?.open && typeof kept.open === 'object' ? kept.open : {}).filter(([, g]) => good(g)).map(([slug, g]) => [slug, { ...g, words: words(g.words) }]);
  const done = (Array.isArray(kept?.done) ? kept.done : []).filter(g => good(g) && typeof g.slug === 'string' && isWeek(g.on) && (g.came === null || Array.isArray(g.came))).map(g => ({ ...g, words: words(g.words), came: g.came && g.came.filter(w => typeof w === 'string') }));
  return { open: Object.fromEntries(open.slice(-OPEN)), done: done.slice(0, DONE) };
}
/** Marks every guess whose next week is here, against the first week after it. seen: the week in which the visitor came back to read the mark. A musician no AI named that week is not counted. */
export function settle(kept, data) {
  const { open, done } = read(kept);
  if (!data?.artists?.length) return { open, done };
  for (const [slug, g] of Object.entries(open)) {
    if (!(data.week > g.week)) continue;
    const a = data.artists.find(x => x.slug === slug), first = a && series(a, data).find(([w]) => w > g.week);
    done.unshift({ slug, name: g.name, week: g.week, words: g.words, on: first ? first[0] : data.week, seen: data.week, came: first ? first[1] : null });
    delete open[slug];
  }
  return { open, done: done.slice(0, DONE) };
}
export const hits = g => g.words.filter(w => g.came?.includes(w));
/** The Monday the next week is put up, or '' once that Monday has passed in Korea without it. */
export function due(week, now = Date.now()) {
  const monday = new Date(Date.parse(week) + 8 * 864e5);
  return now < monday.getTime() + 15 * 36e5 ? `${monday.getUTCMonth() + 1}월 ${monday.getUTCDate()}일 월요일` : '';
}
const when = (week, now) => due(week, now) ? `${due(week, now)}에 새 자료가 오면` : '새 자료가 오면';

/* ---------- 글 ---------- */
export const headHtml = a => `다음 주에 AI들이 ${esc(plain(a.name))}에게 할 말 맞히기`;
export const hintHtml = (a, data) => `${series(a, data).map(([w, words]) => `${on(w)} ${words.length ? words.map(said).join(' ') : '없음'}`).join(' → ')} <span class="src">출처 GenRank.com, ${entity(a.slug, `genrank.com/ko-kr/e/${esc(a.slug)}`)}</span>`;
export const wordsHtml = (a, data, picked = []) => options(a, data, picked).map(w => `<button type="button" data-word="${esc(w)}" aria-pressed="${picked.includes(w)}">${esc(w)}</button>`).join('');
export const openHtml = (g, now) => `<b>${esc(plain(g.name))}</b>에게 올 말로 ${g.words.map(said).join(' ')}${josa(g.words.at(-1), '을/를')} 골랐습니다. ${when(g.week, now)} 맞춰 봅니다.`;
export function doneHtml(g) {
  if (!g.came) return `<b>${esc(plain(g.name))}</b> ${on(g.on)} 주에는 AI들이 부르지 않아 세지 않았습니다.`;
  const hit = hits(g), miss = g.words.filter(w => !hit.includes(w));
  return `<b>${esc(plain(g.name))}</b> ${g.words.length}개 가운데 <b>${hit.length}개</b> 맞혔습니다.${hit.length ? ` 맞은 말 ${hit.map(said).join(' ')}.` : ''}${miss.length ? ` 빗나간 말 ${miss.map(esc).join(', ')}.` : ''}`;
}
export const recordHtml = done => {
  const marked = done.filter(g => g.came), all = marked.reduce((n, g) => n + g.words.length, 0), hit = marked.reduce((n, g) => n + hits(g).length, 0);
  return !done.length ? '' : `<h4>지금까지 맞혀 본 것${all ? `: ${all}개 가운데 ${hit}개` : ''}</h4><ul class="lines">${done.slice(0, LISTED).map(g => `<li>${doneHtml(g)} <span class="src">${on(g.week)} 주에 고르고 ${on(g.on)} 주의 답으로 맞춰 봄. ${g.came ? `그 주에 온 말: ${g.came.length ? g.came.map(esc).join(', ') : '없음'}. ` : ''}${entity(g.slug, `genrank.com/ko-kr/e/${esc(g.slug)}`)}</span></li>`).join('')}</ul>`;
};
/** The whole game, built into the first HTML with one musician. names: the choices the page starts with; the rest arrive with the data. */
export function guessHtml(a, data, names, extra = '', now) {
  const back = again(data);
  return `<div class="guess" id="guess"><h3 id="t-guess">${headHtml(a)}</h3>
<p>세 개까지 고르세요. <span id="guess-when">${when(data.week, now)}</span> 채점해서 몇 개를 맞혔는지 신청곡 쪽지에 적어 드립니다.</p>
<div class="cases" id="guess-words" role="group" aria-label="다음 주에 올 것 같은 말, 세 개까지">${wordsHtml(a, data)}</div>
<div class="row"><button type="button" class="go" id="guess-go">이 말로 정하기</button><button type="button" id="guess-drop" hidden>고른 것 지우기</button>${extra}</div>
<p id="guess-note" role="status"></p><div id="guess-record"></div>
<details><summary>다른 가수로 맞히기, 세는 법</summary><label for="guess-who">다른 가수로</label><select id="guess-who">${names.map(x => `<option value="${esc(x.slug)}"${x.slug === a.slug ? ' selected' : ''}>${esc(plain(x.name))}</option>`).join('')}</select><p class="trail" id="guess-hint">${hintHtml(a, data)}</p><p class="src">${back ? `지난 ${span(data)} 주 동안 한 번 나온 말이 바로 다음 주에도 나온 것은 ${back.share}%였습니다(${back.all}번 가운데 ${back.back}번). ` : ''}${data.weeks.length ? `${span(data)} 주 모두 AI 세 곳 이상이 부른 가수는 매주 똑같이 물은 질문의 답에서, 나머지는 그 주의 답 전체에서` : '그 주의 답에서'} 정해 둔 소리말이 나왔는지로 맞춥니다. “음색”처럼 어떤 소리인지 알 수 없는 말은 뺐습니다.</p></details></div>`;
}

/* ---------- 첫 화면에서 ---------- */
/** Wires the game. store: get and set on this device; changed: called when what is kept changes; latest: asks which week the site has now; seen: called with the musician on show and the words settled for them. Returns {show(name), follow(name), arrived(data)}. */
export function guess({ store, changed, latest, seen = () => {} }) {
  const $ = id => document.getElementById(id), box = $('guess');
  if (!box) return null;
  let data = null, a = null, picked = [], asked = '', gone = null;       // gone: the data did not come; again() asks for it once more, when there is something to ask
  const drafts = new Map();      // picked but not settled, kept while the visitor looks at other musicians
  const kept = () => read(store.get('guess')), note = (html, choose) => { $('guess-note').innerHTML = html; if (choose) $('guess-who').closest('details').open = true; };
  const buttons = () => { for (const b of box.querySelectorAll('[data-word]')) b.setAttribute('aria-pressed', picked.includes(b.dataset.word)); };
  const unsettled = () => note(picked.length ? `고른 말 ${picked.map(said).join(' ')}. 아직 정하지 않았습니다.` : '고른 말이 없습니다.');
  function draw() {
    const mine = kept().open[a.slug];
    picked = [...(drafts.get(a.slug) || mine?.words || [])];
    $('t-guess').innerHTML = headHtml(a); $('guess-hint').innerHTML = hintHtml(a, data); $('guess-words').innerHTML = wordsHtml(a, data, picked);
    $('guess-who').value = a.slug; $('guess-drop').hidden = !mine; $('guess-go').textContent = mine ? '바꾼 말로 정하기' : '이 말로 정하기';
    if (drafts.has(a.slug)) unsettled(); else note(mine ? `${openHtml(mine)} 그 전까지는 바꿀 수 있습니다.` : '');
    $('guess-record').innerHTML = recordHtml(kept().done); seen(a, mine?.words || []);
  }
  const waiting = () => {
    note(!gone ? '가수별 자료를 받는 중입니다. 잠시 뒤 다시 눌러 주세요.' : gone.again ? '<b>가수별 자료를 받지 못해 지금은 고를 수 없습니다.</b> <button type="button">다시 하기</button>' : '이번 자료에 가수가 없어 지금은 고를 수 없습니다. 다음 측정이 나오면 다시 열립니다.');
    const b = $('guess-note').querySelector('button'); if (b) b.onclick = () => { const { again } = gone; gone = null; waiting(); again(); };
  };
  box.addEventListener('click', e => {
    const b = e.target.closest('[data-word]'); if (!b) return;
    if (!data) return waiting();
    const w = b.dataset.word;
    if (picked.includes(w)) picked = picked.filter(x => x !== w); else if (picked.length < MOST) picked.push(w); else return note('세 개까지 고를 수 있습니다. 하나를 다시 눌러 뺀 뒤 골라 주세요.');
    drafts.set(a.slug, picked); buttons(); unsettled();
  });
  $('guess-who').onchange = e => { if (!data) return waiting(); a = guessable(data).find(x => x.slug === e.target.value) || a; draw(); };
  $('guess-go').onclick = async () => {
    if (!data) return waiting();
    if (!picked.length) return note('올 것 같은 말을 하나 이상 골라 주세요.');
    const who = a, words = picked;
    if (Date.now() > Date.parse(data.week) + 7 * 864e5 && await latest() > data.week) return note('그사이 새 주의 자료가 나왔습니다. <a href="">이 쪽을 새로 열고</a> 다음 주 말을 골라 주세요.');      // a page left open since last week already has its answer out
    const all = kept(); delete all.open[who.slug]; all.open[who.slug] = { name: who.name, week: data.week, words }; store.set('guess', all);
    if (!kept().open[who.slug]) return note('이 브라우저가 저장을 막아 두어 고른 말을 남길 수 없습니다.');
    drafts.delete(who.slug); draw(); changed();
  };
  $('guess-drop').onclick = () => { const all = kept(); drafts.delete(a.slug); delete all.open[a.slug]; store.set('guess', all); draw(); changed(); $('guess-go').focus(); };
  const show = (name, stay) => {
    if (!data) { asked = name; if (gone) waiting(); return box.scrollIntoView({ block: 'start' }); }
    const found = guessable(data).find(x => x.name === name); if (found) { a = found; draw(); } else if (kept().done.some(g => g.name === name) || data.artists.some(x => x.name === name)) note(`<b>${esc(plain(name))}</b>${josa(name, '은/는')} 이번 주에 부른 AI가 세 곳이 안 되어 고를 수 없습니다. 다른 가수를 골라 주세요.`, true);
    if (!stay) box.scrollIntoView({ block: 'start' });
  };
  /** The musician just asked for: the game turns to them without moving the page. False when they cannot be guessed. */
  const follow = name => { const found = data && guessable(data).find(x => x.name === name); if (found && found !== a) { a = found; draw(); } return !!found; };
  return { show, follow, lost(again) { gone = { again }; if (asked || $('guess-note').textContent) waiting(); }, arrived(d) {
    if (!d?.artists?.length) return;
    gone = null;
    const list = guessable(d), before = $('guess-who').value; if (!list.length) return;
    data = d; const next = settle(store.get('guess'), d); if (Object.keys(kept().open).length !== Object.keys(next.open).length) store.set('guess', next);
    $('guess-who').innerHTML = [...list].sort((x, y) => x.name.localeCompare(y.name, 'ko')).map(x => `<option value="${esc(x.slug)}">${esc(plain(x.name))}</option>`).join('');
    $('guess-when').textContent = when(d.week);
    a = list.find(x => x.slug === before) || list[0]; draw(); if (asked) show(asked, true); asked = '';       // the page is already there
  } };
}
/** The line for the first screen: the marks that came with this week, else what is still waiting. */
export function guessLine(kept, week, now) {
  const { open, done } = read(kept), fresh = done.filter(g => week && (g.seen || g.on) === week), wait = Object.entries(open).map(([slug, g]) => ({ ...g, slug })).reverse(), more = n => n > 1 ? ` <span class="src">외 ${n - 1}명</span>` : '';
  return fresh.length ? `<b>지난번에 맞혀 본 말</b> ${doneHtml(fresh[0])}${more(fresh.length)} <span class="src">${entity(fresh[0].slug, `genrank.com/ko-kr/e/${esc(fresh[0].slug)}`)}</span> <a href="#t-guess" data-guess="${esc(fresh[0].name)}">다음 주도 맞히기</a>`
    : wait.length ? `<b>맞히기</b> ${openHtml(wait[0], now)}${more(wait.length)} <span class="src">${entity(wait[0].slug, `genrank.com/ko-kr/e/${esc(wait[0].slug)}`)}</span> <a href="#t-guess" data-guess="${esc(wait[0].name)}">바꾸기</a>` : '';
}
