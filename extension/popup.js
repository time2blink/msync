// Окно расширения: что сохранить (ссылка, задача, заметка), название, адрес и текст — во «Входящие» MSync.
import { KINDS, loadCfg, configured, save, pageUrl, readJson } from './gh.js';
import { decrypt, logins, fillable, fillLogin } from './vault.js';

const $ = (s) => document.querySelector(s);
const form = $('#form'), status = $('#status');
let kind = 'link';
let tab = null;

function paintKinds() {
  $('#kinds').innerHTML = KINDS.map(([k, n]) => `<button type="button" role="radio" data-kind="${k}" aria-checked="${k === kind}" class="${k === kind ? 'on' : ''}">${n}</button>`).join('');
  $('#url-row').querySelector('input').required = kind === 'link';
}

async function init() {
  const c = await loadCfg();
  const { lastError } = await chrome.storage.local.get('lastError');
  if (!configured(c)) { $('#need').hidden = false; $('#setup').focus(); return; }
  [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const url = pageUrl(tab && tab.url);
  $('#pw-go').hidden = !(tab && fillable(tab.url));
  form.elements.title.value = (tab && tab.title) || '';
  form.elements.url.value = url;
  kind = url ? 'link' : 'note';
  paintKinds();
  form.hidden = false;
  if (lastError) { status.textContent = 'Прошлое сохранение из меню не удалось: ' + lastError; await chrome.storage.local.remove('lastError'); }
  form.elements.title.focus();
  form.elements.title.select();
}

$('#kinds').addEventListener('click', (e) => {
  const b = e.target.closest('[data-kind]');
  if (!b) return;
  kind = b.dataset.kind;
  paintKinds();
  $(`[data-kind="${kind}"]`).focus();
});
$('#kinds').addEventListener('keydown', (e) => {
  if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
  e.preventDefault();
  const i = KINDS.findIndex(([k]) => k === kind), n = KINDS.length;
  kind = KINDS[(i + (e.key === 'ArrowRight' ? 1 : n - 1)) % n][0];
  paintKinds();
  $(`[data-kind="${kind}"]`).focus();
});
form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = form.elements, entry = { kind, title: f.title.value, url: f.url.value.trim(), text: f.text.value };
  if (kind === 'link' && !pageUrl(entry.url) && !/^[\w-]+(\.[\w-]+)+/.test(entry.url)) { status.textContent = 'Для ссылки нужен адрес страницы'; f.url.focus(); return; }
  if (!entry.title.trim() && !entry.text.trim() && !entry.url) { status.textContent = 'Нечего сохранять: пустое название и текст'; return; }
  const go = $('#go');
  go.disabled = true;
  status.textContent = 'Сохраняю…';
  try {
    await save(await loadCfg(), entry);
    status.textContent = 'Сохранено. MSync заберёт при следующей синхронизации.';
    form.classList.add('done');
    setTimeout(() => window.close(), 1200);
  } catch (err) {
    status.textContent = err.message || 'Не удалось сохранить';
    go.disabled = false;
  }
});
// ---------- пароль для сайта (этап 13) ----------
// Расшифрованные записи живут только в этой переменной окна; окно закрылось — их нет.
let found = [];
const pwStatus = $('#pw-status');
const tabHost = () => new URL(tab.url).hostname.toLowerCase();
function showPw(on) {
  form.hidden = on;
  $('#pw').hidden = !on;
  if (on) { $('#pw-host').textContent = tabHost().replace(/^www\./, ''); $('#pw-open').elements.vp.focus(); }
  else $('#pw-go').focus();
}
function paintFound() {
  const list = $('#pw-list');
  list.replaceChildren(...found.map((f, i) => {
    const li = document.createElement('li');
    const t = document.createElement('span'); t.className = 't'; t.textContent = f.title;
    const u = document.createElement('span'); u.className = 'u'; u.textContent = f.login || 'без логина';
    const acts = document.createElement('span'); acts.className = 'acts';
    acts.innerHTML = `<button type="button" class="btn primary" data-fill="${i}">Подставить</button><button type="button" class="btn" data-copy="${i}" aria-label="Копировать пароль: ${f.title.replace(/[<>&"]/g, '')}">Копировать</button>`;
    li.append(t, u, acts);
    return li;
  }));
}
$('#pw-go').addEventListener('click', () => showPw(true));
$('#pw-back').addEventListener('click', (e) => { e.preventDefault(); found = []; paintFound(); pwStatus.textContent = ''; showPw(false); });
$('#pw-open').addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = e.target.elements, pass = f.vp.value, btn = $('#pw-unlock');
  btn.disabled = true;
  pwStatus.textContent = 'Открываю сейф…';
  try {
    const c = await loadCfg();
    const [blob, settings] = await Promise.all([readJson(c, 'vault.json'), readJson(c, 'settings.json')]);
    if (!blob) throw new Error('В репозитории данных нет сейфа');
    const doc = await decrypt(pass, blob);
    f.vp.value = '';
    found = logins(doc, settings, tabHost());
    paintFound();
    $('#pw-open').hidden = true;
    pwStatus.textContent = found.length ? `Найдено: ${found.length}. Нажмите «Подставить».` : `В сейфе нет логина для ${tabHost().replace(/^www\./, '')}. Нужна запись с адресом сайта и паролем, например типа «Логины».`;
    const first = $('[data-fill]');
    if (first) first.focus();
  } catch (err) {
    pwStatus.textContent = err.message || 'Не удалось открыть сейф';
    f.vp.select();
  } finally { btn.disabled = false; }
});
$('#pw-list').addEventListener('click', async (e) => {
  const fb = e.target.closest('[data-fill]'), cb = e.target.closest('[data-copy]');
  if (fb) {
    const it = found[+fb.dataset.fill];
    let r;
    try {
      [r] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, func: fillLogin, args: [tabHost(), it.login, it.pass] });
    } catch { pwStatus.textContent = 'Браузер не дал заполнить эту страницу. Скопируйте пароль.'; return; }
    const res = r && r.result;
    if (res === 'ok') { pwStatus.textContent = 'Подставлено.'; found = []; setTimeout(() => window.close(), 700); }
    else if (res === 'user') pwStatus.textContent = 'Подставлен логин. Пароль — на следующем шаге входа: нажмите кнопку расширения ещё раз.';
    else if (res === 'host') pwStatus.textContent = 'Страница сменилась. Откройте окно расширения заново.';
    else pwStatus.textContent = 'На странице не нашлось полей входа. Скопируйте пароль.';
  } else if (cb) {
    try { await navigator.clipboard.writeText(found[+cb.dataset.copy].pass); pwStatus.textContent = 'Пароль скопирован.'; }
    catch { pwStatus.textContent = 'Браузер не дал доступ к буферу обмена'; }
  }
});

$('#setup').addEventListener('click', () => chrome.runtime.openOptionsPage());
$('#opts').addEventListener('click', (e) => { e.preventDefault(); chrome.runtime.openOptionsPage(); });
init();
