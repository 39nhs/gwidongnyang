// The record: its grooves are the notes of the song. One turn is the whole song, clockwise from the top; high notes run near the edge, drums near the label.
// player() in app.js turns it under the needle, and scripts/og.py saves the same drawing as the small picture of each song.
export const HIT = new Set(['drums', 'perc']);
export const COLORS = { violin: '#f2c46d', flute: '#f6dba6', violins: '#d9a95b', piano: '#eef3ef', 'guitar-clean': '#8fc7b5', harp: '#bcdcb6', cellos: '#b98f5a', 'bass-finger': '#5f9c8c', drums: '#7d8b86', 'guitar-steel': '#a9d0a0', 'violins-short': '#d9a95b', 'cellos-short': '#b98f5a', 'violins-pizz': '#e3bd84', 'cellos-pizz': '#c9a577', perc: '#93a29c', hum: '#9fd8ff' };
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
/** The arm that rests on the record, and the line it reads along. */
export const ARM = '<svg class="arm" viewBox="0 0 100 100" aria-hidden="true"><path d="M50 .5V34" stroke="#fff" stroke-width=".7"/><path d="M96 5 72 3 51.5 6" fill="none" stroke="#dfe7e0" stroke-width="1.6" stroke-linejoin="round"/><circle cx="96" cy="5" r="3.4" fill="#dfe7e0"/><path d="m53.5 3.4-4.6 1 .8 4 4.6-1z" fill="#f1dc9c"/></svg>';
