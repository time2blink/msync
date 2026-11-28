// Темы «Пастель» и «Графит» (material*): волна от точки касания (ripple), как у кнопок Android.
// В остальных темах ничего не делает. Волна — span.m-ripple внутри кнопки, стили в material.css.
const HOSTS = [
  '.btn', '.icon-btn', '.ghost', '.space', '.views .view', '.foot-btn', '.space-edit', '.chip-btn', '.tagchip',
  '.seg button', '.status-seg button', '.md-tools button', '.t-body', '.note-open', '.list-date', '.theme-card',
  '.toc-item', '.toast button', '.check', '.pin', '.fab', '.quick-item', '.cell', '.sheet-x', '.swatch',
].join(',');
// Круглые кнопки-значки: волна идёт из центра, а не от пальца.
const CENTERED = '.check, .pin, .icon-btn, .space-edit, .sheet-x, .swatch';

const isMaterial = () => (document.documentElement.dataset.theme || '').startsWith('material');
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

document.addEventListener('pointerdown', (e) => {
  if (e.button !== 0 || !isMaterial() || reduced()) return;
  let host = e.target.closest(HOSTS);
  if (!host || host.disabled || host.closest('[inert]')) return;
  // Текст задачи — кнопка внутри плитки; волна идёт по всей плитке.
  if (host.matches('.t-body')) host = host.closest('.task') || host;
  if (getComputedStyle(host).position === 'static') host.classList.add('m-rh');

  const box = document.createElement('span');
  box.className = 'm-ripple';
  box.setAttribute('aria-hidden', 'true');
  const wave = document.createElement('i');
  box.append(wave);
  host.append(box);

  const r = box.getBoundingClientRect();
  const centered = host.matches(CENTERED);
  const x = centered ? r.width / 2 : Math.min(Math.max(e.clientX - r.left, 0), r.width);
  const y = centered ? r.height / 2 : Math.min(Math.max(e.clientY - r.top, 0), r.height);
  const size = 2 * Math.hypot(Math.max(x, r.width - x), Math.max(y, r.height - y));
  Object.assign(wave.style, { width: `${size}px`, height: `${size}px`, left: `${x - size / 2}px`, top: `${y - size / 2}px` });

  // Рост: быстро в начале и мягко в конце; на больших элементах чуть дольше, чтобы скорость края была похожей.
  wave.animate([{ transform: 'scale(0.15)' }, { transform: 'scale(1)' }],
    { duration: Math.min(450, 225 + size * 0.3), easing: 'cubic-bezier(0.2, 0, 0, 1)', fill: 'forwards' });
  const started = performance.now();

  const release = () => {
    window.removeEventListener('pointerup', release);
    window.removeEventListener('pointercancel', release);
    host.removeEventListener('pointerleave', release);
    // Короткое касание всё равно показывает волну: гаснет не раньше чем через 120 мс после начала.
    setTimeout(() => {
      const fade = wave.animate([{ opacity: 0.12 }, { opacity: 0 }], { duration: 220, easing: 'linear', fill: 'forwards' });
      fade.onfinish = () => box.remove();
    }, Math.max(0, 120 - (performance.now() - started)));
  };
  window.addEventListener('pointerup', release);
  window.addEventListener('pointercancel', release);
  host.addEventListener('pointerleave', release);
}, { passive: true });
