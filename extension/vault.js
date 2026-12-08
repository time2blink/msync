// MSync — пароли из сейфа (этап 13). Только по клику: окно расширения спрашивает пароль сейфа, расшифровывает
// vault.json в памяти окна (PBKDF2-SHA256 → AES-256-GCM, как в MSync), находит логины для сайта открытой вкладки
// и по кнопке «Подставить» заполняет поля входа на этой вкладке. Пароль сейфа и расшифрованные записи нигде
// не сохраняются и пропадают, когда окно закрывается. Модуль без обращений к chrome: его проверяют тесты.

const B64 = /^[A-Za-z0-9+/]+={0,2}$/;
const unb64 = (s) => Uint8Array.from(atob(String(s).replace(/\s/g, '')), (c) => c.charCodeAt(0));

// Шифр из репозитория проверяем до расшифровки: огромное число итераций подвесило бы окно.
export function validBlob(b) {
  return !!b && typeof b === 'object' && b.v === 1 && b.kdf === 'PBKDF2-SHA256'
    && Number.isInteger(b.iter) && b.iter >= 100000 && b.iter <= 5000000
    && [b.salt, b.iv, b.ct].every((x) => typeof x === 'string' && B64.test(x))
    && unb64(b.iv).length === 12 && unb64(b.salt).length >= 16;
}
export async function decrypt(pass, blob) {
  if (!validBlob(blob)) throw new Error('Сейф в репозитории повреждён');
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(pass), 'PBKDF2', false, ['deriveKey']);
  const key = await crypto.subtle.deriveKey({ name: 'PBKDF2', salt: unb64(blob.salt), iterations: blob.iter, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
  let pt;
  try { pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(blob.iv) }, key, unb64(blob.ct)); }
  catch { throw new Error('Пароль сейфа не подходит'); }
  return JSON.parse(new TextDecoder().decode(pt));
}

// Хост из адреса или из «example.com»: без www, нижний регистр. Пусто — не адрес.
export function hostOf(v) {
  const s = String(v || '').trim();
  if (!s) return '';
  try {
    const u = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(s) ? s : 'https://' + s);
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return '';
    const h = u.hostname.toLowerCase().replace(/^www\./, '');
    return h.includes('.') || h === 'localhost' ? h : '';
  } catch { return ''; }
}
// Вкладка подходит к сайту записи: тот же хост или его поддомен (login.example.com для example.com),
// но не похожий домен (evil-example.com).
export function matches(tabHost, siteHost) {
  const t = String(tabHost || '').toLowerCase().replace(/^www\./, '');
  return !!siteHost && (t === siteHost || t.endsWith('.' + siteHost));
}
// Можно ли подставлять пароль на этой странице: только https (и свой компьютер по http).
export function fillable(url) {
  try {
    const u = new URL(url);
    return u.protocol === 'https:' || (u.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(u.hostname));
  } catch { return false; }
}

// Логины для сайта: записи сейфа, у типа которых есть поле-адрес и поле-секрет.
// Ответ: [{ id, title, login, pass, site }], сначала точное совпадение хоста.
export function logins(vaultDoc, settingsDoc, tabHost) {
  const types = new Map();
  for (const t of Object.values((settingsDoc && settingsDoc.items) || {})) {
    if (t && t.type === 'schema' && !t.deleted && Array.isArray(t.defs)) types.set(t.id, t.defs.filter((d) => d && typeof d.key === 'string'));
  }
  const out = [];
  for (const it of Object.values((vaultDoc && vaultDoc.items) || {})) {
    if (!it || it.deleted || it.type !== 'record' || !it.fields || typeof it.fields !== 'object') continue;
    const defs = types.get(it.kind);
    if (!defs) continue;
    const urls = defs.filter((d) => d.kind === 'url'), secs = defs.filter((d) => d.kind === 'secret');
    if (!urls.length || !secs.length) continue;
    const site = hostOf(urls.map((d) => it.fields[d.key]).find((v) => typeof v === 'string' && v.trim()));
    if (!matches(tabHost, site)) continue;
    const pDef = secs.find((d) => /парол|password/i.test(d.label) && !/приложен/i.test(d.label)) || secs[0];
    const pass = it.fields[pDef.key];
    if (typeof pass !== 'string' || !pass) continue;
    const texts = defs.filter((d) => d.kind === 'text' || d.kind === 'email');
    const uDef = texts.find((d) => /логин|login|пользовател|user/i.test(d.label)) || texts.find((d) => d.kind === 'email') || texts[0];
    const login = uDef && typeof it.fields[uDef.key] === 'string' ? it.fields[uDef.key] : '';
    out.push({ id: it.id, title: String(it.title || site).slice(0, 120), login: login.slice(0, 300), pass, site });
  }
  const t = String(tabHost || '').replace(/^www\./, '');
  return out.sort((a, b) => (b.site === t) - (a.site === t) || b.site.length - a.site.length || a.title.localeCompare(b.title, 'ru'));
}

// Выполняется на странице вкладки (chrome.scripting.executeScript), поэтому без внешних переменных.
// Заполняет логин и пароль в видимой форме входа верхнего документа. Ответ: 'ok' — логин и пароль (или только
// пароль), 'user' — только логин (вход в два шага), 'none' — полей нет, 'host' — страница уже не та.
export function fillLogin(host, login, pass) {
  const okProto = location.protocol === 'https:' || (location.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(location.hostname));
  if (!okProto || location.hostname.toLowerCase() !== host) return 'host';
  const vis = (el) => {
    const r = el.getBoundingClientRect(), cs = getComputedStyle(el);
    return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none' && !el.disabled && !el.readOnly;
  };
  const set = (el, v) => {
    el.focus();
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, v);
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  };
  const pw = [...document.querySelectorAll('input[type="password"]')].filter(vis).find((el) => !/new-password/i.test(el.autocomplete)) || null;
  const scope = (pw && pw.form) || document;
  const texts = [...scope.querySelectorAll('input')].filter((el) => vis(el) && /^(text|email|tel)$/i.test(el.type || 'text'));
  const named = (el) => /user|login|email|mail|phone|логин/i.test([el.autocomplete, el.name, el.id, el.placeholder].join(' '));
  let user = texts.find((el) => /username|email/i.test(el.autocomplete)) || null;
  if (!user && pw) {
    // Ближайшее текстовое поле перед паролем.
    const before = texts.filter((el) => el.compareDocumentPosition(pw) & Node.DOCUMENT_POSITION_FOLLOWING);
    user = before.reverse().find(named) || before[0] || null;
  }
  if (!user && !pw) user = texts.find(named) || null;
  if (user && login) set(user, login);
  if (pw && pass) set(pw, pass);
  return pw ? 'ok' : user ? 'user' : 'none';
}
