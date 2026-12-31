// "태연처럼", week by week: the song the same sentence got in each GenRank week, and the coming Monday with a question mark.
// Built into the first HTML with one musician. In the page it follows whoever was asked for last.
import { VAGUE, choose, madeFor, songFor } from './match.js';
import { esc, entity, question, day } from './view.js';
import { due } from './guess.js';

const plain = a => a.name.replace(/\s*\([^)]*\)/g, ''), on = w => `${+w.slice(5, 7)}월 ${+w.slice(8)}일`;
/** The song for "<name>처럼" when these are the words the AIs used. */
const chosen = (a, words, ready) => choose({ words, genres: a.in, made: madeFor(a, ready) });
export const songOn = (a, words, ready) => { const c = chosen(a, words, ready); return songFor(c.mood.key, c.star.key, ready); };
const COUNT = ['', '한', '두', '세', '네'];
/** What the row says above the boxes. Only what is so for this musician: another song in some week, the same song every week, or no earlier weeks to compare. */
function leadHtml(a, list, ready) {
  const name = esc(plain(a)), n = COUNT[list.length] || list.length, blank = list.some(x => !x.clear.length) && chosen(a, [], ready).mood.why.map(x => x[1]);
  const lead = new Set(list.map(x => x.s.id)).size > 1 ? `<b>월요일마다 바뀝니다.</b> “${name}처럼”이라고 똑같이 적어도, 그 주 AI들이 쓴 말로 노래를 고릅니다.`
    : list.length > 1 ? `<b>월요일마다 AI들의 말을 새로 읽습니다.</b> “${name}처럼”은 ${n} 주 내내 같은 노래가 나왔습니다.`
      : `<b>월요일마다 AI들의 말을 새로 읽습니다.</b> “${name}처럼”은 이번 주만 보여 드립니다. 지난 주들에는 부른 AI가 세 곳이 안 되는 주가 있거나 소리말이 없었습니다.`;
  return lead + (!blank?.length ? '' : ` 어떤 소리인지 알 만한 말이 없는 주에는 ${blank.some(x => x.startsWith('이 이름으로 주문해 둔 곡')) ? '이 이름으로 주문해 둔 곡을' : '이름이 나온 장르로'} 고릅니다.`);
}
/** [{ week, clear, shown, s }], oldest first and this week last. The weeks are compared on the questions they share; when only other questions of this week brought a word, or they decide the song, their words are shown. */
export function weekSongs(a, data, ready) {
  const all = a.words.map(w => w[0]), clear = l => l.filter(w => !VAGUE.has(w)), now = a.asked && clear(a.asked).length === 0 && clear(all).length ? all : a.asked && songOn(a, a.asked, ready) === songOn(a, all, ready) ? a.asked : all;
  return [...(a.trail || []), now].map((words, i, l) => ({ week: i === l.length - 1 ? data.week : data.weeks[i], clear: clear(words), shown: clear(words).length ? clear(words) : words, s: songOn(a, words, ready) }));
}
/** Whole days from today in Korea to the Monday the next week is put up. */
export function daysTo(week, now = Date.now()) {
  if (!due(week, now)) return null;
  const today = Math.floor((now + 9 * 36e5) / 864e5);
  return Math.max(0, Math.round((Date.parse(week) + 8 * 864e5) / 864e5) - today);
}
/** The last box: how long until the next words, and what this visitor said they would be. */
export function nextHtml(week, picked = [], now) {
  const monday = due(week, now), left = now === undefined ? null : daysTo(week, now);
  return `<span class="when">${monday ? monday.replace(' 월요일', '') : '다음 주'}${left === null || !monday ? '' : `, <span>${left ? `${left}일 뒤` : '오늘'}</span>`}</span><a href="#t-guess"><i aria-hidden="true">?</i><b>${picked.length ? `내가 고른 말 ${picked.map(esc).join(', ')}` : '맞혀 보기'}</b></a>`;
}
/** a.from: for each week the slug of a question whose answer had one of the words, where it is known. */
export function weeksHtml(a, data, ready, { files, picked = [], now } = {}) {
  const list = weekSongs(a, data, ready), asked = i => a.from?.[i];
  return `<p>${leadHtml(a, list, ready)}</p>
<ol class="weeks">${list.map((x, i) => { const words = x.shown.length ? esc(x.shown.slice(0, 4).join(', ')) : '소리말 없음'; return `<li><span class="when">${i === list.length - 1 ? '이번 주' : on(x.week)}</span><a href="${files}songs/${x.s.id}/" data-play="${x.s.id}"><img src="${files}discs/${x.s.id}.png" width="44" height="44" alt=""><b>${esc(x.s.title)}</b></a><span class="words">${asked(i) && x.clear.length ? question(asked(i), words) : words}</span></li>`; }).join('')}<li class="next" id="week-next">${nextHtml(data.week, picked, now)}</li></ol>
<p class="src">출처 GenRank.com ${entity(a.slug, `${esc(plain(a))} 쪽(genrank.com/ko-kr/e/${esc(a.slug)})`)}, ${day(data.week)}</p>`;
}
