// A hummed tune becomes part of a finished song. read() turns the voice into notes, lay() finds where in the song they fit and which key they need,
// and withScore() / withMidi() put them in the lead instrument's place. The voice itself is never kept, sent or played: only its notes are.
const { abs, min, max, round, floor, ceil, sqrt, log2, atan2, sin, cos, PI } = Math;
const middle = a => [...a].sort((x, y) => x - y)[a.length >> 1];
export const RATE = 11025, LONGEST = 15;

/* ---------- voice → notes ---------- */
/** YIN: how high the voice is, once every 12 ms, as a MIDI number with decimals; NaN where nobody sings. x is mono at 11025 Hz. */
export function pitches(x) {
  const hop = 128, size = 440, near = 9, far = 157, high = [], loud = [], d = new Float32Array(far + 2);
  for (let s = 0; s + size + far + 1 < x.length; s += hop) {
    let power = 0, sum = 0, lag = 0;
    for (let i = 0; i < size; i++) power += x[s + i] ** 2;
    loud.push(sqrt(power / size));
    d[0] = 1;
    for (let t = 1; t <= far + 1; t++) { let v = 0; for (let i = 0; i < size; i++) { const e = x[s + i] - x[s + i + t]; v += e * e; } sum += v; d[t] = sum ? v * t / sum : 1; }
    for (let t = near; t <= far && !lag; t++) if (d[t] < .15) { while (t < far && d[t + 1] < d[t]) t++; lag = t; }
    if (!lag) { for (let t = lag = near; t <= far; t++) if (d[t] < d[lag]) lag = t; if (d[lag] > .3) { high.push(NaN); continue; } }
    const a = d[lag - 1], b = d[lag], c = d[lag + 1], fine = lag + (a - c) / (2 * (a - 2 * b + c) || 1);
    high.push(69 + 12 * log2(RATE / fine / 440));
  }
  const top = [...loud].sort((a, b) => a - b)[floor(loud.length * .9)] || 0;
  return { high: high.map((v, i) => loud[i] < max(top * .08, .0015) ? NaN : v), loud, step: hop / RATE };
}
/** The notes in someone's humming: [{at, to, key}] in seconds. A note ends at a breath, at a new pitch, or where the voice dips and comes back ("la la"). */
export function read(x) {
  const { high, loud, step } = pitches(x), n = high.length, smooth = high.map((v, i) => { const w = high.slice(max(0, i - 4), i + 5).filter(p => p === p); return v === v && w.length > 2 ? middle(w) : NaN; });
  const dip = i => { if (loud[i] > min(...loud.slice(max(0, i - 4), i + 5))) return false; const l = max(...loud.slice(max(0, i - 11), i + 1)), r = max(...loud.slice(i, i + 12)); return loud[i] < .5 * min(l, r); };
  let notes = [], now = null, away = 0;
  const close = i => { if (now) notes.push({ from: now.from, end: i, high: middle(now.all) }); now = null; away = 0; };
  for (let i = 0; i < n; i++) {
    const v = smooth[i];
    if (v !== v) { if (now && (i + 2 >= n || smooth[i + 1] !== smooth[i + 1])) close(i); continue; }
    if (now && dip(i)) close(i);
    if (!now) { now = { from: i, all: [v] }; continue; }
    if (abs(v - middle(now.all.slice(-24))) > .7) { if (++away >= 5) { const start = i - away + 1; close(start); now = { from: start, all: smooth.slice(start, i + 1) }; } } else { away = 0; now.all.push(v); }
  }
  close(n);
  // A slide between two notes leaves a short piece in the middle: it goes to the note it slides into.
  notes = notes.flatMap((a, i) => { const next = notes[i + 1]; if (a.end - a.from >= 8) return [a]; if (next && next.from - a.end <= 1) next.from = a.from; return []; });
  if (!notes.length) return [];
  const brief = min(21, .6 * middle(notes.map(a => a.end - a.from)));
  for (let i = 1; i + 1 < notes.length;) {
    const [a, b, c] = notes.slice(i - 1), tied = c.from - b.end <= 1, between = (b.high - a.high) * (c.high - b.high) > 0 && abs(b.high - c.high) > .3;
    if (tied && between && b.end - b.from < brief) { c.from = b.from; notes.splice(i, 1); } else i++;
  }
  // Nobody hums exactly at A = 440: find how far this voice sits from the piano's keys, then round.
  const turn = f => notes.reduce((s, a) => s + (a.end - a.from) * f(2 * PI * a.high), 0), off = atan2(turn(sin), turn(cos)) / (2 * PI);
  const out = [];
  for (const a of notes) {
    const key = round(a.high - off), last = out.at(-1);
    if (last && last.key === key && a.from - last.end <= 1 && !dip(a.from)) last.end = a.end; else out.push({ ...a, key });
  }
  return out.map(a => ({ at: a.from * step, to: a.end * step, key: a.key }));
}

/* ---------- the song's clock and its lead ---------- */
const word = (m, p) => (m[p] << 24 | m[p + 1] << 16 | m[p + 2] << 8 | m[p + 3]) >>> 0;
export const long = v => { const out = [v & 127]; while (v >>= 7) out.unshift(v & 127 | 128); return out; };
/** Every event of every track of a MIDI file, at its tick. */
export function open(bytes) {
  const m = new Uint8Array(bytes), tracks = [];
  for (let p = 14; p + 8 <= m.length;) {
    const end = p + 8 + word(m, p + 4), events = []; let q = p + 8, tick = 0, status = 0;
    while (q < end) {
      let v = 0, c; do { c = m[q++]; v = v << 7 | c & 127; } while (c & 128);
      tick += v; if (m[q] & 128) status = m[q++];
      const start = q;
      if (status >= 240) { if (status === 255) q++; let size = 0; do { c = m[q++]; size = size << 7 | c & 127; } while (c & 128); q += size; } else q += status >> 5 === 6 ? 1 : 2;
      events.push({ tick, data: [status, ...m.subarray(start, q)] });
    }
    tracks.push({ events, from: p, end }); p = end;
  }
  return { m, tracks, beat: m[12] << 8 | m[13] };
}
/** beats ↔ seconds, by the tempo marks of the MIDI file. */
export function clock({ tracks, beat }) {
  const marks = tracks.flatMap(t => t.events).filter(e => e.data[0] === 255 && e.data[1] === 81).map(e => ({ beat: e.tick / beat, pace: (e.data[3] << 16 | e.data[4] << 8 | e.data[5]) / 1e6 })).sort((a, b) => a.beat - b.beat);
  let at = 0; marks.forEach((k, i) => { if (i) at += (k.beat - marks[i - 1].beat) * marks[i - 1].pace; k.at = at; });
  const last = (key, v) => { let i = 0; while (i + 1 < marks.length && marks[i + 1][key] <= v + 1e-9) i++; return marks[i]; };
  return { second: b => { const k = last('beat', b); return k.at + (b - k.beat) * k.pace; }, beat: s => { const k = last('at', s); return k.beat + (s - k.at) / k.pace; } };
}
export const quads = part => { const out = []; for (let i = 0; i < part.notes.length; i += 4) out.push(part.notes.slice(i, i + 4)); return out; };
const FAMILY = { violin: ['violin'], cello: ['cellos'], flute: ['flute'], guitar: ['guitar-clean', 'guitar-steel'], piano: ['piano'], harp: ['harp'] };
/** The part that carries the tune: of the song's leading instrument, high, and one note at a time. */
export function leadOf(song, star = song.case?.star) {
  const named = song.tracks.findIndex(t => t.name === song.hero);
  if (named >= 0) return named;
  const mine = song.tracks.map((t, i) => ({ t, i })).filter(({ t }) => FAMILY[star]?.includes(t.instrument)), most = max(...mine.map(({ t }) => t.notes.length)), all = mine.length ? mine.filter(({ t }) => t.notes.length > .25 * most) : song.tracks.map((t, i) => ({ t, i })).filter(({ t }) => !/drums|bass/.test(t.instrument));
  const worth = ({ t }) => { const n = t.notes, alone = n.filter((a, k) => !n[k + 1] || n[k + 1][0] - a[0] > .03).length / n.length, held = n.reduce((s, a) => s + a[1] - a[0], 0) / song.seconds; return n.reduce((s, a) => s + a[2], 0) / n.length + 14 * alone + 12 * min(1, held); };
  return all.reduce((a, b) => worth(b) > worth(a) ? b : a).i;
}

/** For each track of the song, the parts of the score that play it, the main one first: a string player has one part for long bows and one for short ("vc", "vc short"). */
export const handsOf = (song, score) => song.tracks.map(({ name }) => score.parts.map((p, i) => i).filter(i => score.parts[i].name === name || score.parts[i].name.startsWith(name + ' ')).sort((a, b) => (score.parts[b].name === name) - (score.parts[a].name === name)));

/* ---------- notes → a place in the song ---------- */
/** Hummed time is loose: the grid that the starts of the notes agree with best, near the song's own pace. Gives [{cell, long, key}] and the grid step in beats. */
function onGrid(notes, pace) {
  let best = null;
  for (const step of [.25, .5, 1, 2]) {
    const cell = step * pace;                      // seconds in the song
    if (cell < .11 || cell > .4) continue;
    for (let stretch = .7; stretch <= 1.45; stretch *= 1.01) {
      const q = cell / stretch, cells = [0]; let ref = notes[0].at, was = 0, off = 0;
      for (let i = 1; i < notes.length; i++) { const p = was + (notes[i].at - ref) / q, c = max(was + 1, round(p)); off += min(.5, abs(p - c)) ** 2; ref = notes[i].at - .5 * (p - c) * q; was = c; cells.push(c); }
      const cost = sqrt(off / max(1, notes.length - 1)) + .3 * abs(log2(stretch)) + .04 * (cell < .16);
      if (!best || cost < best.cost) best = { cost, step, q, cells };
    }
  }
  const { q, cells, step } = best;
  return { step, tune: notes.map((a, i) => { const held = max(1, round((a.to - a.at) / q)), room = i + 1 < notes.length ? cells[i + 1] - cells[i] : 0; return { cell: cells[i], long: room && (a.to - a.at) / q > room * .6 ? room : room ? min(room, held) : held, key: a.key }; }) };
}
/** heard = read(), score = play.json, song = song.json, mid = song.mid. Where the tune goes: for each section where the lead plays, every key and every
 *  starting point in the bar is tried against the notes the other instruments play there, and the two best sections are kept. */
export function lay(heard, score, song, mid, star) {
  const time = clock(open(mid)), lead = leadOf(song, star), hands = handsOf(song, score), notesOf = i => hands[i].flatMap(k => quads(score.parts[k])).sort((a, b) => a[0] - b[0]), part = score.parts[hands[lead][0]], own = notesOf(lead), pace = 60 / score.bpm, meter = song.meter || 4;
  const local = s => (time.second(time.beat(s.at) + meter) - s.at) / meter;
  const { step, tune } = onGrid(heard, middle(song.sections.map(local)) || pace), size = tune.at(-1).cell + tune.at(-1).long, bar = max(1, round(meter / step));
  const others = hands.map((h, i) => ({ p: score.parts[h[0]], i, notes: i === lead || score.parts[h[0]].drums ? [] : notesOf(i) })), starts = score.parts.flatMap(p => quads(p).map(n => n[0])).sort((a, b) => a - b);
  const home = own.reduce((s, n) => s + n[2], 0) / own.length, found = [];
  for (const [i, begin] of song.sections.entries()) {
    // a tune longer than the section runs on into the next one
    const from = round(time.beat(begin.at)), reach = to => floor((time.beat(to) - from) / step + .1), s = { ...begin, to: (song.sections.slice(i).find(x => reach(x.to) >= ceil(size / bar - .01) * bar) || begin).to }, room = reach(s.to), led = own.filter(n => n[0] < s.to && n[0] + n[1] > s.at);
    if (led.reduce((t, n) => t + min(s.to, n[0] + n[1]) - max(s.at, n[0]), 0) < .3 * (s.to - s.at)) continue;
    const cells = min(room, 2 * (size + 2 * bar)), sounding = [...Array(cells)].map(() => new Float32Array(12)), scale = new Float32Array(12);
    for (const { p, notes } of [...others, { p: part, notes: own }]) for (const n of notes) {
      const a = (time.beat(n[0]) - from) / step, b = (time.beat(n[0] + n[1]) - from) / step, pc = (n[2] % 12 + 12) % 12;
      if (b <= 0 || n[0] >= s.to) continue;
      scale[pc] += min(b, room) - max(a, 0);
      if (p !== part) for (let c = max(0, floor(a)); c < min(cells, ceil(b)); c++) sounding[c][pc] += (min(b, c + 1) - max(a, c)) * (n[2] < 52 ? 1.4 : 1);
    }
    const seven = new Set([...scale.keys()].sort((a, b) => scale[b] - scale[a]).slice(0, 7));
    /** How well a pitch sits on what the others play while it sounds: 1 = part of the chord, below 0 = rubs against it. */
    const sits = (pc, at, len) => { const w = new Float32Array(12); let top = .01; for (let c = at; c < min(cells, at + len); c++) for (let k = 0; k < 12; k++) top = max(top, w[k] += sounding[c][k]); return .7 * w[pc] / top - .6 * max(w[(pc + 1) % 12], w[(pc + 11) % 12]) / top + (seven.has(pc) ? .4 : -.8); };
    for (let first = 0; first < bar; first++) {
      const phrase = ceil((first + size) / bar - .01) * bar, times = min(2, floor(cells / phrase));
      if (!times) continue;
      for (let up = 0; up < 12; up++) {
        let fit = 0, all = 0;
        for (let r = 0; r < times; r++) for (const n of tune) { const c = first + n.cell, w = sqrt(n.long); fit += w * (sits((n.key + up + 120) % 12, r * phrase + c, n.long) + (c % bar === 0 ? .25 : c * step % 1 === 0 ? .1 : 0)); all += w; }
        found.push({ s: begin, from, first, phrase, times, up, seven, sits, worth: fit / all - (first ? .12 : 0) - .1 * s.at / song.seconds });
      }
    }
  }
  if (!found.length) return null;
  found.sort((a, b) => b.worth - a.worth);
  const one = found[0], two = found.find(f => f.s !== one.s && f.up === one.up) || found.find(f => f.s !== one.s), picked = [one, two].filter(Boolean).sort((a, b) => a.from - b.from);
  const lo = min(...part.zones.map(z => z[1])) - 3, hi = max(...part.zones.map(z => z[1])) + 3, notes = [], cuts = [], bent = new Set();
  for (const f of picked) {
    const mean = tune.reduce((s, n) => s + n.key * n.long, 0) / tune.reduce((s, n) => s + n.long, 0) + f.up, octave = 12 * round((home - mean) / 12);
    for (let r = 0; r < f.times; r++) tune.forEach((n, i) => {
      const at = r * f.phrase + f.first + n.cell, was = n.key + f.up + octave, good = k => f.sits((k % 12 + 12) % 12, at, n.long), near = [was - 1, was + 1, was - 2, was + 2].filter(k => f.seven.has((k % 12 + 12) % 12));
      let key = was;                               // a note that rubs against the chord, when it is outside the scale or long, moves to its neighbour
      if (!f.seven.has((was % 12 + 12) % 12)) { if (good(was) < -.8) key = near.filter(k => abs(k - was) === 1).sort((a, b) => good(b) - good(a))[0] ?? was; }
      else if (n.long * step * pace >= .5 && good(was) < 0) key = near.filter(k => good(k) > .3).sort((a, b) => abs(a - was) - abs(b - was) || good(b) - good(a))[0] ?? was;
      if (key !== was) bent.add(i);
      while (key < lo) key += 12; while (key > hi) key -= 12;
      let a = time.second(f.from + at * step); const b = time.second(f.from + (at + n.long) * step), close = starts.filter(t => abs(t - a) < .2 * step * pace).sort((x, y) => abs(x - a) - abs(y - a))[0];
      if (close !== undefined) a = close;          // sit exactly where the band plays, swing included
      notes.push([a, max(.06, (b - a) * .96), key]);
    });
    cuts.push([time.second(f.from) - .02, time.second(f.from + f.times * f.phrase * step) - .02]);
  }
  // Instruments that double the old tune there step back with it.
  const cut = t => cuts.some(([a, b]) => t >= a && t < b), old = own.filter(n => cut(n[0]));
  const doubles = others.filter(o => { const here = o.notes.filter(n => cut(n[0])); return here.length > 3 && here.filter(n => old.some(m => abs(m[0] - n[0]) < .04 && (m[2] - n[2]) % 12 === 0)).length > .6 * here.length; }).map(o => o.i);
  return { lead, doubles, hands, cuts, notes, count: tune.length, moved: bent.size, places: picked.map(f => ({ at: f.s.at, name: f.s.name })), fit: one.worth };
}

/* ---------- the song with the tune in it ---------- */
const cutter = laid => t => laid.cuts.some(([a, b]) => t >= a && t < b);
export function withScore(score, laid) {
  const cut = cutter(laid), stepsBack = new Set([laid.lead, ...laid.doubles].flatMap(i => laid.hands[i])), main = laid.hands[laid.lead][0];
  return { ...score, parts: score.parts.map((p, i) => {
    if (!stepsBack.has(i)) return p;
    const kept = [], bends = [], old = quads(p), force = at => middle(old.filter(n => laid.cuts.some(([a, b]) => at >= a && at < b && n[0] >= a && n[0] < b)).map(n => n[3])) ?? middle(old.map(n => n[3])),       // as strong as the notes it replaces
      sway = middle((p.bends || []).map(b => b[5] || 0).filter(Boolean)) || 0;
    old.forEach((n, k) => { if (cut(n[0])) return; const next = laid.cuts.find(([a]) => n[0] < a && n[0] + n[1] > a); for (const b of p.bends || []) if (b[0] === k) bends.push([kept.length, ...b.slice(1)]); kept.push(next ? [n[0], next[0] - n[0], n[2], n[3]] : n); });
    if (i === main) for (const [a, long, key] of laid.notes) { if (sway && long > .5) bends.push([kept.length, 0, 0, 0, 0, sway]); kept.push([a, long, key, force(a)]); }
    return { ...p, notes: kept.flat(), bends };
  }) };
}
export function withMidi(bytes, laid) {
  const file = open(bytes), time = clock(file), cut = cutter(laid), named = file.tracks.filter(t => t.events.some(e => e.data[0] >> 4 === 9)), out = [file.m.slice(0, 14)];
  for (const t of file.tracks) {
    const i = named.indexOf(t);
    if (i !== laid.lead && !laid.doubles.includes(i)) { out.push(file.m.slice(t.from, t.end)); continue; }
    const second = e => time.second(e.tick / file.beat), on = e => e.data[0] >> 4 === 9 && e.data[2] > 0, first = t.events.find(on), ch = first.data[0] & 15, dropped = {}, events = [];
    for (const e of t.events) {
      const kind = e.data[0] >> 4, key = e.data[1];
      if (on(e) && cut(second(e))) { dropped[key] = (dropped[key] || 0) + 1; continue; }
      if ((kind === 8 || kind === 9 && !e.data[2]) && dropped[key]) { dropped[key]--; continue; }
      if (kind === 14 && cut(second(e))) continue;
      events.push(e);
    }
    if (i === laid.lead) {
      const tick = s => max(0, round(time.beat(s) * file.beat)), hit = middle(t.events.filter(on).map(e => e.data[2]));
      for (const [a] of laid.cuts) events.push({ tick: tick(a), data: [224 | ch, 0, 64] });
      for (const [a, len, key] of laid.notes) events.push({ tick: tick(a), data: [144 | ch, key, hit] }, { tick: tick(a + len), data: [128 | ch, key, 0] });
    }
    const last = e => e.data[0] === 255 && e.data[1] === 47, rank = e => e.data[0] >> 4 === 9 && e.data[2] ? 1 : 0, end = events.find(last), body = events.filter(e => e !== end).sort((a, b) => a.tick - b.tick || rank(a) - rank(b));
    if (end) body.push({ ...end, tick: max(end.tick, body.at(-1).tick) });
    let was = 0; const data = body.flatMap(e => { const d = [...long(e.tick - was), ...e.data]; was = e.tick; return d; });
    out.push(Uint8Array.from([77, 84, 114, 107, data.length >>> 24, data.length >> 16 & 255, data.length >> 8 & 255, data.length & 255, ...data]));
  }
  const all = new Uint8Array(out.reduce((s, b) => s + b.length, 0)); let p = 0; for (const b of out) { all.set(b, p); p += b.length; }
  return all.buffer;
}
/** For the picture: the lead without its old notes there, and the hummed notes in a colour of their own, on top. */
export function withSong(song, laid) {
  const cut = cutter(laid);
  return { ...song, tracks: [{ name: 'hum', instrument: 'hum', notes: laid.notes.map(([a, long, key]) => [a, a + long, key]) }, ...song.tracks.map((t, i) => i === laid.lead || laid.doubles.includes(i) ? { ...t, notes: t.notes.filter(n => !cut(n[0])) } : t)] };
}

/* ---------- words and an example ---------- */
const DO = '도 도♯ 레 미♭ 미 파 파♯ 솔 라♭ 라 시♭ 시'.split(' ');
/** The notes by name, so the hummer can see whether they were read right. The scale that holds most of them gives "do". */
export function sung(heard) {
  const major = [0, 2, 4, 5, 7, 9, 11], w = t => heard.reduce((s, n) => { const d = ((n.key - t) % 12 + 12) % 12; return s + (n.to - n.at) * (major.includes(d) ? 1 + .3 * (d === 0) + .15 * (d === 7) : -1); }, 0), tonic = [...Array(12).keys()].reduce((a, b) => w(b) > w(a) ? b : a);
  return heard.map(n => DO[((n.key - tonic) % 12 + 12) % 12]);
}
/** "Twinkle, twinkle" (a French folk tune of the 18th century): for trying this without a microphone. */
export const EXAMPLE = [0, 0, 7, 7, 9, 9, 7, 5, 5, 4, 4, 2, 2, 0].map((k, i) => { const at = (i + (i > 6)) * .5; return { at, to: at + (i % 7 === 6 ? .95 : .45), key: 67 + k }; });
