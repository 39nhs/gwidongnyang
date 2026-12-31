// data/derived.json + web/ + engine-web/out → site/ (static pages for GitHub Pages).   node scripts/build-site.mjs
// Every page carries its words in the first HTML, its own title, description and og:image, and a GenRank link next to each piece of data.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import crypto from 'node:crypto';
import { MOODS, STARS, VAGUE, asked as whoIn, wishOnly, choose, madeFor, songFor, rare, tryNext, twinGroups } from '../web/app/match.js';
import { tempo, beats, address, category, MUSIC, pickedHtml, trailHtml, padsHtml, esc, saidHtml, madeHtml, orderText, said, entity, question, day, josa, keyKo, hear, GENRANK, firstTime } from '../web/app/view.js';
import { SETS } from './wishes.mjs';
import { notices, noticeHtml, SLOW_AFTER, OLD_AFTER_DAYS, GIVE_UP_AFTER } from '../web/app/notices.js';
import { place } from '../web/app/places.js';
import { tuneHtml, base, SLOWEST, FASTEST } from '../web/app/tune.js';
import { filmHtml } from '../web/app/film.js';
import { bragHtml } from '../web/app/brag.js';
import { openButton, GROOVE } from '../web/app/deck.js';
import { talkHtml, ideas, PEOPLE } from '../web/app/talk.js';
import { guessable, guessHtml } from '../web/app/guess.js';
import { songOn as songOf, weeksHtml } from '../web/app/weeks.js';
import { head as headOf, picture } from './head.mjs';

const root = path.resolve(import.meta.dirname, '..'), web = path.join(root, 'web'), out = path.join(root, 'site');
const SITE = (process.env.SITE_URL || 'https://39nhs.github.io/gwidongnyang/').replace(/\/?$/, '/');
const REPO = process.env.REPO_URL || 'https://github.com/39nhs/gwidongnyang';
const NOTEWRIGHT = process.env.NOTEWRIGHT || path.join(root, '..', 'notewright-src');
const read = f => JSON.parse(fs.readFileSync(path.join(root, f), 'utf8'));
const d = read('data/derived.json');
const songs = fs.existsSync(path.join(web, 'songs')) ? fs.readdirSync(path.join(web, 'songs')).filter(s => fs.existsSync(path.join(web, 'songs', s, 'song.json'))).map(s => ({ id: s, ...read(`web/songs/${s}/song.json`) })) : [];
const num = n => n.toLocaleString('ko-KR');
const short = d.models.map(m => m.name);
const wide = a => a.by.filter(Boolean).length;
/* The last week in which GenRank asked more questions than the week before, if it is one of the stored weeks */
const grew = d.weeks.map((w, i, l) => i && w.questions > l[i - 1].questions && { week: w.week, from: l[i - 1].questions, to: w.questions }).filter(Boolean).at(-1);
const sumOf = k => d.weeks.reduce((s, w) => s + w[k], 0);

/* what the page needs about an artist: how many AIs used each word, never the full index */
const genreOf = Object.fromEntries(d.questions.map(q => [q.slug, q.cat.replace(/^content-music-?/, '')]));
/* For every week of the row on the first page, the question whose answer had the most of the words shown there; this week last */
const fromOf = a => {
  const now = a.asked || a.words.map(w => w[0]), plain = l => l.filter(w => !VAGUE.has(w)), shown = plain(now).length ? plain(now) : plain(a.words.map(w => w[0])), hit = q => (q.w || []).filter(w => shown.includes(w)).length;
  const best = a.quotes.reduce((x, q) => hit(q) > (x ? hit(x) : 0) ? q : x, null);
  return [...(a.trail ? (a.proof || a.trail.map(() => null)).map(p => p && plain(p[3] || []).length ? p[2] : '') : []), best?.q || ''];
};
const view = a => ({ slug: a.slug, name: a.name, ...(a.aka ? { aka: a.aka } : {}), n: wide(a) >= 3 ? a.by.reduce((x, y) => x + y, 0) : 0, words: a.words.map(([w, by]) => [w, by.length]), quotes: wide(a) >= 3 || a.only !== undefined ? a.quotes : [], ...(a.words.length || wide(a) >= 3 ? { in: [...new Set(a.q.map(q => genreOf[q]).filter(Boolean))] } : {}), ...(a.only !== undefined ? { only: a.only } : {}), ...(a.trail && wide(a) >= 3 ? { trail: a.trail, ...(a.asked ? { asked: a.asked } : {}) } : {}), ...(wide(a) >= 3 ? { from: fromOf(a) } : {}), ...(a.missed !== undefined ? { missed: a.missed } : {}), ...(a.new ? { new: 1 } : {}), ...(wide(a) >= 3 && a.apart ? { apart: 1 } : {}), ...(wide(a) >= 3 && a.back ? { back: 1 } : {}), ...(a.newWords ? { newWords: a.newWords } : {}) });
const status = fs.existsSync(path.join(root, 'data/status.json')) ? read('data/status.json') : { ok: true };      // how the last visit to the API went (fetch-genrank.mjs)
const pub = { week: d.week, ...(status.ok ? {} : { failed: status.code }), models: short, weeks: d.steady?.weeks.slice(0, -1) || [], questions: d.questions.length, answers: d.totals.answers, artists: d.artists.map(view) };
const pages = d.artists.filter(a => wide(a) >= 3), pageSlugs = new Set(pages.map(a => a.slug));
const byName = new Map(pub.artists.map(a => [a.slug, a]));
const DEFAULT = pub.artists.find(a => a.name === '루시') || pub.artists[0];
// The folder name changes with the code, so a visitor never runs a new page with an old worker.
const APP = 'app-' + crypto.createHash('sha256').update(fs.readdirSync(path.join(web, 'app')).filter(f => /\.(js|css|py)$/.test(f)).map(f => fs.readFileSync(path.join(web, 'app', f), 'utf8')).join('')).digest('hex').slice(0, 8);
const ready = songs.filter(s => s.case).map(s => ({ id: s.id, title: s.title, mood: s.case.mood, star: s.case.star, reference: s.reference || '' }));
const CSS = fs.readFileSync(path.join(web, 'app/style.css'), 'utf8'), BLOCK = /\/\* later\b[^*]*\*\/\n([\s\S]*?)\/\* :later \*\/\n/g, tight = css => css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\s+/g, ' ').replace(/ ?([{};]) ?/g, '$1').trim(), STYLE = tight(CSS.replace(BLOCK, '')), LATER = tight([...CSS.matchAll(BLOCK)].map(m => m[1]).join(''));      // the screen rules go into the first HTML of every page: one request less before the first paint
const API = process.env.API_URL || '';        // where runner/app.py answers, when it is not the same address as the pages
const og = [];

fs.rmSync(out, { recursive: true, force: true, maxRetries: 8, retryDelay: 250 });
const write = (f, text) => { const p = path.join(out, f); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, text); };
const urls = [], titles = {};      // titles: what each page put in its own <title>
function page(dir, { title, desc, card, body, head = '', poster, tool = false, index = true, broad = false, plays }) {
  const up = dir === '404' ? './' : '../'.repeat(dir.split('/').filter(Boolean).length) || './', url = dir === '404' ? SITE : SITE + dir.split('/').map(encodeURIComponent).join('/');
  const song = plays || body.match(/discs\/([\w-]+)\.png/)?.[1] || ready[[...dir].reduce((n, c) => n + c.charCodeAt(0), 0) % ready.length].id;
  og.push({ file: picture(dir), title: card?.[0] || title, sub: card?.[1] || desc, song });      // the record in the picture is a song this page plays
  if (index) urls.push(url); titles[dir] = title;
  const wrap = `wrap${broad ? ' broad' : ''}`, tab = (href, text, on) => `<a href="${href}"${on ? ' aria-current="page"' : ''}>${text}</a>`;
  const nav = dir ? TABS.map(([h, t]) => tab(up + h, t, h && dir.startsWith(h))).join('') : HOME_TABS.map(([h, t]) => tab(h, t)).join('');
  write(dir + (dir === '404' ? '.html' : 'index.html'), `<!doctype html>
<html lang="ko"><head><meta charset="utf-8">${dir === '404' ? `<base href="${new URL(SITE).pathname}">` : ''}<meta name="viewport" content="width=device-width,initial-scale=1">
${headOf({ site: SITE, dir, title, desc, index })}
<meta name="theme-color" content="#17302b"><link rel="icon" href="${up}icon.svg" type="image/svg+xml">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Black+Han+Sans&family=IBM+Plex+Sans+KR:wght@400;500;600;700&family=Nanum+Pen+Script&display=swap">
<style>
${STYLE}</style>${tool || body.includes('data-song') ? `<link rel="stylesheet" href="${up}${APP}/later.css">` : ''}${head}</head><body${API ? ` data-api="${esc(API)}"` : ''}>
<a class="skip" href="#main">본문으로</a>
<div class="bar"><div class="${wrap}"><a class="mark" href="${up}">${MARK}귀동냥</a><nav aria-label="탭">${nav}</nav><button type="button" hidden>멈추기</button></div></div>
<header class="head"><div class="${wrap}">${poster}${!poster || body.includes('class="booth"') || dir === '404' ? '' : `<img class="record" src="${up}discs/big/${song}.webp" width="640" height="640" alt="">`}</div></header>
<main id="main" class="wrap${broad ? ' broad' : ''}">${body.replaceAll('{up}', up)}</main>
<footer class="wrap${broad ? ' broad' : ''}">${CREDITS}</footer>
<script type="module" src="${up}${APP}/tabs.js"></script>${tool || body.includes('data-song') ? `<script type="module" src="${up}${APP}/app.js"></script>` : ''}</body></html>`);
}

/* The tabs at the top of the window: the parts of the first page there, the other pages everywhere else */
const HOME_TABS = [['#home', '노래 고르기'], ['#tune', '내 노래로 고치기'], ['#film', '그림과 영상'], ['#t-week', '매주 바뀌는 소리'], ['#t-same', '말이 같은 가수'], ['#t-found', '숨은 음악가'], ['#t-who', '가수별 소리말'], ['#t-bpm', 'AI가 빠뜨린 것'], ['#t-tools', '만드는 법']];
const TABS = [['', '노래 고르기'], ['songs/', '만든 노래'], ['only/', '숨은 음악가'], ['week/', '이번 주'], ['a/', '가수'], ['q/', '질문'], ['missing/', 'AI가 빠뜨린 것'], ['how/', '만드는 법']];

const CREDITS = `<p>자료 상태: ${status.ok ? `${day(d.week)} 자료를 정상으로 받았습니다` : `새 자료를 받지 못해 ${day(d.week)} 자료를 보여 드립니다`}. 자료가 비었거나, ${SLOW_AFTER / 1000}초 넘게 늦거나, 못 받았거나, API가 오류를 주거나, 자료가 묵었을 때는 화면에서 알리고 노래는 계속 들립니다. <a href="${SITE}status/">안내 다섯 가지 보기</a></p>
<p>AI 답 자료 출처: ${category('GenRank.com 음악 카테고리')}, ${day(d.week)} 측정(GenRank 방법론 7.2). 답에 이름이 나온 횟수일 뿐 음악의 품질이나 인기 순위가 아닙니다.</p>
<p>작곡 엔진 <a href="https://github.com/39nhs/notewright">notewright</a> (GPL-3.0). 녹음 악기: <a href="https://archive.org/details/SalamanderGrandPianoV3">Salamander Grand Piano V3</a>, Alexander Holm (<a href="https://creativecommons.org/licenses/by/3.0/">CC BY 3.0</a>), <a href="https://github.com/freepats/muldjordkit">MuldjordKit</a>, Lars Muldjord (<a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>). VSCO 2 CE, Emilyguitar, Meta Steel Guitar, Finger Bass YR과 World percussion(FreePats)은 모두 CC0입니다. 안내 목소리: VOICEVOX:四国めたん. 악기는 mp3로 줄이고 음역마다 골라 묶었습니다.</p>
<p>레퍼런스 소리는 이 기기 안에서만 재고 어디로도 보내지 않습니다. <a href="${REPO}">소스와 만든 방법</a></p>`;

const mark = ink => `<path d="M20 40V26a13 13 0 0 1 26 0c0 9-9 10-9 18a7 7 0 0 1-13 4" fill="none" stroke="${ink}" stroke-width="6" stroke-linecap="round"/><path d="M28 28a5 5 0 0 1 10 0" fill="none" stroke="${ink}" stroke-width="5" stroke-linecap="round"/>`;
const MARK = `<svg viewBox="8 6 48 50" aria-hidden="true">${mark('#f1dc9c')}</svg>`;

/** One text box and one reference. On an artist's page the reference is filled in and the AIs' own sentences are shown. */
const refField = a => `<div class="ref"><input id="reference" type="text" list="names" maxlength="120" value="${a ? esc(a.name) : ''}" placeholder="곡 이름이나 가수" autocomplete="off" enterkeyhint="done"><button id="file" type="button">노래 파일 넣기</button><button id="listen" type="button">마이크로 들려주기</button></div><datalist id="names"></datalist><input id="file-in" type="file" accept="audio/*,.mp3,.wav,.m4a,.ogg,.flac" hidden>
<div id="ear-note" hidden></div><div id="heard" hidden></div><div id="said">${a ? saidHtml(a, pub, true) : ''}</div>`;
const ORDER = API ? '노래 만들기' : '맞는 노래 듣기';
const readyNote = `<p class="src" id="ready"${API ? ' hidden' : ''}>로그인은 필요 없습니다. 지금 열린 시연판은 AI가 먼저 쓴 노래로 들려 드립니다. 내 말로 새로 쓰게 하려면 <a href="{up}how/#plugin">내 Claude에 플러그인을 설치</a>하면 됩니다.</p>`;
const fixForm = !API ? '' : `<form id="fix" hidden><label for="fix-wish">마음에 안 드는 곳이 있으면 적어 주세요</label><textarea id="fix-wish" rows="2" maxlength="1000" placeholder="예: 40초쯤 바이올린이 너무 높아요. 드럼은 줄여 주세요."></textarea><div class="row"><button class="go" type="submit">고쳐서 다시 만들기</button></div></form>`;
const mine = '<div id="mine" hidden></div>';
const tool = a => `<section aria-label="노래 주문"><div class="request"><p class="request-head"><b>신청곡</b><span>${a ? esc(plainName(a)) + ' 결' : 'AI가 악보로 쓴 새 노래'}</span></p><form id="ask"${a ? ` data-artist="${esc(a.slug)}"` : ''}>
<div class="field"><label for="wish">${API ? '어떤 노래를 만들까요' : '어떤 노래를 듣고 싶으세요'}</label><textarea id="wish" rows="3" maxlength="1000" placeholder="예: 비 그친 뒤 자전거 타고 나가는 느낌. 신스 말고 바이올린이 노래하고, 후렴에서 확 올라가게."></textarea></div>
<div class="field"><label for="reference">레퍼런스 곡</label>${refField(a)}</div>
<button class="go" type="submit">${ORDER}</button>${readyNote}<div id="data-note" hidden></div></form></div>
<div id="work" hidden></div>
<div id="stage" hidden><div class="stage" id="player"></div><form id="tune" class="tune" method="dialog" hidden></form><form id="brag" class="tune brag" method="dialog" hidden></form><form id="film" class="film" method="dialog" hidden></form><div class="row" id="files"></div>
${fixForm}
<div id="made"></div></div>
${mine}</section>`;
const mini = id => `<img class="mini" src="{up}discs/${id}.png" width="44" height="44" alt="" loading="lazy">`;
const songLine = s => `<li>${mini(s.id)}<div><b><a href="{up}songs/${s.id}/">${esc(s.title)}</a></b> ${esc(s.about)} <span class="src">${s.form ? `형식: ${esc(s.form)}. ` : ''}${esc(s.model)} 작곡, ${tempo(s)} BPM, ${beats(s)}, ${keyKo(s.key)}</span></div></li>`;
const missingTop = pub.artists.filter(a => !a.words.length && a.n).sort((a, b) => b.n - a.n);
const bts = missingTop[0];
const fresh = d.artists.filter(a => a.new && wide(a) >= 2), freshWords = pub.artists.filter(a => a.newWords && pageSlugs.has(a.slug)).slice(0, 12);

/** The same facts in the form search engines read. */
const ld = o => `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', ...o }).replaceAll('<', '\\u003c')}</script>`;

/* ---------- 홈: 한 줄 칸과 단추 옆에 노래가 늘 있다 ---------- */
const allAnswers = sumOf('answers'), COLS = 79;
const full = Math.floor(allAnswers / COLS), rest = allAnswers % COLS, high = full + (rest ? 1 : 0);
const dots = `<svg viewBox="0 0 ${COLS * 8} ${high * 8}" role="img" aria-label="AI 답 ${num(allAnswers)}편을 네모 하나씩 그린 그림. BPM을 적은 답은 한 편도 없습니다"><defs><pattern id="one" width="8" height="8" patternUnits="userSpaceOnUse"><rect width="6" height="6" fill="#5b7f75"/></pattern></defs><rect width="${COLS * 8}" height="${full * 8}" fill="url(#one)"/>${rest ? `<rect y="${full * 8}" width="${rest * 8}" height="8" fill="url(#one)"/>` : ''}</svg>`;
const LINE = '루시 노래처럼 비 그친 뒤 자전거 타고 나가는 느낌';
const VIDEO = 'https://youtu.be/2o7m-sCyBjs';

/* The first HTML already answers: the same rules as the button pick a song for the example line. */
const pickFor = (wish, reference = '') => {
  const artist = pub.artists.find(a => a.name === reference) || whoIn(wish, pub.artists), choice = choose({ wish: wishOnly(wish, artist), words: (artist?.words || []).map(w => w[0]), genres: artist?.in, made: madeFor(artist, ready) });
  const hit = songFor(choice.mood.key, choice.star.key, ready);
  return { artist, choice, song: songs.find(s => s.id === hit.id), ready: hit };
};
const FIRST = pickFor(LINE);
const files = s => `{up}songs/${s.id}/`;
const firstIdeas = s => { const b = base(s); return ideas(s, { value: b, min: Math.ceil(b * SLOWEST), max: Math.floor(b * FASTEST), first: b, shift: 0, off: new Set(), fx: 'none' }, d.artists, PEOPLE); };
const firstPlayer = s => `<div class="stage" id="player"><h3>${esc(s.title)}</h3><p class="facts"><span>${tempo(s)} BPM</span><span>${keyKo(s.key)}</span><span>${beats(s)}</span><span>${esc(s.model)} 작곡</span></p><div class="disc"></div><p class="part"></p><div class="deck">${openButton}</div>${talkHtml(firstIdeas(s))}<p class="groove">${GROOVE}</p>${s.greeting ? `<p class="greeting"><b>노래 앞에서 합성 목소리(VOICEVOX 시코쿠 메탄)가 밝히는 말</b> ${esc(s.greeting)}</p>` : ''}<audio controls preload="none" src="${files(s)}${s.audio}"></audio></div>`;

/* Names to press, by kind of music. Anyone else of the ${num(d.totals.artists)} can be typed. */
const GENRES = Object.entries({
  '발라드·팝': ['아이유', '성시경', '태연', '폴킴', '백예린', '김광석'],
  '밴드': ['루시', '데이식스', '자우림', 'Silica Gel', '산울림', '시나위'],
  '아이돌': ['리센느', '투모로우바이투게더', '스트레이 키즈', '방탄소년단', '코르티스'],
  '힙합·알앤비': ['빈지노', '에픽하이', '크러쉬', 'DEAN (딘)', '이센스'],
  '트로트': ['임영웅', '송가인', '이찬원', '영탁', '이미자'],
  '클래식·재즈': ['조성진', '임윤찬', '정경화', '손열음', '빌 에반스'],
  '국악': ['이날치', '황병기', '잠비나이', '악단광칠', '추다혜차지스'],
}).map(([g, names]) => [g, names.map(n => pub.artists.find(a => a.name === n)).filter(Boolean)]).filter(([, a]) => a.length);
const plainName = a => a.name.replace(/\s*\([^)]*\)/g, '');

/* What changed this week */
const listed = new Set((d.past?.at(-1)?.list || []).map(x => x[0]));      // three AIs or more named them in the questions every week shares
const changed = pub.artists.filter(a => a.newWords && pageSlugs.has(a.slug) && listed.has(a.slug)).sort((a, b) => b.n - a.n);
const clear = a => a.newWords.filter(w => !VAGUE.has(w));
const ownSong = (a, words) => { const own = madeFor(a, ready), mood = choose({ words, genres: a.in, made: own }).mood.key, star = choose({ words: [...words, ...a.words.map(w => w[0])], genres: a.in, made: own }).star.key; return songFor(mood, star, ready); };
const weekSong = a => ownSong(a, clear(a));
/* Names whose new words lead to different songs */
const headline = [];
const known = new Set(GENRES.flatMap(([, list]) => list.map(a => a.slug)));      // the names this site already introduces come first
for (const a of [...changed].sort((a, b) => known.has(b.slug) - known.has(a.slug))) if (headline.length < 6 && /^[가-힣]/.test(a.name) && clear(a).length && !headline.some(h => weekSong(h) === weekSong(a))) headline.push(a);
/* The same list in the weeks before this one: what a visitor would have found in those weeks */
const dayOf = w => `${+w.slice(5, 7)}월 ${+w.slice(8)}일`;
const past = (d.past || []).slice(0, -1).reverse().map(p => {
  const list = [];
  for (const [slug, name, words] of [...p.list].sort((a, b) => known.has(b[0]) - known.has(a[0]))) {
    const plain = words.filter(w => !VAGUE.has(w)), a = byName.get(slug);
    if (list.length < 3 && a && plain.length && /^[가-힣]/.test(name)) { const s = ownSong(a, plain); if (!list.some(x => x.s === s)) list.push({ a, plain, s }); }
  }
  return { ...p, list };
});
const thisWeek = d.past?.at(-1), pastHtml = !past.length ? '' : `<h3>지난 두 주의 목록</h3><p>${dayOf(d.week)} 주에 새 말이 붙은 ${thisWeek.n}명 가운데 ${thisWeek.n - thisWeek.again}명은 그 앞주 목록에 없던 이름입니다.</p>
<ul class="past">${past.map(p => `<li><b>${dayOf(p.week)}</b><p>${p.list.map(({ a, plain, s }) => `<a href="{up}a/${encodeURIComponent(a.slug)}/">${esc(plainName(a))}</a> ${said(plain[0])} → <a href="{up}songs/${s.id}/">${esc(s.title)}</a>`).join('<br>')}</p><span class="src">새 말이 붙은 ${p.n}명. ${p.list.map(({ a }) => entity(a.slug, `genrank.com/ko-kr/e/${esc(a.slug)}`)).join(', ')}, ${day(p.week)}</span></li>`).join('')}</ul>`;
/* "태연처럼" week by week: the same rules, with only the words of that week. Names that lead to a different song every week */
const songOn = (a, words) => songOf(a, words, ready);
const raw = new Map(d.artists.map(a => [a.slug, a])), clearIn = words => words.filter(w => !VAGUE.has(w)).length;
const turns = x => x.list.filter((w, i, l) => i && w.s !== l[i - 1].s).length;      // weeks in which another song came than the week before
const steady = d.steady, everyWeek = !steady || steady.weeks.length < 2 ? [] : pub.artists.filter(a => a.trail?.length === steady.weeks.length - 1 && /^[가-힣]+$/.test(plainName(a))).map(a => {
  const before = raw.get(a.slug).proof || [], now = a.quotes.map(q => [q.by, q.text, q.q, q.w || []]).sort((x, y) => clearIn(y[3]) - clearIn(x[3]))[0];
  const list = [...a.trail, a.asked || a.words.map(w => w[0])].map((words, i) => ({ week: steady.weeks[i], clear: words.filter(w => !VAGUE.has(w)), s: songOn(a, words), proof: i < a.trail.length ? before[i] : now }));
  return { a, list };
}).filter(({ a, list }) => list.at(-1).s === songOn(a, a.words.map(w => w[0])) && list.every(x => x.clear.length) && (new Set(list.map(x => x.s.id)).size >= 3 || turns({ list }) === list.length - 1));
const calendar = `<a class="button" href="{up}monday.ics" download="귀동냥 월요일.ics">월요일 알림을 달력에 넣기</a>`;
/* How far the AIs agree about a sound, and how often each says one */
const heardOf = d.artists.filter(a => wide(a) >= 5), agreed = heardOf.filter(a => a.words.some(([, by]) => by.length >= 5));
const speaks = short.map((name, i) => { const said = d.artists.filter(a => a.by[i]); return { name, n: said.length, k: said.filter(a => a.words.some(([, by]) => by.includes(i))).length }; }).sort((a, b) => b.k / b.n - a.k / a.n);
const pct = x => Math.round(100 * x.k / x.n);
const models = [...new Set(songs.filter(s => s.case).map(s => s.model.split(' ')[0]))];
/* ---------- 가수별 ---------- */
for (const x of pages) {
  const a = byName.get(x.slug), words = a.words.map(w => w[0]);
  const desc = words.length ? `AI 여섯 곳이 ${a.name}에게 붙인 소리말은 ${words.slice(0, 4).join(', ')}. 빠르기와 조는 노래를 들려주면 재서, 결이 가까운 새 노래를 들려 드립니다.` : `AI 여섯 곳이 ${a.name}${josa(a.name, '을/를')} ${a.n}번 불렀지만 소리를 설명한 말은 찾지 못했습니다. 노래를 들려주면 소리에서 재서 결이 가까운 새 노래를 들려 드립니다.`;
  page(`a/${x.slug}/`, { plays: ownSong(a, words).id,
    title: `${a.name} 같은 결의 새 노래: 귀동냥`, desc, tool: true, card: [`${a.name}\n같은 결의\n새 노래`, words.length ? `AI가 쓴 말: ${words.slice(0, 4).join(', ')}` : 'AI 답에 소리말 없음'],
    poster: `<h1>${esc(a.name)} 같은 결의 새 노래</h1><p class="lead">${esc(desc)}</p>`,
    body: `${tool(a)}<section aria-labelledby="w"><h2 id="w">${esc(a.name)}${josa(a.name, '이/가')} 불린 질문</h2><p>${firstTime(a) || (a.newWords ? `지난주에는 없다가 이번 주 새로 붙은 말: ${a.newWords.map(said).join(' ')}` : `${d.common < d.questions.length ? '매주 똑같이 묻는 질문에서는 ' : ''}이번 주에 새로 붙은 소리말이 없습니다.`)}</p>${trailHtml(a, pub.weeks, d.week, './')}
<ul class="lines">${x.q.slice(0, 12).map(s => { const q = d.questions.find(q => q.slug === s); return `<li><a href="{up}q/${s}/">${esc(q.text)}</a> <span class="src">${question(s, 'GenRank에서 답 보기')}, ${day(d.week)}</span></li>`; }).join('')}</ul></section>`,
  });
}
const sorted = [...pages].sort((a, b) => a.name.localeCompare(b.name, 'ko'));
page('a/', {
  title: '가수별로 시작하기: 귀동냥', desc: `AI 세 곳 이상이 부른 가수와 작곡가 ${pages.length}명. 이름을 누르면 AI들이 쓴 소리말을 보고 결이 가까운 새 노래를 들을 수 있습니다.`, card: ['누구 같은\n결로 만들까요', `가수와 작곡가 ${pages.length}명`],
  poster: `<h1>누구 같은 결로 만들까요</h1><p class="lead">추천 질문 ${d.questions.length}개에서 AI 세 곳 이상이 부른 ${pages.length}명입니다. 가나다순이며 순위가 아닙니다.</p>`,
  body: `<section><p class="src">출처: <a href="${GENRANK}/c/content-music">GenRank.com 음악 카테고리</a>, ${day(d.week)}</p><ul class="names">${sorted.map(a => `<li><a href="{up}a/${encodeURIComponent(a.slug)}/">${esc(a.name)}</a> <span class="src">${entity(a.slug, `genrank.com/ko-kr/e/${esc(a.slug)}`)}</span></li>`).join('')}</ul></section>`,
});

/* ---------- 장르별: GenRank의 하위 카테고리마다 한 쪽 ---------- */
const CATS = { kpop: 'K팝', hiphop: '힙합', pop: '팝', rock: '록', classical: '클래식', ballad: '발라드', trot: '트로트', jazz: '재즈', electronic: '전자 음악', country: '컨트리', african: '아프리카 음악', indian: '인도 음악', latin: '라틴 음악', world: '국악과 월드 뮤직', indie: '인디', rnb: '알앤비', ost: 'OST', jpop: 'J팝', ccm: 'CCM' };
const genres = Object.entries(CATS).map(([id, name]) => {
  const qs = d.questions.filter(q => q.cat === `content-music-${id}`), slugs = new Set(qs.map(q => q.slug)), sum = {};
  for (const q of qs) for (const [w, n] of q.sound) sum[w] = (sum[w] || 0) + n;
  const who = d.artists.map(a => ({ ...a, hits: a.q.filter(s => slugs.has(s)).length })).filter(a => a.hits).sort((a, b) => b.hits - a.hits || b.n - a.n);
  const words = Object.entries(sum).sort((a, b) => b[1] - a[1]), clearWords = words.map(w => w[0]).filter(w => !VAGUE.has(w)).slice(0, 4);
  return { id, name, key: `content-music-${id}`, qs, who, words, silent: who.filter(a => !a.words.length).length, answers: qs.reduce((n, q) => n + q.answers, 0), clearWords };
}).filter(g => g.qs.length);
const genreSong = g => { const c = choose({ words: g.clearWords.slice(0, 1), genre: g.id }); return songFor(c.mood.key, c.star.key, ready); };
const share = g => Math.round(100 * g.silent / g.who.length), quietest = [...genres].sort((a, b) => share(b) - share(a));
const inGenre = (g, text) => `<a href="${GENRANK}/c/${g.key}">${text}</a>`;
for (const g of genres) {
  const s = genreSong(g);
  page(`c/${g.id}/`, { plays: s.id,
    title: `AI가 말한 ${g.name}의 소리, ${day(d.week)}: 귀동냥`, desc: `${g.name} 질문 ${g.qs.length}개의 AI 답 ${g.answers}편에 ${g.who.length}명이 나왔고, ${g.silent}명은 소리 설명이 없습니다.${g.clearWords.length ? ` 어떤 소리인지 알려 주는 말은 ${g.clearWords.join(', ')} 순으로 많습니다.` : ''}`,
    card: [`AI가 말한\n${g.name}의 소리`, g.clearWords.length ? g.clearWords.join(', ') : '소리말 거의 없음'],
    poster: `<h1>AI가 말한 ${g.name}의 소리</h1><p class="lead">${g.name} 질문 ${g.qs.length}개의 답 ${g.answers}편에 ${g.who.length}명이 나왔습니다. 그 가운데 ${g.silent}명(${share(g)}%)은 이름만 있고 어떤 소리인지 설명이 없습니다.</p>`,
    body: `<section><h2>이 장르에 자주 쓴 말과 어울리는 노래</h2><p>${g.words.slice(0, 8).map(([w, n]) => `${said(w)} ${n}번`).join(', ') || '소리말이 없습니다.'}</p><p><b><a href="{up}songs/${s.id}/">${esc(s.title)}</a></b> ${esc(s.about || songs.find(x => x.id === s.id).about)}</p><p class="src">출처 ${inGenre(g, `GenRank.com ${g.name} 카테고리`)}${address('c', g.key)}, ${day(d.week)}</p></section>
<section><h2>많이 나온 이름</h2><ul class="lines">${g.who.slice(0, 20).map(a => `<li><b>${pageSlugs.has(a.slug) ? `<a href="{up}a/${encodeURIComponent(a.slug)}/">${esc(a.name)}</a>` : esc(a.name)}</b> ${a.words.length ? a.words.slice(0, 5).map(w => said(w[0])).join(' ') : '소리말 없음'} <span class="src">${entity(a.slug, `genrank.com/ko-kr/e/${esc(a.slug)}`)}</span></li>`).join('')}</ul><p class="src">답에 나온 질문 수가 많은 이름부터이며 품질 순위가 아닙니다. ${day(d.week)}</p></section>
<section><h2>이 장르의 질문</h2><ul class="lines">${g.qs.map(q => `<li><a href="{up}q/${q.slug}/">${esc(q.text)}</a> <span class="src">${question(q.slug, 'GenRank')}</span></li>`).join('')}</ul></section>`,
  });
}
page('c/', {
  title: `장르마다 다른 AI의 말, ${day(d.week)}: 귀동냥`, desc: `AI는 ${quietest[0].name} 음악가 ${share(quietest[0])}%의 소리를 설명하지 않았고, ${quietest.at(-1).name}은 ${share(quietest.at(-1))}%였습니다. 장르 ${genres.length}개를 견줍니다.`, card: ['장르마다 다른\nAI의 말', `장르 ${genres.length}개, ${day(d.week)}`],
  poster: `<h1>AI는 어떤 장르의 소리를 가장 설명하지 않을까요</h1><p class="lead">이름만 부르고 소리를 설명하지 않은 비율이 ${quietest[0].name}에서 ${share(quietest[0])}%로 가장 높고, ${quietest.at(-1).name}에서 ${share(quietest.at(-1))}%로 가장 낮습니다.</p>`,
  body: `<section><div class="scroll"><table><tr><th>장르</th><th>답</th><th>나온 이름</th><th>소리 설명이 없는 이름</th><th>자주 쓴 말</th><th>어울리는 노래</th><th>출처</th></tr>${quietest.map(g => `<tr><td><a href="{up}c/${g.id}/">${g.name}</a></td><td>${g.answers}편</td><td>${g.who.length}명</td><td>${g.silent}명 (${share(g)}%)</td><td>${g.clearWords.slice(0, 3).join(', ') || '없음'}</td><td><a href="{up}songs/${genreSong(g).id}/">${esc(genreSong(g).title)}</a></td><td>${inGenre(g, 'GenRank')}</td></tr>`).join('')}</table></div><p class="src">${day(d.week)}. 우리가 정한 소리말 사전으로 찾은 말만 셌습니다. <a href="{up}missing/#count">센 방법</a></p></section>`,
});

/* ---------- 홈 (장르별 숫자를 쓰므로 여기서 만든다) ---------- */
const later = new Date(Date.parse(d.week) + 7 * 864e5), next = `${later.getUTCMonth() + 1}월 ${later.getUTCDate()}일`;
/* Musicians only one AI named. For the table: a familiar name, the unfamiliar one described with the same word, and the only AI that knew */
const onlyOne = pub.artists.filter(a => a.only !== undefined), talkative = short.map((name, i) => ({ name, n: d.artists.filter(a => a.by[i]).length })).sort((x, y) => y.n - x.n)[0];
const spelled = a => a.name.replace(/\s*\([^)]*\)/g, '').toLowerCase(), told = a => a.quotes.find(q => q.w?.some(w => a.shared.includes(w)) && q.text.toLowerCase().includes(spelled(a)) && !q.text.startsWith('…'));
const finds = [];
for (const round of [0, 1]) for (const [, list] of GENRES) for (const from of list) {
  const hit = finds.length < 6 && finds.filter(f => list.includes(f.from)).length <= round && rare(from, pub.artists).find(a => told(a) && !finds.some(f => f.to.slug === a.slug || f.from.slug === from.slug));
  if (hit) finds.push({ from, to: hit, said: told(hit) });
}
const findSong = f => { const c = choose({ words: f.to.words.map(w => w[0]), genres: f.to.in }); return songFor(c.mood.key, c.star.key, ready); };
const findRow = f => `<li><p class="pair"><span>${pageSlugs.has(f.from.slug) ? `<a href="{up}a/${encodeURIComponent(f.from.slug)}/">${esc(plainName(f.from))}</a>` : esc(plainName(f.from))}${josa(plainName(f.from), '을/를')} 좋아하면</span> <b>${esc(plainName(f.to))}</b></p><p>${f.to.shared.map(said).join(' ')} “${esc(f.said.text)}”</p><p class="src">${esc(short[f.to.only])}만 부름. ${entity(f.to.slug, `genrank.com/ko-kr/e/${esc(f.to.slug)}`)}, ${question(f.said.q, '이 답의 질문')}, ${hear(f.to.name)}</p><p><a class="button" href="{up}songs/${findSong(f).id}/" data-play="${findSong(f).id}">${mini(findSong(f).id)}<span>${esc(findSong(f).title)}<small>이 결의 새 노래</small></span></a></p></li>`;
/* Different musicians the AIs described with exactly the same words. The pair on top: familiar, from different kinds of music, and with a quote that shows every shared word */
const alike = twinGroups(pub.artists), alikeAll = alike.reduce((n, g) => n + g.length, 0), described = pub.artists.filter(a => a.words.length >= 2).length;
/** One quote with every one of the words, or else two that have them between them. */
const proof = a => { const all = qs => a.words.every(([w]) => qs.some(q => q.w?.includes(w))), one = a.quotes.find(q => all([q])); if (one) return [one]; for (const q of a.quotes) for (const r of a.quotes) if (all([q, r])) return [q, r]; return null; };
const old = a => a.in?.length && a.in.every(g => g === 'classical'), apartIn = (a, b) => !a.in?.some(c => b.in?.includes(c));
const twinPairs = alike.map(g => {
  const list = [...g].sort((a, b) => known.has(b.slug) - known.has(a.slug) || b.n - a.n), a = list[0], b = list.slice(1).filter(x => pageSlugs.has(x.slug)).sort((x, y) => apartIn(a, y) - apartIn(a, x) || !!proof(y) - !!proof(x) || y.n - x.n)[0];
  return b && pageSlugs.has(a.slug) && { a, b, words: a.words.map(w => w[0]), score: 12 * (!!old(a) !== !!old(b)) + 8 * known.has(a.slug) + 4 * apartIn(a, b) + 4 * !!(proof(a) && proof(b)), n: a.n + b.n };
}).filter(Boolean).sort((x, y) => y.score - x.score || y.n - x.n);
const nameLink = a => pageSlugs.has(a.slug) ? `<a href="{up}a/${encodeURIComponent(a.slug)}/">${esc(plainName(a))}</a>` : esc(plainName(a));
const twinSlip = (a, words) => { const quotes = proof(a) || a.quotes.slice(0, 1); return `<div class="request"><p class="request-head"><b>신청곡</b></p><p class="like"><b>${nameLink(a)}</b>처럼</p><p class="pen">${words.map(esc).join(', ')}</p><p class="src">${quotes.map(q => `“${esc(q.text)}” ${esc(short[q.by])}, ${question(q.q, `genrank.com/ko-kr/q/${esc(q.q)}`)}. `).join('')}${entity(a.slug, `genrank.com/ko-kr/e/${esc(a.slug)}`)}</p></div>`; };
const twinRow = p => `<li><p class="who">${nameLink(p.a)} <i>=</i> ${nameLink(p.b)}</p><p>${p.words.map(said).join(' ')}</p><p class="src">${entity(p.a.slug, `genrank.com/ko-kr/e/${esc(p.a.slug)}`)}, ${entity(p.b.slug, `genrank.com/ko-kr/e/${esc(p.b.slug)}`)}</p></li>`;
const pair = twinPairs[0], pairNames = pair && [plainName(pair.a), plainName(pair.b)];
const sameHtml = !pair ? '' : `<section class="same" aria-labelledby="t-same"><h2 id="t-same">AI가 쓴 소리말만 보면 ${esc(pairNames[0])}${josa(pairNames[0], '과/와')} ${esc(pairNames[1])}${josa(pairNames[1], '은/는')} 똑같습니다</h2>
<p>AI ${short.length}곳이 이번 주에 두 음악가의 소리를 설명한 낱말만 옮겨 적으면 똑같은 쪽지가 됩니다. 소리말을 두 가지 이상 들은 음악가 ${described}명 가운데 <b>${alikeAll}명</b>에게 이렇게 낱말까지 똑같은 다른 음악가가 있습니다. 이런 말만 주고받아서는 누구 같은 소리인지 전해지지 않습니다.</p>
<div class="slips">${twinSlip(pair.a, pair.words)}${twinSlip(pair.b, pair.words)}</div>
<ul class="pairs">${twinPairs.slice(1).sort((x, y) => apartIn(y.a, y.b) - apartIn(x.a, x.b) || y.n - x.n).slice(0, 8).map(twinRow).join('')}</ul>
<div class="row"><a class="button go" href="#file">내 노래를 넣어 빠르기와 조로 가르기</a><a class="button" href="{up}same/">${alike.length}묶음 모두 보기</a></div>
<p class="src">출처 ${category('GenRank.com 음악 카테고리')}, ${day(d.week)}. 정해 둔 소리말 ${Object.values(d.groups).flat().length}가지로 견준 것이라, 사전에 없는 표현의 차이는 놓칠 수 있습니다. <a href="{up}missing/#count">센 방법</a></p></section>
`;
/* All the other AIs named them; this one did not, under any spelling, in any of its answers (derive.py) */
/* The most named one with a Korean name leads: visitors read this page in Korean */
const hangul = a => /^[가-힣]/.test(a.name), leadFirst = l => { const a = l.find(hangul); return a ? [a, ...l.filter(x => x !== a)] : l; };
const total = a => a.by.reduce((x, y) => x + y, 0), missedBy = short.map((name, i) => ({ name, i, list: leadFirst(d.artists.filter(a => a.missed === i).sort((a, b) => total(b) - total(a))) })).filter(m => m.list.length).sort((a, b) => hangul(b.list[0]) - hangul(a.list[0]) || total(b.list[0]) - total(a.list[0]));
const others = short.length - 1, missedAll = missedBy.reduce((n, m) => n + m.list.length, 0), top = missedBy[0];
const missedSong = a => { const p = byName.get(a.slug), words = p.words.map(w => w[0]); return (words.some(w => !VAGUE.has(w)) || madeFor(p, ready) || p.in?.length) && ownSong(p, words); };      // by the kind of music when the AIs said nothing about the sound
/** Names whose songs differ come first, so one song does not fill the list. */
const apart = list => { const heard = new Set(), first = [], rest = []; for (const a of list) { const s = missedSong(a); (s && !heard.has(s.id) ? (heard.add(s.id), first) : rest).push(a); } return [...first, ...rest]; };
const missedLine = (a, song) => { const s = song && missedSong(a); return `<li><a href="{up}a/${encodeURIComponent(a.slug)}/">${esc(plainName(a))}</a> 다른 ${others}곳은 ${total(a)}번 <span class="src">${entity(a.slug, `genrank.com/ko-kr/e/${esc(a.slug)}`)}</span>${s ? `<a class="button" href="{up}songs/${s.id}/" data-play="${s.id}">${mini(s.id)}<span>${esc(s.title)}<small>${byName.get(a.slug).words.some(([w]) => !VAGUE.has(w)) || madeFor(byName.get(a.slug), ready) ? '이 결의 새 노래' : '이 장르의 새 노래'}</small></span></a>` : ''}</li>`; };
/* The roll call: one circle for each AI, as wide as the times it said the name. The AI that never did leaves an open one */
const rollRow = (a, m) => { const s = missedSong(a), most = Math.max(...m.list.flatMap(x => x.by)); return `<li><p class="who"><a href="{up}a/${encodeURIComponent(a.slug)}/">${esc(plainName(a))}</a> <span class="src">${entity(a.slug, `genrank.com/ko-kr/e/${esc(a.slug)}`)}</span></p><p class="seats" role="img" aria-label="${esc(a.by.map((n, i) => `${short[i]} ${n}번`).join(', '))}">${a.by.map((n, i) => i === m.i ? '<i class="gone">0</i>' : `<i style="--d:${Math.round(24 + 18 * Math.sqrt(n / most))}px">${n}</i>`).join('')}</p>${s ? `<a class="button" href="{up}songs/${s.id}/" data-play="${s.id}">${mini(s.id)}<span>${esc(s.title)}<small>${byName.get(a.slug).words.some(([w]) => !VAGUE.has(w)) || madeFor(byName.get(a.slug), ready) ? '이 결의 새 노래' : '이 장르의 새 노래'}</small></span></a>` : ''}</li>`; };
everyWeek.sort((x, y) => (y.a.slug === pair?.a.slug) - (x.a.slug === pair?.a.slug) || turns(y) - turns(x) || known.has(y.a.slug) - known.has(x.a.slug) || y.a.n - x.a.n);
if (turns(everyWeek[1] || { list: [] }) === (steady?.weeks.length || 0) - 1) everyWeek.splice(0, Infinity, ...everyWeek.filter(x => turns(x) === x.list.length - 1));      // two or more whose song changed every single week: only those are the examples
const star1 = everyWeek[0], sayings = x => x.clear.slice().sort().join(), always = star1 && turns(star1) === star1.list.length - 1 && star1.list.every((x, i, l) => !i || sayings(x) !== sayings(l[i - 1]));      // always: every week brought other words and another song than the week before
const starName = star1 && plainName(star1.a), source = a => entity(a.slug, `genrank.com/ko-kr/e/${esc(a.slug)}`);
const sameEvery = (steady?.same || []).map(s => byName.get(s)).filter(Boolean).sort((a, b) => /^[가-힣]/.test(b.name) - /^[가-힣]/.test(a.name) || b.n - a.n);
const played = guessable(pub), firstGuess = star1 && played.find(a => a.slug === star1.a.slug) || played[0], gameHtml = !firstGuess ? '' : guessHtml(firstGuess, pub, [firstGuess, ...everyWeek.slice(0, 3).map(x => x.a).filter(a => a.slug !== firstGuess.slug && played.some(p => p.slug === a.slug))], calendar);
const weekWords = ['', '한', '두', '세', '네'][steady?.weeks.length] || '';
const steadyHtml = !star1 ? '' : `<p>GenRank가 AI ${short.length}곳에 똑같은 음악 질문 ${d.common}개를 물은 ${weekWords} 주의 답을 견줬습니다. ${weekWords} 주 모두 소리말을 들은 음악가 ${steady.n}명 가운데 <b>내내 같은 말을 들은 사람은 ${steady.same.length}명</b>${sameEvery.length ? `(${sameEvery.slice(0, 3).map(a => esc(plainName(a))).join(', ')}${sameEvery.length > 3 ? ' 등' : ''})` : ''}뿐이고, 나온 말의 ${Math.round(100 - steady.kept / steady.said * 100)}%는 다음 주에 사라졌습니다. 그래서 “${esc(starName)}처럼”이라고 똑같이 적어도 ${always ? '매주 지난주와' : '그 주에 온 말에 따라'} 다른 노래가 나옵니다.</p>
<ul class="past trails">${everyWeek.slice(0, 3).map(({ a, list }) => `<li><b>${nameLink(a)}</b><p>${list.map(x => `${dayOf(x.week)} ${x.clear.map(said).join(' ')} → <a href="{up}songs/${x.s.id}/" data-play="${x.s.id}">${esc(x.s.title)}</a>${x.proof ? `<span class="src">“${esc(x.proof[1])}” ${esc(short[x.proof[0]])}, ${question(x.proof[2], 'GenRank에서 이 질문 보기')}</span>` : ''}`).join('')}</p><span class="src">출처 GenRank.com, ${source(a)}, ${dayOf(steady.weeks[0])}부터 ${dayOf(d.week)} 주까지</span></li>`).join('')}</ul>
<p class="src">AI ${short.length}곳 가운데 3곳 이상이 부른 음악가만 셌습니다. AI의 답은 물을 때마다 달라질 수 있어, 그 가수의 소리가 바뀌었다는 뜻은 아닙니다.${d.common < d.questions.length ? ` 지금은 질문이 ${d.questions.length}개지만 주끼리는 매주 똑같이 물은 ${d.common}개만 견줍니다.` : ''} 출처 ${category('GenRank.com 음악 카테고리')}, ${day(d.week)}</p>`;
const missedHtml = top ? `<section class="roll-call" aria-labelledby="t-found"><h2 id="t-found">${esc(top.name)}${josa(top.name, '은/는')} ${esc(plainName(top.list[0]))}${josa(plainName(top.list[0]), '을/를')} 한 번도 부르지 않았습니다</h2>
<p>이번 주 음악 질문 ${d.questions.length}개를 똑같이 물었을 때 다른 AI ${others}곳은 모두 ${esc(plainName(top.list[0]))}${josa(plainName(top.list[0]), '을/를')} 불렀습니다(합쳐서 ${total(top.list[0])}번). 이렇게 한 곳만 빼놓은 음악가가 ${missedAll}명입니다. 동그라미 하나가 AI 한 곳이고, 안의 숫자가 부른 횟수입니다. 쓰는 AI의 이름을 누르면 그 AI가 빼놓은 음악가가 나옵니다.</p>
<div class="seats names-of" role="group" aria-label="쓰는 AI">${short.map((n, i) => missedBy.some(m => m.i === i) ? `<button type="button" data-ai="${i}" aria-pressed="${i === top.i}">${esc(n)}</button>` : `<b>${esc(n)}</b>`).join('')}</div>
${missedBy.map((m, k) => `<div data-missed="${m.i}"${k ? ' hidden' : ''}><ul class="roll">${apart(m.list).slice(0, 6).map(a => rollRow(a, m)).join('')}</ul></div>`).join('\n')}
<p class="src">출처 ${category('GenRank.com 음악 카테고리')}, ${day(d.week)}. 질문마다 AI의 답 한 편씩을 보았고, 답 원문에서 한글과 영문 표기를 모두 찾았습니다. 그 AI가 모르는 이름이라는 뜻은 아닙니다. <a href="{up}only/#missed">${missedAll}명 모두 보기</a></p></section>
` : '';
/* What the songs were made with, counted in their scores */
const written = songs.filter(s => s.case), scores = written.map(s => read(`web/songs/${s.id}/play.json`)), withIt = test => written.filter((s, i) => scores[i].parts.some(x => test(x, x.effects || {})) || Object.values(scores[i].buses).some(e => test({}, e))), heardTools = new Set();
const hearIt = test => { const l = withIt(test), s = l.find(x => !heardTools.has(x.id)) || l[0]; if (!s) return ''; heardTools.add(s.id); return `<a href="{up}songs/${s.id}/" data-play="${s.id}">${esc(s.title)}</a>`; };
const TOOLS = [
  ['악기 만들기', '녹음 하나를 건반 전체의 악기로 만듭니다(샘플링). 음역과 세기마다 다른 녹음을 골라 씁니다', `녹음 ${new Set(scores.flatMap(p => p.sounds)).size}개. 위에서는 내 목소리로 해 볼 수 있습니다`],
  ['앰프와 캐비닛', '깨끗한 기타 녹음을 앰프로 찌그러뜨리고 스피커 통의 울림을 입힙니다', hearIt((x, e) => e.Amp)],
  ['이퀄라이저, 컴프레서', '악기끼리 가리는 높이를 깎고 크기를 고르게 합니다', hearIt((x, e) => e.Compressor && e.Eq)],
  ['메아리와 울림', '메아리는 곡이 느려지면 함께 느려지고, 울림은 여러 악기가 한 방을 나눠 씁니다', hearIt((x, e) => e.EchoWet)],
  ['오토메이션', '음량을 곡의 흐름에 따라 그려 넣습니다', hearIt(x => x.volume)],
  ['음 꺾기', '음과 음 사이를 미끄러지고 떱니다', hearIt(x => x.bends)],
];
const toolsHtml = `<div class="scroll"><table class="tools"><thead><tr><th scope="col">도구</th><th scope="col">하는 일</th><th scope="col">들어 볼 노래</th></tr></thead><tbody>${TOOLS.map(([a, b, c]) => `<tr><th scope="row">${a}</th><td>${b}</td><td>${c}</td></tr>`).join('')}</tbody></table></div>`;
/* How many different performances the dials give: every whole BPM they reach, in twelve keys */
const plays = songs.filter(s => s.case).reduce((n, s) => n + (Math.floor(base(s) * FASTEST) - Math.ceil(base(s) * SLOWEST) + 1) * 12, 0);
/* Pages worth sending: one musician, one kind of music, one question, each with its own address, title and preview picture */
const askTitle = q => `${q.text} AI가 답한 소리와 새 노래: 귀동냥`;
const asked = d.questions.find(q => q.slug === 'drama-ost-singers') || d.questions[0];
const sends = [[`a/${(star1?.a || DEFAULT).slug}/`], [`c/${genres.find(g => g.id === 'trot')?.id || genres[0].id}/`], [`q/${asked.slug}/`, askTitle(asked)]].map(([dir, title]) => ({ dir, title: (title || titles[dir]).replace(/: 귀동냥$/, ''), url: SITE + dir }));
page('', {
  title: '귀동냥: 느낌과 레퍼런스로 찾는, AI가 쓴 새 노래', tool: true, broad: true, poster: '',
  desc: `좋아하는 뮤지션과 느낌을 한 줄 적거나 단추를 누르면, AI가 악보로 쓴, 결이 맞는 새 노래가 바로 나옵니다. 노래 파일을 넣으면 그 빠르기와 조로 브라우저가 다시 연주합니다.`,
  plays: FIRST.song.id, card: ['좋아하는 노래와\n같은 결의\n새 노래', '한 줄 적거나 단추를 누르면 바로 들립니다'],
  head: ld({ '@type': 'WebApplication', name: '귀동냥', url: SITE, inLanguage: 'ko', applicationCategory: 'MultimediaApplication', operatingSystem: 'Web', isAccessibleForFree: true, isBasedOn: 'https://www.genrank.com/ko-kr', hasPart: sends.map(x => ({ '@type': 'WebPage', name: x.title, url: SITE + x.dir.split('/').map(encodeURIComponent).join('/'), image: SITE + encodeURI(picture(x.dir)) })) }),
  body: `<section id="home" aria-label="노래 고르기"><div class="choose"><h1>좋아하는 노래와 같은 결의 새 노래를 들려 드려요</h1>
<p class="lead">AI에게 “이 가수처럼 만들어 줘” 다음에 뭐라고 적을지 막혔을 때 엽니다.<span class="more-words"> 고른 노래는 음 하나까지 고치고, 흥얼거린 선율로도 바꿉니다.</span></p>
<div class="request"><p class="request-head"><b>신청곡</b><span>AI가 악보로 쓴 새 노래를 틀어 드립니다</span></p><form id="ask"><label for="wish">좋아하는 뮤지션과 느낌을 한 줄로 적어 보세요</label><div class="line"><input id="wish" type="text" maxlength="300" autocomplete="off" enterkeyhint="go" placeholder="예: 루시처럼 비 그친 뒤" data-example="${LINE}"><button class="go" type="submit">노래 듣기</button></div>
<input id="reference" type="hidden"><datalist id="names"></datalist><input id="file-in" type="file" accept="audio/*,.mp3,.wav,.m4a,.ogg,.flac" hidden>
<div class="try" id="try"><div class="tabs" role="group" aria-label="예시 문장 묶음">${Object.keys(SETS).map((k, i) => `<button type="button" data-set="${k}" aria-pressed="${!i}">${k}</button>`).join('')}</div>
<div class="sets">${Object.entries(SETS).map(([k, list], i) => `<p data-in="${k}"${i ? '' : ' class="on"'}>${list.map(([, w]) => `<button type="button" class="chip" data-wish="${esc(w)}">${esc(w)}</button>`).join('')}</p>`).join('')}</div><button type="button" class="more-try" aria-expanded="false" aria-controls="try">펼치기</button></div>
<div id="tell" hidden></div><div id="data-note" hidden></div></form><div id="again" hidden></div>
<div id="pads">${padsHtml(FIRST.ready.mood, FIRST.ready.star)}</div></div></div>
<div id="now"><div id="stage">${firstPlayer(FIRST.song)}</div></div>
<div id="work" class="note busy" data-example="${FIRST.song.id}">${pickedHtml({ choice: FIRST.choice, song: { ...FIRST.ready, title: FIRST.song.title }, weeks: pub.weeks, artist: FIRST.artist, rare: tryNext(FIRST.artist, pub.artists), models: short, week: d.week, example: LINE, pads: false, at: files(FIRST.song) })}</div>
<div class="by">${firstGuess ? `<div class="weekly"><div class="days"><div id="week-row" data-slug="${esc(firstGuess.slug)}" data-week="${d.week}">${weeksHtml(firstGuess, pub, ready, { files: '{up}' })}</div>${star1 ? `<p class="src">${weekWords} 주 모두 소리말을 들은 음악가 ${steady.n}명 가운데 내내 같은 말을 들은 사람은 ${steady.same.length}명뿐입니다. <a href="#t-week">AI들이 쓴 문장 보기</a></p>` : ''}</div>${gameHtml}</div>` : `<p class="weekly"><b>월요일마다 바뀝니다.</b> 이번 주에 새로 붙은 말: ${headline.slice(0, 3).map(a => `${esc(a.name)} “${esc(clear(a)[0])}”(${entity(a.slug, `genrank.com/ko-kr/e/${esc(a.slug)}`)})`).join(', ')}. 출처 GenRank.com, ${day(d.week)}. <a href="#t-week">새 말과 어울리는 노래 듣기</a></p>`}</div><div class="by ear"><div class="by-ear"><b>내 노래의 빠르기와 조에 맞춰 듣기</b><button id="file" type="button">노래 파일 넣기</button><button id="listen" type="button">마이크로 들려주기</button></div><div id="ear-note" hidden></div><div id="heard" hidden></div>
<p>AI 답에는 BPM 숫자가 없습니다. 노래를 넣으면 이 기기가 빠르기를 재서, 고른 곡을 그 빠르기와 조로 다시 연주합니다. 소리는 어디로도 보내지 않습니다.</p>
<p class="src">노래는 음악 생성 AI 없이 LLM이 악보로 쓰고, 작곡 엔진이 녹음 악기로 연주합니다. <a href="{up}how/#server">작곡 서버</a>를 켜면 적은 말로 그 자리에서 새로 쓰고, 지금 열린 시연판은 ${models.join('와 ')}가 먼저 쓴 노래로 들려 드립니다.</p></div><form id="tune" class="tune" method="dialog">${tuneHtml(FIRST.song)}</form><form id="brag" class="tune brag" method="dialog">${bragHtml()}</form><form id="film" class="film" method="dialog">${filmHtml(FIRST.song)}</form></section>
<section class="sheet" aria-labelledby="t-week"><h2 id="t-week">${star1 ? always ? `AI가 말하는 ${esc(starName)}의 소리는 매주 바뀝니다` : `${weekWords} 주 내내 같은 소리말을 들은 음악가는 ${steady.n}명 가운데 ${steady.same.length}명뿐입니다` : '이번 주 AI들이 새로 한 말과 어울리는 노래'}</h2>${steadyHtml}
<h3>이번 주에 새로 붙은 말과 어울리는 노래</h3><p>GenRank는 ${next} 일요일에 다시 재고, 월요일에 이 목록과 나오는 노래가 바뀝니다. 받은 노래는 이 기기에 남고, 다시 오면 그 가수에게 새로 붙은 말을 신청곡 쪽지에서 알려 드립니다.</p>
<ul class="news">${headline.filter(a => !everyWeek.slice(0, 3).some(x => x.a.slug === a.slug)).filter((a, i, l) => l.length < 3 || i < l.length - l.length % 3).map(a => `<li><a href="{up}a/${encodeURIComponent(a.slug)}/">${esc(a.name)}</a> ${clear(a).slice(0, 2).map(said).join(' ')} <span class="src">${entity(a.slug, `genrank.com/ko-kr/e/${esc(a.slug)}`)}</span><a class="button" href="{up}songs/${weekSong(a).id}/" data-play="${weekSong(a).id}">${mini(weekSong(a).id)}<span>${esc(weekSong(a).title)}<small>${MOODS[weekSong(a).mood].replace(/ 곡$/, '')} ${STARS[weekSong(a).star]}</small></span></a></li>`).join('')}</ul>
<p class="src"><a href="{up}week/">새 말이 붙은 ${changed.length}명 모두 보기</a>. 출처 ${category('GenRank.com 음악 카테고리')}, ${day(d.week)}</p></section>
${sameHtml}${missedHtml}<section class="found"${top ? '' : ' id="t-found"'}><h2>AI 한 곳에만 물었다면 몰랐을 음악가 ${onlyOne.length}명</h2>
<p>거꾸로 한 곳만 부른 이름도 있습니다. 이번 주 AI ${short.length}곳이 부른 음악가 ${num(d.artists.length)}명 가운데 ${onlyOne.length}명은 한 곳의 답에만 나왔습니다. 이름을 가장 많이 댄 ${talkative.name}도 ${talkative.n}명에 그쳤습니다. 여러 AI의 답을 나란히 잰 GenRank 자료에서, 좋아하는 가수와 장르도 소리말도 겹치는 낯선 이름을 찾았습니다.</p>
<ul class="finds">${finds.map(findRow).join('\n')}</ul>
<p class="src">출처 ${category('GenRank.com 음악 카테고리')}, ${day(d.week)}. 인기나 품질 순위가 아닙니다. <a href="{up}only/">${onlyOne.length}명 가운데 소리 설명까지 있는 ${onlyOne.filter(a => a.words.length).length}명을 소리말로 찾기</a></p></section>
<section aria-labelledby="t-who"><h2 id="t-who">이 가수의 소리를 AI는 뭐라고 했을까요</h2><div class="two"><div>
<div class="tabs" role="group" aria-label="장르">${GENRES.map(([g]) => `<button type="button" data-genre="${g}" aria-pressed="${g === '밴드'}">${g}</button>`).join('')}</div>
${GENRES.map(([g, list]) => `<div class="cases names-row" role="group" aria-label="${g}" data-names="${g}"${g === '밴드' ? '' : ' hidden'}>${list.map((a, i) => `<button type="button" data-who="${esc(a.name)}" aria-pressed="${g === '밴드' && !i}">${esc(plainName(a))}</button>`).join('')}</div>`).join('\n')}
<p class="src"><a href="{up}a/">가수 ${pages.length}명 모두 보기</a>, <a href="{up}q/">질문 ${d.questions.length}개로 보기</a>, <a href="{up}c/${genres[0].id}/">장르로 보기</a></p></div>
<div class="panel"><div id="who">${saidHtml(GENRES.find(([g]) => g === '밴드')[1][0], pub, true)}</div><button type="button" class="go" id="who-go">${esc(plainName(GENRES.find(([g]) => g === '밴드')[1][0]))} 결로 노래 듣기</button></div></div></section>
<section aria-labelledby="t-send"><h2 id="t-send">친구가 좋아하는 가수나 장르를 골라 보내 보세요</h2><p>가수, 장르, 질문마다 주소가 따로 있어, 메신저에 붙이면 그 쪽의 제목과 그림이 미리보기로 뜹니다.</p>
<ul class="sends">${sends.map(x => `<li><a href="{up}${x.dir.split('/').map(encodeURIComponent).join('/')}"><img src="{up}${encodeURI(picture(x.dir))}" width="1200" height="630" loading="lazy" alt=""><b>${esc(x.title)}</b></a><span class="src">${esc(x.url.replace('https://', ''))}</span></li>`).join('')}</ul></section>
<section class="booth" aria-labelledby="t-bpm"><h2 id="t-bpm">AI의 음악 추천 답 ${num(allAnswers)}편에 “BPM”은 0번</h2>
<figure>${dots}<figcaption>네모 하나가 AI 답 한 편입니다. BPM을 적은 답을 밝게 칠했더니 밝은 칸이 하나도 없습니다.</figcaption></figure>
<div class="two"><div><p>${d.weeks.length}주치 답은 모두 약 ${Math.round(sumOf('characters') / 1e4)}만 자입니다. 가수 이름만 대고 노래를 시키면 AI는 빠르기를 짐작해서 써야 합니다. 노래 파일을 넣으면 귀동냥이 빠르기와 조를 재서 고른 노래를 그에 맞춰 다시 연주하고, 주문서에도 적습니다.</p>
<p class="src">출처 ${category('GenRank.com 음악 카테고리')}${address('c', MUSIC)}, ${day(d.weeks[0].week)}부터 ${day(d.week)}까지. <a href="{up}missing/#count">어떻게 셌는지 보기</a></p></div>
<ul class="lines"><li><b>${quietest[0].name} 음악가의 ${share(quietest[0])}%</b>는 이름만 나오고 소리 설명이 없습니다. ${quietest.at(-1).name}는 ${share(quietest.at(-1))}%입니다. <span class="src">${inGenre(quietest[0], `GenRank ${quietest[0].name}`)}, ${inGenre(quietest.at(-1), `GenRank ${quietest.at(-1).name}`)}, ${day(d.week)}. <a href="{up}c/">장르 ${genres.length}개 견주기</a></span></li>
<li>AI 다섯 곳 이상이 부른 음악가 <b>${heardOf.length}명 중 ${agreed.length}명</b>만 소리를 다섯 곳 이상이 같은 말로 설명했습니다. <span class="src">${agreed.map(a => entity(a.slug, esc(a.name))).join(', ')}, ${day(d.week)}</span></li></ul></div></section>
<section aria-labelledby="t-tools"><h2 id="t-tools">LLM이 음표만 쓰지 않고 소리까지 만집니다</h2><p>작곡 엔진 <a href="https://github.com/39nhs/notewright">notewright</a>에는 LLM이 글로 부리는 작곡 도구가 들어 있습니다. 실제로 쓴 노래를 눌러 들어 보세요.</p>${toolsHtml}</section>
<section class="folds"><details class="fold"><summary><h2 id="how-title">“${esc(FIRST.song.title)}”${josa(FIRST.song.title, '을/를')} 이렇게 만들었습니다</h2></summary><div id="made">${madeHtml(FIRST.song, false)}<p><a href="${files(FIRST.song)}">찾아 읽은 곡과 주문서까지 모두 보기</a></p></div><div class="row" id="files"><a class="button" href="${files(FIRST.song)}">기록 모두 보기</a></div>${fixForm}</details>
<details class="fold"><summary><h2>내 Claude에서 새로 만들려면</h2></summary><ol><li>Claude Code에 작곡 플러그인 <a href="https://github.com/39nhs/notewright">notewright</a>를 설치합니다. <a href="{up}how/#plugin">준비할 것</a>
<pre class="code">/plugin marketplace add 39nhs/notewright
/plugin install notewright@notewright</pre></li><li>아래 주문서를 붙여 넣습니다. 위에서 적은 말이나 누른 단추대로 바뀝니다.<pre class="code" id="order">${esc(orderText({ wish: LINE, artist: FIRST.artist, week: d.week }))}</pre><button type="button" class="go" id="copy">주문서 복사</button></li></ol></details>
${mine}<p class="more"><a href="{up}same/">말이 같은 가수</a><a href="{up}only/">한 곳만 부른 음악가</a><a href="{up}status/">자료 상태</a><a href="{up}a/">가수</a><a href="{up}q/">질문</a><a href="{up}songs/">만든 노래</a><a href="{up}c/">장르마다 다른 말</a><a href="{up}missing/">AI가 빠뜨린 것</a><a href="{up}how/">만드는 법</a><a href="${VIDEO}">시연 영상</a></p></section>`,
});

/* ---------- 질문별 ---------- */
for (const q of d.questions) {
  const top = q.top.map(s => byName.get(s)).filter(Boolean), silent = top.filter(a => !a.words.length);
  const desc = `“${q.text}” AI 답 ${q.answers}편에 나온 이름과 소리말입니다. ${q.sound.length ? `자주 쓴 말은 ${q.sound.slice(0, 3).map(s => s[0]).join(', ')}. ` : '소리를 설명한 말은 찾지 못했습니다. '}마음에 드는 결로 새 노래를 들어 보세요.`;
  page(`q/${q.slug}/`, {
    title: askTitle(q), desc, card: [q.text, q.sound.length ? `AI가 쓴 말: ${q.sound.slice(0, 4).map(s => s[0]).join(', ')}` : 'AI 답에 소리말 없음'],
    poster: `<h1>${esc(q.text)}</h1><p class="lead">AI 답 ${q.answers}편에 ${q.named}명이 나왔습니다. 그 소리를 어떻게 말했는지 보고, 마음에 드는 결로 새 노래를 들어 보세요.</p>`,
    body: `<section><h2>이름과 소리말</h2><p class="src">출처 ${question(q.slug, 'GenRank.com의 이 질문 쪽')}, ${day(d.week)}. 자주 나온 이름부터 ${top.length}명이며 품질 순위가 아닙니다.</p>
<ul class="lines">${top.map(a => `<li><b>${pageSlugs.has(a.slug) ? `<a href="{up}a/${encodeURIComponent(a.slug)}/">${esc(a.name)}</a>` : esc(a.name)}</b> ${a.words.length ? a.words.slice(0, 5).map(w => said(w[0])).join(' ') : '소리말 없음'} <span class="src">${entity(a.slug, `genrank.com/ko-kr/e/${esc(a.slug)}`)}</span></li>`).join('')}</ul>
<p>${silent.length ? `${top.length}명 가운데 ${silent.length}명은 이름만 나오고 소리말이 없습니다. ` : ''}빠르기를 숫자로 적은 답은 한 편도 없습니다.</p><p><a class="button go" href="{up}">이 가운데 한 결로 노래 듣기</a></p></section>`,
  });
}
page('q/', {
  title: '음악 추천 질문별로 시작하기: 귀동냥', desc: `“노래 잘하는 팝 가수 추천해 줘” 같은 질문 ${d.questions.length}개에서 AI가 소리를 어떻게 말했는지 보고 새 노래를 듣습니다.`, card: ['어떤 질문에서\n시작할까요', `음악 추천 질문 ${d.questions.length}개`],
  poster: `<h1>어떤 질문에서 시작할까요</h1><p class="lead">사람들이 AI에게 묻는 음악 질문 ${d.questions.length}개와, 그 답에 자주 나온 소리말입니다.</p>`,
  body: `<section><h2>장르로 보기</h2><p>${genres.map(g => `<a href="{up}c/${g.id}/">${g.name}</a>`).join(', ')}</p></section><section><p class="src">출처: ${category('GenRank.com 음악 카테고리')}, ${day(d.week)}</p><ul class="lines">${d.questions.map(q => `<li><a href="{up}q/${q.slug}/">${esc(q.text)}</a> <span class="src">${q.sound.length ? `소리말 ${q.sound.slice(0, 4).map(s => s[0]).join(', ')}` : '소리말 없음'} · ${question(q.slug, 'GenRank')}</span></li>`).join('')}</ul></section>`,
});

/* ---------- AI가 빠뜨린 것 ---------- */
page('missing/', {
  title: `AI 음악 추천 답 ${num(sumOf('answers'))}편에 BPM은 0번: 귀동냥`, desc: `${bts.name}${josa(bts.name, '은/는')} AI 여섯 곳이 한 주에 ${bts.n}번 불렀지만 소리를 설명한 말은 찾지 못했습니다. ${d.weeks.length}주치 답에서 무엇이 빠졌는지 셌습니다.`,
  card: [`답 ${num(sumOf('answers'))}편에\nBPM은 0번`, `${d.weeks.length}주 동안 AI 음악 추천 답을 셌습니다`],
  poster: `<h1>AI의 음악 추천 답 ${num(sumOf('answers'))}편에 “BPM”은 한 번도 없었습니다</h1><p class="lead">${d.weeks.length}주치 답은 모두 약 ${Math.round(sumOf('characters') / 1e4)}만 자입니다. 이름은 많이 부르지만 어떻게 들리는지는 잘 말하지 않습니다.</p>`,
  body: `<section><h2>가장 많이 불렸는데 소리말이 없는 이름</h2><p>${esc(bts.name)}${josa(bts.name, '은/는')} ${day(d.week)} 답에 ${bts.n}번 나왔습니다. 기록, 수상, 인기 이야기는 있지만 어떤 소리인지 설명한 말은 아래 사전으로 찾지 못했습니다.</p>
<ul class="lines">${missingTop.slice(0, 15).map(a => `<li><b><a href="{up}a/${encodeURIComponent(a.slug)}/">${esc(a.name)}</a></b> 답에 ${a.n}번, 소리말 0개 <span class="src">${entity(a.slug, `genrank.com/ko-kr/e/${esc(a.slug)}`)}, ${day(d.week)}</span></li>`).join('')}</ul>
<p>이 주에 나온 음악가 ${num(d.totals.artists)}명 가운데 ${num(d.totals.noSound)}명이 그렇습니다.</p></section>
<section><h2>같은 가수를 두고 AI들은 다른 말을 합니다</h2><p>${day(d.week)} 답에서 AI 다섯 곳 이상이 부른 음악가는 ${heardOf.length}명입니다. 그 가운데 다섯 곳 이상이 같은 소리말을 쓴 사람은 ${agreed.map(a => `${entity(a.slug, esc(a.name))}(${a.words.filter(([, by]) => by.length >= 5).map(w => esc(w[0])).join(', ')})`).join(', ')} ${agreed.length}명뿐입니다. ${heardOf.filter(a => !a.words.length).length}명은 다섯 곳 이상이 부르면서도 소리말이 하나도 없습니다.</p>
<div class="scroll"><table><tr><th>AI</th><th>부른 음악가</th><th>소리까지 말한 음악가</th><th>비율</th></tr>${speaks.map(x => `<tr><td>${esc(x.name)}</td><td>${num(x.n)}명</td><td>${num(x.k)}명</td><td>${pct(x)}%</td></tr>`).join('')}</table></div>
<p>소리를 가장 자주 말한 곳은 ${esc(speaks[0].name)}(${pct(speaks[0])}%), 가장 드물게 말한 곳은 ${esc(speaks.at(-1).name)}(${pct(speaks.at(-1))}%)입니다. 아래 사전으로 찾은 말만 셌습니다.</p><p class="src">출처 ${category('GenRank.com 음악 카테고리')}${address('c', MUSIC)}, ${day(d.week)}</p></section>
<section><h2>주마다 센 결과</h2><div class="scroll"><table><tr><th>측정 주</th><th>답</th><th>글자</th><th>BPM</th><th>나온 이름</th><th>소리말 없는 이름</th></tr>${[...d.weeks].reverse().map(w => `<tr><td>${day(w.week)}</td><td>${num(w.answers)}편</td><td>${num(w.characters)}</td><td>${w.bpm}번</td><td>${num(w.artists)}명</td><td>${num(w.noSound)}명</td></tr>`).join('')}</table></div><p class="src">출처: <a href="${GENRANK}/c/content-music">GenRank.com 음악 카테고리</a>.${grew ? ` ${dayOf(grew.week)} 주부터 질문이 ${grew.from}개에서 ${grew.to}개로 늘어 이름과 답도 늘었습니다.` : ''}${d.common < d.questions.length ? ` 주끼리 견줄 때는 모든 주에 똑같이 물은 ${d.common}개만 씁니다.` : ''}</p></section>
<section><h2>이번 주 새로 붙은 소리말</h2><ul class="lines">${freshWords.map(a => `<li><b><a href="{up}a/${encodeURIComponent(a.slug)}/">${esc(a.name)}</a></b> ${a.newWords.map(said).join(' ')} <span class="src">${entity(a.slug, `genrank.com/ko-kr/e/${esc(a.slug)}`)}</span></li>`).join('')}</ul>
${fresh.length ? `<p>저장한 지난 주들에 없다가 이번 주 두 곳 이상이 부른 이름: ${fresh.slice(0, 12).map(a => entity(a.slug, esc(a.name))).join(', ')}.</p>` : ''}</section>
<section id="count"><h2>센 방법</h2><p>GenRank가 매주 ${esc(short.join(', '))}에게 같은 질문을 하고 받은 답을 씁니다. 악기, 목소리, 움직임, 질감을 가리키는 말 ${Object.values(d.groups).flat().length}가지를 정해 두고, 한 사람만 다룬 문장이나 그 사람 제목 아래 항목에서 찾았습니다. 한 구절이 두 가지를 말하면 두 번 셉니다. “폭발적인 가창력”은 가창력과 강렬함입니다. 사전에 없는 표현은 놓칠 수 있고, 여러 이름이 섞인 문장은 뺐습니다.</p>
<p>찾은 말: ${Object.entries(d.groups).map(([g, w]) => `<b>${g}</b> ${w.join(', ')}`).join('. ')}.</p>
<p>여기서 잰 모델은 여러분이 돈을 내고 쓰는 상위 모델과 다릅니다. 그래서 이 결과는 “AI는 음악을 모른다”가 아니라 “추천을 물으면 소리는 잘 말해 주지 않는다”는 뜻입니다.</p><p><a class="button" href="${REPO}/blob/main/scripts/derive.py">세는 코드 보기</a></p></section>`,
});

/* ---------- 이번 주 달라진 것 ---------- */
page('week/', {
  title: `이번 주 AI가 새로 한 말, ${day(d.week)}: 귀동냥`, desc: `${day(d.week)}에 AI들이 가수 ${changed.length}명의 소리를 지난주와 다르게 말했습니다. ${headline.map(a => `${a.name} ${a.newWords.slice(0, 2).join(', ')}`).join('. ')}.`,
  card: [`이번 주 AI가\n새로 한 말`, `가수 ${changed.length}명, ${day(d.week)}`],
  poster: `<h1>이번 주 AI가 새로 한 말</h1><p class="lead">${day(d.week)} 답에서 가수 ${changed.length}명에게 지난주에 없던 소리말이 붙었습니다. 이름을 누르면 그 결로 노래를 고를 수 있습니다.</p>`,
  body: `<section><h2>새로 붙은 소리말</h2><p class="src">출처 ${category('GenRank.com 음악 카테고리')}${address('c', MUSIC)}, ${day(d.week)}. 많이 불린 이름부터이며 품질 순위가 아닙니다.</p>
<ul class="lines picks">${changed.map(a => `<li><p><b><a href="{up}a/${encodeURIComponent(a.slug)}/">${esc(a.name)}</a></b> ${a.newWords.map(said).join(' ')} <span class="src">${entity(a.slug, `genrank.com/ko-kr/e/${esc(a.slug)}`)}</span></p>${clear(a).length ? `<a class="gives" href="{up}songs/${weekSong(a).id}/">${esc(weekSong(a).title)} 듣기</a>` : ''}</li>`).join('')}</ul></section>
<section><h2>새로 나온 이름과 빠진 이름</h2><p>저장한 지난 주들에 없다가 이번 주 AI 두 곳 이상이 부른 이름: ${fresh.slice(0, 20).map(a => entity(a.slug, esc(a.name))).join(', ')}.</p>
<p>지난주에는 나왔지만 이번 주 답에는 없는 이름: ${d.gone.map(esc).join(', ')}.</p></section>
${past.length ? `<section>${pastHtml.replace("<h3>", "<h2>").replace("</h3>", "</h2>")}</section>` : ""}
<section><h2>언제 바뀌나요</h2><p>월요일 오전마다 GenRank API에서 새로 잰 주가 있는지 확인하고, 있으면 이 사이트의 모든 쪽을 다시 만듭니다. 노래를 받은 적이 있으면 첫 화면에서 그 뮤지션에게 새로 붙은 말을 알려 드립니다.</p><div class="row"><a class="button go" href="{up}">한 줄 적고 노래 듣기</a>${calendar}<a class="button" href="${REPO}/actions/workflows/site.yml">갱신한 기록 보기</a></div></section>`,
});

/* ---------- 만든 노래 ---------- */
page('songs/', {
  title: '귀동냥이 만든 노래', desc: '느낌 한 줄과 레퍼런스로 만든 새 노래들입니다. 준 글, 쓴 모델, 찾아 읽은 곡, 듣고 고친 것을 함께 공개합니다.', card: ['귀동냥이\n만든 노래', songs.map(s => s.title).join(', ')],
  poster: `<h1>귀동냥이 만든 노래</h1><p class="lead">작곡가에게 준 글과 쓴 모델, 찾아 읽은 곡, 듣고 고친 것을 그대로 붙였습니다. 사람이 음을 고친 곳은 없습니다.</p>`,
  body: `<section><h2>분위기와 악기로 찾기</h2><div class="scroll"><table class="map"><tr><th>분위기</th>${Object.values(STARS).map(t => `<th scope="col">${t}</th>`).join('')}</tr>${Object.entries(MOODS).map(([m, name]) => `<tr><th scope="row">${name}</th>${Object.keys(STARS).map(t => { const s = ready.find(x => x.mood === m && x.star === t); return `<td>${s ? `<a href="{up}songs/${s.id}/">${esc(s.title)}</a>` : ''}</td>`; }).join('')}</tr>`).join('')}</table></div></section>
${Object.entries(MOODS).map(([m, name]) => [name, songs.filter(s => s.case?.mood === m)]).filter(([, l]) => l.length).map(([name, l]) => `<section><h2>${name}</h2><ul class="lines discs">${l.map(songLine).join('')}</ul></section>`).join('\n')}`,
});
for (const s of songs) page(`songs/${s.id}/`, { plays: s.id,
  title: `${s.title}, ${s.model}${josa(s.model, '이/가')} 쓴 노래: 귀동냥`, desc: `${s.about}. ${tempo(s)} BPM, ${keyKo(s.key)}. 작곡가에게 준 글 전문과 찾아 읽은 곡을 함께 봅니다.`, card: [s.title, `${s.model} 작곡, ${s.listener} 듣기`],
  head: ld({ '@type': 'MusicRecording', name: s.title, url: `${SITE}songs/${s.id}/`, description: s.about, duration: `PT${Math.round(s.seconds + s.lead)}S`, inLanguage: 'ko', audio: { '@type': 'AudioObject', contentUrl: `${SITE}songs/${s.id}/${s.audio}`, encodingFormat: 'audio/mpeg' }, creditText: s.credits.join('; ') }),
  poster: `<h1>${esc(s.title)}</h1><p class="lead">${esc(s.about)}</p>`,
  body: `<section class="booth"><div class="stage" data-song="${s.id}"><h3>${esc(s.title)}</h3><p>${tempo(s)} BPM, ${beats(s)}, ${keyKo(s.key)}</p><audio controls preload="none" src="{up}songs/${s.id}/${s.audio}"></audio></div><form id="tune" class="tune" method="dialog">${tuneHtml(s)}</form><form id="brag" class="tune brag" method="dialog">${bragHtml()}</form><form id="film" class="film" method="dialog">${filmHtml(s)}</form></section>
<section><div class="row"><a class="button" href="{up}songs/${s.id}/song.mid" download>MIDI 받기</a><a class="button" href="{up}songs/${s.id}/song.musicxml" download>악보 받기</a><a class="button" href="{up}songs/${s.id}/answer.json" download>작곡가가 준 답 받기</a></div><p><b>음 하나까지 직접 고칠 수 있습니다.</b> 악기마다 줄이 나뉘어 있습니다. MIDI는 작곡 프로그램에서, 악보(MusicXML)는 MuseScore 같은 악보 프로그램에서 엽니다. <a href="{up}how/#different">무엇이 다른가요</a></p>${madeHtml(s)}</section>
<section><h2>노래의 짜임</h2>${s.form ? `<p>${esc(s.form)}</p>` : ''}<ol class="build">${s.sections.map(x => `<li style="flex-grow:${Math.max(1, Math.round(x.to - x.at))}"><b>${esc(place(x.name))}</b> ${Math.round(x.to - x.at)}초</li>`).join('')}</ol></section>
<section><h2>작곡가에게 준 글</h2>${s.note ? `<p>${esc(s.note)}</p>` : ''}<details class="slip" open><summary>주문서 전문</summary><pre>${esc(s.order)}</pre></details><p><a class="button go" href="{up}">나도 한 줄 적고 노래 듣기</a></p></section>`,
});

/* ---------- 만드는 법 ---------- */
page('how/', {
  title: '귀동냥이 노래를 만드는 법: 재고, 조사하고, 쓰고, 듣고, 고치기', desc: '파형 측정, 참고곡 조사, Claude Opus 5.6의 작곡, Gemini의 듣기, 다시 고쳐 쓰기까지 한 곡이 나오는 순서를 설명합니다.', card: ['재고, 조사하고,\n쓰고, 듣고, 고치기', '한 곡이 나오는 순서'],
  poster: `<h1>노래 한 곡이 나오는 순서</h1><p class="lead">주문을 받으면 Claude가 중심이 되어 필요한 일을 나누고, 끝난 노래만 보여 드립니다.</p>`,
  body: `<section><ul class="lines">
<li><b>잰다.</b> 레퍼런스 소리에서 빠르기, 조, 박자, 크기의 흐름, 촘촘함을 잽니다. 이 일은 여러분 기기의 브라우저가 하며, 소리는 밖으로 나가지 않습니다. 선율은 재지 않습니다.</li>
<li><b>AI들이 쓴 말을 붙인다.</b> 레퍼런스 가수에게 AI 여섯 곳이 쓴 소리말을 ${category('GenRank.com 음악 카테고리')}의 ${day(d.week)} 답에서 찾습니다.</li>
<li><b>조사하고 쓴다.</b> Claude Opus 5.6이 필요한 참고곡을 스스로 골라 찾아 읽고, 읽은 주소를 남긴 뒤 새 노래를 악보로 씁니다.</li>
<li><b>연주한다.</b> 작곡 엔진 notewright가 녹음 악기로 연주하고, 음마다 세기와 때를 사람처럼 조금씩 다르게 치며, 앰프와 이퀄라이저 같은 <a href="{up}#t-tools">작곡 도구</a>로 소리를 만집니다. 악보가 틀리면 오류를 돌려주어 고치게 합니다.</li>
<li><b>듣는다.</b> Gemini가 완성된 소리를 처음부터 끝까지 듣고, 몇 초에 무엇이 약한지 적습니다.</li>
<li><b>고친다.</b> 다시 Claude가 맞는 지적만 골라 고칩니다. 무엇을 듣고 무엇을 고쳤는지 노래마다 남깁니다.</li>
<li><b>음성 워터마크를 붙인다.</b> 노래는 가사 없이 악기로만 만듭니다. 시작하기 전에 어떤 AI가 만들었는지, 어떤 악기에 출처 표시가 필요한지 목소리로 알립니다.</li></ul></section>
<section id="llm"><h2>음악 생성 AI 없이, LLM API만으로</h2><p>음악 생성 전용 모델은 쓰지 않습니다. 글을 쓰는 LLM이 음과 박자와 악기를 악보로 쓰고, 엔진이 그 악보를 녹음 악기로 연주합니다. 그래서 LLM을 부를 수 있으면 이런 작곡 서비스를 만들 수 있고, 더 좋은 LLM이 나오면 이름 한 줄만 바꿔 같은 자리에 넣습니다.</p>
<p>이 사이트의 노래가 그렇게 나왔습니다. 형식과 박자를 곡마다 다르게 주문했습니다. <a href="{up}songs/">곡마다 짜임 보기</a></p><p><a class="button" href="${REPO}/blob/main/runner/studio.py">LLM을 부르는 코드 보기</a></p></section>
<section id="different"><h2>무엇이 다른가요</h2><ul class="lines">
<li><b>음 하나까지 직접 고칩니다.</b> 소리를 먼저 만들고 음을 짐작해 뽑은 것이 아니라, 처음부터 악보로 쓴 노래입니다. 그 악보를 MIDI와 MusicXML로 로그인 없이 받습니다. 악기마다 줄이 나뉘어 있어 마음에 안 드는 음만 옮기면 됩니다.</li>
<li><b>말로도 고칩니다.</b> <a href="#plugin">내 Claude에 플러그인을 설치하면</a> “후렴 바이올린을 더 높게”처럼 말로 고치고, 직접 고친 MIDI를 다시 넣어 연주시킬 수도 있습니다. 이때 악기는 플러그인의 기본 악기로 바뀝니다.</li>
<li><b>레퍼런스를 듣고 시작합니다.</b> 가수 이름만 보고 짐작하지 않고 소리에서 빠르기와 조를 잽니다. 그 소리는 기기 밖으로 나가지 않습니다.</li>
<li><b>만든 과정을 다 보여 줍니다.</b> 준 주문서, 찾아 읽은 곡과 주소, 듣고 고친 곳, 쓴 모델을 노래마다 남깁니다.</li>
<li><b>AI가 만들었다고 먼저 밝힙니다.</b> 노래 앞의 <a href="#watermark">음성 워터마크</a>가 AI 표기와 악기 출처를 읽습니다.</li></ul></section>
<section id="watermark"><h2>노래 앞에 붙는 음성 워터마크</h2><p>AI가 만든 노래인지, 어떤 악기를 썼는지 듣는 사람이 바로 알 수 있게 노래 앞에서 목소리로 밝힙니다. 모든 노래에 붙어 있습니다.</p>
<ul class="lines"><li><b>AI 표기.</b> “이 노래는 클로드가 만들었어요.” 실제로 쓴 모델에 맞춰 바뀌며, 모든 곡에 붙습니다.</li>
<li><b>악기 사용 표시.</b> “피아노는 Salamander Grand Piano, 드럼은 MuldjordKit, CC BY 악기예요.” 출처를 밝혀야 쓸 수 있는 악기가 들어간 곡에서, 그 악기의 이름을 읽습니다. 만든 사람, 원본 주소, 라이선스는 노래 쪽과 MP3 파일 정보에 적습니다.</li>
<li><b>목소리 출처.</b> “저는 시코쿠 메탄이에요.” 읽는 목소리는 VOICEVOX:四国めたん입니다.</li></ul>
<p>내려받은 MP3에도 그대로 들어 있고, 파일 정보에도 모델 이름과 악기 출처 전체, 원본 주소를 적어 둡니다. MIDI와 악보에는 소리가 없어 붙지 않습니다. 노래를 올리거나 나눌 때는 노래 쪽에 적힌 출처도 함께 적어 주세요.</p>
<p><a class="button" href="${REPO}/blob/main/runner/greet.py">붙이는 규칙 보기</a></p></section>
<section id="server"><h2>작곡 서버와 시연판</h2><p>작곡 서버를 켜면 첫 화면의 같은 단추가 위 순서를 그 자리에서 돌립니다. LLM API가 적은 말로 악보를 쓰고, 엔진이 연주하고, AI가 듣고 고친 노래가 나옵니다. 어느 AI가 쓸지는 <a href="${REPO}/blob/main/runner/routes.json">이름 한 줄</a>로 정하므로, 더 좋은 LLM이 나오면 바꿔 넣으면 됩니다.</p>
<p>한 곡에 10분 넘게 걸려서, ${API ? '작곡실이 닫혀 있을 때는' : '지금 열린 시연판은'} 같은 순서로 먼저 쓴 노래 가운데 적은 말과 결이 가장 가까운 것을 바로 들려 드립니다.</p>
<p>적은 말을 가장 크게 보고, 그다음 레퍼런스에서 잰 값, AI들이 그 가수에게 쓴 소리말 순으로 봅니다. 무엇을 보고 골랐는지 결과에 적어 드립니다.</p><p><a class="button" href="${REPO}/blob/main/web/app/match.js">고르는 규칙 보기</a></p></section>
<section id="plugin"><h2>내 Claude에서 직접 만들려면</h2><p>이 사이트의 노래는 공개된 작곡 플러그인 <a href="https://github.com/39nhs/notewright">notewright</a>의 엔진으로 만들었습니다. Claude Code에 설치하면 간단한 설정 뒤에 같은 방식으로 새 노래를 만들 수 있습니다.</p>
<ol><li>Python 3.9 이상을 준비합니다. Windows는 이것으로 됩니다. .NET 8 SDK가 있으면 더 빠르고, macOS와 Linux는 .NET 8 SDK나 Mono가 필요합니다.</li>
<li>Claude Code에 로그인하고 두 줄을 차례로 입력합니다.<pre class="code">/plugin marketplace add 39nhs/notewright
/plugin install notewright@notewright</pre></li>
<li>이렇게 부탁합니다.<pre class="code">비 그친 뒤 자전거 타고 나가는 느낌으로 1분 30초짜리 노래를 만들어 줘.
레퍼런스는 이 폴더의 song.mp3야. 빠르기와 조를 재고, 참고곡을 찾아 읽은 뒤에 써 줘.</pre></li></ol>
<p>재기, 조사, 작곡, 연주, 고치기는 Claude와 플러그인이 합니다. Gemini가 듣는 단계는 플러그인에 없어서 따로 연결해야 하며, 없으면 Claude가 잰 숫자를 보고 고칩니다. 노래 앞의 음성 워터마크도 이 사이트에만 있으니, 플러그인으로 만든 노래를 나눌 때는 AI 표기와 악기 출처를 직접 적어 주세요. 쓰는 모델과 악기에 따라 결과는 달라집니다.</p>
<p><a class="button" href="https://github.com/39nhs/notewright#설치">설치 방법 자세히 보기</a></p></section>
<section><h2>더 좋은 모델이 나오면</h2><p>누가 무엇을 맡는지는 파일 하나에 순서대로 적혀 있습니다. 위에서부터 지금 부를 수 있는 첫 모델이 맡으므로, 새 모델은 한 줄만 더하면 됩니다.</p><p>없는 악기를 GPT가 듣고 만드는 단계도 자리를 만들어 두었습니다. 아직 시험하지 못해 꺼 두었고, 그동안 없는 악기는 가장 가까운 녹음 악기로 연주합니다.</p><p><a class="button" href="${REPO}/blob/main/runner/routes.json">모델 순서 보기</a></p></section>
<section><h2>지키는 것</h2><p>레퍼런스의 선율, 가사, 리프를 옮기지 않습니다. 결만 닮은 새 곡을 씁니다. 그래도 우연히 닮은 곳이 있을 수 있으니, 공개하기 전에 한 번 들어 보세요.</p></section>`,
});
/* ---------- 소리말이 똑같은 음악가 ---------- */
if (pair) page('same/', {
  title: `AI가 똑같은 말로 설명한 음악가 ${alikeAll}명, ${day(d.week)}: 귀동냥`, desc: `AI가 쓴 소리말만 보면 ${pairNames[0]}${josa(pairNames[0], '과/와')} ${pairNames[1]}${josa(pairNames[1], '은/는')} 똑같습니다. 소리말이 낱말까지 같은 음악가 ${alike.length}묶음을 모았습니다.`, card: [`AI가 쓴 소리말로는\n${pairNames[0]} = ${pairNames[1]}`, `낱말까지 같은 음악가 ${alikeAll}명, ${day(d.week)}`],
  poster: `<h1>AI가 똑같은 말로 설명한 음악가</h1><p class="lead">소리말을 두 가지 이상 들은 ${described}명 가운데 ${alikeAll}명은, 낱말까지 똑같은 다른 음악가가 있습니다.</p>`,
  body: `<section><h2>낱말이 같은 ${alike.length}묶음</h2><ul class="lines">${[...alike].sort((x, y) => y.length - x.length || y[0].words.length - x[0].words.length).map(g => `<li><p>${g[0].words.map(w => said(w[0])).join(' ')}</p><p><b>${g.map(nameLink).join(', ')}</b></p><p class="src">${g.map(a => entity(a.slug, `genrank.com/ko-kr/e/${esc(a.slug)}`)).join(', ')}</p></li>`).join('')}</ul>
<p class="src">출처 ${category('GenRank.com 음악 카테고리')}${address('c', MUSIC)}, ${day(d.week)}. 정해 둔 소리말 ${Object.values(d.groups).flat().length}가지로 견줬습니다. 사전에 없는 표현의 차이는 놓칠 수 있습니다. <a href="{up}missing/#count">센 방법과 낱말 목록</a></p></section>
<section><h2>말로 안 갈리면 소리로</h2><p>노래 파일을 넣거나 들려주면 이 기기가 빠르기와 조를 재고, 고른 노래를 그 빠르기와 조로 다시 연주합니다. 주문서에도 잰 값을 적습니다.</p><p><a class="button go" href="{up}#file">내 노래 넣기</a></p></section>`,
});
/* ---------- AI 한 곳만 부른 음악가 ---------- */
const onlyWords = Object.entries(onlyOne.reduce((o, a) => { for (const [w] of a.words) if (!VAGUE.has(w)) (o[w] ??= []).push(a); return o; }, {})).sort((a, b) => b[1].length - a[1].length);
page('only/', {
  title: `AI 한 곳만 부른 음악가 ${onlyOne.length}명, ${day(d.week)}: 귀동냥`, desc: `AI ${short.length}곳이 부른 음악가 ${num(d.artists.length)}명 가운데 ${onlyOne.length}명은 한 곳만 불렀습니다. 소리말로 묶어 낯선 이름을 찾습니다.`, card: ['AI 한 곳만\n부른 음악가', `${num(d.artists.length)}명 가운데 ${onlyOne.length}명`],
  poster: `<h1>AI 한 곳만 부른 음악가</h1><p class="lead">AI ${short.length}곳이 부른 ${num(d.artists.length)}명 가운데 ${onlyOne.length}명은 한 곳만 불렀습니다. 한 AI에만 물으면 나오지 않기 쉬운 이름입니다.</p>`,
  body: `<section><h2>AI마다 혼자 부른 이름</h2><ul class="lines">${short.map((m, i) => ({ m, n: onlyOne.filter(a => a.only === i).length, all: d.artists.filter(a => a.by[i]).length })).sort((x, y) => y.n - x.n).map(x => `<li><b>${esc(x.m)}</b> ${x.all}명을 불렀고, 그 가운데 ${x.n}명은 혼자 불렀습니다.</li>`).join('')}</ul><p class="src">출처 ${category('GenRank.com 음악 카테고리')}${address('c', MUSIC)}, ${day(d.week)}. 답 원문에서 한글과 영문 표기를 모두 찾아, 다른 AI의 답에 한 번이라도 나온 이름은 뺐습니다. 답에 적히지 않은 표기까지는 찾지 못합니다.</p></section>
${missedBy.length ? `<section id="missed"><h2>한 곳만 빼놓은 음악가 ${missedAll}명</h2><p>다른 AI ${others}곳은 모두 불렀는데 그 AI가 질문 ${d.questions.length}개에 한 답에는 이름이 없습니다. 많이 불린 이름부터입니다.</p>${missedBy.map(m => `<h3>${esc(m.name)}만 부르지 않은 ${m.list.length}명</h3><ul class="lines">${m.list.map(a => missedLine(a)).join('')}</ul>`).join('')}<p class="src">출처 ${category('GenRank.com 음악 카테고리')}, ${day(d.week)}. 질문마다 답 한 편씩을 본 것이라, 그 AI가 모르는 이름이라는 뜻은 아닙니다.</p></section>` : ''}
<section><h2>소리말로 찾기</h2><p>소리를 설명한 말이 붙은 이름만 모았습니다.</p>${onlyWords.map(([w, list]) => `<h3>${said(w)}</h3><ul class="lines">${list.map(a => `<li><b>${esc(a.name)}</b> <span class="src">${esc(short[a.only])}만 부름, ${entity(a.slug, `genrank.com/ko-kr/e/${esc(a.slug)}`)}, ${hear(a.name)}</span></li>`).join('')}</ul>`).join('')}</section>`,
});
/* ---------- 자료 상태와 오류 안내 ---------- */
const askedAt = status.asked ? new Intl.DateTimeFormat('ko-KR', { dateStyle: 'long', timeStyle: 'short', timeZone: 'Asia/Seoul' }).format(new Date(status.asked)) : '';
const STATES = [
  ['자료가 비었을 때', 'empty', '답은 왔지만 가수가 없으면 단추와 적은 말만으로 노래를 고릅니다. 빈 목록이 지난 자료를 덮어쓰지 않습니다.', notices.empty],
  [`${SLOW_AFTER / 1000}초 안에 안 올 때`, 'slow', `기다린다고 알리고, ${GIVE_UP_AFTER / 1000}초를 넘으면 받지 못한 것으로 봅니다.`, notices.slow],
  ['화면이 자료를 못 받았을 때', 'error', '노래와 단추는 그대로 두고 다시 하기 단추를 냅니다.', notices.error],
  ['GenRank API가 오류를 줄 때', 'api', '월요일 작업이 네 번까지 다시 부르고, 그래도 안 되면 까닭을 남기고 지난 주 자료를 그대로 둡니다.', notices.api(503, d.week)],
  [`자료가 ${OLD_AFTER_DAYS}일 넘게 묵었을 때`, 'old', '며칠 전 자료인지 적습니다.', notices.old(OLD_AFTER_DAYS + 1, d.week)],
];
page('status/', {
  title: `자료 상태와 오류 안내, ${day(d.week)}: 귀동냥`, desc: `GenRank.com API에서 자료를 마지막으로 받은 때와, 자료가 비었거나 느리거나 오류일 때 화면에 나오는 안내를 모았습니다.`, card: ['자료 상태와\n오류 안내', day(d.week)],
  poster: `<h1>자료 상태와 오류 안내</h1><p class="lead">${status.ok ? `지금 자료는 ${day(d.week)}에 잰 것이고, GenRank API에서 정상으로 받았습니다.` : `지난 갱신 때 GenRank API가 답하지 않아 ${day(d.week)} 자료를 보여 드리고 있습니다.`}</p>`,
  body: `<section><h2>지금 자료</h2><ul class="lines"><li>측정한 주: <b>${day(d.week)}</b>, 질문 ${d.questions.length}개, AI 답 ${d.totals.answers}편</li>${askedAt ? `<li>API를 마지막으로 부른 때: <b>${askedAt}</b>, ${status.ok ? '정상' : `실패(${esc(String(status.code))})`}</li>` : ''}<li>갱신: 매주 월요일. GitHub의 예약 작업이 오전 10시 30분부터 차례를 기다려, 몇 시간 늦기도 합니다. 방문자의 화면은 저장한 자료만 읽어, API가 멈춰도 노래는 들립니다.</li></ul><p class="src">출처 ${category('GenRank.com 음악 카테고리')}${address('c', MUSIC)}</p></section>
<section><h2>이럴 때 이렇게 알려 드립니다</h2><p>첫 화면에 실제로 나오는 안내입니다. 단추를 누르면 그 상태의 첫 화면이 열립니다.</p>${STATES.map(([when, key, what, n]) => `<div class="case"><h3>${when}</h3><p>${what}</p><div class="note">${noticeHtml(n).replace(/<button.*?<\/button>/, '<p class="src">옆에 “다시 하기” 단추가 함께 나옵니다.</p>').replace(' role="status"', '')}</div><p><a class="button" href="{up}?state=${key}">이 상태로 열어 보기</a></p></div>`).join('')}</section>`,
});
page('404', { title: '없는 쪽입니다: 귀동냥', desc: '주소가 바뀌었거나 없는 쪽입니다.', index: false, poster: '<h1>여기에는 노래가 없습니다</h1>', body: '<section><p>주소가 바뀌었거나, 이번 주 답에서 빠진 가수일 수 있습니다.</p><p><a class="button go" href="./">노래 만들러 가기</a></p></section>' });

/* ---------- 파일 ---------- */
for (const f of ['app.js', 'weeks.js', 'view.js', 'match.js', 'places.js', 'worker.js', 'play.js', 'tune.js', 'hum.js', 'sound.js', 'chop.js', 'notices.js', 'tabs.js', 'disc.js', 'edit.js', 'deck.js', 'talk.js', 'guess.js', 'brag.js', 'scene.js', 'film.js']) fs.cpSync(path.join(web, 'app', f), path.join(out, APP, f));
write(`${APP}/later.css`, LATER);      // the rules for the panels further down: the first HTML stays short
fs.cpSync(path.join(web, 'instruments'), path.join(out, 'instruments'), { recursive: true });
if (songs.length) fs.cpSync(path.join(web, 'songs'), path.join(out, 'songs'), { recursive: true });
const built = path.join(root, 'engine-web/out/wwwroot/_framework');
if (fs.existsSync(built)) fs.cpSync(built, path.join(out, 'engine'), { recursive: true, filter: f => !/\.(br|gz|pdb|symbols)$/.test(f) });
else console.warn('engine-web is not built: the pages will not play');
write('data/songs.json', JSON.stringify(ready));
write('data/artists.json', JSON.stringify(pub));
write('icon.svg', `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="12" fill="#17302b"/>${mark('#f1dc9c')}</svg>`);
write('.nojekyll', '');
const monday = new Date(Date.parse(d.week) + 8 * 864e5).toISOString().slice(0, 10).replaceAll('-', '');
write('monday.ics', ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//gwidongnyang//KO', 'BEGIN:VEVENT', 'UID:monday@gwidongnyang', `DTSTAMP:${monday}T000000Z`, `DTSTART:${monday}T020000Z`, 'DURATION:PT10M', 'RRULE:FREQ=WEEKLY;BYDAY=MO', 'SUMMARY:귀동냥: 이번 주 AI가 새로 한 말과 노래', `DESCRIPTION:지난주에 없던 소리말과 어울리는 노래를 봅니다. ${SITE}week/`, `URL:${SITE}week/`, 'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:귀동냥 새 목록', 'TRIGGER:PT0M', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR', ''].join('\r\n'));
write('llms.txt', `# 귀동냥\n\n> 느낌 한 줄과 좋아하는 뮤지션을 적으면, AI가 악보로 쓴, 결이 맞는 새 노래를 들려주고 이유를 보여 주는 사이트. AI 답 자료의 출처는 GenRank.com API, ${d.week} 주.\n\n- 공개된 시연판은 AI가 먼저 쓴 노래로 들려줍니다. 작곡 서버(runner/app.py)를 켜면 적은 말로 새로 씁니다.\n- 노래마다 MP3, MIDI, MusicXML과 만든 과정을 받습니다.\n\n## 쪽\n\n${[['', '첫 화면'], ['songs/', '만든 노래'], ['a/', `가수 ${pages.length}명에게 AI들이 쓴 소리말`], ['q/', `음악 추천 질문 ${d.questions.length}개`], ['same/', 'AI가 똑같은 말로 설명한 음악가'], ['missing/', 'AI 답에서 BPM이 0번 나온 근거'], ['how/', '만드는 법과 출처']].map(([u, t]) => `- [${t}](${SITE}${u})`).join('\n')}\n\n## 노래\n\n${songs.map(s => `- [${s.title}](${SITE}songs/${s.id}/): ${s.about} ${s.model} 작곡`).join('\n')}\n`);
write('robots.txt', `User-agent: *\nAllow: /\nSitemap: ${SITE}sitemap.xml\n`);
write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.map(u => `<url><loc>${esc(u)}</loc><lastmod>${d.week}</lastmod></url>`).join('')}</urlset>\n`);
write('og/cards.json', JSON.stringify(og));

/* notewright's Python for the page: a plain zip (stored), with the license beside it */
const crc = b => zlib.crc32(b);
function zip(files) {
  const parts = [], dir = []; let at = 0;
  for (const [name, body] of files) {
    const n = Buffer.from(name), h = Buffer.alloc(30), c = Buffer.alloc(46), sum = crc(body);
    h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(20, 4); h.writeUInt16LE(0x800, 6); h.writeUInt32LE(sum, 14); h.writeUInt32LE(body.length, 18); h.writeUInt32LE(body.length, 22); h.writeUInt16LE(n.length, 26);
    c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(20, 4); c.writeUInt16LE(20, 6); c.writeUInt16LE(0x800, 8); c.writeUInt32LE(sum, 16); c.writeUInt32LE(body.length, 20); c.writeUInt32LE(body.length, 24); c.writeUInt16LE(n.length, 28); c.writeUInt32LE(at, 42);
    parts.push(h, n, body); dir.push(c, n); at += 30 + n.length + body.length;
  }
  const d = Buffer.concat(dir), e = Buffer.alloc(22);
  e.writeUInt32LE(0x06054b50, 0); e.writeUInt16LE(files.length, 8); e.writeUInt16LE(files.length, 10); e.writeUInt32LE(d.length, 12); e.writeUInt32LE(at, 16);
  return Buffer.concat([...parts, d, e]);
}
const py = fs.readdirSync(path.join(NOTEWRIGHT, 'notewright')).filter(f => f.endsWith('.py')).map(f => ['notewright/' + f, fs.readFileSync(path.join(NOTEWRIGHT, 'notewright', f))]);
write(APP + '/notewright.zip', zip([...py, ...['registry.json', 'orchard.json'].map(f => ['data/' + f, fs.readFileSync(path.join(NOTEWRIGHT, 'data', f))]), ['LICENSE', fs.readFileSync(path.join(NOTEWRIGHT, 'LICENSE'))], ['bridge.py', fs.readFileSync(path.join(web, 'app/bridge.py'))]]));
console.log(`${urls.length} pages, ${pages.length} artists, ${d.questions.length} questions, ${songs.length} songs`);
