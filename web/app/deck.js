// "수정하기": the record opens into a strip of notes under the needle, and rolls up again when the visitor is done.
// The strip changes the song itself: instruments out, one note up, down or away, tempo and key. Playing it again is tune.js; this file is the controls and the motion.
import { spread, rangeOf, HIT, COLORS } from './disc.js';
import { NAMES, esc, keyKo, tempo } from './view.js';
import { notesOf, setNote, editSong, owners, melodic } from './edit.js';
import { moved } from './tune.js';
const TONES = '도 도♯ 레 레♯ 미 파 파♯ 솔 솔♯ 라 라♯ 시'.split(' ');
export const toneName = k => `${TONES[(k % 12 + 12) % 12]}${Math.floor(k / 12) - 1}`;
export const openButton = '<button type="button" class="open" aria-expanded="false">수정하기</button>';
export const GROOVE = '홈 하나가 음 하나, 한 바퀴가 노래 한 곡입니다. “수정하기”를 누르면 음반이 펼쳐지고, 악기를 빼거나 음을 하나씩 옮겨 다시 연주합니다.';
const FLAT = .6;       // how much wider than tall the open strip is
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** where = the player; at = what player() left on it {audio, disc, now(), go(second)}; w = the workbench of this song (app.js):
 *  { s, lead, change, view, played: {speed, shift}, song(): the notes now, dials, dirty(), go(), back(), hear(from, to), tone(i, key), touch() }. */
export function deck(where, at, w) {
  const { s, change, view } = w, el = where.querySelector('.deck'), told = where.querySelector('.told'), { disc } = at, canvas = Object.assign(document.createElement('canvas'), { className: 'strip', tabIndex: 0 });
  const { speed, shift } = w.played, wide = Math.min(9, Math.max(4, 8 * 60 / tempoOf(s) / speed)), seconds = s.seconds / speed;
  canvas.setAttribute('role', 'img'); canvas.setAttribute('aria-label', '펼친 음반. 음을 누르면 골라지고, 옆으로 끌면 다른 자리로 갑니다. 화살표 키로도 고르고 옮깁니다');
  let u = view.open ? 1 : 0, c = at.now(), seen = null, frame = 0, list = [], scene = null;
  const count = s.tracks.reduce((m, t) => m.set(t.instrument, (m.get(t.instrument) || 0) + 1), new Map()), nth = {};
  const parts = melodic(s).map(i => { const k = s.tracks[i].instrument; nth[k] = (nth[k] || 0) + 1; return [i, (NAMES[k] || k) + (count.get(k) > 1 ? ` ${nth[k]}` : '')]; });
  const pickNear = () => { view.pick = list.reduce((best, n, k) => Math.abs(n.at / speed - c) < Math.abs(list[best].at / speed - c) ? k : best, 0); };

  const seenNow = n => n && Math.abs(n.at / speed - c) < wide / 2;
  /** Opening where the chosen instrument rests: take the one with the most notes under the needle instead. */
  function wake() {
    const now = w.song(), many = i => change.off.has(s.tracks[i].instrument) ? 0 : notesOf(now, s, w.lead, change, i).filter(seenNow).length;
    if (many(view.i)) return; const best = parts.map(([i]) => [many(i), i]).sort((a, b) => b[0] - a[0])[0]; if (best?.[0]) view.i = best[1];
  }
  /** What the strip shows, in the seconds and keys being heard. */
  function build() {
    const now = w.song(), own = owners(now, s, w.lead), off = change.off;
    list = notesOf(now, s, w.lead, change, view.i);
    const keys = list.flatMap(n => [n.key, n.to ?? n.key]), a = Math.min(...keys), b = Math.max(...keys), pad = Math.max(3, (22 - (b - a)) / 2), all = editSong(now, s, w.lead, change);
    const [lo, hi] = rangeOf(all);
    scene = {
      seconds, sections: s.sections.map(x => ({ at: x.at / speed })), range: [lo + shift, hi + shift], near: [a - pad + shift, b + pad + shift],
      bars: (() => { const out = [], bar = (s.meter || 4) * 60 / s.bpm; for (const x of s.sections) for (let t = x.at; t < x.to - .01; t += bar) out.push(t / speed); return out; })(),
      tracks: [{ instrument: s.tracks[view.i].instrument, first: true, notes: off.has(s.tracks[view.i].instrument) ? [] : list.map((n, k) => Object.assign([n.at / speed, n.end / speed, (n.to ?? n.key) + shift, n.to === n.key ? null : COLORS.edit, n.to === null ? 'gone' : ''], { k })) },
        ...all.tracks.filter(t => t.instrument !== 'edit').map(t => ({ t, i: own[now.tracks.findIndex(x => x.name === t.name && x.instrument === t.instrument)] })).filter(({ i }) => i !== view.i).map(({ t, i }) => ({ instrument: t.instrument, notes: [...t.notes, ...change.notes.filter(n => n.i === i && n.to !== null).map(n => { const o = now.tracks.flatMap((x, k) => own[k] === i ? x.notes : []).find(m => m[2] === n.key && Math.abs(m[0] - n.at) < .012); return o && [o[0], o[1], n.to]; }).filter(Boolean)].map(([a, b, k]) => [a / speed, b / speed, HIT.has(t.instrument) ? k : k + shift]) }))],
    };
  }
  const draw = () => { const size = Math.round(canvas.clientWidth * devicePixelRatio); if (size && scene) scene.pick = view.open ? view.pick : null; if (size && scene) seen = spread(canvas, size, scene, u, c, wide); };
  const show = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(draw); };

  /** Opens or rolls up. The strip lies over the round record and starts out looking just like it. */
  function motion(open, atOnce) {
    view.open = open; const from = u, start = performance.now(), long = atOnce || still() ? 0 : 1300;
    disc.classList.add('strip-on'); disc.classList.toggle('flat', open);
    if (!canvas.isConnected) { disc.querySelector('canvas').after(canvas); canvas.style.borderRadius = `${50 * (1 - u)}%`; }
    c = at.now(); if (open && !atOnce) wake(); build(); if (open && !seenNow(list[view.pick])) view.pick = null; panel();
    return new Promise(done => {
      const step = t => {
        if (view.open !== open || !canvas.isConnected) return done();
        const p = long ? Math.min(1, (t - start) / long) : 1; u = open ? from + (1 - from) * p : from * (1 - p); c = at.now();
        const e = u * u * (3 - 2 * u); canvas.style.borderRadius = `${50 * Math.max(0, 1 - e * 1.6)}% / ${50 * Math.max(0, 1 - e * 1.6)}%`; if (e >= .62) canvas.style.borderRadius = '8px'; disc.style.aspectRatio = 1 + FLAT * e; draw();
        if (p < 1) return requestAnimationFrame(step);
        if (!open) { canvas.remove(); disc.classList.remove('strip-on'); disc.style.aspectRatio = ''; }
        done();
      };
      requestAnimationFrame(step);
    });
  }
  /** The controls under the strip. */
  function panel() {
    const open = view.open; told.classList.toggle('editing', open);
    if (!open) { el.innerHTML = openButton + (w.kept() ? '<p class="deck-note">고친 것은 그대로 있습니다. 다시 열면 이어서 고칩니다.</p>' : ''); el.querySelector('.open').onclick = () => { motion(true); canvas.focus({ preventScroll: true }); }; return; }
    if (view.pick === null) pickNear();
    const now = tempo({ ...s, pace: 0 }), used = [...count.keys()], left = used.filter(k => !HIT.has(k) && !change.off.has(k));
    el.innerHTML = `<div class="deck-row note-row"><label class="pick-part">고칠 악기<select>${parts.map(([i, t]) => `<option value="${i}"${i === view.i ? ' selected' : ''}>${t}</option>`).join('')}</select></label><output class="tone" aria-live="polite"></output></div>
<div class="deck-row"><button type="button" data-do="prev" aria-label="앞 음">앞 음</button><button type="button" data-do="next" aria-label="다음 음">다음 음</button><button type="button" data-do="up">올리기</button><button type="button" data-do="down">내리기</button><button type="button" data-do="drop">음 빼기</button><button type="button" data-do="hear">이 대목 듣기</button></div>
<p class="deck-say">악기를 누르면 노래에서 빠집니다.</p><div class="deck-row chips" role="group" aria-label="노래에 넣을 악기">${used.map(k => { const on = !change.off.has(k), last = on && left.length === 1 && left[0] === k, sung = w.hummed() && k === s.tracks[w.lead].instrument; return `<button type="button" data-off="${k}" aria-pressed="${on}"${last || (sung && on) ? ' disabled' : ''}><i style="background:${COLORS[k]}"></i>${NAMES[k] || esc(k)}</button>`; }).join('')}</div>
<div class="deck-row dials"><span class="dial"><button type="button" data-do="slow" aria-label="느리게">−</button><output class="pace" aria-label="빠르기"></output><button type="button" data-do="fast" aria-label="빠르게">+</button></span><span class="dial"><button type="button" data-do="lower" aria-label="낮은 조로">−</button><output class="keyed" aria-label="조"></output><button type="button" data-do="higher" aria-label="높은 조로">+</button></span></div>
<div class="deck-row"><button type="button" class="go" data-do="go">바꾼 대로 다시 연주</button><button type="button" data-do="hum">내 선율 넣기</button><button type="button" data-do="close" aria-expanded="true">음반으로 접기</button></div><div class="deck-note"></div>`;
    el.querySelector('select').onchange = e => { view.i = +e.target.value; build(); pickNear(); fresh(); };
    for (const b of el.querySelectorAll('[data-do]')) b.onclick = () => act[b.dataset.do](b);
    for (const b of el.querySelectorAll('[data-off]')) b.onclick = () => {
      const k = b.dataset.off; change.off.has(k) ? change.off.delete(k) : change.off.add(k);
      if (change.off.has(s.tracks[view.i].instrument)) { view.i = melodic(s).find(i => !change.off.has(s.tracks[i].instrument)); view.pick = null; }
      build(); panel(); fresh(); el.querySelector(`[data-off="${k}"]`)?.focus({ preventScroll: true });
    };
    w.said(el.querySelector('.deck-note')); fresh();
  }
  /** Numbers and words after a change. */
  function fresh() {
    if (!view.open) return;
    const n = list[view.pick], q = x => el.querySelector(x), quiet = change.off.has(s.tracks[view.i].instrument);
    q('.tone').innerHTML = !n || quiet ? '' : n.to === null ? `<s>${toneName(n.key + shift)}</s> 뺌` : n.to === n.key ? toneName(n.key + shift) : `${toneName(n.key + shift)} → <b>${toneName(n.to + shift)}</b>`;
    q('[data-do="drop"]').textContent = n?.to === null ? '음 되살리기' : '음 빼기';
    q('.pace').textContent = `${w.dials.pace()} BPM`; q('.keyed').textContent = keyKo(moved(s.key, w.dials.shift()));
    q('[data-do="go"]').disabled = !w.dirty(); w.touch(); show();
  }
  const bring = n => { at.audio.pause(); c = n.at / speed; at.go(c); };      // the song waits on the note being changed, so it never slips out of sight
  const choose = k => { view.pick = Math.max(0, Math.min(list.length - 1, k)); const n = list[view.pick]; if (!n) return; bring(n); fresh(); if (n.to !== null) w.tone(view.i, n.to + shift); };
  const shiftNote = by => { const n = list[view.pick]; if (!n) return; const to = Math.max(21, Math.min(108, (n.to ?? n.key) + by)); setNote(change, n, to); n.to = to; bring(n); build(); fresh(); w.tone(view.i, to + shift); };
  const act = {
    prev: () => choose(view.pick - 1), next: () => choose(view.pick + 1), up: () => shiftNote(1), down: () => shiftNote(-1),
    drop: () => { const n = list[view.pick]; if (!n) return; setNote(change, n, n.to === null ? n.key : null); bring(n); build(); fresh(); },
    slow: () => { w.dials.pace(-1); fresh(); }, fast: () => { w.dials.pace(1); fresh(); }, lower: () => { w.dials.shift(-1); fresh(); }, higher: () => { w.dials.shift(1); fresh(); },
    go: () => w.go(), hum: () => w.hum(), close: () => motion(false).then(() => el.querySelector('.open')?.focus({ preventScroll: true })),
    hear: b => { const from = Math.max(0, c - wide / 2), to = Math.min(seconds, from + wide), was = c; b.disabled = true; w.hear(from * speed, to * speed, p => { if (!canvas.isConnected) return; c = p === null ? was : from + p * (to - from); if (p === null) b.disabled = false; draw(); }); },
  };
  let hold = null;
  canvas.onpointerdown = e => {
    if (u < 1) return; const box = canvas.getBoundingClientRect(), k = devicePixelRatio, x = (e.clientX - box.left) * k, y = (e.clientY - box.top) * k, far = b => Math.hypot(Math.max(b.x - x, 0, x - b.x - b.w), Math.max(b.y - y, 0, y - b.y - b.h));
    const hit = seen?.boxes.map(b => [far(b), b]).filter(([d]) => d < 22 * k).sort((a, b) => a[0] - b[0])[0]?.[1];
    hold = { x: e.clientX, y: e.clientY, c, step: seen?.step, n: hit?.n.k, to: hit ? list[hit.n.k].to ?? list[hit.n.k].key : 0, moved: '' }; try { canvas.setPointerCapture(e.pointerId); } catch { /* a synthetic pointer */ }
  };
  canvas.onpointermove = e => {
    if (!hold) return; const dx = e.clientX - hold.x, dy = e.clientY - hold.y, k = devicePixelRatio;
    if (!hold.moved && Math.hypot(dx, dy) > 6) hold.moved = hold.n !== undefined && e.pointerType === 'mouse' && Math.abs(dy) > Math.abs(dx) ? 'note' : 'time';
    if (hold.moved === 'time') { at.audio.pause(); c = Math.max(0, Math.min(seconds, hold.c - dx * k / seen.second)); show(); }
    if (hold.moved === 'note') { const n = list[hold.n], to = Math.max(21, Math.min(108, hold.to - Math.round(dy * k / hold.step))); view.pick = hold.n; if (to !== n.to) { setNote(change, n, to); build(); fresh(); w.tone(view.i, to + shift); } }
  };
  canvas.onpointerup = () => { const h = hold; hold = null; if (!h) return; if (h.moved === 'time') { at.go(c); pickNear(); fresh(); } else if (!h.moved && h.n !== undefined) choose(h.n); };
  canvas.onpointercancel = () => { hold = null; };
  canvas.onclick = e => e.stopPropagation();
  canvas.onkeydown = e => { const f = { ArrowLeft: act.prev, ArrowRight: act.next, ArrowUp: act.up, ArrowDown: act.down, Delete: act.drop }[e.key]; if (f) { e.preventDefault(); f(); } };
  at.moving = () => { if (!view.open || u < 1 || hold) return; c = at.now(); const was = view.pick; if (!seenNow(list[was])) pickNear(); view.pick === was ? show() : fresh(); };
  new ResizeObserver(() => u === 1 && show()).observe(disc);
  if (view.open) motion(true, true); else panel();
  return { fresh, redraw: () => { if (view.open) { build(); panel(); } }, close: () => motion(false) };
}
const tempoOf = s => s.bpm >= 200 ? s.bpm / (s.meter % 3 ? 2 : 3) : s.bpm;
