// MSync — расширение браузера (этап 11). Общая часть: настройки и запись во «Входящие».
// Запись кладётся файлом inbox/<время>-<случайное>.json в приватный репозиторий данных MSync;
// MSync забирает её при синхронизации и удаляет файл. Токен хранится только в этом браузере
// (chrome.storage.local) и уходит только на api.github.com.

export const KINDS = [['link', 'Ссылка'], ['task', 'Задача'], ['note', 'Заметка']];

export async function loadCfg() {
  const r = await chrome.storage.local.get(['repo', 'token']);
  return { repo: r.repo || '', token: r.token || '' };
}
export const configured = (c) => !!(c && /^[\w.-]+\/[\w.-]+$/.test(c.repo) && c.token);
export async function saveCfg(c) {
  await chrome.storage.local.set({ repo: c.repo.trim(), token: c.token.trim() });
}

const b64 = (s) => {
  const bytes = new TextEncoder().encode(s);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(bin);
};

async function gh(c, path, opts = {}) {
  let res;
  try {
    res = await fetch(`https://api.github.com/repos/${c.repo}${path}`, {
      ...opts,
      cache: 'no-store',
      headers: { Accept: opts.accept || 'application/vnd.github+json', Authorization: 'Bearer ' + c.token, 'X-GitHub-Api-Version': '2022-11-28', ...(opts.body ? { 'Content-Type': 'application/json' } : {}) },
    });
  } catch {
    throw new Error('Нет связи с GitHub');
  }
  if (res.status === 401) throw new Error('GitHub не принял токен');
  if (res.status === 403) throw new Error('У токена нет права Contents: Read and write на этот репозиторий');
  if (res.status === 404) { if (opts.soft) return null; throw new Error('Репозиторий не найден или токен его не видит'); }
  if (!res.ok) throw new Error('GitHub ответил ошибкой ' + res.status);
  return res.json();
}

// Проверка настроек: репозиторий виден и в него можно писать.
export async function check(c) {
  const r = await gh(c, '');
  if (r && r.permissions && r.permissions.push === false) throw new Error('Токен может только читать репозиторий');
  return true;
}

const clip = (s, n) => String(s || '').trim().slice(0, n);
// entry: { kind, title, url, text }. Ответ — имя файла во «Входящих».
export async function save(c, entry) {
  const body = { v: 1, kind: entry.kind, title: clip(entry.title, 300), url: clip(entry.url, 2000), text: clip(entry.text, 20000), at: Date.now(), from: 'browser' };
  const rnd = Array.from(crypto.getRandomValues(new Uint8Array(4)), (b) => b.toString(16).padStart(2, '0')).join('');
  const name = `${Date.now()}-${rnd}.json`;
  await gh(c, `/contents/inbox/${name}`, { method: 'PUT', body: JSON.stringify({ message: 'MSync: во входящие', content: b64(JSON.stringify(body, null, 2) + '\n') }) });
  return name;
}

// JSON-файл репозитория (этап 13: vault.json, settings.json). Нет файла — null. Файл больше 1 МБ GitHub
// отдаёт без содержимого: тогда берём его через Git Blobs API.
export async function readJson(c, path) {
  const r = await gh(c, `/contents/${path}`, { accept: 'application/vnd.github.object+json', soft: true });
  if (!r || r.type !== 'file') return null;
  let content = r.content;
  if (!content && r.encoding === 'none' && r.sha) { const b = await gh(c, `/git/blobs/${r.sha}`); content = b && b.content; }
  if (!content) return null;
  const bytes = Uint8Array.from(atob(content.replace(/\s/g, '')), (ch) => ch.charCodeAt(0));
  return JSON.parse(new TextDecoder().decode(bytes));
}

// Ссылка по умолчанию для страницы: обычные страницы — да, служебные (chrome://, файлы) — нет.
export const pageUrl = (u) => (/^https?:\/\//i.test(u || '') ? u : '');
