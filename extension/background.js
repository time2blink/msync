// MSync — пункты в меню правой кнопки: ссылка или страница, выделенный текст заметкой или задачей.
// Итог показывает значок расширения: ✓ — сохранено, ! — ошибка (подробности — в окне расширения).
import { loadCfg, configured, save, pageUrl } from './gh.js';

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({ id: 'msync-page', title: 'Сохранить страницу в MSync', contexts: ['page'] });
    chrome.contextMenus.create({ id: 'msync-link', title: 'Сохранить ссылку в MSync', contexts: ['link'] });
    chrome.contextMenus.create({ id: 'msync-note', title: 'Выделенное — заметкой в MSync', contexts: ['selection'] });
    chrome.contextMenus.create({ id: 'msync-task', title: 'Выделенное — задачей в MSync', contexts: ['selection'] });
  });
});

async function badge(text, color) {
  await chrome.action.setBadgeBackgroundColor({ color });
  await chrome.action.setBadgeText({ text });
  setTimeout(() => chrome.action.setBadgeText({ text: '' }), 2500);
}

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  const c = await loadCfg();
  if (!configured(c)) { chrome.runtime.openOptionsPage(); return; }
  const page = pageUrl(tab && tab.url), title = (tab && tab.title) || '';
  const sel = (info.selectionText || '').trim();
  let entry;
  if (info.menuItemId === 'msync-link') entry = { kind: 'link', url: info.linkUrl, title: '', text: '' };
  else if (info.menuItemId === 'msync-page') entry = { kind: 'link', url: page, title, text: '' };
  else if (info.menuItemId === 'msync-note') entry = { kind: 'note', title, url: page, text: sel };
  else if (info.menuItemId === 'msync-task') {
    const [first, ...rest] = sel.split('\n'); // первая строка — название задачи, остальное — в заметку
    entry = { kind: 'task', title: first.trim().slice(0, 300), url: page, text: rest.join('\n').trim() };
  }
  else return;
  if (entry.kind === 'link' && !pageUrl(entry.url)) { await badge('!', '#d70015'); return; }
  try {
    await save(c, entry);
    await badge('✓', '#1f8a4c');
  } catch (e) {
    await chrome.storage.local.set({ lastError: e.message || 'Не удалось сохранить' });
    await badge('!', '#d70015');
  }
});
