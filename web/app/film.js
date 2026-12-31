// "Make a picture or a film of this song": the scene of scene.js under the visitor's line, or their own photo with the notes falling over it.
// Drawn and recorded on this device (canvas + MediaRecorder). A photo never leaves it.
import { stage, draw, FALLS, fallOf, SCENES } from './scene.js';
import { place } from './places.js';
import { esc, clock, josa } from './view.js';
import { MOODS } from './match.js';
import { notices, noticeHtml } from './notices.js';
export const SHAPES = { tall: ['세로', 720, 1280], square: ['정사각', 960, 960], wide: ['가로', 1280, 720] };
/* In this order. A phone may say yes to one and then have its encoder turn it down: that one leaves the list for the rest of the visit */
let TYPES = ['video/mp4;codecs=avc1.4D0028,mp4a.40.2', 'video/mp4;codecs=avc1.42E01F,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp8,opus', 'video/webm;codecs=vp9,opus', 'video/webm'];
/** The part worth fifteen seconds: the last time the tune comes back in full, or the middle of the song. */
const best = s => { const all = s.sections.map((x, i) => [i, x]), tune = all.filter(([, x]) => /theme|chorus|tutti|full/i.test(x.name) && x.to - x.at > 5); return (tune.at(-1) || all[all.length >> 1])[0]; };
const partsOf = s => s.sections.map((x, i) => `<option value="${i}"${i === best(s) ? ' selected' : ''}>${clock(x.at)} ${esc(place(x.name))}</option>`).join('');
/** The names a CC BY licence asks for, and who wrote the song, in the words of the song's own credits. */
export const smallPrint = s => { const by = (s.credits || []).filter(c => /CC BY/.test(c)).map(c => `${/Piano/.test(c) ? '피아노' : '드럼'} ${c.replace(/ \/ DrumGizmo, FreePats/, '').replace(' V3', '')}`); return [`AI가 만든 노래. 작곡 ${s.model}. 귀동냥`, ...(by.length ? [by.join('. ')] : [])]; };

/** The controls, in the first HTML too. */
export function filmHtml(s) {
  const falls = fallOf(s.id);
  return `<div class="film-view"><canvas width="720" height="1280" role="img" aria-label="${esc(s.title)} 장면 그림. 누르면 노래와 함께 움직입니다"></canvas></div>
<div class="film-make"><h2>이 노래로 그림과 영상 만들기</h2><p>“${esc(s.title)}”에 맞춘 장면입니다. <b>${falls} 하나가 음 하나</b>라서, 소리가 나는 순간에 맞춰 움직입니다. 내 사진을 넣으면 그 사진 위로 ${falls}${josa(falls, '이/가')} 움직입니다.</p>
<label for="film-says">그림에 적을 말<input id="film-says" type="text" maxlength="40" value="${esc(s.title)}" autocomplete="off"></label>
<div class="row" role="group" aria-label="모양">${Object.entries(SHAPES).map(([k, [t]], i) => `<button type="button" data-shape="${k}" aria-pressed="${!i}">${t}</button>`).join('')}</div>
<div class="row"><button type="button" id="film-photo">내 사진 넣기</button><button type="button" id="film-off" hidden>사진 빼기</button></div><div id="film-tone" hidden></div>
<div class="film-cut"><label for="film-part">영상에 담을 곳<select id="film-part">${partsOf(s)}</select></label><label for="film-long">길이<select id="film-long"><option value="15">15초</option><option value="30">30초</option></select></label></div>
<div class="row film-go"><button type="submit" class="go">영상 만들기</button><button type="button" id="film-png">그림 저장</button></div><div id="film-note" hidden></div>
<p class="src">사진은 이 기기에서만 쓰고 보내지 않습니다. AI가 만든 노래라는 말과 CC BY 악기 이름은 그림 아래에 함께 적힙니다.</p></div>`;
}

/** What a photo looks like in four numbers, 0..1, and the kind of song that goes with it. */
export function toneOf(image) {
  const n = 48, c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true }); c.width = c.height = n; g.drawImage(image, 0, 0, n, n);
  const p = g.getImageData(0, 0, n, n).data, lights = []; let color = 0, warm = 0;
  for (let i = 0; i < p.length; i += 4) { const [r, v, b] = [p[i], p[i + 1], p[i + 2]].map(x => x / 255); lights.push(.3 * r + .59 * v + .11 * b); color += Math.max(r, v, b) - Math.min(r, v, b); warm += r - b; }
  const count = lights.length, light = lights.reduce((a, b) => a + b) / count, spread = Math.sqrt(lights.reduce((a, b) => a + (b - light) ** 2, 0) / count);
  return moodOfTone({ light, spread, color: color / count, warm: warm / count });
}
export function moodOfTone(t) {
  const { light, spread, color, warm } = t;
  const mood = light < .38 ? (spread > .25 ? 'fierce' : warm > .04 ? 'calm' : 'lonely') : color > .32 ? (light > .5 ? 'bright' : 'groove') : light > .66 ? 'dreamy' : warm > .03 ? 'calm' : 'lonely';
  return { ...t, mood, said: `${light < .38 ? '어둡고' : light > .62 ? '밝고' : '밝기는 중간이고'} ${color > .32 ? '색이 진한' : color < .12 ? '색이 옅은' : warm > .03 ? '따뜻한 색의' : warm < -.03 ? '차가운 색의' : '색이 고른'} 사진` };
}

const kept = { photo: null, tone: null, says: null, shape: 'tall', long: '15' };      // stays from song to song
let run = 0, last = null, url = null;
/** el = the form, s = the song's page data (as it is played now), audio = the player on this page,
 *  pick(mood) = change the song, share(button, what, text). */
export function film({ el, id, s, audio, pick, share }) {
  const $ = q => el.querySelector(q), me = ++run, lead = s.lead || 0;
  last?.stop('');
  el.hidden = false; el.innerHTML = filmHtml(s);
  if (url) { URL.revokeObjectURL(url); url = null; }
  const canvas = $('canvas'), g = canvas.getContext('2d'), says = $('#film-says'), report = $('#film-note'), part = $('#film-part'), credit = smallPrint(s);
  says.value = kept.says ?? s.title; $('#film-long').value = kept.long;
  let S, busy = false, painted = -1;
  const note = html => { report.className = 'note busy'; report.innerHTML = html; report.hidden = false; };
  const from = () => { const long = +$('#film-long').value; return Math.max(0, Math.min(s.sections[part.value].at, s.seconds - long)); };
  const frame = t => { draw(g, S, t, { says: says.value.trim() || s.title, title: s.title, credit }); painted = t; };
  const still = () => frame(from() + 2.2);
  const set = () => {
    const [, w, h] = SHAPES[kept.shape];
    canvas.width = w; canvas.height = h; canvas.style.aspectRatio = `${w} / ${h}`; S = stage(id, s, w, h, kept.photo); still();
    for (const b of el.querySelectorAll('[data-shape]')) b.setAttribute('aria-pressed', b.dataset.shape === kept.shape);
    $('#film-off').hidden = !kept.photo; $('#film-photo').textContent = kept.photo ? '다른 사진 넣기' : '내 사진 넣기';
    const tone = $('#film-tone'); tone.hidden = !kept.tone;
    if (kept.tone) { const { said, mood } = kept.tone, same = mood === s.case?.mood; tone.className = 'note busy'; tone.innerHTML = `<p role="status">${said}이라 <b>${MOODS[mood]}</b>${josa(MOODS[mood], '이/가')} 어울립니다.${same ? ' 지금 노래가 그 분위기입니다.' : ''}</p>${same || !pick ? '' : `<button type="button">${MOODS[mood]}으로 바꾸기</button>`}`; const b = tone.querySelector('button'); if (b) b.onclick = () => pick(mood); }
  };
  // the page paints when it gets here: 36 scenes are only drawn for the one song on screen
  const ready = Promise.all(['400 40px "Nanum Pen Script"', '400 40px "Black Han Sans"', '500 20px "IBM Plex Sans KR"'].map((f, i) => document.fonts.load(f, i ? s.title + credit.join('') : says.value + s.title))).catch(() => {});
  let near = false;
  const live = () => { if (me !== run || !near) return; if (!busy && audio && !audio.paused && S) frame(Math.max(0, audio.currentTime - lead)); audio?.paused === false ? requestAnimationFrame(live) : setTimeout(live, 200); };
  new IntersectionObserver(async ([e], watch) => { if (me !== run) return watch.disconnect(); const was = near; near = e.isIntersecting; if (near && !S) { await ready; if (me === run) set(); } if (near && !was) live(); }, { rootMargin: '300px' }).observe(canvas);
  if (audio) canvas.onclick = () => { if (busy) return; if (!audio.paused) return audio.pause(); audio.currentTime = lead + from(); audio.play(); };

  let soon; says.oninput = () => { kept.says = says.value; clearTimeout(soon); soon = setTimeout(async () => { await document.fonts.load('400 40px "Nanum Pen Script"', says.value).catch(() => {}); if (S && !busy) still(); }, 160); };
  part.onchange = () => { if (S) still(); }; $('#film-long').onchange = e => { kept.long = e.target.value; if (S) still(); };
  for (const b of el.querySelectorAll('[data-shape]')) b.onclick = () => { kept.shape = b.dataset.shape; set(); };
  $('#film-off').onclick = () => { kept.photo = kept.tone = null; set(); };
  const use = async file => {
    try {
      const all = await createImageBitmap(file), k = Math.min(1, 1600 / Math.max(all.width, all.height));
      kept.photo = Object.assign(document.createElement('canvas'), { width: Math.round(all.width * k), height: Math.round(all.height * k) }); kept.photo.getContext('2d').drawImage(all, 0, 0, kept.photo.width, kept.photo.height); all.close();
      kept.tone = toneOf(kept.photo); report.hidden = true; if (me === run) set();
    } catch { note(noticeHtml(notices.photo)); }
  };
  $('#film-photo').onclick = () => { const pick = Object.assign(document.createElement('input'), { type: 'file', accept: 'image/*' }); pick.onchange = () => pick.files[0] && use(pick.files[0]); pick.click(); };
  const name = () => `${s.title} 귀동냥`.replace(/[\\/:*?"<>|]/g, '');
  $('#film-png').onclick = async () => { await ready; if (!S) set(); if (busy) return; canvas.toBlob(b => { const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(b), download: `${name()}.png` }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 9000); note('<p role="status">그림을 저장했습니다.</p>'); }, 'image/png'); };

  const usable = () => globalThis.MediaRecorder && canvas.captureStream && TYPES.find(t => MediaRecorder.isTypeSupported(t));
  if (!usable()) { $('.film-go .go').hidden = true; $('.film-cut').hidden = true; note('<p>이 브라우저는 영상 저장을 지원하지 않습니다. 그림은 저장할 수 있습니다.</p>'); }
  el.onsubmit = async e => {
    e.preventDefault();
    if (busy) return last?.stop('');
    if (!usable()) return note(noticeHtml(notices.record));
    busy = true; const go = $('.film-go .go'), long = +$('#film-long').value, start = from(), controls = el.querySelectorAll('input, select, [data-shape], #film-photo, #film-off, #film-png');
    let sound, recorder, ended, timer, began, next = false; const type = usable();
    const stop = why => { ended ??= why; recorder?.state === 'recording' && recorder.stop(); };
    last = { stop };
    const hidden = () => document.hidden && stop('hidden'), other = () => stop('');      // the record started by hand: one song at a time
    try {
      document.querySelectorAll('audio, video').forEach(a => a.pause());
      sound = new AudioContext(); await sound.resume();                      // still inside the press, or a phone keeps it silent
      note('<p role="status"><b>노래를 받는 중</b></p>');
      const file = await fetch(audio?.src || s.src); if (!file.ok) throw new Error('song');
      const wave = await sound.decodeAudioData(await file.arrayBuffer()); await ready; if (!S) set();
      if (ended !== undefined) return;
      const out = sound.createMediaStreamDestination(), level = sound.createGain(), play = sound.createBufferSource(), parts = [], at = sound.currentTime + .15;
      play.buffer = wave; play.connect(level); level.connect(out); level.connect(sound.destination);
      level.gain.setValueAtTime(0, at); level.gain.linearRampToValueAtTime(1, at + (start ? .35 : .02)); level.gain.setValueAtTime(1, at + long - 1.2); level.gain.linearRampToValueAtTime(0, at + long - .05);
      recorder = new MediaRecorder(new MediaStream([...canvas.captureStream(30).getVideoTracks(), ...out.stream.getAudioTracks()]), { mimeType: type, videoBitsPerSecond: 6e6, audioBitsPerSecond: 192e3 });
      recorder.ondataavailable = x => x.data.size && parts.push(x.data);
      const done = new Promise((yes, no) => { recorder.onstop = yes; recorder.onerror = () => no(new Error('record')); });
      go.textContent = '그만'; controls.forEach(c => { c.disabled = true; }); document.addEventListener('visibilitychange', hidden); document.addEventListener('play', other, true);
      note('<p role="status"><b>노래를 틀면서 담는 중</b> <span></span></p><div class="meter"><i></i></div>');
      frame(start); recorder.start(1000); began = Date.now(); play.start(at, lead + start);
      const step = () => { const t = sound.currentTime - at; if (ended !== undefined || recorder.state !== 'recording') return; if (t >= long) return recorder.stop(); if (t >= 0) frame(start + t); requestAnimationFrame(step); };
      timer = setInterval(() => { const t = Math.max(0, sound.currentTime - at); report.querySelector('span').textContent = `${Math.max(0, Math.ceil(long - t))}초 남음`; report.querySelector('i').style.width = `${Math.min(100, t / long * 100)}%`; }, 250);
      step(); await done; play.stop();
      if (ended === 'hidden') note(noticeHtml(notices.film));
      else if (ended !== undefined) report.hidden = true;
      else if (me === run) {
        const kind = type.includes('mp4') ? 'mp4' : 'webm', blob = new Blob(parts, { type: type.split(';')[0] }), f = `${name()}.${kind}`;
        if (url) URL.revokeObjectURL(url); url = URL.createObjectURL(blob);
        note(`<p role="status"><b>${long}초 영상을 만들었습니다.</b> ${(blob.size / 1e6).toFixed(1)}MB</p><video controls playsinline src="${url}"></video><div class="row"><a class="button go" href="${url}" download="${esc(f)}">영상 저장</a><button type="button">보내기</button></div>`);
        const send = report.querySelector('button'), files = [new File([blob], f, { type: blob.type })];
        if (navigator.canShare?.({ files })) send.onclick = () => share(send, { files, title: s.title }, ''); else send.hidden = true;
        still();
      }
    } catch (x) {
      const refused = x.message === 'record' || x.name === 'NotSupportedError';
      if (refused) {              // turned down at once: the next kind; broke off on the way: another container
        const family = type.split(';')[0], late = Date.now() - began > 3000;
        TYPES = TYPES.filter(t => t !== type && !(late && t.startsWith(family))); next = me === run && ended === undefined && !!usable();
      }
      if (me === run && !next) note(noticeHtml(ended === 'hidden' ? notices.film : refused ? notices.record : notices.song));
    }
    finally {
      clearInterval(timer); document.removeEventListener('visibilitychange', hidden); document.removeEventListener('play', other, true); sound?.close().catch(() => {});
      busy = false; go.textContent = '영상 만들기'; controls.forEach(c => { c.disabled = false; });
    }
    if (next) return el.requestSubmit();
    const again = report.querySelector('.note > button, #film-note > button'); if (again) again.onclick = () => el.requestSubmit();
  };
}
export { SCENES, FALLS };
