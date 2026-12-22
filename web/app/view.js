// Pieces of HTML made both when the site is built (so search engines and slow phones get the words at once) and in the page.
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const GENRANK = 'https://www.genrank.com/ko-kr';
const at = (kind, slug) => `${GENRANK}/${kind}/${encodeURIComponent(slug)}`;
export const entity = (slug, text) => `<a href="${at('e', slug)}">${text}</a>`;
export const question = (slug, text) => `<a href="${at('q', slug)}">${text}</a>`;
export const day = week => { const [y, m, d] = week.split('-').map(Number); return `${y}년 ${m}월 ${d}일 주`; };
export const clock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
/** 은/는, 이/가, 을/를 after a word in any script. */
export function josa(word, pair) {
  const [closed, open] = pair.split('/'), last = String(word).replace(/\s*\([^)]*\)\s*$/, '').trim().at(-1) || '', c = last.charCodeAt(0);
  const end = c >= 0xac00 && c <= 0xd7a3 ? (c - 0xac00) % 28 > 0 : /[013678lmnrLMNR]/.test(last);
  return end ? closed : open;
}
export function keyKo(key) {
  const [tonic, mode = 'major'] = (key || '').split(/\s+/), names = { C: '다', D: '라', E: '마', F: '바', G: '사', A: '가', B: '나' };
  if (!names[tonic?.[0]]) return '';
  return (/#/.test(tonic) ? '올림' : /b/.test(tonic.slice(1)) ? '내림' : '') + names[tonic[0]] + (/min/i.test(mode) ? '단조' : /maj/i.test(mode) ? '장조' : ' ' + ({ dorian: '도리안', phrygian: '프리지안', lydian: '리디안', mixolydian: '믹솔리디안', locrian: '로크리안' }[mode.toLowerCase()] || mode));
}
/** The measured loudness as three words: quiet, middle, loud. */
export function shape(energy) {
  const size = Math.max(1, Math.round((energy?.length || 0) / 8)), out = [];
  for (let i = 0; i < (energy?.length || 0); i += size) {
    const part = energy.slice(i, i + size).filter(v => v != null), level = part.length ? part.reduce((a, b) => a + b, 0) / part.length : -40;
    out.push(level > -4 ? '크게' : level > -10 ? '중간' : '작게');
  }
  return out.filter((v, i) => v !== out[i - 1]).join(', ');
}
const PLACES = [['last chorus', '마지막 후렴'], ['final chorus', '마지막 후렴'], ['pre chorus', '후렴 앞'], ['prechorus', '후렴 앞'], ['chorus', '후렴'], ['bridge', '브리지'], ['intro', '전주'], ['outro', '끝'], ['coda', '끝'], ['verse', '절'],
  ['still', '고요'], ['drop', '절정'], ['rise', '고조'], ['build', '고조'], ['break', '쉼'], ['interlude', '간주'], ['solo', '독주'], ['contrast', '대비'], ['theme', '주제'], ['hook', '주제'], ['answer', '대답']];
/** "verse 2" → "2절", "drop 1" → "절정 1": the engine's section names, read in Korean when a known word is in them. */
export const place = name => {
  const plain = String(name).toLowerCase().replace(/[-_]/g, ' '), ko = PLACES.find(([w]) => plain.includes(w))?.[1], n = / (\d+)$/.exec(plain)?.[1];
  return !ko ? name : ko === '절' ? `${n || 1}절` : ko + (n ? ` ${n}` : '');
};
export const said = w => `<span class="said">${esc(w)}</span>`;

/** Words that name a part of the sound without saying what it is like. */
const VAGUE = new Set(['음색', '멜로디', '리듬', '빠르기', '가창력']);

/** What the six AIs wrote about how this artist sounds, and what they left out. */
export function saidHtml(a, d, full) {
  if (!a) return '';
  const src = `<span class="src">출처 ${a.slug ? entity(a.slug, `GenRank ${esc(a.name)}`) : `<a href="${GENRANK}">GenRank.com</a>`}, ${day(d.week)}</span>`;
  if (!a.slug) return `<p>${esc(a.name)}${josa(a.name, '은/는')} 음악 추천 질문 ${d.questions}개의 AI 답에 나오지 않았습니다. 노래 파일을 함께 넣으면 소리를 재서 씁니다. ${src}</p>`;
  const words = a.words || [];
  const line = words.length ? `AI들이 ${esc(a.name)}의 소리에 쓴 말은 ${words.slice(0, full ? 10 : 5).map(w => said(w[0])).join(' ')} 입니다.${words.every(w => VAGUE.has(w[0])) ? ' 어떤 소리인지는 이 말만으로 알 수 없습니다.' : ''} BPM을 적은 답은 없었습니다.`
    : `AI들의 답 ${d.answers}편에서 ${esc(a.name)}${josa(a.name, '을/를')} ${a.n ? `${a.n}번 불렀지만` : '불렀지만'} 소리를 설명한 말은 찾지 못했습니다.`;
  return `<p>${line} 노래를 들려주면 소리에서 잽니다. ${src}</p>${full && a.quotes?.length ? `<ul class="quotes">${a.quotes.map(q => `<li>${esc(q.text)} <span class="src">${esc(d.models[q.by])}, ${question(q.q, '질문 보기')}</span></li>`).join('')}</ul>` : ''}`;
}

/** How the song came to be: who wrote, what was read, what was heard, what changed. */
export function madeHtml(s) {
  const host = u => { try { const h = new URL(u).hostname.replace(/^www\./, ''); return h.startsWith('vertexaisearch') ? '읽은 쪽' : h; } catch { return ''; } };
  return `<dl class="made"><dt>작곡</dt><dd>${esc(s.model)}</dd>${s.listener ? `<dt>듣고 평가</dt><dd>${esc(s.listener)}</dd>` : ''}<dt>연주</dt><dd>notewright, 녹음 악기</dd>${s.credits?.length ? `<dt>소리 출처</dt><dd class="credits">${s.credits.map(esc).join('<br>')}</dd>` : ''}</dl>
${s.heard?.length ? `<h3>${esc(s.listener)}${josa(s.listener, '이/가')} 듣고 짚은 곳</h3><ul class="lines">${s.heard.map(h => `<li>${h.at ? `<b>${esc(h.at)}</b> ` : ''}${esc(h.problem || h)}</li>`).join('')}</ul>` : ''}
${s.changes?.length ? `<h3>듣고 나서 고친 것</h3><ul class="lines">${s.changes.map(c => `<li>${esc(c)}</li>`).join('')}</ul>` : ''}
${s.research?.length ? `<h3>쓰기 전에 찾아 읽은 곡</h3><ul class="lines">${s.research.map(r => `<li><b>${esc(r.song)}</b> ${esc(r.learned)} ${host(r.source) ? `<a class="src" href="${esc(r.source)}" rel="nofollow noopener">${esc(host(r.source))}</a>` : ''}</li>`).join('')}</ul>` : ''}`;
}
