import { MS } from './state.js';
import './store.js';
import './schema.js';
// Расходы (этап 5).
// Расход — запись готового типа «Расходы» (id ty-expense, основа «Запись») с полями «Сумма», «Дата», «Категория».
// Тип создаётся при первом расходе и дальше живёт как обычный: виден в «Коллекциях», ему можно добавить поля.
// Три основных поля убрать нельзя: на них стоит экран «Расходы». Если их всё же нет, ensureType вернёт их.
// Подписка — запись спейса {type: 'sub', title, amount, cat, period: 'week'|'month'|'year', next, dom, paused?}.
// В день списания (при запуске, после синхронизации, при возврате в окно) подписка даёт расход с id
// `ex-<id подписки>-<дата>`: на всех устройствах он один и тот же, повторов нет. Удалённое списание
// остаётся в данных с отметкой deleted и не возвращается.
// Сейф не участвует: его данные открываются только после пароля.

export const TYPE_ID = 'ty-expense';
export const LOCKED = new Set(['amount', 'date', 'cat']);
export const DEFAULT_CATS = ['Еда', 'Транспорт', 'Дом', 'Связь', 'Здоровье', 'Развлечения', 'Одежда', 'Подписки', 'Прочее'];
const BASE_DEFS = [
  { key: 'amount', label: 'Сумма', kind: 'money', currency: '₽' },
  { key: 'date', label: 'Дата', kind: 'date' },
  { key: 'cat', label: 'Категория', kind: 'select', options: DEFAULT_CATS },
];
export const PERIODS = [['week', 'Раз в неделю', 'в неделю'], ['month', 'Раз в месяц', 'в месяц'], ['year', 'Раз в год', 'в год']];
const PERIOD_SET = new Set(PERIODS.map(([p]) => p));
const MAX_CATS = 50;
const MAX_AMOUNT = 1e9;

const S = () => MS.store;
const X = () => MS.schema;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const pad = (n) => String(n).padStart(2, '0');
const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parts = (s) => s.split('-').map(Number);
function realDate(y, m, d) {
  const x = new Date(y, m - 1, d);
  return x.getFullYear() === y && x.getMonth() === m - 1 && x.getDate() === d ? iso(x) : null;
}
function addDays(s, n) { const [y, m, d] = parts(s); return iso(new Date(y, m - 1, d + n)); }
// Через n месяцев, день — dom (31 января + месяц → 28 или 29 февраля).
function addMonths(s, n, dom) {
  const [y, m, d] = parts(s);
  const last = new Date(y, m - 1 + n + 1, 0).getDate();
  return iso(new Date(y, m - 1 + n, Math.min(dom || d, last)));
}
export function advance(s, period, dom) {
  if (period === 'week') return addDays(s, 7);
  return addMonths(s, period === 'year' ? 12 : 1, dom);
}
export const ym = (s) => s.slice(0, 7);
export function shiftYm(m, n) { const [y, mo] = parts(m); const x = new Date(y, mo - 1 + n, 1); return `${x.getFullYear()}-${pad(x.getMonth() + 1)}`; }
export const MONTHS = ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'];
const MONTHS_IN = ['январе', 'феврале', 'марте', 'апреле', 'мае', 'июне', 'июле', 'августе', 'сентябре', 'октябре', 'ноябре', 'декабре'];
const MONTHS_SHORT = ['янв', 'фев', 'мар', 'апр', 'май', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];
export const monthName = (m) => `${MONTHS[+m.slice(5, 7) - 1]} ${m.slice(0, 4)}`;
export const monthIn = (m, thisYear) => `в ${MONTHS_IN[+m.slice(5, 7) - 1]}${m.slice(0, 4) === thisYear ? '' : ' ' + m.slice(0, 4)}`;
export const monthShort = (m) => MONTHS_SHORT[+m.slice(5, 7) - 1];

// ---------- тип «Расходы» ----------
export function type() { return X().typeById(TYPE_ID); }
// Создать тип или вернуть ему основные поля. Возвращает описание типа.
export function ensureType() {
  const st = S().settings();
  const raw = st.items[TYPE_ID];
  const ty = raw && !raw.deleted ? X().normType(raw) : null;
  if (ty) {
    let changed = false;
    const defs = ty.defs.map((d) => {
      const base = BASE_DEFS.find((b) => b.key === d.key);
      if (!base || d.kind === base.kind) return d;
      changed = true;
      return { ...base, label: d.label || base.label };
    });
    const missing = BASE_DEFS.filter((b) => !defs.some((d) => d.key === b.key));
    if (!changed && !missing.length) return ty;
    return X().saveType({ ...ty, defs: [...missing, ...defs] });
  }
  const order = Math.max(0, ...X().types({ all: true }).map((t) => t.order)) + 1;
  S().put(st, { id: TYPE_ID, type: 'schema', name: 'Расходы', base: 'record', defs: BASE_DEFS.map((d) => ({ ...d, ...(d.options ? { options: [...d.options] } : {}) })), order });
  return type();
}
const def = (ty, key) => ty && ty.defs.find((d) => d.key === key);
export const currency = () => { const d = def(type(), 'amount'); return d ? d.currency : '₽'; };
export const cats = () => { const d = def(type(), 'cat'); return d ? d.options : DEFAULT_CATS; };
// Категория из ввода: есть такая (без учёта регистра) — она, нет — новая с большой буквы.
// Вариантов у поля не больше 50: дальше новые идут в «Прочее».
export function catFor(name, create = true) {
  const n = String(name || '').trim().replace(/^#/, '').replace(/[_]+/g, ' ').slice(0, 60);
  if (!n) return '';
  const ty = type();
  const d = def(ty, 'cat');
  const list = d ? d.options : DEFAULT_CATS;
  const found = list.find((o) => o.toLowerCase() === n.toLowerCase());
  if (found) return found;
  const nice = n[0].toUpperCase() + n.slice(1);
  if (!create || !d) return nice;
  if (list.length >= MAX_CATS) return list.includes('Прочее') ? 'Прочее' : list[list.length - 1];
  X().saveType({ ...ty, defs: ty.defs.map((x) => (x.key === 'cat' ? { ...x, options: [...x.options, nice] } : x)) });
  return nice;
}

// ---------- быстрый ввод: «-500 кофе #еда», «-1 200,50 такси вчера», «обед 350 #еда 05.12» ----------
const NUM = '(\\d{1,3}(?:[ \\u00a0]\\d{3})+|\\d+)(?:[.,](\\d{1,2}))?';
const CUR = '(?:\\s*(?:₽|р\\.?|руб\\.?|rub))?';
const MUL = '(?:(к|k)|\\s*(тыс)\\.?)?';
const LEAD = new RegExp(`^([-−–+]?)\\s*${NUM}${MUL}${CUR}(?=\\s|$)`, 'iu');
const TAIL = new RegExp(`(?:^|\\s)([-−–+]?)${NUM}${MUL}${CUR}(?=\\s*$)`, 'iu');
const DAYWORD = /(?<![\p{L}\d])(сегодня|вчера|позавчера)(?![\p{L}\d])/iu;
const DDMM = /(?<![\p{L}\d.,])(\d{1,2})\.(\d{1,2})(?:\.(\d{4}|\d{2}))?(?![\p{L}\d]|[.,]\d)/u;
const TAG = /(?<![\p{L}\d_])#([\p{L}\d_-]+)/u;
function amountOf(m) {
  const whole = m[2].replace(/[  ]/g, '');
  let n = Number(whole + (m[3] ? '.' + m[3] : ''));
  if (m[4] || m[5]) n *= 1000;
  return Math.round(n * 100) / 100;
}
// Разбор строки. today — 'ГГГГ-ММ-ДД'. Ответ: { amount, title, cat, date } или { error }.
// Дата без года — прошедшая: «05.12» в ноябре — это прошлый декабрь.
export function parse(text, today) {
  let s = ' ' + String(text || '').replace(/\s+/g, ' ').trim() + ' ';
  let m = s.trim().match(LEAD);
  let amount = null, sign = '';
  if (m) { amount = amountOf(m); sign = m[1]; s = ' ' + s.trim().slice(m[0].length) + ' '; }
  let date = today;
  const w = s.match(DAYWORD);
  if (w) {
    date = addDays(today, { 'сегодня': 0, 'вчера': -1, 'позавчера': -2 }[w[1].toLowerCase()]);
    s = s.replace(w[0], ' ');
  } else {
    const d = s.match(DDMM);
    if (d) {
      const [ty] = parts(today);
      let y = d[3] ? +d[3] + (d[3].length === 2 ? 2000 : 0) : ty;
      let x = realDate(y, +d[2], +d[1]);
      if (x && !d[3] && x > today) x = realDate(y - 1, +d[2], +d[1]);
      if (!x) return { error: 'Такой даты нет: ' + d[0] };
      date = x;
      s = s.replace(d[0], ' ');
    }
  }
  let cat = '';
  const t = s.match(TAG);
  if (t) { cat = t[1]; s = s.replace(t[0], ' '); }
  if (amount == null) {
    m = s.trimEnd().match(TAIL);
    if (m) { amount = amountOf(m); sign = m[1]; s = s.trimEnd().slice(0, m.index) + ' '; }
  }
  if (amount == null) return { error: 'Нужна сумма: -500 кофе #еда' };
  if (sign === '+') return { error: 'Доходы MSync пока не считает: только расходы' };
  if (!(amount > 0) || amount >= MAX_AMOUNT) return { error: 'Сумма от 0,01 до миллиарда' };
  const title = s.replace(/\s+/g, ' ').trim().slice(0, 300);
  return { amount, title, cat, date };
}

// ---------- расходы ----------
export function isExpense(it) { return !!it && !it.deleted && it.type === 'record' && it.kind === TYPE_ID; }
export const amountOfItem = (it) => (it.fields && typeof it.fields.amount === 'number' && Number.isFinite(it.fields.amount) ? it.fields.amount : 0);
export function dateOf(it) {
  const d = it.fields && it.fields.date;
  return typeof d === 'string' && DATE.test(d) ? d : iso(new Date(it.createdAt || it.updatedAt || Date.now()));
}
export const catOf = (it) => (it.fields && typeof it.fields.cat === 'string' ? it.fields.cat : '');
export function expensesOf(doc) { return doc ? Object.values(doc.items).filter(isExpense) : []; }
// Категория по прошлому расходу с тем же названием: «кофе» без тега попадёт туда же, куда прошлый кофе.
export function guessCat(docs, title) {
  const t = String(title || '').trim().toLowerCase();
  if (!t) return '';
  let best = null;
  for (const d of docs) for (const it of expensesOf(d)) {
    if (catOf(it) && (it.title || '').trim().toLowerCase() === t && (!best || (it.createdAt || 0) > (best.createdAt || 0))) best = it;
  }
  return best ? catOf(best) : '';
}
// Записать расход из разобранной строки (или из формы). Возвращает запись.
export function add(doc, p, extra = {}) {
  ensureType();
  const cat = p.cat ? catFor(p.cat) : guessCat([doc, ...S().spaces()], p.title);
  const fields = { amount: Math.round(p.amount * 100) / 100, date: p.date };
  if (cat) fields.cat = cat;
  const title = p.title || cat || 'Расход';
  return S().put(doc, { id: MS.uid(), type: 'record', kind: TYPE_ID, title, createdAt: Date.now(), fields, ...extra });
}

// Сводка месяца: всего, сколько трат, по категориям (по убыванию суммы).
export function summary(rows, m) {
  const list = rows.filter((it) => ym(dateOf(it)) === m);
  const by = new Map();
  let total = 0;
  for (const it of list) {
    const a = amountOfItem(it), c = catOf(it);
    total += a;
    const x = by.get(c) || { cat: c, sum: 0, n: 0 };
    x.sum += a; x.n++;
    by.set(c, x);
  }
  const r2 = (n) => Math.round(n * 100) / 100;
  const catsOut = [...by.values()].map((x) => ({ ...x, sum: r2(x.sum) })).sort((a, b) => b.sum - a.sum || a.cat.localeCompare(b.cat, 'ru'));
  return { total: r2(total), count: list.length, cats: catsOut, rows: list };
}
// Итоги за n месяцев до last включительно: [{ m, total }], старые слева.
export function months(rows, last, n = 6) {
  const out = [];
  for (let i = n - 1; i >= 0; i--) out.push({ m: shiftYm(last, -i), total: 0 });
  const idx = new Map(out.map((x, i) => [x.m, i]));
  for (const it of rows) { const i = idx.get(ym(dateOf(it))); if (i !== undefined) out[i].total += amountOfItem(it); }
  for (const x of out) x.total = Math.round(x.total * 100) / 100;
  return out;
}
// CSV для Excel: дата, спейс, сумма (с запятой), валюта, категория, описание, подписка.
export function csv(rows, spaceName) {
  const cur = currency();
  const out = [['Дата', 'Спейс', 'Сумма', 'Валюта', 'Категория', 'Описание', 'Подписка']];
  const sorted = [...rows].sort((a, b) => dateOf(a.it || a).localeCompare(dateOf(b.it || b)));
  for (const r of sorted) {
    const it = r.it || r;
    out.push([dateOf(it), spaceName(r.space || ''), String(amountOfItem(it)).replace('.', ','), cur, catOf(it), it.title || '', it.sub ? 'да' : '']);
  }
  return MS.features.toCsv(out);
}

// ---------- подписки ----------
export function normSub(it) {
  if (!it || it.deleted || it.type !== 'sub') return null;
  const amount = typeof it.amount === 'number' && it.amount > 0 && it.amount < MAX_AMOUNT ? it.amount : 0;
  if (!amount || !DATE.test(String(it.next)) || !PERIOD_SET.has(it.period)) return null;
  return { ...it, amount, dom: it.dom >= 1 && it.dom <= 31 ? it.dom : +it.next.slice(8, 10) };
}
export function subsOf(doc) {
  return doc ? Object.values(doc.items).map(normSub).filter(Boolean).sort((a, b) => (a.paused ? 1 : 0) - (b.paused ? 1 : 0) || a.next.localeCompare(b.next) || (a.title || '').localeCompare(b.title || '', 'ru')) : [];
}
// Сколько подписка стоит в месяц (неделя — 52/12, год — 1/12).
export const perMonth = (s) => (s.period === 'week' ? (s.amount * 52) / 12 : s.period === 'year' ? s.amount / 12 : s.amount);
// Сохранить подписку. draft: { id?, title, amount, period, next, cat }. Ответ: подписка или { error }.
export function saveSub(doc, draft) {
  const title = String(draft.title || '').trim().slice(0, 100);
  const amount = typeof draft.amount === 'number' ? draft.amount : X().parseNum(draft.amount);
  if (!title) return { error: 'Назовите подписку' };
  if (!(amount > 0) || amount >= MAX_AMOUNT) return { error: 'Сумма — число больше нуля, например 299' };
  if (!PERIOD_SET.has(draft.period)) return { error: 'Выберите, как часто списание' };
  if (!DATE.test(String(draft.next)) || !realDate(...parts(draft.next))) return { error: 'Укажите дату списания' };
  const prev = draft.id ? doc.items[draft.id] : null;
  ensureType();
  const cat = draft.cat ? catFor(draft.cat) : '';
  const it = { ...(prev && !prev.deleted ? prev : {}), id: prev ? prev.id : 'sub-' + MS.uid(), type: 'sub', title, amount: Math.round(amount * 100) / 100, period: draft.period, next: draft.next, dom: +draft.next.slice(8, 10) };
  if (cat) it.cat = cat; else delete it.cat;
  if (!prev) it.createdAt = Date.now();
  S().put(doc, it);
  return it;
}
// Пауза: списаний нет. При возобновлении пропущенные даты не списываются — следующая не раньше сегодня.
export function pauseSub(doc, id, on, today) {
  const s = normSub(doc.items[id]);
  if (!s) return;
  const it = { ...doc.items[id] };
  if (on) it.paused = true;
  else {
    delete it.paused;
    let next = s.next, guard = 0;
    while (next < today && guard++ < 1000) next = advance(next, s.period, s.dom);
    it.next = next;
  }
  S().put(doc, it);
}
export function removeSub(doc, id) { S().remove(doc, id, false, false); }
export const chargeId = (subId, date) => `ex-${subId}-${date.replace(/-/g, '')}`;
// Списать всё, что подошло к сегодняшнему дню. Возвращает, сколько расходов записано.
export function chargeDue(doc, today) {
  let made = 0;
  for (const s of subsOf(doc)) {
    if (s.paused || s.next > today) continue;
    let next = s.next, guard = 0;
    while (next <= today && guard++ < 400) {
      const id = chargeId(s.id, next);
      if (!doc.items[id]) {
        ensureType();
        const fields = { amount: s.amount, date: next };
        if (s.cat) fields.cat = s.cat;
        const [y, m, d] = parts(next);
        S().put(doc, { id, type: 'record', kind: TYPE_ID, title: s.title, createdAt: new Date(y, m - 1, d, 12).getTime(), fields, sub: s.id });
        made++;
      }
      next = advance(next, s.period, s.dom);
    }
    S().put(doc, { ...doc.items[s.id], next });
  }
  return made;
}
export function chargeAll(today) {
  let n = 0;
  for (const d of S().spaces()) n += chargeDue(d, today);
  return n;
}

export const money = {
  TYPE_ID, LOCKED, DEFAULT_CATS, PERIODS, MONTHS, type, ensureType, currency, cats, catFor, parse, advance, ym, shiftYm,
  monthName, monthIn, monthShort, isExpense, amountOfItem, dateOf, catOf, expensesOf, guessCat, add, summary, months, csv,
  normSub, subsOf, perMonth, saveSub, pauseSub, removeSub, chargeId, chargeDue, chargeAll,
};
MS.money = money;
