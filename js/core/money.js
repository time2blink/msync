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
// Валюты и доходы (этап 14). Итоги считаются в основной валюте. Настройка — запись
// {id: 'money-cfg', type: 'money-cfg', base, list, rates} в settings.json, общая для всех устройств;
// rates: {USD: {r, d}} — сколько основной валюты в одной единице и с какого дня этот курс.
// Запись в другой валюте хранит ccy (код) и rate (курс на день записи): новый курс старые записи не пересчитывает.
// Запись без ccy — в основной валюте. Смена основной валюты суммы не пересчитывает: «500» станет 500 в новой.
// Доход — та же запись с inc: true; в «Потрачено», категории и «Итоги года» доходы не входят.

export const TYPE_ID = 'ty-expense';
export const CFG_ID = 'money-cfg';
// Код, название, знак. Порядок — порядок в списках выбора.
export const CURRENCIES = [
  ['UAH', 'Гривна', '₴'], ['USD', 'Доллар США', '$'], ['EUR', 'Евро', '€'], ['MDL', 'Молдавский лей', 'лей'],
  ['RUB', 'Рубль', '₽'], ['INR', 'Индийская рупия', '₹'], ['PLN', 'Злотый', 'zł'], ['RON', 'Румынский лей', 'lei'],
  ['GBP', 'Фунт стерлингов', '£'], ['CHF', 'Швейцарский франк', 'CHF'], ['CZK', 'Чешская крона', 'Kč'], ['HUF', 'Форинт', 'Ft'],
  ['TRY', 'Турецкая лира', '₺'], ['GEL', 'Лари', '₾'], ['KZT', 'Тенге', '₸'], ['BYN', 'Белорусский рубль', 'Br'],
  ['AMD', 'Драм', '֏'], ['AZN', 'Манат', '₼'], ['UZS', 'Сум', 'сум'], ['ILS', 'Шекель', '₪'],
  ['AED', 'Дирхам ОАЭ', 'AED'], ['CNY', 'Юань', 'CN¥'], ['JPY', 'Иена', '¥'], ['KRW', 'Вона', '₩'],
  ['THB', 'Бат', '฿'], ['VND', 'Донг', '₫'], ['IDR', 'Индонезийская рупия', 'Rp'], ['CAD', 'Канадский доллар', 'C$'],
  ['AUD', 'Австралийский доллар', 'A$'], ['BRL', 'Реал', 'R$'], ['SEK', 'Шведская крона', 'SEK'], ['NOK', 'Норвежская крона', 'NOK'],
  ['DKK', 'Датская крона', 'DKK'], ['RSD', 'Сербский динар', 'RSD'],
];
const CODE = /^[A-Z]{3}$/;
const KNOWN = new Map(CURRENCIES.map((c) => [c[0], c]));
// Слова и знаки в быстром вводе («-20 $», «+1000 грн», «-15 евро»). Коды из CURRENCIES понимаются всегда.
const CUR_WORDS = [
  ['UAH', ['₴', 'грн', 'гривен', 'гривна', 'гривны', 'гривень', 'гривня']],
  ['USD', ['$', 'долл', 'доллар', 'доллара', 'долларов', 'доллары', 'бакс', 'бакса', 'баксов']],
  ['EUR', ['€', 'евро']],
  ['MDL', ['лей', 'лея', 'леев', 'lei']],
  ['RUB', ['₽', 'р', 'руб', 'рубль', 'рубля', 'рублей']],
  ['INR', ['₹', 'rs', 'рупий', 'рупии', 'рупия']],
  ['PLN', ['zł', 'zl', 'злотый', 'злотых', 'злотого']],
  ['GBP', ['£', 'фунт', 'фунта', 'фунтов']],
  ['TRY', ['₺', 'лира', 'лиры', 'лир']],
  ['GEL', ['₾', 'лари']], ['KZT', ['₸', 'тенге']], ['ILS', ['₪', 'шекель', 'шекеля', 'шекелей']],
];
const WORD_CODE = new Map();
for (const [code, words] of CUR_WORDS) for (const w of words) WORD_CODE.set(w.toLowerCase(), code);
for (const [code] of CURRENCIES) WORD_CODE.set(code.toLowerCase(), code);
// Знак валюты у старого типа «Расходы» (до этапа 14 — поле «Валюта» в окне типа): ₽ → RUB.
const SYM_CODE = new Map([['₽', 'RUB'], ['р', 'RUB'], ['р.', 'RUB'], ['руб', 'RUB'], ['руб.', 'RUB'], ['₴', 'UAH'], ['грн', 'UAH'], ['$', 'USD'], ['€', 'EUR'],
  ['лей', 'MDL'], ['l', 'MDL'], ['₹', 'INR'], ['zł', 'PLN'], ['£', 'GBP'], ['₸', 'KZT'], ['₾', 'GEL'], ['₺', 'TRY'], ['₪', 'ILS']]);
const reEsc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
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
  const sym = symbolOf(cfg().base);
  S().put(st, { id: TYPE_ID, type: 'schema', name: 'Расходы', base: 'record', defs: BASE_DEFS.map((d) => ({ ...d, ...(d.options ? { options: [...d.options] } : {}), ...(d.key === 'amount' ? { currency: sym } : {}) })), order });
  return type();
}
const def = (ty, key) => ty && ty.defs.find((d) => d.key === key);

// ---------- валюты ----------
const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const round = (n, k = 2) => Math.round(n * 10 ** k) / 10 ** k;
export const symbolOf = (code) => (KNOWN.get(code) || [code, code, code])[2];
export function nameOf(code) {
  const k = KNOWN.get(code);
  if (k) return k[1];
  try { return new Intl.DisplayNames(['ru'], { type: 'currency' }).of(code) || code; } catch { return code; }
}
// Настройка валют. Без записи основная — по знаку поля «Сумма» старого типа, иначе RUB; set: false — ещё не выбирали.
export function cfg() {
  const st = S().settings();
  const raw = st && st.items[CFG_ID];
  const live = raw && !raw.deleted ? raw : null;
  let base = live && CODE.test(String(live.base)) ? live.base : '';
  if (!base) {
    const d = def(type(), 'amount');
    const sym = String((d && d.currency) || '').trim();
    base = CODE.test(sym.toUpperCase()) && KNOWN.has(sym.toUpperCase()) ? sym.toUpperCase() : SYM_CODE.get(sym.toLowerCase()) || 'RUB';
  }
  const list = [...new Set((live && Array.isArray(live.list) ? live.list : []).filter((c) => CODE.test(String(c)) && c !== base))].slice(0, 30);
  const rates = {};
  if (live && isObj(live.rates)) {
    for (const [c, v] of Object.entries(live.rates)) {
      if (CODE.test(c) && c !== base && isObj(v) && typeof v.r === 'number' && v.r > 0 && v.r < 1e7) rates[c] = { r: v.r, d: DATE.test(String(v.d)) ? v.d : '' };
    }
  }
  return { base, list, rates, set: !!live };
}
function saveCfg(c) {
  S().put(S().settings(), { id: CFG_ID, type: 'money-cfg', base: c.base, list: c.list, rates: c.rates });
}
export const base = () => cfg().base;
export const currency = () => symbolOf(base());
export const codes = (c = cfg()) => [c.base, ...c.list];
export const rateOf = (code, c = cfg()) => (code === c.base ? 1 : c.rates[code] ? c.rates[code].r : 0);
// Основная валюта. Суммы не пересчитываются; у поля «Сумма» типа меняется знак, чтобы «Коллекции» показывали верный.
export function setBase(code) {
  if (!CODE.test(String(code))) return false;
  const c = cfg();
  if (code === c.base && c.set) return false;
  const next = { base: code, list: c.list.filter((x) => x !== code), rates: { ...c.rates } };
  delete next.rates[code];
  saveCfg(next);
  const ty = type();
  if (ty) X().saveType({ ...ty, defs: ty.defs.map((d) => (d.key === 'amount' ? { ...d, currency: symbolOf(code) } : d)) });
  return true;
}
export function addCur(code) {
  const c = cfg();
  if (!CODE.test(String(code)) || code === c.base || c.list.includes(code)) return false;
  saveCfg({ ...c, list: [...c.list, code] });
  return true;
}
// Убрать валюту из списка. Записи в ней остаются со своим курсом.
export function removeCur(code) {
  const c = cfg();
  const rates = { ...c.rates };
  delete rates[code];
  saveCfg({ ...c, list: c.list.filter((x) => x !== code), rates });
}
// Курс по умолчанию для новых записей. date — день, с которого он действует: более старый курс новый не затирает.
export function setRate(code, r, date, force = true) {
  const c = cfg();
  if (!CODE.test(String(code)) || code === c.base || !(r > 0 && r < 1e7)) return false;
  const old = c.rates[code];
  if (!force && old && old.d && date && date < old.d) return false;
  const list = c.list.includes(code) ? c.list : [...c.list, code];
  saveCfg({ ...c, list, rates: { ...c.rates, [code]: { r: round(r, 6), d: DATE.test(String(date)) ? date : '' } } });
  return true;
}
// Курс из строки: «17,85», «0.0105». Не число — 0.
export function parseRate(s) {
  const t = String(s || '').trim().replace(/\s/g, '').replace(',', '.');
  if (!/^\d+(\.\d+)?$/.test(t)) return 0;
  const n = Number(t);
  return n > 0 && n < 1e7 ? round(n, 6) : 0;
}
export const ccyOf = (it, c = cfg()) => (it && it.ccy && CODE.test(it.ccy) ? it.ccy : c.base);
// Сумма записи в основной валюте; null — курса нет, в итоги не входит.
export function baseOf(it, c = cfg()) {
  const a = amountOfItem(it);
  const code = ccyOf(it, c);
  if (code === c.base) return a;
  const r = typeof it.rate === 'number' && it.rate > 0 ? it.rate : rateOf(code, c);
  return r ? round(a * r) : null;
}
export const fmtIn = (n, code) => X().fmtMoney(round(n), symbolOf(code));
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
// Этап 14: «+1000 $ зарплата» — доход, «-20 евро обед» — в другой валюте, «@17,85» или «курс 17,85» — курс записи.
const NUM = '(?<int>\\d{1,3}(?:[ \\u00a0]\\d{3})+|\\d+)(?:[.,](?<frac>\\d{1,2}))?';
const MUL = '(?:(?<k>к|k)|\\s*(?<t>тыс)\\.?)?';
const TOK = [...WORD_CODE.keys()].sort((a, b) => b.length - a.length).map(reEsc).join('|');
const PRE = '[$€£₴₽₹₸₾₺₪]';
const AMT = `(?<sign>[-−–+]?)\\s*(?<pre>${PRE})?\\s*${NUM}${MUL}(?:\\s*(?<cur>${TOK})\\.?)?`;
const LEAD = new RegExp(`^${AMT}(?=\\s|$)`, 'iu');
const TAIL = new RegExp(`(?:^|\\s)${AMT}(?=\\s*$)`, 'iu');
const RATE = /(?:^|\s)(?:@\s*|курс\s+|по\s+курсу\s+)(\d+(?:[.,]\d{1,6})?)(?=\s|$)/iu;
const DAYWORD = /(?<![\p{L}\d])(сегодня|вчера|позавчера)(?![\p{L}\d])/iu;
const DDMM = /(?<![\p{L}\d.,])(\d{1,2})\.(\d{1,2})(?:\.(\d{4}|\d{2}))?(?![\p{L}\d]|[.,]\d)/u;
const TAG = /(?<![\p{L}\d_])#([\p{L}\d_-]+)/u;
function amountOf(m) {
  const g = m.groups;
  const whole = g.int.replace(/[\s ]/g, '');
  let n = Number(whole + (g.frac ? '.' + g.frac : ''));
  if (g.k || g.t) n *= 1000;
  return Math.round(n * 100) / 100;
}
// Код валюты из знака или слова. «lei» и «лей» — лей той страны, что есть в списке валют (MDL или RON).
function codeOf(m) {
  const w = (m.groups.cur || m.groups.pre || '').toLowerCase();
  if (!w) return '';
  let code = WORD_CODE.get(w) || '';
  if (code === 'MDL') { const have = codes(); if (!have.includes('MDL') && have.includes('RON')) code = 'RON'; }
  return code;
}
// Разбор строки. today — 'ГГГГ-ММ-ДД'. Ответ: { amount, title, cat, date, ccy, rate, inc } или { error }.
// ccy — код валюты, если её назвали ('' — основная), rate — курс из строки (0 — не назвали).
// Дата без года — прошедшая: «05.12» в ноябре — это прошлый декабрь.
export function parse(text, today) {
  let s = ' ' + String(text || '').replace(/\s+/g, ' ').trim() + ' ';
  let rate = 0;
  const rm = s.match(RATE);
  if (rm) { rate = parseRate(rm[1]); if (!rate) return { error: 'Курс — число больше нуля, например @17,85' }; s = s.replace(rm[0], ' '); }
  let m = s.trim().match(LEAD);
  let amount = null, sign = '', ccy = '';
  if (m) { amount = amountOf(m); sign = m.groups.sign; ccy = codeOf(m); s = ' ' + s.trim().slice(m[0].length) + ' '; }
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
    if (m) { amount = amountOf(m); sign = m.groups.sign; ccy = codeOf(m); s = s.trimEnd().slice(0, m.index) + ' '; }
  }
  if (amount == null) return { error: 'Нужна сумма: -500 кофе #еда' };
  if (!(amount > 0) || amount >= MAX_AMOUNT) return { error: 'Сумма от 0,01 до миллиарда' };
  const title = s.replace(/\s+/g, ' ').trim().slice(0, 300);
  return { amount, title, cat, date, ccy, rate, inc: sign === '+' };
}

// ---------- расходы и доходы ----------
// isMoney — любая запись «Расходов», isExpense — трата, isIncome — доход.
export function isMoney(it) { return !!it && !it.deleted && it.type === 'record' && it.kind === TYPE_ID; }
export function isExpense(it) { return isMoney(it) && !it.inc; }
export function isIncome(it) { return isMoney(it) && !!it.inc; }
export function moneyOf(doc) { return doc ? Object.values(doc.items).filter(isMoney) : []; }
export const amountOfItem = (it) => (it.fields && typeof it.fields.amount === 'number' && Number.isFinite(it.fields.amount) ? it.fields.amount : 0);
export function dateOf(it) {
  const d = it.fields && it.fields.date;
  return typeof d === 'string' && DATE.test(d) ? d : iso(new Date(it.createdAt || it.updatedAt || Date.now()));
}
export const catOf = (it) => (it.fields && typeof it.fields.cat === 'string' ? it.fields.cat : '');
export function expensesOf(doc) { return doc ? Object.values(doc.items).filter(isExpense) : []; }
// Категория по прошлой записи с тем же названием: «кофе» без тега попадёт туда же, куда прошлый кофе.
// Доход ищется среди доходов, расход — среди расходов.
export function guessCat(docs, title, inc = false) {
  const t = String(title || '').trim().toLowerCase();
  if (!t) return '';
  let best = null;
  for (const d of docs) for (const it of moneyOf(d)) {
    if (!!it.inc !== !!inc) continue;
    if (catOf(it) && (it.title || '').trim().toLowerCase() === t && (!best || (it.createdAt || 0) > (best.createdAt || 0))) best = it;
  }
  return best ? catOf(best) : '';
}
// Валюта и курс записи. Основная валюта — полей нет. Курс: названный, иначе нынешний по умолчанию, иначе нет
// (тогда запись считается по курсу, который укажут позже). Названный курс с датой записи (быстрый ввод)
// становится курсом по умолчанию, если запись не старее его.
function applyCcy(it, ccy, rate, date) {
  const c = cfg();
  delete it.ccy; delete it.rate;
  if (!ccy || !CODE.test(ccy) || ccy === c.base) return it;
  it.ccy = ccy;
  if (!c.list.includes(ccy)) addCur(ccy);
  if (rate > 0) { it.rate = round(rate, 6); if (date) setRate(ccy, rate, date, false); }
  else if (c.rates[ccy]) it.rate = c.rates[ccy].r;
  return it;
}
// Записать расход или доход из разобранной строки (или из формы). Возвращает запись.
export function add(doc, p, extra = {}) {
  ensureType();
  const inc = !!p.inc;
  const cat = p.cat ? catFor(p.cat) : guessCat([doc, ...S().spaces()], p.title, inc);
  const fields = { amount: Math.round(p.amount * 100) / 100, date: p.date };
  if (cat) fields.cat = cat;
  const title = p.title || cat || (inc ? 'Доход' : 'Расход');
  const it = { id: MS.uid(), type: 'record', kind: TYPE_ID, title, createdAt: Date.now(), fields, ...extra };
  if (inc) it.inc = true;
  applyCcy(it, p.ccy, p.rate, p.date);
  return S().put(doc, it);
}
// Сменить валюту записи (окно записи): у другой валюты — её курс по умолчанию, если своего нет.
export function setItemCcy(it, ccy) {
  const keep = it.ccy === ccy && it.rate > 0 ? it.rate : 0;
  return applyCcy(it, ccy, keep, '');
}

// Сводка месяца в основной валюте: потрачено, сколько трат, по категориям (по убыванию), доходы,
// сколько записей без курса (они не в итогах).
export function summary(rows, m, c = cfg()) {
  const list = rows.filter((it) => ym(dateOf(it)) === m);
  const by = new Map();
  let total = 0, count = 0, income = 0, incCount = 0, missing = 0;
  for (const it of list) {
    const a = baseOf(it, c);
    if (a === null) { missing++; continue; }
    if (it.inc) { income += a; incCount++; continue; }
    const k = catOf(it);
    total += a; count++;
    const x = by.get(k) || { cat: k, sum: 0, n: 0 };
    x.sum += a; x.n++;
    by.set(k, x);
  }
  const catsOut = [...by.values()].map((x) => ({ ...x, sum: round(x.sum) })).sort((a, b) => b.sum - a.sum || a.cat.localeCompare(b.cat, 'ru'));
  return { total: round(total), count, cats: catsOut, income: round(income), incCount, missing, rows: list };
}
// Траты за n месяцев до last включительно, в основной валюте: [{ m, total }], старые слева.
export function months(rows, last, n = 6, c = cfg()) {
  const out = [];
  for (let i = n - 1; i >= 0; i--) out.push({ m: shiftYm(last, -i), total: 0 });
  const idx = new Map(out.map((x, i) => [x.m, i]));
  for (const it of rows) {
    if (it.inc) continue;
    const i = idx.get(ym(dateOf(it)));
    if (i === undefined) continue;
    const a = baseOf(it, c);
    if (a !== null) out[i].total += a;
  }
  for (const x of out) x.total = round(x.total);
  return out;
}
// CSV для Excel: дата, спейс, расход или доход, сумма и валюта записи, курс, сумма в основной валюте,
// категория, описание, подписка. Числа — с запятой.
export function csv(rows, spaceName) {
  const c = cfg();
  const num = (n) => (n === null || n === undefined ? '' : String(n).replace('.', ','));
  const out = [['Дата', 'Спейс', 'Вид', 'Сумма', 'Валюта', 'Курс', `Сумма, ${c.base}`, 'Категория', 'Описание', 'Подписка']];
  const sorted = [...rows].sort((a, b) => dateOf(a.it || a).localeCompare(dateOf(b.it || b)));
  for (const r of sorted) {
    const it = r.it || r;
    const code = ccyOf(it, c);
    const rate = code === c.base ? '' : num(it.rate > 0 ? it.rate : rateOf(code, c) || null);
    out.push([dateOf(it), spaceName(r.space || ''), it.inc ? 'Доход' : 'Расход', num(amountOfItem(it)), code, rate, num(baseOf(it, c)), catOf(it), it.title || '', it.sub ? 'да' : '']);
  }
  return MS.features.toCsv(out);
}

// ---------- подписки ----------
export function normSub(it) {
  if (!it || it.deleted || it.type !== 'sub') return null;
  const amount = typeof it.amount === 'number' && it.amount > 0 && it.amount < MAX_AMOUNT ? it.amount : 0;
  if (!amount || !DATE.test(String(it.next)) || !PERIOD_SET.has(it.period)) return null;
  return { ...it, amount, dom: it.dom >= 1 && it.dom <= 31 ? it.dom : +it.next.slice(8, 10), ...(it.ccy && CODE.test(it.ccy) ? { ccy: it.ccy } : {}) };
}
export function subsOf(doc) {
  return doc ? Object.values(doc.items).map(normSub).filter(Boolean).sort((a, b) => (a.paused ? 1 : 0) - (b.paused ? 1 : 0) || a.next.localeCompare(b.next) || (a.title || '').localeCompare(b.title || '', 'ru')) : [];
}
// Сколько подписка стоит в месяц (неделя — 52/12, год — 1/12).
export const perMonth = (s) => (s.period === 'week' ? (s.amount * 52) / 12 : s.period === 'year' ? s.amount / 12 : s.amount);
// То же в основной валюте по нынешнему курсу; null — курса нет.
export function perMonthBase(s, c = cfg()) {
  const r = rateOf(s.ccy && CODE.test(s.ccy) ? s.ccy : c.base, c);
  return r ? round(perMonth(s) * r) : null;
}
// Сохранить подписку. draft: { id?, title, amount, period, next, cat, ccy? }. Ответ: подписка или { error }.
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
  const c = cfg();
  if (draft.ccy && CODE.test(draft.ccy) && draft.ccy !== c.base) { it.ccy = draft.ccy; addCur(draft.ccy); } else delete it.ccy;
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
        // Подписка в другой валюте: списание берёт курс по умолчанию на этот момент.
        S().put(doc, applyCcy({ id, type: 'record', kind: TYPE_ID, title: s.title, createdAt: new Date(y, m - 1, d, 12).getTime(), fields, sub: s.id }, s.ccy, 0, next));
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
  TYPE_ID, CFG_ID, CURRENCIES, LOCKED, DEFAULT_CATS, PERIODS, MONTHS, type, ensureType, currency, cats, catFor, parse, advance, ym, shiftYm,
  monthName, monthIn, monthShort, isMoney, isExpense, isIncome, moneyOf, amountOfItem, dateOf, catOf, expensesOf, guessCat, add, setItemCcy,
  summary, months, csv, normSub, subsOf, perMonth, perMonthBase, saveSub, pauseSub, removeSub, chargeId, chargeDue, chargeAll,
  cfg, base, codes, rateOf, setBase, addCur, removeCur, setRate, parseRate, ccyOf, baseOf, fmtIn, symbolOf, nameOf,
};
MS.money = money;
