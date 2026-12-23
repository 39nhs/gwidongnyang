// The lead instrument's sound, changed by the visitor: one recording of their own becomes an instrument (sampling), and an effect goes on top.
// A sampler plays one recording at every pitch by reading it faster or slower, so it has to know which pitch was recorded and how to hold it.
import { pitches } from './hum.js';
const { max, min, abs, sqrt, floor, round } = Math, RATE = 44100;
const rms = (x, a = 0, b = x.length) => { let s = 0; for (let i = a; i < b; i++) s += x[i] * x[i]; return sqrt(s / max(1, b - a)); };

/** The effects of play.js in sets a player would reach for. beat = seconds per beat, so the echo falls on the dotted eighth. */
export const FX = {
  none: ['없음', () => null],
  amp: ['기타 앰프와 캐비닛', () => ({ HighPassHz: 90, Amp: true, AmpGainDb: 30, AmpPresenceDb: 2, Cabinet: 'Closed4x12' })],
  hall: ['큰 홀의 울림', () => ({ Reverb: true, ReverbMix: .42, ReverbSize: .92, ReverbDamping: .35, ReverbPreDelayMs: 28 })],
  echo: ['박자에 맞춘 메아리', beat => { let t = .75 * beat; while (t > .6) t /= 2; while (t < .2) t *= 2; return { EchoWet: .36, EchoSeconds: t, EchoFeedback: .45 }; }],
  radio: ['낡은 라디오', () => ({ HighPassHz: 480, LowPassHz: 2600, Drive: true, DriveDb: 16, DriveMix: .7, DriveMode: 3 })],
};

/** x = the recording at 44.1 kHz, low = the same at 11 kHz. Gives {wave, root, pitched}, or null when there is nothing to hear.
 *  A sung or played tone is held by looping its steady part with a crossfade; a knock or a clap plays once and counts as middle C. */
export function sample(x, low) {
  let top = 0; for (const v of x) top = max(top, abs(v));
  if (top < .01) return null;
  let from = 0; while (abs(x[from]) < top * .08) from++;
  from = max(0, from - 220);
  let to = x.length - 1; while (to > from && abs(x[to]) < top * .04) to--;
  if (to - from < RATE * .03) return null;
  const { high, step } = pitches(low), a = floor(from / RATE / step), b = min(high.length, floor(to / RATE / step) + 1), sung = high.slice(a, b).filter(v => v === v).sort((p, q) => p - q);
  const pitched = sung.length > 9 && sung.length > .4 * (b - a), root = pitched ? sung[sung.length >> 1] : 60;
  let wave = x.slice(from, min(to, from + RATE * 3));
  if (pitched && wave.length > RATE * .35) {
    const start = round(wave.length * .3), end = round(wave.length * .8), fade = min(round(RATE * .06), floor((end - start) / 3)), period = RATE / (440 * 2 ** ((root - 69) / 12));
    // the loop is as long as fits, moved to where both ends look alike, so the seam is not heard
    let size = end - start - fade, best = Infinity;
    for (let n = size - round(2 * period); n <= end - start - fade; n++) { let e = 0; for (let i = 0; i < 2 * period; i += 3) e += (wave[start + i] - wave[start + n + i]) ** 2; if (e < best) { best = e; size = n; } }
    const long = new Float32Array(RATE * 8); long.set(wave.subarray(0, start + size));
    for (let at = start + size; at < long.length; at += size) for (let i = 0; i < size + fade && at + i < long.length; i++) { const v = wave[start + i], w = i < fade ? i / fade : 1; long[at + i] = i < fade ? wave[start + size + i] * (1 - w) + v * w : v; }
    wave = long;
  }
  for (let i = 0; i < 88; i++) wave[i] *= i / 88;
  return { wave, root, pitched };
}

/** The score with the visitor's sound in the lead's hands and the chosen effect behind it. `hands` = the parts the lead plays. The new recording is a little louder than the one it replaces: a plain voice has less edge than a bowed string and sinks behind the band. */
export function withSound(score, sounds, hands, { own, fx = 'none', beat = .5 }) {
  const extra = FX[fx][1](beat);
  if (!own && !extra) return score;
  const parts = [...score.parts], mine = own && sounds.push(own.wave.slice()) - 1;
  for (const i of hands) {
    const part = parts[i] = { ...parts[i], ...(extra ? { extra } : {}) };
    if (!own) continue;
    const mid = part.zones[part.zones.length >> 1], was = sounds[mid[0]], loud = rms(was, 0, min(was.length, RATE)) * mid[4], now = rms(own.wave, 0, min(own.wave.length, RATE * (own.pitched ? 1 : .15)));
    part.zones = [[mine, own.root, 0, 127, min(20, 1.3 * loud / max(.001, now))]];
    part.release = max(part.release, .08);
    delete part.bends;
  }
  return { ...score, parts };
}
