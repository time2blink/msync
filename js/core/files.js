import { MS } from './state.js';
import './store.js';
import './crypto.js';
import './sync.js';
import './s3.js';
// Файлы у задач и заметок (этап 10). Каждый файл шифруется в браузере своим случайным ключом AES-256-GCM:
// хранилище видит только шифр, а ключ лежит в записи (в файле спейса в приватном репозитории, у сейфа —
// внутри зашифрованного сейфа). Хранилище на выбор, на этом устройстве (MS.cfg.files):
//   GitHub — репозиторий данных, files/<id>.bin, до 20 МБ;
//   S3 — своё хранилище (R2, B2, Wasabi, Tigris, Storj), msync/files/<id>.bin, до 100 МБ.
// У записи: files: [{ id, name, size, type, k: ключ в base64, s: 'gh' | 's3', at }]. Где лежит файл, помнит
// сам файл (s), поэтому смена хранилища в настройках не теряет старые файлы.

const S = () => MS.store;
const S3 = () => MS.s3;
export const MAX = { gh: 20 * 1024 * 1024, s3: 100 * 1024 * 1024 };
export const PER_ITEM = 50;
const pathOf = (s, id) => (s === 's3' ? `msync/files/${id}.bin` : `files/${id}.bin`);

// ---------- настройки хранилища (на этом устройстве, как токен GitHub) ----------
export function s3cfg() {
  const c = MS.cfg.files && MS.cfg.files.s3;
  return c && c.endpoint && c.bucket && c.keyId && c.secret ? c : null;
}
export const kind = () => (MS.cfg.files && MS.cfg.files.store === 's3' && s3cfg() ? 's3' : 'gh');
export function ready(s = kind()) { return s === 's3' ? !!s3cfg() : MS.sync.configured(); }

// Проверка нового хранилища: положить, прочитать и удалить маленький файл. Бросает понятную ошибку.
export async function test(cfg) {
  const bad = S3().checkEndpoint(cfg.endpoint);
  if (bad) throw new Error(bad);
  const key = 'msync/files/.check-' + MS.uid();
  const data = new TextEncoder().encode('MSync ' + new Date().toISOString());
  await S3().put(cfg, key, data);
  const back = await S3().get(cfg, key);
  await S3().del(cfg, key);
  if (!back || back.length !== data.length) throw new Error('Хранилище вернуло не тот файл');
  return true;
}

// ---------- шифр ----------
const iKey = (raw, use) => crypto.subtle.importKey('raw', raw, 'AES-GCM', false, use);
async function seal(bytes) {
  const raw = crypto.getRandomValues(new Uint8Array(32)), iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await iKey(raw, ['encrypt']), bytes));
  const out = new Uint8Array(12 + ct.length);
  out.set(iv); out.set(ct, 12);
  return { k: MS.b64(raw), data: out };
}
async function unseal(k, data) {
  if (!data || data.length < 28) throw new Error('Файл повреждён');
  const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: data.subarray(0, 12) }, await iKey(MS.unb64(k), ['decrypt']), data.subarray(12));
  return new Uint8Array(pt);
}

// ---------- хранилища ----------
// r — репозиторий общего спейса (этап 12): файлы общего спейса лежат там, чтобы их видели все участники.
const srcR = (r) => (r && MS.shared ? MS.shared.src(r) : undefined);
async function putRaw(s, id, data, r) {
  if (s === 's3') return S3().put(s3cfg(), pathOf(s, id), data);
  return MS.sync.putBinary(pathOf(s, id), data, srcR(r));
}
async function getRaw(s, id, r) {
  if (s === 's3') { if (!s3cfg()) throw new Error('Файл лежит в своём хранилище: настройте его на этом устройстве (Настройки → Файлы)'); return S3().get(s3cfg(), pathOf(s, id)); }
  if (!MS.sync.configured()) throw new Error('Файл лежит на GitHub: настройте синхронизацию на этом устройстве');
  return MS.sync.getBinary(pathOf(s, id), srcR(r));
}
async function delRaw(s, id, r) {
  if (s === 's3') return s3cfg() ? S3().del(s3cfg(), pathOf(s, id)) : false;
  return MS.sync.configured() ? MS.sync.delBinary(pathOf(s, id), srcR(r)) : false;
}

// ---------- файлы записи ----------
// Имя и тип чистит store (cleanFiles): та же проверка, что у файлов из GitHub и копии.
const cleanName = (n) => S().fileName(n);
const cleanType = (t) => S().fileType(t);
export const sanitizeList = (list) => S().cleanFiles(list);
export const listOf = (it) => (it && Array.isArray(it.files) ? it.files : []);
const live = (doc, id) => { const d = S().doc(doc.id) || doc; return { d, it: d.items[id] }; };

// Прикрепить файл к записи. Возвращает запись о файле. Хранилище — то, что выбрано сейчас; у общего спейса —
// его репозиторий (своё S3 другим участникам не видно).
export async function attach(doc, itemId, file) {
  const repo = MS.shared ? MS.shared.repoOf(doc.id) : '';
  if (repo && MS.shared.readonly(doc.id)) throw new Error('Этот спейс только для чтения');
  const s = repo ? 'gh' : kind();
  if (!ready(s)) throw new Error('Для файлов нужна синхронизация с GitHub или своё хранилище (Настройки → Файлы)');
  if (!file || typeof file.arrayBuffer !== 'function') throw new Error('Это не файл');
  if (file.size > MAX[s]) throw new Error(`Файл больше ${MAX[s] / 1024 / 1024} МБ${s === 'gh' ? ': в GitHub крупные файлы не кладём, подключите своё хранилище' : ''}`);
  if (listOf(doc.items[itemId]).length >= PER_ITEM) throw new Error(`У записи уже ${PER_ITEM} файлов`);
  const { k, data } = await seal(new Uint8Array(await file.arrayBuffer()));
  const id = MS.uid();
  await putRaw(s, id, data, repo);
  const entry = { id, name: cleanName(file.name), size: file.size, type: cleanType(file.type), k, s, at: Date.now(), ...(repo ? { r: repo } : {}) };
  // Пока файл грузился, запись могли поправить или синхронизировать: дописываем в свежую.
  const { d, it } = live(doc, itemId);
  if (!it || it.deleted) { delRaw(s, id, repo).catch(() => {}); throw new Error('Запись удалена, файл не прикреплён'); }
  it.files = [...listOf(it), entry];
  S().put(d, it);
  return entry;
}
// Убрать файл из записи (сам файл в хранилище удаляет purge, после окна «Отменить»).
export function detach(doc, itemId, fileId) {
  const { d, it } = live(doc, itemId);
  if (!it) return null;
  const f = listOf(it).find((x) => x.id === fileId);
  if (!f) return null;
  const rest = listOf(it).filter((x) => x.id !== fileId);
  if (rest.length) it.files = rest; else delete it.files;
  S().put(d, it);
  return f;
}
export function reattach(doc, itemId, entry) {
  const { d, it } = live(doc, itemId);
  if (!it || listOf(it).some((x) => x.id === entry.id)) return false;
  it.files = [...listOf(it), entry];
  S().put(d, it);
  return true;
}
// Удалить файл из хранилища, если на него больше не ссылается ни одна запись.
export async function purge(entry) {
  if (refs().has(entry.id)) return false;
  await delRaw(entry.s, entry.id, entry.r);
  return true;
}

// Байты файла (расшифрованные). Последние файлы держим в памяти, чтобы повторное открытие было мгновенным.
const cache = new Map();
export async function bytes(entry) {
  if (cache.has(entry.id)) return cache.get(entry.id);
  const data = await getRaw(entry.s, entry.id, entry.r);
  if (!data) throw new Error('Файла нет в хранилище');
  const out = await unseal(entry.k, data);
  cache.set(entry.id, out);
  if (cache.size > 8) cache.delete(cache.keys().next().value);
  return out;
}
// Что можно безопасно открыть во вкладке: картинки, PDF, текст. Остальное (в том числе HTML и SVG,
// которые выполнили бы скрипты на адресе MSync) — только скачать.
const VIEW = /^(image\/(png|jpeg|gif|webp|avif)|application\/pdf|text\/plain)$/;
export const viewable = (entry) => VIEW.test(entry.type);
export const isImage = (entry) => /^image\/(png|jpeg|gif|webp|avif)$/.test(entry.type);

// ---------- порядок в хранилище ----------
// id всех файлов, на которые ссылаются записи (и в корзине тоже). Без открытого сейфа неизвестно, какие
// файлы его, поэтому уборка ненужных требует открыть сейф, если он есть.
export function refs() {
  const out = new Set();
  const docs = [...S().spaces(), ...(MS.vault ? [MS.vault.doc] : [])];
  for (const d of docs) for (const it of Object.values(d.items)) for (const f of listOf(it)) out.add(f.id);
  return out;
}
export const vaultLocked = () => !MS.vault && !!(MS.vaultApi && MS.vaultApi.exists());
// Файлы в хранилище, на которые не ссылается ни одна запись: [{ s, id, size }].
export async function orphans() {
  if (vaultLocked()) throw new Error('Сначала откройте сейф: без него не видно, какие файлы его');
  const used = refs(), out = [];
  const add = (s, list, prefix) => {
    for (const f of list) {
      const m = f.key.slice(prefix.length).match(/^([\w-]{1,64})\.bin$/);
      if (m && !used.has(m[1])) out.push({ s, id: m[1], size: f.size || 0 });
    }
  };
  if (MS.sync.configured()) add('gh', await MS.sync.listDir('files'), 'files/');
  if (s3cfg()) add('s3', await S3().list(s3cfg(), 'msync/files/'), 'msync/files/');
  return out;
}
export async function removeOrphans(list) {
  let n = 0;
  for (const f of list) { if (!refs().has(f.id)) { await delRaw(f.s, f.id); n++; } }
  return n;
}

export const size = (n) => (n < 1024 ? `${n} Б` : n < 1024 * 1024 ? `${Math.round(n / 1024)} КБ` : `${(n / 1024 / 1024).toLocaleString('ru-RU', { maximumFractionDigits: 1 })} МБ`);

export const files = { MAX, PER_ITEM, s3cfg, kind, ready, test, sanitizeList, listOf, attach, detach, reattach, purge, bytes, viewable, isImage, refs, vaultLocked, orphans, removeOrphans, size };
MS.files = files;
