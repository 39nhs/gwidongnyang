// Reads earlier editions of the same questions, one call per question and week, into work/raw/<week>/ (the format of fetch-genrank.mjs).
// Usage: node scripts/fetch-past-weeks.mjs 3        (weeks back from the newest stored one)
import fs from 'node:fs';
import path from 'node:path';

const KEY = process.env.GENRANK_API_KEY;
if (!KEY) { console.error('GENRANK_API_KEY is not set'); process.exit(1); }
const PER_MINUTE = Number(process.env.GENRANK_PER_MINUTE || 9);
const raw = path.resolve(import.meta.dirname, '..', 'work', 'raw');
const redact = t => String(t).split(KEY).join('***').replace(/grk_[\w-]+/g, 'grk_***');
const newest = fs.readdirSync(raw).filter(w => fs.existsSync(path.join(raw, w, 'done.json'))).sort().at(-1);
const slugs = fs.readdirSync(path.join(raw, newest)).filter(f => f.startsWith('results-'))
  .flatMap(f => JSON.parse(fs.readFileSync(path.join(raw, newest, f), 'utf8')).results.map(r => r.question.slug));
let last = 0;
/** Four tries for a slow, broken or busy API, as in fetch-genrank.mjs. When it still fails, data/status.json says so and the site keeps the last good week. */
async function ask(url) {
  let seen;
  for (let attempt = 0; attempt < 4; attempt++) {
    await new Promise(r => setTimeout(r, Math.max(0, last + 60000 / PER_MINUTE - Date.now())));
    last = Date.now();
    const res = await fetch(url, { headers: { Authorization: 'Bearer ' + KEY }, signal: AbortSignal.timeout(60000) }).catch(() => null);
    seen = res?.status || 'network';
    if (res?.ok || seen === 404) return res;
    const body = res ? redact(await res.text()).slice(0, 200) : '';
    console.error(seen, body);
    if (res && res.status < 500 && (res.status !== 429 || body.includes('QUOTA'))) break;
    await new Promise(r => setTimeout(r, 5000 * (attempt + 1)));
  }
  fs.writeFileSync(path.join(raw, '..', '..', 'data', 'status.json'), JSON.stringify({ asked: new Date().toISOString(), ok: false, code: seen }) + '\n');
  process.exit(1);
}
for (let back = 1; back <= Number(process.argv[2] || 3); back++) {
  const week = new Date(Date.parse(newest) - back * 7 * 864e5).toISOString().slice(0, 10);
  const dir = path.join(raw, week);
  if (fs.existsSync(path.join(dir, 'done.json'))) continue;
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, 'results-0.json');
  const results = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')).results : [];
  for (const slug of slugs.filter(s => !results.some(r => r.question.slug === s))) {
    const res = await ask(`https://www.genrank.com/api/v2/questions/${encodeURIComponent(slug)}/results?language=ko&week=${week}`);
    if (res.status === 404) continue;                       // not asked that week
    const page = await res.json();
    if (page.responses?.some(r => r.week_start === week)) results.push(page);
    fs.writeFileSync(file, JSON.stringify({ results }));
  }
  fs.copyFileSync(path.join(raw, newest, 'models.json'), path.join(dir, 'models.json'));
  fs.writeFileSync(path.join(dir, 'done.json'), JSON.stringify({ week, questions: results.length }));
  console.log(`week ${week}: ${results.length} questions`);
}
