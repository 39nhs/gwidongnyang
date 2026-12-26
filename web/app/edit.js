// Changing the record itself: instruments taken out, single notes moved or removed. The same change goes into the score the device plays, the MIDI file and the picture.
// change = { off: Set of instruments, notes: [{ i: track, at: second, key, to: new key or null }] }, all in the song's own time and key.
import { open, clock, quads, long, handsOf } from './hum.js';
import { HIT } from './disc.js';
const same = (a, b) => Math.abs(a - b) < .012;
export const none = () => ({ off: new Set(), notes: [] });
export const touched = c => c.off.size + c.notes.length > 0;
const find = (c, i, at, key) => c.notes.find(n => n.i === i && n.key === key && same(n.at, at));

/** Tracks of a song page and the track of the original each belongs to: a hummed tune sits in front and is played by the lead. */
export const owners = (now, song, lead) => { const more = now.tracks.length - song.tracks.length; return now.tracks.map((t, k) => k < more ? lead : k - more); };

/** For the picture: changed notes get a colour of their own, instruments that were taken out are gone. */
export function editSong(now, song, lead, c) {
  const own = owners(now, song, lead), mine = [];
  const tracks = now.tracks.map((t, k) => ({ ...t, notes: t.notes.filter(([a, b, key]) => { const n = find(c, own[k], a, key); if (n && n.to !== null && !c.off.has(t.instrument)) mine.push([a, b, n.to]); return !n; }) })).filter(t => !c.off.has(t.instrument));
  return { ...now, tracks: mine.length ? [{ name: 'edit', instrument: 'edit', notes: mine }, ...tracks] : tracks };
}
/** For play.js. A part that was taken out is only muted, because others may duck under its beat. */
export function editScore(score, song, c) {
  const parts = [...score.parts];
  handsOf(song, score).forEach((hands, i) => {
    const mute = c.off.has(song.tracks[i].instrument), mine = c.notes.some(n => n.i === i);
    if (mute || mine) for (const h of hands) {
      const p = parts[h], notes = [], bends = [];
      quads(p).forEach((q, k) => {
        const n = find(c, i, q[0], q[2]); if (n?.to === null) return;
        for (const b of p.bends || []) if (b[0] === k) bends.push([notes.length, ...b.slice(1)]);
        notes.push(n ? [q[0], q[1], n.to, q[3]] : q);
      });
      parts[h] = { ...p, notes: notes.flat(), ...(p.bends ? { bends } : {}), ...(mute ? { mute: true } : {}) };
    }
  });
  return { ...score, parts };
}
export function editMidi(bytes, song, c) {
  const file = open(bytes), time = clock(file), out = []; let i = -1;
  for (const t of file.tracks) {
    const on = e => e.data[0] >> 4 === 9 && e.data[2] > 0, whole = file.m.slice(t.from, t.end);
    if (!t.events.some(on)) { out.push(whole); continue; }
    if (c.off.has(song.tracks[++i]?.instrument)) continue;
    if (!c.notes.some(n => n.i === i)) { out.push(whole); continue; }
    const held = {}; let was = 0; const data = [];
    for (const e of t.events) {
      const kind = e.data[0] >> 4, key = e.data[1]; let d = e.data;
      if (on(e)) { const n = find(c, i, time.second(e.tick / file.beat), key); (held[key] ??= []).push(n ? n.to : key); if (n) { if (n.to === null) continue; d = [d[0], n.to, d[2]]; } }
      else if (kind === 8 || kind === 9) { const to = held[key]?.length ? held[key].shift() : key; if (to === null) continue; d = [d[0], to, d[2]]; }
      data.push(...long(e.tick - was), ...d); was = e.tick;
    }
    out.push(Uint8Array.from([77, 84, 114, 107, data.length >>> 24, data.length >> 16 & 255, data.length >> 8 & 255, data.length & 255, ...data]));
  }
  const head = file.m.slice(0, 14); head[10] = out.length >> 8; head[11] = out.length & 255;
  const all = new Uint8Array(14 + out.reduce((s, b) => s + b.length, 0)); all.set(head); let p = 14; for (const b of out) { all.set(b, p); p += b.length; }
  return all.buffer;
}
/** A few bars of the score on their own, so a change can be heard at once. */
export function cutScore(score, from, to) {
  const later = line => line?.map(([t, ...rest]) => [t - from, ...rest]), moved = e => e?.EchoLine ? { ...e, EchoLine: later(e.EchoLine) } : e;
  return { ...score, seconds: to - from, buses: Object.fromEntries(Object.entries(score.buses).map(([k, e]) => [k, moved(e)])), parts: score.parts.map(p => {
    const notes = [], bends = [];
    quads(p).forEach((q, k) => { if (q[0] < from - .02 || q[0] >= to - .02) return; for (const b of p.bends || []) if (b[0] === k) bends.push([notes.length, ...b.slice(1)]); notes.push([Math.max(0, q[0] - from), ...q.slice(1)]); });
    return { ...p, notes: notes.flat(), ...(p.bends ? { bends } : {}), effects: moved(p.effects), ...(p.volume ? { volume: later(p.volume) } : {}) };
  }) };
}

/* ---------- one note at a time ---------- */
/** The notes of one track, first to last, with what they were and what they are now. */
export function notesOf(now, song, lead, c, i) {
  const own = owners(now, song, lead);
  return now.tracks.flatMap((t, k) => own[k] === i ? t.notes : []).map(([at, end, key]) => { const n = find(c, i, at, key); return { i, at, end, key, to: n ? n.to : key }; }).sort((x, y) => x.at - y.at || y.key - x.key);
}
export function setNote(c, { i, at, key }, to) { c.notes = c.notes.filter(n => !(n.i === i && n.key === key && same(n.at, at))); if (to !== key) c.notes.push({ i, at, key, to }); }
/** Tracks with pitches, the ones whose notes can be moved. */
export const melodic = s => s.tracks.map((t, i) => i).filter(i => !HIT.has(s.tracks[i].instrument));
