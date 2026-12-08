import { MS } from './state.js';
import './store.js';
import './history.js';
// Функции очереди 1 и 2: теги, закрепление, статусы, повторы, перенос в сейф, Markdown,
// сегодня по всем работам, шаблоны списков и ежедневные копии.
// Здесь только логика и данные. Экраны — в js/ui.

const S = () => MS.store;

// ---------- теги и ссылки ----------
// Тег пишется как #слово, вложенный через слэш: #сервер/доступы. Регистр не важен.
const TAG_RE = /(^|[\s(,;])#([\p{L}\d_][\p{L}\d_\-/]*)/gu;
export function tagsOf(text) {
  const out = new Set();
  for (const m of String(text || '').matchAll(TAG_RE)) out.add(m[2].toLowerCase().replace(/\/+$/, ''));
  return [...out];
}

// Текст записи для тегов: название, заметка, тело и значения своих полей (без секретов).
const TAGGED = new Set(['task', 'note', 'record']);
const textOf = (it) => (it.title || '') + ' ' + (it.note || '') + ' ' + (it.body || '') + (it.fields && MS.schema ? ' ' + MS.schema.fieldsText(it) : '');

// Все теги спейса со счётчиками. «сервер/доступы» засчитывается и в «сервер».
export function allTags(doc) {
  const count = new Map();
  for (const it of Object.values(doc.items)) {
    if (it.deleted || !TAGGED.has(it.type)) continue;
    const seen = new Set();
    for (const tag of tagsOf(textOf(it))) {
      const parts = tag.split('/');
      for (let i = 1; i <= parts.length; i++) seen.add(parts.slice(0, i).join('/'));
    }
    for (const tag of seen) count.set(tag, (count.get(tag) || 0) + 1);
  }
  return [...count.entries()].map(([tag, n]) => ({ tag, count: n })).sort((a, b) => a.tag.localeCompare(b.tag));
}

// Элементы с тегом, включая вложенные.
export function itemsWithTag(doc, tag) {
  const t = tag.toLowerCase();
  return Object.values(doc.items).filter((it) => !it.deleted && TAGGED.has(it.type) &&
    tagsOf(textOf(it)).some((x) => x === t || x.startsWith(t + '/')));
}

// ---------- ссылки между заметками и обратные ссылки ----------
// [[название заметки]] — ссылка на другую заметку (или задачу) этой же работы.
export function wikiLinksOf(text) {
  return [...String(text || '').matchAll(/\[\[([^\]\n]+)\]\]/g)].map((m) => m[1].trim()).filter(Boolean);
}

// Найти элемент по названию (без учёта регистра). Сначала заметки, потом задачи.
export function findByTitle(doc, title) {
  const t = String(title).trim().toLowerCase();
  const items = Object.values(doc.items).filter((it) => !it.deleted && (it.type === 'note' || it.type === 'task'));
  return items.find((it) => it.type === 'note' && (it.title || '').trim().toLowerCase() === t)
    || items.find((it) => (it.title || '').trim().toLowerCase() === t) || null;
}

// Что ссылается на элемент: заметки и задачи, где написано [[его название]].
export function backlinksOf(doc, item) {
  const t = (item.title || '').trim().toLowerCase();
  if (!t) return [];
  return Object.values(doc.items).filter((it) => {
    if (it.deleted || it.id === item.id || (it.type !== 'note' && it.type !== 'task')) return false;
    return wikiLinksOf(it.body || '').concat(wikiLinksOf(it.note || '')).some((x) => x.toLowerCase() === t);
  });
}

// Оглавление: заголовки из Markdown, по порядку, с номером для перехода.
export function headingsOf(src) {
  const out = [];
  String(src || '').split('\n').forEach((line) => {
    const m = line.match(/^(#{1,3})\s+(.*)$/);
    if (m) out.push({ level: m[1].length, text: m[2].trim(), id: 'h' + out.length });
  });
  return out;
}

export function linksOf(text) {
  return [...String(text || '').matchAll(/https?:\/\/[^\s)<>"]+/g)].map((m) => m[0]);
}

// ---------- закрепление ----------
export function togglePin(doc, id) {
  const it = doc.items[id];
  if (!it) return null;
  it.pinned = !it.pinned;
  return S().put(doc, it);
}

// Закреплённые сверху, потом по времени правки.
// Закреплённые всегда сверху. by: 'updated' — недавно изменённые первыми (по умолчанию), 'created' — недавно
// созданные, 'title' — по алфавиту.
export function sortNotes(list, by = 'updated') {
  const key = by === 'title' ? (a, b) => (a.title || '').localeCompare(b.title || '', 'ru', { sensitivity: 'base' })
    : by === 'created' ? (a, b) => (b.createdAt || b.updatedAt || 0) - (a.createdAt || a.updatedAt || 0)
      : (a, b) => (b.updatedAt || 0) - (a.updatedAt || 0);
  return list.slice().sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || key(a, b));
}
// Поиск по заметкам: все слова запроса есть в названии или тексте (без учёта регистра и «ё»).
export function filterNotes(list, q) {
  const norm = (s) => String(s || '').toLowerCase().replace(/ё/g, 'е');
  const words = norm(q).split(/\s+/).filter(Boolean);
  if (!words.length) return list;
  return list.filter((n) => { const hay = norm(n.title) + '\n' + norm(n.body); return words.every((w) => hay.includes(w)); });
}

// Быстрый доступ: закреплённые задачи и заметки по всем открытым спейсам.
export function pinnedEverywhere() {
  const out = [];
  for (const d of S().spaces()) {
    for (const it of Object.values(d.items)) if (it.pinned && !it.deleted) out.push({ space: d.id, spaceName: d.name, item: it });
  }
  if (MS.vault) for (const it of Object.values(MS.vault.doc.items)) if (it.pinned && !it.deleted) out.push({ space: MS.VAULT, spaceName: 'Сейф', item: it });
  return out;
}

// ---------- статусы (доска) ----------
export const STATUSES = [['todo', 'Сделать'], ['doing', 'В работе'], ['done', 'Готово']];
// Статус задачи — id колонки доски. Отмеченная задача всегда в «готово» ('done').
// С колонками (cols) статус, которого на доске нет (колонку удалили), — первая колонка.
export function statusOf(t, cols) {
  if (t.done) return 'done';
  const s = t.status && t.status !== 'done' ? t.status : 'todo';
  if (!cols) return s;
  return cols.some((c) => c.id === s && c.kind !== 'done') ? s : cols[0].id;
}

// ---------- колонки доски ----------
// Колонки спейса — запись {id: 'board', type: 'board', cols: [...]} (записью, а не полем файла: см. store.js).
// Колонка: id, name, color ('' — без цвета), limit (0 — без лимита), kind: 'todo' | 'doing' | 'done'.
// «Готово» одна и всегда последняя, её id 'done': туда попадают отмеченные задачи. Без записи — три колонки.
export const BOARD_ID = 'board';
const DONE_COL = { id: 'done', name: 'Готово', kind: 'done', color: '', limit: 0 };
export const BOARD_DEFAULT = [
  { id: 'todo', name: 'Сделать', kind: 'todo', color: '', limit: 0 },
  { id: 'doing', name: 'В работе', kind: 'doing', color: '', limit: 3 },
  DONE_COL,
];
const COL_COLOR = /^#[0-9a-f]{6}$/i;
function cleanCol(c, done) {
  const name = String((c && c.name) || '').trim().slice(0, 40) || (done ? DONE_COL.name : 'Колонка');
  const limit = Math.max(0, Math.min(99, Math.floor(+(c && c.limit) || 0)));
  return {
    id: done ? 'done' : String(c.id), name, kind: done ? 'done' : c.kind === 'doing' ? 'doing' : 'todo',
    color: COL_COLOR.test(String(c && c.color)) ? c.color : '', limit: done ? 0 : limit,
  };
}
// Колонки в рабочем виде: открытые по порядку (без повторов id, хотя бы одна) и «готово» в конце.
export function normCols(cols) {
  const seen = new Set();
  const open = (Array.isArray(cols) ? cols : [])
    .filter((c) => c && typeof c === 'object' && c.id && c.id !== 'done' && c.kind !== 'done' && !seen.has(String(c.id)) && seen.add(String(c.id)))
    .map((c) => cleanCol(c, false));
  const done = (Array.isArray(cols) ? cols : []).find((c) => c && (c.id === 'done' || c.kind === 'done'));
  return [...(open.length ? open : BOARD_DEFAULT.slice(0, 2).map((c) => ({ ...c }))), cleanCol(done || DONE_COL, true)];
}
export function boardCols(doc) {
  const b = doc && doc.items[BOARD_ID];
  return normCols(b && b.type === 'board' && !b.deleted ? b.cols : BOARD_DEFAULT);
}
// Новые колонки доски. Задачи из колонок, которых больше нет, переходят:
// map[старый id] → новый id (так переносит шаблон: по месту колонки), иначе в первую колонку.
// Возвращает, сколько задач перенесено.
export function setBoardCols(doc, cols, map = {}) {
  const next = normCols(cols);
  const ids = new Set(next.map((c) => c.id));
  const prev = boardCols(doc);
  let moved = 0;
  for (const t of S().items(doc, 'task')) {
    if (t.done) continue;
    const s = statusOf(t, prev);
    const to = ids.has(s) ? s : (map[s] && ids.has(map[s]) ? map[s] : next[0].id);
    if (to !== (t.status || 'todo')) { t.status = to; S().put(doc, t); moved++; }
  }
  const same = JSON.stringify(next) === JSON.stringify(normCols(BOARD_DEFAULT));
  const had = doc.items[BOARD_ID] && !doc.items[BOARD_ID].deleted;
  // Три стандартные колонки — это и есть «без записи»: запись не заводим, а заведённую убираем.
  if (same) { if (had) S().remove(doc, BOARD_ID, false, false); }
  else S().put(doc, { id: BOARD_ID, type: 'board', cols: next });
  return moved;
}
// Шаблон на доску: колонки получают новые id, задачи переходят по месту колонки
// (вторая колонка → во вторую; если новых колонок меньше — в последнюю открытую).
// prev — колонки, на место которых встаёт шаблон (в окне настройки — черновик). Возвращает {cols, map} для setBoardCols.
export function templateCols(prev, tpl) {
  const t = normCols((tpl.cols || []).map((c, i) => ({ ...c, id: 'tpl' + i }))); // у колонок шаблона нет id
  const open = t.filter((c) => c.kind !== 'done').map((c, i) => ({ ...c, id: i === 0 ? 'todo' : i === 1 && c.kind === 'doing' ? 'doing' : 'c-' + MS.uid() }));
  const map = {};
  normCols(prev).filter((c) => c.kind !== 'done').forEach((c, i) => { map[c.id] = open[Math.min(i, open.length - 1)].id; });
  return { cols: [...open, t[t.length - 1]], map };
}
export function applyBoardTemplate(doc, tpl) {
  const { cols, map } = templateCols(boardCols(doc), tpl);
  return setBoardCols(doc, cols, map);
}
// Шаблоны досок: встроенные и свои (записи {type: 'board-tpl'} в settings.json, общие для всех устройств).
const tc = (name, kind = 'todo', limit = 0) => ({ name, kind, limit, color: '' });
export const BOARD_TEMPLATES = [
  { name: 'Простая', builtin: true, cols: [tc('Сделать'), tc('В работе', 'doing', 3), { ...tc('Готово', 'done') }] },
  { name: 'Статьи', builtin: true, cols: [tc('Идеи'), tc('Пишу', 'doing', 2), tc('Редактура', 'doing'), { ...tc('Опубликовано', 'done') }] },
  { name: 'Разработка', builtin: true, cols: [tc('Бэклог'), tc('В работе', 'doing', 3), tc('Проверка', 'doing'), { ...tc('Готово', 'done') }] },
  { name: 'Продажи', builtin: true, cols: [tc('Лиды'), tc('Переговоры', 'doing'), tc('Счёт выставлен', 'doing'), { ...tc('Закрыто', 'done') }] },
];
export function boardTemplates() {
  const byName = new Map();
  for (const t of S().items(S().settings(), 'board-tpl')) {
    const name = typeof t.name === 'string' ? t.name.trim() : '';
    if (!name || !Array.isArray(t.cols)) continue;
    const prev = byName.get(name);
    if (prev && !S().newer(t, prev)) continue;
    byName.set(name, t);
  }
  const own = [...byName.values()].sort((a, b) => a.name.localeCompare(b.name, 'ru'))
    .map((t) => ({ name: t.name.trim(), cols: normCols(t.cols.map((c, i) => ({ ...c, id: 'tpl' + i }))) }));
  return [...BOARD_TEMPLATES.filter((b) => !byName.has(b.name)), ...own];
}
export function saveBoardTemplate(name, cols) {
  const doc = S().settings();
  const same = S().items(doc, 'board-tpl').filter((t) => String(t.name || '').trim() === name);
  same.slice(1).forEach((t) => S().remove(doc, t.id));
  // В шаблоне без id: у каждой доски свои.
  return S().put(doc, { id: same.length ? same[0].id : MS.uid(), type: 'board-tpl', name,
    cols: normCols(cols).map(({ name: n, kind, color, limit }) => ({ name: n, kind, color, limit })) });
}
export function removeBoardTemplate(name) {
  const doc = S().settings();
  const gone = S().items(doc, 'board-tpl').filter((t) => String(t.name || '').trim() === name);
  gone.forEach((t) => S().remove(doc, t.id));
  return gone.length > 0;
}
// Задачи на доске: все или только одного списка ('list:<id>') или тега ('tag:<имя>').
export function boardTasks(doc, scope) {
  const all = S().items(doc, 'task');
  if (!scope) return all;
  if (scope.startsWith('list:')) { const id = scope.slice(5); return all.filter((t) => t.listId === id); }
  if (scope.startsWith('tag:')) { const tag = scope.slice(4); return all.filter((t) => tagsOf((t.title || '') + ' ' + (t.note || '')).includes(tag)); }
  return all;
}
export function setStatus(doc, task, status) {
  task.status = status;
  task.done = status === 'done';
  task.doneAt = task.done ? Date.now() : 0;
  return S().put(doc, task);
}

// ---------- повторы ----------
export const REPEATS = [['', 'не повторять'], ['daily', 'каждый день'], ['weekdays', 'по будням'], ['weekly', 'каждую неделю'], ['monthly', 'каждый месяц']];
// Следующий срок повторяющейся задачи. По будням — пропуская субботу и воскресенье. Каждый месяц — то же
// число, а если его в месяце нет (31-е в ноябре) — последний день месяца. dom — исходное число месяца, чтобы
// после февраля задача на 31-е вернулась на 31-е, а не осталась на 28-м.
export function nextDue(iso, repeat, dom) {
  if (repeat === 'monthly') {
    const [y, m, d] = iso.split('-').map(Number);
    const last = new Date(y, m + 1, 0).getDate(); // последний день следующего месяца
    const x = new Date(y, m, Math.min(dom || d, last));
    return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
  }
  if (repeat === 'weekdays') {
    let n = addDays(iso, 1);
    for (;;) { const [y, m, d] = n.split('-').map(Number); const wd = new Date(y, m - 1, d).getDay(); if (wd !== 0 && wd !== 6) return n; n = addDays(n, 1); }
  }
  return addDays(iso, repeat === 'weekly' ? 7 : 1);
}
function addDays(iso, n) {
  const [y, m, d] = iso.split('-').map(Number);
  const x = new Date(y, m - 1, d + n);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
}
// Закрыть задачу. Если она повторяется, создаётся следующая с новым сроком.
export function completeTask(doc, task) {
  setStatus(doc, task, 'done');
  if (!task.repeat || !task.due) return null;
  const dom = task.repeat === 'monthly' ? (task.dom || +task.due.slice(8)) : 0;
  const next = {
    ...task, id: MS.uid(), due: nextDue(task.due, task.repeat, dom), dom, done: false, doneAt: 0, status: 'todo', plan: '',
    subs: (task.subs || []).map((s) => ({ t: s.t, d: false })),
  };
  return S().put(doc, next);
}

// ---------- быстрый ввод фразой ----------
// «позвонить Саше завтра #работа» → срок завтра, название остаётся как написано: слова срока не вырезаются,
// иначе фраза теряет смысл («запланировать на завтра #работа» превращалось в «запланировать на #работа»).
// Понимает: сегодня, завтра, послезавтра, дни недели («в пятницу», «пт»), «через N дней»,
// «через неделю», «через N недель», даты 28.11, 28.11.2026 и 28.11.26 (месяц двумя цифрами, чтобы
// «1.5 кг» не стало датой). Теги остаются в названии.
// today — строка YYYY-MM-DD, от неё считаются все сроки, поэтому результат предсказуем и проверяем.
const WEEKDAYS = {
  'понедельник': 1, 'пн': 1, 'вторник': 2, 'вт': 2, 'среда': 3, 'среду': 3, 'ср': 3, 'четверг': 4, 'чт': 4,
  'пятница': 5, 'пятницу': 5, 'пт': 5, 'суббота': 6, 'субботу': 6, 'сб': 6, 'воскресенье': 0, 'вс': 0,
};
// Слово целиком: «завтрак» — не «завтра», «28.11.2026» — не «28.11» с хвостом.
const B = '(?<![\\p{L}\\d_])';
const E = '(?![\\p{L}\\d_])';
const QUICK = [
  [new RegExp(`${B}(сегодня|послезавтра|завтра)${E}`, 'iu'), (m, t) => addDays(t, { 'сегодня': 0, 'завтра': 1, 'послезавтра': 2 }[m[1].toLowerCase()])],
  [new RegExp(`${B}через\\s+(\\d{1,3})\\s+(день|дня|дней|неделю|недели|недель)${E}`, 'iu'), (m, t) => addDays(t, +m[1] * (/^нед/i.test(m[2]) ? 7 : 1))],
  [new RegExp(`${B}через\\s+неделю${E}`, 'iu'), (m, t) => addDays(t, 7)],
  [new RegExp(`${B}(?:(?:в|во)\\s+)?(${Object.keys(WEEKDAYS).join('|')})${E}`, 'iu'), (m, t) => {
    const want = WEEKDAYS[m[1].toLowerCase()];
    const [y, mo, d] = t.split('-').map(Number);
    const now = new Date(y, mo - 1, d).getDay();
    return addDays(t, (want - now + 7) % 7 || 7); // сегодня пятница — «в пятницу» значит следующая
  }],
  [/(?<![\p{L}\d_.])(\d{1,2})\.(\d{2})(?:\.(\d{4}|\d{2}))?(?![\p{L}\d_]|\.\d)/u, (m, t) => {
    const day = +m[1], mon = +m[2];
    let year = m[3] ? +m[3] + (m[3].length === 2 ? 2000 : 0) : +t.slice(0, 4);
    const iso = (yy) => `${yy}-${String(mon).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    const x = new Date(year, mon - 1, day);
    if (x.getMonth() !== mon - 1 || x.getDate() !== day) return null; // 31.02 — не дата
    if (!m[3] && iso(year) < t) year += 1; // 05.01 в ноябре — это январь следующего года
    return iso(year);
  }],
];
// Время во фразе: «в 15:00», «в 9», «к 10», «в 7 вечера», «в 3 дня», «15:30». Просто «в 10» — время, только если
// дальше конец фразы, тег, запятая или слово срока: иначе «купить в 10 магазинах» стало бы временем.
const TIME_TAIL = '(?=\\s*(?:$|#|[,;]|\\s(?:сегодня|завтра|послезавтра|через|в\\s|во\\s|\\d{1,2}\\.\\d{2})))';
const TIME_RES = [
  new RegExp(`${B}(?:в|к)\\s+(\\d{1,2})(?::(\\d{2}))?(?:\\s*(утра|вечера|дня|ночи))?${TIME_TAIL}`, 'iu'),
  new RegExp(`${B}(?:(?:в|к)\\s+)?(\\d{1,2}):(\\d{2})(?:\\s*(утра|вечера|дня|ночи))?${E}`, 'iu'),
];
function timeOf(m) {
  let h = +m[1];
  const mi = m[2] ? +m[2] : 0;
  const part = (m[3] || '').toLowerCase();
  if (part === 'вечера' && h < 12) h += 12;
  if (part === 'дня' && h < 7) h += 12; // «в 3 дня» — 15:00
  if (part === 'ночи' && h === 12) h = 0;
  if (h > 23 || mi > 59) return null;
  return `${String(h).padStart(2, '0')}:${String(mi).padStart(2, '0')}`;
}
// nowMin — минуты с начала дня: время без даты, которое сегодня уже прошло («в 9» в 15:00), — это завтра.
export function parseQuick(text, today, nowMin) {
  const src = String(text || '').trim();
  let best = null;
  for (const [re, toDate] of QUICK) {
    const m = src.match(re);
    if (!m || (best && best.m.index <= m.index)) continue;
    const due = toDate(m, today);
    if (due) best = { m, due };
  }
  let tm = null;
  for (const re of TIME_RES) {
    const m = src.match(re);
    const time = m && timeOf(m);
    if (time) { tm = { m, time }; break; }
  }
  const none = { title: src, due: '', time: '' };
  if (!best && !tm) return none;
  // Во фразе только срок и время («завтра в 10») — это название, а не срок.
  let rest = src;
  for (const m of [best && best.m, tm && tm.m].filter(Boolean).sort((a, b) => b.index - a.index)) rest = rest.slice(0, m.index) + rest.slice(m.index + m[0].length);
  if (!rest.trim()) return none;
  let due = best ? best.due : today;
  if (!best && nowMin != null) {
    const [h, mi] = tm.time.split(':').map(Number);
    if (h * 60 + mi <= nowMin) due = addDays(today, 1);
  }
  return { title: src, due, time: tm ? tm.time : '' };
}

// ---------- корзина ----------
export const TRASH_DAYS = 30;
// Удалённое за последние 30 дней, новые сверху.
export function trashOf(doc, now = Date.now()) {
  return Object.values(doc.items)
    .filter((it) => it.deleted && !it.purged && (it.type === 'task' || it.type === 'note' || it.type === 'record') && (it.title || it.body || it.fields)
      && now - (it.updatedAt || 0) < TRASH_DAYS * 864e5)
    .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
}
// Вернуть из корзины. Задача, чей список тоже удалён, встаёт в первый список.
export function restoreFromTrash(doc, id) {
  const it = doc.items[id];
  if (!it || !it.deleted || it.purged) return null;
  const copy = { ...it };
  delete copy.deleted;
  if (copy.type === 'task') {
    const lists = S().items(doc, 'list').sort((a, b) => (a.order || 0) - (b.order || 0));
    if (!lists.some((l) => l.id === copy.listId)) copy.listId = lists[0] ? lists[0].id : 'inbox';
  }
  return S().put(doc, copy);
}
// Удалить навсегда: содержимое и версии в истории стираются.
export function forget(doc, id) {
  S().remove(doc, id, true);
  MS.history.purge(doc.id, id);
}
// Пролежавшее больше 30 дней: оставляем только отметку об удалении (она нужна синхронизации), без текста.
// Метку времени не меняем — это не правка, на другом компьютере корзина почистится так же.
export function pruneTrash(now = Date.now()) {
  let n = 0;
  for (const d of S().spaces()) {
    for (const it of Object.values(d.items)) {
      if (!it.deleted || it.purged || !(it.title || it.body || it.fields) || now - (it.updatedAt || 0) < TRASH_DAYS * 864e5) continue;
      d.items[it.id] = { id: it.id, type: it.type, deleted: true, updatedAt: it.updatedAt, by: it.by };
      n++;
    }
  }
  if (n) S().saveData();
  return n;
}

// ---------- перенос элемента (сейф ↔ спейс) ----------
export function moveItem(fromDoc, toDoc, id) {
  const it = fromDoc.items[id];
  if (!it || it.deleted || !toDoc) return null;
  const copy = JSON.parse(JSON.stringify(it));
  if (copy.type === 'task') {
    const firstList = S().items(toDoc, 'list').sort((a, b) => (a.order || 0) - (b.order || 0))[0];
    copy.listId = firstList ? firstList.id : 'inbox';
  }
  delete copy.updatedAt; delete copy.by;
  const moved = S().put(toDoc, copy);
  // В сейф: открытый текст не должен остаться ни в истории версий спейса, ни в ежедневных копиях.
  const intoVault = toDoc.id === MS.VAULT && fromDoc.id !== MS.VAULT;
  if (intoVault) {
    MS.history.purge(fromDoc.id, id);
    scrubBackups(fromDoc.id, id);
  }
  S().remove(fromDoc, id, intoVault, false); // переехала — в корзину старого спейса не попадает
  if (MS.rels) MS.rels.moved(fromDoc, toDoc, id); // связи с ней — на новое место (этап 8)
  return toDoc.items[id] || moved;
}

// ---------- Markdown ----------
const stamp = (s) => {
  if (!s) return '';
  const [y, m, d] = s.split('-');
  return `${d}.${m}.${y}`;
};

export function noteToMd(n) {
  return `# ${n.title || 'Без названия'}\n\n${n.body || ''}\n`;
}

export function spaceToMd(doc) {
  const lists = S().items(doc, 'list').sort((a, b) => (a.order || 0) - (b.order || 0));
  let md = `# ${doc.name}\n`;
  for (const l of lists) {
    md += `\n## ${l.name}\n`;
    const rows = S().items(doc, 'task').filter((t) => t.listId === l.id).sort((a, b) => (a.order || 0) - (b.order || 0));
    if (!rows.length) md += '\n';
    for (const t of rows) {
      md += `- [${t.done ? 'x' : ' '}] ${t.title}${t.due ? ` (срок ${stamp(t.due)})` : ''}\n`;
      for (const s of t.subs || []) md += `  - [${s.d ? 'x' : ' '}] ${s.t}\n`;
    }
  }
  const notes = sortNotes(S().items(doc, 'note'));
  if (notes.length) {
    md += '\n## Заметки\n';
    for (const n of notes) md += `\n### ${n.title || 'Без названия'}\n\n${n.body || ''}\n`;
  }
  return md;
}

// Безопасный показ Markdown. Разметку ищем в исходном тексте, а не в готовом HTML:
// каждый кусок экранируется отдельно, поэтому замена не может попасть внутрь атрибута
// (раньше ссылка внутри alt="…" или data-wiki="…" ломала атрибут и давала XSS).
const MD_INLINE = new RegExp([
  '`([^`]+)`', // 1 код
  '!\\[([^\\]]*)\\]\\(img:([\\w-]+)\\)', // 2 подпись, 3 id картинки
  '\\[\\[([^\\]\\n]+)\\]\\]', // 4 вики-ссылка
  '\\[((?:!\\[[^\\]]*\\]\\(img:[\\w-]+\\)|[^\\]])+)\\]\\((https?:\\/\\/[^\\s)]+)\\)', // 5 текст, 6 адрес
  // 7 жирный; одиночная * внутри разрешена, чтобы **текст *курсив* текст** работал.
  // Не начинается с *: ***оба*** достаётся курсиву, а он берёт **оба** внутрь целиком.
  '\\*\\*(?!\\*)((?:[^*]|\\*(?!\\*))+?)\\*\\*',
  '(?<!\\S)(https?:\\/\\/[^\\s<]+)', // 8 голый адрес
  // 9 курсив. Жирный стоит в списке раньше и при совпадении в той же позиции побеждает.
  // Как в CommonMark, звёздочки могут стоять внутри слова: панель оформления оборачивает
  // выделенную часть слова (*eibar-*cronica, Реком*енда*ции). Не курсив: текст, который
  // начинается или кончается пробелом (5 * 3 * 2), и звёздочки при цифрах (2*3*4).
  // Внутри курсива `код` и **жирный** берутся целиком, поэтому ***оба*** и *a `b*c` d* читаются верно.
  '(?<![\\p{N}*\\\\])\\*(?!\\s)((?:`[^`\\n]*`|\\*\\*[^*\\n]+?\\*\\*|[^*\\n])+?)(?<!\\s)\\*(?![\\p{N}*])',
  '~~(?!\\s)([^~\\n]+?)(?<!\\s)~~', // 10 зачёркнутый
  '==(?!\\s)([^=\\n]+?)(?<!\\s)==', // 11 маркер; «a == b == c» не маркер: после == пробел
].join('|'), 'gu'); // u — чтобы \p{L} узнавал кириллицу: \w знает только латиницу

// Таблица Markdown. Разделитель: только |, -, : и пробелы, хотя бы одна | и в каждой колонке хотя бы один -.
const TABLE_SEP = /^\s*\|?\s*:?-+:?\s*(\|\s*:?-+:?\s*)*\|?\s*$/;
// Ячейки строки: крайние | срезаются, \| внутри ячейки — обычная черта.
function tableCells(line) {
  let t = line.trim();
  if (t.startsWith('|')) t = t.slice(1);
  if (t.endsWith('|') && !t.endsWith('\\|')) t = t.slice(0, -1);
  return t.split(/(?<!\\)\|/).map((c) => c.trim().replace(/\\\|/g, '|'));
}
const alignOf = (c) => (/^:-+:$/.test(c) ? 'c' : /^-+:$/.test(c) ? 'r' : '');

export function mdToHtml(src) {
  const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const link = (href, inner) => `<a href="${esc(href)}" target="_blank" rel="noopener">${inner}</a>`;
  // noLinks: внутри текста ссылки другие ссылки не создаём.
  const inline = (s, noLinks = false) => {
    const re = new RegExp(MD_INLINE.source, MD_INLINE.flags);
    let html = '', last = 0, m;
    while ((m = re.exec(s))) {
      html += esc(s.slice(last, m.index));
      last = re.lastIndex;
      if (m[1] !== undefined) html += `<code>${esc(m[1])}</code>`;
      else if (m[3] !== undefined) html += `<img class="md-img" data-img="${m[3]}" alt="${esc(m[2])}" src="" loading="lazy">`;
      else if (m[7] !== undefined) html += `<strong>${inline(m[7], noLinks)}</strong>`;
      else if (m[9] !== undefined) html += `<em>${inline(m[9], noLinks)}</em>`;
      else if (m[10] !== undefined) html += `<s>${inline(m[10], noLinks)}</s>`;
      else if (m[11] !== undefined) html += `<mark>${inline(m[11], noLinks)}</mark>`;
      else if (noLinks) html += esc(m[0]);
      else if (m[4] !== undefined) html += `<a href="#" class="wikilink" data-wiki="${esc(m[4])}">${esc(m[4])}</a>`;
      else if (m[6] !== undefined) html += link(m[6], inline(m[5], true));
      else html += link(m[8], esc(m[8]));
    }
    return html + esc(s.slice(last));
  };
  const out = [];
  let code = null, para = [], quote = [], headN = 0; // code — строки открытого блока ```
  // Списки: верхний уровень (top) и один уровень вложенности (sub) — пункт с отступом от 2 пробелов.
  // Пункт верхнего уровня остаётся открытым, чтобы вложенный список оказался внутри него.
  let top = null, topLi = false, sub = null;
  // map передал бы номер строки вторым аргументом, и со второй строки абзаца пропадали бы ссылки (noLinks).
  const flushPara = () => { if (para.length) { out.push('<p>' + para.map((l) => inline(l)).join('<br>') + '</p>'); para = []; } };
  const flushQuote = () => { if (quote.length) { out.push('<blockquote>' + quote.map((l) => inline(l)).join('<br>') + '</blockquote>'); quote = []; } };
  const closeSub = () => { if (sub) { out.push(`</${sub}>`); sub = null; } };
  const closeList = () => {
    closeSub();
    if (topLi) { out.push('</li>'); topLi = false; }
    if (top) { out.push(`</${top}>`); top = null; }
  };
  const flushAll = () => { flushPara(); flushQuote(); closeList(); };
  const openList = (kind, n) => (kind === 'ol' ? `<ol${n !== 1 ? ` start="${n}"` : ''}>` : '<ul>');
  const lines = String(src || '').split('\n');
  for (let li = 0; li < lines.length; li++) {
    const line = lines[li];
    if (line.trim().startsWith('```')) {
      flushAll();
      // Блок кода собирается целиком: без пустых строк в начале и в конце.
      if (code) { out.push('<pre><code>' + code.map(esc).join('\n') + '</code></pre>'); code = null; } else code = [];
      continue;
    }
    if (code) { code.push(line); continue; }
    // Таблица: строка с | и под ней строка-разделитель (| --- | :---: |), число колонок совпадает.
    // Дальше строки таблицы — пока в строке есть |. Выравнивание колонки — по двоеточиям разделителя.
    if (line.includes('|') && li + 1 < lines.length && lines[li + 1].includes('|') && TABLE_SEP.test(lines[li + 1])) {
      const head = tableCells(line), aligns = tableCells(lines[li + 1]).map(alignOf);
      if (head.length === aligns.length) {
        flushAll();
        const cell = (tag, text, i) => `<${tag}${aligns[i] ? ` class="al-${aligns[i]}"` : ''}>${inline(text)}</${tag}>`;
        const body = [];
        li += 2;
        for (; li < lines.length && lines[li].includes('|') && lines[li].trim(); li++) {
          const row = tableCells(lines[li]);
          body.push('<tr>' + head.map((_, i) => cell('td', row[i] || '', i)).join('') + '</tr>');
        }
        li--;
        out.push(`<div class="md-table"><table><thead><tr>${head.map((t, i) => cell('th', t, i)).join('')}</tr></thead>`
          + (body.length ? `<tbody>${body.join('')}</tbody>` : '') + '</table></div>');
        continue;
      }
    }
    const h = line.match(/^(#{1,3})\s+(.*)$/);
    if (h) {
      flushAll();
      const tag = `h${h[1].length + 2}`;
      out.push(`<${tag} id="h${headN++}">${inline(h[2])}</${tag}>`);
      continue;
    }
    if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(line)) { flushAll(); out.push('<hr>'); continue; } // --- разделитель
    const q = line.match(/^\s*>\s?(.*)$/);
    if (q) { flushPara(); closeList(); quote.push(q[1]); continue; }
    const ul = line.match(/^(\s*)[-*+]\s+(?:\[([ xX])\]\s+)?(.*)$/);
    const ol = ul ? null : line.match(/^(\s*)(\d{1,4})[.)]\s+(.*)$/);
    if (ul || ol) {
      flushPara(); flushQuote();
      const kind = ul ? 'ul' : 'ol';
      const indent = (ul || ol)[1].replace(/\t/g, '  ').length;
      const n = ol ? parseInt(ol[2], 10) : 0;
      const mark = ul && ul[2] ? ul[2].toLowerCase() : '';
      const box = mark ? `<span class="box${mark === 'x' ? ' on' : ''}">${mark === 'x' ? '☑' : '☐'}</span> ` : '';
      const attrs = (ol ? ` data-n="${String(n).padStart(2, '0')}"` : '') + (box ? ` class="check-li${mark === 'x' ? ' done' : ''}"` : '');
      const li = `<li${attrs}>${box}${inline(ul ? ul[3] : ol[3])}`;
      if (indent >= 2 && top) {
        if (sub && sub !== kind) closeSub();
        if (!sub) { out.push(openList(kind, n)); sub = kind; }
        out.push(li + '</li>');
      } else {
        closeSub();
        if (topLi) { out.push('</li>'); topLi = false; }
        if (top && top !== kind) { out.push(`</${top}>`); top = null; }
        if (!top) { out.push(openList(kind, n)); top = kind; }
        out.push(li); topLi = true;
      }
      continue;
    }
    if (!line.trim()) { flushAll(); continue; }
    flushQuote(); closeList(); para.push(line);
  }
  flushAll();
  if (code) out.push('<pre><code>' + code.map(esc).join('\n') + '</code></pre>');
  return out.join('\n');
}

// Превью заметки в карточке: текст без разметки (раньше там были видны **, [[ ]] и обратные кавычки).
export function mdToText(src) {
  return String(src || '')
    // Таблица: разделитель убираем, строки — «ячейка · ячейка». [ \t], а не \s: \s съел бы перевод строки.
    .replace(/^[ \t]*\|?[ \t]*:?-+:?[ \t]*(\|[ \t]*:?-+:?[ \t]*)+\|?[ \t]*$/gm, '')
    .replace(/^[ \t]*\|(.*)\|[ \t]*$/gm, (m, inner) => inner.split(/(?<!\\)\|/).map((c) => c.trim().replace(/\\\|/g, '|')).filter(Boolean).join(' · '))
    .replace(/!\[([^\]]*)\]\(img:[\w-]+\)/g, '$1')
    .replace(/\[\[([^\]\n]+)\]\]/g, '$1')
    .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/(?<![\p{L}\p{N}_*])\*(?!\s)([^*\n]+?)(?<!\s)\*(?![\p{L}\p{N}_])/gu, '$1') // курсив, те же границы, что в mdToHtml
    .replace(/~~(?!\s)([^~\n]+?)(?<!\s)~~/g, '$1')
    .replace(/==(?!\s)([^=\n]+?)(?<!\s)==/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/^```.*$/gm, '')
    .replace(/^(#{1,3})\s+/gm, '')
    .replace(/^\s*>\s?/gm, '')
    .replace(/^\s*[-*+]\s+\[[xX]\]\s+/gm, '☑ ')
    .replace(/^\s*[-*+]\s+\[ \]\s+/gm, '☐ ')
    .replace(/^\s*[-*+]\s+/gm, '• ')
    .replace(/^\s*([-*_])(\s*\1){2,}\s*$/gm, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

// ---------- сегодня по всем работам ----------
// «Сегодня»: задачи со сроком сегодня или раньше и задачи, взятые в план дня без срока (plan — дата, когда
// взяли). Взятая в план остаётся в «Сегодня», пока её не сделают или не уберут из плана.
// planned: в «Сегодня» только из-за плана (срок не сегодня). Порядок: просроченные, на сегодня, из плана.
export function todayAcrossSpaces(today) {
  const out = [];
  const add = (d) => {
    for (const t of S().items(d, 'task')) {
      if (t.done) continue;
      const byDue = !!t.due && t.due <= today;
      const byPlan = !!t.plan && t.plan <= today;
      if (!byDue && !byPlan) continue;
      out.push({ space: d.id, spaceName: d.name, item: t, late: byDue && t.due < today, planned: !byDue });
    }
  };
  for (const d of S().spaces()) add(d);
  if (MS.vault) add(MS.vault.doc);
  const rank = (r) => (r.late ? 0 : r.planned ? 2 : 1);
  return out.sort((a, b) => rank(a) - rank(b) || (a.item.due || '').localeCompare(b.item.due || '')
    || (a.item.time || '99').localeCompare(b.item.time || '99'));
}
// Взять задачу в план на сегодня или убрать из плана.
export function togglePlan(doc, task, today) {
  task.plan = task.plan ? '' : today;
  return S().put(doc, task);
}

// ---------- шаблоны списков ----------
// Шаблон: название и строки задач. Запись {type: 'template'} в общих настройках (settings.json),
// поэтому шаблон, сохранённый на одном устройстве, появляется на всех.
// Шаблоны с одинаковым названием (сохранили на двух устройствах до синхронизации) показываем один — свежий.
export function templates() {
  const byName = new Map();
  for (const t of S().items(S().settings(), 'template')) {
    const name = typeof t.name === 'string' ? t.name.trim() : '';
    if (!name) continue;
    const prev = byName.get(name);
    if (prev && !S().newer(t, prev)) continue;
    byName.set(name, t);
  }
  return [...byName.values()]
    .sort((a, b) => (a.order || 0) - (b.order || 0) || a.name.localeCompare(b.name, 'ru'))
    .map((t) => ({ id: t.id, name: t.name.trim(), lines: Array.isArray(t.lines) ? t.lines.filter((l) => typeof l === 'string' && l.trim()) : [] }));
}
export function saveTemplate(name, lines) {
  const doc = S().settings();
  const all = S().items(doc, 'template');
  const same = all.filter((t) => String(t.name || '').trim() === name);
  const order = same.length ? same[0].order || 0 : Math.max(0, ...all.map((t) => t.order || 0)) + 1;
  same.slice(1).forEach((t) => S().remove(doc, t.id)); // дубли по названию сводим в один
  return S().put(doc, { id: same.length ? same[0].id : MS.uid(), type: 'template', name,
    lines: lines.map((l) => String(l).trim()).filter(Boolean), order });
}
export function removeTemplate(name) {
  const doc = S().settings();
  const gone = S().items(doc, 'template').filter((t) => String(t.name || '').trim() === name);
  gone.forEach((t) => S().remove(doc, t.id));
  return gone.length > 0;
}
// До декабря 2026 шаблоны лежали только в этом браузере (cfg.templates). При запуске переносим их в общие настройки.
export function migrateTemplates() {
  const old = MS.cfg.templates;
  if (old === undefined) return 0;
  let n = 0;
  if (Array.isArray(old)) {
    for (const t of old) {
      const name = t && typeof t.name === 'string' ? t.name.trim() : '';
      if (!name || templates().some((x) => x.name === name)) continue;
      saveTemplate(name, Array.isArray(t.lines) ? t.lines : []);
      n++;
    }
  }
  delete MS.cfg.templates;
  S().saveCfg();
  return n;
}
export function applyTemplate(doc, name) {
  const tpl = templates().find((t) => t.name === name);
  if (!tpl) return null;
  const sibs = S().items(doc, 'list');
  const order = Math.max(0, ...sibs.map((l) => l.order || 0)) + 1;
  const list = S().put(doc, { id: MS.uid(), type: 'list', name: tpl.name, order, updatedAt: 0 });
  tpl.lines.forEach((title, i) => {
    S().put(doc, { id: MS.uid(), type: 'task', listId: list.id, title, note: '', due: '', done: false, doneAt: 0,
      pinned: false, subs: [], status: 'todo', order: i + 1 });
  });
  return list;
}

// ---------- ежедневные копии ----------
// Раз в день сохраняем снимок данных (последние 7 дней). Это страховка на случай порчи localStorage.
const BKEY = 'ms:backups';
const BMAX = 8; // 7 дней + снимок «до возврата»
function readBackups() {
  try { const l = JSON.parse(localStorage.getItem(BKEY)); return Array.isArray(l) ? l : []; } catch { return []; }
}
function writeBackups(list) {
  try { localStorage.setItem(BKEY, JSON.stringify(list)); return true; } catch (e) { console.warn('Копии не сохранены', e); return false; }
}
export function backupIfDue(today) {
  const list = readBackups();
  if (list.some((b) => b.date === today)) return false;
  list.push({ date: today, data: JSON.stringify(MS.data) });
  // Копии — первое, чем жертвуем при нехватке места: при неудаче пробуем с меньшим числом копий.
  for (let keep = BMAX; keep >= 1; keep--) if (writeBackups(list.slice(-keep))) return true;
  return false;
}
// Нехватка места: удаляем самую старую копию. true — если было что удалить.
function dropOldestBackup() {
  const list = readBackups();
  if (!list.length) return false;
  list.shift();
  if (list.length) writeBackups(list); else localStorage.removeItem(BKEY);
  return true;
}
S().freers.push(dropOldestBackup, () => MS.history.trim());

// Убирает запись из всех ежедневных копий (нужно при переносе в сейф).
export function scrubBackups(spaceId, itemId) {
  const list = readBackups();
  let changed = false;
  for (const b of list) {
    let data;
    try { data = JSON.parse(b.data); } catch { continue; }
    const doc = data && data.spaces && data.spaces[spaceId];
    if (doc && doc.items && doc.items[itemId]) {
      delete doc.items[itemId];
      b.data = JSON.stringify(data);
      changed = true;
    }
  }
  if (changed) writeBackups(list);
}

// Запись перенесли в сейф на другом компьютере: синхронизация приносит сюда её «надгробие» с меткой purged,
// а дневные копии этого компьютера ещё хранят открытый текст. Возврат копии его не вернёт (см. restoreBackup),
// но и лежать в хранилище браузера он не должен: убираем такие записи из всех копий.
export function scrubPurgedBackups() {
  const purged = [];
  for (const [sid, doc] of Object.entries((MS.data && MS.data.spaces) || {})) {
    for (const [iid, it] of Object.entries((doc && doc.items) || {})) if (it && it.purged) purged.push([sid, iid]);
  }
  if (!purged.length) return false;
  const list = readBackups();
  let changed = false;
  for (const b of list) {
    let data;
    try { data = JSON.parse(b.data); } catch { continue; }
    let hit = false;
    for (const [sid, iid] of purged) {
      const items = data && data.spaces && data.spaces[sid] && data.spaces[sid].items;
      if (items && items[iid] && !items[iid].purged) { delete items[iid]; hit = true; }
    }
    if (hit) { b.data = JSON.stringify(data); changed = true; }
  }
  if (changed) writeBackups(list);
  return changed;
}

export function backupList() {
  return readBackups().map((b) => ({ date: b.date, size: (b.data || '').length })).reverse();
}

// Возврат к копии. Текущее состояние сначала сохраняется отдельной копией, поэтому возврат обратим.
// Отличия от копии записываются как новые правки со свежими метками: иначе синхронизация
// посчитала бы старые версии устаревшими и вернула бы всё как было (или молча разошлась с GitHub).
// Спейсы, которых в копии нет, не трогаем.
export function restoreBackup(date, now = new Date()) {
  const list = readBackups();
  const b = list.find((x) => x.date === date);
  if (!b) return false;
  let old;
  try { old = JSON.parse(b.data); } catch { return false; }
  if (!old || !old.spaces) return false;
  const pad = (n) => String(n).padStart(2, '0');
  const label = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())} · до возврата`;
  list.push({ date: label, data: JSON.stringify(MS.data) });
  for (let keep = BMAX; keep >= 1 && !writeBackups(list.slice(-keep)); keep--);

  const bare = (x) => { if (!x) return ''; const { updatedAt, by, ...rest } = x; return S().canon(rest); };
  for (const [id, was] of Object.entries(old.spaces)) {
    try { S().migrate(was); if (was.id !== id) continue; } catch { continue; }
    let doc = MS.data.spaces[id];
    if (!doc) doc = MS.data.spaces[id] = S().blankDoc(id, was.name, was.color, was.order);
    let touched = false;
    for (const f of ['name', 'color', 'order']) if (doc[f] !== was[f]) { doc[f] = was[f]; touched = true; }
    if (!!doc.deleted !== !!was.deleted) { if (was.deleted) doc.deleted = true; else delete doc.deleted; touched = true; }
    if (touched) Object.assign(doc, S().stamp());
    if ((doc.handoff || {}).text !== was.handoff.text) doc.handoff = { text: was.handoff.text, ...S().stamp() };
    for (const [iid, it] of Object.entries(was.items)) {
      const now = doc.items[iid];
      if (bare(it) === bare(now)) continue;
      if (now && now.purged) continue; // запись ушла в сейф: открытую копию из старой копии не возвращаем
      const copy = { ...it, ...S().stamp() };
      doc.items[iid] = copy;
      MS.history.record(id, copy);
    }
    for (const [iid, it] of Object.entries(doc.items)) {
      if (!was.items[iid] && !it.deleted) doc.items[iid] = { id: iid, type: it.type, deleted: true, ...S().stamp() };
    }
    MS.meta.dirty[id] = (MS.meta.dirty[id] || 0) + 1;
  }
  S().saveData();
  S().saveMeta();
  if (MS.onChange) MS.onChange();
  return true;
}

// Загрузка файла копии (экспорт из настроек). Каждый спейс проверяется и переводится в текущий формат;
// повреждённые пропускаются, файл более новой версии не принимается целиком.
export function importCopy(j) {
  if (!j || typeof j !== 'object' || !j.data || !j.data.spaces || typeof j.data.spaces !== 'object') {
    throw new Error('Это не файл копии MSync');
  }
  const ok = [];
  let skipped = 0;
  for (const [id, d] of Object.entries(j.data.spaces)) {
    try {
      S().migrate(d);
      if (d.id !== id) throw new Error('id');
      ok.push(d);
    } catch (e) {
      if (/новой версией/.test(e.message)) throw e;
      skipped++;
    }
  }
  for (const d of ok) {
    MS.data.spaces[d.id] = S().merge(MS.data.spaces[d.id], d);
    MS.meta.dirty[d.id] = (MS.meta.dirty[d.id] || 0) + 1;
  }
  // Общие настройки (шаблоны) из копии: сливаем так же, как спейсы. Повреждённые пропускаем.
  const st = j.data.settings;
  if (st && typeof st === 'object') {
    try {
      S().migrate(st);
      if (st.id === MS.SETTINGS) {
        MS.data.settings = S().merge(MS.data.settings, st);
        MS.meta.dirty[MS.SETTINGS] = (MS.meta.dirty[MS.SETTINGS] || 0) + 1;
      }
    } catch (e) { if (/новой версией/.test(e.message)) throw e; }
  }
  let vault = false;
  if (j.vault && !MS.vaultApi.exists() && MS.crypto.validBlob(j.vault)) { MS.vaultApi.setBlob(j.vault); vault = true; }
  S().saveData();
  S().saveMeta();
  return { spaces: ok.length, skipped, vault };
}

// ---------- CSV ----------
// Для Excel с русскими настройками: разделитель «;», в начале BOM (без него кириллица превращается
// в кракозябры), строки через CRLF. Ячейка в кавычках, если в ней ; " или перевод строки.
// Ячейка, которая начинается с = + @, в Excel стала бы формулой: перед ней ставим апостроф.
export function toCsv(rows) {
  const cell = (v) => {
    let s = v == null ? '' : String(v);
    // Excel считает формулой всё, что начинается с = + - @ (и табуляции): «-купить» превратится в #ИМЯ?.
    // Апостроф в начале Excel не показывает, а ячейку оставляет текстом. Отрицательные числа не трогаем.
    if (/^([=+@\t\r]|-(?!\d+(?:[.,]\d+)?$))/.test(s)) s = "'" + s;
    return /[;"\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  };
  return '\uFEFF' + rows.map((r) => r.map(cell).join(';')).join('\r\n') + '\r\n';
}
const pad2 = (n) => String(n).padStart(2, '0');
const isoDay = (ts) => { const d = new Date(ts); return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`; };
// Все задачи спейса, и открытые, и сделанные: по спискам, в порядке списка.
export function tasksCsv(doc) {
  const lists = new Map(S().items(doc, 'list').map((l) => [l.id, l]));
  const lo = (t) => (lists.get(t.listId) || {}).order || 0;
  const rows = [['Название', 'Список', 'Статус', 'Срок', 'Время', 'Выполнена', 'Дата выполнения', 'Теги', 'Шаги', 'Заметка']];
  const cols = boardCols(doc); // статус — название колонки доски этого спейса
  for (const t of S().items(doc, 'task').sort((a, b) => lo(a) - lo(b) || (a.order || 0) - (b.order || 0))) {
    const subs = t.subs || [];
    const st = (cols.find((c) => c.id === statusOf(t, cols)) || {}).name || '';
    rows.push([t.title || '', (lists.get(t.listId) || {}).name || '', st, t.due || '', t.time || '', t.done ? 'да' : 'нет',
      t.done && t.doneAt ? isoDay(t.doneAt) : '', tagsOf((t.title || '') + ' ' + (t.note || '')).map((x) => '#' + x).join(' '),
      subs.length ? `${subs.filter((x) => x.d).length}/${subs.length}` : '', t.note || '']);
  }
  return toCsv(rows);
}
// Записи учёта времени по спейсам, по датам. Часы — с запятой, как ждёт русский Excel.
export function timeCsv(docs) {
  const all = [];
  for (const d of docs) {
    for (const it of S().items(d, 'time')) {
      const t = it.task && d.items[it.task] && !d.items[it.task].deleted ? d.items[it.task].title || '' : '';
      all.push([it.date || '', d.name, Math.round(it.minutes || 0), t, it.note || '']);
    }
  }
  all.sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : a[1].localeCompare(b[1], 'ru')));
  return toCsv([['Дата', 'Спейс', 'Минуты', 'Часы', 'Задача', 'Заметка'],
    ...all.map(([date, name, m, t, note]) => [date, name, m, (m / 60).toFixed(2).replace('.', ','), t, note])]);
}

// ---------- место ----------
// Сколько занимает MSync в памяти браузера (localStorage). Браузер считает строки, около 5 млн символов
// на сайт; символ кириллицы и латиницы — один, поэтому показываем символы как байты: так понятнее.
export const STORAGE_LIMIT = 5 * 1024 * 1024;
const USAGE_GROUPS = [['ms:data', 'Спейсы и настройки'], ['ms:hist', 'История версий'], ['ms:backups', 'Ежедневные копии'],
  ['ms:vault', 'Сейф (зашифрован)']];
export function localUsage(ls = localStorage) {
  const sizes = new Map(USAGE_GROUPS.map(([, name]) => [name, 0]));
  let other = 0, total = 0;
  for (let i = 0; i < ls.length; i++) {
    const k = ls.key(i);
    const n = k.length + (ls.getItem(k) || '').length;
    total += n;
    const g = USAGE_GROUPS.find(([key]) => key === k);
    if (g) sizes.set(g[1], sizes.get(g[1]) + n); else other += n;
  }
  return { rows: [...sizes.entries(), ['Остальное', other]].map(([name, size]) => ({ name, size })), total, limit: STORAGE_LIMIT };
}

export const features = {
  tagsOf, allTags, itemsWithTag, linksOf, togglePin,
  wikiLinksOf, findByTitle, backlinksOf, headingsOf, sortNotes, pinnedEverywhere,
  trashOf, restoreFromTrash, forget, pruneTrash, TRASH_DAYS,
  STATUSES, statusOf, setStatus, BOARD_ID, BOARD_DEFAULT, BOARD_TEMPLATES, normCols, boardCols, setBoardCols, templateCols, applyBoardTemplate,
  boardTemplates, saveBoardTemplate, removeBoardTemplate, boardTasks, REPEATS, nextDue, completeTask, parseQuick, moveItem, togglePlan, filterNotes,
  noteToMd, spaceToMd, mdToHtml, mdToText, todayAcrossSpaces,
  templates, saveTemplate, removeTemplate, migrateTemplates, applyTemplate, backupIfDue, backupList, restoreBackup, importCopy,
  scrubPurgedBackups, localUsage, STORAGE_LIMIT, toCsv, tasksCsv, timeCsv,
};
MS.features = features;
