// "Play this song again with the tune I hummed, at my song's tempo and in its key": the controls, what they start from, and the run in play.js.
import { tempo, beats, keyKo, esc, clock, josa } from './view.js';
import { STARS } from './match.js';
import { place as sectionName } from './places.js';
import { lay, leadOf, handsOf, withScore, withMidi } from './hum.js';
import { FX, withSound } from './sound.js';
import { rolesIn } from './chop.js';
import { touched, editScore, editMidi, cutScore } from './edit.js';
export const starOf = s => STARS[s.case?.star] || '주인공 악기';
export const SLOWEST = .7, FASTEST = 1.4;
const MAJOR = 'C Db D Eb E F F# G Ab A Bb B'.split(' '), MINOR = 'C C# D Eb E F F# G G# A Bb B'.split(' ');
const flat = key => /maj|lyd|mix/i.test(key.split(/\s+/)[1] || 'major');
const place = key => (({ C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 })[key[0]] + (key[1] === '#' ? 1 : key[1] === 'b' ? 11 : 0)) % 12;
/** One song keeps speeding up, so its tempo reads "48~187": the dial holds the last number and the words show the whole range. */
export const base = s => Math.round(+String(tempo(s)).split('~').at(-1));
export const paced = (s, speed) => String(tempo(s)).split('~').map(t => Math.round(t * speed)).join('~');
/** "Ab major" three semitones up → "B major". */
export const moved = (key, shift) => { const [, ...mode] = key.split(/\s+/); return [(flat(key) ? MAJOR : MINOR)[(place(key) + shift + 24) % 12], ...mode].join(' '); };

/** What was measured in someone's recording → how to play this song: {speed, shift, times, relative}.
 *  A song far slower or faster is matched at half or double its count, and minor meets major at the key that shares its notes. */
export function fitTo(heard, song) {
  const all = [1, 2, .5].map(times => ({ times, speed: heard.bpm * times / base(song) })), best = all.reduce((a, b) => Math.abs(Math.log(b.speed)) < Math.abs(Math.log(a.speed)) - .05 ? b : a);
  const relative = flat(heard.key) === flat(song.key) ? 0 : flat(song.key) ? 3 : 9, shift = (place(heard.key) + relative - place(song.key) + 24) % 12;
  return { ...best, speed: Math.min(FASTEST, Math.max(SLOWEST, best.speed)), relative: relative > 0, shift: shift > 6 ? shift - 12 : shift };
}
/** The song's page data (notes for the picture, sections, tempo, key) at the new tempo and in the new key. */
export const tuned = (s, speed, shift) => ({
  ...s, bpm: s.bpm * speed, pace: paced(s, speed), count: beats(s), key: moved(s.key, shift), seconds: s.seconds / speed,
  sections: s.sections.map(x => ({ ...x, at: x.at / speed, to: x.to / speed })),
  tracks: s.tracks.map(t => ({ ...t, notes: t.notes.map(([a, b, k]) => [a / speed, b / speed, ['drums', 'perc'].includes(t.instrument) ? k : k + shift]) })),
});

/** The controls. In the first HTML too, so the page says what it can do before anything loads. */
export function tuneHtml(s) {
  const beat = rolesIn(s).length > 2, bpm = base(s), star = starOf(s), it = star + josa(star, '이/가');
  return `<div class="bench-head"><h2>이 노래를 내 노래로 고치기</h2><p>완성된 소리가 아니라 음표와 악기로 남은 노래입니다. 바꾼 뒤 “이대로 다시 연주”를 누르면 이 기기가 처음부터 다시 연주하고, 바꾼 MIDI와 WAV를 받습니다.</p></div>
<div class="bench"><section aria-labelledby="b-hum"><h3 id="b-hum">흥얼거린 선율</h3><p>15초까지 흥얼거리면 음을 읽어, ${it} 이 노래의 박자와 화음에 맞춰 연주합니다.</p>
<div class="row"><button type="button" id="hum">흥얼거리기</button><button type="button" id="hum-file">녹음 파일</button><button type="button" id="hum-example">작은 별로 해 보기</button></div><div id="hum-note" hidden></div></section>
<section aria-labelledby="b-own"><h3 id="b-own">내 소리로 만든 악기</h3><p>${beat ? `“아, 오, 쿵, 치”처럼 끊어서 녹음하면 조각으로 잘라, 조각마다 ${star}${josa(star, '이나/나')} 드럼 자리에서 연주합니다.` : `“아, 오, 우”처럼 끊어서 녹음하면 조각으로 잘라, ${star} 대신 음마다 돌아가며 연주합니다.`} “아” 한 번이나 컵 두드리는 소리도 됩니다.</p>
<div class="row"><button type="button" id="own">내 소리 녹음</button><button type="button" id="own-file">소리 파일</button></div><div id="own-note" hidden></div>
<label for="fx">${star}에 걸 이펙터<select id="fx">${Object.entries(FX).map(([k, [t]]) => `<option value="${k}">${t}</option>`).join('')}</select></label></section>
<section aria-labelledby="b-pace"><h3 id="b-pace">빠르기와 조</h3><p id="tune-why">MP3를 늘이지 않고 음표를 다시 연주해서, 느리게 해도 소리가 뭉개지지 않습니다.</p>
<label for="tune-bpm">빠르기 <output id="tune-now">${paced(s, 1)} BPM</output><input id="tune-bpm" type="range" min="${Math.ceil(bpm * SLOWEST)}" max="${Math.floor(bpm * FASTEST)}" value="${bpm}"></label>
<label for="tune-key">조<select id="tune-key">${[...Array(12)].map((_, i) => i - 5).map(i => `<option value="${i}"${i ? '' : ' selected'}>${keyKo(moved(s.key, i))}${i ? '' : ' (원래 조)'}</option>`).join('')}</select></label></section></div>
<div class="row bench-go"><button type="submit" id="tune-go" class="go">이대로 다시 연주</button><p class="src">녹음한 소리와 목소리는 저장하지도 보내지도 않습니다. 거기서 읽은 음과 고친 내용만 이 기기에 남습니다.</p></div><div id="tune-note" hidden></div>`;
}

let turn = 0, stop = null;       // one performance at a time: a newer request replaces the one still being fetched or played
/** Runs play.js in its own thread: fetches the score and the recordings it names, then plays. onStep(text, 0..1).
 *  hum = the notes of a hummed tune; it goes in the lead's place first (hum.js), and where it went comes back as laid. own, fx: sound.js.
 *  The spoken credit at the front of the finished song (who wrote it, which CC BY instruments) goes in front of this one too. */
export async function perform({ base, app, id, song, lead, speed, shift, hum, own, fx, change, only, onStep }) {
  const my = ++turn, late = () => { if (my !== turn) throw new Error('replaced'); }; stop?.(); stop = null;
  let dead = false; const step = (...a) => { if (!dead) onStep(...a); };                 // one file failed: the others still arriving must not write over the notice
  const get = async (path, as) => {
    try { const r = await fetch(base + path); if (!r.ok) throw new Error(`${path} (${r.status})`); const body = await r[as](); late(); return body; }
    catch (e) { dead = true; if (e.message !== 'replaced') e.offline = true; throw e; }
  };
  step('악보와 녹음 악기를 받는 중', .02);
  let [score, mid] = await Promise.all([get(`songs/${id}/play.json`, 'json'), get(`songs/${id}/song.mid`, 'arrayBuffer')]), ears = new OfflineAudioContext(1, 1, 44100);
  const laid = hum && lay(hum, score, song, mid);
  if (hum && !laid) throw new Error('no place');
  if (laid) { score = withScore(score, laid); mid = withMidi(mid, laid); }
  if (change && touched(change)) { score = editScore(score, song, change); mid = editMidi(mid, song, change); }       // edit.js: instruments out, single notes moved
  const mine0 = new Set(handsOf(song, score)[leadOf(song)]);
  const whole = score; if (only) score = cutScore(score, ...only);                                                                        // a few bars, to hear a change at once
  const wanted = new Set(score.parts.flatMap((p, i) => p.notes.length || mine0.has(i) ? p.zones.map(z => z[0]) : []));
  const spoken = !only && lead && get(`songs/${id}/song.mp3`, 'arrayBuffer').then(b => ears.decodeAudioData(b)).then(a => [0, a.numberOfChannels - 1].map(c => a.getChannelData(c).slice(0, Math.round(lead * 44100))));
  if (spoken) spoken.catch(() => {});                                                       // reported where it is awaited, below
  let got = 0;
  const sounds = await Promise.all(score.sounds.map(async (f, k) => {
    if (!wanted.has(k)) return new Float32Array(1);
    const wave = await ears.decodeAudioData(await get(`instruments/${f}`, 'arrayBuffer')), one = wave.getChannelData(0).slice();
    for (let c = 1; c < wave.numberOfChannels; c++) { const more = wave.getChannelData(c); for (let i = 0; i < one.length; i++) one[i] += more[i]; }
    if (wave.numberOfChannels > 1) for (let i = 0; i < one.length; i++) one[i] /= wave.numberOfChannels;
    step('악보와 녹음 악기를 받는 중', .3 * ++got / wanted.size);
    return one;
  }));
  const intro = spoken ? await spoken : [new Float32Array(0), new Float32Array(0)];
  score = withSound(score, sounds, handsOf(song, score)[leadOf(song)], { own, fx, beat: 60 / tempo({ ...song, pace: 0 }), whole, from: only ? only[0] : 0 });
  late();
  const mine = new Worker(app + 'play.js', { type: 'module' });
  return new Promise((done, fail) => {
    stop = () => { mine.terminate(); fail(new Error('replaced')); };
    mine.onmessage = ({ data: m }) => { if (m.part) return onStep('다시 연주하는 중', .3 + .7 * m.part); mine.terminate(); m.error ? fail(new Error(m.error)) : done({ wav: new Blob([m.wav], { type: 'audio/wav' }), mid: new Blob([m.mid], { type: 'audio/midi' }), laid }); };
    mine.onerror = e => { mine.terminate(); fail(new Error(e.message || 'play.js')); };
    mine.postMessage({ id: 1, score, sounds, intro, mid, speed, shift }, sounds.map(s => s.buffer));
  });
}
/** Where the hummed tune plays, as buttons that go there, and how many of its notes had to move. */
export function laidHtml(laid, s, speed) {
  const star = starOf(s);
  return `<p>${star}${josa(star, '이/가')} 내 선율을 연주하는 곳: ${laid.places.map(p => `<button type="button" class="plain" data-at="${(p.at / speed).toFixed(2)}">${clock(p.at / speed)} ${esc(sectionName(p.name))}</button>`).join(' ')}</p><p>${laid.moved ? `${laid.count}음 가운데 ${laid.moved}음은 화음과 부딪혀 옆 음으로 옮겼습니다.` : `${laid.count}음 모두 부른 음 그대로 들어갔습니다.`}</p>`;
}
/** What was heard and what it means for this song, in one sentence. */
export function whyHtml(heard, s, fit, artist) {
  const goal = paced(s, fit.speed);
  const words = (artist?.words || []).slice(0, 2).map(w => `“${esc(w[0])}”`).join(', ');      // what the AIs wrote and what the ear measured, side by side
  return `${words ? `AI들은 ${esc(artist.name)}의 소리를 ${words}이라고 했지만 빠르기는 적지 않았습니다. 빈칸은 들려준 소리에서 채웠습니다. ` : ''}들려준 소리는 <b>${Math.round(heard.bpm)} BPM, ${esc(keyKo(heard.key))}</b>입니다. 이 곡을 <b>${goal} BPM${fit.times === 1 ? '' : fit.times === 2 ? '(두 배로 센 빠르기)' : '(반으로 센 빠르기)'}, ${esc(keyKo(moved(s.key, fit.shift)))}</b>${fit.relative ? '(같은 음을 쓰는 조)' : ''}로 다시 연주할 수 있습니다.`;
}
