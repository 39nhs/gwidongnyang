// Plays every song with web/app/play.js at its own tempo and key and compares it with the notewright engine's rendering; writes docs/replay.md.
//   python runner/score.py            the engine's renderings, in work/again/
//   node scripts/replay-check.mjs [part of parts]
import fs from 'node:fs';
import { render, midi } from '../web/app/play.js';
const wav = f => { const b = fs.readFileSync(f); let p = 12; while (b.toString('latin1', p, p + 4) !== 'data') p += 8 + b.readUInt32LE(p + 4); const ch = b.readUInt16LE(22), n = b.readUInt32LE(p + 4) / 2, s = new Int16Array(b.buffer.slice(b.byteOffset + p + 8, b.byteOffset + p + 8 + n * 2)); return [...Array(ch)].map((_, c) => Float32Array.from({ length: n / ch }, (_, i) => s[i * ch + c] / 32768)); };
const [part = 0, parts = 1] = process.argv.slice(2).map(Number), ids = fs.readdirSync('web/songs').filter((_, i) => i % parts === part), rows = [];
for (const id of ids) {
  const read = f => JSON.parse(fs.readFileSync(`web/songs/${id}/${f}`)), score = read('play.json'), song = read('song.json');
  const sounds = score.sounds.map(f => wav('work/inst/' + f.replace('.mp3', '.wav'))).map(c => c[1] ? c[0].map((v, i) => (v + c[1][i]) / 2) : c[0]);
  const want = wav(`work/again/${id}.wav`), t = performance.now(), got = render(score, sounds), took = (performance.now() - t) / 1000, n = Math.min(want[0].length, got[0].length) - 400;
  let like = -1, late = 0;                          // the engine's limiter is 2 ms late
  for (let lag = 80; lag <= 96; lag++) { let xy = 0, xx = 0, yy = 0; for (let i = 0; i < n; i += 3) { const a = want[0][i + lag], b = got[0][i]; xy += a * b; xx += a * a; yy += b * b; } const c = xy / Math.sqrt(xx * yy); if (c > like) { like = c; late = lag; } }
  const level = x => { let s = 0; for (let i = 0; i < n; i++) s += x[0][i] ** 2 + x[1][i] ** 2; return 10 * Math.log10(s / n / 2); };
  rows.push({ id, title: song.title, notes: score.parts.reduce((s, p) => s + p.notes.length / 4, 0), seconds: score.seconds, took, like, level: level(got) - level(want) });
  console.log(id, like.toFixed(4), (level(got) - level(want)).toFixed(2), 'dB', took.toFixed(1), 's', late);
}
fs.writeFileSync(`work/again/rows-${part}.json`, JSON.stringify(rows));

if (parts === 1 || process.argv[4] === 'write') {
  const all = fs.readdirSync('work/again').filter(f => /^rows-\d+\.json$/.test(f)).flatMap(f => JSON.parse(fs.readFileSync('work/again/' + f))).sort((a, b) => a.id < b.id ? -1 : 1), least = all.reduce((a, b) => b.like < a.like ? b : a);
  fs.writeFileSync('docs/replay.md', `# 브라우저가 다시 연주한 소리를 견준 값\n\n[play.js](../web/app/play.js)로 원래 빠르기와 조의 노래를 연주시키고, notewright 엔진이 같은 악보를 연주한 소리와 표본 단위로 견주었습니다. 1.000이면 파형이 완전히 같은 것입니다. ${all.length}곡 가운데 가장 낮은 값은 ${least.like.toFixed(3)}(${least.title})입니다. 시간은 PC의 Node 22에서 곡 네 개씩 함께 돌리며 잰 것이고, 휴대폰에서는 더 걸립니다.\n\n견준 것은 둘 다 웹용 작은 녹음 묶음으로 친 소리입니다. 사이트의 MP3는 세기마다 따로 녹음한 큰 묶음으로 쳐서 음색이 조금 다릅니다.\n\n다시 재기: \`python runner/score.py\` 다음에 \`node scripts/replay-check.mjs\`\n\n| 노래 | 음표 | 길이 | 파형이 닮은 정도 | 크기 차이 | 연주하는 데 걸린 시간 |\n|---|---|---|---|---|---|\n${all.map(r => `| ${r.title} | ${r.notes} | ${Math.floor(r.seconds / 60)}:${String(Math.floor(r.seconds % 60)).padStart(2, '0')} | ${r.like.toFixed(3)} | ${Math.abs(r.level).toFixed(2)} dB | ${r.took.toFixed(1)}초 |`).join('\n')}\n`);
  console.log('docs/replay.md', all.length, 'least', least.id, least.like.toFixed(4));
}
