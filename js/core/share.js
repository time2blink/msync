import { MS } from './state.js';
import './crypto.js';
// Общие ссылки на заметки.
// Заметка шифруется в браузере (AES-256-GCM). Ключ — только в ссылке после «#»: эта часть не уходит
// ни на сервер, ни ботам, что строят превью ссылок. С кодом ключ получается из ссылки и кода вместе.
// Где лежит шифр:
//  • свой сервер (Cloudflare Worker + D1) — основной: одноразовые ссылки, срок, отзыв; просроченное сервер
//    удаляет сам. Создавать может только владелец — ключом из share.json в приватном репозитории данных;
//  • секретный gist на GitHub — запасной, если сервер не подключён: срок и отзыв, но без одноразовости.

const enc = new TextEncoder();
const dec = new TextDecoder();
export const SERVER = 'https://msync-share.time2roll.workers.dev'; // адрес публичный: получателю нужно знать, откуда брать шифр
const FILE = 'msync-share.json';
const DESC = 'msync-share';
const ITER = 600000;
const MAX_BODY = 200 * 1024;
const CODE_ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const LOCAL = 'ms:shares';             // названия ссылок на этом устройстве: { id: { title, created, exp, code, once } }
export const TTLS = [['1h', 'Час', 3600e3], ['1d', 'День', 86400e3], ['7d', 'Неделя', 7 * 86400e3], ['30d', 'Месяц', 30 * 86400e3]];

const b64u = (u8) => MS.b64(u8).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64u = (s) => MS.unb64(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4));
const rand = (n) => crypto.getRandomValues(new Uint8Array(n));
const normCode = (c) => String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
const isServerId = (id) => /^w[A-Za-z0-9_-]{22}$/.test(id);

export function makeCode() {
  const s = Array.from(rand(12), (b) => CODE_ABC[b % CODE_ABC.length]).join(''); // 31^12 ≈ 2^59
  return `${s.slice(0, 4)}-${s.slice(4, 8)}-${s.slice(8)}`;
}

async function contentKey(secret, code, salt) {
  let material = secret;
  if (code) {
    const base = await crypto.subtle.importKey('raw', enc.encode(normCode(code)), 'PBKDF2', false, ['deriveBits']);
    const bits = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', salt, iterations: ITER, hash: 'SHA-256' }, base, 256));
    const both = new Uint8Array(secret.length + bits.length);
    both.set(secret); both.set(bits, secret.length);
    material = new Uint8Array(await crypto.subtle.digest('SHA-256', both));
  }
  return crypto.subtle.importKey('raw', material, 'AES-GCM', false, ['encrypt', 'decrypt']);
}

// ---------- GitHub ----------
function token() {
  const t = MS.cfg && MS.cfg.gh && MS.cfg.gh.token;
  if (!t) throw new Error('Сначала подключите синхронизацию с GitHub в настройках');
  return t;
}
async function gh(path, opts = {}, auth = true) {
  const res = await fetch('https://api.github.com' + path, {
    cache: 'no-store', ...opts,
    headers: {
      Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28',
      ...(auth ? { Authorization: 'Bearer ' + token() } : {}),
      ...(opts.body ? { 'Content-Type': 'application/json' } : {}),
    },
  });
  if (res.status === 204) return null;
  if (!res.ok) {
    const e = new Error(res.status === 401 ? 'GitHub не принял токен. Проверьте его в настройках.'
      : (res.status === 403 || res.status === 404) && auth && path.startsWith('/gists')
        ? 'У токена нет права на gists. В настройках токена на GitHub добавьте Account permissions → Gists: Read and write.'
        : res.status === 404 ? 'not-found' : 'GitHub ответил ошибкой ' + res.status);
    e.status = res.status;
    throw e;
  }
  return res.json();
}

// Ключ сервера: из share.json в приватном репозитории данных (тот же токен, что у синхронизации).
// Запоминается в этом браузере рядом с токеном GitHub.
let serverChecked = false;
export async function serverKey() {
  const cached = MS.cfg && MS.cfg.shareKey;
  if (cached) return cached;
  if (serverChecked || !(MS.cfg && MS.cfg.gh && MS.cfg.gh.repo && MS.cfg.gh.token)) return '';
  serverChecked = true;
  try {
    const r = await gh(`/repos/${MS.cfg.gh.repo}/contents/share.json`);
    const cfg = JSON.parse(dec.decode(MS.unb64(r.content)));
    if (!/^[A-Za-z0-9_-]{20,}$/.test(cfg.key || '')) return '';
    MS.cfg.shareKey = cfg.key;
    MS.store.saveCfg();
    return cfg.key;
  } catch { return ''; }
}

async function server(path, opts = {}, key = '') {
  const res = await fetch(SERVER + path, {
    cache: 'no-store', ...opts,
    headers: { ...(opts.body ? { 'Content-Type': 'application/json' } : {}), ...(key ? { 'X-MSync-Key': key } : {}) },
  });
  if (res.status === 204) return null;
  if (!res.ok) {
    const e = new Error(res.status === 401 ? 'Сервер ссылок не принял ключ. Проверьте share.json в репозитории данных.'
      : res.status === 404 ? 'not-found' : 'Сервер ссылок ответил ошибкой ' + res.status);
    e.status = res.status;
    throw e;
  }
  return res.json();
}

// ---------- хранилища шифра ----------
const stores = {
  server: {
    async put(envelope, exp, once, key) {
      const r = await server('/s', { method: 'POST', body: JSON.stringify({ env: envelope, exp, once: !!once }) }, key);
      return 'w' + r.id;
    },
    async get(id) {
      const r = await server('/s/' + id.slice(1));
      return r.env;
    },
    async remove(id, key) { await server('/s/' + id.slice(1), { method: 'DELETE' }, key); },
    async list(key) {
      const r = await server('/list', {}, key);
      return (r.items || []).map((x) => ({ id: 'w' + x.id, created: x.created, exp: x.exp, once: x.once }));
    },
  },
  gist: {
    async put(envelope, exp) {
      const r = await gh('/gists', { method: 'POST', body: JSON.stringify({
        description: `${DESC} exp=${new Date(exp).toISOString()}`, public: false,
        files: { [FILE]: { content: JSON.stringify(envelope) } },
      }) });
      return r.id;
    },
    async get(id) {
      const r = await gh('/gists/' + encodeURIComponent(id), {}, false); // получателю токен не нужен
      const f = r && r.files && r.files[FILE];
      if (!f || f.truncated) throw new Error('not-found');
      return JSON.parse(f.content);
    },
    async remove(id) { await gh('/gists/' + encodeURIComponent(id), { method: 'DELETE' }); },
    async list() {
      const out = [];
      for (let page = 1; page <= 5; page++) {
        const r = await gh(`/gists?per_page=100&page=${page}`);
        for (const g of r) {
          if (!g.description || !g.description.startsWith(DESC + ' ')) continue;
          const m = g.description.match(/exp=(\S+)/);
          out.push({ id: g.id, created: Date.parse(g.created_at) || 0, exp: m ? Date.parse(m[1]) || 0 : 0, once: false });
        }
        if (r.length < 100) break;
      }
      return out;
    },
  },
};
const storeFor = (id) => (isServerId(id) ? stores.server : stores.gist);

// ---------- названия ссылок на этом устройстве ----------
function readLocal() { try { return JSON.parse(localStorage.getItem(LOCAL)) || {}; } catch { return {}; } }
function writeLocal(v) { try { localStorage.setItem(LOCAL, JSON.stringify(v)); } catch { /* не критично */ } }

// ---------- владелец ----------
// note: { title, body }; opts: { ttl: '7d', withCode, once, theme, accent }
export async function createShare(note, opts) {
  const body = String(note.body || '');
  if (enc.encode(body).length > MAX_BODY) throw new Error('Заметка слишком большая для ссылки (больше 200 КБ)');
  const key = await serverKey();
  if (opts.once && !key) throw new Error('Одноразовые ссылки работают через сервер ссылок, а он не подключён');
  const ttl = (TTLS.find((t) => t[0] === opts.ttl) || TTLS[2])[2];
  const now = Date.now(), exp = now + ttl;
  const secret = rand(32);
  const code = opts.withCode ? makeCode() : '';
  const salt = rand(16);
  const iv = rand(12);
  const ck = await contentKey(secret, code, salt);
  const payload = { v: 1, title: String(note.title || ''), body, created: now, exp, theme: opts.theme || '', accent: opts.accent || '' };
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, ck, enc.encode(JSON.stringify(payload))));
  const envelope = { msyncShare: 1, alg: 'AES-256-GCM', code: !!code, iter: ITER, salt: b64u(salt), iv: b64u(iv), ct: b64u(ct), exp };
  const id = key ? await stores.server.put(envelope, exp, opts.once, key) : await stores.gist.put(envelope, exp);
  const local = readLocal();
  // Список ссылок лежит в браузере открытым текстом: название записи из сейфа туда не пишем.
  local[id] = { title: opts.vault ? 'Запись из сейфа' : (payload.title || 'Без названия'), created: now, exp, code: !!code, once: !!opts.once };
  writeLocal(local);
  const flags = (code ? 'c' : '') + (opts.once ? 'o' : '');
  const url = new URL('share.html', location.href);
  url.hash = `${id}.${b64u(secret)}${flags ? '.' + flags : ''}`;
  return { id, url: url.href, code, exp, once: !!opts.once };
}

export async function listShares() {
  const local = readLocal();
  const key = await serverKey();
  const all = [];
  if (key) all.push(...await stores.server.list(key));
  // Gist-ссылки (созданные до сервера или без него) — если у токена есть право на gists.
  try { all.push(...await stores.gist.list()); } catch (e) { if (!key) throw e; }
  return all.map((s) => ({ ...s, title: local[s.id] ? local[s.id].title : '', code: local[s.id] ? local[s.id].code : null }))
    .sort((a, b) => b.created - a.created);
}

export async function revokeShare(id) {
  const key = isServerId(id) ? await serverKey() : '';
  try { await storeFor(id).remove(id, key); } catch (e) { if (e.status !== 404) throw e; }
  const local = readLocal(); delete local[id]; writeLocal(local);
}

// Просроченные gist удаляются с GitHub (сервер своё просроченное чистит сам). Не чаще раза в час.
let lastCleanup = 0;
export async function cleanupExpired(force = false) {
  if (!force && Date.now() - lastCleanup < 3600e3) return 0;
  lastCleanup = Date.now();
  const local = readLocal();
  if (!force && !Object.keys(local).some((id) => !isServerId(id))) return 0; // gist-ссылок с этого устройства нет
  const list = await stores.gist.list();
  let n = 0;
  for (const s of list) if (s.exp && s.exp < Date.now()) { await revokeShare(s.id); n++; }
  return n;
}

// ---------- получатель ----------
// Часть ссылки после «#»: <id>.<ключ>[.флаги], флаги: c — нужен код, o — одноразовая.
export function parseLink(hash) {
  const m = String(hash || '').replace(/^#/, '').match(/^([0-9a-f]{20,64}|w[A-Za-z0-9_-]{22})\.([A-Za-z0-9_-]{43})(?:\.([co]{1,2}))?$/);
  if (!m) return null;
  const f = m[3] || '';
  return { id: m[1], secret: m[2], needCode: f.includes('c'), once: f.includes('o') };
}

export async function fetchShare(id) {
  let env;
  try { env = await storeFor(id).get(id); } catch (e) {
    if (e.status === 404 || e.message === 'not-found') return { gone: true };
    throw e;
  }
  if (!env || env.msyncShare !== 1 || typeof env.ct !== 'string') return { gone: true };
  if (env.exp && env.exp < Date.now()) return { expired: true, exp: env.exp };
  return { env };
}

export async function openShare(env, secretB64, code) {
  if (env.iter !== ITER) throw new Error('bad-format'); // чужое число итераций не принимаем: оно подвесило бы вкладку
  const key = await contentKey(unb64u(secretB64), env.code ? code : '', unb64u(env.salt));
  let pt;
  try { pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64u(env.iv) }, key, unb64u(env.ct)); } catch {
    throw new Error(env.code ? 'wrong-code' : 'bad-link');
  }
  const p = JSON.parse(dec.decode(pt));
  if (p.exp && p.exp < Date.now()) return { expired: true, exp: p.exp };
  return { note: p };
}

MS.share = { SERVER, TTLS, serverKey, createShare, listShares, revokeShare, cleanupExpired, parseLink, fetchShare, openShare, makeCode };
