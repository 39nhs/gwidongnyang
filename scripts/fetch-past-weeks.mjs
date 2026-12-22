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
for (let back = 1; back <= Number(process.argv[2] || 3); back++) {
  const week = new Date(Date.parse(newest) - back * 7 * 864e5).toISOString().slice(0, 10);
  const dir = path.join(raw, week);
  if (fs.existsSync(path.join(dir, 'done.json'))) continue;
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, 'results-0.json');
  const results = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')).results : [];
  for (const slug of slugs.filter(s => !results.some(r => r.question.slug === s))) {
    await new Promise(r => setTimeout(r, Math.max(0, last + 60000 / PER_MINUTE - Date.now())));
    last = Date.now();
    const res = await fetch(`https://www.genrank.com/api/v2/questions/${encodeURIComponent(slug)}/results?language=ko&week=${week}`, { headers: { Authorization: 'Bearer ' + KEY } });
    if (res.status === 404) continue;                       // not asked that week
    if (!res.ok) { console.error(week, slug, res.status, redact(await res.text()).slice(0, 200)); process.exit(1); }
    const page = await res.json();
    if (page.responses?.some(r => r.week_start === week)) results.push(page);
    fs.writeFileSync(file, JSON.stringify({ results }));
  }
  fs.copyFileSync(path.join(raw, newest, 'models.json'), path.join(dir, 'models.json'));
  fs.writeFileSync(path.join(dir, 'done.json'), JSON.stringify({ week, questions: results.length }));
  console.log(`week ${week}: ${results.length} questions`);
}
