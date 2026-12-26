// The <title>, description, canonical address and share picture of one page. Every one of the site's pages calls this with its own words.
// scripts/build-site.mjs calls it; scripts/og.py draws the 1200x630 picture named here.
import { esc } from '../web/app/view.js';

/** /a/루시/ → og/a-루시.png */
export const picture = dir => 'og/' + (dir.replace(/\/$/, '').replace(/[\/]/g, '-') || 'home') + '.png';

export function head({ site, dir, title, desc, index = true }) {
  const url = index ? site + dir.split('/').map(encodeURIComponent).join('/') : site, image = site + encodeURI(picture(dir));
  return `<title>${esc(title)}</title><meta name="description" content="${esc(desc)}">${index ? `<link rel="canonical" href="${url}">` : ''}
<meta property="og:type" content="website"><meta property="og:site_name" content="귀동냥">
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${url}">
<meta property="og:image" content="${image}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta name="twitter:card" content="summary_large_image">`;
}
