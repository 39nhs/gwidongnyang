// The visitor's recording cut into pieces: "아, 오, 쿵, 치" becomes four sounds, and each one plays the lead's notes or takes over one drum.
// cuts() finds where the voice stops or dips, chopped() decides who plays what, bench() draws the pieces so they can be heard, trimmed, split and moved. Nothing here is kept or sent.
import { sample, ROLES } from './sound.js';
const { max, min, abs, sqrt, floor, ceil, round } = Math, RATE = 44100, HOP = 441, MOST = 8, LEAST = .05;
/** The places this song has: the lead always, a drum only when the song strikes it. */
export const rolesIn = s => { const struck = new Set(s.tracks.filter(t => t.instrument === 'drums').flatMap(t => t.notes.map(n => n[2]))); return Object.keys(ROLES).filter(k => !ROLES[k][2] || ROLES[k][2].some(key => struck.has(key))); };

/** x = mono at 44.1 kHz. Gives [{from, to}] in samples: a new piece starts after a silence, or where the sound dips to a third and comes back ("다다다"). */
export function cuts(x) {
  const n = floor(x.length / HOP), loud = new Float32Array(n), ms = a => round(a / 10);
  for (let i = 0; i < n; i++) { let s = 0; for (let k = i * HOP; k < (i + 1) * HOP; k++) s += x[k] * x[k]; loud[i] = sqrt(s / HOP); }
  const order = [...loud].sort((a, b) => a - b), top = order[n - 1] || 0, quiet = order[floor(n * .1)] || 0;
  if (top < .004) return [];
  const gate = max(top * .05, min(quiet * 3, top * .25)), runs = [];
  for (let i = 0; i < n; i++) { if (loud[i] < gate) continue; const last = runs.at(-1); if (last && i - last[1] <= ms(60)) last[1] = i + 1; else runs.push([i, i + 1]); }
  const parts = runs.flatMap(([a, b]) => {
    const at = [a];
    for (let i = a + ms(60); i < b - ms(60); i++) {
      if (i - at.at(-1) < ms(80)) continue;
      let low = Infinity, l = 0, r = 0;
      for (let k = max(a, i - 6); k <= min(b - 1, i + 6); k++) low = min(low, loud[k]);
      if (loud[i] > low) continue;
      for (let k = max(at.at(-1), i - ms(200)); k < i; k++) l = max(l, loud[k]);
      for (let k = i; k < min(b, i + ms(200)); k++) r = max(r, loud[k]);
      if (loud[i] < .35 * min(l, r)) at.push(i);
    }
    return at.map((v, k) => [v, at[k + 1] ?? b]);
  }).map(([a, b]) => ({ a, b, top: loud.subarray(a, b).reduce((p, v) => max(p, v), 0) })).filter(p => p.b - p.a >= ms(40) && p.top > top * .09);       // a click of the mouse or a breath is not a piece
  return parts.sort((p, q) => q.top * sqrt(q.b - q.a) - p.top * sqrt(p.b - p.a)).slice(0, MOST).sort((p, q) => p.a - q.a).map(p => ({ from: max(0, p.a - 1) * HOP, to: min(x.length, (p.b + 3) * HOP) }))
    .map((p, i, all) => ({ from: p.from, to: min(p.to, all[i + 1]?.from ?? p.to) }));
}
/** How bright a piece is, 0 to 1: the share of its strength above about 3 kHz. A mouthed kick is near 0, a "치" near 1. */
function bright(x) { let y = 0, all = 0, high = 0; const a = 1 - Math.exp(-2 * Math.PI * 3000 / RATE); for (const v of x) { y += a * (v - y); all += v * v; high += (v - y) ** 2; } return high / (all || 1); }

let recorded = 0;       // every recording, and every change to one, has a number of its own
/** A recording ready for the bench, or null when there is nothing to hear. One sound plays the lead; several are shared out by how they sound. */
export function chopped(x, low, roles) {
  const own = { x, low, v: ++recorded, sel: 0, parts: cuts(x) };
  if (!own.parts.length) own.parts = [{ from: 0, to: x.length }];       // one very short tap: the whole recording is the sound
  own.parts = own.parts.map(p => ({ ...p, role: 'lead' })).filter(p => made(own, p));
  if (!own.parts.length) return null;
  const heard = own.parts.map(p => ({ p, s: made(own, p), b: bright(x.subarray(p.from, p.to)) })), drums = roles.some(k => ROLES[k][2]);
  if (drums && heard.length > 1) {
    const beat = heard.filter(h => !h.s.pitched).length >= heard.length / 2;        // somebody beating with the mouth: a short low "쿵" is a drum too
    const struck = ({ p, s }) => { if (p.to - p.from > .35 * RATE || s.root > (beat ? 58 : 46)) return false; const m = (p.from + p.to) >> 1, part = (a, b) => { let e = 0; for (let k = a; k < b; k++) e += x[k] * x[k]; return e; }; return part(m, p.to) < .2 * part(p.from, m); };       // low, short and dying away
    for (const h of heard) if (!h.s.pitched || struck(h)) { const want = h.b > .45 ? 'hat' : h.b > .06 ? 'snare' : 'kick'; h.p.role = roles.includes(want) ? want : roles.find(k => ROLES[k][2]); }
  }
  return own;
}
/** One piece as an instrument. For the lead a sung piece is held as long as the note; a drum plays as it was recorded. */
export function made(own, p) {
  const sign = `${p.from} ${p.to} ${p.role !== 'lead' && p.role !== 'none'}`;
  if (p.sign !== sign) { p.sign = sign; p.made = sample(own.x.slice(p.from, p.to), own.low.slice(floor(p.from / 4), floor(p.to / 4)), p.role !== 'lead' && p.role !== 'none'); }
  return p.made;
}
/** What withSound() needs: the pieces that play in this song. null when none does. */
export const inPlay = (own, roles) => { const all = own ? own.parts.filter(p => p.role !== 'none' && roles.includes(p.role) && made(own, p)).map(p => ({ ...made(own, p), role: p.role })) : []; return all.length ? all : null; };
/** "주인공 악기는 내 소리 2조각, 드럼의 쿵·치도 내 소리" */
export const whoPlays = (list, star) => { const lead = list.filter(p => p.role === 'lead').length, drums = Object.keys(ROLES).filter(k => ROLES[k][2] && list.some(p => p.role === k)).map(k => ROLES[k][1]); return [lead && `${star}: 내가 녹음한 소리${lead > 1 ? ` ${lead}조각` : ''}`, drums.length && `드럼의 ${drums.join('·')}: 내가 녹음한 소리`].filter(Boolean); };

/** The quietest place in the middle of a piece, for cutting it in two. */
function middle(x, { from, to }) {
  let best = Infinity, at = (from + to) >> 1; const size = 512;
  for (let i = floor(from + (to - from) * .25); i < from + (to - from) * .75; i += 128) { let e = 0; for (let k = max(0, i - size); k < i + size; k++) e += x[k] * x[k]; if (e < best) { best = e; at = i; } }
  return at;
}
const sec = n => `${(n / RATE).toFixed(2)}초`;
/** Draws the pieces into el. star = the lead's name, roles = rolesIn(song), name(root) = the note in words, hear(piece as sound) plays it,
 *  changed() = something is different from what was played last, back() = the song's own instruments again. */
export function bench(el, own, { star, roles, name, hear, changed, back }) {
  const word = p => made(own, p) ? p.role === 'lead' ? star : ROLES[p.role][1] : '너무 짧음';
  el.className = 'note busy chop'; el.hidden = false;
  // form="": the sliders stay out of the form's own checks, where a rounding error in min or max would silently stop "이 소리로 다시 연주"
  const draw = focus => {
    const all = own.parts, p = all[own.sel = min(own.sel, all.length - 1)], s = made(own, p), used = all.filter((q, i) => i < own.sel && q.role !== 'none').at(-1), next = all.find((q, i) => i > own.sel && q.role !== 'none'), lo = used?.to ?? 0, hi = next?.from ?? own.x.length;
    el.innerHTML = `<p role="status">${all.length > 1 ? `<b>내 소리를 ${all.length}조각으로 잘랐습니다.</b> 조각을 눌러 들어 보고 쓸 곳을 고르세요.` : `<b>내 소리 악기를 만들었습니다.</b> ${s?.pitched ? `녹음한 음은 ${name(s.root)}입니다.` : '음높이가 없는 소리라 한 번씩 울립니다.'}`}</p>
<canvas aria-hidden="true"></canvas><div class="row cuts" role="group" aria-label="자른 조각">${all.map((q, i) => `<button type="button" data-k="${i}" aria-pressed="${i === own.sel}">${i + 1} <small>${word(q)}</small></button>`).join('')}</div>
<label>${own.sel + 1}번 조각을 쓸 곳<select>${Object.keys(ROLES).map(k => `<option value="${k}"${k === p.role ? ' selected' : ''}${roles.includes(k) ? '' : ' disabled'}>${k === 'lead' ? `${star}의 선율` : ROLES[k][0]}${roles.includes(k) ? '' : ', 이 노래에 없음'}</option>`).join('')}</select></label>
<label>시작 <output>${sec(p.from)}</output><input type="range" form="" data-edge="from" min="${lo / RATE}" max="${hi / RATE}" step="any" value="${p.from / RATE}"></label>
<label>끝 <output>${sec(p.to)}</output><input type="range" form="" data-edge="to" min="${lo / RATE}" max="${hi / RATE}" step="any" value="${p.to / RATE}"></label>
<div class="row"><button type="button" data-split${all.length >= MOST || p.to - p.from < RATE * LEAST * 3 ? ' disabled' : ''}>둘로 자르기</button><button type="button" data-back>원래 악기로</button><button type="submit" class="go">이 소리로 다시 연주</button></div>`;
    const wave = el.querySelector('canvas'), touch = to => { Object.assign(p, to); own.v = ++recorded; changed(); }, play = () => { const q = own.parts[own.sel], m = made(own, q); if (m) hear(own.x.subarray(q.from, q.to)); };
    paint(wave, own);
    wave.onclick = e => { const at = (e.offsetX / wave.clientWidth) * own.x.length, k = all.findIndex(q => at >= q.from && at < q.to); if (k >= 0) { own.sel = k; draw(); play(); } };
    for (const b of el.querySelectorAll('[data-k]')) b.onclick = () => { own.sel = +b.dataset.k; draw(`[data-k="${own.sel}"]`); play(); };
    el.querySelector('select').onchange = e => { touch({ role: e.target.value }); draw('select'); };
    for (const r of el.querySelectorAll('[data-edge]')) {
      r.oninput = () => { const least = ceil(LEAST * RATE), at = round(r.value * RATE); p[r.dataset.edge] = r.dataset.edge === 'from' ? max(0, min(p.to - least, at)) : min(own.x.length, max(p.from + least, at)); r.value = p[r.dataset.edge] / RATE;       // both sliders run over the same stretch, and one stops before the other
        r.parentNode.querySelector('output').textContent = sec(p[r.dataset.edge]); r.setAttribute('aria-valuetext', sec(p[r.dataset.edge])); paint(wave, own); };
      r.onchange = () => { r.oninput(); touch({}); draw(`[data-edge="${r.dataset.edge}"]`); play(); };
      r.setAttribute('aria-valuetext', sec(p[r.dataset.edge]));
    }
    el.querySelector('[data-split]').onclick = () => { const at = middle(own.x, p); all.splice(own.sel, 1, { from: p.from, to: at, role: p.role }, { from: at, to: p.to, role: p.role }); own.v = ++recorded; changed(); draw(`[data-k="${own.sel}"]`); play(); };
    el.querySelector('[data-back]').onclick = back;
    if (focus) el.querySelector(focus)?.focus({ preventScroll: true });
  };
  draw();
}
/** The waveform with every piece on its own ground; the chosen one is lit and an unused one is faint. */
function paint(c, own) {
  const w = c.clientWidth, h = c.clientHeight, dots = min(3, devicePixelRatio || 1); if (!w) return;
  c.width = w * dots; c.height = h * dots; const g = c.getContext('2d'), n = own.x.length, look = getComputedStyle(c), pine = look.getPropertyValue('--pine'), lit = look.getPropertyValue('--barley'); g.scale(dots, dots);
  let top = .01; for (let i = 0; i < n; i += 7) top = max(top, abs(own.x[i]));
  own.parts.forEach((p, i) => { g.globalAlpha = i === own.sel ? 1 : p.role === 'none' ? .12 : .4; g.fillStyle = lit; g.fillRect(p.from / n * w + .5, 0, max(2, (p.to - p.from) / n * w - 1), h); });
  g.fillStyle = pine;
  for (let i = 0; i < w; i += 3) {
    const a = floor(i / w * n), b = floor((i + 3) / w * n), used = own.parts.some(p => p.role !== 'none' && a < p.to && b > p.from); let t = 0;
    for (let k = a; k < b; k += 3) t = max(t, abs(own.x[k])); const tall = max(1, t / top * (h - 8)); g.globalAlpha = used ? 1 : .35; g.fillRect(i, (h - tall) / 2, 2, tall);
  }
}
