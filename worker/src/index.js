// Сервер общих ссылок MSync (Cloudflare Worker + D1).
// Хранит только шифр: ключ к заметке есть лишь в ссылке у получателя (после «#») и сюда не попадает.
// Создавать, смотреть список и отзывать может только владелец — по секретному ключу CREATE_KEY.
// Одноразовая ссылка удаляется атомарно в момент выдачи: второй раз её не получить даже одновременным запросом.
// /meta (этап 7): заголовок, описание и картинка страницы для сохранённых ссылок — только владельцу.
// /img отдаёт картинку страницы по адресу с подписью, выданной /meta: чужие адреса через него не открыть.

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

// ---------- описание страницы для ссылок ----------
const enc = new TextEncoder();
const META_MAX = 768 * 1024; // дальше страницу не читаем: всё нужное — в <head>
const IMG_MAX = 4 * 1024 * 1024;
const UA = 'Mozilla/5.0 (compatible; MSyncLinkPreview/1.0; +https://time2blink.github.io/msync/)';
const b64u = (u8) => btoa(String.fromCharCode(...u8)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

// Только http(s) и не внутренние адреса (Cloudflare их и так не открывает — это вторая защита).
function okUrl(s) {
  if (typeof s !== 'string' || !s || s.length > 2000) return null;
  let u;
  try { u = new URL(s); } catch { return null; }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
  const h = u.hostname.toLowerCase();
  if (!h || h === 'localhost' || h.endsWith('.localhost') || h.endsWith('.local') || h.endsWith('.internal') || h.includes(':') || h.startsWith('[')) return null;
  if (/^(0|10|127)\./.test(h) || /^169\.254\./.test(h) || /^192\.168\./.test(h) || /^172\.(1[6-9]|2\d|3[01])\./.test(h) || /^\d+$/.test(h)) return null;
  if (u.username || u.password) return null;
  return u;
}
async function sign(env, s) {
  const k = await crypto.subtle.importKey('raw', enc.encode(env.CREATE_KEY), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return b64u(new Uint8Array(await crypto.subtle.sign('HMAC', k, enc.encode('img:' + s)))).slice(0, 32);
}
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', laquo: '«', raquo: '»', mdash: '—', ndash: '–', hellip: '…', copy: '©', reg: '®', trade: '™' };
const decode = (s) => s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (all, e) => {
  if (e[0] !== '#') return ENT[e.toLowerCase()] ?? all;
  const n = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
  return n > 0 && n < 0x110000 ? String.fromCodePoint(n) : all;
});
const clean = (s, n) => decode(String(s || '')).replace(/\s+/g, ' ').trim().slice(0, n);
// Поток, который обрывается после n байт или по флагу stop() — дальше страницу не качаем.
function limited(body, n) {
  const reader = body.getReader();
  let size = 0, stopped = false;
  const stream = new ReadableStream({
    async pull(ctrl) {
      if (stopped || size > n) { ctrl.close(); reader.cancel().catch(() => {}); return; }
      const { done, value } = await reader.read();
      if (done) { ctrl.close(); return; }
      size += value.byteLength;
      ctrl.enqueue(value);
    },
    cancel() { reader.cancel().catch(() => {}); },
  });
  return { stream, stop: () => { stopped = true; } };
}

// YouTube отдаёт мета-теги нестабильно (согласие на cookies, теги в теле) — у него есть oEmbed.
async function youtube(target) {
  const h = target.hostname.replace(/^(www|m|music)\./, '');
  if (h !== 'youtube.com' && h !== 'youtu.be') return null;
  try {
    const r = await fetch('https://www.youtube.com/oembed?format=json&url=' + encodeURIComponent(target.href), { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(6000) });
    if (!r.ok) return null;
    const j = await r.json();
    return { title: j.title, site: j.author_name ? 'YouTube · ' + j.author_name : 'YouTube', image: j.thumbnail_url };
  } catch { return null; }
}

async function meta(req, env, url) {
  if (!(await owner(req, env))) return reply(req, env, 401, { error: 'key' });
  const target = okUrl(url.searchParams.get('url') || '');
  if (!target) return reply(req, env, 400, { error: 'url' });
  const yt = await youtube(target);
  if (yt) {
    const out = { url: target.href, status: 200, title: clean(yt.title, 300), desc: '', site: clean(yt.site, 100), image: okUrl(yt.image || '') ? yt.image : '', icon: '' };
    if (out.image) out.sig = await sign(env, out.image);
    return reply(req, env, 200, out);
  }
  let res;
  try {
    res = await fetch(target.href, {
      redirect: 'follow',
      headers: { 'User-Agent': UA, Accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.5', 'Accept-Language': 'ru,en;q=0.8' },
      signal: AbortSignal.timeout(8000),
    });
  } catch { return reply(req, env, 502, { error: 'fetch' }); }
  const final = okUrl(res.url) ? res.url : target.href;
  const ct = res.headers.get('content-type') || '';
  const m = {};
  const pick = (k, v) => { if (v && !m[k]) m[k] = v; };
  if (/^image\//i.test(ct)) {
    m.image = final;
    if (res.body) res.body.cancel().catch(() => {});
  } else if (/html|xml/i.test(ct) && res.body) {
    let title = '', titleDone = false;
    const lim = limited(res.body, META_MAX);
    const rw = new HTMLRewriter()
      .on('meta', {
        element(e) {
          const p = (e.getAttribute('property') || e.getAttribute('name') || e.getAttribute('itemprop') || '').toLowerCase();
          const c = e.getAttribute('content');
          if (!c) return;
          if (p === 'og:title' || p === 'twitter:title') pick('title', c);
          else if (p === 'og:description' || p === 'twitter:description' || p === 'description') pick('desc', c);
          else if (p === 'og:image' || p === 'og:image:url' || p === 'og:image:secure_url' || p === 'twitter:image' || p === 'twitter:image:src' || p === 'image') pick('image', c);
          else if (p === 'og:site_name' || p === 'application-name') pick('site', c);
        },
      })
      .on('title', { text(t) { if (!titleDone) { title += t.text; if (t.lastInTextNode) titleDone = true; } } })
      .on('link', { element(e) { if (/(^|\s)(icon|apple-touch-icon)(\s|$)/i.test(e.getAttribute('rel') || '')) pick('icon', e.getAttribute('href')); } })
      // На <body> читать дальше незачем, если заголовок уже есть; иначе ищем мета-теги и в теле (до META_MAX).
      .on('body', { element() { if (title.trim() || m.title) lim.stop(); } });
    try { await rw.transform(new Response(lim.stream, { headers: { 'content-type': ct } })).arrayBuffer(); } catch { /* страница оборвалась — берём, что успели */ }
    pick('title', title);
  } else if (res.body) res.body.cancel().catch(() => {});
  const abs = (s) => { try { const u = okUrl(new URL(s, final).href); return u ? u.href : ''; } catch { return ''; } };
  const out = {
    url: final,
    status: res.status,
    title: clean(m.title, 300),
    desc: clean(m.desc, 500),
    site: clean(m.site, 100),
    image: m.image ? abs(clean(m.image, 2000)) : '',
    icon: m.icon ? abs(clean(m.icon, 2000)) : '',
  };
  if (out.image) out.sig = await sign(env, out.image);
  if (out.icon) out.iconSig = await sign(env, out.icon);
  return reply(req, env, 200, out);
}

// Картинка страницы. Подпись — из ответа /meta; без неё — 403. SVG открывается в песочнице без скриптов.
async function img(req, env, url) {
  const u = url.searchParams.get('u') || '', s = url.searchParams.get('s') || '';
  const target = okUrl(u);
  const deny = (status) => new Response(null, { status, headers: { 'Cache-Control': 'no-store' } });
  if (!target || !env.CREATE_KEY || !s) return deny(403);
  const want = await sign(env, u);
  let diff = want.length ^ s.length;
  for (let i = 0; i < want.length; i++) diff |= want.charCodeAt(i) ^ (s.charCodeAt(i) || 0);
  if (diff) return deny(403);
  let res;
  try {
    res = await fetch(target.href, { headers: { 'User-Agent': UA, Accept: 'image/avif,image/webp,image/*;q=0.8' }, signal: AbortSignal.timeout(8000), cf: { cacheTtl: 86400, cacheEverything: true } });
  } catch { return deny(502); }
  const ct = (res.headers.get('content-type') || '').toLowerCase();
  if (!res.ok || !res.body || !/^image\/(png|jpeg|jpg|gif|webp|avif|svg\+xml|x-icon|vnd\.microsoft\.icon|bmp)\b/.test(ct)) { if (res.body) res.body.cancel().catch(() => {}); return deny(404); }
  if (Number(res.headers.get('content-length') || 0) > IMG_MAX) { res.body.cancel().catch(() => {}); return deny(413); }
  return new Response(limited(res.body, IMG_MAX).stream, {
    headers: {
      'Content-Type': ct,
      'Cache-Control': 'public, max-age=604800',
      'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; sandbox",
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer',
    },
  });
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
      if (url.pathname === '/meta' && req.method === 'GET') return await meta(req, env, url);
      if (url.pathname === '/img' && req.method === 'GET') return await img(req, env, url);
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
