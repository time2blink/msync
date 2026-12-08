// Этап 13 «Пароли из сейфа в расширении»: сейф шифрует MSync, окно расширения расшифровывает его паролем сейфа,
// находит логины для сайта вкладки (поддомены — да, похожие домены — нет), «Подставить» заполняет форму входа
// через chrome.scripting (подмена API chrome), «Копировать» кладёт пароль в буфер. Заполнение проверяется
// на тестовой странице: скрытые поля и поле поиска не трогаются, чужой хост — отказ, вход в два шага — только логин.
const puppeteer = require('puppeteer-core');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const res = [];
const check = (n, ok, x = '') => res.push((ok ? 'PASS  ' : 'FAIL  ') + n + '  ' + x);

const repo = new Map();
async function fakeGithub(page) {
  await page.setRequestInterception(true);
  page.on('request', (req) => {
    const u = req.url();
    if (!u.startsWith('https://api.github.com/')) return req.continue();
    const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': '*' };
    if (req.method() === 'OPTIONS') return req.respond({ status: 204, headers: cors });
    const json = (status, body) => req.respond({ status, headers: cors, contentType: 'application/json', body: JSON.stringify(body) });
    const m = u.replace(/\?.*$/, '').match(/^https:\/\/api\.github\.com\/repos\/me\/notes\/contents\/(.+)$/);
    const f = m && repo.get(decodeURIComponent(m[1]));
    if (!f) return json(404, {});
    json(200, { type: 'file', sha: 'sha1', size: f.length, encoding: 'base64', content: f });
  });
}
const put = (k, obj) => repo.set(k, Buffer.from(JSON.stringify(obj)).toString('base64'));

const CHROME_STUB = () => {
  window.__calls = { exec: [], clip: [], closed: 0 };
  window.__tab = JSON.parse(sessionStorage.getItem('__tab') || 'null') || { id: 7, url: 'https://mail.example.com/inbox', title: 'Почта' };
  window.chrome = {
    storage: { local: { get: async () => ({ repo: 'me/notes', token: 'tok' }), set: async () => {}, remove: async () => {} } },
    tabs: { query: async () => [window.__tab] },
    runtime: { openOptionsPage: () => {} },
    scripting: { executeScript: async (o) => { window.__calls.exec.push({ tabId: o.target.tabId, func: o.func.name, args: o.args }); return [{ result: window.__fillResult || 'ok' }]; } },
  };
  Object.defineProperty(navigator, 'clipboard', { value: { writeText: async (t) => { window.__calls.clip.push(t); } } });
  window.close = () => { window.__calls.closed++; };
};

(async () => {
  const browser = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new' });
  const errs = [];
  const watch = (p, who) => {
    p.on('pageerror', (e) => errs.push(who + ': ' + e));
    p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push(who + ' console: ' + m.text()); });
  };

  // ---- Сейф и типы записей — как их пишет MSync.
  const A = await (await browser.createBrowserContext()).newPage();
  watch(A, 'app');
  await A.goto('http://127.0.0.1:8765/');
  await sleep(300);
  const { blob, settings } = await A.evaluate(async () => {
    const rec = (id, kind, title, fields, extra = {}) => ({ id, type: 'record', kind, title, fields, updatedAt: 1, by: '', ...extra });
    const doc = MS.store.blankDoc(MS.VAULT, 'Сейф', MS.VAULT_COLOR, 999);
    Object.assign(doc.items, {
      r1: rec('r1', 'ty-log', 'Почта на работе', { site: 'https://mail.example.com/login', lg: 'anna@corp', pw: 'P@ss-1', codes: '111 222' }),
      r2: rec('r2', 'ty-log', 'Example — общий вход', { site: 'example.com', lg: 'anna', pw: 'P2' }),
      r3: rec('r3', 'ty-log', 'Похожий домен', { site: 'evil-example.com', lg: 'x', pw: 'stolen' }),
      r4: rec('r4', 'ty-log', 'Удалённый', { site: 'mail.example.com', lg: 'old', pw: 'old' }, { deleted: true }),
      r5: rec('r5', 'ty-note', 'Без адреса', { txt: 'mail.example.com', sec: 'nope' }),
      r6: rec('r6', 'ty-srv', 'Сервер', { panel: 'https://panel.example.com', user: 'root', pw: 'srv' }),
      r7: rec('r7', 'ty-log', 'Без пароля', { site: 'mail.example.com', lg: 'nopass', pw: '' }),
    });
    const blob = await MS.crypto.encrypt('секрет-сейфа', doc);
    const settings = { v: 2, id: 'settings', name: '', color: '#4b5bdb', order: 0, updatedAt: 1, by: '', handoff: { text: '', updatedAt: 0, by: '' }, items: {
      'ty-log': { id: 'ty-log', type: 'schema', name: 'Логины', base: 'record', vault: true, defs: [{ key: 'site', label: 'Сайт', kind: 'url' }, { key: 'lg', label: 'Логин', kind: 'text' }, { key: 'pw', label: 'Пароль', kind: 'secret' }, { key: 'codes', label: 'Резервные коды', kind: 'secret' }] },
      'ty-note': { id: 'ty-note', type: 'schema', name: 'Секреты', base: 'record', defs: [{ key: 'txt', label: 'Текст', kind: 'text' }, { key: 'sec', label: 'Секрет', kind: 'secret' }] },
      'ty-srv': { id: 'ty-srv', type: 'schema', name: 'Серверы', base: 'record', vault: true, defs: [{ key: 'panel', label: 'Панель', kind: 'url' }, { key: 'user', label: 'Пользователь', kind: 'text' }, { key: 'pw', label: 'Пароль', kind: 'secret' }] },
    } };
    return { blob, settings };
  });
  put('vault.json', blob);
  put('settings.json', settings);

  // ---- Окно расширения на https://mail.example.com.
  const X = await (await browser.createBrowserContext()).newPage();
  watch(X, 'popup');
  await X.setViewport({ width: 360, height: 600 });
  await fakeGithub(X);
  await X.evaluateOnNewDocument(CHROME_STUB);
  await X.goto('http://127.0.0.1:8765/extension/popup.html');
  await sleep(300);
  const v0 = await X.evaluate(() => !document.querySelector('#pw-go').hidden);
  await X.click('#pw-go');
  await sleep(150);
  const v1 = await X.evaluate(() => ({ form: document.querySelector('#form').hidden, pw: document.querySelector('#pw').hidden, host: document.querySelector('#pw-host').textContent, focus: document.activeElement.name }));
  check('«Пароль для сайта» на https-странице открывает ввод пароля сейфа', v0 && v1.form && !v1.pw && v1.host === 'mail.example.com' && v1.focus === 'vp', JSON.stringify(v1));
  await X.type('[name="vp"]', 'не тот');
  await X.click('#pw-unlock');
  await sleep(3000);
  const w1 = await X.evaluate(() => document.querySelector('#pw-status').textContent);
  check('неверный пароль сейфа — понятная ошибка', /не подходит/.test(w1), w1);
  await X.evaluate(() => { document.querySelector('[name="vp"]').value = ''; });
  await X.type('[name="vp"]', 'секрет-сейфа');
  await X.click('#pw-unlock');
  await sleep(3000);
  const l1 = await X.evaluate(() => ({
    rows: [...document.querySelectorAll('#pw-list li')].map((li) => li.querySelector('.t').textContent + '|' + li.querySelector('.u').textContent),
    vp: document.querySelector('[name="vp"]').value, formHidden: document.querySelector('#pw-open').hidden, focus: document.activeElement.dataset.fill, status: document.querySelector('#pw-status').textContent,
    leak: document.body.innerHTML.includes('P@ss-1') || document.body.innerHTML.includes('stolen'),
  }));
  check('логины для mail.example.com: точный и родительский домен; без похожего домена, удалённых, чужих поддоменов и пустых паролей', l1.rows.join(' ; ') === 'Почта на работе|anna@corp ; Example — общий вход|anna' && l1.focus === '0', JSON.stringify(l1));
  check('пароль сейфа стёрт из поля, пароли не попадают в разметку окна', l1.vp === '' && l1.formHidden && !l1.leak && /Найдено: 2/.test(l1.status), JSON.stringify(l1));
  await X.click('[data-copy="1"]');
  await sleep(150);
  await X.evaluate(() => { window.__fillResult = 'user'; });
  await X.click('[data-fill="0"]');
  await sleep(150);
  const s2 = await X.evaluate(() => document.querySelector('#pw-status').textContent);
  await X.evaluate(() => { window.__fillResult = 'ok'; });
  await X.click('[data-fill="0"]');
  await sleep(900);
  const c1 = await X.evaluate(() => ({ calls: window.__calls, status: document.querySelector('#pw-status').textContent }));
  const ex = c1.calls.exec[1] || {};
  check('«Копировать» — пароль в буфер; «Подставить» — в эту вкладку, с хостом, логином и паролем', c1.calls.clip.join() === 'P2' && ex.tabId === 7 && ex.func === 'fillLogin' && JSON.stringify(ex.args) === JSON.stringify(['mail.example.com', 'anna@corp', 'P@ss-1']), JSON.stringify(c1.calls));
  check('вход в два шага — подсказка; заполнено — окно закрывается', /Подставлен логин/.test(s2) && /Подставлено/.test(c1.status) && c1.calls.closed === 1, JSON.stringify([s2, c1.status]));

  // ---- Страница без https и сайт без записей.
  await X.evaluate(() => sessionStorage.setItem('__tab', JSON.stringify({ id: 8, url: 'http://plain.example.com/', title: 'http' })));
  await X.reload();
  await sleep(300);
  const h1 = await X.evaluate(() => document.querySelector('#pw-go').hidden);
  await X.evaluate(() => sessionStorage.setItem('__tab', JSON.stringify({ id: 9, url: 'https://www.other.org/login', title: 'other' })));
  await X.reload();
  await sleep(300);
  await X.click('#pw-go');
  await X.type('[name="vp"]', 'секрет-сейфа');
  await X.click('#pw-unlock');
  await sleep(3000);
  const n1 = await X.evaluate(() => ({ s: document.querySelector('#pw-status').textContent, rows: document.querySelectorAll('#pw-list li').length }));
  check('на http-странице кнопки нет; для сайта без записей — понятное сообщение', h1 && n1.rows === 0 && /нет логина для other\.org/.test(n1.s), JSON.stringify([h1, n1]));

  // ---- Заполнение на странице входа.
  const P = await (await browser.createBrowserContext()).newPage();
  watch(P, 'page');
  await P.goto('http://127.0.0.1:8765/tests/pages/login.html');
  await sleep(200);
  const f1 = await P.evaluate(async () => {
    const m = await import('/extension/vault.js');
    const r = m.fillLogin('127.0.0.1', 'anna@corp', 'P@ss-1');
    const v = (id) => document.getElementById(id).value;
    return { r, user: v('user'), pass: v('pass'), decoy: v('decoy'), trap: v('trap'), search: v('search'), ev: window.__events.join() };
  });
  check('заполнение: видимые логин и пароль, события input; скрытые поля и поиск не тронуты', f1.r === 'ok' && f1.user === 'anna@corp' && f1.pass === 'P@ss-1' && !f1.decoy && !f1.trap && !f1.search && f1.ev === 'user,pass', JSON.stringify(f1));
  const f2 = await P.evaluate(async () => {
    const m = await import('/extension/vault.js');
    document.getElementById('user').value = ''; document.getElementById('pass').value = '';
    const host = m.fillLogin('evil.com', 'a', 'b');
    const untouched = !document.getElementById('user').value && !document.getElementById('pass').value;
    document.getElementById('pass').remove();
    const two = m.fillLogin('127.0.0.1', 'anna@corp', 'P@ss-1');
    return { host, untouched, two, user: document.getElementById('user').value };
  });
  check('чужой хост — отказ без заполнения; вход в два шага — только логин', f2.host === 'host' && f2.untouched && f2.two === 'user' && f2.user === 'anna@corp', JSON.stringify(f2));
  const u = await P.evaluate(async () => {
    const m = await import('/extension/vault.js');
    return {
      m: [m.matches('login.example.com', 'example.com'), m.matches('www.example.com', 'example.com'), m.matches('evil-example.com', 'example.com'), m.matches('example.com.evil.io', 'example.com'), m.matches('example.com', 'login.example.com')],
      h: [m.hostOf('https://WWW.Example.com/a'), m.hostOf('javascript:alert(1)'), m.hostOf('nodot'), m.hostOf('ftp://x.com')],
      f: [m.fillable('https://a.com'), m.fillable('http://a.com'), m.fillable('http://localhost:3000/'), m.fillable('chrome://settings')],
      bad: await m.decrypt('x', { v: 1, kdf: 'PBKDF2-SHA256', iter: 1e9, salt: 'AAAAAAAAAAAAAAAAAAAAAA==', iv: 'AAAAAAAAAAAAAAAA', ct: 'AA==' }).then(() => 'ok', (e) => e.message),
    };
  });
  check('домены, адреса, https и шифр с огромным числом итераций', u.m.join() === 'true,true,false,false,false' && u.h.join() === 'example.com,,,' && u.f.join() === 'true,false,true,false' && /повреждён/.test(u.bad), JSON.stringify(u));

  // ---- Права расширения: только по клику, без доступа ко всем сайтам.
  const man = await P.evaluate(async () => (await fetch('/extension/manifest.json')).json());
  check('манифест: activeTab и scripting, доступ только к api.github.com, без скриптов на страницах', man.permissions.includes('activeTab') && man.permissions.includes('scripting') && JSON.stringify(man.host_permissions) === '["https://api.github.com/*"]' && !man.content_scripts && !JSON.stringify(man).includes('<all_urls>'), JSON.stringify(man.permissions));

  check('ошибок в консоли нет', errs.length === 0, errs.join(' ; '));
  console.log(res.join('\n'));
  await browser.close();
})().catch((e) => { console.log(res.join('\n')); console.error('CRASH', e.message); process.exit(1); });
