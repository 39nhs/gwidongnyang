// "자랑하기": a changed song travels as one address. The address holds the changes themselves (tempo, key, instruments out, moved notes, the hummed tune),
// so whoever opens it hears the same version played on their own device, changes it further and sends it back. Nothing is stored on a server.
import { esc } from './view.js';
import { FX } from './sound.js';
import { base, SLOWEST, FASTEST } from './tune.js';
import { melodic } from './edit.js';
const NAME = 12, LINE = 40, HOPS = 5, LONGEST = 6000;
const round = (n, k) => Math.round(n * k) / k, clean = (t, n) => [...String(t ?? '').replace(/[\p{C}\p{Zl}\p{Zp}]/gu, ' ').replace(/\s+/g, ' ').trim()].slice(0, n).join('');
const threes = list => Array.from({ length: Math.floor(list.length / 3) }, (_, i) => list.slice(i * 3, i * 3 + 3));

/** is = what app.js keeps of a changed song: [bpm, shift, off, notes, hum, , effect]. by = who changed it, oldest first: [{k, name}]. Gives what goes after "#v=", or null when it is too long to send. */
export function pack({ is: [bpm, shift, off, notes, hum, , fx], by, line }) {
  const all = [1, +bpm, +shift, off, notes.flatMap(n => [n.i, round(n.at, 1000), n.key, n.to ?? -1]), (hum || []).flatMap(n => [round(n.at, 1e4), round(n.to, 1e4), n.key]), fx, by.slice(-HOPS).flatMap(b => [b.k, clean(b.name, NAME)]), clean(line, LINE)];
  const body = btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(all)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return body.length > LONGEST ? null : body.length.toString(36).padStart(3, '0') + body + 'z';          // the length shows a cut address, and no messenger drops a last letter
}
/** The other way round, for the song s. An address can be typed by anyone, so every value is checked. Null when it is cut or is not one of ours. */
export function unpack(code, s) {
  try {
    const body = code.slice(3, -1); if (!code.endsWith('z') || parseInt(code.slice(0, 3), 36) !== body.length || body.length > LONGEST) return null;
    const [v, bpm, shift, off, notes, hum, fx, by, line] = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(atob(body.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0))));
    const num = (n, a, b) => typeof n === 'number' && n >= a && n <= b, key = n => Number.isInteger(n) && n >= 0 && n <= 127, nums = l => Array.isArray(l) && l.every(n => typeof n === 'number');
    if (v !== 1 || !num(bpm, 10, 400) || !num(shift, -5, 6) || !Number.isInteger(shift) || !Array.isArray(off) || !nums(notes) || notes.length % 4 || !nums(hum) || hum.length % 3 || !Array.isArray(by) || by.length % 2 || !by.length) return null;
    const moved = Array.from({ length: notes.length / 4 }, (_, i) => notes.slice(i * 4, i * 4 + 4)).map(([i, at, k, to]) => ({ i, at, key: k, to: to === -1 ? null : to }));
    if (!moved.every(n => s.tracks[n.i] && num(n.at, 0, s.seconds) && key(n.key) && (n.to === null || key(n.to)))) return null;
    const tune = threes(hum).map(([at, to, k]) => ({ at, to, key: k }));
    if (!tune.every((n, i) => num(n.at, 0, 20) && num(n.to, n.at, 21) && num(n.key, 12, 115) && (!i || n.at >= tune[i - 1].at))) return null;
    const hops = Array.from({ length: by.length / 2 }, (_, i) => ({ k: clean(by[i * 2], 8), name: clean(by[i * 2 + 1], NAME) })).slice(-HOPS);
    if (!melodic(s).some(i => !off.includes(s.tracks[i].instrument))) return null;       // nothing left to hear or to change
    const own = base(s), pace = Math.max(Math.ceil(own * SLOWEST), Math.min(Math.floor(own * FASTEST), bpm));       // as far as the dial goes
    return { is: [String(pace), String(shift), [...new Set(off)].filter(o => s.tracks.some(t => t.instrument === o)), moved, tune.length > 2 ? tune : null, null, typeof fx === 'string' && Object.hasOwn(FX, fx) ? fx : 'none'], by: hops, line: clean(line, LINE) };
  } catch { return null; }
}
export const token = () => [...crypto.getRandomValues(new Uint8Array(5))].map(n => (n % 36).toString(36)).join('');
export const who = name => name ? `${esc(name)} 님` : '이름을 안 적은 분';

export const bragHtml = () => `<div class="bench-head"><h2>고친 노래 자랑하기</h2><p>내가 고친 판을 주소 하나로 보냅니다. 받은 사람은 로그인 없이 내가 고친 그대로 듣고, 이어서 고쳐 답장합니다.</p></div>
<div class="brag-in"><label for="brag-name">별명<input id="brag-name" type="text" maxlength="${NAME}" autocomplete="off" placeholder="안 적어도 됩니다"></label><label for="brag-line">한마디<input id="brag-line" type="text" maxlength="${LINE}" autocomplete="off" placeholder="예: 드럼 뺐더니 밤 노래가 됨"></label><button type="submit" class="go">자랑할 주소 만들기</button></div>
<div id="brag-note" hidden></div><div id="brag-list" hidden></div><p class="src">별명, 한마디, 고친 내용은 그 주소와 이 기기에만 남습니다. 서버에 올리지 않고, 녹음한 소리는 담지 않습니다.</p>`;

/** What was sent and received on this device, newest first. box = { get, put } on this device. */
export const passed = box => (Array.isArray(box.get()) ? box.get() : []).filter(p => p && typeof p.code === 'string' && typeof p.id === 'string' && Array.isArray(p.names));
export function remember(box, p) { box.put([p, ...passed(box).filter(x => x.k !== p.k)].slice(0, 20)); }
export const chain = p => p.names.map((n, i) => p.mine && i === p.names.length - 1 ? '나' : esc(n || '이름 없음')).join(' → ');
export const listHtml = (all, base) => `<h3>주고받은 판</h3><ul class="lines">${all.map(p => `<li><a href="${base}songs/${encodeURIComponent(p.id)}/#v=${esc(p.code)}"><b>${esc(p.title)}</b></a> <span class="src">${chain(p)}</span><p>${esc((p.about || []).join(', '))}${p.line ? ` “${esc(p.line)}”` : ''}</p></li>`).join('')}</ul>`;
/** On the first screen: the last version somebody else sent. */
export function bragLine(all, base) {
  const p = all.find(x => !x.mine); if (!p) return '';
  return `<b>${p.answer ? '받은 답장' : '받은 자랑'}</b> ${who(p.names.at(-1))}이 고친 <a href="${base}songs/${encodeURIComponent(p.id)}/#v=${esc(p.code)}">${esc(p.title)}</a>${p.line ? ` <span class="src">“${esc(p.line)}”</span>` : ''}`;
}
