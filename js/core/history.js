import { MS } from './state.js';
// История версий задач и заметок.
// Спейсы: история лежит на этом компьютере (ключ ms:hist) и синхронизируется файлами history/<спейс>.json.
// Сейф: история лежит внутри самого сейфа (поле hist), поэтому шифруется вместе с ним.
// Одна запись на каждые WINDOW_MS: быстрые правки подряд заменяют последнюю запись, а не плодят новые.
// Храним не больше LIMIT записей на элемент.

const KEY = 'ms:hist';
const LIMIT = 50;
// Записи, у которых версии не нужны: счётные (время, позже расходы). Каждая такая запись клала бы
// в историю свой снимок, а история спейса — один файл на GitHub, и он рос бы без пользы.
const SKIP = new Set(['time']);

function loadLocal() {
  try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; }
}
function saveLocal(h) {
  // Не влезло — сокращаем историю вдвое и пробуем ещё раз. История важна меньше самих данных.
  for (let i = 0; i < 6; i++) {
    try { localStorage.setItem(KEY, JSON.stringify(h)); return; } catch (e) {
      if (i === 5) { console.warn('История не сохранена', e); return; }
      for (const k of Object.keys(h)) h[k] = h[k].slice(-Math.max(1, Math.floor(h[k].length / 2)));
    }
  }
}

// Таблица истории для спейса. Для сейфа — та, что лежит в открытом сейфе.
function table(spaceId) {
  if (spaceId === MS.VAULT) {
    if (!MS.vault) return {};
    MS.vault.doc.hist = MS.vault.doc.hist || {};
    return MS.vault.doc.hist;
  }
  return loadLocal();
}
function commit(spaceId, h) {
  if (spaceId !== MS.VAULT) saveLocal(h); // сейф сохраняется вместе с самим документом
}

// Объединение двух списков записей: одинаковые по метке и компьютеру считаются одной.
function union(a = [], b = []) {
  const seen = new Map();
  for (const e of [...a, ...b]) seen.set(e.t + '|' + e.by, e);
  return [...seen.values()].sort((x, y) => x.t - y.t).slice(-LIMIT);
}

// Запись перенесли из спейса в сейф: её открытые версии не должны жить в истории спейса.
// Метка purged стоит на «надгробии» записи в спейсе и синхронизируется вместе с ним,
// поэтому версии не вернутся и с другого компьютера, и из файла history/<спейс>.json.
function purged(spaceId, itemId) {
  const doc = spaceId !== MS.VAULT && MS.data && MS.data.spaces && MS.data.spaces[spaceId];
  const it = doc && doc.items && doc.items[itemId];
  return !!(it && it.purged);
}

// Слияние двух таблиц истории (используется при слиянии сейфа).
export function mergeTables(a = {}, b = {}) {
  const out = {};
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) out[k] = union(a[k], b[k]);
  return out;
}

export const history = {
  WINDOW_MS: 120000,
  LIMIT,
  SKIP,

  // Вызывается после каждой правки элемента, с его текущим состоянием.
  record(spaceId, item) {
    if (!item || item.deleted || SKIP.has(item.type) || spaceId === MS.SETTINGS) return;
    const h = table(spaceId);
    const k = spaceId + '/' + item.id;
    const list = (h[k] || []).slice();
    const entry = { t: item.updatedAt || 0, by: item.by || '', snap: JSON.stringify(item) };
    const last = list[list.length - 1];
    if (last && entry.t - last.t < history.WINDOW_MS) list[list.length - 1] = entry;
    else list.push(entry);
    h[k] = list.slice(-LIMIT);
    commit(spaceId, h);
  },

  // Список версий, новые сверху.
  list(spaceId, itemId) {
    return (table(spaceId)[spaceId + '/' + itemId] || []).slice().reverse()
      .map((v) => ({ t: v.t, by: v.by, item: JSON.parse(v.snap) }));
  },

  // История спейса в виде, пригодном для файла на GitHub: { itemId: [{t, by, item}] }.
  exportSpace(spaceId) {
    const h = table(spaceId), prefix = spaceId + '/', out = {};
    let dropped = false;
    for (const [k, list] of Object.entries(h)) {
      if (!k.startsWith(prefix) || purged(spaceId, k.slice(prefix.length))) continue;
      const versions = list.map((e) => ({ t: e.t, by: e.by, item: JSON.parse(e.snap) }));
      // Версии записей времени, накопленные до SKIP: убираем и здесь, и с GitHub (файл перепишется).
      if (!versions.length || versions.some((v) => SKIP.has(v.item.type))) { delete h[k]; dropped = true; continue; }
      out[k.slice(prefix.length)] = versions;
    }
    if (dropped) commit(spaceId, h);
    return out;
  },

  // Слияние истории спейса с версией с GitHub.
  mergeSpace(spaceId, remote) {
    const h = table(spaceId), prefix = spaceId + '/';
    const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
    for (const [itemId, list] of Object.entries(isObj(remote) ? remote : {})) {
      if (!/^[\w-]{1,64}$/.test(itemId) || !Array.isArray(list)) continue; // чужой мусор из файла не берём
      const k = prefix + itemId;
      if (purged(spaceId, itemId)) { delete h[k]; continue; }
      const incoming = list
        .filter((e) => isObj(e) && isObj(e.item) && e.item.id === itemId && Number.isFinite(e.t) && !SKIP.has(e.item.type))
        .map((e) => ({ t: e.t, by: String(e.by || ''), snap: JSON.stringify(e.item) }));
      if (!incoming.length) continue; // нечего добавить (например, только версии записей времени)
      h[k] = union(h[k], incoming);
    }
    commit(spaceId, h);
  },

  // Нехватка места: оставляем у каждой записи вдвое меньше версий. true — если что-то удалили.
  trim() {
    const h = loadLocal();
    let cut = false;
    for (const k of Object.keys(h)) {
      if (h[k].length > 1) { h[k] = h[k].slice(-Math.ceil(h[k].length / 2)); cut = true; }
    }
    if (cut) saveLocal(h);
    return cut;
  },

  // Стирает все версии записи в этом спейсе на этом компьютере.
  // На GitHub файл истории перепишется при следующей синхронизации (см. purged выше).
  purge(spaceId, itemId) {
    if (spaceId === MS.VAULT) return;
    const h = table(spaceId);
    delete h[spaceId + '/' + itemId];
    commit(spaceId, h);
  },

  find(spaceId, itemId, t) {
    const v = (table(spaceId)[spaceId + '/' + itemId] || []).find((e) => e.t === t);
    return v ? JSON.parse(v.snap) : null;
  },
};

MS.history = history;
