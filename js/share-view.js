import { MS } from './core/state.js';
import './core/crypto.js';
import { mdToHtml } from './core/features.js';
import './core/share.js';
// Страница просмотра общей ссылки. Только чтение: без данных MSync, без токена, без записи в хранилище.

// Ключ из адреса забираем в память и сразу убираем из адресной строки и истории браузера.
const hadHash = location.hash.length > 1;
const link = MS.share.parseLink(location.hash);
history.replaceState(null, '', location.pathname);

const THEMES = ['rose-dawn', 'tokyo-night', 'neon', 'neon-light', 'material', 'material-dark', 'apple', 'apple-dark', 'ocean'];
const root = document.getElementById('share');
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const when = (t) => new Date(t).toLocaleString('ru-RU', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });

function show(html) { root.innerHTML = html; }
function stop(title, text) {
  document.title = title;
  show(`<h1 class="share-title">${esc(title)}</h1><p class="share-text">${esc(text)}</p>`);
}

function toast(msg) {
  const el = document.getElementById('toast');
  el.innerHTML = `<span>${esc(msg)}</span>`;
  el.classList.add('on');
  clearTimeout(toast.t);
  toast.t = setTimeout(() => el.classList.remove('on'), 2600);
}

function render(note) {
  // Оформление отправителя: его тема и цвет спейса (оба проверяются, чужое значение не применяется).
  if (THEMES.includes(note.theme)) document.documentElement.dataset.theme = note.theme;
  if (/^#[0-9a-f]{6}$/i.test(note.accent || '')) document.documentElement.style.setProperty('--accent', note.accent);
  const title = note.title || 'Без названия';
  document.title = title;
  // Шапка — отдельный блок: тема «Оушен-драйв» ставит в неё картинку (одну из двух, у одной ссылки всегда одну и ту же).
  const art = 1 + (Math.abs(Math.floor(Number(note.exp) || 0)) % 2);
  show(`
    <header class="share-head" data-art="${art}">
      <h1 class="share-title">${esc(title)}</h1>
      <p class="share-meta">${link.once ? 'Заметка удалена с сервера: по этой ссылке её больше не открыть. Скопируйте нужное сейчас.' : `Только чтение. Ссылка действует до ${esc(when(note.exp))}.`}</p>
    </header>
    <div class="md-view share-body">${mdToHtml(note.body)}</div>
    <div class="share-foot"><button class="btn" id="copy">Скопировать текст</button></div>`);
  // Ссылки на другие заметки и картинки отправителя здесь не открываются: показываем их как текст.
  root.querySelectorAll('.wikilink').forEach((a) => { const s = document.createElement('span'); s.className = 'wikilink'; s.textContent = a.textContent; a.replaceWith(s); });
  root.querySelectorAll('.md-img').forEach((img) => { const s = document.createElement('span'); s.className = 'share-noimg'; s.textContent = img.alt ? `[картинка: ${img.alt}]` : '[картинка]'; img.replaceWith(s); });
  document.getElementById('copy').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(note.body || ''); toast('Скопировано'); } catch { toast('Браузер не дал доступ к буферу обмена'); }
  });
}

function askCode(env, error) {
  show(`
    <form class="share-code" id="code-form">
      <h1 class="share-title">Нужен код</h1>
      <p class="share-text">Отправитель защитил заметку кодом. Он должен был прислать его отдельно, не в том же сообщении, что ссылку.</p>
      <input name="code" aria-label="Код" placeholder="XXXX-XXXX-XXXX" autocomplete="off" autocapitalize="characters" spellcheck="false" required>
      <p class="gate-err" id="code-err">${esc(error || '')}</p>
      <button class="btn primary big">Открыть</button>
    </form>`);
  const form = document.getElementById('code-form');
  form.elements.code.focus();
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = form.querySelector('button');
    btn.disabled = true;
    try { await open(env, form.elements.code.value); } catch (err) {
      btn.disabled = false;
      document.getElementById('code-err').textContent = err.message === 'wrong-code' ? 'Код не подошёл. Проверьте его у отправителя.' : 'Не получилось открыть заметку.';
    }
  });
}

async function open(env, code) {
  const r = await MS.share.openShare(env, link.secret, code);
  if (r.expired) return stop('Срок ссылки истёк', `Ссылка действовала до ${when(r.exp)}. Попросите отправителя прислать новую.`);
  render(r.note);
}

// Одноразовая ссылка: сначала спрашиваем. Сканеры ссылок в почте и мессенджерах иногда открывают страницы сами —
// без кнопки они «съели» бы ссылку раньше человека.
function gateOnce() {
  show(`
    <h1 class="share-title">Одноразовая заметка</h1>
    <p class="share-text">Её можно открыть только один раз: при открытии она удалится с сервера. Скопируйте нужное сразу${link.needCode ? ', а код держите под рукой' : ''}.</p>
    <div class="share-foot"><button class="btn primary big" id="open-once">Открыть заметку</button></div>`);
  document.getElementById('open-once').addEventListener('click', start, { once: true });
}

async function start() {
  let r;
  try { r = await MS.share.fetchShare(link.id); } catch {
    return stop('Не удалось открыть', 'Сервер не ответил. Проверьте интернет и обновите страницу. Ссылка уже убрана из адресной строки — откройте её снова из сообщения.');
  }
  if (r.gone) return stop('Ссылка больше не работает', link.once ? 'Одноразовую заметку уже открыли, отозвали или срок истёк. Если это были не вы — сообщите отправителю.' : 'Отправитель отозвал её или срок истёк. Попросите прислать новую.');
  if (r.expired) return stop('Срок ссылки истёк', `Ссылка действовала до ${when(r.exp)}. Попросите отправителя прислать новую.`);
  if (r.env.code) return askCode(r.env);
  try { await open(r.env, ''); } catch {
    stop('Ссылка повреждена', 'Заметку не удалось расшифровать: часть ссылки потерялась. Попросите отправителя прислать её ещё раз.');
  }
}

(async () => {
  if (!hadHash) return stop('Откройте ссылку из сообщения', 'Ключ к заметке есть только в самой ссылке. После открытия он убирается из адресной строки, поэтому после обновления страницы заметку не показать. Откройте ссылку из сообщения ещё раз.');
  if (!link) return stop('Ссылка неполная', 'Скорее всего, она обрезалась при копировании. Попросите отправителя прислать её ещё раз целиком.');
  if (link.once) return gateOnce();
  start();
})();
