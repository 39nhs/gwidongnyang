// One text box, one reference, one song. The ear runs on this device. With a studio open (runner/app.py) the song is written now;
// without one, the closest of the songs finished beforehand answers, and the page says so.
import { choose, named, madeFor, songFor, MOODS, STARS } from './match.js';
import { deck } from './deck.js';
import { tempo, beats, saidHtml, madeHtml, pickedHtml, orderText, said, esc, josa, entity, day, clock, keyKo, shape } from './view.js';
import { place } from './places.js';

const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const app = new URL('./', import.meta.url).href, base = new URL('../', app).href;
const form = $('#ask'), state = new URL(location.href).searchParams.get('state');
const store = {
  get: k => { try { return JSON.parse(localStorage.getItem('gwidongnyang.' + k)); } catch { return null; } },
  set: (k, v) => { try { localStorage.setItem('gwidongnyang.' + k, JSON.stringify(v)); } catch { /* full or blocked: the song still plays */ } },
};
const RATE = 44100, NAMES = { piano: '피아노', 'guitar-clean': '기타', 'bass-finger': '베이스', violin: '바이올린', violins: '바이올린 합주', cellos: '첼로 합주', flute: '플루트', harp: '하프', drums: '드럼' };
let data, artist = null, heard = null, ready = [], live = false;

/* ---------- 알림 ---------- */
function note(el, html, kind = '') { el.className = 'note ' + kind; el.innerHTML = html; el.hidden = false; }
const hide = el => { el.hidden = true; el.innerHTML = ''; };
const sorry = (el, title, text, retry) => { note(el, `<p><b>${title}</b></p><p>${text}</p>${retry ? '<button type="button">다시 하기</button>' : ''}`); if (retry) el.querySelector('button').onclick = retry; };

/* ---------- 연주 화면 ---------- */
const COLORS = { violin: '#f2c46d', flute: '#f6dba6', violins: '#d9a95b', piano: '#eef3ef', 'guitar-clean': '#8fc7b5', harp: '#bcdcb6', cellos: '#b98f5a', 'bass-finger': '#5f9c8c', drums: '#7d8b86' };
export function player(where, s) {
  const audio = Object.assign(document.createElement('audio'), { controls: true, src: s.src, preload: 'metadata' });
  const used = [...new Set(s.tracks.map(t => t.instrument))], lead = s.lead || 0;       // the spoken credit and the pause in front of the song
  where.innerHTML = `<h3>${esc(s.title)}</h3><p class="facts"><span>${tempo(s)} BPM</span><span>${esc(keyKo(s.key))}</span><span>${beats(s)}</span><span>${clock(s.seconds)}</span></p>
<canvas role="img" aria-label="음표 그림. 누르면 그 자리부터 들립니다"></canvas>${s.greeting ? `<p class="greeting"><b>노래 앞에서 합성 목소리(VOICEVOX)가 하는 말</b> ${esc(s.greeting)}</p>` : ''}<ul class="keys">${used.map(i => `<li><i style="background:${COLORS[i]}"></i>${NAMES[i] || esc(i)}</li>`).join('')}</ul>`;
  where.append(audio);
  const canvas = where.querySelector('canvas'), g = canvas.getContext('2d');
  let still;
  const paint = () => {
    const px = devicePixelRatio, w = canvas.width = canvas.clientWidth * px, h = canvas.height = canvas.clientHeight * px;
    if (!w) return;
    const tuned = s.tracks.filter(t => t.instrument !== 'drums').flatMap(t => t.notes.map(n => n[2])), lo = Math.min(...tuned) - 2, hi = Math.max(...tuned) + 2, top = 24 * px, floor = h - 28 * px, x = t => t / s.seconds * w;
    g.font = `600 ${12 * px}px "IBM Plex Sans KR", sans-serif`;
    let clear = -1;
    for (const sec of s.sections) {
      g.fillStyle = '#34504a'; g.fillRect(x(sec.at), 0, px, h);
      if (x(sec.at) > clear) { g.fillStyle = '#b4c6bf'; g.fillText(place(sec.name), x(sec.at) + 5 * px, 14 * px); clear = x(sec.at) + g.measureText(place(sec.name)).width + 12 * px; }
    }
    for (const t of [...s.tracks].reverse()) {
      g.fillStyle = COLORS[t.instrument] || '#fff';
      for (const [a, b, k] of t.notes) t.instrument === 'drums' ? g.fillRect(x(a), floor + (k * 7 % 5) * 4 * px + 4 * px, 1.5 * px, 3 * px)
        : g.fillRect(x(a), floor - (k - lo) / (hi - lo) * (floor - top), Math.max(1.5 * px, x(b - a) - px * .5), 3 * px);
    }
    still = g.getImageData(0, 0, w, h);
  };
  const words = where.querySelector('.greeting');
  const move = () => { words?.classList.toggle('now', !audio.paused && audio.currentTime < lead - 1.2); if (still) { g.putImageData(still, 0, 0); g.fillStyle = '#fff'; g.fillRect(Math.max(0, audio.currentTime - lead) / s.seconds * canvas.width, 0, 2 * devicePixelRatio, canvas.height); } if (!audio.paused) requestAnimationFrame(move); };
  canvas.onclick = e => { audio.currentTime = lead + e.offsetX / canvas.clientWidth * s.seconds; audio.play(); };
  audio.onplay = () => { $$('audio').forEach(a => a !== audio && a.pause()); move(); };
  audio.onseeked = audio.onpause = move;
  audio.onerror = () => { const p = document.createElement('p'); p.textContent = '노래 파일을 받지 못했습니다. 인터넷을 확인하고 쪽을 새로 고쳐 주세요.'; audio.replaceWith(p); };
  new ResizeObserver(() => { paint(); move(); }).observe(canvas);
  return audio;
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
    heard = r; hide(earNote); showHeard(what); draft();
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
  el.querySelector('button').onclick = () => { heard = null; showHeard(); draft(); };
}
let recorder;
async function listen() {
  if (recorder?.state === 'recording') return recorder.stop();
  let stream;
  try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } }); } catch (e) {
    return sorry(earNote, e.name === 'NotAllowedError' ? '마이크가 꺼져 있습니다.' : '쓸 수 있는 마이크가 없습니다.', '브라우저 설정에서 마이크를 켜거나, 노래 파일이나 곡 이름을 넣어 주세요.');
  }
  ear().catch(() => {});                                            // opens while the phone is listening
  const parts = [], button = $('#listen');
  recorder = new MediaRecorder(stream);
  recorder.ondataavailable = e => parts.push(e.data);
  let left = 20;
  const tick = () => { meter(`듣는 중, ${left}초 남음. 폰을 스피커 가까이 두세요`, (20 - left) * 5); if (left-- <= 0) recorder.stop(); };
  const timer = setInterval(tick, 1000);
  recorder.onstop = () => { clearInterval(timer); stream.getTracks().forEach(t => t.stop()); button.textContent = '마이크로 들려주기'; measure(new Blob(parts, { type: recorder.mimeType }), '들려준 노래'); };
  recorder.start(); button.textContent = '그만 듣기'; tick();
}

/* ---------- 주문 ---------- */
/** The order sheet on the last slide follows whatever is in the boxes. */
function writeOrder() {
  const el = $('#order'), wish = $('#wish').value.trim(), reference = $('#reference').value.trim();
  if (el && (wish || reference || heard)) el.textContent = orderText({ wish, reference, heard, artist, week: data?.week });
}
async function copy(button, text) {
  const was = button.textContent;
  try { await navigator.clipboard.writeText(text); button.textContent = '복사했습니다'; } catch { button.textContent = '복사하지 못했습니다'; }
  setTimeout(() => { button.textContent = was; }, 2000);
}
const draft = () => { writeOrder(); if (!form.dataset.artist) store.set('draft', { wish: $('#wish').value, reference: $('#reference').value, heard }); };
function setReference(name) {
  const plain = s => s.toLowerCase().replace(/\s*\([^)]*\)/g, '').trim(), want = plain(name);
  const parts = [want, ...name.split(/\s[-–—:/]\s|의 |,/).map(plain)];
  const hit = want && data?.artists.find(a => parts.includes(plain(a.name)) || a.name.toLowerCase() === want);
  artist = hit || (want && !/\s[-–—:/]\s|의 /.test(name) ? { name: name.trim() } : null);
  if (data) $('#said').innerHTML = saidHtml(artist, data, !!form.dataset.artist);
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
const work = $('#work'), home = !!$('#s6');
/** The place where the song appears: its own slide on the first page, further down on the others. */
const toSong = () => { if (home) { $('#s6').classList.add('got'); deck.go(6); } else work.scrollIntoView({ block: 'start' }); };
async function send(body) {
  if (!live && ready.length) return answer(body);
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
/* ---------- 미리 만들어 둔 노래 ---------- */
function answer(body) {
  const choice = choose({ wish: body.wish, words: (artist?.words || []).map(w => w[0]), heard, made: madeFor(artist, ready) });
  offer(choice.mood.key, choice.star.key, { choice }, body);
}
/** One of the finished songs, why it was picked, and the other cases one press away. */
async function offer(mood, star, told, body) {
  const s = songFor(mood, star, ready);
  note(work, pickedHtml({ ...told, song: s, count: ready.length, artist, week: data?.week, at: `${base}songs/${s.id}/` }), 'busy');
  swaps(s);
  if (body) { store.set('songs', [{ id: s.id, title: s.title, at: Date.now(), week: data?.week, reference: body.reference, words: (artist?.words || []).map(w => w[0]) }, ...(store.get('songs') || []).filter(x => x.id !== s.id)].slice(0, 20)); mineList(); }
  toSong();
  history.replaceState(null, '', '#' + s.id);
  try {
    const res = await fetch(`${base}songs/${s.id}/song.json`);
    if (!res.ok) throw new Error(res.status);
    const song = await res.json();
    if (location.hash === '#' + s.id) show(s.id, song, f => `${base}songs/${s.id}/${f}`);
  } catch { sorry(work, '노래를 받지 못했습니다.', '인터넷을 확인하고 다시 눌러 주세요. 적은 내용은 그대로 있습니다.', () => offer(mood, star, told, body)); }
}
/** The buttons under a picked song: another mood, another instrument, the order sheet. */
function swaps(s) {
  const other = (m, t) => offer(m, t, { why: `<p>직접 고른 경우: <b>${MOODS[m]}</b>, <b>${STARS[t]}</b></p>` });
  const mood = work.querySelector('[data-mood]'), star = work.querySelector('[data-star]');
  mood.onchange = star.onchange = () => other(mood.value, star.value);
  work.querySelector('[data-order]').onclick = e => copy(e.target, orderText({ wish: $('#wish').value.trim() || $('#line')?.dataset.example || '', reference: $('#reference').value.trim(), heard, artist, week: data?.week }));
}
/** The example in the first HTML becomes a real player before anyone orders. It does not start by itself. */
async function example() {
  const s = home && ready.find(x => x.id === work.dataset.example), idle = () => !live && !playing && !$('#s6').classList.contains('got');
  if (!s || !idle()) return;
  swaps(s);
  try {
    const song = await (await fetch(`${base}songs/${s.id}/song.json`)).json();
    if (idle()) player($('#player'), { ...song, src: `${base}songs/${s.id}/${song.audio}` });
  } catch { /* the plain player from the first HTML stays */ }
}
let playing, loaded;
const arrived = new Promise(done => { loaded = done; });      // the artists' words are here, or are not coming
function show(id, s, src = f => `${API}api/songs/${id}/${f}`) {
  playing = id;
  if ($('#fix')) $('#fix').hidden = !live;
  $('#stage').hidden = false;
  const audio = player($('#player'), { ...s, src: src('song.mp3') });
  $('#files').innerHTML = [['song.mp3', 'MP3'], ['song.mid', 'MIDI'], ['song.musicxml', '악보']].map(([f, t]) => `<a class="button" href="${src(f)}" download="${esc(s.title)}.${f.split('.')[1]}">${t} 받기</a>`).join('') + (home && !live ? `<a class="button" href="${base}songs/${id}/">기록 모두 보기</a><button type="button" id="share">노래 주소 복사</button>` : '');
  if ($('#share')) $('#share').onclick = e => copy(e.target, `${base}songs/${id}/`);
  if ($('#how-title')) $('#how-title').textContent = `“${s.title}”을 이렇게 만들었습니다`.replace('”을', '”' + josa(s.title, '을/를'));
  $('#made').innerHTML = `${madeHtml(s)}<details class="slip"><summary>작곡가에게 준 주문서 전문</summary><pre>${esc(s.order)}</pre></details>`;
  const all = store.get('songs') || [], mine = all.find(x => x.id === id);
  if (mine) { mine.title = s.title; store.set('songs', all); mineList(); }
  if (home) { if (live) toSong(); } else (live ? $('#stage') : work).scrollIntoView({ block: 'start' });
  audio.play().catch(() => {});
}
/** What the first screen says to someone who has been here: the last song, and what the AIs have newly said about its reference. */
function again(s) {
  const a = data?.artists.find(x => x.name === s.reference), later = a?.slug && s.week && data.week > s.week;
  const fresh = !a?.slug ? [] : later ? a.words.map(w => w[0]).filter(w => !s.words?.includes(w)) : a.newWords || [];
  return `<b>지난번에 받은 노래</b> <a href="#${esc(s.id)}">${esc(s.title)}</a>${a?.slug ? `. ${esc(a.name)}에게 이번 주 새로 붙은 말: ${fresh.length ? fresh.map(said).join(' ') : '없음'} ${entity(a.slug, 'GenRank에서 보기')}` : ''}`;
}
function mineList() {
  const all = (store.get('songs') || []).filter(s => s.title), el = $('#mine');
  el.hidden = !all.length;
  if ($('#again') && all[0]) { $('#again').hidden = false; $('#again').innerHTML = again(all[0]); }
  el.innerHTML = `<h2>내가 받은 노래</h2><ul class="lines" id="mine-list"></ul>`;
  $('#mine-list').innerHTML = all.map(s => {
    const a = data?.artists.find(x => x.name === s.reference), later = a?.slug && s.week && data.week > s.week, fresh = later ? a.words.map(w => w[0]).filter(w => !s.words?.includes(w)) : [];
    return `<li><a href="#${esc(s.id)}"><b>${esc(s.title)}</b></a> <span class="src">${new Date(s.at).toLocaleDateString('ko-KR')}${s.reference ? `, 레퍼런스 ${esc(s.reference)}` : ''}</span>${later ? `<p>${fresh.length ? `그 뒤 AI들이 새로 쓴 말 ${fresh.map(said).join(' ')}` : `${day(data.week)}에도 새로 쓴 소리말은 없습니다.`} ${entity(a.slug, 'GenRank에서 보기')}</p>` : ''}</li>`;
  }).join('');
}

/* ---------- 시작 ---------- */
async function start() {
  form.onsubmit = e => {
    e.preventDefault();
    if (document.activeElement === $('#reference')) $('#reference').blur();
    const body = { wish: $('#wish').value.trim(), reference: $('#reference').value.trim(), heard };
    const tell = $('#tell') || work;
    hide(tell);
    const hint = !body.reference && !heard && data && named(body.wish, data.artists);
    if (hint) { $('#reference').value = body.reference = hint.name; setReference(hint.name); }
    if (!body.wish && !body.reference && !heard) { sorry(tell, '아직 비어 있습니다.', '어떤 노래를 원하는지 적거나 레퍼런스를 하나 넣어 주세요.'); return deck.on() ? $('#reference').focus() : $('#wish').focus(); }
    send(body);
  };
  if ($('#fix')) $('#fix').onsubmit = e => { e.preventDefault(); const wish = $('#fix-wish').value.trim(); if (!wish) return $('#fix-wish').focus(); send({ wish, reference: $('#reference').value.trim(), heard, parent: playing }); };
  // Leaving the reference box adds lines above the button, so the press would miss it: hold the box until the order is in.
  form.querySelector('.order')?.addEventListener('mousedown', e => e.preventDefault());
  $('#wish').oninput = draft; $('#reference').onchange = e => setReference(e.target.value);
  $('#listen').onclick = listen; $('#file').onclick = () => $('#file-in').click();
  $('#file-in').onchange = e => { const f = e.target.files[0]; if (f) measure(f, f.name.replace(/\.\w+$/, '')); e.target.value = ''; };
  const open = () => { const id = location.hash.slice(1); const s = ready.find(x => x.id === id); if (s) playing === id ? toSong() : offer(s.mood, s.star, {}); else if (home && (!id || /^s\d$/.test(id))) { if (deck.on()) deck.go(+id.slice(1) || 1, { push: false }); } else if (live && /^[\w-]{8,20}$/.test(id)) follow(id); };
  addEventListener('hashchange', open);
  const studio = document.body.dataset.api || !location.hostname.endsWith('.github.io');      // the public pages have no studio to ask
  [live, ready] = await Promise.all([state === 'closed' || !studio ? false : call('hello').then(() => true, () => false), fetch(base + 'data/songs.json').then(r => r.ok ? r.json() : []).catch(() => [])]);
  $('#ready').hidden = live || !ready.length;
  const saved = form.dataset.artist ? null : store.get('draft');
  if (saved) { $('#wish').value = saved.wish || ''; $('#reference').value = saved.reference || ''; heard = saved.heard; showHeard(); }
  open();
  if (home) tutorial();
  const load = async () => {
    hide($('#data-note'));
    const slow = setTimeout(() => note($('#data-note'), '<p role="status">가수 자료를 받는 데 시간이 걸리고 있습니다. 노래는 지금도 만들 수 있습니다.</p>', 'busy'), 4000);
    try {
      if (state === 'slow') await new Promise(r => setTimeout(r, 9000));
      const res = await fetch(base + (state === 'error' ? 'data/none.json' : 'data/artists.json'));
      if (!res.ok) throw new Error(res.status);
      data = await res.json();
      if (state === 'empty') data.artists = [];
      if (state === 'old') data.week = '2026-11-01';
      clearTimeout(slow); hide($('#data-note'));
      const days = Math.floor((Date.now() - Date.parse(data.week)) / 864e5);
      if (days > 14) note($('#data-note'), `<p><b>AI 답 자료가 ${days}일 전 것입니다.</b> 새 주 자료를 아직 받지 못해 ${day(data.week)}에 잰 값으로 보여 드립니다.</p>`);
    } catch { clearTimeout(slow); return sorry($('#data-note'), '가수 자료를 받지 못했습니다.', '노래는 그대로 만들 수 있습니다. AI들이 쓴 말만 빠집니다.', load); }
    $('#names').innerHTML = data.artists.map(a => `<option value="${esc(a.name)}">`).join('');
    setReference($('#reference').value); mineList();
  };
  await load(); loaded(); example();
}
/* ---------- 첫 화면의 장마다 하는 일 ---------- */
const EXAMPLE = '비 그친 뒤 자전거 타고 나가는 느낌. 신스 말고 바이올린이 노래하고, 후렴에서 확 올라가게.';
let picked = '루시', stop = () => {};
/** Someone who only presses 다음 still gets an order: an example writes itself into an empty box, once. */
function write(el, text, done) {
  el.dataset.seeded = 1;
  let i = 0, timer;
  const end = () => { clearInterval(timer); stop = () => {}; el.value = text; done?.(); };
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return end();
  timer = setInterval(() => { i += 2; if (i >= text.length) return end(); el.value = text.slice(0, i); }, 40);
  el.addEventListener('pointerdown', () => stop(), { once: true });
  stop = end;
}
function tutorial() {
  const wish = $('#wish'), ref = $('#reference');
  const enter = n => {
    stop(); if (n > 5) writeOrder();
    if (n === 4 && !wish.value && !wish.dataset.seeded) write(wish, EXAMPLE, () => { $('#seed').hidden = false; $('#seed').textContent = '예시로 적은 글입니다. 지우고 마음대로 바꿔도 됩니다.'; });
    if (n === 5 && !ref.value && !ref.dataset.seeded && !heard) write(ref, picked, () => setReference(picked));
  };
  deck.onEnter(enter);
  // The first screen takes one line and answers it. An empty box answers with the example it shows.
  $('#quick').onsubmit = async e => {
    e.preventDefault();
    const box = $('#line'), button = e.target.querySelector('button');
    if (!box.value.trim()) box.value = box.dataset.example;
    button.disabled = true;
    await Promise.race([arrived, new Promise(r => setTimeout(r, 4000))]);
    button.disabled = false;
    stop(); heard = null; showHeard(); ref.value = ''; setReference('');
    wish.value = box.value.trim(); wish.dataset.seeded = ref.dataset.seeded = 1; $('#seed').hidden = true;
    form.requestSubmit();
  };
  $('#copy').onclick = e => { writeOrder(); copy(e.target, $('#order').textContent); };
  if (deck.on() && deck.now > 3) enter(deck.now);
  for (const b of $$('[data-wish]')) b.onclick = () => { stop(); wish.value = b.dataset.wish; wish.dataset.seeded = 1; $('#seed').hidden = true; draft(); };
  for (const b of $$('[data-genre]')) b.onclick = () => {
    for (const o of $$('[data-genre]')) o.setAttribute('aria-pressed', o === b);
    for (const g of $$('[data-names]')) g.hidden = g.dataset.names !== b.dataset.genre;
    $(`[data-names="${b.dataset.genre}"] [data-who]`).click();
  };
  for (const b of $$('[data-who]')) b.onclick = () => {
    if (!data) return;
    for (const o of $$('[data-who]')) o.setAttribute('aria-pressed', o === b);
    picked = b.dataset.who; $('#who').innerHTML = saidHtml(data.artists.find(a => a.name === picked), data, true);
    ref.value = picked; ref.dataset.seeded = 1; setReference(picked);
  };
}
if (form) start();
/* 만든 노래: 미리 만들어 둔 음표 그림과 소리 */
for (const el of $$('[data-song]')) fetch(`${base}songs/${el.dataset.song}/song.json`).then(r => r.ok ? r.json() : Promise.reject()).then(s => player(el, { ...s, src: `${base}songs/${el.dataset.song}/${s.audio}` })).catch(() => {});
