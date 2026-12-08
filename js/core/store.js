import { MS } from './state.js';
import { history, mergeTables } from './history.js';
// Данные, локальное хранение и слияние версий.

const LS = { data: 'ms:data', cfg: 'ms:cfg', meta: 'ms:meta', vault: 'ms:vault' };

// Версия формата файлов. Новая версия приложения умеет читать старые файлы и
// переводит их; старое приложение не трогает файл более новой версии.
const FORMAT = 2;

const read = (k, d) => {
  try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; }
};
// Место в localStorage кончилось: сначала освобождаем второстепенное (старые копии, длинную историю),
// потом пробуем снова. Если не вышло — говорим пользователю, а не молчим в консоли.
const isQuota = (e) => e && (e.name === 'QuotaExceededError' || e.name === 'NS_ERROR_DOM_QUOTA_REACHED' || e.code === 22 || e.code === 1014);
const freers = []; // функции, которые освобождают место; возвращают true, если что-то удалили
function freeSpace() {
  for (const f of freers) { try { if (f()) return true; } catch { /* следующая */ } }
  return false;
}
const write = (k, v) => {
  const s = JSON.stringify(v);
  for (let i = 0; i < 20; i++) {
    try { localStorage.setItem(k, s); return true; } catch (e) {
      if (!isQuota(e) || !freeSpace()) { console.warn('Не удалось сохранить', k, e); break; }
    }
  }
  if (MS.onStorageFull) MS.onStorageFull(k);
  return false;
};

// Проверка данных, пришедших извне (GitHub, файл копии). id и даты попадают в атрибуты страницы,
// цвет — в CSS, поэтому чужое значение не должно пройти дальше этой функции.
const ID = /^[\w-]{1,64}$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const COLOR = /^#[0-9a-f]{6}$/i;
const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
function sanitize(doc, expectId) {
  if (!isObj(doc) || !ID.test(String(doc.id)) || (expectId && doc.id !== expectId)) {
    throw new Error('Файл спейса повреждён: ' + String(expectId || (doc && doc.id) || '?'));
  }
  doc.name = typeof doc.name === 'string' ? doc.name : '';
  if (!COLOR.test(String(doc.color))) doc.color = doc.id === MS.VAULT ? MS.VAULT_COLOR : MS.COLORS[0];
  doc.order = num(doc.order);
  doc.updatedAt = num(doc.updatedAt);
  doc.by = typeof doc.by === 'string' ? doc.by : '';
  if (!isObj(doc.handoff)) doc.handoff = { text: '', updatedAt: 0, by: '' };
  doc.handoff.text = typeof doc.handoff.text === 'string' ? doc.handoff.text : '';
  doc.handoff.updatedAt = num(doc.handoff.updatedAt);
  if (!isObj(doc.items)) doc.items = {};
  for (const [k, it] of Object.entries(doc.items)) {
    if (!ID.test(k) || !isObj(it) || it.id !== k || typeof it.type !== 'string' || !ID.test(it.type)) { delete doc.items[k]; continue; }
    it.updatedAt = num(it.updatedAt);
    // Автор правки в общем спейсе (этап 12): логин GitHub, попадает в страницу.
    if ('au' in it && !/^[\w-]{1,39}$/.test(String(it.au))) delete it.au;
    for (const f of ['due', 'date']) if (f in it && it[f] !== '' && it[f] != null && !DATE.test(String(it[f]))) delete it[f];
    if ('listId' in it && !ID.test(String(it.listId))) it.listId = 'inbox';
    if ('order' in it) it.order = num(it.order);
    if ('subs' in it && !Array.isArray(it.subs)) it.subs = [];
    if ('tags' in it && !Array.isArray(it.tags)) it.tags = [];
    // Свои типы (этап 4): kind — id типа, fields — значения полей.
    if ('kind' in it && !ID.test(String(it.kind))) delete it.kind;
    // Связи (этап 8): спейс, id и вид — в атрибуты страницы, поэтому только безопасные значения.
    if ('rel' in it) {
      const rel = Array.isArray(it.rel) ? it.rel.filter((r) => isObj(r) && ID.test(String(r.s)) && ID.test(String(r.id)) && /^[a-z]{1,10}$/.test(String(r.k)))
        .slice(0, 100).map((r) => ({ s: r.s, id: r.id, k: r.k })) : [];
      if (rel.length) it.rel = rel; else delete it.rel;
    }
    if ('fields' in it) { const f = cleanFields(it.fields); if (f) it.fields = f; else delete it.fields; }
    // Валюта записи «Расходов» (этап 14): код попадает в страницу, курс — в расчёт; inc — доход.
    if ('ccy' in it && !/^[A-Z]{3}$/.test(String(it.ccy))) delete it.ccy;
    if ('rate' in it && !(typeof it.rate === 'number' && it.rate > 0 && it.rate < 1e7)) delete it.rate;
    if ('inc' in it && it.inc !== true) delete it.inc;
    // Файлы (этап 10): имя и тип попадают в страницу, ключ — в расшифровку.
    if ('files' in it) { const f = cleanFiles(it.files); if (f.length) it.files = f; else delete it.files; }
  }
  if ('hist' in doc) doc.hist = sanitizeHist(doc.hist);
  return doc;
}
// Файлы записи (этап 10, js/core/files.js): { id, name, size, type, k: ключ AES в base64, s: 'gh' | 's3', at }.
const B64K = /^[A-Za-z0-9+/]{43}=$/;
const fileName = (n) => String(n || 'файл').replace(/[\u0000-\u001f\u007f/\\]/g, '_').trim().slice(0, 200) || 'файл';
const fileType = (t) => (/^[\w.+-]{1,60}\/[\w.+-]{1,100}$/.test(String(t || '')) ? String(t).toLowerCase() : '');
function cleanFiles(list) {
  if (!Array.isArray(list)) return [];
  return list.filter((f) => isObj(f) && ID.test(String(f.id)) && B64K.test(String(f.k)) && (f.s === 'gh' || f.s === 's3'))
    .slice(0, 50)
    .map((f) => ({ id: f.id, name: fileName(f.name), size: Math.max(0, Math.min(num(f.size), 100 * 1024 * 1024)), type: fileType(f.type), k: f.k, s: f.s, at: num(f.at),
      // r: файл лежит в репозитории общего спейса (этап 12), а не в вашем.
      ...(f.s === 'gh' && /^[\w.-]{1,100}\/[\w.-]{1,100}$/.test(String(f.r || '')) ? { r: f.r } : {}) }));
}
// Значения полей своего типа: только строки, числа, флажки и списки строк, с ограничением длины.
function cleanFields(f) {
  if (!isObj(f)) return null;
  const out = {};
  let n = 0;
  for (const [k, v] of Object.entries(f)) {
    if (!ID.test(k) || ++n > 60) continue;
    if (typeof v === 'string') out[k] = v.slice(0, 20000);
    else if (typeof v === 'number' && Number.isFinite(v)) out[k] = v;
    else if (typeof v === 'boolean') out[k] = v;
    else if (Array.isArray(v)) out[k] = v.filter((x) => typeof x === 'string').slice(0, 50).map((x) => x.slice(0, 200));
  }
  return Object.keys(out).length ? out : null;
}
// История версий: { ключ: [{ t, by, snap }] }, t попадает в атрибут кнопки «Вернуть».
function sanitizeHist(h) {
  const out = {};
  if (!isObj(h)) return out;
  for (const [k, list] of Object.entries(h)) {
    if (!/^[\w-]{1,64}\/[\w-]{1,64}$/.test(k) || !Array.isArray(list)) continue;
    out[k] = list.filter((e) => isObj(e) && typeof e.snap === 'string').map((e) => ({ t: num(e.t), by: String(e.by || ''), snap: e.snap }));
  }
  return out;
}

MS.VAULT = 'vault';
MS.VAULT_COLOR = '#4a4f5a';
// Общие настройки (шаблоны списков, позже свои типы и шаблоны досок): документ того же формата, что спейс,
// поэтому сливается той же функцией merge. Лежит в MS.data.settings, на GitHub — settings.json.
MS.SETTINGS = 'settings';
MS.COLORS = ['#4b5bdb', '#0c8f86', '#c96a12', '#cf3a72', '#3c8d3f', '#8250c8', '#1f7fd1'];
MS.FORMAT = FORMAT;

MS.uid = () => {
  const a = new Uint8Array(8);
  crypto.getRandomValues(a);
  return Array.from(a, (b) => b.toString(16).padStart(2, '0')).join('').slice(0, 12);
};

// Метка правки. Часы компьютера могут отставать, поэтому метка никогда не бывает
// меньше самой большой метки, которую этот компьютер уже видел (логика «гибридных часов»).
// Если метки совпали, побеждает большее имя компьютера: решение одинаковое на обоих.
function stamp() {
  const t = Math.max(Date.now(), ((MS.meta && MS.meta.clock) || 0) + 1);
  if (MS.meta) MS.meta.clock = t;
  return { updatedAt: t, by: (MS.meta && MS.meta.dev) || '' };
}

// Какая из двух версий новее.
function newer(x, y) {
  const tx = (x && x.updatedAt) || 0, ty = (y && y.updatedAt) || 0;
  if (tx !== ty) return tx > ty;
  return ((x && x.by) || '') > ((y && y.by) || '');
}

// Запоминаем самую большую метку из чужих данных, чтобы свои правки шли после неё.
function observe(t) {
  if (MS.meta && t > (MS.meta.clock || 0)) MS.meta.clock = t;
}

// updatedAt: 0 у заготовок, чтобы на втором компьютере они не затирали настоящие данные.
// Правило для новых настроек спейса (колонки доски, вид списка): храним их записями особого типа в items,
// а не полями документа. merge ниже собирает документ заново по известным полям, и старая версия приложения
// на другом устройстве молча выкинула бы новое поле. Записи она переносит целиком.
function blankDoc(id, name, color, order) {
  return {
    v: FORMAT, id, name, color, order, updatedAt: 0, by: '',
    handoff: { text: '', updatedAt: 0, by: '' },
    items: { inbox: { id: 'inbox', type: 'list', name: 'Входящие', order: 0, updatedAt: 0, by: '' } },
  };
}

function blankSettings() {
  return { v: FORMAT, id: MS.SETTINGS, name: '', color: MS.COLORS[0], order: 0, updatedAt: 0, by: '',
    handoff: { text: '', updatedAt: 0, by: '' }, items: {} };
}

function merge(a, b) {
  if (!a) return b;
  if (!b) return a;
  const m = newer(b, a) ? b : a;
  const out = { v: Math.max(a.v || 1, b.v || 1), id: a.id, name: m.name, color: m.color, order: m.order,
    updatedAt: m.updatedAt || 0, by: m.by || '' };
  if (m.deleted) out.deleted = true;
  const ha = a.handoff || { text: '', updatedAt: 0 };
  const hb = b.handoff || { text: '', updatedAt: 0 };
  out.handoff = newer(hb, ha) ? hb : ha;
  out.items = {};
  const ai = a.items || {}, bi = b.items || {};
  for (const id of new Set([...Object.keys(ai), ...Object.keys(bi)])) {
    const x = ai[id], y = bi[id];
    out.items[id] = !x ? y : !y ? x : newer(y, x) ? y : x;
  }
  if (a.hist || b.hist) out.hist = mergeTables(a.hist, b.hist); // история сейфа
  for (const t of [a.updatedAt, b.updatedAt, out.handoff.updatedAt, ...Object.values(out.items).map((i) => i.updatedAt)]) observe(t || 0);
  return out;
}

// Проверка версии: файл новее приложения — не трогаем, иначе потеряем поля.
function checkFormat(doc) {
  if ((doc.v || 1) > FORMAT) {
    throw new Error('Этот файл создан новой версией MSync. Обновите приложение, прежде чем менять данные.');
  }
  return doc;
}

// Перевод старого файла в текущий формат. Версия 1 → 2: добавляются метки правок.
function migrate(doc) {
  checkFormat(doc);
  sanitize(doc);
  if ((doc.v || 1) < FORMAT) {
    doc.v = FORMAT;
    for (const it of Object.values(doc.items || {})) { if (it.by === undefined) it.by = ''; }
    if (doc.by === undefined) doc.by = '';
    if (doc.handoff && doc.handoff.by === undefined) doc.handoff.by = '';
  }
  return doc;
}

// Можно ли править документ: общий спейс только для чтения — нельзя (MS.guard задаёт js/core/shared.js).
// Там же правке общего спейса ставится автор.
const allowed = (doc, item) => !MS.guard || MS.guard(doc, item) !== false;

// Каноническая строка: порядок ключей не влияет на сравнение.
function canon(v) {
  if (Array.isArray(v)) return '[' + v.map(canon).join(',') + ']';
  if (v && typeof v === 'object') {
    return '{' + Object.keys(v).sort().map((k) => JSON.stringify(k) + ':' + canon(v[k])).join(',') + '}';
  }
  return JSON.stringify(v === undefined ? null : v);
}

const store = {
  LS, read, write, merge, canon, blankDoc, blankSettings, stamp, newer, migrate, checkFormat, sanitize, FORMAT, ID, freers,

  init() {
    MS.data = read(LS.data, null);
    MS.cfg = read(LS.cfg, {});
    MS.meta = read(LS.meta, { shas: {}, dirty: {} });
    MS.meta.shas = MS.meta.shas || {};
    MS.meta.dirty = MS.meta.dirty || {};
    MS.meta.clock = MS.meta.clock || 0;
    MS.meta.dev = MS.meta.dev || MS.uid(); // имя этого компьютера в метках правок
    if (!MS.data || !MS.data.spaces) {
      MS.data = { v: FORMAT, spaces: {} };
      [['work-1', 'Работа 1', MS.COLORS[0]], ['work-2', 'Работа 2', MS.COLORS[1]], ['personal', 'Личное', MS.COLORS[2]]]
        .forEach(([id, name, color], i) => { MS.data.spaces[id] = blankDoc(id, name, color, i); });
    }
    MS.data.v = FORMAT;
    for (const [id, d] of Object.entries(MS.data.spaces)) {
      try {
        migrate(d);
        if (d.id !== id) throw new Error('id');
      } catch (e) {
        if (/новой версией/.test(e.message)) throw e;
        console.warn('Повреждённый спейс пропущен', id, e);
        delete MS.data.spaces[id];
      }
    }
    try {
      if (MS.data.settings) { migrate(MS.data.settings); if (MS.data.settings.id !== MS.SETTINGS) throw new Error('id'); }
    } catch (e) {
      if (/новой версией/.test(e.message)) throw e;
      console.warn('Повреждённые настройки пропущены', e);
      MS.data.settings = null;
    }
    if (!MS.data.settings) MS.data.settings = blankSettings();
    write(LS.data, MS.data);
    store.saveMeta();
    if (!MS.cfg.space || (MS.cfg.space !== MS.VAULT && !MS.data.spaces[MS.cfg.space])) {
      MS.cfg.space = store.spaces()[0] ? store.spaces()[0].id : MS.VAULT;
    }
  },

  spaces() {
    return Object.values(MS.data.spaces).filter((d) => !d.deleted).sort((a, b) => (a.order || 0) - (b.order || 0));
  },

  doc(id) {
    if (id === MS.VAULT) return MS.vault ? MS.vault.doc : null;
    if (id === MS.SETTINGS) return MS.data.settings;
    return MS.data.spaces[id] || null;
  },

  settings() { return MS.data.settings; },

  items(doc, type) {
    return Object.values(doc.items).filter((i) => i.type === type && !i.deleted);
  },

  put(doc, item) {
    if (!allowed(doc, item)) return item;
    Object.assign(item, stamp());
    doc.items[item.id] = item;
    history.record(doc.id, item);
    store.save(doc.id);
    return item;
  },

  // Откат к сохранённой версии. Текущее состояние тоже попадает в историю, так что откат обратим.
  restore(doc, itemId, t) {
    const snap = history.find(doc.id, itemId, t);
    if (!snap) return false;
    store.put(doc, snap);
    return true;
  },

  // Удалённые задачи и заметки 30 дней лежат в корзине: отметка deleted, содержимое остаётся, время удаления —
  // updatedAt. purge: запись ушла в сейф или удалена навсегда — содержимое не хранится, её версии в истории
  // спейса тоже стираются (см. history.purge). trash: false — запись не удалена, а переехала в другой спейс:
  // в корзину не кладём.
  remove(doc, id, purge = false, trash = true) {
    const prev = doc.items[id];
    if (!allowed(doc)) return prev;
    const keep = trash && !purge && prev && !prev.deleted && (prev.type === 'task' || prev.type === 'note' || prev.type === 'record') ? prev : {};
    doc.items[id] = { ...keep, id, type: prev ? prev.type : 'task', deleted: true, ...(purge ? { purged: true } : {}), ...stamp() };
    store.save(doc.id);
    return prev;
  },

  touchDoc(doc) {
    if (!allowed(doc)) return;
    Object.assign(doc, stamp());
    store.save(doc.id);
  },

  addSpace(name, color) {
    const id = MS.uid();
    const order = Math.max(-1, ...Object.values(MS.data.spaces).map((d) => d.order || 0)) + 1;
    const doc = blankDoc(id, name, color, order);
    Object.assign(doc, stamp());
    MS.data.spaces[id] = doc;
    store.save(id);
    return doc;
  },

  removeSpace(id) {
    const doc = MS.data.spaces[id];
    if (!doc) return;
    doc.deleted = true;
    doc.items = {};
    doc.handoff = { text: '', ...stamp() };
    store.touchDoc(doc);
  },

  save(id) {
    MS.meta.dirty[id] = (MS.meta.dirty[id] || 0) + 1;
    write(LS.meta, MS.meta);
    if (id === MS.VAULT) MS.vaultApi.persist();
    else write(LS.data, MS.data);
    if (MS.onChange) MS.onChange(id);
  },

  cleanFiles,
  fileName,
  fileType,
  saveCfg() { write(LS.cfg, MS.cfg); },
  saveMeta() { write(LS.meta, MS.meta); },
  saveData() { write(LS.data, MS.data); },
};

MS.store = store;
