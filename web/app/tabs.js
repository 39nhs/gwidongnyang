// The tabs stay at the top of the window while the page scrolls. On the first page they mark the part on screen; on a phone the row slides so that tab is in view.
// While a song plays out of sight, the same bar can stop it.
const bar = document.querySelector('.bar'), nav = bar.querySelector('nav'), tabs = [...nav.querySelectorAll('a')], stop = bar.querySelector('button');
const bring = tab => nav.scrollTo({ left: tab.offsetLeft - (nav.clientWidth - tab.offsetWidth) / 2, behavior: 'instant' });
const now = nav.querySelector('[aria-current]');
if (now) bring(now);

const parts = tabs.filter(t => t.getAttribute('href').startsWith('#')).map(t => [t, document.getElementById(t.hash.slice(1))]).filter(([, part]) => part);
let audio = null;
function look() {
  if (parts.length) {
    const line = bar.offsetHeight + innerHeight * .3, end = innerHeight + scrollY >= document.documentElement.scrollHeight - 4;
    const [tab] = end ? parts.at(-1) : parts.filter(([, part]) => part.getBoundingClientRect().top <= line).at(-1) || parts[0];
    if (tab.getAttribute('aria-current') !== 'true') {
      for (const t of tabs) t.removeAttribute('aria-current');
      tab.setAttribute('aria-current', 'true'); bring(tab);
    }
  }
  const box = audio?.isConnected && (audio.closest('.stage')?.querySelector('.disc') || audio).getBoundingClientRect(), out = !!box && (box.bottom < bar.offsetHeight || box.top > innerHeight) && audio.currentTime > 0 && !audio.ended;
  if (stop.hidden === out) stop.hidden = !out;
  if (out) stop.textContent = audio.paused ? '이어 듣기' : '멈추기';
}
let due = 0;
const soon = () => { due ||= requestAnimationFrame(() => { due = 0; look(); }); };
addEventListener('scroll', soon, { passive: true }); addEventListener('resize', soon);
for (const e of ['play', 'pause', 'ended', 'emptied']) document.addEventListener(e, x => { if (e === 'play') audio = x.target; soon(); }, true);
stop.onclick = () => audio.paused ? audio.play() : audio.pause();
look();
