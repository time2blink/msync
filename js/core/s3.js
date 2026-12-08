import { MS } from './state.js';
// S3-совместимое хранилище из браузера: подпись запросов AWS Signature V4 и четыре действия
// (положить, взять, удалить, список). Подходят Cloudflare R2, Backblaze B2, Wasabi, Tigris и Storj:
// соединения только с ними разрешены правилами безопасности сайта (connect-src в index.html, HOSTS ниже).
// Адреса строятся «путём»: https://хост/бакет/ключ — так работают все перечисленные хранилища.
// Модуль не зависит от остального приложения: подпись проверяется тестом на примерах из документации AWS.

const enc = new TextEncoder();
const hex = (buf) => Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('');
export const EMPTY_SHA = 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855';

export async function sha256hex(data) {
  return hex(await crypto.subtle.digest('SHA-256', typeof data === 'string' ? enc.encode(data) : data));
}
async function hmac(key, msg) {
  const k = await crypto.subtle.importKey('raw', typeof key === 'string' ? enc.encode(key) : key,
    { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return crypto.subtle.sign('HMAC', k, enc.encode(msg));
}
// RFC 3986: encodeURIComponent не трогает !'()*, а S3 считает подпись с ними закодированными.
const rfc3986 = (s) => encodeURIComponent(s).replace(/[!'()*]/g, (c) => '%' + c.charCodeAt(0).toString(16).toUpperCase());
export const encodePath = (p) => p.split('/').map(rfc3986).join('/');

// Подпись запроса. path — путь без кодирования ('/бакет/ключ'), query — объект параметров.
// Возвращает адрес и заголовки для fetch (host браузер ставит сам, но в подпись он входит).
export async function sign({ method, endpoint, path, query = {}, headers = {}, payloadHash, keyId, secret, region, service = 's3', date = new Date() }) {
  const base = new URL(endpoint);
  const canonPath = encodePath(path);
  const canonQuery = Object.keys(query).sort()
    .map((k) => rfc3986(k) + '=' + rfc3986(String(query[k]))).join('&');
  const amzDate = date.toISOString().replace(/[:-]|\.\d{3}/g, '');
  const day = amzDate.slice(0, 8);
  const hdrs = { ...Object.fromEntries(Object.entries(headers).map(([k, v]) => [k.toLowerCase(), String(v).trim()])),
    host: base.host, 'x-amz-date': amzDate, 'x-amz-content-sha256': payloadHash };
  const names = Object.keys(hdrs).sort();
  const canonHeaders = names.map((k) => k + ':' + hdrs[k] + '\n').join('');
  const signed = names.join(';');
  const canonRequest = [method, canonPath, canonQuery, canonHeaders, signed, payloadHash].join('\n');
  const scope = `${day}/${region}/${service}/aws4_request`;
  const toSign = ['AWS4-HMAC-SHA256', amzDate, scope, await sha256hex(canonRequest)].join('\n');
  let k = await hmac('AWS4' + secret, day);
  k = await hmac(k, region);
  k = await hmac(k, service);
  k = await hmac(k, 'aws4_request');
  const signature = hex(await hmac(k, toSign));
  delete hdrs.host;
  hdrs.authorization = `AWS4-HMAC-SHA256 Credential=${keyId}/${scope}, SignedHeaders=${signed}, Signature=${signature}`;
  return { url: base.origin + canonPath + (canonQuery ? '?' + canonQuery : ''), headers: hdrs, signature };
}

// Хранилища, с которыми браузеру разрешено соединяться (то же, что в connect-src index.html).
export const HOSTS = [
  ['Cloudflare R2', /\.r2\.cloudflarestorage\.com$/],
  ['Backblaze B2', /\.backblazeb2\.com$/],
  ['Wasabi', /\.wasabisys\.com$/],
  ['Tigris', /(^|\.)(storage\.dev|tigris\.dev)$/],
  ['Storj', /^gateway\.storjshare\.io$/],
];
// Адрес хранилища: https и хост из списка. Ответ — пустая строка или текст ошибки.
export function checkEndpoint(endpoint) {
  let u;
  try { u = new URL(endpoint); } catch { return 'Адрес хранилища должен начинаться с https://'; }
  if (u.protocol !== 'https:') return 'Адрес хранилища должен начинаться с https://';
  if (u.pathname !== '/' || u.search || u.hash) return 'Нужен только адрес хранилища, без бакета и пути: https://хост';
  if (!HOSTS.some(([, re]) => re.test(u.hostname))) return 'Такое хранилище браузер не пустит. Подходят: ' + HOSTS.map(([n]) => n).join(', ') + '.';
  return '';
}
// Регион по адресу хранилища, если его можно узнать: R2 и Tigris — auto, B2 и Wasabi — из имени хоста.
export function guessRegion(endpoint) {
  let host = '';
  try { host = new URL(endpoint).hostname; } catch { return ''; }
  if (/\.r2\.cloudflarestorage\.com$/.test(host)) return 'auto';
  let m = host.match(/^s3\.([a-z0-9-]+)\.backblazeb2\.com$/);
  if (m) return m[1];
  m = host.match(/^s3\.([a-z0-9-]+)\.wasabisys\.com$/);
  if (m) return m[1];
  if (host === 's3.wasabisys.com') return 'us-east-1';
  if (/(^|\.)(storage\.dev|tigris\.dev)$/.test(host)) return 'auto';
  if (host === 'gateway.storjshare.io') return 'us-1';
  return '';
}

// Ошибка хранилища понятными словами. Код берём из XML-ответа (<Code>…</Code>).
function storageError(status, xml) {
  const code = (String(xml || '').match(/<Code>([^<]+)<\/Code>/) || [])[1] || '';
  const text = {
    SignatureDoesNotMatch: 'Хранилище не приняло подпись: проверьте секретный ключ и регион.',
    InvalidAccessKeyId: 'Хранилище не знает такой ключ доступа (Access Key ID).',
    AccessDenied: 'У ключа нет доступа к этому бакету.',
    NoSuchBucket: 'Такого бакета нет. Проверьте название.',
    RequestTimeTooSkewed: 'Часы этого устройства сильно расходятся с хранилищем. Поправьте время.',
    AuthorizationHeaderMalformed: 'Хранилище ждёт другой регион. Проверьте поле «Регион».',
    PermanentRedirect: 'Бакет в другом регионе или по другому адресу.',
    EntityTooLarge: 'Файл слишком большой для хранилища.',
  }[code] || `Хранилище ответило ошибкой ${status}${code ? ' (' + code + ')' : ''}.`;
  const e = new Error(text);
  e.status = status; e.code = code;
  return e;
}

// Запрос к хранилищу. cfg: { endpoint, region, bucket, keyId, secret }.
async function call(cfg, method, key, { query = {}, body = null, headers = {} } = {}) {
  const path = '/' + cfg.bucket + (key ? '/' + key : '');
  const payloadHash = body ? await sha256hex(body) : EMPTY_SHA;
  const s = await sign({ method, endpoint: cfg.endpoint, path, query, headers, payloadHash,
    keyId: cfg.keyId, secret: cfg.secret, region: cfg.region || 'auto' });
  let res;
  try {
    res = await fetch(s.url, { method, headers: s.headers, body, cache: 'no-store', credentials: 'omit' });
  } catch {
    const e = new Error(`Хранилище не отвечает. Проверьте адрес и правила CORS бакета: в них должен быть разрешён сайт ${location.origin}.`);
    e.network = true;
    throw e;
  }
  return res;
}

export async function put(cfg, key, bytes, type = 'application/octet-stream') {
  const res = await call(cfg, 'PUT', key, { body: bytes, headers: { 'content-type': type } });
  if (!res.ok) throw storageError(res.status, await res.text());
  return true;
}

export async function get(cfg, key) {
  const res = await call(cfg, 'GET', key);
  if (res.status === 404) return null;
  if (!res.ok) throw storageError(res.status, await res.text());
  return new Uint8Array(await res.arrayBuffer());
}

export async function del(cfg, key) {
  const res = await call(cfg, 'DELETE', key);
  if (!res.ok && res.status !== 404) throw storageError(res.status, await res.text());
  return true;
}

// Список файлов с началом prefix: [{ key, size, at }]. Страницы по 1000, как отдаёт S3.
export async function list(cfg, prefix) {
  const out = [];
  let token = '';
  for (let page = 0; page < 100; page++) {
    const query = { 'list-type': '2', prefix };
    if (token) query['continuation-token'] = token;
    const res = await call(cfg, 'GET', '', { query });
    const xml = await res.text();
    if (!res.ok) throw storageError(res.status, xml);
    const doc = new DOMParser().parseFromString(xml, 'application/xml');
    const val = (el, tag) => { const x = el.getElementsByTagName(tag)[0]; return x ? x.textContent : ''; };
    for (const c of doc.getElementsByTagName('Contents')) {
      out.push({ key: val(c, 'Key'), size: Number(val(c, 'Size')) || 0, at: Date.parse(val(c, 'LastModified')) || 0 });
    }
    token = val(doc, 'NextContinuationToken');
    if (val(doc, 'IsTruncated') !== 'true' || !token) break;
  }
  return out;
}

export const s3 = { sign, sha256hex, guessRegion, checkEndpoint, HOSTS, encodePath, put, get, del, list, EMPTY_SHA };
MS.s3 = s3;
