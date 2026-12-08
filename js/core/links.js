import { MS } from './state.js';
import './store.js';
import './schema.js';
import './share.js';
// Ссылки (этап 7). Ссылка — запись готового типа «Ссылки» (id ty-link, основа «Запись»): адрес, статус
// («Прочитать» / «Прочитано»), заметка. Заголовок, описание и картинку страницы достаёт сервер ссылок
// (Worker, /meta) по ключу владельца из share.json; без ключа у ссылки остаётся адрес вместо заголовка.
// Описание лежит в записи: meta = { title, desc, site, image, sig, at }. Картинку показывает тот же
// сервер (/img) по подписи из ответа /meta: странице не нужно пускать картинки с чужих сайтов.
// Повторов нет: одинаковая ссылка (без www, меток utm_* и т. п., «/» в конце) не сохраняется второй раз.
// Ссылки сейфа на сервер не уходят.

export const TYPE_ID = 'ty-link';
export const LOCKED = new Set(['url', 'state']);
export const TODO = 'Прочитать';
export const DONE = 'Прочитано';
const BASE_DEFS = [
  { key: 'url', label: 'Адрес', kind: 'url' },
  { key: 'state', label: 'Статус', kind: 'select', options: [TODO, DONE] },
  { key: 'note', label: 'Заметка', kind: 'longtext', hint: 'Зачем сохранили, что важно' },
];
const S = () => MS.store;
const X = () => MS.schema;

// ---------- тип «Ссылки» ----------
export const type = () => X().typeById(TYPE_ID);
export function ensureType() {
  const st = S().settings();
  const raw = st.items[TYPE_ID];
  const ty = raw && !raw.deleted ? X().normType(raw) : null;
  if (ty) {
    let changed = false;
    const defs = ty.defs.map((d) => {
      const base = BASE_DEFS.find((b) => b.key === d.key && LOCKED.has(b.key));
      if (!base) return d;
      if (d.kind === base.kind && (base.kind !== 'select' || [TODO, DONE].every((o) => d.options.includes(o)))) return d;
      changed = true;
      return { ...base, label: d.label || base.label, ...(base.kind === 'select' ? { options: [...new Set([TODO, DONE, ...(d.options || [])])] } : {}) };
    });
    const missing = BASE_DEFS.filter((b) => LOCKED.has(b.key) && !defs.some((d) => d.key === b.key));
    if (!changed && !missing.length) return ty;
    return X().saveType({ ...ty, defs: [...missing, ...defs] });
  }
  const order = Math.max(0, ...X().types({ all: true }).map((t) => t.order)) + 1;
  S().put(st, { id: TYPE_ID, type: 'schema', name: 'Ссылки', base: 'record', defs: BASE_DEFS.map((d) => ({ ...d, ...(d.options ? { options: [...d.options] } : {}) })), order });
  return type();
}

// ---------- адрес ----------
// Адрес из ввода: «example.com/x» → https://example.com/x. Не http(s) — null.
export function normUrl(s) {
  let t = String(s || '').trim();
  if (!t || /\s/.test(t) || t.length > 2000) return null;
  if (!/^[a-z][a-z0-9+.-]*:/i.test(t)) {
    if (!/^[\w-]+(\.[\w-]+)+(:\d+)?([/?#].*)?$/.test(t)) return null;
    t = 'https://' + t;
  }
  let u;
  try { u = new URL(t); } catch { return null; }
  if ((u.protocol !== 'https:' && u.protocol !== 'http:') || !u.hostname.includes('.')) return null;
  return u.href;
}
// Текст целиком — одна ссылка (вставка из буфера, строка ввода).
export const extractUrl = (text) => normUrl(String(text || '').trim());
// Метки рекламы и источника: на страницу не влияют, для поиска повторов не считаются.
const TRACK = /^(utm_[a-z_]+|fbclid|gclid|yclid|dclid|msclkid|mc_cid|mc_eid|igshid|_hsenc|_hsmi|ref_src|si|feature|from)$/i;
// Ключ для повторов: хост без www и m., путь без «/» в конце, параметры без меток и по порядку, без #
// (кроме «#/…» и «#!…» у одностраничных сайтов). youtu.be/ID — то же, что youtube.com/watch?v=ID.
export function urlKey(s) {
  const h = normUrl(s);
  if (!h) return '';
  const u = new URL(h);
  let host = u.hostname.toLowerCase().replace(/^(www|m)\./, '');
  let path = u.pathname.replace(/\/+$/, '');
  const params = [...u.searchParams.entries()].filter(([k]) => !TRACK.test(k));
  if (host === 'youtu.be' && path.length > 1) { params.push(['v', path.slice(1)]); host = 'youtube.com'; path = '/watch'; }
  params.sort(([a, x], [b, y]) => a.localeCompare(b) || x.localeCompare(y));
  const q = params.length ? '?' + params.map(([k, v]) => `${k}=${v}`).join('&') : '';
  const hash = /^#[!/]/.test(u.hash) ? u.hash : '';
  return host + (u.port ? ':' + u.port : '') + path + q + hash;
}
// Название, пока описания нет: «example.com/путь».
export function titleFrom(url) {
  try {
    const u = new URL(url);
    const p = decodeURIComponent(u.pathname).replace(/\/+$/, '');
    const t = u.hostname.replace(/^www\./, '') + (p.length > 1 ? p : '');
    return t.length > 80 ? t.slice(0, 79) + '…' : t;
  } catch { return String(url).slice(0, 80); }
}
export const host = (url) => { try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return ''; } };

// ---------- ссылки ----------
export const isLink = (it) => !!it && !it.deleted && it.type === 'record' && it.kind === TYPE_ID;
export const urlOf = (it) => (it && it.fields && typeof it.fields.url === 'string' ? it.fields.url : '');
export const isRead = (it) => !!(it && it.fields && it.fields.state === DONE);
export const linksOf = (doc) => (doc ? Object.values(doc.items).filter(isLink) : []);
// Уже сохранённая такая же ссылка: { doc, item } или null.
export function findDup(docs, url) {
  const k = urlKey(url);
  if (!k) return null;
  for (const d of docs) for (const it of linksOf(d)) if (urlKey(urlOf(it)) === k) return { doc: d, item: it };
  return null;
}
// Сохранить ссылку. Ответ: { item } | { dup: { doc, item } } | { error }.
// opts: id — свой id (входящие, этап 11), title — название вместо адреса.
export function add(doc, text, docs, opts = {}) {
  const url = normUrl(text);
  if (!url) return { error: 'Это не похоже на ссылку: нужен адрес вида example.com или https://…' };
  const dup = findDup(docs || [doc], url);
  if (dup) return { dup };
  ensureType();
  const item = S().put(doc, { id: opts.id || MS.uid(), type: 'record', kind: TYPE_ID, title: opts.title || titleFrom(url), titleAuto: !opts.title, createdAt: Date.now(), fields: { url, state: TODO } });
  return { item };
}
export function setRead(doc, id, on) {
  const it = doc && doc.items[id];
  if (!isLink(it)) return;
  S().put(doc, { ...it, fields: { ...it.fields, state: on ? DONE : TODO } });
}

// ---------- описание страницы ----------
let noKeyUntil = 0;
// Описание с сервера ссылок: { title, desc, site, image, sig, url } или { error: 'key' | 'fail' }.
export async function fetchMeta(url) {
  if (Date.now() < noKeyUntil) return { error: 'key' };
  const key = await MS.share.serverKey();
  if (!key) { noKeyUntil = Date.now() + 60000; return { error: 'key' }; }
  try {
    const res = await fetch(MS.share.SERVER + '/meta?url=' + encodeURIComponent(url), { cache: 'no-store', headers: { 'X-MSync-Key': key } });
    if (res.status === 401) return { error: 'key' };
    if (!res.ok) return { error: 'fail' };
    const j = await res.json();
    return j && typeof j === 'object' && !j.error ? j : { error: 'fail' };
  } catch { return { error: 'fail' }; }
}
const s = (v, n) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, n) : '');
// Записать описание в ссылку. Название меняется, только если его не правили руками (titleAuto).
export function applyMeta(doc, id, m) {
  const it = doc && doc.items[id];
  if (!isLink(it) || !m) return false;
  const meta = { title: s(m.title, 300), desc: s(m.desc, 500), site: s(m.site, 100), at: Date.now() };
  if (typeof m.image === 'string' && /^https?:\/\//.test(m.image) && /^[\w-]{10,64}$/.test(String(m.sig || ''))) { meta.image = m.image.slice(0, 2000); meta.sig = m.sig; }
  const next = { ...it, meta };
  if (it.titleAuto && meta.title) { next.title = meta.title; delete next.titleAuto; }
  S().put(doc, next);
  return true;
}
// Достать и записать описание: 'ok' | 'nokey' (нет ключа к серверу) | 'fail' (сайт или сервер не ответил) | 'skip'.
export async function enrich(doc, id) {
  if (!doc || doc.id === MS.VAULT) return 'skip';
  const it = doc.items[id];
  const url = normUrl(urlOf(it));
  if (!isLink(it) || !url) return 'skip';
  const m = await fetchMeta(url);
  if (m.error) return m.error === 'key' ? 'nokey' : 'fail';
  // Пока ждали ответа, синхронизация могла заменить спейс: пишем в нынешний.
  const d = (S().doc && S().doc(doc.id)) || doc;
  return applyMeta(d, id, m) ? 'ok' : 'skip';
}
// Адрес картинки через сервер ссылок (по подписи) или ''.
export function imgSrc(it) {
  const m = it && it.meta;
  return m && m.image && m.sig ? `${MS.share.SERVER}/img?u=${encodeURIComponent(m.image)}&s=${encodeURIComponent(m.sig)}` : '';
}

export const links = {
  TYPE_ID, LOCKED, TODO, DONE, type, ensureType, normUrl, extractUrl, urlKey, titleFrom, host, isLink, urlOf, isRead, linksOf,
  findDup, add, setRead, fetchMeta, applyMeta, enrich, imgSrc,
};
MS.links = links;
