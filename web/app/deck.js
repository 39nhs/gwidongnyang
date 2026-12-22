// The first page, read two ways: slides on a computer or a phone held sideways, one long page on a phone held upright.
// The words, the form and the song are the same elements in both, so turning the phone keeps everything.
const root = document.documentElement, slides = [...document.querySelectorAll('.slide')], bar = document.querySelector('#turn');
export const WIDE = '(orientation: landscape) and (min-width: 560px)';
const wide = matchMedia(WIDE), entered = [];
let now = 1;

const on = () => slides.length > 0 && root.classList.contains('deck');
function paint() {
  slides.forEach((s, i) => s.classList.toggle('on', i + 1 === now));
  if (!bar) return;
  const next = bar.querySelector('.next'), order = slides[now - 1].dataset.next;
  bar.querySelector('.back').disabled = now === 1;
  next.disabled = now === slides.length;
  next.textContent = order || '다음'; next.type = order ? 'submit' : 'button';
  bar.querySelector('.count').textContent = `${now} / ${slides.length}`;
  bar.querySelectorAll('[data-go]').forEach(b => +b.dataset.go === now ? b.setAttribute('aria-current', 'step') : b.removeAttribute('aria-current'));
}
/** To slide n; on the long page, down to the same section. */
function go(n, { push = true, focus = true } = {}) {
  n = Math.max(1, Math.min(slides.length, n));
  if (!on()) return slides[n - 1]?.scrollIntoView({ block: 'start' });
  const moved = n !== now;
  now = n; paint();
  if (!moved) return;
  slides[n - 1].scrollTop = 0;
  if (push) history.pushState(null, '', n === 1 ? location.pathname + location.search : '#s' + n);
  if (focus) slides[n - 1].querySelector('h1, h2')?.focus({ preventScroll: true });
  entered.forEach(f => f(n));
}
export const deck = { go, on, get now() { return now; }, onEnter: f => entered.push(f) };

if (slides.length) {
  slides.forEach(s => s.querySelector('h1, h2')?.setAttribute('tabindex', '-1'));
  const next = bar.querySelector('.next');
  next.onclick = e => { if (next.type === 'button') { e.preventDefault(); go(now + 1); } };      // the slide it opens may turn this very button into the one that orders
  bar.querySelector('.back').onclick = () => go(now - 1);
  document.addEventListener('click', e => { const b = e.target.closest('[data-go]'); if (b) { e.preventDefault(); go(+b.dataset.go); } });
  addEventListener('keydown', e => {
    if (!on() || e.altKey || e.ctrlKey || e.metaKey || e.target.closest('input, textarea, select, audio')) return;
    if (e.key === 'ArrowRight' || e.key === 'PageDown') { e.preventDefault(); if (!next.disabled) next.click(); }
    if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); go(now - 1); }
  });
  let from;
  addEventListener('touchstart', e => { from = on() && e.touches.length === 1 && !e.target.closest('input, textarea, audio, canvas, pre') ? e.touches[0] : null; }, { passive: true });
  addEventListener('touchend', e => {
    if (!from) return;
    const to = e.changedTouches[0], dx = to.clientX - from.clientX, dy = to.clientY - from.clientY;
    if (Math.abs(dx) > 60 && Math.abs(dx) > 2 * Math.abs(dy)) dx < 0 ? next.disabled || next.click() : go(now - 1);
  }, { passive: true });
  const reading = () => {                                           // the section in the middle of the long page
    if (on() || wide.matches) return;
    const i = slides.findIndex(s => { const r = s.getBoundingClientRect(); return r.height && r.top <= innerHeight / 2 && r.bottom > innerHeight / 2; });
    if (i >= 0) now = i + 1;
  };
  addEventListener('scroll', reading, { passive: true });
  wide.addEventListener('change', () => {
    if (wide.matches) {
      const typing = slides.findIndex(s => s.contains(document.activeElement));
      if (typing >= 0) now = typing + 1;
      root.classList.add('deck'); paint();
    } else { root.classList.remove('deck'); slides[now - 1].scrollIntoView({ block: 'start', behavior: 'instant' }); }
  });
  paint();
}
