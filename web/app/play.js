// Plays a finished song again on the visitor's own device, at another tempo and in another key. No server, no AI, no stretching of the MP3:
// the notes are played anew with the same recorded instruments. The arithmetic follows the notewright engine (zones, mixer, amp, reverb, limiter).
// score = songs/<id>/play.json, sounds = the recordings it names as Float32Array at 44.1 kHz. render() is plain JavaScript, so Node can check it too.
const RATE = 44100, TAIL = 2.5, { exp, tanh, sin, cos, sqrt, abs, min, max, PI } = Math;
const db = x => 10 ** (x / 20);

/** speed 1.1 = ten percent faster; shift = semitones (drums stay). step(0..1) reports progress. Returns [left, right]. */
export function render(score, sounds, { speed = 1, shift = 0, step = () => {} } = {}) {
  const n = Math.ceil((score.seconds / speed + TAIL) * RATE), pair = () => [new Float32Array(n), new Float32Array(n)];
  const out = pair(), buses = Object.fromEntries(Object.keys(score.buses).map(b => [b, pair()])), keys = {};
  const keyed = Object.values(score.buses).map(e => e.SidechainTrack).filter(Boolean);
  const [left, right] = pair();
  score.parts.forEach((part, i) => {
    if (!part.notes.length || part.mute && !keyed.includes(part.name)) return step((i + 1) / (score.parts.length + 2));
    left.fill(0); right.fill(0);
    voices(part, sounds, left, speed, part.drums ? 0 : shift);
    if (part.volume) fade(part.volume, left, speed);
    const l = part.pan > 0 ? 1 - part.pan : 1, r = part.pan < 0 ? 1 + part.pan : 1;
    for (let k = 0; k < n; k++) { right[k] = left[k] * r; left[k] *= l; }
    if (keyed.includes(part.name)) { const key = keys[part.name] ??= new Float32Array(n); for (let k = 0; k < n; k++) key[k] = max(key[k], abs(left[k]), abs(right[k])); }
    if (part.mute) return;                       // taken out by the visitor, but others still duck under its beat
    chain(part.effects, left, right, speed);
    if (part.extra) { const was = power(left, right); chain(part.extra, left, right, speed); const g = sqrt(was / (power(left, right) || 1)); for (let k = 0; k < n; k++) { left[k] *= g; right[k] *= g; } }       // the visitor's effect, no louder than before
    add(buses[part.output] || out, left, right, 1);
    for (const [bus, gain] of Object.entries(part.sends || {})) add(buses[bus], left, right, gain);
    step((i + 1) / (score.parts.length + 2));
  });
  for (const [name, [l, r]] of Object.entries(buses)) { const e = score.buses[name]; chain(e, l, r, speed, keys[e.SidechainTrack]); add(out, l, r, 1); }
  limit(...out, db(score.limiterDb));
  step(1);
  return out;
}

const add = ([a, b], l, r, gain) => { for (let k = 0; k < l.length; k++) { a[k] += l[k] * gain; b[k] += r[k] * gain; } };

const power = (l, r) => { let s = 0; for (let k = 0; k < l.length; k += 3) s += l[k] * l[k] + r[k] * r[k]; return s; };

/** Every note plays the recording nearest to its key, retuned by reading it faster or slower. part.pick names the recording note by note instead (the visitor's pieces); one without a key of its own plays as it was recorded. */
function voices(part, sounds, out, speed, shift) {
  const { notes, zones } = part, bends = new Map((part.bends || []).map(b => [b[0], b]));
  for (let i = 0; i < notes.length; i += 4) {
    const key = notes[i + 2] + shift, zone = zones[part.pick?.[i / 4] ?? -1] || zones.find(z => key >= z[2] && key <= z[3]) || zones.reduce((a, b) => abs(b[1] - key) < abs(a[1] - key) ? b : a);
    const wave = sounds[zone[0]], last = wave.length - 1, gain = part.gain * notes[i + 3] * zone[4], rate = zone[1] === null ? 1 : 2 ** ((key - zone[1]) / 12), bend = bends.get(i / 4);
    const start = Math.round(notes[i] / speed * RATE), hold = notes[i + 1] / speed * RATE, attack = part.attack * RATE, release = part.release * RATE, end = min(out.length - start, Math.ceil(hold + release));
    let at = 0;
    for (let k = 0; k < end; k++) {
      const j = at | 0;
      if (j >= last) break;
      const f = at - j, level = (k < attack ? k / attack : 1) * (k > hold ? max(0, 1 - (k - hold) / release) : 1) * min(1, (last - at) / (RATE * .005));
      out[start + k] += (wave[j] * (1 - f) + wave[j + 1] * f) * level * gain;
      at += bend ? rate * bent(bend, k / RATE, speed, part.vibratoRate || 5.5) : rate;
    }
  }
}
function bent([, from, to, start, end, vibrato], t, speed, rate) {
  const u = end > start ? min(1, max(0, (t * speed - start) / (end - start))) : t * speed >= start ? 1 : 0;
  return 2 ** ((from + (to - from) * u * u * (3 - 2 * u) + (vibrato ? vibrato * sin(2 * PI * rate * t) * min(1, t / .15) : 0)) / 12);
}
/** Volume drawn over the song: [second, dB, curve to the next point (0 line, 1 step, 2 smooth)]. */
function fade(points, x, speed) {
  for (let k = 0, i = -1, gain = 1; k < x.length; k++) {
    if (k % 32 === 0) {
      const t = k / RATE * speed;
      while (i + 1 < points.length && points[i + 1][0] <= t) i++;
      const a = points[max(0, i)], b = points[i + 1];
      let u = i < 0 || !b || a[2] === 1 ? 0 : (t - a[0]) / (b[0] - a[0]);
      if (a[2] === 2) u = u * u * (3 - 2 * u);
      gain = db(a[1] + (u ? (b[1] - a[1]) * u : 0));
    }
    x[k] *= gain;
  }
}

/* ---------- the effects of one track or one shared room, in the engine's order ---------- */
function chain(e = {}, l, r, speed, key) {
  const both = f => { f(l); f(r); };
  if (e.HighPassHz) both(x => { const a = exp(-2 * PI * e.HighPassHz / RATE); let y = 0, was = 0; for (let k = 0; k < x.length; k++) { y = a * (y + x[k] - was); was = x[k]; x[k] = y; } });
  if (e.LowPassHz) both(x => { const a = 1 - exp(-2 * PI * e.LowPassHz / RATE); let y = 0; for (let k = 0; k < x.length; k++) x[k] = y += a * (x[k] - y); });
  if (e.Compressor) press(e, l, r, key);
  if (e.EchoWet) both(x => echo(x, e.EchoLine || [[0, e.EchoSeconds ?? .25]], speed, e.EchoFeedback ?? .3, e.EchoWet));
  if (e.OutputDb) both(x => { const g = db(e.OutputDb); for (let k = 0; k < x.length; k++) x[k] *= g; });
  if (e.Drive) both(x => drive(x, e));
  if (e.Amp) both(x => amp(x, e));
  if (e.Cabinet) both(x => cabinet(x, e));
  if (e.Eq) both(x => { low(x, e.EqLowHz ?? 120, e.EqLowDb || 0); peak(x, e.EqMidHz ?? 1000, e.EqMidDb || 0, e.EqMidQ ?? 1); high(x, e.EqHighHz ?? 6000, e.EqHighDb || 0); });
  if (e.Chorus) { chorus(l, e, 0); chorus(r, e, PI / 2); }
  if (e.Reverb) reverb(l, r, e);
}
function press(e, l, r, key) {
  const up = exp(-1000 / (RATE * (e.AttackMs ?? 10))), down = exp(-1000 / (RATE * (e.ReleaseMs ?? 150))), top = db(e.ThresholdDb ?? -12), power = 1 / (e.Ratio ?? 4) - 1;
  for (let k = 0, env = 0; k < l.length; k++) {
    const p = key ? key[k] : max(abs(l[k]), abs(r[k])), c = p > env ? up : down;
    env = c * env + (1 - c) * p;
    if (env > top) { const g = (env / top) ** power; l[k] *= g; r[k] *= g; }
  }
}
/** times = [second, delay in seconds]: the echo keeps to the beat when the song slows down or hurries. */
function echo(x, times, speed, feedback, wet) {
  const size = Math.ceil(max(...times.map(t => t[1])) / speed * RATE) + 1, line = new Float32Array(size);
  for (let k = 0, at = 0, i = 0, delay = 0; k < x.length; k++) {
    if (k % 32 === 0) {
      const t = k / RATE * speed;
      while (i + 1 < times.length && times[i + 1][0] <= t) i++;
      const [a, now] = times[i], [b, next] = times[i + 1] || times[i];
      delay = (now + (b > a ? (next - now) * max(0, t - a) / (b - a) : 0)) / speed * RATE | 0;
    }
    const d = line[(at - delay + size) % size];
    line[at] = x[k] + d * feedback; x[k] = x[k] * (1 - wet) + d * wet; if (++at === size) at = 0;
  }
}
function drive(x, e) {
  const gain = db(e.DriveDb ?? 12), mix = e.DriveMix ?? 1, off = tanh(.35), shape = e.DriveMode === 3 ? v => (tanh(v + .35) - off) / (1 + off) : tanh;
  for (let k = 0; k < x.length; k++) x[k] = x[k] * (1 - mix) + shape(x[k] * gain) * mix;
}
/** A crunch amplifier: distorted at four times the rate, so the new overtones do not fold back as noise. */
function amp(x, e) {
  cut(x, e.AmpTightHz ?? 90, .7); peak(x, 900, 3, .8);
  const gain = db(e.AmpGainDb ?? 30), level = db(e.AmpLevelDb ?? -6), u1 = split(WIDE), u2 = split(NARROW), d2 = split(NARROW), d1 = split(WIDE), shape = v => (tanh(v + .25) - tanh(.25)) * 1.1;
  const half = v => { u2(v, v); const a = shape(u2.a), b = shape(u2.b); d2(b, a); return .5 * (d2.a + d2.b); };
  for (let k = 0; k < x.length; k++) { const v = x[k] * gain; u1(v, v); const a = half(u1.a), b = half(u1.b); d1(b, a); x[k] = .5 * (d1.a + d1.b) * level; }
  low(x, 100, e.AmpBassDb || 0); high(x, 3200, e.AmpTrebleDb || 0); peak(x, 4500, e.AmpPresenceDb || 0, .8);
}
const WIDE = [.04063346, .15050513, .30075706, .4607745, .60952431, .73850384, .84922381, .94974278], NARROW = [.07986643, .28382934, .54532365, .83441189];
/** Two all-pass paths: together a half-band filter, for doubling the rate and for halving it. */
function split(coef) {
  const s = new Float64Array(coef.length * 2), f = (even, odd) => {
    for (let i = 0; i < coef.length; i += 2) {
      const p = i * 2, a = (even - s[p + 1]) * coef[i] + s[p], b = (odd - s[p + 3]) * coef[i + 1] + s[p + 2];
      s[p] = even; s[p + 1] = a; s[p + 2] = odd; s[p + 3] = b; even = a; odd = b;
    }
    f.a = even; f.b = odd;
  };
  return f;
}
const CABINETS = {
  Closed4x12: x => { cut(x, 75, .9); cut(x, 60, .6); peak(x, 110, 3, 1.2); peak(x, 400, -3, 1); peak(x, 1800, 2.5, 1.4); peak(x, 2800, 4, 1.6); peak(x, 4200, -4, 2); pass(x, 5200, .7); pass(x, 5600, .55); },
  Open2x12: x => { cut(x, 90, .7); peak(x, 160, 1, 1); peak(x, 700, 1, .8); peak(x, 2200, 3, 1.2); peak(x, 3500, -2, 2); pass(x, 6000, .7); pass(x, 6500, .55); }
};
function cabinet(x, e) { const mix = e.CabinetMix ?? 1, wet = mix < 1 ? x.slice() : x; CABINETS[e.Cabinet](wet); if (mix < 1) for (let k = 0; k < x.length; k++) x[k] += (wet[k] - x[k]) * mix; }
function chorus(x, e, phase) {
  const mix = e.ChorusMix ?? .5, dry = x.slice(), centre = .012 * RATE, swing = .003 * RATE, w = 2 * PI * .8 / RATE;
  for (let k = 0; k < x.length; k++) { const p = k - centre - swing * sin(phase + w * k), j = Math.floor(p), f = p - j; x[k] = dry[k] * (1 - mix) + (j >= 0 ? dry[j] * (1 - f) + dry[j + 1] * f : 0) * mix; }
}
/** The room: eight damped echoes and four diffusers a side, the right side slightly longer. */
function reverb(l, r, e) {
  const n = l.length, feed = new Float32Array(n), delay = Math.floor((e.ReverbPreDelayMs || 0) / 1000 * RATE), size = (e.ReverbSize ?? .6) * .28 + .7, damp = (e.ReverbDamping ?? .5) * .4, mix = e.ReverbMix ?? .25;
  for (let k = delay; k < n; k++) feed[k] = (l[k - delay] + r[k - delay]) * .015;
  for (const [x, more] of [[l, 0], [r, 23]]) {
    const wet = new Float32Array(n);
    for (const t of [1116, 1188, 1277, 1356, 1422, 1491, 1557, 1617]) {
      const line = new Float32Array(t + more);
      for (let k = 0, at = 0, soft = 0; k < n; k++) { const y = line[at]; wet[k] += y; soft = y * (1 - damp) + soft * damp; if (abs(soft) < 1e-15) soft = 0; line[at] = feed[k] + soft * size; if (++at === line.length) at = 0; }
    }
    for (const t of [556, 441, 341, 225]) {
      const line = new Float32Array(t + more);
      for (let k = 0, at = 0; k < n; k++) { const y = line[at]; line[at] = wet[k] + y * .5; wet[k] = y - wet[k]; if (++at === line.length) at = 0; }
    }
    for (let k = 0; k < n; k++) x[k] = x[k] * (1 - mix) + wet[k] * 3 * mix;
  }
}
/** Loudness up to the song's level with the peaks held under -1 dB, looking 2 ms ahead. */
function limit(l, r, gain) {
  const n = l.length, ahead = Math.round(.002 * RATE), top = db(-1), back = exp(-1 / (RATE * .15)), need = new Float32Array(n + ahead).fill(1);
  for (let k = 0; k < n; k++) { l[k] *= gain; r[k] *= gain; const p = max(abs(l[k]), abs(r[k])); if (p > top) for (let j = max(0, k - ahead), g = top / p; j <= k; j++) if (g < need[j]) need[j] = g; }
  const line = new Float32Array(ahead).fill(1);
  for (let k = 0, sum = ahead, at = 0, g = 1; k < n; k++) {
    sum += need[k] - line[at]; line[at] = need[k]; if (++at === ahead) at = 0;
    const want = sum / ahead; g = want < g ? want : want + (g - want) * back;
    l[k] = max(-top, min(top, l[k] * g)); r[k] = max(-top, min(top, r[k] * g));
  }
}

/* ---------- two-pole filters ---------- */
function biquad(x, b0, b1, b2, a0, a1, a2) {
  b0 /= a0; b1 /= a0; b2 /= a0; a1 /= a0; a2 /= a0;
  for (let k = 0, s = 0, t = 0; k < x.length; k++) { const v = x[k], y = b0 * v + s; s = b1 * v - a1 * y + t; t = b2 * v - a2 * y; if (abs(s) < 1e-15) s = 0; if (abs(t) < 1e-15) t = 0; x[k] = y; }
}
const w = hz => 2 * PI * min(hz, RATE * .45) / RATE;
function cut(x, hz, q) { const c = cos(w(hz)), a = sin(w(hz)) / (2 * q); biquad(x, (1 + c) / 2, -1 - c, (1 + c) / 2, 1 + a, -2 * c, 1 - a); }
function pass(x, hz, q) { const c = cos(w(hz)), a = sin(w(hz)) / (2 * q); biquad(x, (1 - c) / 2, 1 - c, (1 - c) / 2, 1 + a, -2 * c, 1 - a); }
function peak(x, hz, gain, q) { if (!gain) return; const A = 10 ** (gain / 40), c = cos(w(hz)), a = sin(w(hz)) / (2 * q); biquad(x, 1 + a * A, -2 * c, 1 - a * A, 1 + a / A, -2 * c, 1 - a / A); }
function shelf(x, hz, gain, s) {
  if (!gain) return;
  const A = 10 ** (gain / 40), c = s * cos(w(hz)), root = sqrt(2 * A) * sin(w(hz));
  biquad(x, A * (A + 1 - (A - 1) * c + root), s * 2 * A * (A - 1 - (A + 1) * c), A * (A + 1 - (A - 1) * c - root), A + 1 + (A - 1) * c + root, -s * 2 * (A - 1 + (A + 1) * c), A + 1 + (A - 1) * c - root);
}
const low = (x, hz, gain) => shelf(x, hz, gain, 1), high = (x, hz, gain) => shelf(x, hz, gain, -1);

/* ---------- the same change in the MIDI file ---------- */
/** song.mid at the new tempo and in the new key: every tempo mark is scaled and every note outside the drum channel is moved. */
export function midi(bytes, speed, shift) {
  const m = new Uint8Array(bytes), word = p => (m[p] << 24 | m[p + 1] << 16 | m[p + 2] << 8 | m[p + 3]) >>> 0;
  for (let p = 14; p + 8 <= m.length;) {
    const end = p + 8 + word(p + 4);
    for (let q = p + 8, status = 0; q < end;) {
      while (m[q++] & 128);                                   // the time before the event
      if (m[q] & 128) status = m[q++];
      if (status === 255) {
        const kind = m[q++]; let size = 0; do size = size << 7 | m[q] & 127; while (m[q++] & 128);
        if (kind === 81) { const t = min(0xffffff, Math.round((m[q] << 16 | m[q + 1] << 8 | m[q + 2]) / speed)); m[q] = t >> 16; m[q + 1] = t >> 8; m[q + 2] = t; }
        q += size;
      } else if (status >= 240) { let size = 0; do size = size << 7 | m[q] & 127; while (m[q++] & 128); q += size; }
      else { const kind = status >> 4; if (kind <= 10 && (status & 15) !== 9) m[q] = max(0, min(127, m[q] + shift)); q += kind === 12 || kind === 13 ? 1 : 2; }
    }
    p = end;
  }
  return m;
}

/** Two stretches of sound one after the other: the spoken credit, then the song. */
const joined = (first, then) => then.map((x, c) => { const out = new Float32Array(first[c].length + x.length); out.set(first[c]); out.set(x, first[c].length); return out; });

/** left and right as a 16-bit WAV file. */
export function wav([l, r]) {
  const out = new DataView(new ArrayBuffer(44 + l.length * 4)), text = (o, s) => [...s].forEach((c, i) => out.setUint8(o + i, c.charCodeAt(0)));
  text(0, 'RIFF'); out.setUint32(4, 36 + l.length * 4, true); text(8, 'WAVEfmt '); out.setUint32(16, 16, true); out.setUint16(20, 1, true); out.setUint16(22, 2, true);
  out.setUint32(24, RATE, true); out.setUint32(28, RATE * 4, true); out.setUint16(32, 4, true); out.setUint16(34, 16, true); text(36, 'data'); out.setUint32(40, l.length * 4, true);
  const pcm = new Int16Array(out.buffer, 44);
  for (let k = 0; k < l.length; k++) { pcm[k * 2] = l[k] * 32767; pcm[k * 2 + 1] = r[k] * 32767; }
  return out.buffer;
}

if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) onmessage = ({ data: { id, score, sounds, intro, mid, speed, shift } }) => {
  try {
    const song = wav(joined(intro, render(score, sounds, { speed, shift, step: part => postMessage({ id, part }) }))), notes = midi(mid, speed, shift);
    postMessage({ id, wav: song, mid: notes }, [song]);
  } catch (e) { postMessage({ id, error: String(e.message || e).slice(0, 300) }); }
};
