import { MS } from './state.js';
import './store.js';
import './links.js';
// Входящие (этап 11): записи, которые приходят не из самого MSync, — из расширения браузера (файл
// inbox/<имя>.json в репозитории данных, его забирает синхронизация) и из «Поделиться» на телефоне
// (страница открывается с ?title=&text=&url=). Запись: { v: 1, kind: 'link' | 'task' | 'note', title, url, text, at }.
// Становится ссылкой («Ссылки»), задачей (в первый список) или заметкой в спейсе для входящих.
// id записи постоянный (ib-<имя файла>): два устройства, забравшие один файл, создают одну и ту же запись.

const S = () => MS.store;
const L = () => MS.links;
export const KINDS = [['link', 'Ссылка'], ['task', 'Задача'], ['note', 'Заметка']];
const CFG_ID = 'inbox-cfg';
const str = (v, n) => (typeof v === 'string' ? v.replace(/\r\n?/g, '\n').trim().slice(0, n) : '');
const line = (v, n) => str(v, n).replace(/\s+/g, ' ');
const URL_IN = /https?:\/\/[^\s<>"'«»]+/i;
const TAIL = /[.,;:!?)\]]+$/;

// Спейс для входящих: общий для всех устройств (запись в settings.json). Нет или удалён — первый спейс.
export function space() {
  const c = S().settings().items[CFG_ID];
  const id = c && !c.deleted ? c.space : '';
  const d = id && S().spaces().find((x) => x.id === id);
  return d || S().spaces()[0] || null;
}
export function setSpace(id) {
  S().put(S().settings(), { id: CFG_ID, type: 'inboxcfg', space: String(id) });
}

// Проверка записи из чужого источника. Ответ — чистая запись или null.
export function clean(e) {
  if (!e || typeof e !== 'object' || e.v !== 1 || !KINDS.some(([k]) => k === e.kind)) return null;
  const out = { kind: e.kind, title: line(e.title, 300), text: str(e.text, 20000), url: '' };
  const u = typeof e.url === 'string' ? L().normUrl(e.url.trim()) : '';
  if (u && u.length <= 2000) out.url = u;
  // На телефоне адрес часто приходит внутри текста («Заголовок https://…»).
  if (!out.url && out.text) {
    const m = out.text.match(URL_IN);
    const x = m && L().normUrl(m[0].replace(TAIL, ''));
    if (x && x.length <= 2000) { out.url = x; out.text = out.text.replace(m[0], '').trim(); }
  }
  if (out.kind === 'link' && !out.url) return null;
  if (!out.title && !out.text && !out.url) return null;
  return out;
}

function firstList(doc) {
  const lists = S().items(doc, 'list').sort((a, b) => (a.order || 0) - (b.order || 0));
  return lists.find((l) => !l.date) || lists[0] || null;
}

// Создать запись. id — постоянный id (у файла из inbox) или пустой (новая запись). Ответ:
// { item, doc } — создано; { dup: { doc, item } } — такая ссылка уже есть; { skip } — уже создано раньше; { error }.
export function apply(raw, id, docId) {
  const e = clean(raw);
  if (!e) return { error: 'Запись не подходит' };
  const doc = (docId && S().doc(docId)) || space();
  // Спейс только для чтения (общий, этап 12) записать нельзя: файл во «Входящих» ждёт.
  if (!doc || doc.id === MS.VAULT || (MS.shared && MS.shared.readonly(doc.id))) return { error: 'Нет спейса для входящих' };
  if (id && S().spaces().some((d) => d.items[id])) return { skip: true };
  const nid = id || MS.uid();
  if (e.kind === 'link') {
    const r = L().add(doc, e.url, S().spaces(), { id: nid, title: e.title });
    if (r.item && e.text) S().put(doc, { ...r.item, fields: { ...r.item.fields, note: e.text.slice(0, 5000) } });
    return r.item ? { item: doc.items[nid], doc } : r;
  }
  if (e.kind === 'task') {
    let list = firstList(doc);
    if (!list) list = S().put(doc, { id: MS.uid(), type: 'list', name: 'Входящие', order: 1 });
    const sibs = S().items(doc, 'task').filter((t) => t.listId === list.id && !t.done);
    const title = e.title || line(e.text, 300) || e.url;
    const note = [e.title && e.text ? e.text : '', e.url].filter(Boolean).join('\n\n');
    const item = S().put(doc, { id: nid, type: 'task', listId: list.id, title, note, due: '', done: false, doneAt: 0, pinned: false, subs: [], createdAt: Date.now(), order: Math.max(0, ...sibs.map((t) => t.order || 0)) + 1 });
    return { item, doc };
  }
  const body = [e.text, e.url && !e.text.includes(e.url) ? e.url : ''].filter(Boolean).join('\n\n');
  const item = S().put(doc, { id: nid, type: 'note', title: e.title || line(e.text, 80) || L().titleFrom(e.url), body, pinned: false, createdAt: Date.now() });
  return { item, doc };
}

// Имя файла из inbox → постоянный id записи.
export function idOf(name) {
  const base = String(name).replace(/\.json$/, '').replace(/[^\w-]/g, '').slice(-58);
  return base ? 'ib-' + base : '';
}

// Что пришло через «Поделиться» (адрес страницы): { title, text, url } или null.
export function fromQuery(search) {
  const q = new URLSearchParams(search || '');
  if (!['title', 'text', 'url'].some((k) => q.has(k))) return null;
  return { title: q.get('title') || '', text: q.get('text') || '', url: q.get('url') || '' };
}

export const inbox = { KINDS, space, setSpace, clean, apply, idOf, fromQuery };
MS.inbox = inbox;
