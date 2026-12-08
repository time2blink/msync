// Окно расширения: что сохранить (ссылка, задача, заметка), название, адрес и текст — во «Входящие» MSync.
import { KINDS, loadCfg, configured, save, pageUrl } from './gh.js';

const $ = (s) => document.querySelector(s);
const form = $('#form'), status = $('#status');
let kind = 'link';

function paintKinds() {
  $('#kinds').innerHTML = KINDS.map(([k, n]) => `<button type="button" role="radio" data-kind="${k}" aria-checked="${k === kind}" class="${k === kind ? 'on' : ''}">${n}</button>`).join('');
  $('#url-row').querySelector('input').required = kind === 'link';
}

async function init() {
  const c = await loadCfg();
  const { lastError } = await chrome.storage.local.get('lastError');
  if (!configured(c)) { $('#need').hidden = false; $('#setup').focus(); return; }
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const url = pageUrl(tab && tab.url);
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
$('#setup').addEventListener('click', () => chrome.runtime.openOptionsPage());
$('#opts').addEventListener('click', (e) => { e.preventDefault(); chrome.runtime.openOptionsPage(); });
init();
