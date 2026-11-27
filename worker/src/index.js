// Сервер общих ссылок MSync (Cloudflare Worker + D1).
// Хранит только шифр: ключ к заметке есть лишь в ссылке у получателя (после «#») и сюда не попадает.
// Создавать, смотреть список и отзывать может только владелец — по секретному ключу CREATE_KEY.
// Одноразовая ссылка удаляется атомарно в момент выдачи: второй раз её не получить даже одновременным запросом.

const ID = /^[A-Za-z0-9_-]{22}$/;
const MAX_ENV = 300 * 1024;
const MAX_TTL = 31 * 86400e3;

function cors(req, env) {
  const origin = req.headers.get('Origin') || '';
  const allowed = (env.ALLOWED_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean);
  // Свои локальные адреса — с любым портом (проверка приложения на компьютере).
  const ok = allowed.includes(origin) || /^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(origin);
  return ok ? {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, X-MSync-Key',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  } : { Vary: 'Origin' };
}

function reply(req, env, status, body) {
  return new Response(body === null ? null : JSON.stringify(body), {
    status,
    headers: {
      ...cors(req, env),
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer',
    },
  });
}

// Сравнение ключа за постоянное время: по времени ответа ключ не подобрать.
async function owner(req, env) {
  const got = req.headers.get('X-MSync-Key') || '';
  if (!env.CREATE_KEY || !got) return false;
  const enc = new TextEncoder();
  const [a, b] = await Promise.all([crypto.subtle.digest('SHA-256', enc.encode(got)), crypto.subtle.digest('SHA-256', enc.encode(env.CREATE_KEY))]);
  const x = new Uint8Array(a), y = new Uint8Array(b);
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x[i] ^ y[i];
  return diff === 0;
}

function newId() {
  const b = crypto.getRandomValues(new Uint8Array(16));
  return btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

async function create(req, env) {
  if (!(await owner(req, env))) return reply(req, env, 401, { error: 'key' });
  const text = await req.text();
  if (text.length > MAX_ENV + 1024) return reply(req, env, 413, { error: 'too-big' });
  let data;
  try { data = JSON.parse(text); } catch { return reply(req, env, 400, { error: 'json' }); }
  const e = data && data.env, now = Date.now();
  const exp = Number(data && data.exp);
  if (!e || e.msyncShare !== 1 || typeof e.ct !== 'string' || typeof e.iv !== 'string') return reply(req, env, 400, { error: 'format' });
  if (!Number.isFinite(exp) || exp <= now || exp > now + MAX_TTL) return reply(req, env, 400, { error: 'exp' });
  const body = JSON.stringify(e);
  if (body.length > MAX_ENV) return reply(req, env, 413, { error: 'too-big' });
  const id = newId();
  await env.DB.prepare('INSERT INTO shares (id, env, exp, once, created) VALUES (?1, ?2, ?3, ?4, ?5)')
    .bind(id, body, exp, data.once ? 1 : 0, now).run();
  return reply(req, env, 201, { id });
}

async function read(req, env, id) {
  const now = Date.now();
  const row = await env.DB.prepare('SELECT once FROM shares WHERE id = ?1 AND exp > ?2').bind(id, now).first();
  if (!row) return reply(req, env, 404, { error: 'gone' });
  let got;
  if (row.once) {
    // Прочитать и удалить одной операцией: из двух одновременных запросов строку получит только один.
    got = await env.DB.prepare('DELETE FROM shares WHERE id = ?1 AND exp > ?2 RETURNING env, exp, once').bind(id, now).first();
  } else {
    got = await env.DB.prepare('SELECT env, exp, once FROM shares WHERE id = ?1 AND exp > ?2').bind(id, now).first();
  }
  if (!got) return reply(req, env, 404, { error: 'gone' });
  return reply(req, env, 200, { env: JSON.parse(got.env), exp: got.exp, once: !!got.once });
}

async function list(req, env) {
  if (!(await owner(req, env))) return reply(req, env, 401, { error: 'key' });
  const r = await env.DB.prepare('SELECT id, exp, once, created FROM shares WHERE exp > ?1 ORDER BY created DESC LIMIT 500').bind(Date.now()).all();
  return reply(req, env, 200, { items: (r.results || []).map((x) => ({ id: x.id, exp: x.exp, once: !!x.once, created: x.created })) });
}

async function remove(req, env, id) {
  if (!(await owner(req, env))) return reply(req, env, 401, { error: 'key' });
  await env.DB.prepare('DELETE FROM shares WHERE id = ?1').bind(id).run();
  return reply(req, env, 204, null);
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(req, env) });
    try {
      if (url.pathname === '/s' && req.method === 'POST') return await create(req, env);
      if (url.pathname === '/list' && req.method === 'GET') return await list(req, env);
      const m = url.pathname.match(/^\/s\/([^/]+)$/);
      if (m && ID.test(m[1])) {
        if (req.method === 'GET') return await read(req, env, m[1]);
        if (req.method === 'DELETE') return await remove(req, env, m[1]);
      }
      return reply(req, env, 404, { error: 'not-found' });
    } catch (e) {
      return reply(req, env, 500, { error: 'server' });
    }
  },
  // Раз в сутки: удалить просроченное (читать его и так нельзя — запросы проверяют срок).
  async scheduled(event, env) {
    await env.DB.prepare('DELETE FROM shares WHERE exp <= ?1').bind(Date.now()).run();
  },
};
