import { MS } from './state.js';
import './store.js';
import './features.js';
// План дня (этап 8): задачи всех спейсов на день — со сроком на этот день (и просроченные) и взятые в план.
// Порядок, время начала и заметка дня лежат в записи дня в общих настройках (settings.json):
// { id: 'dp-ГГГГММДД', type: 'dayplan', date, order: ['спейс:задача', ...], times: { 'спейс:задача': 'ЧЧ:ММ' }, note }.
// Сами задачи порядок дня не хранят: перестановка правит одну запись, а не файлы всех спейсов.

const S = () => MS.store;
const F = () => MS.features;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const HM = /^([01]\d|2[0-3]):[0-5]\d$/;
const KEY = /^[\w-]{1,64}:[\w-]{1,64}$/;
export const NOTE_MAX = 5000;
export const idOf = (date) => 'dp-' + date.replace(/-/g, '');
export const keyOf = (spaceId, id) => spaceId + ':' + id;
const pad = (n) => String(n).padStart(2, '0');
export function shift(date, n) {
  const [y, m, d] = date.split('-').map(Number);
  const x = new Date(y, m - 1, d + n);
  return `${x.getFullYear()}-${pad(x.getMonth() + 1)}-${pad(x.getDate())}`;
}

// Запись дня (пустая, если её ещё нет). Чужие значения отбрасываются: ключи и время идут в атрибуты.
export function day(date) {
  const st = S().settings();
  const r = st && st.items[idOf(date)];
  const ok = r && !r.deleted && r.type === 'dayplan';
  const order = ok && Array.isArray(r.order) ? [...new Set(r.order.filter((k) => typeof k === 'string' && KEY.test(k)))] : [];
  const times = {};
  if (ok && r.times && typeof r.times === 'object') for (const [k, v] of Object.entries(r.times)) if (KEY.test(k) && HM.test(String(v))) times[k] = v;
  return { id: idOf(date), type: 'dayplan', date, order, times, note: ok && typeof r.note === 'string' ? r.note.slice(0, NOTE_MAX) : '' };
}
function save(rec) {
  if (!DATE.test(rec.date)) return null;
  const st = S().settings();
  const prev = st.items[rec.id];
  const next = prev && !prev.deleted ? Object.assign(prev, rec) : { ...rec };
  if (!next.order.length) delete next.order;
  if (!Object.keys(next.times || {}).length) delete next.times;
  if (!next.note) delete next.note;
  return S().put(st, next);
}

// Задачи дня: [{ space, spaceName, item, key, late, planned, time }]. Сначала задачи со временем (по времени),
// дальше — в порядке дня; кого в порядке нет — как раньше: просроченные, со сроком, взятые в план.
export function rows(date) {
  const rec = day(date);
  const pos = new Map(rec.order.map((k, i) => [k, i]));
  const list = F().todayAcrossSpaces(date).map((r, i) => {
    const key = keyOf(r.space, r.item.id);
    return { ...r, key, time: rec.times[key] || '', n: pos.has(key) ? pos.get(key) : 1e6 + i };
  });
  return list.sort((a, b) => (!a.time ? 1 : 0) - (!b.time ? 1 : 0) || a.time.localeCompare(b.time) || a.n - b.n);
}
// Новый порядок дня — ключи в том порядке, в каком их расставили.
export function setOrder(date, keys) {
  const rec = day(date);
  rec.order = [...new Set(keys.filter((k) => KEY.test(k)))];
  return save(rec);
}
// Время начала: 'ЧЧ:ММ' или '' — убрать.
export function setTime(date, key, hm) {
  if (!KEY.test(key)) return null;
  const rec = day(date);
  if (hm && HM.test(hm)) rec.times[key] = hm; else delete rec.times[key];
  return save(rec);
}
export function setNote(date, text) {
  const rec = day(date);
  rec.note = String(text || '').slice(0, NOTE_MAX);
  return save(rec);
}
// Взять задачу в план на день (сегодня, завтра…).
export function add(doc, task, date) {
  if (!task || task.type !== 'task' || task.done) return null;
  task.plan = date;
  return S().put(doc, task);
}

// Незаконченное — на завтра: взятые в план переходят в план завтра, у задач со сроком сегодня и раньше
// срок становится завтрашним (время срока сохраняется). Порядок дня переходит в начало завтрашнего.
// Ответ: список для отмены [{ s, id, plan, due }].
export function carryOver(date) {
  const next = shift(date, 1);
  const list = rows(date);
  const undo = [];
  for (const r of list) {
    const doc = S().doc(r.space), t = doc && doc.items[r.item.id];
    if (!t || t.done || t.deleted) continue;
    undo.push({ s: r.space, id: t.id, plan: t.plan || '', due: t.due || '' });
    if (t.due && t.due <= date) t.due = next;
    if (t.plan) t.plan = next;
    if (!t.due && !t.plan) t.plan = next;
    S().put(doc, t);
  }
  if (undo.length) {
    const tom = day(next);
    tom.order = [...new Set([...list.map((r) => r.key), ...tom.order])];
    save(tom);
  }
  return undo;
}
export function undoCarry(undo) {
  for (const u of undo || []) {
    const doc = S().doc(u.s), t = doc && doc.items[u.id];
    if (!t || t.deleted) continue;
    t.plan = u.plan; t.due = u.due;
    S().put(doc, t);
  }
}

// Сделано за день во всех спейсах — задачи, закрытые в этот день.
export function doneOn(date) {
  const [y, m, d] = date.split('-').map(Number);
  const from = new Date(y, m - 1, d).getTime(), to = new Date(y, m - 1, d + 1).getTime();
  const out = [];
  const docs = [...S().spaces(), ...(MS.vault ? [MS.vault.doc] : [])];
  for (const doc of docs) {
    for (const t of S().items(doc, 'task')) if (t.done && t.doneAt >= from && t.doneAt < to) out.push({ space: doc.id, spaceName: doc.name, item: t, key: keyOf(doc.id, t.id) });
  }
  return out.sort((a, b) => (a.item.doneAt || 0) - (b.item.doneAt || 0));
}

export const plan = { NOTE_MAX, idOf, keyOf, shift, day, rows, setOrder, setTime, setNote, add, carryOver, undoCarry, doneOn };
MS.plan = plan;
