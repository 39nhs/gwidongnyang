// The record: its grooves are the notes of the song. One turn is the whole song, clockwise from the top; high notes run near the edge, drums near the label.
// player() in app.js turns it under the needle, and scripts/og.py saves the same drawing as the small picture of each song.
export const HIT = new Set(['drums', 'perc']);
export const COLORS = { violin: '#f2c46d', flute: '#f6dba6', violins: '#d9a95b', piano: '#eef3ef', 'guitar-clean': '#8fc7b5', harp: '#bcdcb6', cellos: '#b98f5a', 'bass-finger': '#5f9c8c', drums: '#7d8b86', 'guitar-steel': '#a9d0a0', 'violins-short': '#d9a95b', 'cellos-short': '#b98f5a', 'violins-pizz': '#e3bd84', 'cellos-pizz': '#c9a577', perc: '#93a29c', hum: '#9fd8ff', edit: '#9fd8ff' };
const IN = .42, OUT = .95, LABEL = .3;
export function press(canvas, size, s) {
  const g = canvas.getContext('2d'), c = size / 2, R = c, at = t => t / s.seconds * 2 * Math.PI - Math.PI / 2;
  canvas.width = canvas.height = size;
  g.fillStyle = '#0c1b17'; g.beginPath(); g.arc(c, c, R, 0, 7); g.fill();
  const tuned = s.tracks.filter(t => !HIT.has(t.instrument)).flatMap(t => t.notes.map(n => n[2])), lo = Math.min(...tuned) - 1, hi = Math.max(...tuned) + 1, unit = size / 340;
  g.lineWidth = unit * .6; g.strokeStyle = '#1b332d';
  for (let r = IN; r <= OUT + .001; r += (OUT - IN) / 8) { g.beginPath(); g.arc(c, c, R * r, 0, 7); g.stroke(); }
  g.strokeStyle = '#3b5a52'; g.lineWidth = unit;
  for (const { at: t } of s.sections) { g.beginPath(); g.moveTo(c + Math.cos(at(t)) * R * LABEL, c + Math.sin(at(t)) * R * LABEL); g.lineTo(c + Math.cos(at(t)) * R * .99, c + Math.sin(at(t)) * R * .99); g.stroke(); }
  for (const t of [...s.tracks].reverse()) {
    g.strokeStyle = COLORS[t.instrument] || '#fff'; const hit = HIT.has(t.instrument), wide = (t.instrument === 'hum' ? 4.5 : 2.4) * unit;
    for (const [a, b, k] of t.notes) {
      const r = R * (hit ? LABEL + .035 + (k * 7 % 5) * .014 : IN + (k - lo) / (hi - lo) * (OUT - IN)), from = at(a);
      g.lineWidth = hit ? 2 * unit : wide; g.beginPath(); g.arc(c, c, r, from, Math.max(from + unit * 1.3 / r, at(b) - .004)); g.stroke();
    }
  }
  g.fillStyle = '#f1dc9c'; g.beginPath(); g.arc(c, c, R * LABEL, 0, 7); g.fill();
}
const mix = (a, b, u) => a + (b - a) * u;
/** The same record while it opens into a straight strip: u = 0 is the round record with the needle at `now`, u = 1 the strip around that moment, `wide` seconds long.
 *  The groove is a band that loses its bend: its circle grows until the band lies flat, while time stretches under the needle. tracks = [{instrument, notes: [[from, to, key, colour?, look?]], first}]. */
export function spread(canvas, size, { tracks, seconds, sections, range: [lo, hi], near: [low, high], bars = [], pick }, u, now, wide) {
  const g = canvas.getContext('2d'), R = size / 2, unit = size / 340, mid = (IN + OUT) / 2 * R;
  const tall = Math.round(size * canvas.clientHeight / canvas.clientWidth); if (canvas.width !== size || canvas.height !== tall) { canvas.width = size; canvas.height = tall; }
  const e = u * u * (3 - 2 * u), turn = 2 * Math.PI * (1 - e), length = Math.exp(mix(Math.log(2 * Math.PI * mid), Math.log(size * seconds / wide), e * e)), flat = turn < .004, bend = flat ? 0 : length / turn, line = mix(R - mid, tall / 2, e), hub = line + bend;
  const place = e < .5 ? t => ((t - now) / seconds + 1.5) % 1 - .5 : t => (t - now) / seconds;        // the record is cut open across from the needle
  /** A stretch of the band at height h (from its middle), as an arc or, once flat, a line. */
  const run = (a, b, h) => { g.beginPath(); if (flat) { g.moveTo(R + a * length, line - h); g.lineTo(R + b * length, line - h); } else g.arc(R, hub, Math.max(0, bend + h), a * turn - Math.PI / 2, b * turn - Math.PI / 2); g.stroke(); };
  const across = (d, from, to) => { g.beginPath(); if (flat) { g.moveTo(R + d * length, line - from); g.lineTo(R + d * length, line - to); } else { const w = d * turn - Math.PI / 2; g.moveTo(R + Math.cos(w) * (bend + from), hub + Math.sin(w) * (bend + from)); g.lineTo(R + Math.cos(w) * (bend + to), hub + Math.sin(w) * (bend + to)); } g.stroke(); };
  g.fillStyle = '#0c1b17'; g.fillRect(0, 0, size, tall);
  g.lineWidth = unit * .6; g.strokeStyle = '#1b332d'; for (let r = 0; r <= 8; r++) run(-.5, .5, mix((IN + (OUT - IN) * r / 8) * R - mid, (r / 8 - .5) * tall, e));
  g.strokeStyle = '#24403a'; g.globalAlpha = e * e; for (const t of bars) { const d = (t - now) / seconds; if (Math.abs(d * length) < R) across(d, -size, size); }
  g.globalAlpha = 1; g.strokeStyle = '#3b5a52'; g.lineWidth = unit; for (const { at } of sections) across(place(at), mix(LABEL * R - mid, -size, e), mix(.99 * R - mid, size, e));
  const step = tall * .8 / (high - low), thick = Math.max(3 * unit, Math.min(step * .86, 13 * unit)), reach = R / length + .002, boxes = [];
  const rows = [...tracks].reverse().sort((a, b) => !!a.first - !!b.first);
  for (const t of rows) {
    const hit = HIT.has(t.instrument);
    for (const n of t.notes) {
      const [a, b, k, colour, look] = n, d = place(a); let far = d + (b - a) / seconds;
      if (e > .5 && (d > reach || far < -reach)) continue;
      const h = hit ? mix((LABEL + .035 + (k * 7 % 5) * .014) * R - mid, (.02 + (k * 7 % 5) * .012 - .5) * tall, e) : mix((IN + (k - lo) / (hi - lo) * (OUT - IN)) * R - mid, (k - (low + high) / 2) * step, e);
      far = Math.max(d + unit * 1.3 / length, far - .0006 * (1 - e) - 1.5 * unit / length * e);
      g.globalAlpha = look === 'gone' ? .25 : t.first ? 1 : mix(1, .3, e); g.strokeStyle = colour || COLORS[t.instrument] || '#fff'; g.lineWidth = hit ? 2 * unit : mix(2.4 * unit, t.first ? thick : Math.min(thick, 4 * unit), e);
      run(d, Math.min(far, e < .5 ? .5 : 9), h);
      if (t.first && u === 1) { const box = { n, x: R + d * length, y: line - h - thick / 2, w: (far - d) * length, h: thick }; boxes.push(box); if (n.k === pick) { g.globalAlpha = 1; g.strokeStyle = '#fff'; g.lineWidth = 2 * unit; g.strokeRect(box.x - 3 * unit, box.y - 3 * unit, box.w + 6 * unit, box.h + 6 * unit); } }
    }
  }
  if (e < .5) { g.globalAlpha = 1 - e * 2; g.fillStyle = '#f1dc9c'; g.beginPath(); g.arc(R, hub, LABEL * R * (1 - e), 0, 7); g.fill(); }       // the label stays behind, small and fading
  g.globalAlpha = e; g.strokeStyle = '#f1dc9c'; g.lineWidth = 1.5 * unit; g.beginPath(); g.moveTo(R, 0); g.lineTo(R, tall); g.stroke(); g.globalAlpha = 1;
  return { boxes, step, second: length / seconds };
}
/** The pitches the record's grooves run between. */
export const rangeOf = s => { const k = s.tracks.filter(t => !HIT.has(t.instrument)).flatMap(t => t.notes.map(n => n[2])); return [k.reduce((a, b) => Math.min(a, b), 127) - 1, k.reduce((a, b) => Math.max(a, b), 0) + 1]; };
/** The arm that rests on the record, and the line it reads along. */
export const ARM = '<svg class="arm" viewBox="0 0 100 100" aria-hidden="true"><path d="M50 .5V34" stroke="#fff" stroke-width=".7"/><path d="M96 5 72 3 51.5 6" fill="none" stroke="#dfe7e0" stroke-width="1.6" stroke-linejoin="round"/><circle cx="96" cy="5" r="3.4" fill="#dfe7e0"/><path d="m53.5 3.4-4.6 1 .8 4 4.6-1z" fill="#f1dc9c"/></svg>';
