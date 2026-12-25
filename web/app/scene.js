// The picture and the film of a song: a cut-paper scene for each of the 36 titles, moved by the song's own notes.
// One raindrop, snowflake, spark or star is one note: it lands (or lights up) at the moment the note sounds, low notes on the left, high ones on the right.
// Everything is a function of the time in the song, so a still, the moving preview and the recorded film are the same drawing. film.js drives it.
import { COLORS, HIT } from './disc.js';
const { sin, cos, max, min, abs, floor, PI, exp } = Math, TAU = 2 * PI;
const hash = n => { const v = sin(n * 127.1 + 11.7) * 43758.5453; return v - floor(v); };

/* sky, a paler band of it, far shapes, ground, ink, light. pale: the notes are drawn in ink instead of their record colours */
const LIGHT = {
  clear: { sky: '#8fc0b3', band: '#b5d6c8', far: '#5d9a88', ground: '#2f6a5b', ink: '#132a25', light: '#f6e3ac', pale: 1 },
  noon: { sky: '#ecd08a', band: '#f4e3b4', far: '#a9be86', ground: '#5d8a62', ink: '#1e3b33', light: '#fdf6df', pale: 1 },
  dusk: { sky: '#d9966c', band: '#e9b98a', far: '#8d6568', ground: '#4a3b49', ink: '#241f2c', light: '#fbe3a8' },
  night: { sky: '#17293e', band: '#213a55', far: '#2f506b', ground: '#101d2c', ink: '#08101a', light: '#f1dc9c' },
  snow: { sky: '#2c4058', band: '#3c5670', far: '#58768f', ground: '#dbe5ea', ink: '#14202d', light: '#f6dd9a' },
  dawn: { sky: '#7f95a3', band: '#a9b7b8', far: '#5d7485', ground: '#3b4d5e', ink: '#1a2530', light: '#f5dca4' },
  room: { sky: '#4b3a33', band: '#5b473c', far: '#6d5546', ground: '#2b211e', ink: '#160f0d', light: '#f4cd7f' },
  dark: { sky: '#22343a', band: '#2c444a', far: '#38565b', ground: '#132024', ink: '#0a1214', light: '#f1dc9c' },
  storm: { sky: '#2d3644', band: '#3c4757', far: '#222a36', ground: '#141a22', ink: '#07090d', light: '#e9eef0' },
  deep: { sky: '#123a44', band: '#1a4d57', far: '#236470', ground: '#0c2830', ink: '#061a20', light: '#f3e6b8' },
};
const ring = (x, y, r) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0-${2 * r} 0Z`;
const JAR = (x, y, s) => `M${x - 9 * s} ${y - 34 * s}h${18 * s}l${2 * s} ${4 * s}c${9 * s} ${7 * s} ${7 * s} ${22 * s}-${2 * s} ${30 * s}h-${18 * s}c-${9 * s}-${8 * s}-${11 * s}-${23 * s}-${2 * s}-${30 * s}Z`;
/** What stands in the scene, in a box of 100 × 100 with its feet at y = 100: [path, colour, stroke width if it is a line]. */
const THINGS = {
  bike: [[ring(24, 81, 18) + ring(77, 81, 18), 'ink', 3], ['M24 81 41 52H67L51 81H24M67 52 77 81M39 45 51 81M34 45H45M67 52 64 40H75', 'ink', 3], ['M70 34h12v9H70Z', 'light']],
  slippers: [['M8 92c-3-10 2-16 12-16 8 0 12 6 20 8 6 1 8 4 7 8Z', 'light'], ['M54 98c-3-10 2-16 12-16 8 0 12 6 20 8 6 1 8 4 7 8Z', 'light'], ['M9 92h38M55 98h38', 'ink', 3], ['M20 76c4 4 4 9 1 15M66 82c4 4 4 9 1 15', 'ink', 2]],
  kimbap: [['M4 96 20 76H80L96 96Z', 'light'], [ring(30, 74, 13) + ring(57, 74, 13) + ring(43, 53, 13), 'ink'], [ring(30, 74, 9.5) + ring(57, 74, 9.5) + ring(43, 53, 9.5), 'paper'], [ring(28, 73, 3) + ring(55, 73, 3) + ring(41, 52, 3), 'warm'], [ring(33, 77, 2.4) + ring(60, 77, 2.4) + ring(46, 56, 2.4), 'far']],
  car: [['M3 84C2 70 10 67 22 65L36 49C38 46 42 45 46 45H64C69 45 72 47 75 51L84 65C93 66 98 70 97 84Z', 'ink'], ['M29 64 40 51H52V64ZM56 51H66L76 64H56Z', 'light'], [ring(25, 86, 10) + ring(76, 86, 10), 'ink'], [ring(25, 86, 4) + ring(76, 86, 4), 'band']],
  basket: [['M34 50 28 20 36 24 40 14 44 24 52 18 46 50ZM60 50C56 34 64 22 74 22S86 38 76 50Z', 'far'], ['M56 50 62 26 70 28 68 50Z', 'warm'], ['M12 50H88L79 97H21Z', 'ink'], ['M26 50C28 22 72 22 74 50', 'ink', 3], ['M18 64H82M20 78H80M35 52 39 95M50 52V95M65 52 61 95', 'far', 1.6]],
  fire: [['M10 98 82 84 86 92 16 106ZM90 98 18 84 14 92 84 106Z', 'ink']],
  steps: [],
  lamp: [['M50 100V42M32 99H68', 'ink', 3.4], ['M32 44 42 16H58L68 44Z', 'light'], ['M64 44V58', 'ink', 1.4]],
  jars: [[JAR(12, 100, .95), 'ink'], [JAR(47, 100, 1.5), 'ink'], [JAR(85, 100, .8), 'ink'], ['M1 63h22v5H1ZM31 43h32v6H31ZM76 69h18v4H76Z', 'far'], ['M37 66c-6 9-4 18 0 24M6 78c-3 5-2 9 0 13', 'far', 2]],
  seats: [['M0 100V82a6 6 0 0 1 12 0h2a6 6 0 0 1 12 0h2a6 6 0 0 1 12 0h2a6 6 0 0 1 12 0h2a6 6 0 0 1 12 0h2a6 6 0 0 1 12 0h2a6 6 0 0 1 12 0V100Z', 'ink']],
  balloon: [[ring(50, 28, 17), 'warm'], ['M46 45h8l-4-5Z', 'warm'], ['M50 45C42 60 58 74 50 96', 'paper', 1]],
  head: [['M22 102C20 86 32 82 32 73C22 66 20 48 30 38C42 27 62 32 65 48C66 55 71 60 71 63L65 66C66 72 65 78 57 78C58 86 74 88 80 102Z', 'ink']],
  flake: [[[0, 1, 2, 3, 4, 5].map(i => { const p = (r, o) => `${(50 + r * sin(i * PI / 3 + o)).toFixed(1)} ${(50 - r * cos(i * PI / 3 + o)).toFixed(1)}`; return `M50 50L${p(44, 0)}M${p(18, 0)}L${p(28, .42)}M${p(18, 0)}L${p(28, -.42)}M${p(30, 0)}L${p(40, .28)}M${p(30, 0)}L${p(40, -.28)}`; }).join(''), 'paper', 2.6]],
  moon: [[ring(50, 50, 40), 'light']],
  gate: [['M2 100V22L50 4 98 22V100H88V30H12V100Z', 'ink'], ['M14 100V32H49V100ZM51 100V32H86V100Z', 'far'], ['M22 62H78V71H22Z', 'light'], [ring(24, 44, 2) + ring(38, 44, 2) + ring(62, 44, 2) + ring(76, 44, 2) + ring(24, 88, 2) + ring(38, 88, 2) + ring(62, 88, 2) + ring(76, 88, 2), 'light']],
  mask: [['M50 4C80 4 90 26 87 50 84 80 68 98 50 98S16 80 13 50C10 26 20 4 50 4Z', 'light'], ['M24 42c6-9 16-9 21 0-6-4-14-4-21 0ZM55 42c5-9 15-9 21 0-7-4-15-4-21 0Z', 'ink'], ['M28 66c12 7 32 7 44 0-3 14-12 20-22 20S31 80 28 66Z', 'ink'], ['M47 44 42 60h16l-5-16', 'ink', 2], ['M22 31C30 22 40 23 45 30M55 30C60 23 70 22 78 31', 'ink', 3.4], [ring(26, 57, 4.4) + ring(74, 57, 4.4) + ring(50, 18, 4), 'warm']],
  arcade: [['M20 100V60L14 54 28 30V8H74V30L84 54 80 60V100Z', 'ink'], ['M33 14H69V24H33Z', 'warm'], ['M32 30H70L74 50H26Z', 'light'], ['M36 60V52M34 51h4', 'warm', 3], [ring(54, 57, 2.4) + ring(62, 57, 2.4) + ring(70, 57, 2.4), 'light']],
  cat: [['M26 100C20 80 24 62 40 56 36 44 38 34 40 24L48 33H58L66 24C69 36 68 48 60 54 74 62 76 84 72 100Z', 'ink'], ['M72 96C92 96 92 74 84 62', 'ink', 5], ['M45 40h4M57 40h4', 'light', 2.4]],
  hoop: [['M10 4H90V60H10Z', 'paper'], ['M34 22H66V48H34Z', 'ink', 2.4], ['M10 4H90V60H10Z', 'ink', 2.4], ['M34 60H66', 'warm', 4], ['M36 62 42 86M64 62 58 86M45 62 53 86M55 62 47 86M39 74H61', 'paper', 1.4], ['M36 63 34 60H66L64 63Z', 'warm']],
  lantern: [['M50 0V16', 'ink', 2], ['M38 16H62L66 24H34Z', 'ink'], ['M35 26H65L71 76H29Z', 'light'], ['M35 26 29 76M65 26 71 76M50 26V76M26 76H74V84H26Z', 'ink', 2]],
  fridge: [['M30 6H66V98H30Z', 'light'], ['M30 6H66V98H30Z', 'ink', 3], ['M33 28H63M33 48H63M33 68H63', 'ink', 1.6], ['M38 28V18h5v10ZM48 28V14h6v14ZM37 48V38h10v10ZM52 48V41h9v7ZM40 68V57h6v11Z', 'far'], ['M66 6 92 14V104L66 98Z', 'ink']],
  cart: [['M10 50H74V72H10Z', 'ink'], ['M74 54 98 46M22 72V92', 'ink', 3], [ring(52, 82, 15), 'ink', 3], ['M52 67V97M37 82H67', 'ink', 1.6], ['M16 50V38h14v12ZM34 50V32h16v18ZM54 50V40h14v10Z', 'light'], ['M78 24 92 36M78 36 92 24', 'light', 2.6]],
  stamp: [['M20 12' + 'a3 3 0 0 0 6 0'.repeat(10) + 'a3 3 0 0 0 0 6'.repeat(12) + 'a3 3 0 0 0-6 0'.repeat(10) + 'a3 3 0 0 0 0-6'.repeat(12) + 'Z', 'paper'], ['M27 19H73V77H27Z', 'far'], ['M27 77V60L42 44 54 57 62 49 73 62V77Z', 'ink'], [ring(62, 32, 6), 'warm']],
  horse: [['M52 0V104', 'light', 2.6], ['M24 60C28 49 43 47 56 48 61 41 63 33 69 28L72 20 77 28C83 31 89 38 91 44L85 48 77 44C77 54 74 61 68 66L78 80 71 92 66 89 70 80 59 70H42L35 82 42 95 35 97 27 82 31 69C25 69 21 75 18 84 14 73 16 63 24 60Z', 'paper'], ['M46 46H64L61 58H48Z', 'warm']],
  door: [['M20 0H80V100H20Z', 'ink'], ['M26 6H74V92H26Z', 'light'], ['M50 26 38 38M50 26 62 38', 'ink', 1.4], ['M36 38H64V52H36Z', 'ink'], ['M67 54V68', 'ink', 3]],
  bollard: [['M38 100V66C29 63 30 48 40 47H60C70 48 71 63 62 66V100Z', 'ink'], ['M36 76C48 82 58 80 65 74M36 82C48 88 58 86 65 80M64 78C82 82 92 96 116 92', 'light', 3]],
  bird: [['M50 62C44 48 26 34 0 36 13 42 20 49 24 56 15 55 8 58 4 63 20 62 33 66 41 75L36 92 50 81 64 92 59 75C67 66 80 62 96 63 92 58 85 55 76 56 80 49 87 42 100 36 74 34 56 48 50 62Z', 'ink'], ['M50 62 47 56 50 47 53 56Z', 'light']],
  stop: [['M20 100V24', 'ink', 3], [ring(20, 16, 11), 'light'], ['M14 13h12v7H14Z', 'ink'], ['M40 72H96M44 72V100M92 72V100M40 56H96', 'ink', 4]],
  bus: [['M0 38a8 8 0 0 1 8-8H92a8 8 0 0 1 8 8V90H0Z', 'ink'], ['M7 40H25V60H7ZM29 40H47V60H29ZM51 40H69V60H51ZM75 40H93V88H75Z', 'light'], ['M9 60c0-8 3-9 3-12a4 4 0 0 1 8 0c0 3 3 4 3 12Z', 'ink'], [ring(20, 90, 9) + ring(62, 90, 9), 'ink'], [ring(20, 90, 3.4) + ring(62, 90, 3.4), 'band']],
  shirts: [],
  curtain: [],
  crack: [],
  street: [['M50 100V24C50 12 66 12 68 20', 'ink', 3], ['M58 20H78L74 30H62Z', 'ink'], [ring(68, 32, 4.4), 'light']],
};
/** Title by title: [light, place, what the notes become, thing, how big it is, where it stands (0..1 across)]. */
export const SCENES = {
  'after-rain': ['clear', 'road', 'rain', 'bike', 58], 'bright-cello': ['noon', 'field', 'leaf', 'slippers', 60], 'bright-flute': ['noon', 'hills', 'petal', 'kimbap', 54], 'bright-guitar': ['noon', 'sea', 'petal', 'car', 62],
  'bright-harp': ['clear', 'hills', 'petal', 'shirts', 100], 'bright-piano': ['noon', 'city', 'leaf', 'basket', 52], 'calm-cello': ['room', 'room', 'spark', 'fire', 52], 'calm-flute': ['dawn', 'sea', 'rain', 'steps', 60],
  'calm-guitar': ['dark', 'room', 'star', 'lamp', 78], 'calm-harp': ['clear', 'yard', 'rain', 'jars', 62], 'dreamy-cello': ['dark', 'screen', 'star', 'seats', 100], 'dreamy-flute': ['clear', 'clouds', 'petal', 'balloon', 58],
  'dreamy-guitar': ['night', 'window', 'star', 'head', 66], 'dreamy-harp': ['snow', 'snow', 'snow', 'flake', 50], 'dreamy-piano': ['noon', 'window', 'leaf', 'curtain', 100], 'dreamy-violin': ['deep', 'under', 'bubble', 'moon', 40],
  'fierce-cello': ['storm', 'yard', 'spark', 'gate', 84], 'fierce-flute': ['dusk', 'hills', 'spark', 'mask', 60], 'fierce-guitar': ['dark', 'room', 'spark', 'arcade', 82], 'fierce-harp': ['snow', 'ice', 'snow', 'crack', 60],
  'fierce-violin': ['night', 'roofs', 'star', 'cat', 42], 'groove-cello': ['night', 'road', 'rain', 'car', 62], 'groove-flute': ['dusk', 'window', 'petal', 'curtain', 100], 'groove-guitar': ['dusk', 'city', 'leaf', 'hoop', 56],
  'groove-harp': ['dusk', 'roofs', 'spark', 'street', 74], 'groove-piano': ['dark', 'room', 'star', 'fridge', 76], 'groove-violin': ['noon', 'yard', 'petal', 'cart', 60], 'lantern-waltz': ['night', 'hills', 'spark', 'lantern', 56],
  'last-bus': ['snow', 'snow', 'snow', 'bus', 74], 'lonely-cello': ['room', 'room', 'leaf', 'stamp', 58], 'lonely-flute': ['snow', 'snow', 'snow', 'steps', 60], 'lonely-guitar': ['dawn', 'city', 'leaf', 'stop', 62],
  'lonely-harp': ['dusk', 'hills', 'leaf', 'horse', 62], 'lonely-piano': ['dark', 'yard', 'rain', 'door', 78], 'lonely-violin': ['dawn', 'sea', 'rain', 'bollard', 44], thunderbird: ['storm', 'hills', 'rain', 'bird', 84],
};
export const FALLS = { rain: '빗방울', snow: '눈송이', petal: '꽃잎', leaf: '나뭇잎', spark: '불티', star: '불빛', bubble: '물방울' };
export const fallOf = id => FALLS[(SCENES[id] || SCENES['after-rain'])[2]];

/** Everything that depends on the song and the size but not on the time. photo: the visitor's own picture as the backdrop. */
export function stage(id, song, w, h, photo) {
  const [light, place, fall, thing, size] = SCENES[id] || SCENES['after-rain'], C = { ...LIGHT[light], paper: '#f7f4e6', warm: '#d98b6a' };
  const u = min(w, h) / 100, floorAt = h * (h > w ? .7 : .74), S = { id, song, w, h, u, C, place, fall, thing, size, floorAt, photo };
  const tuned = song.tracks.filter(t => !HIT.has(t.instrument)), all = tuned.flatMap(t => t.notes.map(n => n[2])), lo = min(...all), hi = max(...all), lead = song.case?.star && tuned.find(t => t.instrument === ({ guitar: 'guitar-clean' })[song.case.star] || t.instrument === song.case.star) || tuned[0];
  S.notes = tuned.flatMap((t, k) => t.notes.map(([a, b, m], i) => ({ a, b, x: .07 + .86 * (m - lo) / max(1, hi - lo), r: hash(i * 3.3 + k * 17), first: t === lead || t.instrument === 'hum', color: COLORS[t.instrument] || '#fff' }))).sort((p, q) => p.a - q.a);
  S.hits = song.tracks.filter(t => HIT.has(t.instrument)).flatMap(t => t.notes.map(n => n[0])).sort((a, b) => a - b);
  if (!S.hits.length) S.hits = S.notes.filter(n => !n.first).map(n => n.a);
  S.back = document.createElement('canvas'); S.back.width = w; S.back.height = h;
  backdrop(S.back.getContext('2d'), S);
  return S;
}
const poly = (g, pts, color) => { g.fillStyle = color; g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.fill(); };
const box = (g, x, y, w, h, color) => { g.fillStyle = color; g.fillRect(x, y, w, h); };
const disc = (g, x, y, r, color) => { g.fillStyle = color; g.beginPath(); g.arc(x, y, max(0, r), 0, TAU); g.fill(); };
const ridge = (g, S, y, high, color, seed, step = 9) => { const n = Math.ceil(S.w / (step * S.u)) + 1, p = [[0, S.h]]; for (let i = 0; i <= n; i++) p.push([i * step * S.u, y - high * S.u * hash(seed + i)]); p.push([S.w + 9, S.h]); g.fillStyle = color; g.beginPath(); g.moveTo(...p[0]); g.lineTo(...p[1]); for (let i = 1; i < p.length - 2; i++) g.quadraticCurveTo(...p[i], (p[i][0] + p[i + 1][0]) / 2, (p[i][1] + p[i + 1][1]) / 2); g.lineTo(S.w, S.h); g.fill(); };
const cloud = (g, x, y, s, color) => { g.fillStyle = color; g.beginPath(); for (const [a, b, r] of [[-22, 0, 10], [-9, -7, 14], [9, -5, 12], [22, 1, 9]]) { g.moveTo((x + (a + r) * s), y + b * s); g.arc(x + a * s, y + b * s, r * s, 0, TAU); } g.rect(x - 24 * s, y, 48 * s, 9.6 * s); g.fill(); };
function backdrop(g, S) {
  const { w, h, u, C, floorAt: y } = S, portrait = h > w;
  if (S.photo) {
    const k = max(w / S.photo.width, h / S.photo.height), pw = S.photo.width * k, ph = S.photo.height * k;
    g.drawImage(S.photo, (w - pw) / 2, (h - ph) / 2, pw, ph);
    for (const [a, b] of [[0, .3], [1, .72]]) { const fade = g.createLinearGradient(0, h * a, 0, h * b); fade.addColorStop(0, '#0b1512b8'); fade.addColorStop(1, '#0b151200'); box(g, 0, 0, w, h, fade); }
    return;
  }
  const paper = f => { g.save(); g.shadowColor = '#0000003d'; g.shadowBlur = 3.2 * u; g.shadowOffsetY = -.4 * u; f(); g.restore(); };
  box(g, 0, 0, w, h, C.sky);
  const outside = () => { poly(g, [[0, y - 34 * u], [w * .3, y - 46 * u], [w * .7, y - 38 * u], [w, y - 50 * u], [w, h], [0, h]], C.band); };
  const town = (seed, high, color, lit) => { for (let i = 0, x = -3 * u; x < w; i++) { const bw = (9 + 9 * hash(seed + i)) * u, bh = (.35 + .65 * hash(seed * 3 + i)) * high * u; box(g, x, y - bh, bw - .8 * u, bh + 2 * u, color); if (lit) for (let a = 0; a < 3; a++) for (let b = 0; b < bh / u / 7 - 1; b++) if (hash(seed + i * 31 + a * 7 + b * 3) > .55) box(g, x + (1.6 + a * (bw / u - 3.4) / 3) * u, y - bh + (2.4 + b * 6) * u, 1.9 * u, 2.8 * u, lit); x += bw; } };
  if (S.place === 'road') { outside(); paper(() => town(4, 40, C.far, C.pale ? C.band : C.light + 'b0')); paper(() => box(g, 0, y - 1, w, h, C.ground)); poly(g, [[w * .46, y], [w * .54, y], [w * .95, h], [w * .05, h]], C.ink + '55'); for (let i = 0; i < 6; i++) { const k = (i / 6) ** 1.7, q = y + (h - y) * k; poly(g, [[w / 2 - (.3 + k) * u, q], [w / 2 + (.3 + k) * u, q], [w / 2 + (.5 + 2 * k) * u, q + (h - y) * .07 * (1 + 2 * k)], [w / 2 - (.5 + 2 * k) * u, q + (h - y) * .07 * (1 + 2 * k)]], C.band + '99'); } }
  else if (S.place === 'city') { outside(); paper(() => town(9, 52, C.band === C.sky ? C.far : C.far + 'aa')); paper(() => town(21, 30, C.far, C.light + 'a0')); paper(() => box(g, 0, y - 1, w, h, C.ground)); }
  else if (S.place === 'sea') { outside(); disc(g, w * .74, y - 30 * u, 9 * u, C.light); paper(() => box(g, 0, y - 16 * u, w, h, C.far)); for (let i = 0; i < 26; i++) box(g, hash(i) * w, y - (15 - 14 * hash(i + 50)) * u, (4 + 9 * hash(i + 9)) * u, .5 * u, C.band + '90'); paper(() => ridge(g, S, y + 2 * u, 5, C.ground, 5, 16)); }
  else if (S.place === 'hills') { outside(); if (!S.C.pale) disc(g, w * .78, y - 62 * u, 6.5 * u, C.light); else disc(g, w * .78, y - 58 * u, 9 * u, C.light); paper(() => ridge(g, S, y - 14 * u, 34, C.far, 3, 24)); paper(() => ridge(g, S, y - 2 * u, 14, C.ground, 8, 20)); }
  else if (S.place === 'field') { outside(); paper(() => { box(g, w * .12, y - 34 * u, w * .76, 36 * u, C.far); for (let i = 0; i < 6; i++) for (let j = 0; j < 2; j++) box(g, w * (.17 + i * .115), y - (28 - j * 13) * u, w * .07, 7 * u, C.light + 'cc'); }); paper(() => box(g, 0, y - 1, w, h, C.ground)); g.strokeStyle = C.band; g.lineWidth = .8 * u; for (let i = 0; i < 3; i++) { g.beginPath(); g.ellipse(w / 2, h + 6 * u, w * (.5 + i * .16), (h - y) * (.75 + i * .2), 0, PI, TAU); g.stroke(); } }
  else if (S.place === 'yard') { outside(); paper(() => { box(g, 0, y - 24 * u, w, 26 * u, C.far); for (let i = 0; i < w / u / 5 + 1; i++) { disc(g, i * 5 * u, y - 24 * u, 3 * u, C.ink); } box(g, 0, y - 24 * u, w, 2.4 * u, C.ink); for (let i = 0; i < 40; i++) box(g, hash(i + 3) * w, y - (4 + 15 * hash(i + 77)) * u, (4 + 4 * hash(i)) * u, 2.2 * u, C.band + '55'); }); paper(() => box(g, 0, y - 1, w, h, C.ground)); }
  else if (S.place === 'snow' || S.place === 'ice') { outside(); paper(() => ridge(g, S, y - 12 * u, 26, C.far, 12, 26)); for (let i = 0; i < 15; i++) { const x = hash(i + 4) * w, t = (12 + 14 * hash(i + 8)) * u, b = y - 1 * u; poly(g, [[x, b - t], [x + t * .26, b + 3 * u], [x - t * .26, b + 3 * u]], C.ink + 'cc'); } paper(() => S.place === 'ice' ? box(g, 0, y - 1, w, h, '#a9c3d1') : ridge(g, S, y, 5, C.ground, 15, 22)); }
  else if (S.place === 'roofs') { outside(); disc(g, w * .28, y - 60 * u, 10 * u, C.light); paper(() => town(31, 26, C.far, C.light + 'a8')); paper(() => { for (let i = 0; i < 2; i++) { const x = w * (i ? .62 : -.12), W = w * (i ? .6 : .82), q = y + (i ? 10 : -2) * u; poly(g, [[x + W * .1, q], [x + W * .9, q], [x + W, h], [x, h]], i ? C.ground : C.ink); g.strokeStyle = C.far + '88'; g.lineWidth = .7 * u; for (let k = 0; k < 9; k++) { g.beginPath(); g.moveTo(x + W * (.1 + .8 * k / 8), q); g.lineTo(x + W * k / 8, h); g.stroke(); } for (let k = 1; k < 5; k++) box(g, x + W * (.1 - .1 * k / 5), q + (h - q) * k / 5, W * (.8 + .2 * k / 5), .6 * u, C.far + '66'); } }); }
  else if (S.place === 'clouds') { outside(); for (let i = 0; i < 4; i++) cloud(g, w * hash(i + 2), y - (62 - i * 13) * u, u * (.8 + .5 * hash(i)), C.light + 'b8'); for (let r = 0; r < 3; r++) paper(() => { for (let i = 0; i < 5; i++) cloud(g, w * (i / 4 + .1 * r - .06), y + (4 + r * 17) * u, u * (1.5 + .3 * r), [C.band, '#dcebe2', '#f3f7f0'][r]); }); if (portrait) box(g, 0, y + 50 * u, w, h, '#f3f7f0'); }
  else if (S.place === 'under') { for (let i = 0; i < 6; i++) box(g, 0, h * i / 6, w, h / 6 + 1, ['#1c5a63', '#184f59', '#14434d', '#113841', '#0e2e37', '#0b252d'][i]); g.globalAlpha = .13; for (let i = 0; i < 5; i++) poly(g, [[w * (.36 + i * .06), 0], [w * (.4 + i * .06), 0], [w * (.1 + i * .22), h], [w * (-.05 + i * .22), h]], C.light); g.globalAlpha = 1; paper(() => ridge(g, S, y + 16 * u, 14, C.ground, 5, 15)); for (let i = 0; i < 12; i++) { g.strokeStyle = C.far; g.lineWidth = 1.2 * u; g.lineCap = 'round'; const x = w * hash(i + 6); g.beginPath(); g.moveTo(x, h); g.quadraticCurveTo(x + 5 * u, y + 24 * u, x + (6 * hash(i) - 3) * u, y + (4 + 10 * hash(i + 1)) * u); g.stroke(); } }
  else if (S.place === 'window') { const x = w * .1, W = w * .8, top = y - (portrait ? 78 : 55) * u, H = y - top; outside(); if (C.pale || S.C.sky === LIGHT.dusk.sky) disc(g, w * .68, y - 48 * u, 8 * u, C.light); town(17, 34, C.far, C.light + (C.pale ? '60' : 'd0')); const wall = C.pale ? '#d9b878' : C.ink, frame = C.pale ? C.paper : C.ground; paper(() => { g.fillStyle = wall; g.beginPath(); g.rect(0, 0, w, h); g.rect(x, top, W, H); g.fill('evenodd'); }); g.strokeStyle = frame; g.lineWidth = 2.4 * u; g.strokeRect(x, top, W, H); g.beginPath(); g.moveTo(w / 2, top); g.lineTo(w / 2, y); g.moveTo(x, top + H * .36); g.lineTo(x + W, top + H * .36); g.stroke(); paper(() => box(g, x - 5 * u, y, W + 10 * u, 5 * u, frame)); }
  else if (S.place === 'screen') { box(g, 0, 0, w, h, C.ground); poly(g, [[w * .12, y - 58 * u], [w * .88, y - 58 * u], [w * .88, y - 12 * u], [w * .12, y - 12 * u]], C.band); for (const s of [0, 1]) for (let i = 0; i < 3; i++) paper(() => box(g, s ? w - (9 - 2.6 * i) * u : 0, 0, (9 - 2.6 * i) * u, h, [C.far, C.band, C.sky][i])); }
  else { box(g, 0, 0, w, h, C.sky); for (let i = 0; i < w / u / 12 + 1; i++) box(g, i * 12 * u, 0, 6 * u, y, C.band + '66'); paper(() => box(g, 0, y - 1, w, h, C.ground)); for (let i = 1; i < 5; i++) box(g, 0, y + (h - y) * (i / 5) ** 1.4, w, .5 * u, C.far + '66'); const x = w * .66, q = y - 66 * u; if (S.thing !== 'arcade') { paper(() => box(g, x, q, 24 * u, 30 * u, C.far)); box(g, x + 2 * u, q + 2 * u, 20 * u, 26 * u, S.thing === 'fire' ? '#24384c' : '#1b3140'); g.fillStyle = C.far; g.fillRect(x + 11.4 * u, q, 1.2 * u, 30 * u); g.fillRect(x, q + 14 * u, 24 * u, 1.2 * u); } }
  const grain = g.getImageData(0, 0, w, h), p = grain.data;                       // the tooth of the paper
  for (let i = 0, n = 7; i < p.length; i += 4) { n = n * 16807 % 2147483647; const v = (n / 2147483647 - .5) * 11; p[i] += v; p[i + 1] += v; p[i + 2] += v; }
  g.putImageData(grain, 0, 0);
}
const PATHS = {};
function put(g, S, name, x, y, size, { turn = 0, wide = 1, tall = 1 } = {}) {      // feet at (x, y)
  const k = size * S.u / 100;
  g.save(); g.translate(x, y); g.rotate(turn); g.scale(k * wide, k * tall); g.translate(-50, -100); g.lineCap = g.lineJoin = 'round';
  for (const [d, color, line] of THINGS[name]) { const path = PATHS[d] ||= new Path2D(d); if (line === undefined) { g.fillStyle = S.C[color]; g.fill(path); } else if (line) { g.strokeStyle = S.C[color]; g.lineWidth = line; g.stroke(path); } }
  g.restore();
}
/** How long ago something in a sorted list of times happened, as a push that dies away. */
const push = (list, t, fade) => { let a = 0, b = list.length; while (a < b) { const m = (a + b) >> 1; list[m] <= t ? a = m + 1 : b = m; } return a ? exp(-(t - list[a - 1]) * fade) : 0; };
const glow = (g, x, y, r, color, a) => { if (a <= 0) return; const s = g.createRadialGradient(x, y, 0, x, y, r); s.addColorStop(0, color); s.addColorStop(1, color + '00'); g.globalAlpha = a; g.fillStyle = s; g.fillRect(x - r, y - r, 2 * r, 2 * r); g.globalAlpha = 1; };

/** Tall things stand smaller in a wide picture, so the line above them stays readable. */
const TALL = new Set(['arcade', 'fridge', 'door', 'lamp', 'street', 'hoop', 'gate', 'moon', 'flake', 'bird', 'horse', 'mask']);
function thing(g, S, t) {
  if (S.h > S.w || !TALL.has(S.thing)) return object(g, S, t);
  const foot = S.floorAt + (S.h - S.floorAt) * .3; g.save(); g.translate(S.w / 2, foot); g.scale(.76, .76); g.translate(-S.w / 2, -foot); object(g, S, t); g.restore();
}
function object(g, S, t) {
  const { w, h, u, C, floorAt: y, size } = S, beat = push(S.hits, t, 7), x = w / 2, foot = y + (h - y) * .3, sway = sin(t * 1.1);
  switch (S.thing) {
    case 'bike': case 'cart': case 'horse': return put(g, S, S.thing, x + sway * 1.4 * u, foot - (S.thing === 'horse' ? 6 + 3 * sin(t * 1.8) : beat * 1.1) * u, size);
    case 'car': case 'bus': g.globalAlpha = 1; put(g, S, S.thing, x, foot - beat * .9 * u, size); if (!C.pale) glow(g, x + size * .52 * u, foot - size * .24 * u, 22 * u, C.light, .45 + .35 * beat); return;
    case 'fire': { const k = 1 + .12 * beat; glow(g, x, foot - 16 * u, 58 * u, '#f0a04b', .3 + .22 * beat); put(g, S, 'fire', x, foot, size); for (const [s, c] of [[1, '#d9784a'], [.68, '#f0b65a'], [.36, '#fbe9b8']]) { g.fillStyle = c; g.beginPath(); const W = 13 * s * u, H = 34 * s * k * u, b = foot - 6 * u, l = sin(t * 5 + s * 4) * 2.6 * u; g.moveTo(x - W, b - H * .22); g.bezierCurveTo(x - W, b - H * .6, x - W * .3 + l, b - H * .6, x + l, b - H); g.bezierCurveTo(x + W * .3 + l, b - H * .6, x + W, b - H * .55, x + W, b - H * .22); g.bezierCurveTo(x + W, b + 3 * u, x - W, b + 3 * u, x - W, b - H * .22); g.fill(); } return; }
    case 'lamp': case 'lantern': case 'street': case 'fridge': { const hang = S.thing === 'lantern', at = hang ? y - 8 * u : foot, bulb = S.thing === 'street' ? [x + size * .18 * u, at - size * .68 * u] : S.thing === 'fridge' ? [x - 2 * u, at - size * .5 * u] : [x, at - size * (hang ? .5 : .68) * u]; glow(g, ...bulb, 62 * u, C.light, .3 + .25 * beat); put(g, S, S.thing, x, at, size, { turn: hang ? sway * .035 : 0 }); return; }
    case 'steps': { const n = 9, now = floor(max(0, t) * 1.2) % (n + 3); for (let i = 0; i < n; i++) { const k = i / (n - 1), q = y + (h - y) * (.64 - .56 * k), s = (1.25 - .85 * k) * u, X = x + (sin(k * 3.2) * 16 + (i % 2 ? 4 : -4) * (1.2 - k)) * u; g.globalAlpha = i <= now ? .85 : .16; g.fillStyle = C.ink; g.beginPath(); g.ellipse(X, q, 2.5 * s, 4 * s, .12, 0, TAU); g.ellipse(X + .3 * s, q + 6 * s, 1.9 * s, 2.1 * s, 0, 0, TAU); g.fill(); } g.globalAlpha = 1; return; }
    case 'shirts': { const at = y - 46 * u, sag = q => at + 9 * u * sin(PI * q); g.strokeStyle = C.ink; g.lineWidth = .8 * u; g.beginPath(); for (let i = 0; i <= 20; i++) g.lineTo(w * i / 20, sag(i / 20)); g.stroke(); [['paper', 1], ['warm', .78], ['light', 1.05], ['far', .8]].forEach(([c, s], i) => { const q = .16 + i * .225, X = w * q, a = (.05 + .12 * beat) * sin(t * 2 + i), W = 9 * s * u; g.save(); g.translate(X, sag(q)); g.rotate(a); g.fillStyle = C[c]; g.beginPath(); for (const [px, py] of [[-.55, 0], [.55, 0], [1.15, .55], [.8, 1], [.6, .85], [.6 + a, 2.5], [-.6 + a, 2.5], [-.6, .85], [-.8, 1], [-1.15, .55]]) g.lineTo(px * W, py * W); g.fill(); g.restore(); }); return; }
    case 'curtain': { const top = y - (h > w ? 80 : 56) * u; for (const s of [-1, 1]) { g.fillStyle = C.paper + 'e6'; g.beginPath(); const edge = s < 0 ? w * .08 : w * .92, W = w * (s < 0 ? .3 : .2), blow = (7 + 8 * beat + 6 * sway) * u; g.moveTo(edge, top); g.lineTo(edge - s * W, top); for (let i = 0; i <= 12; i++) { const k = i / 12; g.lineTo(edge - s * (W + blow * k * k * (1 + .3 * sin(t * 2 + k * 5))), top + (y - top + 3 * u) * k); } g.lineTo(edge, y + 3 * u); g.fill(); g.strokeStyle = C.sky + '99'; g.lineWidth = .7 * u; for (let f = 1; f < 5; f++) { g.beginPath(); for (let i = 0; i <= 12; i++) { const k = i / 12; g.lineTo(edge - s * (W + blow * k * k) * f / 5, top + (y - top + 2 * u) * k); } g.stroke(); } } g.fillStyle = C.ink; g.fillRect(w * .05, top - 2 * u, w * .9, 1.8 * u); return; }
    case 'crack': { g.strokeStyle = '#1f3a4c'; g.lineJoin = 'round'; const open = min(1, max(0, t) / S.song.seconds * 1.6 + .25); for (let k = 0; k < 6; k++) { g.lineWidth = (k ? .8 : 2.2 + 1.4 * beat) * u; g.beginPath(); let X = w * (.5 + .02 * k), Y = y + (h - y) * .06; g.moveTo(X, Y); const n = floor(22 * open); for (let i = 0; i < n; i++) { X += (hash(k * 40 + i) - .5 + (k ? (k % 2 ? .36 : -.36) : 0)) * 11 * u; Y += (h - y) * .029; g.lineTo(X, Y); } g.stroke(); } return; }
    case 'bird': return put(g, S, 'bird', x + sway * 5 * u, y - (16 + 4 * sin(t * .8)) * u, size, { tall: .82 + .22 * sin(t * 2.4) + .16 * beat });
    case 'balloon': return put(g, S, 'balloon', x + sway * 5 * u, y - (4 + 4 * sin(t * .7)) * u, size, { turn: sway * .05 });
    case 'moon': glow(g, x, y - 44 * u, 60 * u, C.light, .3 + .2 * beat); return put(g, S, 'moon', x + sway * 2 * u, y - 24 * u, size, { wide: 1 + .02 * sin(t * 3) });
    case 'flake': g.save(); g.translate(x, y - 34 * u); g.rotate(t * .12); g.translate(-x, -(y - 34 * u)); put(g, S, 'flake', x, y - 34 * u + size / 2 * u, size * (1 + .05 * beat)); g.restore(); return;
    case 'seats': glow(g, x, y - 34 * u, 70 * u, C.light, .1 + .25 * beat); for (let r = 0; r < 3; r++) { g.globalAlpha = 1; put(g, S, 'seats', x + (r % 2 ? 6 : 0) * u, y + (14 + r * 17) * u, max(size, w / u) * (1.05 + .12 * r)); } box(g, 0, y + 46 * u, w, h, C.ink); return;
    case 'hoop': { g.fillStyle = C.ink; g.fillRect(x - 1.2 * u, y - 44 * u, 2.4 * u, 60 * u); put(g, S, 'hoop', x, y - 16 * u, size); const q = (t * .42) % 1, bx = x + (34 - 62 * q) * u, by = y - (12 + 150 * q * (1 - q) * 1.25) * u; disc(g, bx, by, 5 * u, C.warm); g.strokeStyle = C.ink; g.lineWidth = .7 * u; g.beginPath(); g.arc(bx, by, 5 * u, 0, TAU); g.moveTo(bx - 5 * u, by); g.lineTo(bx + 5 * u, by); g.stroke(); return; }
    case 'cat': return put(g, S, 'cat', w * .4, y - 1 * u, size, { tall: 1 + .02 * beat });
    case 'mask': case 'stamp': return put(g, S, S.thing, x, y + 6 * u, size, { turn: sway * (S.thing === 'mask' ? .07 : .02) + .05 * beat });
    case 'head': return put(g, S, 'head', w * .34, y + 5 * u, size);
    case 'arcade': glow(g, x, foot - size * .6 * u, 52 * u, C.light, .25 + .4 * beat); return put(g, S, 'arcade', x, foot, size);
    default: put(g, S, S.thing, x, foot, size);
  }
}
/** The notes themselves. Falling things leave the sky a moment early and arrive on the note. */
function notes(g, S, t) {
  const { w, h, u, C, floorAt: y, fall } = S, early = { rain: .8, snow: 3, petal: 2.6, leaf: 2.6 }[fall] || 0, late = { rain: 1.1, snow: 1.4, petal: 1.2, leaf: 1.2, spark: 1.9, star: 2.2, bubble: 3 }[fall];
  let i = 0, b = S.notes.length; while (i < b) { const m = (i + b) >> 1; S.notes[m].a < t - late - 1 ? i = m + 1 : b = m; }
  for (; i < S.notes.length && S.notes[i].a < t + early; i++) {
    const n = S.notes[i], since = t - n.a, big = n.first ? 1 : .5, color = C.pale && !S.photo ? (n.first ? '#fffdf2' : fall === 'rain' ? C.ink : fall === 'leaf' ? '#a8643c' : C.warm) : n.color, x = w * n.x + (n.r - .5) * 5 * u, land = y + (h - y) * (.1 + .62 * n.r);
    if (!n.first && n.r > .62) continue;                                          // a full band would hide its own tune
    if (fall === 'star') { const k = max(0, 1 - max(0, since - (n.b - n.a)) / 1.2), Y = S.place === 'window' ? y - (12 + 52 * hash(n.a * 9)) * u : h * .16 + (y - h * .26) * hash(n.a * 9), r = (1 + .9 * big) * u; if (since < 0 || !k) continue; glow(g, x, Y, 7 * r * k, color, .5 * k); g.globalAlpha = k; disc(g, x, Y, r * (.6 + .4 * k), color); g.globalAlpha = 1; continue; }
    if (fall === 'spark' || fall === 'bubble') { if (since < 0) continue; const k = since / late, bubble = fall === 'bubble', from = bubble ? y + 10 * u : y + (h - y) * .1, X = (bubble ? x : w / 2 + (x - w / 2) * (.18 + .95 * k)) + sin(since * 3 + n.r * 9) * 2.6 * u, Y = from - (bubble ? 74 : 92) * u * (1 - (1 - k) ** 2); if (k > 1) continue; g.globalAlpha = 1 - k * k; if (bubble) { g.strokeStyle = color; g.lineWidth = .7 * u; g.beginPath(); g.arc(X, Y, (1.4 + 3 * big) * u * (.6 + .5 * k), 0, TAU); g.stroke(); } else { glow(g, X, Y, 5 * big * u, color, .5 * (1 - k)); g.globalAlpha = 1 - k; disc(g, X, Y, (.6 + 1.1 * big) * u * (1 - .5 * k), color); } g.globalAlpha = 1; continue; }
    if (since < 0) {
      const k = 1 + since / early, Y = land * (fall === 'rain' ? k * k * .4 + k * .6 : k), drift = fall === 'rain' ? 0 : sin(since * 2.2 + n.r * 20) * 5 * u * (1 - k);
      if (fall === 'rain') { g.strokeStyle = color; g.globalAlpha = .75; g.lineCap = 'round'; g.lineWidth = (.35 + .5 * big) * u; g.beginPath(); g.moveTo(x, Y - (3 + 5 * big) * u); g.lineTo(x, Y); g.stroke(); g.globalAlpha = 1; }
      else if (fall === 'snow') disc(g, x + drift, Y, (.5 + 1.1 * big) * u, S.photo || Y < y ? (n.first ? '#fff' : '#cfdde6') : '#8fa9ba');
      else { g.save(); g.translate(x + drift, Y); g.rotate(since * 2 + n.r * 6); g.scale(1, .45 + .4 * abs(sin(since * 3 + n.r * 4))); g.fillStyle = color; g.beginPath(); const r = (1 + 1.5 * big) * u; if (fall === 'petal') g.ellipse(0, 0, r, r * .66, 0, 0, TAU); else { g.moveTo(-r * 1.2, 0); g.quadraticCurveTo(0, -r * 1.1, r * 1.2, 0); g.quadraticCurveTo(0, r * 1.1, -r * 1.2, 0); } g.fill(); g.restore(); }
    } else if (since < late) {
      const k = since / late, r = (fall === 'rain' ? 3 + 13 * k ** .6 : 2 + 5 * k ** .6) * (.5 + .5 * big) * u * min(2, .8 + (n.b - n.a)); g.globalAlpha = (1 - k) * (n.first ? .95 : .5); g.strokeStyle = fall === 'snow' && !S.photo ? '#7f9bb0' : color; g.lineWidth = (.3 + .7 * big * (1 - k)) * u; g.beginPath(); g.ellipse(x, land, r, r * .3, 0, 0, TAU); g.stroke(); if (fall === 'rain' && n.first) { g.beginPath(); g.ellipse(x, land, r * .5, r * .15, 0, 0, TAU); g.stroke(); } g.globalAlpha = 1;
    }
  }
}
const wrap = (g, text, width) => { const rows = ['']; for (const word of text.split(/\s+/)) { const now = rows.at(-1), next = now ? now + ' ' + word : word; if (now && g.measureText(next).width > width) rows.push(word); else rows[rows.length - 1] = next; } return rows; };
/** One frame, t seconds into the song. says = the visitor's line, credit = the small print that has to travel with the song. */
export function draw(g, S, t, { says, title, credit }) {
  const { w, h, u, C } = S;
  if (S.photo) { const z = 1 + .05 * min(1, max(0, t) / S.song.seconds); g.setTransform(z, 0, 0, z, w * (1 - z) / 2, h * (1 - z) / 2); g.drawImage(S.back, 0, 0); g.setTransform(1, 0, 0, 1, 0, 0); } else { g.drawImage(S.back, 0, 0); if (S.fall !== 'star' && S.fall !== 'spark') { thing(g, S, t); notes(g, S, t); } else { notes(g, S, t); thing(g, S, t); } }
  if (S.photo) notes(g, S, t);
  const dark = C.pale && !S.photo ? C.ink : '#fdfbef', side = .5; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillStyle = dark;
  let size = (h > w ? 11 : 9.4) * u; g.font = `400 ${size}px "Nanum Pen Script", cursive`;
  let rows = wrap(g, says, w * .86); if (rows.length > 2) { size *= .74; g.font = `400 ${size}px "Nanum Pen Script", cursive`; rows = wrap(g, says, w * .88).slice(0, 3); }
  let Y = (h > w ? h * .1 : 7 * u + size * .4) + size * .3; for (const r of rows) { g.fillText(r, w * side, Y); Y += size * .98; }
  if (title && title !== says) { g.font = `400 ${4.2 * u}px "Black Han Sans", sans-serif`; g.fillText(title, w * side, Y - size * .98 + 6.8 * u); }
  const small = (h > w ? 2.75 : 2.3) * u; g.font = `500 ${small}px "IBM Plex Sans KR", sans-serif`; const lines = credit.flatMap(c => wrap(g, c, w * .92)), foot = h - (h > w ? 5 : 2.6) * u - (lines.length - 1) * small * 1.42;
  const light = S.photo || C.ground !== '#dbe5ea' && S.place !== 'clouds' && !(S.place === 'window' && C.pale); g.fillStyle = light ? '#fdfbefd9' : '#14202dd9'; lines.forEach((l, i) => g.fillText(l, w / 2, foot + i * small * 1.42));
}
