import { MS } from './state.js';
import './store.js';
// Учёт времени.
// Таймер один на все устройства: запись {id: 'timer', type: 'timer', space, task, start} в общих настройках
// (settings.json). Идущий таймер видно на другом устройстве после синхронизации, остановить можно с любого.
// В браузере у таймера есть копия под ключом ms:timer: по ней другие вкладки узнают о старте и остановке сразу.
// При остановке в спейс пишется запись {type: 'time', date, minutes, task?}. Её id выводится из времени старта:
// если один таймер остановили на двух устройствах до синхронизации, запись всё равно одна.
// Меньше минуты не записывается. Сейф не учитывается: его данные открываются только после пароля.
// Записи времени можно добавить и поправить вручную (addEntry, editEntry, removeEntry).

const KEY = 'ms:timer';
const TIMER = 'timer';
const S = () => MS.store;
const dstr = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const mirror = (it) => {
  try { if (it) localStorage.setItem(KEY, JSON.stringify(it)); else localStorage.removeItem(KEY); } catch { /* память браузера кончилась: вкладки узнают при синхронизации */ }
};

export function running() {
  const st = S().settings();
  const it = st && st.items[TIMER];
  return it && !it.deleted && it.start && it.space ? it : null;
}
// Таймер запущен на другом устройстве.
export const elsewhere = (r) => !!r && !!r.by && r.by !== MS.meta.dev;

export function start(spaceId, taskId) {
  if (running()) stop();
  const it = S().put(S().settings(), { id: TIMER, type: 'timer', space: spaceId, task: taskId || '', start: Date.now() });
  mirror(it);
  return it;
}

// Останавливает таймер и записывает время. Возвращает {space, minutes, task} или null, если нечего записывать.
export function stop() {
  const r = running();
  if (!r) return null;
  S().remove(S().settings(), TIMER, false, false);
  mirror(S().settings().items[TIMER]);
  const minutes = Math.round((Date.now() - r.start) / 60000);
  const doc = S().doc(r.space);
  if (minutes < 1 || !doc || doc.id === MS.VAULT) return null;
  const entry = { id: 'time-' + Math.floor(r.start).toString(36), type: 'time', date: dstr(new Date(r.start)), minutes };
  if (r.task && doc.items[r.task] && !doc.items[r.task].deleted) entry.task = r.task;
  S().put(doc, entry);
  return { space: r.space, minutes, task: entry.task || '' };
}

// При запуске. Таймер прежней версии жил только в этом браузере ({space, start} под ms:timer) — переносим в общие
// настройки. Копия, которая разошлась с настройками (таймер остановили на другом устройстве), обновляется.
export function init() {
  let old = null;
  try { old = JSON.parse(localStorage.getItem(KEY)); } catch { old = null; }
  if (old && old.start && old.space && !old.id && !running()) {
    mirror(S().put(S().settings(), { id: TIMER, type: 'timer', space: old.space, task: '', start: old.start }));
    return;
  }
  refreshMirror();
}
// После синхронизации: копия для вкладок такая же, как таймер в настройках.
export function refreshMirror() {
  const it = S().settings().items[TIMER] || null;
  let raw = null;
  try { raw = localStorage.getItem(KEY); } catch { raw = null; }
  if ((it ? JSON.stringify(it) : null) !== raw) mirror(it);
}
// Другая вкладка запустила или остановила таймер (событие storage по ms:timer).
export function fromMirror(raw) {
  let it = null;
  try { it = raw ? JSON.parse(raw) : null; } catch { it = null; }
  const st = S().settings();
  if (it && it.id === TIMER) st.items[TIMER] = it;
  else if (running()) st.items[TIMER] = { id: TIMER, type: 'timer', deleted: true, ...S().stamp() };
}

// Минуты по дням для одного спейса: {'2026-11-15': 95, ...}.
export function minutesByDay(doc) {
  const out = {};
  for (const it of S().items(doc, 'time')) out[it.date] = (out[it.date] || 0) + (it.minutes || 0);
  return out;
}
// Минуты по задачам спейса: {id задачи: минуты}.
export function minutesByTask(doc) {
  const out = {};
  for (const it of S().items(doc, 'time')) if (it.task) out[it.task] = (out[it.task] || 0) + (it.minutes || 0);
  return out;
}

// Сумма за период (дней назад от сегодня) для списка спейсов.
export function totalSince(spaces, days) {
  const fromIso = dstr(new Date(Date.now() - days * 864e5));
  return spaces.map((d) => {
    const sum = Object.entries(minutesByDay(d)).filter(([date]) => date >= fromIso).reduce((s, [, m]) => s + m, 0);
    return { space: d.id, name: d.name, minutes: sum };
  });
}
// Записи спейса за период, свежие сверху.
export function entries(doc, days = 3650) {
  const fromIso = dstr(new Date(Date.now() - days * 864e5));
  return S().items(doc, 'time').filter((it) => (it.date || '') >= fromIso)
    .sort((a, b) => (b.date || '').localeCompare(a.date || '') || (b.updatedAt || 0) - (a.updatedAt || 0));
}

const MAX_MIN = 24 * 60;
const clean = ({ date, minutes, task, note }) => {
  const m = Math.round(+minutes);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(date)) || !(m >= 1 && m <= MAX_MIN)) return null;
  const out = { date, minutes: m };
  if (task) out.task = String(task);
  if (note && String(note).trim()) out.note = String(note).trim().slice(0, 200);
  return out;
};
// Вручную: {date: 'ГГГГ-ММ-ДД', minutes: 1…1440, task?, note?}. null — дата или минуты не подходят.
export function addEntry(doc, e) {
  const c = clean(e);
  return c ? S().put(doc, { id: 'time-' + MS.uid(), type: 'time', ...c }) : null;
}
export function editEntry(doc, id, e) {
  const prev = doc.items[id], c = clean(e);
  if (!prev || prev.deleted || prev.type !== 'time' || !c) return null;
  return S().put(doc, { id, type: 'time', ...c });
}
export function removeEntry(doc, id) {
  const prev = doc.items[id];
  if (!prev || prev.type !== 'time') return false;
  S().remove(doc, id, false, false);
  return true;
}

// «90», «1:30», «1ч 30м», «1,5 ч», «45 мин» → минуты; null — не понять.
export function parseDuration(s) {
  const t = String(s || '').trim().toLowerCase().replace(/,/g, '.').replace(/\s+/g, ' ');
  if (!t) return null;
  let m = t.match(/^(\d{1,2}):([0-5]\d)$/);
  if (m) return +m[1] * 60 + +m[2];
  m = t.match(/^(\d+(?:\.\d+)?)$/);
  if (m) return Math.round(+m[1]);
  m = t.match(/^(?:(\d+(?:\.\d+)?) ?(?:ч|час|часа|часов|h)\.?)? ?(?:(\d+) ?(?:м|мин|минут|минуты|минута|m)\.?)?$/);
  if (m && (m[1] || m[2])) return Math.round((+m[1] || 0) * 60 + (+m[2] || 0));
  return null;
}
// 45 → «45 мин», 80 → «1 ч 20 мин», 120 → «2 ч».
export const fmt = (min) => {
  const m = Math.max(0, Math.round(min || 0));
  return m < 60 ? `${m} мин` : `${Math.floor(m / 60)} ч${m % 60 ? ` ${m % 60} мин` : ''}`;
};

export const time = {
  running, elsewhere, start, stop, init, refreshMirror, fromMirror,
  minutesByDay, minutesByTask, totalSince, entries, addEntry, editEntry, removeEntry, parseDuration, fmt,
};
MS.time = time;
