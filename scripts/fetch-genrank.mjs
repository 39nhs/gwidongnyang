// Reads the music questions of the GenRank.com index once per weekly edition and keeps the answers in work/raw/<week>/.
// About 60 questions a week, so the entry limits (30/min, 1,000/day, 10,000/month) and the usual ones (10/100/1,000) both hold.
import fs from 'node:fs';
import path from 'node:path';

const KEY = process.env.GENRANK_API_KEY;
const BASE = 'https://www.genrank.com/api/v2';
const LANG = 'language=ko';
const PER_MINUTE = Number(process.env.GENRANK_PER_MINUTE || 9);
const root = path.resolve(import.meta.dirname, '..');
if (!KEY) { console.error('GENRANK_API_KEY is not set'); process.exit(1); }

const redact = text => String(text).split(KEY).join('***').replace(/grk_[\w-]+/g, 'grk_***');
let last = 0;
async function get(route) {
  for (let attempt = 0; attempt < 4; attempt++) {
    const wait = last + 60000 / PER_MINUTE - Date.now();
    if (wait > 0) await new Promise(r => setTimeout(r, wait));
    last = Date.now();
    const res = await fetch(BASE + route, { headers: { Authorization: 'Bearer ' + KEY } });
    if (res.ok) return res.json();
    const body = redact(await res.text()).slice(0, 300);
    const retry = Number(res.headers.get('retry-after') || 0);
    if (res.status === 429 && !body.includes('QUOTA') && retry <= 90) { await new Promise(r => setTimeout(r, (retry || 20) * 1000)); continue; }
    if (res.status === 503) { await new Promise(r => setTimeout(r, 5000)); continue; }
    throw new Error(`${route.split('?')[0]} ${res.status} ${body}`);
  }
  throw new Error(`${route.split('?')[0]}: no answer after 4 tries`);
}

try {
  const { runs } = await get(`/runs?${LANG}&weeks=3`);
  const week = runs.filter(r => r.status === 'completed').map(r => r.week_start).sort().at(-1);
  if (!week) throw new Error('no completed week');
  const dir = path.join(root, 'work', 'raw', week);
  if (fs.existsSync(path.join(dir, 'done.json')) && !process.argv.includes('--force')) { console.log(`week ${week}: already stored`); process.exit(0); }
  fs.mkdirSync(dir, { recursive: true });
  const models = await get(`/models?${LANG}`);
  fs.writeFileSync(path.join(dir, 'models.json'), JSON.stringify(models));
  const list = await get(`/categories/content-music/questions?${LANG}&limit=200`);
  const slugs = list.questions.filter(q => q.status === 'active').map(q => q.slug);
  console.log(`week ${week}: ${slugs.length} questions`);
  for (let i = 0; i < slugs.length; i += 20) {
    const file = path.join(dir, `results-${i / 20}.json`);
    if (fs.existsSync(file)) continue;
    const page = await get(`/questions/results?${LANG}&slugs=${slugs.slice(i, i + 20).map(encodeURIComponent).join(',')}`);
    fs.writeFileSync(file, JSON.stringify(page));
    console.log(`  ${page.results.length} read, ${page.missing?.length || 0} missing`);
  }
  fs.writeFileSync(path.join(dir, 'done.json'), JSON.stringify({ week, questions: slugs.length }));
} catch (e) { console.error(redact(e.message)); process.exit(1); }
