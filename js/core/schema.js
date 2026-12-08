// Свои типы и поля (этап 4).
// Описание типа — запись `schema` в settings.json (общая для всех спейсов и устройств):
//   { id: 'ty-…', type: 'schema', name, base: 'record'|'task'|'note', defs: [{ key, label, kind, options?, currency? }], archived?, order }
// Значения — поле `fields: { ключ: значение }` у задачи, заметки или записи (`type: 'record'`), тип — `kind: id типа`.
// Ключ поля постоянный: переименование поля данные не теряет. Описание полей — `defs`, а не `fields`,
// чтобы не путать со значениями (store.sanitize проверяет `fields` как значения).
import { MS } from './state.js';

const S = () => MS.store;
const ID = /^[\w-]{1,64}$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const COLOR = /^#[0-9a-f]{6}$/i;

export const KINDS = [
  ['text', 'Текст'], ['longtext', 'Длинный текст'], ['number', 'Число'], ['money', 'Деньги'], ['date', 'Дата'],
  ['url', 'Ссылка'], ['email', 'Почта'], ['phone', 'Телефон'], ['select', 'Выбор'], ['multiselect', 'Несколько из списка'],
  ['checkbox', 'Флажок'], ['rating', 'Оценка'], ['secret', 'Секрет'], ['image', 'Картинка'], ['relation', 'Связь'],
];
const KIND_SET = new Set(KINDS.map(([k]) => k));
export const kindName = (k) => (KINDS.find(([x]) => x === k) || [k, k])[1];
export const BASES = [['record', 'Запись'], ['task', 'Задача'], ['note', 'Заметка']];
export const MAX_DEFS = 40;
const MAX_OPTS = 50;
const NUMERIC = new Set(['number', 'money', 'rating']);
export const hasOptions = (k) => k === 'select' || k === 'multiselect';

const str = (v, n) => (typeof v === 'string' ? v : '').slice(0, n);
const uniq = (a) => [...new Set(a)];

// ---------- описание поля и типа ----------
export const newKey = () => 'f' + MS.uid().slice(0, 8);

export function normDef(f) {
  if (!f || typeof f !== 'object') return null;
  const kind = KIND_SET.has(f.kind) ? f.kind : 'text';
  const d = { key: typeof f.key === 'string' && ID.test(f.key) ? f.key : newKey(), label: str(f.label, 60).trim() || 'Поле', kind };
  if (hasOptions(kind)) {
    d.options = uniq((Array.isArray(f.options) ? f.options : []).map((o) => str(o, 60).trim()).filter(Boolean)).slice(0, MAX_OPTS);
  }
  if (kind === 'money') d.currency = str(f.currency, 5).trim() || '₽';
  // Подсказка в пустом поле (этап 6) и «срок действия» у даты: показывается, сколько осталось.
  const hint = str(f.hint, 80).trim();
  if (hint) d.hint = hint;
  if (kind === 'date' && f.expires) d.expires = true;
  return d;
}

export function normType(it) {
  if (!it || it.deleted || it.type !== 'schema' || typeof it.id !== 'string' || !ID.test(it.id)) return null;
  const seen = new Set();
  const defs = (Array.isArray(it.defs) ? it.defs : []).map(normDef).filter((d) => d && !seen.has(d.key) && seen.add(d.key)).slice(0, MAX_DEFS);
  return {
    id: it.id, name: str(it.name, 60).trim() || 'Без названия',
    base: BASES.some(([b]) => b === it.base) ? it.base : 'record',
    color: COLOR.test(String(it.color)) ? it.color : '',
    defs, archived: !!it.archived, order: Number.isFinite(it.order) ? it.order : 0,
    vault: !!it.vault, // тип только для сейфа: в обычных спейсах не показывается
  };
}

// Все типы (по умолчанию без архивных), по порядку создания.
export function types(opts = {}) {
  const st = S().settings();
  if (!st) return [];
  // opts.vault: false — без типов сейфа (обычный спейс), true — типы сейфа первыми (открыт сейф).
  return Object.values(st.items).map(normType).filter((t) => t && (opts.all || !t.archived) && (!opts.base || t.base === opts.base) && (opts.vault !== false || !t.vault))
    .sort((a, b) => (opts.vault ? (b.vault ? 1 : 0) - (a.vault ? 1 : 0) : 0) || a.order - b.order || a.name.localeCompare(b.name, 'ru'));
}
export function typeById(id) {
  const st = S().settings();
  return id && st && st.items[id] ? normType(st.items[id]) : null;
}

// Сохранить тип (новый — без id). Возвращает сохранённое описание.
export function saveType(draft) {
  const st = S().settings();
  const prev = draft.id ? st.items[draft.id] : null;
  const id = prev ? draft.id : 'ty-' + MS.uid();
  const order = prev ? prev.order || 0 : Math.max(0, ...types({ all: true }).map((t) => t.order)) + 1;
  const t = normType({ ...draft, id, type: 'schema', order });
  // Основу у существующего типа не меняем: записи-задачи не станут заметками.
  if (prev && prev.base) t.base = normType(prev).base;
  const out = { id, type: 'schema', name: t.name, base: t.base, defs: t.defs, order };
  if (t.color) out.color = t.color;
  if (t.vault) out.vault = true;
  if (draft.archived) out.archived = true;
  S().put(st, out);
  return normType(out);
}
export function archiveType(id, on) {
  const st = S().settings(), it = st.items[id];
  if (!it || it.deleted) return;
  const copy = { ...it };
  if (on) copy.archived = true; else delete copy.archived;
  S().put(st, copy);
}
// Сколько записей этого типа во всех спейсах (и в открытом сейфе).
export function usage(id) {
  let n = 0;
  for (const d of allDocs()) for (const it of Object.values(d.items)) if (!it.deleted && it.kind === id) n++;
  return n;
}
// Удалить можно только тип без записей: иначе — в архив, чтобы данные не пропали.
export function removeType(id) {
  if (usage(id)) return false;
  S().remove(S().settings(), id, false, false);
  return true;
}
function allDocs() {
  const out = [...S().spaces()];
  const v = MS.vault && S().doc(MS.VAULT);
  if (v) out.push(v);
  return out;
}

// ---------- значения ----------
// Число из ввода: «1 234,5», «-12», «1.5».
export function parseNum(s) {
  if (typeof s === 'number') return Number.isFinite(s) ? s : NaN;
  const t = String(s || '').replace(/[\s ]/g, '').replace(',', '.');
  if (!/^-?\d+(\.\d+)?$/.test(t)) return NaN;
  return Number(t);
}
const urlish = (s) => (/^[a-z][a-z0-9+.-]*:/i.test(s) ? s : /^[\w-]+(\.[\w-]+)+([/?#].*)?$/.test(s) ? 'https://' + s : s);

// Ввод из формы → значение для хранения. Пусто → { value: undefined }, ошибка → { error }.
export function coerce(def, raw) {
  const k = def.kind;
  if (k === 'checkbox') return { value: raw === true || raw === 'true' || raw === 'on' ? true : undefined };
  if (k === 'multiselect') {
    const a = (Array.isArray(raw) ? raw : []).map((x) => String(x)).filter((x) => (def.options || []).includes(x));
    return { value: a.length ? uniq(a) : undefined };
  }
  const s = typeof raw === 'string' ? raw : raw == null ? '' : String(raw);
  if (k === 'secret') return { value: s ? s.slice(0, 2000) : undefined };
  const v = s.trim();
  if (!v) return { value: undefined };
  switch (k) {
    case 'number': case 'money': {
      const n = parseNum(v);
      if (!Number.isFinite(n) || Math.abs(n) > 1e15) return { error: 'Нужно число, например 1500 или 12,5' };
      return { value: k === 'money' ? Math.round(n * 100) / 100 : n };
    }
    case 'rating': {
      const n = Math.round(parseNum(v));
      return n >= 1 && n <= 5 ? { value: n } : { error: 'Оценка от 1 до 5' };
    }
    case 'date': return DATE.test(v) ? { value: v } : { error: 'Дата в виде ГГГГ-ММ-ДД' };
    case 'select': return (def.options || []).includes(v) ? { value: v } : { error: 'Такого варианта нет' };
    case 'url': return { value: urlish(v).slice(0, 2000) };
    case 'email': return /^[^\s@]+@[^\s@]+$/.test(v) ? { value: v.slice(0, 200) } : { error: 'Почта в виде имя@домен' };
    case 'phone': return { value: v.slice(0, 50) };
    case 'image': return /^img:[\w-]{1,64}$/.test(v) ? { value: v } : { value: undefined };
    case 'relation': return ID.test(v) ? { value: v } : { value: undefined };
    case 'longtext': return { value: v.slice(0, 5000) };
    default: return { value: v.slice(0, 500) };
  }
}

// Поставить значение поля у записи (без сохранения). Пустое — ключ убирается.
export function setValue(item, def, value) {
  const f = { ...(item.fields || {}) };
  if (value === undefined) delete f[def.key]; else f[def.key] = value;
  if (Object.keys(f).length) item.fields = f; else delete item.fields;
  return item;
}
const empty = (v) => v === undefined || v === null || v === '' || v === false || (Array.isArray(v) && !v.length);
export const valueOf = (item, def) => (item && item.fields ? item.fields[def.key] : undefined);

const nf = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 6 });
const mf = new Intl.NumberFormat('ru-RU', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
export const fmtMoney = (n, cur) => mf.format(n).replace(/ /g, ' ') + ' ' + (cur || '₽');
export function fmtDate(s) {
  if (!DATE.test(String(s))) return String(s || '');
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short', year: 'numeric' }).replace(' г.', '');
}

// Значение текстом: для карточек, таблицы, CSV и поиска. lookup(id) → название связанной записи.
export function display(def, v, lookup) {
  if (empty(v)) return '';
  switch (def.kind) {
    case 'number': return typeof v === 'number' ? nf.format(v).replace(/ /g, ' ') : String(v);
    case 'money': return typeof v === 'number' ? fmtMoney(v, def.currency) : String(v);
    case 'date': return fmtDate(v);
    case 'checkbox': return v === true ? 'Да' : '';
    case 'rating': return typeof v === 'number' ? '★'.repeat(Math.max(0, Math.min(5, v))) + '☆'.repeat(Math.max(0, 5 - Math.min(5, v))) : String(v);
    case 'multiselect': return Array.isArray(v) ? v.join(', ') : String(v);
    case 'secret': return '••••••';
    case 'image': return 'Картинка';
    case 'relation': return (lookup && lookup(v)) || 'Запись удалена';
    default: return String(v);
  }
}

// Ключ сортировки: пустые всегда в конце (null).
export function sortKey(def, v) {
  if (empty(v)) return null;
  if (NUMERIC.has(def.kind)) return typeof v === 'number' ? v : parseNum(v);
  if (def.kind === 'checkbox') return 1;
  if (def.kind === 'select') { const i = (def.options || []).indexOf(v); return i < 0 ? 1e6 : i; }
  if (def.kind === 'secret') return null;
  return (Array.isArray(v) ? v.join(', ') : String(v)).toLowerCase();
}
export function compare(def, a, b, dir = 1) {
  const x = sortKey(def, a), y = sortKey(def, b);
  if (x === null || (typeof x === 'number' && Number.isNaN(x))) return y === null ? 0 : 1;
  if (y === null || (typeof y === 'number' && Number.isNaN(y))) return -1;
  if (typeof x === 'number' && typeof y === 'number') return (x - y) * dir;
  return String(x).localeCompare(String(y), 'ru', { numeric: true }) * dir;
}

// Срок действия (поле-дата с отметкой «срок»): сколько осталось. state: late — истёк, soon — 14 дней и меньше, ok.
const days$ = (n) => { const a = n % 10, b = n % 100; return a === 1 && b !== 11 ? 'день' : a >= 2 && a <= 4 && (b < 12 || b > 14) ? 'дня' : 'дней'; };
export function expiry(v, today) {
  if (typeof v !== 'string' || !DATE.test(v) || !DATE.test(String(today))) return null;
  const days = Math.round((Date.parse(v + 'T00:00:00Z') - Date.parse(today + 'T00:00:00Z')) / 864e5);
  const state = days < 0 ? 'late' : days <= 14 ? 'soon' : 'ok';
  const text = days < 0 ? `истёк ${-days} ${days$(-days)} назад` : days === 0 ? 'истекает сегодня' : days === 1 ? 'истекает завтра' : `истекает через ${days} ${days$(days)}`;
  return { days, state, text };
}
// Записи спейса, у которых срок истёк или подходит (within дней): [{ item, ty, def, ex }] по возрастанию срока.
export function expiring(doc, today, within = 14) {
  if (!doc) return [];
  const tys = new Map(types({ all: true }).map((t) => [t.id, t]));
  const out = [];
  for (const it of Object.values(doc.items)) {
    if (it.deleted || !it.kind || !it.fields) continue;
    const ty = tys.get(it.kind);
    if (!ty) continue;
    for (const def of ty.defs) {
      if (!def.expires) continue;
      const ex = expiry(valueOf(it, def), today);
      if (ex && ex.days <= within) out.push({ item: it, ty, def, ex });
    }
  }
  return out.sort((a, b) => a.ex.days - b.ex.days);
}

// Итог колонки: сумма чисел и денег, средняя оценка, сколько флажков. null — итога нет.
export function total(def, values) {
  if (def.kind === 'number' || def.kind === 'money') {
    const ns = values.filter((v) => typeof v === 'number');
    if (!ns.length) return null;
    const s = ns.reduce((a, b) => a + b, 0);
    return { value: s, text: def.kind === 'money' ? fmtMoney(Math.round(s * 100) / 100, def.currency) : nf.format(Math.round(s * 1e6) / 1e6).replace(/ /g, ' ') };
  }
  if (def.kind === 'rating') {
    const ns = values.filter((v) => typeof v === 'number');
    return ns.length ? { value: ns.reduce((a, b) => a + b, 0) / ns.length, text: 'в среднем ' + (ns.reduce((a, b) => a + b, 0) / ns.length).toFixed(1).replace('.', ',') } : null;
  }
  if (def.kind === 'checkbox') {
    const n = values.filter((v) => v === true).length;
    return { value: n, text: `${n} из ${values.length}` };
  }
  return null;
}

// Текст полей для поиска и тегов. Секреты сюда не попадают.
export function fieldsText(item, ty) {
  const t = ty || (item && item.kind ? typeById(item.kind) : null);
  if (!item || !item.fields) return '';
  // Секреты, картинки и связи (там id) в текст не идут.
  const skip = new Set(t ? t.defs.filter((d) => d.kind === 'secret' || d.kind === 'image' || d.kind === 'relation').map((d) => d.key) : []);
  const out = [];
  for (const [k, v] of Object.entries(item.fields)) {
    if (skip.has(k)) continue;
    if (typeof v === 'string' && !/^img:/.test(v)) out.push(v);
    else if (Array.isArray(v)) out.push(v.join(' '));
  }
  return out.join(' ');
}

// ---------- коллекция: записи одного типа в спейсе ----------
export function itemsOfType(doc, ty) {
  if (!doc || !ty) return [];
  const want = ty.base === 'record' ? 'record' : ty.base;
  return Object.values(doc.items).filter((it) => !it.deleted && it.type === want && it.kind === ty.id);
}
// Новая запись (не сохранена). Для задачи и заметки — свои поля по основе.
export function blank(ty, extra = {}) {
  const base = { id: MS.uid(), kind: ty.id, title: '' };
  if (ty.base === 'task') return { ...base, type: 'task', listId: 'inbox', note: '', due: '', done: false, doneAt: 0, pinned: false, subs: [], order: Date.now(), ...extra };
  if (ty.base === 'note') return { ...base, type: 'note', body: '', createdAt: Date.now(), ...extra };
  return { ...base, type: 'record', createdAt: Date.now(), ...extra };
}

// Название записи по id (для полей-связей).
export function titleIn(doc, id) {
  const it = doc && doc.items[id];
  if (!it || it.deleted) return '';
  return it.title || (it.body || '').slice(0, 60) || 'Без названия';
}

// CSV коллекции: название, у задач — готово и срок, потом поля. Секреты не выгружаются.
export function collectionCsv(doc, ty, rows) {
  const defs = ty.defs.filter((d) => d.kind !== 'secret' && d.kind !== 'image');
  const head = ['Название', ...(ty.base === 'task' ? ['Выполнена', 'Срок'] : []), ...defs.map((d) => d.label + (d.kind === 'money' ? `, ${d.currency}` : ''))];
  const num = (n) => String(n).replace('.', ',');
  const out = [head];
  for (const it of rows || itemsOfType(doc, ty)) {
    out.push([
      it.title || '',
      ...(ty.base === 'task' ? [it.done ? 'да' : '', it.due || ''] : []),
      ...defs.map((d) => {
        const v = valueOf(it, d);
        if (empty(v)) return '';
        if ((d.kind === 'number' || d.kind === 'money' || d.kind === 'rating') && typeof v === 'number') return num(v);
        if (d.kind === 'date') return v;
        return display(d, v, (id) => titleIn(doc, id));
      }),
    ]);
  }
  return MS.features.toCsv(out);
}

// ---------- готовые заготовки типов ----------
const sel = (label, options) => ({ label, kind: 'select', options });
export const TYPE_TEMPLATES = [
  { name: 'Контакты', base: 'record', defs: [{ label: 'Телефон', kind: 'phone' }, { label: 'Почта', kind: 'email' }, { label: 'Компания', kind: 'text' }, { label: 'День рождения', kind: 'date' }, { label: 'Заметка', kind: 'longtext' }] },
  { name: 'Книги и фильмы', base: 'record', defs: [{ label: 'Автор', kind: 'text' }, sel('Статус', ['Хочу', 'Начал', 'Готово']), { label: 'Оценка', kind: 'rating' }, { label: 'Ссылка', kind: 'url' }] },
  { name: 'Клиенты', base: 'record', defs: [{ label: 'Контакт', kind: 'text' }, { label: 'Телефон', kind: 'phone' }, { label: 'Почта', kind: 'email' }, sel('Стадия', ['Заявка', 'Переговоры', 'Договор', 'Оплачено']), { label: 'Бюджет', kind: 'money', currency: '₽' }] },
  { name: 'Ошибки', base: 'task', defs: [sel('Важность', ['Низкая', 'Средняя', 'Высокая', 'Срочно']), { label: 'Версия', kind: 'text' }, { label: 'Ссылка', kind: 'url' }] },
  { name: 'Встречи', base: 'note', defs: [{ label: 'Дата', kind: 'date' }, { label: 'Участники', kind: 'text' }, sel('Итог', ['Договорились', 'Перенесли', 'Без решения'])] },
];

// Типы для сейфа (этап 6): пароли, ключи и токены — в зашифрованном сейфе. В описании типа (settings.json)
// только названия полей, значения лежат в сейфе.
const sec = (label, hint) => ({ label, kind: 'secret', ...(hint ? { hint } : {}) });
const note = { label: 'Заметка', kind: 'longtext' };
export const VAULT_TEMPLATES = [
  { name: 'Логины', base: 'record', vault: true, defs: [{ label: 'Сайт', kind: 'url', hint: 'example.com' }, { label: 'Логин', kind: 'text', hint: 'Имя или почта для входа' }, sec('Пароль'), { label: 'Почта', kind: 'email', hint: 'Куда приходят письма' }, sec('Резервные коды', 'Коды двухфакторного входа'), note] },
  { name: 'Почтовые ящики', base: 'record', vault: true, defs: [{ label: 'Адрес', kind: 'email', hint: 'name@example.com' }, sec('Пароль'), sec('Пароль приложения', 'Для почтовых программ'), { label: 'IMAP', kind: 'text', hint: 'imap.example.com:993' }, { label: 'SMTP', kind: 'text', hint: 'smtp.example.com:465' }, note] },
  { name: 'Токены', base: 'record', vault: true, defs: [{ label: 'Сервис', kind: 'url', hint: 'github.com' }, sec('Токен'), { label: 'Действует до', kind: 'date', expires: true }, { label: 'Права', kind: 'text', hint: 'repo, read:user' }, note] },
  { name: 'Серверы', base: 'record', vault: true, defs: [{ label: 'Хост', kind: 'text', hint: 'IP или домен' }, { label: 'Порт', kind: 'number', hint: '22' }, { label: 'Пользователь', kind: 'text', hint: 'root' }, sec('Пароль'), { label: 'Ключ SSH', kind: 'text', hint: 'Где лежит: ~/.ssh/id_ed25519' }, { label: 'Панель', kind: 'url', hint: 'https://panel.example.com' }, note] },
];

export const schema = {
  KINDS, BASES, MAX_DEFS, kindName, hasOptions, newKey, normDef, normType, types, typeById, saveType, archiveType, usage, removeType,
  parseNum, coerce, setValue, valueOf, display, sortKey, compare, total, fieldsText, fmtMoney, fmtDate,
  itemsOfType, blank, titleIn, collectionCsv, TYPE_TEMPLATES, VAULT_TEMPLATES, expiry, expiring,
};
MS.schema = schema;
