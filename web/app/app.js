// One text box, one reference, one song. The ear runs on this device. With a studio open (runner/app.py) the song is written now;
// without one, the closest of the songs finished beforehand answers, and the page says so.
import { choose, another, asked, wishOnly, stranger, madeFor, songFor, tryNext, MOODS, STARS } from './match.js';
import { NAMES, tempo, beats, saidHtml, madeHtml, pickedHtml, becauseHtml, todayHtml, orderText, said, esc, josa, pageOf, day, clock, keyKo, shape, firstTime } from './view.js';
import { place } from './places.js';
import { notices, noticeHtml, SLOW_AFTER, OLD_AFTER_DAYS, GIVE_UP_AFTER } from './notices.js';
import { fitTo, tuned, tuneHtml, perform, whyHtml, laidHtml, base as pulse, paced, starOf } from './tune.js';
import { leadOf, handsOf, read, sung, withSong, EXAMPLE, RATE as LOW, LONGEST } from './hum.js';
import { FX } from './sound.js';
import { chopped, inPlay, rolesIn, whoPlays, bench as chopBench } from './chop.js';
import { press, ARM, COLORS } from './disc.js';
import { film } from './film.js';
import { none, touched, editSong, melodic } from './edit.js';
import { deck, openButton, GROOVE } from './deck.js';
import { talk, talkHtml } from './talk.js';
import { guess, guessLine } from './guess.js';
import { weeksHtml, nextHtml } from './weeks.js';
import { pack, unpack, token, who, bragHtml, passed, remember, listHtml, bragLine } from './brag.js';

const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const app = new URL('./', import.meta.url).href, base = new URL('../', app).href;
const form = $('#ask'), state = new URL(location.href).searchParams.get('state');
const store = {
  get: k => { try { return JSON.parse(localStorage.getItem('gwidongnyang.' + k)); } catch { return null; } },
  set: (k, v) => { try { localStorage.setItem('gwidongnyang.' + k, JSON.stringify(v)); return true; } catch { return false; /* full or blocked: the song still plays */ } },
};
const RATE = 44100;
let data, artist = null, heard = null, ready = [], live = false;

/* 고친 판: what the visitor changed on each song, on this device only. A recorded sound is never kept, only the notes read from a tune. */
const changes = { all: () => store.get('changes') || {}, put: (id, c) => { const all = changes.all(); delete all[id]; if (c) all[id] = c; const held = store.set('changes', Object.fromEntries(Object.entries(all).sort((a, b) => b[1].at - a[1].at).slice(0, 20))); if ($('#mine')) mineList(); greet(); return held; } };
/* 자랑하기: versions sent and received as addresses (brag.js) */
const passes = { get: () => store.get('passed'), put: all => { store.set('passed', all); passList(); greet(); } };
let gift = null;       // the version that came with this address: {id, is, by, line, code}, or {id, cut} when the address is damaged
function passList() { const el = $('#brag-list'), all = passed(passes); if (!el) return; el.hidden = !all.length; el.innerHTML = all.length ? listHtml(all, base) : ''; }
let resume = null, resumeHere = null;       // the song whose changes are asked for, and how to bring them back on the one that is on

/* ---------- 알림 ---------- */
function note(el, html, kind = '') { el.className = 'note ' + kind; el.innerHTML = html; el.hidden = false; }
const tell = (el, n, retry) => { note(el, noticeHtml(n), n.title ? '' : 'busy'); if (n.retry) el.querySelector('button').onclick = retry; };
const hide = el => { el.hidden = true; el.innerHTML = ''; };
const sorry = (el, title, text, retry) => { note(el, `<p><b>${title}</b></p><p>${text}</p>${retry ? '<button type="button">다시 하기</button>' : ''}`); if (retry) el.querySelector('button').onclick = retry; };

/* ---------- 연주 화면 ---------- */
const KEPT = 8, SHOWN = 2;       // versions of one song kept on this device, and shown before "더 보기"
let volume = 1;       // kept from song to song
export function player(where, s) {
  const audio = Object.assign(document.createElement('audio'), { src: s.src, preload: 'metadata' });
  const used = [...new Set(s.tracks.map(t => t.instrument))], lead = s.lead || 0;       // the spoken credit and the pause in front of the song
  where.innerHTML = `<h3>${esc(s.title)}</h3><p class="facts"><span>${tempo(s)} BPM</span><span>${esc(keyKo(s.key))}</span><span>${beats(s)}</span><span>${clock(s.seconds + lead)}</span></p>
<div class="disc"><canvas role="img" aria-label="이 노래의 음표로 그린 음반. 누르면 그 자리부터 들립니다"></canvas>${ARM}<button type="button" class="spin" aria-label="듣기"></button></div><div class="told"><p class="part"></p><div class="playbar"><output>0:00</output><input type="range" class="seek" min="0" step="1" value="0" aria-label="들을 자리"><output></output><input type="range" class="loud" min="0" max="1" step=".05" value="1" aria-label="소리 크기"></div><div class="deck">${s.fixed ? '' : openButton}</div>${s.fixed ? '' : talkHtml()}<ul class="keys">${used.map(i => `<li><i style="background:${COLORS[i]}"></i>${NAMES[i] || esc(i)}</li>`).join('')}</ul><p class="groove">${GROOVE}</p>${s.greeting ? `<p class="greeting"><b>노래 앞에서 합성 목소리(VOICEVOX 시코쿠 메탄)가 밝히는 말</b> ${esc(s.greeting)}</p>` : ''}</div>`;
  where.append(audio);
  const disc = where.querySelector('.disc'), canvas = disc.querySelector('canvas'), arm = disc.querySelector('.arm'), spin = disc.querySelector('.spin'), part = where.querySelector('.part');
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;       // then the needle walks around the record instead
  const paint = () => { const size = Math.round(canvas.clientWidth * devicePixelRatio); if (size && size !== canvas.width) press(canvas, size, s); };
  const words = where.querySelector('.greeting'), spent = () => Math.max(0, Math.min(audio.currentTime - lead, s.seconds)) / s.seconds;
  const seek = where.querySelector('.seek'), loud = where.querySelector('.loud'), [at, end] = where.querySelectorAll('output');
  const length = () => { const all = audio.duration || lead + s.seconds; seek.max = Math.floor(all); end.textContent = where.querySelector('.facts span:last-child').textContent = clock(all); };
  length(); audio.onloadedmetadata = length;
  seek.oninput = () => { audio.currentTime = +seek.value; }; loud.value = audio.volume = volume; loud.oninput = () => { volume = audio.volume = +loud.value; };
  let frame = 0;
  const move = () => {
    const t = clock(audio.currentTime); if (at.textContent !== t) { at.textContent = t; seek.value = audio.currentTime; seek.setAttribute('aria-valuetext', t); }
    words?.classList.toggle('now', !audio.paused && audio.currentTime < lead - 1.2);
    (still ? arm : canvas).style.transform = `rotate(${(still ? 1 : -1) * spent() * 360}deg)`;
    const now = s.sections.findLast(x => x.at <= spent() * s.seconds + .01), text = now ? `${audio.paused ? '' : '지금 '}${place(now.name)}` : '';
    if (part.textContent !== text) part.textContent = text;
    if (disc.classList.contains('on') === audio.paused) { disc.classList.toggle('on', !audio.paused); spin.setAttribute('aria-label', audio.paused ? '듣기' : '멈추기'); }
    where.deck.moving?.();
    cancelAnimationFrame(frame); if (!audio.paused && audio.isConnected) frame = requestAnimationFrame(move);       // one loop, however often it is started
  };
  spin.onclick = e => { e.stopPropagation(); audio.paused ? audio.play().catch(() => {}) : audio.pause(); };
  disc.onclick = e => {
    const box = disc.getBoundingClientRect(), x = e.clientX - box.left - box.width / 2, y = e.clientY - box.top - box.height / 2, turn = (Math.atan2(x, -y) / 2 / Math.PI + 1 + (still ? 0 : spent())) % 1;
    if (Math.hypot(x, y) > box.width / 2) return;
    audio.currentTime = lead + turn * s.seconds; audio.play().catch(() => {});
  };
  where.deck = { audio, disc, now: () => spent() * s.seconds, go: t => { audio.currentTime = lead + t; }, moving: null };
  audio.onplay = () => { $$('audio').forEach(a => a !== audio && a.pause()); move(); };
  audio.onseeked = audio.onpause = audio.onended = move;
  audio.onerror = () => { const p = document.createElement('p'); p.textContent = '노래 파일을 받지 못했습니다. 인터넷을 확인하고 쪽을 새로 고쳐 주세요.'; audio.replaceWith(p); };
  new ResizeObserver(() => { paint(); move(); }).observe(canvas);
  return audio;
}

/* ---------- 내 선율, 내 소리, 다른 빠르기와 조로 다시 연주 ---------- */
/** A recording or a file as plain numbers: one channel, its first seconds, at the rate asked for. */
async function mono(blob, seconds, rate) {
  const all = await new OfflineAudioContext(1, 1, RATE).decodeAudioData(await blob.arrayBuffer()), off = new OfflineAudioContext(1, Math.ceil(Math.min(seconds, all.duration) * rate), rate), src = off.createBufferSource();
  src.buffer = all; src.connect(off.destination); src.start();
  return (await off.startRendering()).getChannelData(0);
}
const choose1 = use => { const pick = Object.assign(document.createElement('input'), { type: 'file', accept: 'audio/*,.mp3,.wav,.m4a,.ogg' }); pick.onchange = () => pick.files[0] && use(pick.files[0]); pick.click(); };
const keyName = m => `${Math.floor(Math.round(m) / 12) - 1}옥타브 ${'도 도♯ 레 레♯ 미 파 파♯ 솔 솔♯ 라 라♯ 시'.split(' ')[(Math.round(m) % 12 + 12) % 12]}`;
/** The picture and the film follow the song as it is played now: the original, or the one just played again. */
function picture(id, s) {
  const el = $('#film'); if (!el) return;
  film({ el, id, s, audio: $('#player audio') || $('[data-song] audio'), share, pick: home && (mood => { $(`#pads [data-mood="${mood}"]`)?.click(); }) });
}
let ringing = null;
/** One note of one instrument, at once, while it is being moved. */
async function tone(id, s, i, key) {
  try {
    const box = ringing ||= new AudioContext(); box.resume?.();
    const score = await (await fetch(`${base}songs/${id}/play.json`)).json(), part = score.parts[handsOf(s, score)[i][0]], zone = part.zones.find(z => key >= z[2] && key <= z[3]) || part.zones[0];
    const wave = await box.decodeAudioData(await (await fetch(`${base}instruments/${score.sounds[zone[0]]}`)).arrayBuffer()), src = box.createBufferSource(), gain = box.createGain();
    src.buffer = wave; src.playbackRate.value = 2 ** ((key - zone[1]) / 12); gain.gain.setValueAtTime(.5 * volume, box.currentTime); gain.gain.setTargetAtTime(0, box.currentTime + .45, .08);
    src.connect(gain).connect(box.destination); src.start(); src.stop(box.currentTime + 1);
  } catch { /* no sound device, or offline: the note still moves */ }
}
/** One piece of the visitor's recording, as it was cut. */
let snipped = null;
function snip(x) {
  try { const box = ringing ||= new AudioContext(), wave = box.createBuffer(1, x.length, RATE), src = box.createBufferSource(), gain = box.createGain(); box.resume?.(); wave.copyToChannel(x, 0); src.buffer = wave; gain.gain.value = volume; snipped?.stop(); $$('audio').forEach(a => a.pause()); src.connect(gain).connect(box.destination); src.start(); snipped = src; } catch { /* no sound device: the piece is still chosen */ }
}
let unheard = null;        // takes the measured tempo and key off the dials again
let gathered = null;       // the artists' words, on a song's own page
let tuning = 0, made = [], hummed = null, own = null, effect = 'none';       // the visitor's tune, sound and effect go into whichever song is on
/** The dials under the player start from the song itself, or from what was heard in the visitor's own song. */
function tune(id, s, carry) {
  const el = $('#tune'); if (!el) return;
  const stage = $('#player') || el.previousElementSibling; ++tuning;
  el.hidden = false; el.innerHTML = tuneHtml(s); picture(id, s);
  if (recorder?.state === 'recording' && !recorder.by.isConnected) recorder.stop();      // its button went with the last song: the microphone goes off too
  const bpm = $('#tune-bpm'), key = $('#tune-key'), report = $('#tune-note'), first = pulse(s), lead = leadOf(s), roles = rolesIn(s), change = none(), view = { open: !!carry?.open, i: lead, pick: null };
  const now = () => { $('#tune-now').textContent = `${paced(s, bpm.value / first)} BPM`; };
  if (heard?.ok) {
    const fit = fitTo(heard, s);
    const why = $('#tune-why'), was = why.innerHTML;
    bpm.value = Math.round(first * fit.speed); key.value = fit.shift; now();
    const set = [bpm.value, key.value];
    unheard = () => { if (!why.isConnected) return; why.innerHTML = was; if (!played.laid && played.speed === 1 && !played.shift && set[0] === bpm.value && set[1] === key.value) { bpm.value = first; key.value = 0; now(); } shown(); board?.fresh(); };
    why.innerHTML = whyHtml(heard, s, fit, artist); $('#tune-go').textContent = '내 노래에 맞춰 다시 연주';
  }
  bpm.oninput = () => { now(); board?.fresh(); }; key.onchange = () => board?.fresh();
  const words = $('#hum-note'), sing = notes => { hummed = notes; heardAgain(); shown(); el.requestSubmit(); };
  const heardAgain = () => { const on = inPlay(own, roles), back = [(hummed || on?.some(p => p.role === 'lead')) && s.tracks[lead].instrument, on?.some(p => p.role !== 'lead') && 'drums'].filter(k => k && change.off.delete(k)); if (back.length) board?.redraw(); };       // a new tune or sound needs the instrument it goes on
  /** The song as it was. on === true: go on playing from here, with the strip and the talk as they were. */
  const plainSong = on => {
    const from = stage.deck ? stage.deck.now() * played.speed : 0, stay = on === true && { open: view.open, talked: talked.mine ? { asked: talked.asked, reply: talked.asked, typed: talked.typed, done: ' ' } : {} };
    hummed = own = null; effect = 'none';
    const audio = player(stage, { ...s, src: s.src || `${base}songs/${id}/song.mp3` }); tune(id, s, stay);
    if (stay) { audio.currentTime = (s.lead || 0) + Math.max(0, from - 1); audio.play().catch(() => {}); }
  };
  const shown = () => {
    if (!hummed) { $('#tune-go').textContent = heard?.ok ? '내 노래에 맞춰 다시 연주' : '이대로 다시 연주'; return hide(words); }
    note(words, `<p role="status"><b>읽은 음 ${hummed.length}개</b> ${sung(hummed).join(' ')}</p><button type="button" class="plain">선율 빼기</button>`, 'busy');
    words.querySelector('button').onclick = () => { hummed = null; shown(); undo(); };
    $('#tune-go').textContent = heard?.ok ? '내 선율과 내 노래에 맞춰 다시 연주' : '내 선율로 다시 연주';
  };
  const hear = async (blob, again) => {
    note(words, '<p role="status"><b>음을 읽는 중</b></p>', 'busy');
    try {
      const notes = read(await mono(blob, LONGEST + 1, LOW));
      if (!words.isConnected) return;                     // another song was chosen meanwhile
      if (notes.length < 3) throw new Error('few');
      sing(notes);
    } catch { tell(words, notices.hum, again); }
  };
  $('#hum').onclick = () => record($('#hum'), LONGEST, left => `흥얼거리세요, ${left}초 남음. 다 불렀으면 “그만”을 누르세요`, words, blob => hear(blob, () => $('#hum').click()));
  $('#hum-file').onclick = () => choose1(f => hear(f, () => $('#hum-file').click()));
  $('#hum-example').onclick = () => sing(EXAMPLE);
  const undo = () => touched(change) || own || hummed || effect !== 'none' || +bpm.value !== first || +key.value ? el.requestSubmit() : plainSong(keep);
  shown();
  const mine = $('#own-note'), owned = () => {
    if (!own) return hide(mine);
    chopBench(mine, own, { star: starOf(s), roles, name: keyName, hear: snip, changed: () => { heardAgain(); board?.fresh(); }, back: () => { own = null; hide(mine); undo(); } });
  };
  const build = async (blob, again) => {
    try {
      const made = chopped(await mono(blob, 9, RATE), await mono(blob, 9, LOW), roles);
      if (!mine.isConnected) return;
      if (!made) throw new Error('quiet');
      own = made; heardAgain(); owned(); if (own.parts.length === 1) return el.requestSubmit();
      const box = mine.getBoundingClientRect(); if (box.bottom > innerHeight) mine.scrollIntoView({ block: box.height > innerHeight - 100 ? 'start' : 'nearest' }); mine.querySelector('[data-k]').focus({ preventScroll: true });       // several pieces: heard and placed first
    } catch { tell(mine, notices.own, again); }
  };
  $('#own').onclick = () => record($('#own'), 8, left => `끊어서 소리를 내세요, ${left}초 남음. 다 했으면 “그만”을 누르세요`, mine, blob => build(blob, () => $('#own').click()));
  $('#own-file').onclick = () => choose1(f => build(f, () => $('#own-file').click()));
  $('#fx').value = effect; $('#fx').onchange = e => { effect = e.target.value; board?.fresh(); };
  owned();
  /* 수정하기: the record on top opens into the same song's notes (deck.js); the dials below and the ones there are the same dials */
  const sign = () => JSON.stringify([bpm.value, key.value, [...change.off], change.notes, hummed, own && own.v, effect]), dial = (el, to) => { el.value = to; el.dispatchEvent(new Event('input')); el.dispatchEvent(new Event('change')); };
  let board = null, played = { speed: 1, shift: 0, laid: null }, asWritten = JSON.stringify([String(first), '0', [], [], null, null, 'none']), last = asWritten, told = null, keep = false, chat = null, talked = carry?.talked || {}, performing = 0;
  const say = html => { told = html; if (html) chat?.busy(html); const el = stage.querySelector('.deck-note'); if (el && view.open) el.innerHTML = html || ''; };
  const speedNow = () => +bpm.value === first ? 1 : bpm.value / first;
  const bench = {
    s, lead, change, view, get played() { return played; }, song: () => played.laid ? withSong(s, played.laid) : s, hummed: () => !!hummed, dirty: () => sign() !== last, kept: () => touched(change) && sign() !== last, touch: () => {},
    dials: { pace: by => { if (by) dial(bpm, Math.max(+bpm.min, Math.min(+bpm.max, +bpm.value + by * 4))); return paced(s, bpm.value / first); }, shift: by => { if (by) dial(key, Math.max(-5, Math.min(6, +key.value + by))); return +key.value; } },
    said: box => { if (told) { box.innerHTML = told; for (const b of box.querySelectorAll('button')) b.onclick = 'back' in b.dataset ? plainSong : () => el.requestSubmit(); } },
    go: () => { keep = true; undo(); }, hum: () => { $('#hum').closest('section').scrollIntoView({ block: 'center' }); $('#hum').focus({ preventScroll: true }); },
    tone: (i, key) => tone(id, s, i, key),
    hear: async (from, to, onTime) => {
      if (performing) return onTime(null);                // the whole song is being played again: that comes first
      const run = ++tuning; $$('audio').forEach(a => a.pause());
      try {
        const cut = await perform({ base, app, id, song: s, lead: 0, speed: speedNow(), shift: +key.value, hum: hummed, own: inPlay(own, roles), fx: effect, change, only: [from, to], onStep: (text, part) => run === tuning && say(`<p role="status"><b>이 대목을 연주하는 중</b></p><div class="meter"><i style="width:${Math.round(part * 100)}%"></i></div>`) });
        if (run !== tuning || !view.open) { if (run === tuning) told = null; return onTime(null); }
        say(''); const a = Object.assign(document.createElement('audio'), { src: URL.createObjectURL(cut.wav), volume }), end = () => { URL.revokeObjectURL(a.src); a.remove(); onTime(null); }, long = (to - from) / speedNow(), step = () => { if (!a.isConnected || a.paused) return; onTime(Math.min(1, a.currentTime / long)); requestAnimationFrame(step); };
        stage.querySelector('.deck').append(a); a.onended = a.onpause = end; a.onplay = step; await a.play().catch(end);
      } catch { if (run === tuning) { say('<p>이 대목을 연주하지 못했습니다. 인터넷을 확인하고 다시 눌러 주세요.</p>'); } onTime(null); }
    },
  };
  /* 어떻게 바꿔 볼까요?: a line of words turns the same dials (talk.js) */
  const people = async () => { if (home && !data) await Promise.race([arrived, new Promise(r => setTimeout(r, 4000))]); return data || (home ? { artists: [], week: '' } : (gathered ||= fetch(base + 'data/artists.json').then(r => r.ok ? r.json() : Promise.reject()).then(d => Array.isArray(d?.artists) ? d : Promise.reject()).catch(() => ({ artists: [], week: '' })))); };
  const set = to => {
    dial(bpm, to.value); dial(key, to.shift); change.off.clear(); for (const k of to.off) change.off.add(k);
    effect = $('#fx').value = to.fx; if (change.off.has(s.tracks[view.i].instrument)) { view.i = melodic(s).find(i => !change.off.has(s.tracks[i].instrument)); view.pick = null; }
    board?.redraw();
  };
  const talker = {
    s, state: talked, people, not: artist?.name || s.reference, back: () => { talked = { mine: true, asked: { line: '', steps: ['원래 연주로'] } }; plainSong(true); }, hum: bench.hum,
    plain: () => sign() === asWritten && last === asWritten,
    edited: () => change.notes.length > 0 || !!hummed || !!own,       // work of the visitor's own that going back would throw away
    now: () => ({ value: +bpm.value, min: +bpm.min, max: +bpm.max, first, shift: +key.value, off: change.off, fx: effect, sung: hummed ? s.tracks[lead].instrument : null }),
    other: k => { const star = { cellos: 'cello', 'guitar-clean': 'guitar', 'guitar-steel': 'guitar' }[k] || k, song = STARS[star] && songFor(s.case?.mood, star, ready); return song && song.star === star && song.id !== id ? { id: song.id, title: song.title, star: STARS[star], href: `${base}songs/${song.id}/` } : null; },
    undo: () => { talked.failed = false; talked.asked = talked.done = null; set(talked.before); },
    apply: to => {
      talked.before ||= { ...talker.now(), off: new Set(change.off) };
      set(to); talked.failed = false; talked.done = null; talked.mine = keep = true; undo();
    },
  };
  const mount = () => { if (stage.deck) board = deck(stage, stage.deck, bench); const f = stage.querySelector('.talk'); if (f) chat = talk(f, talker); };
  mount();
  /** The visitor's last version of this song, one press away, and above it the version somebody sent. Notes and instruments the song does not have are left out. */
  let bringing = false, basis = '', line = null;       // basis: the address the version on the dials started from, or '' when it is all the visitor's own. line: the kept version they go on from, or null for a new one
  const versions = () => { const c = changes.all()[id]; return c ? [c, ...(Array.isArray(c.old) ? c.old : [])] : []; };       // newest first
  const putVersions = ([head, ...old]) => changes.put(id, head ? { ...head, old: old.slice(0, KEPT - 1).map(o => ({ ...o, old: undefined })) } : null);
  const bring = (is, box, html, from, at = null) => {
    basis = from || ''; line = at;
    const [value, shift, off, notes, hum, , fx] = is, has = k => s.tracks.some(t => t.instrument === k);
    change.notes.splice(0, Infinity, ...notes.filter(n => s.tracks[n.i]).map(n => ({ ...n }))); own = null; hide(mine);
    set({ value: Math.max(+bpm.min, Math.min(+bpm.max, +value || first)), shift: +shift || 0, off: off.filter(has), fx: FX[fx] ? fx : 'none' });
    hummed = hum; shown(); bringing = true; box.innerHTML = `<p role="status">${html} 다시 연주하고 있습니다.</p>`; box.tabIndex = -1; box.focus({ preventScroll: true }); el.requestSubmit();       // the pressed button is gone: the focus waits here for the new player
  };
  const offerKept = () => {
    for (const box of stage.querySelectorAll('.kept, .kept-more')) box.remove(); resumeHere = null;
    const f = stage.querySelector('.talk'), got = gift?.id === id && gift; if (!f) return;
    if (got) {
      if (!got.cut && !got.mine) remember(passes, { k: got.by.at(-1).k, id, title: s.title, names: got.by.map(b => b.name), line: got.line, about: aboutOf(got.is, true), code: got.code, at: Date.now(), answer: got.answer });
      stage.insertAdjacentHTML('afterbegin', `<div class="kept gift">${got.cut ? noticeHtml(notices.brag) : `<p role="status"><b>${got.mine ? '내가 보낸 판' : `${who(got.by.at(-1).name)}이 ${got.answer ? '이어서 고쳐 보낸 답장' : '고쳐서 보낸 판'}`}</b> ${esc(aboutOf(got.is, !got.mine).join(', '))}</p>${got.line ? `<p class="hand">“${esc(got.line)}”</p>` : ''}<div class="row"><button type="button">고친 대로 듣기</button></div>`}</div>`);
      const box = stage.querySelector('.gift'), go = box.querySelector('button'); if (go) go.onclick = () => { bring(got.is, box, got.mine ? '<b>보낸 판</b>을' : '<b>받은 판</b>을', got.code); got.sign = sign(); };
    }
    const more = versions().length - SHOWN; if (more > 0) f.insertAdjacentHTML('beforebegin', `<details class="kept-more"><summary>고친 판 ${more}개 더 보기</summary></details>`);
    const rest = stage.querySelector('.kept-more');
    versions().forEach((saved, i, all) => {
      (i < SHOWN ? rest || f : rest).insertAdjacentHTML(i < SHOWN ? 'beforebegin' : 'beforeend', `<div class="kept own"><p><b>${saved.from ? '받은 판에서 내가 고친 판' : '내가 고친 판'}</b> ${esc(saved.about.join(', '))}</p><div class="row"><button type="button">이어서 듣기</button><button type="button">지우기</button></div></div>`);
      const box = [...stage.querySelectorAll('.kept.own')].at(-1), [go, drop] = box.querySelectorAll('button'), play = () => bring(saved.is, box, '<b>내가 고친 판</b>을', saved.from, saved.at);
      go.onclick = play; if (!i) resumeHere = play;
      drop.onclick = () => { putVersions(all.filter(v => v !== saved)); offerKept(); stage.querySelector('.talk input')?.focus({ preventScroll: true }); };
    });
  };
  /** What was changed, in words. */
  const aboutOf = ([value, shift, off, notes, hum, , fx], theirs) => {
    const [b, k] = JSON.parse(asWritten), gone = notes.filter(n => n.to === null).length;
    return [value !== b && `${paced(s, value / first)} BPM`, shift !== k && keyKo(tuned(s, 1, +shift).key), off.length && `${off.map(i => NAMES[i] || i).join('·')} 빼기`, notes.length > gone && `옮긴 음 ${notes.length - gone}개`, gone && `지운 음 ${gone}개`, hum && (theirs ? '흥얼거린 선율' : '내 선율'), fx !== 'none' && FX[fx][0]].filter(Boolean);
  };
  const bareOf = is => { const all = JSON.parse(is); all[5] = null; return all; };       // without the recorded sound, which is never kept or sent
  const keepChange = is => {
    const bare = bareOf(is);
    if (JSON.stringify(bare) === asWritten || (basis && basis === gift?.code && is === gift.sign)) return '';           // somebody else's version is not the visitor's own until they change it
    const same = JSON.stringify(bare), others = versions().filter(v => v.at !== line && JSON.stringify(v.is) !== same), at = Math.max(Date.now(), ...versions().map(v => v.at + 1)), held = putVersions([{ at, title: s.title, about: aboutOf(bare), is: bare, from: basis }, ...others]); line = at;       // only the version it grew from is replaced
    return !held ? '이 브라우저에 저장하지 못했습니다. 이 쪽을 닫으면 고친 내용이 사라지니, 아래에서 MIDI나 WAV를 받아 두세요.' : `고친 내용은 이 기기에 남아, 다른 노래를 듣거나 다음에 다시 와도 이어서 고칠 수 있습니다.${others.length >= KEPT ? ` 한 노래에 ${KEPT}판까지 남아, 가장 오래된 판은 지웠습니다.` : ''}`;
  };
  brag();
  function brag() {
    const f = $('#brag'); if (!f) return;
    if (!f.querySelector('#brag-name')) f.innerHTML = bragHtml();
    f.hidden = false; const at = $('#brag-note'), name = $('#brag-name'), line = $('#brag-line'); hide(at); passList(); name.value ||= store.get('name') || '';
    const stop = (text, label, act) => { note(at, `<p role="status">${text}</p><button type="button">${label}</button>`); at.querySelector('button').onclick = act; };
    const toDeck = () => { stage.scrollIntoView({ block: 'start' }); stage.querySelector('.deck .open')?.click(); };
    f.onsubmit = e => {
      e.preventDefault();
      const bare = bareOf(last), sounds = JSON.parse(last)[5], got = basis && gift?.id === id && gift.code === basis ? gift : null, before = basis && !got ? unpack(basis, s) : got;
      if (sign() !== last) return stop('고친 것을 아직 듣지 않았습니다. 다시 연주해 들어 본 뒤 보내 주세요.', '고친 대로 연주', () => { hide(at); el.requestSubmit(); });
      if (got && last === got.sign) return stop(`${got.mine ? '이미 보낸 판' : `${who(got.by.at(-1).name)}이 고친 판`} 그대로입니다. 하나만 더 바꾸면 내 판이 됩니다.`, '이어서 고치기', toDeck);
      if (JSON.stringify(bare) === asWritten) return stop(sounds ? '녹음한 소리는 주소에 담을 수 없습니다. 음이나 빠르기를 하나 바꾸거나, 위에서 WAV를 받아 보내 주세요.' : '아직 원래 노래입니다. 빠르기든 악기든 하나만 바꾸면 자랑할 수 있습니다.', '수정하기', toDeck);
      const mine = k => { const by = [...(before?.by || []), { k, name: name.value.trim() }]; return { k, by, code: pack({ is: bare, by, line: line.value }) }; }, sent = passed(passes).filter(p => p.mine && p.id === id).map(p => mine(p.k)).find(m => passed(passes).some(p => p.code === m.code));       // the same version again is the same address
      const { k, by, code } = sent || mine(token()), me = by.at(-1), answer = !!before && !passed(passes).some(p => p.mine && p.k === before.by.at(-1).k);
      if (!code) return stop('고친 음이 많아 주소 하나에 다 담지 못했습니다. 위에서 바꾼 WAV나 MIDI를 받아 보내 주세요.', '받는 곳으로', () => report.scrollIntoView({ block: 'center' }));
      store.set('name', me.name); const url = `${base}songs/${id}/#v=${code}`, about = aboutOf(bare);
      remember(passes, { k, id, title: s.title, names: by.map(b => b.name), line: line.value.trim(), about, code, at: Date.now(), mine: true });
      note(at, `<p role="status"><b>${answer ? '답장할' : '자랑할'} 주소를 만들었습니다.</b> ${esc(s.title)}, ${esc(about.join(', '))}${sounds ? '. 녹음한 소리는 빠집니다' : ''}</p><div class="row"><button type="button">보내기</button><button type="button">주소 복사</button><a class="button" href="${esc(url)}" target="_blank">받는 사람 화면 보기</a></div>`, 'busy');
      const [send, link] = at.querySelectorAll('button');
      send.onclick = () => share(send, { title: `${s.title} (귀동냥)`, text: `${me.name ? `${me.name} 님이` : '내가'} 고친 “${s.title}”${line.value.trim() ? `: ${line.value.trim()}` : ''}`, url }, url); link.onclick = () => copy(link, url, '주소를 복사했습니다');
    };
  }
  offerKept(); if (resume === id && resumeHere) setTimeout(resumeHere); resume = null;
  el.onsubmit = async e => {
    e.preventDefault();
    const spoken = talked.mine || talked.failed, from = stage.deck ? stage.deck.now() * played.speed : 0, stay = keep || spoken, asked = sign(), mineNow = inPlay(own, roles), speed = speedNow(), shift = +key.value, go = $('#tune-go'), start = Date.now(), run = performing = ++tuning;
    talked.mine = false; if (!spoken) { if (talked.reply === talked.asked) talked.reply = null; talked.asked = talked.done = talked.before = null; }
    $$('audio').forEach(a => a.pause()); go.disabled = true;
    try {
      const song = await perform({ base, app, id, song: s, lead: s.lead || 0, speed, shift, hum: hummed, own: mineNow, fx: effect, change, onStep: (text, part) => { if (run !== tuning) return; const html = `<p role="status"><b>${text}</b></p><div class="meter"><i style="width:${Math.round(part * 100)}%"></i></div>`; note(report, html, 'busy'); say(html); } });
      if (run !== tuning) return;                         // another song was chosen meanwhile
      made.forEach(URL.revokeObjectURL); made = [song.wav, song.mid].map(b => URL.createObjectURL(b));
      const { laid } = song, t = tuned(editSong(laid ? withSong(s, laid) : s, s, lead, change), speed, shift);
      played = { speed, shift, laid }; last = asked; const kept = keepChange(asked), theirs = !!gift && basis === gift.code && gift.sign === asked && !gift.mine; resumeHere = null; hide($('#brag-note') || document.createElement('p'));
      const name = `${esc(s.title)} ${laid ? '내 선율 ' : ''}${t.pace}BPM`;
      note(report, `<p role="status"><b>${t.pace} BPM, ${esc(keyKo(t.key))}로 다시 연주했습니다.</b> 이 기기에서 ${Math.max(1, Math.round((Date.now() - start) / 1000))}초 걸렸습니다. 위에서 들립니다.</p>${laid ? laidHtml(laid, s, speed) : ''}${mineNow || effect !== 'none' ? `<p>${[...(mineNow ? whoPlays(mineNow, starOf(s)) : []), effect !== 'none' && `${starOf(s)}에 건 이펙터: ${FX[effect][0]}`].filter(Boolean).join('. ')}</p>` : ''}${kept ? `<p>${kept}${own ? ' 녹음한 소리는 남기지 않습니다.' : ''}</p>` : ''}<div class="row"><a class="button" href="${made[1]}" download="${name}.mid">바꾼 MIDI</a><a class="button" href="${made[0]}" download="${name}.wav">바꾼 WAV</a><button type="button" data-back>원래 연주로</button>${kept ? '<a class="button" href="#brag" data-brag>자랑하기</a>' : ''}</div>${s.credits?.length ? `<p class="src">녹음 악기: ${s.credits.map(esc).join(', ')}</p>` : ''}`);
      told = `<p role="status"><b>고친 대로 연주합니다.</b></p>${report.querySelector('.row').outerHTML}`; talked.before = null; talked.failed = false; if (talked.asked) talked.done = report.querySelector('.row').outerHTML;
      const was = stage.contains(document.activeElement) && document.activeElement;
      const audio = player(stage, { ...t, src: made[0] }); picture(id, t); mount();
      if (theirs) { stage.insertAdjacentHTML('afterbegin', `<div class="kept gift"><p role="status"><b>${who(gift.by.at(-1).name)}이 고친 판</b>입니다. 하나 더 바꾸면 답장할 수 있습니다.</p>${gift.line ? `<p class="hand">“${esc(gift.line)}”</p>` : ''}</div>`); }
      if (was) stage.querySelector(was.id ? `#${was.id}` : spoken ? '.talk-say button' : '.spin')?.focus({ preventScroll: true });       // the pressed button was drawn anew
      report.querySelector('[data-back]').onclick = plainSong;
      for (const b of report.querySelectorAll('[data-at]')) b.onclick = () => { audio.currentTime = (s.lead || 0) + +b.dataset.at; audio.play().catch(() => {}); };
      if (stay) audio.currentTime = (s.lead || 0) + Math.max(0, from / speed - 1);       // changed at the record: on from where the needle was
      else if (laid) audio.currentTime = (s.lead || 0) + Math.max(0, laid.places[0].at / speed - 1.5);       // straight to the hummed tune
      const box = stage.getBoundingClientRect(); if (box.bottom < 200 || box.top > innerHeight - 200) stage.scrollIntoView({ block: 'start' });
      audio.play().catch(() => {});
    } catch (e) { if (run === tuning) { if (bringing) offerKept(); const lost = e.message === 'no place' ? notices.place : notices.play(navigator.onLine, e.offline); talked.failed = !!talked.before; tell(report, lost, () => el.requestSubmit()); say(noticeHtml(lost)); for (const b of stage.querySelectorAll('.deck-note button, .talk-say button')) b.onclick = () => el.requestSubmit(); } }
    finally { keep = bringing = false; if (performing === run) { performing = 0; go.disabled = false; } }
  };
}

/* ---------- 귀: 노래 파일과 마이크 ---------- */
let worker, seq = 0;
const waiting = new Map();
function ear(wav, onStep) {
  if (!worker) {
    worker = new Worker(app + 'worker.js', { type: 'module' });
    worker.postMessage({ base, app });
    worker.onmessage = ({ data: m }) => { const w = waiting.get(m.id); if (!w) return; if (m.step) return w.onStep?.(m.step); waiting.delete(m.id); m.error ? w.reject(new Error(m.error)) : w.resolve(m.result); };
    worker.onerror = e => { for (const w of waiting.values()) w.reject(new Error(e.message || 'worker')); waiting.clear(); worker = null; };
  }
  return new Promise((resolve, reject) => { const id = ++seq; waiting.set(id, { resolve, reject, onStep }); worker.postMessage({ id, wav }, wav ? [wav] : []); });
}
function wavBytes(channels) {
  const n = channels[0].length, c = channels.length, out = new DataView(new ArrayBuffer(44 + n * c * 2)), word = (o, s) => [...s].forEach((ch, i) => out.setUint8(o + i, ch.charCodeAt(0)));
  word(0, 'RIFF'); out.setUint32(4, 36 + n * c * 2, true); word(8, 'WAVEfmt '); out.setUint32(16, 16, true); out.setUint16(20, 1, true); out.setUint16(22, c, true);
  out.setUint32(24, RATE, true); out.setUint32(28, RATE * c * 2, true); out.setUint16(32, c * 2, true); out.setUint16(34, 16, true); word(36, 'data'); out.setUint32(40, n * c * 2, true);
  for (let i = 0, o = 44; i < n; i++) for (let k = 0; k < c; k++, o += 2) out.setInt16(o, Math.max(-1, Math.min(1, channels[k][i])) * 32767, true);
  return out.buffer;
}
const earNote = $('#ear-note');
const meter = (text, part) => note(earNote, `<p role="status"><b>${text}</b></p><div class="meter"><i style="width:${part}%"></i></div>`, 'busy');
async function measure(blob, what) {
  let step = '파형을 읽는 중', start = Date.now();
  const draw = () => { const s = (Date.now() - start) / 1000; meter(`${step}${s >= 4 ? ` ${Math.round(s)}초째` : ''}`, 96 * (1 - Math.exp(-s / 12))); };
  draw();
  const timer = setInterval(draw, 500);
  try {
    const all = await new OfflineAudioContext(1, 1, RATE).decodeAudioData(await blob.arrayBuffer()).catch(() => { throw new Error('decode'); });
    const n = Math.floor(Math.min(75, all.duration) * RATE), off = new OfflineAudioContext(Math.min(2, all.numberOfChannels), n, RATE), src = off.createBufferSource();
    src.buffer = all; src.connect(off.destination); src.start(0, all.duration > 110 ? 25 : 0);       // past a long introduction, into the song
    const cut = await off.startRendering();
    const r = await ear(wavBytes([...Array(cut.numberOfChannels)].map((_, i) => cut.getChannelData(i))), s => { step = s; });
    clearInterval(timer);
    if (!r.ok) return sorry(earNote, '박자를 찾지 못했습니다.', '너무 짧거나 조용한 소리입니다. 드럼이 들리는 부분으로 다시 넣어 주세요.');
    heard = r; hide(earNote); showHeard(what); draft(); if (home) form.requestSubmit();
  } catch (e) {
    clearInterval(timer);
    if (e.message === 'decode') sorry(earNote, '이 파일은 읽지 못했습니다.', 'mp3, wav, m4a 파일로 다시 골라 주세요.');
    else sorry(earNote, navigator.onLine ? '소리를 재지 못했습니다.' : '인터넷이 끊겼습니다.', '적은 내용은 그대로 있습니다. 파일 없이 만들 수도 있습니다.', () => measure(blob, what));
  }
}
function showHeard(what = '레퍼런스') {
  const el = $('#heard');
  el.hidden = !heard;
  if (!heard) return;
  el.innerHTML = `<p><b>${esc(what)}에서 잰 값</b> <button type="button" class="plain">빼기</button></p><dl><div><dt>빠르기</dt><dd>${Math.round(heard.bpm)} BPM${heard.bpmSure < .2 ? '<small>확신 낮음</small>' : ''}</dd></div><div><dt>조</dt><dd>${esc(keyKo(heard.key))}${heard.keySure < .1 ? '<small>확신 낮음</small>' : ''}</dd></div><div><dt>박자</dt><dd>${heard.meter}박</dd></div><div><dt>크기</dt><dd>${shape(heard.energy)}</dd></div></dl>`;
  el.querySelector('button').onclick = () => { heard = null; showHeard(); draft(); unheard?.(); unheard = null; };
}
let recorder;
/** Records up to so many seconds; the same button stops it. */
async function record(button, seconds, say, at, done) {
  if (recorder?.state === 'recording') return recorder.stop();
  let stream;
  try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } }); } catch (e) {
    return sorry(at, e.name === 'NotAllowedError' ? '마이크가 꺼져 있습니다.' : '쓸 수 있는 마이크가 없습니다.', button.id === 'listen' ? '브라우저 설정에서 마이크를 켜거나, 노래 파일이나 곡 이름을 넣어 주세요.' : '브라우저 설정에서 마이크를 켜거나, 옆의 단추로 소리 파일을 넣어 주세요.');
  }
  $$('audio').forEach(a => a.pause());
  const parts = [], was = button.textContent;
  recorder = new MediaRecorder(stream); recorder.by = button;
  recorder.ondataavailable = e => parts.push(e.data);
  let left = seconds;
  const tick = () => { note(at, `<p role="status"><b>${say(left)}</b></p><div class="meter"><i style="width:${(seconds - left) / seconds * 100}%"></i></div>`, 'busy'); if (left-- <= 0) recorder.stop(); };
  const timer = setInterval(tick, 1000);
  recorder.onstop = () => { clearInterval(timer); stream.getTracks().forEach(t => t.stop()); button.textContent = was; done(new Blob(parts, { type: recorder.mimeType })); };
  recorder.start(); button.textContent = '그만'; tick();
}
function listen() {
  if (recorder?.state !== 'recording') ear().catch(() => {});      // opens while the phone is listening
  record($('#listen'), 20, left => `듣는 중, ${left}초 남음. 폰을 스피커 가까이 두세요`, earNote, blob => measure(blob, '들려준 노래'));
}

/* ---------- 주문 ---------- */
/** What is being asked for: the pressed buttons, or the line, or the example the page shows. */
/** A button pressed before the songs were here is pressed again, or says that they did not come. */
function press1() { const b = pending; pending = null; if (!b) return; if (ready.length) b.click(); else { tell(work, notices.song, () => b.click()); toSong(); } }
let pressed = '', pending = null;      // pending: a button pressed before the list of songs was here
const order = () => orderText({ wish: pressed || $('#wish').value.trim() || (heard ? '' : $('#wish').dataset.example || ''), reference: $('#reference').value.trim(), heard, artist, week: data?.week });
/** The order sheet further down the page follows the same words. */
function writeOrder() { if ($('#order')) $('#order').textContent = order(); }
async function copy(button, text, done = '복사했습니다') {
  const was = button.textContent;
  try { await navigator.clipboard.writeText(text); button.textContent = done; } catch { button.textContent = '복사하지 못했습니다'; }
  setTimeout(() => { button.textContent = was; }, 2000);
}
/** The phone's own share sheet where there is one, the address on the clipboard elsewhere. */
async function share(button, what, text) {
  if (navigator.share && (!what.files || navigator.canShare?.(what))) { try { return await navigator.share(what); } catch (e) { if (e.name === 'AbortError') return; } }
  copy(button, text, '주소를 복사했습니다');
}
const draft = () => { pressed = ''; writeOrder(); if (!form.dataset.artist) store.set('draft', { wish: $('#wish').value, reference: $('#reference').value, heard }); };
function setReference(name) {
  const plain = s => s.toLowerCase().replace(/\s*\([^)]*\)/g, '').trim(), want = plain(name);
  const parts = [want, ...name.split(/\s[-–—:/]\s|의 |,/).map(plain)];
  const hit = want && data?.artists.find(a => parts.includes(plain(a.name)) || a.name.toLowerCase() === want || a.aka?.toLowerCase() === want);
  artist = hit || (want && !/\s[-–—:/]\s|의 /.test(name) ? { name: name.trim() } : null);
  if (data && $('#said')) $('#said').innerHTML = saidHtml(artist, data, !!form.dataset.artist);
  draft();
}
const API = document.body.dataset.api || base;
async function call(path, body) {
  const res = await fetch(`${API}api/${path}`, body ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) } : { cache: 'no-store' });
  const kind = res.headers.get('content-type') || '';
  if (!kind.includes('json')) throw Object.assign(new Error('closed'), { closed: true });
  const out = await res.json();
  if (!res.ok) throw Object.assign(new Error(out.error), { told: true });
  return out;
}
const work = $('#work'), home = !!$('#home');
/** To the song: next to the buttons on the first page, so the page moves only when the song is out of sight. */
let hand = 0, look = 0;       // when the visitor last moved the page, and the second look below
for (const e of ['wheel', 'touchstart', 'pointerdown', 'keydown']) addEventListener(e, () => { hand = performance.now(); }, { passive: true, capture: true });
const toSong = (once = false) => {
  if (!home) return work.scrollIntoView({ block: 'start' });
  $('#now').classList.add('got');
  const top = $('#stage').getBoundingClientRect().top;
  if (top < 48 || top > innerHeight * .4) $('#stage').scrollIntoView({ block: 'start' });
  if (once) return;
  const asked = performance.now(); clearTimeout(look); look = setTimeout(() => { if (hand <= asked) toSong(true); }, 700);      // the page may still have been moving, to the line being typed in, when the song seemed in sight
};
/** The list of finished songs. */
const list = () => fetch(base + 'data/songs.json').then(r => r.ok ? r.json() : []).then(l => Array.isArray(l) ? l : []).catch(() => []);
let opened, begun = false;
const opening = new Promise(done => { opened = () => { begun = true; done(); }; });
async function send(body) {
  if (!begun) { note(work, '<p role="status"><b>노래 목록을 받는 중입니다.</b> 다 받으면 바로 골라 들려 드립니다.</p>', 'busy'); toSong(); await opening; }
  if (!live && !ready.length) ready = await list();
  if (!live && ready.length) return answer(body);
  if (!live && !document.body.dataset.api) { tell(work, notices.song, () => send(body)); return toSong(); }
  for (const b of $$('button[type=submit]')) b.disabled = true;
  note(work, '<p role="status"><b>주문을 보내는 중</b></p>', 'busy');
  toSong();
  try {
    if (state === 'closed') throw new TypeError('closed');
    const { id } = await call('songs', body);
    store.set('songs', [{ id, at: Date.now(), week: data?.week, wish: body.wish, reference: body.reference, words: (artist?.words || []).map(w => w[0]) }, ...(store.get('songs') || [])].slice(0, 20));
    history.replaceState(null, '', '#' + id);
    follow(id);
  } catch (e) {
    for (const b of $$('button[type=submit]')) b.disabled = false;
    if (e.told) sorry(work, esc(e.message), '적은 내용은 그대로 있습니다.');
    else sorry(work, navigator.onLine ? '작곡실이 지금 닫혀 있습니다.' : '인터넷이 끊겼습니다.', `적은 내용은 이 기기에 남겨 두었습니다. 그동안 <a href="${base}songs/">먼저 만든 노래</a>를 들어 보세요.`, () => send(body));
  }
}
/** The studio's own words, step by step, until there is a song. */
async function follow(id) {
  let missed = 0;
  for (;;) {
    let job;
    try { job = await call('songs/' + id); missed = 0; } catch (e) {
      if (e.told) { sorry(work, esc(e.message), '새로 주문해 주세요.'); break; }
      if (++missed > 5) { sorry(work, '작곡실과 연결이 끊겼습니다.', '작업은 계속되고 있을 수 있습니다.', () => follow(id)); break; }
      await new Promise(r => setTimeout(r, 4000)); continue;
    }
    if (job.state === 'done') { hide(work); show(id, job.song); break; }
    if (job.state === 'failed') { sorry(work, esc(job.steps.at(-1).text), '적은 내용은 그대로 있으니 다시 눌러 주세요.'); break; }
    const last = job.steps.at(-1), since = last ? Math.round(Date.now() / 1000 - last.at) : 0;
    note(work, job.state === 'waiting' ? `<p role="status"><b>앞에 ${job.ahead}곡이 있습니다.</b></p><p>이 쪽을 닫아도 순서는 그대로입니다.</p>`
      : `<ol class="steps">${job.steps.map((s, i) => `<li${i === job.steps.length - 1 ? ' class="now"' : ''}>${s.who ? `<b>${esc(s.who)}</b> ` : ''}${esc(s.text)}${i === job.steps.length - 1 && since > 3 ? ` <span class="src">${clock(since)}</span>` : ''}</li>`).join('')}</ol><p class="src">노래 한 곡에 10분 넘게 걸리기도 합니다. 닫았다가 이 주소로 다시 와도 이어집니다.</p>`, 'busy');
    await new Promise(r => setTimeout(r, 2000));
  }
  for (const b of $$('button[type=submit]')) b.disabled = false;
}
/* ---------- 쓴 노래 ---------- */
function answer(body) {
  pressed = '';
  const made = madeFor(artist, ready, body.wish), order = { wish: wishOnly(body.wish, artist || made && { name: made.reference }), words: (artist?.words || []).map(w => w[0]), genres: artist?.in, heard, made };
  let choice = choose(order); const now = songFor(choice.mood.key, choice.star.key, ready);
  if (home && !asking && now.title === $('#player h3')?.textContent && !(artist && artist.slug === $('.today')?.dataset.slug)) choice = another(choice, order, ready, now);
  wished = data ? '' : body.wish;
  const clue = choice.mood.why.length || choice.star.why.length;
  offer(choice.mood.key, choice.star.key, { choice, ...(!clue ? { head: `${MOODS[choice.mood.key]}부터 들려 드립니다.` } : !body.wish ? { head: '들려준 소리와 결이 가장 가까운 노래입니다.' } : {}), own: !artist && made && made === songFor(choice.mood.key, choice.star.key, ready), lost: data?.artists.length && !artist && !heard ? stranger(body.wish) : '' }, body);
}
let asking = 0;       // the order that counts: the last one
let wished = '';       // what was asked for before the musicians arrived: the weeks follow it once they do
/** One of the finished songs, why it was picked, and the other cases one press away. */
async function offer(mood, star, told, body) {
  const s = songFor(mood, star, ready);
  note(work, pickedHtml({ ...told, pads: !home, song: s, weeks: data?.weeks, artist: told.choice ? artist : null, rare: told.choice && artist && data ? tryNext(artist, data.artists) : null, models: data?.models, week: data?.week, at: `${base}songs/${s.id}/` }), 'busy');
  swaps(s); if (told.choice) weekNote(artist);
  const because = told.choice ? becauseHtml({ ...told, artist: artist?.slug ? artist : null, wish: body?.wish, week: data?.week, same: $('#player h3')?.textContent === s.title }) : '';
  if (body) { store.set('songs', [{ id: s.id, title: s.title, at: Date.now(), week: data?.week, reference: body.reference, words: (artist?.words || []).map(w => w[0]) }, ...(store.get('songs') || []).filter(x => x.id !== s.id)].slice(0, 20)); mineList(); }
  toSong();
  if (location.hash !== '#' + s.id) history[playing && ready.some(x => '#' + x.id === location.hash) ? 'pushState' : 'replaceState'](null, '', '#' + s.id);       // back goes to the song before
  const turn = ++asking, wait = setTimeout(() => work.insertAdjacentHTML('afterbegin', `<p role="status" class="coming"><b>“${esc(s.title)}”${josa(s.title, '을/를')} 받는 중입니다.</b></p>`), 1200);
  try {
    const res = await fetch(`${base}songs/${s.id}/song.json`);
    if (!res.ok) throw new Error(res.status);
    const song = await res.json();
    if (turn === asking) { show(s.id, song, f => `${base}songs/${s.id}/${f}`); if (because) $('#player .facts')?.insertAdjacentHTML('afterend', `<p class="because">${because}</p>`); }
  } catch { if (turn === asking) tell(work, notices.song, () => offer(mood, star, told, body)); }
  finally { clearTimeout(wait); if (turn === asking) work.querySelector('.coming')?.remove(); }
}
/** The twelve buttons show which song is on, and the order sheet button copies the same choice in words. */
let on = {};
function swaps(s) {
  on = { mood: s.mood, star: s.star };
  for (const b of $$('[data-mood], [data-star]')) b.setAttribute('aria-pressed', on[b.dataset.mood ? 'mood' : 'star'] === (b.dataset.mood || b.dataset.star));
  const sheet = work.querySelector('[data-order]'), send1 = work.querySelector('[data-share]');       // not there while a notice stands in their place
  if (sheet) sheet.onclick = e => copy(e.target, order());
  if (send1) send1.onclick = e => { const url = `${base}songs/${s.id}/`; share(e.target, { title: `${s.title} (귀동냥)`, url }, url); };
  writeOrder();
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-mood], [data-star]');
  if (!b) return;
  if (!ready.length) { pending = b; if (begun) list().then(l => { ready = l; press1(); }); return; }
  const { mood, star } = { ...on, ...b.dataset };
  pressed = `${MOODS[mood]}, 주인공 악기는 ${STARS[star]}.`;
  offer(mood, star, { head: '누른 단추에 맞는 노래입니다.', why: `<p>누른 단추: <b>${MOODS[mood]}</b>, <b>${STARS[star]}</b></p>` });
});
/** The song's notes did not arrive: the plain player still plays, and the rest can be asked for again. */
function missing(el, again) {
  let at = el.querySelector('.note'); if (!at) { at = document.createElement('div'); el.append(at); }
  tell(at, notices.notes, () => { at.remove(); again(); });
}
/* "자랑하기" beside the record goes down to the form without touching the address */
document.addEventListener('click', e => { if (!e.target.closest('[data-brag]')) return; e.preventDefault(); $('#brag').scrollIntoView({ block: 'start' }); $('#brag-line').focus({ preventScroll: true }); });
let early = false;          // "말하기" pressed on the first HTML, before the song behind it was here
/* On a phone the on-screen keyboard stays up over the answer until the line loses the focus */
addEventListener('submit', e => {
  const line = matchMedia('(pointer: coarse)').matches && e.target.querySelector?.('input:focus'), view = window.visualViewport; if (!line) return;
  line.blur(); if (!view || e.target.id !== 'ask') return;
  let calm; const sent = performance.now(), settled = () => { clearTimeout(calm); calm = setTimeout(() => { view.removeEventListener('resize', settled); if (asking && hand <= sent) toSong(); }, 150); };      // the closing keyboard cuts the scroll to the song short
  view.addEventListener('resize', settled); setTimeout(() => view.removeEventListener('resize', settled), 4000);
}, true);
addEventListener('submit', e => {
  if (e.target.matches?.('.talk')) { e.preventDefault(); early ||= !e.target.onsubmit; }
  else if (e.target.matches?.('#tune, #film, #brag') && !e.target.onsubmit) { e.preventDefault(); const at = e.target.querySelector('#tune-note, #film-note, #brag-note'); if (at) note(at, noticeHtml(notices.wait), 'busy'); }
}, true);
/** The example in the first HTML becomes a real player before anyone orders. It does not start by itself. */
async function example() {
  const s = home && ready.find(x => x.id === work.dataset.example), idle = () => !live && !playing && !$('#now').classList.contains('got');
  if (!s || !idle()) return;
  swaps(s);
  try {
    const song = await (await fetch(`${base}songs/${s.id}/song.json`)).json();
    if (idle()) { const typed = $('#talk')?.value; player($('#player'), { ...song, src: `${base}songs/${s.id}/${song.audio}` }); tune(s.id, song, { talked: { typed } }); if (early && typed) $('.talk').requestSubmit(); }
  } catch { if (idle()) missing($('#player'), example); }      // the plain player from the first HTML stays
}
let playing, loaded;
const arrived = new Promise(done => { loaded = done; });      // the artists' words are here, or are not coming
function show(id, s, src = f => `${API}api/songs/${id}/${f}`) {
  playing = id;
  if ($('#fix')) $('#fix').hidden = !live;
  $('#stage').hidden = false;
  const audio = player($('#player'), { ...s, src: src('song.mp3') });
  if (live) { for (const f of ['#tune', '#brag']) if ($(f)) $(f).hidden = true; } else tune(id, s);
  $('#files').innerHTML = (home && !live ? [] : [['song.mp3', 'MP3'], ['song.mid', 'MIDI'], ['song.musicxml', '악보']].map(([f, t]) => `<a class="button" href="${src(f)}" download="${esc(s.title)}.${f.split('.')[1]}">${t} 받기</a>`)).join('') + (home && !live ? `<a class="button" href="${base}songs/${id}/">기록 모두 보기</a><button type="button" id="share">노래 주소 복사</button>` : '');
  if ($('#share')) $('#share').onclick = e => copy(e.target, `${base}songs/${id}/`);
  if ($('#how-title')) $('#how-title').textContent = `“${s.title}”을 이렇게 만들었습니다`.replace('”을', '”' + josa(s.title, '을/를'));
  $('#made').innerHTML = home && !live ? `${madeHtml(s, false)}<p><a href="${base}songs/${id}/">찾아 읽은 곡과 주문서까지 모두 보기</a></p>` : `${madeHtml(s)}<details class="slip"><summary>작곡가에게 준 주문서 전문</summary><pre>${esc(s.order)}</pre></details>`;
  const all = store.get('songs') || [], mine = all.find(x => x.id === id);
  if (mine) { mine.title = s.title; store.set('songs', all); mineList(); }
  if (home) { if (live) toSong(); } else (live ? $('#stage') : work).scrollIntoView({ block: 'start' });
  audio.play().catch(() => {});
}
/** What the first screen says to someone who has been here: the last song, and what the AIs have newly said about its reference. */
function again(s) {
  const a = data?.artists.find(x => x.name === s.reference), later = a?.slug && s.week && data.week > s.week;
  const fresh = !a?.slug ? [] : later ? a.words.map(w => w[0]).filter(w => !s.words?.includes(w)) : a.newWords || [];
  const news = !fresh.length && !later && firstTime(a) ? `: ${firstTime(a)}` : `에게 이번 주 새로 붙은 말: ${fresh.length ? fresh.map(said).join(' ') : '없음'}`;
  return `<b>지난번에 받은 노래</b> <a href="${base}songs/${esc(s.id)}/" data-play="${esc(s.id)}">${esc(s.title)}</a>${a?.slug ? `. ${esc(a.name)}${news} ${pageOf(a)}` : ''}`;
}
/** The line under the slip: what this device remembers. One line, so the song stays on the first screen; the rest is a press away. A first visit has nothing there. */
function greet() {
  const el = $('#again'), all = changes.all(), last = (store.get('songs') || []).find(s => s.title), mine = Object.keys(all)[0]; if (!el) return;
  const guessed = guessLine(store.get('guess'), data?.week), marked = guessed.startsWith('<b>지난번');       // marks that came this week go first
  const all1 = [marked && guessed, mine && `<b>내가 고친 노래</b> ${keptLink(mine, all[mine])}`, last && again(last), bragLine(passed(passes), base), !marked && guessed].filter(Boolean).map(t => `<span>${t}</span>`), was = el.querySelector('details')?.open;
  el.hidden = !all1.length; el.innerHTML = (all1[0] || '') + (all1.length > 1 ? `<details${was ? ' open' : ''}><summary>지난번 것 ${all1.length - 1}가지 더 보기</summary>${all1.slice(1).join('')}</details>` : '');
}
const keptLink = (id, c) => `<a href="${base}songs/${esc(id)}/" data-play="${esc(id)}" data-resume>${esc(c.title)} 이어서 듣기</a> <span class="src">${esc(c.about.join(', '))}</span>`;
function mineList() {
  const songs = (store.get('songs') || []).filter(s => s.title), edits = changes.all(), el = $('#mine');
  const all = [...songs, ...Object.entries(edits).filter(([id]) => !songs.some(s => s.id === id)).map(([id, c]) => ({ id, title: c.title, at: c.at }))].sort((a, b) => b.at - a.at);
  el.hidden = !all.length;
  el.innerHTML = `<h2>내가 받은 노래</h2><ul class="lines" id="mine-list"></ul>`;
  $('#mine-list').innerHTML = all.map(s => {
    const a = data?.artists.find(x => x.name === s.reference), later = a?.slug && s.week && data.week > s.week, fresh = later ? a.words.map(w => w[0]).filter(w => !s.words?.includes(w)) : [];
    return `<li><a href="${base}songs/${esc(s.id)}/" data-play="${esc(s.id)}"><b>${esc(s.title)}</b></a> <span class="src">${new Date(s.at).toLocaleDateString('ko-KR')}${s.reference ? `, 레퍼런스 ${esc(s.reference)}` : ''}</span>${edits[s.id] ? `<p>내가 고친 판: ${keptLink(s.id, edits[s.id])}</p>` : ''}${later ? `<p>${fresh.length ? `그 뒤 AI들이 새로 쓴 말 ${fresh.map(said).join(' ')}` : `${day(data.week)}에도 새로 쓴 소리말은 없습니다.`} ${pageOf(a)}</p>` : ''}</li>`;
  }).join('');
}

/* ---------- 다음 주 말 맞히기 ---------- */
/** The week by week row above the game: it shows the musician of the game, and the coming Monday with the words picked for it. */
function weekRow(a, picked) {
  const el = $('#week-row'); if (!el || !data) return;
  const same = el.dataset.slug === a.slug && el.dataset.week === data.week, at = $('#week-next').contains(document.activeElement); if (!same && !ready?.length) return;
  if (same) $('#week-next').innerHTML = nextHtml(data.week, picked, Date.now()); else { el.innerHTML = weeksHtml(a, data, ready, { files: base, picked, now: Date.now() }); el.dataset.slug = a.slug; el.dataset.week = data.week; }
  if (at) $('#week-next a').focus({ preventScroll: true });       // whoever had walked to the last box with the keyboard stays there
}
/** The row and the game are only for musicians three AIs or more named. For anyone else the row says whose it still is. */
function weekNote(a) {
  if (a?.slug && data && $('.today')) $('.today').outerHTML = todayHtml(a, data.week);
  const el = $('#week-row'); if (!el || !game || !data) return;
  $('#week-note')?.remove();
  if (!a?.slug || game.follow(a.name)) return;
  const of = data.artists.find(x => x.slug === el.dataset.slug), name = a.name.replace(/\s*\([^)]*\)/g, '');
  if (of) el.insertAdjacentHTML('beforebegin', `<p id="week-note"><b>${esc(name)}</b>${josa(name, '은/는')} 이번 주에 부른 AI가 세 곳이 안 되어 주별 칸이 없습니다. 아래는 ${esc(of.name.replace(/\s*\([^)]*\)/g, ''))}의 칸입니다.</p>`);
}
const game = guess({ store, changed: greet, seen: weekRow, latest: () => fetch(base + 'data/artists.json', { cache: 'no-cache' }).then(r => r.json()).then(d => d.week).catch(() => '') });
document.addEventListener('click', e => { const l = e.target.closest('a[data-guess]'); if (l && game && !(e.ctrlKey || e.metaKey || e.shiftKey || e.button)) { e.preventDefault(); game.show(l.dataset.guess); } });
if (game && new URL(location.href).searchParams.get('guess')) game.show(new URL(location.href).searchParams.get('guess'));
/* ---------- 시작 ---------- */
async function start() {
  form.onsubmit = async e => {
    e.preventDefault();
    if (home && !data) { const b = form.querySelector('.go'); b.disabled = true; const wait = setTimeout(() => tell($('#tell') || work, notices.coming), 400); await Promise.race([arrived, new Promise(r => setTimeout(r, 4000))]); clearTimeout(wait); b.disabled = false; }
    if (document.activeElement === $('#reference')) $('#reference').blur();
    if (home) {                                    // one line says it all: the artist is read out of the sentence, and an empty line means the example
      const box = $('#wish');
      if (!box.value.trim() && !heard) box.value = box.dataset.example;
      $('#reference').value = ''; setReference('');
    }
    const body = { wish: $('#wish').value.trim(), reference: $('#reference').value.trim(), heard };
    const reply = $('#tell') || work;
    hide(reply);
    const hint = !body.reference && !heard && data && asked(body.wish, data.artists);
    if (hint) { $('#reference').value = body.reference = hint.name; setReference(hint.name); }
    if (!body.wish && !body.reference && !heard) { tell(reply, notices.blank); return $('#wish').focus(); }
    send(body);
  };
  if ($('#fix')) $('#fix').onsubmit = e => { e.preventDefault(); const wish = $('#fix-wish').value.trim(); if (!wish) return $('#fix-wish').focus(); send({ wish, reference: $('#reference').value.trim(), heard, parent: playing }); };
  // Leaving the reference box adds lines above the button, so the press would miss it: hold the box until the order is in.
  if (!home) form.querySelector('.go')?.addEventListener('mousedown', e => e.preventDefault());
  $('#wish').oninput = draft; $('#reference').onchange = e => setReference(e.target.value);
  $('#listen').onclick = listen; $('#file').onclick = () => $('#file-in').click();
  $('#file-in').onchange = e => { const f = e.target.files[0]; if (f) measure(f, f.name.replace(/\.\w+$/, '')); e.target.value = ''; };
  const open = () => { const id = location.hash.slice(1); const s = ready.find(x => x.id === id); if (s) playing === id ? toSong() : offer(s.mood, s.star, { head: `“${esc(s.title)}”${josa(s.title, '을/를')} 들려 드립니다.`, why: `<p>${MOODS[s.mood]}, 주인공 악기는 ${STARS[s.star]}</p>` }); else if (live && /^[\w-]{8,20}$/.test(id)) follow(id); };
  addEventListener('hashchange', open);
  // a song's link is its own page; here it plays on the record instead
  addEventListener('click', e => { const a = e.target.closest?.('a[data-play]'); if (!a || e.ctrlKey || e.metaKey || e.shiftKey || e.button) return; e.preventDefault(); const id = a.dataset.play; if ('resume' in a.dataset) { if (playing === id && resumeHere) { toSong(); return resumeHere(); } resume = id; } if (location.hash === '#' + id) open(); else location.hash = id; });
  const studio = document.body.dataset.api || !location.hostname.endsWith('.github.io');      // the public pages have no studio to ask
  [live, ready] = await Promise.all([state === 'closed' || !studio ? false : call('hello').then(() => true, () => false), list()]);
  if ($('#ready')) $('#ready').hidden = live || !ready.length;
  document.body.classList.toggle('live', live);       // the studio changes a song by writing it again, not on the record
  const saved = home || form.dataset.artist ? null : store.get('draft');
  if (saved) { $('#wish').value = saved.wish || ''; $('#reference').value = saved.reference || ''; heard = saved.heard; showHeard(); }
  const first = home && ready.find(x => x.id === work.dataset.example);
  if (first) swaps(first);                         // the buttons know which song is on before the artist data arrives
  opened(); open(); if (!live) press1();
  if (home) buttons();
  const load = async () => {
    hide($('#data-note'));
    const slow = setTimeout(() => tell($('#data-note'), notices.slow), SLOW_AFTER);
    try {
      if (state === 'slow') await new Promise(r => setTimeout(r, 9000));
      const res = await fetch(base + (state === 'error' ? 'data/none.json' : 'data/artists.json'), { signal: AbortSignal.timeout?.(GIVE_UP_AFTER) });
      if (!res.ok) throw new Error(res.status);
      const got = await res.json(); if (!Array.isArray(got?.artists)) throw new Error('shape');
      data = got;
      if (state === 'empty') data.artists = [];
      if (state === 'old') data.week = '2026-11-01';
      clearTimeout(slow); hide($('#data-note'));
      const days = Math.floor((Date.now() - Date.parse(data.week)) / 864e5);
      if (!data.artists.length) { tell($('#data-note'), notices.empty); game?.lost(); }
      else if (state === 'api' || data.failed) tell($('#data-note'), notices.api(state === 'api' ? 503 : data.failed, data.week));
      else if (days > OLD_AFTER_DAYS) tell($('#data-note'), notices.old(days, data.week));
    } catch { clearTimeout(slow); game?.lost(load); return tell($('#data-note'), notices.error, load); }
    $('#names').innerHTML = data.artists.map(a => `<option value="${esc(a.name)}">`).join('');
    setReference($('#reference').value); mineList();
    game?.arrived(data); greet(); const who = wished && asked(wished, data.artists); if (who) weekNote(who); wished = '';
  };
  greet(); example(); await load(); loaded();
}
/* ---------- 첫 화면의 단추 ---------- */
function buttons() {
  const ask = line => { $('#wish').value = line; heard = null; showHeard(); form.requestSubmit(); };
  let picked = $('[data-who][aria-pressed=true]').dataset.who;
  const words = () => {                            // never leave another artist's words under the pressed name
    const a = data?.artists.find(x => x.name === picked);
    $('#who').innerHTML = a ? saidHtml(a, data, true) : `<p role="status">${esc(picked)}에게 AI들이 쓴 말을 ${data ? '이번 자료에서 찾지 못했습니다' : '아직 받지 못했습니다'}. 노래는 들을 수 있습니다.</p>`;
  };
  for (const b of $$('[data-wish]')) b.onclick = () => ask(b.dataset.wish);
  for (const b of $$('[data-set]')) b.onclick = () => {
    for (const o of $$('[data-set]')) o.setAttribute('aria-pressed', o === b);
    for (const p of $$('[data-in]')) p.classList.toggle('on', p.dataset.in === b.dataset.set);
  };
  const more = $('.more-try');           // on a phone the sets are one row to swipe until this opens them
  if (more) more.onclick = () => { const open = $('#try').classList.toggle('open'); more.setAttribute('aria-expanded', open); more.textContent = open ? '접기' : '펼치기'; };
  for (const b of $$('[data-ai]')) b.onclick = () => {
    for (const o of $$('[data-ai]')) o.setAttribute('aria-pressed', o === b);
    for (const g of $$('[data-missed]')) g.hidden = g.dataset.missed !== b.dataset.ai;
  };
  for (const b of $$('[data-genre]')) b.onclick = () => {
    for (const o of $$('[data-genre]')) o.setAttribute('aria-pressed', o === b);
    for (const g of $$('[data-names]')) g.hidden = g.dataset.names !== b.dataset.genre;
    $(`[data-names="${b.dataset.genre}"] [data-who]`).click();
  };
  for (const b of $$('[data-who]')) b.onclick = () => {
    for (const o of $$('[data-who]')) o.setAttribute('aria-pressed', o === b);
    picked = b.dataset.who; $('#who-go').textContent = `${b.textContent} 결로 노래 듣기`;
    words(); if (!data) arrived.then(words);
  };
  $('#who-go').onclick = () => ask(`${picked.replace(/\s*\([^)]*\)/g, '')}처럼`);
  $('#copy').onclick = e => copy(e.target, $('#order').textContent);
}
if (form) start();
/** A version that came with the address of a song's page. */
function open1(id, s) {
  if (!location.hash.startsWith('#v=')) return;
  const code = location.hash.slice(3), got = unpack(code, s); if (!got) { gift = { id, cut: true }; return; }
  const k = got.by.at(-1).k, all = passed(passes), sent = all.filter(p => p.mine);
  gift = { id, code, ...got, mine: sent.some(p => p.k === k), answer: got.by.slice(0, -1).some(b => sent.some(p => p.k === b.k)) };
}
/* Another version of the song that is on: the page starts over and goes to it, also when the same line is pressed twice */
if (!form && $('[data-song]')) {
  const over = () => { history.scrollRestoration = 'manual'; try { sessionStorage.setItem('gwidongnyang.to', '1'); } catch { /* it opens at the top */ } location.reload(); };
  addEventListener('hashchange', () => { if (location.hash.startsWith('#v=')) over(); });
  addEventListener('click', e => { const a = e.target.closest?.('#brag-list a'); if (a && a.href === location.href && !(e.ctrlKey || e.metaKey || e.shiftKey || e.button)) { e.preventDefault(); over(); } });
}
function toGift() {
  let asked; try { asked = sessionStorage.getItem('gwidongnyang.to'); sessionStorage.removeItem('gwidongnyang.to'); } catch { /* no storage */ } if (!asked) return;
  const box = $('.gift'); if (box) { box.scrollIntoView({ block: 'center', behavior: 'instant' }); box.querySelector('button')?.focus({ preventScroll: true }); } setTimeout(() => { history.scrollRestoration = 'auto'; }, 1500);
}
/* 만든 노래: 만들어 둔 음표 그림과 소리 */
for (const el of $$('[data-song]')) (function load() {
  fetch(`${base}songs/${el.dataset.song}/song.json`).then(r => r.ok ? r.json() : Promise.reject())
    .then(s => { const typed = el.querySelector('#talk')?.value; open1(el.dataset.song, s); player(el, { ...s, src: `${base}songs/${el.dataset.song}/${s.audio}` }); tune(el.dataset.song, s, { talked: { typed } }); toGift(); if (early && typed) el.querySelector('.talk').requestSubmit(); })
    .catch(() => missing(el, load));
})();
