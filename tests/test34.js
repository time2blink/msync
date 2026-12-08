// Этап 11 «Расширение и „Поделиться“»: настройки и окно расширения, пункты меню правой кнопки (с подменой
// API chrome), файлы во inbox/ репозитория; MSync забирает входящие при синхронизации (ссылка, задача, заметка,
// спейс для входящих, повтор ссылки, чужой формат, один файл на двух устройствах); «Поделиться» на телефоне.
const puppeteer = require('puppeteer-core');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const res = [];
const check = (n, ok, x = '') => res.push((ok ? 'PASS  ' : 'FAIL  ') + n + '  ' + x);

// Имитация GitHub (как в test33.js): чтение, запись, удаление, список папки; токен «bad» — 401.
const repo = new Map(); let shaN = 0; const ghLog = [];
async function fakeGithub(page) {
  await page.setRequestInterception(true);
  page.on('request', (req) => {
    const u = req.url();
    if (!u.startsWith('https://api.github.com/')) return req.continue();
    const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': '*' };
    if (req.method() === 'OPTIONS') return req.respond({ status: 204, headers: cors });
    const json = (status, body) => req.respond({ status, headers: cors, contentType: 'application/json', body: JSON.stringify(body) });
    if (/Bearer bad/.test(req.headers().authorization || '')) return json(401, {});
    const m = u.match(/^https:\/\/api\.github\.com\/repos\/me\/notes(?:\/(.*))?$/);
    if (!m) return json(404, {});
    const sub = m[1] || '';
    if (!sub) return json(200, { size: 1, permissions: { push: true } });
    const p = decodeURIComponent(sub.replace(/^contents\/?/, '').replace(/\?.*$/, ''));
    if (req.method() === 'GET') {
      const pre = p ? p + '/' : '';
      const kids = [...repo.entries()].filter(([k]) => k.startsWith(pre) && !k.slice(pre.length).includes('/'));
      if (!repo.has(p) && (p === '' || kids.length)) {
        return kids.length ? json(200, kids.map(([k, v]) => ({ name: k.slice(pre.length), sha: v.sha, size: v.size, type: 'file' }))) : json(404, {});
      }
      const f = repo.get(p);
      if (!f) return json(404, {});
      return json(200, { type: 'file', sha: f.sha, size: f.size, encoding: 'base64', content: f.content });
    }
    if (req.method() === 'PUT') {
      const b = JSON.parse(req.postData());
      const f = repo.get(p);
      if (f && f.sha !== b.sha) return json(409, {});
      const sha = 'sha' + (++shaN);
      repo.set(p, { content: b.content, sha, size: Buffer.from(b.content, 'base64').length });
      ghLog.push('PUT ' + p);
      return json(200, { content: { sha } });
    }
    if (req.method() === 'DELETE') {
      const b = JSON.parse(req.postData());
      const f = repo.get(p);
      if (!f) return json(404, {});
      if (f.sha !== b.sha) return json(409, {});
      repo.delete(p);
      ghLog.push('DELETE ' + p);
      return json(200, { commit: {} });
    }
    json(400, {});
  });
}
const inboxFiles = () => [...repo.keys()].filter((k) => k.startsWith('inbox/')).sort();
const readRepo = (k) => JSON.parse(Buffer.from(repo.get(k).content, 'base64').toString('utf8'));
const putInbox = (name, obj) => repo.set('inbox/' + name, { content: Buffer.from(typeof obj === 'string' ? obj : JSON.stringify(obj)).toString('base64'), sha: 'shaI' + (++shaN), size: 10 });

// Подмена API chrome для страниц расширения.
const CHROME_STUB = () => {
  const store = JSON.parse(sessionStorage.getItem('__store') || '{}');
  const save = () => sessionStorage.setItem('__store', JSON.stringify(store));
  window.__calls = { options: 0, closed: 0, menus: [], badge: [] };
  window.__tab = JSON.parse(sessionStorage.getItem('__tab') || 'null') || { url: 'https://example.com/article?utm_source=x', title: 'Хорошая статья' };
  const ev = () => { const fns = []; return { addListener: (f) => fns.push(f), fns }; };
  window.chrome = {
    storage: { local: {
      get: async (keys) => { const ks = typeof keys === 'string' ? [keys] : keys; const o = {}; for (const k of ks) if (k in store) o[k] = store[k]; return o; },
      set: async (o) => { Object.assign(store, o); save(); },
      remove: async (k) => { delete store[k]; save(); },
    } },
    tabs: { query: async () => [window.__tab] },
    runtime: { openOptionsPage: () => { window.__calls.options++; }, onInstalled: ev() },
    contextMenus: { removeAll: (cb) => cb && cb(), create: (o) => window.__calls.menus.push(o.id), onClicked: ev() },
    action: { setBadgeText: async (o) => window.__calls.badge.push(o.text), setBadgeBackgroundColor: async () => {} },
  };
  window.close = () => { window.__calls.closed++; };
};

(async () => {
  const browser = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new' });
  const errs = [];
  const watch = (page) => {
    page.on('pageerror', (e) => errs.push(String(e)));
    page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push('console: ' + m.text()); });
    page.on('dialog', (d) => d.accept());
  };

  // ---- Расширение: настройки.
  const X = await (await browser.createBrowserContext()).newPage();
  watch(X);
  await X.setViewport({ width: 800, height: 700 });
  await fakeGithub(X);
  await X.evaluateOnNewDocument(CHROME_STUB);
  await X.goto('http://127.0.0.1:8765/extension/popup.html');
  await sleep(300);
  const need = await X.evaluate(() => ({ need: !document.querySelector('#need').hidden, form: document.querySelector('#form').hidden }));
  await X.click('#setup');
  check('окно без настроек: «Настроить» открывает настройки', need.need && need.form && (await X.evaluate(() => window.__calls.options)) === 1, JSON.stringify(need));
  await X.goto('http://127.0.0.1:8765/extension/options.html');
  await sleep(300);
  await X.type('[name="repo"]', 'https://github.com/me/notes/');
  await X.type('[name="token"]', 'bad');
  await X.click('#go');
  await sleep(300);
  const o1 = await X.evaluate(() => document.querySelector('#status').textContent);
  await X.evaluate(() => { document.querySelector('[name="token"]').value = 'github_pat_ok'; });
  await X.click('#go');
  await sleep(300);
  const o2 = await X.evaluate(async () => ({ s: document.querySelector('#status').textContent, repo: document.querySelector('[name="repo"]').value, st: await chrome.storage.local.get(['repo', 'token']) }));
  check('настройки: неверный токен — ошибка; верный — «Готово», адрес репозитория очищен', /не принял токен/.test(o1) && /Готово/.test(o2.s) && o2.repo === 'me/notes' && o2.st.repo === 'me/notes' && o2.st.token === 'github_pat_ok', JSON.stringify([o1, o2]));

  // ---- Окно расширения: ссылка на страницу, задача стрелкой.
  await X.goto('http://127.0.0.1:8765/extension/popup.html');
  await sleep(300);
  const p0 = await X.evaluate(() => ({ title: document.querySelector('[name="title"]').value, url: document.querySelector('[name="url"]').value, kind: document.querySelector('[aria-checked="true"]').dataset.kind, focus: document.activeElement.name }));
  check('окно: название и адрес вкладки, вид — ссылка', p0.title === 'Хорошая статья' && p0.url === 'https://example.com/article?utm_source=x' && p0.kind === 'link' && p0.focus === 'title', JSON.stringify(p0));
  await X.click('#go');
  await sleep(400);
  const p1 = await X.evaluate(() => ({ s: document.querySelector('#status').textContent }));
  await sleep(1300);
  const f1 = inboxFiles();
  const e1 = f1.length ? readRepo(f1[0]) : null;
  check('ссылка сохранена файлом во inbox/, окно закрывается', /Сохранено/.test(p1.s) && f1.length === 1 && /^inbox\/\d+-[0-9a-f]{8}\.json$/.test(f1[0]) && e1.v === 1 && e1.kind === 'link' && e1.url === 'https://example.com/article?utm_source=x' && e1.title === 'Хорошая статья' && (await X.evaluate(() => window.__calls.closed)) === 1, JSON.stringify([p1, f1, e1]));
  await X.reload();
  await sleep(300);
  await X.focus('[data-kind="link"]');
  await X.keyboard.press('ArrowRight');
  await sleep(100);
  await X.evaluate(() => { document.querySelector('[name="title"]').value = 'Ответить автору статьи'; document.querySelector('[name="text"]').value = 'до пятницы'; });
  await X.click('#go');
  await sleep(500);
  const f2 = inboxFiles();
  const e2 = readRepo(f2.find((k) => k !== f1[0]));
  check('задача стрелкой в выборе вида, с текстом', e2.kind === 'task' && e2.title === 'Ответить автору статьи' && e2.text === 'до пятницы', JSON.stringify(e2));

  // ---- Меню правой кнопки (background.js с подменённым chrome).
  const bg = await X.evaluate(async () => {
    await import('/extension/background.js');
    chrome.runtime.onInstalled.fns.forEach((f) => f());
    const click = chrome.contextMenus.onClicked.fns[0];
    await click({ menuItemId: 'msync-task', selectionText: 'Купить молоко\nи хлеб к выходным' }, { url: 'https://shop.example/list', title: 'Магазин' });
    await click({ menuItemId: 'msync-note', selectionText: 'Цитата из статьи' }, { url: 'chrome://newtab', title: 'Новая вкладка' });
    await click({ menuItemId: 'msync-link', linkUrl: 'javascript:alert(1)' }, { url: 'https://a.example', title: 'A' });
    return { menus: window.__calls.menus, badge: window.__calls.badge };
  });
  await sleep(200);
  const f3 = inboxFiles().map(readRepo);
  const t3 = f3.find((e) => e.kind === 'task' && e.title === 'Купить молоко'), n3 = f3.find((e) => e.kind === 'note');
  check('меню: четыре пункта; выделенное — задачей и заметкой; плохая ссылка не уходит', bg.menus.join() === 'msync-page,msync-link,msync-note,msync-task' && t3 && t3.kind === 'task' && t3.text === 'и хлеб к выходным' && t3.url === 'https://shop.example/list' && n3 && n3.url === '' && n3.text === 'Цитата из статьи' && f3.length === 4 && bg.badge.join() === '✓,✓,!', JSON.stringify([bg, f3.length]));

  // ---- MSync забирает входящие.
  putInbox('9999999999999-bad00000.json', '{ это не JSON');
  putInbox('9999999999998-odd00000.json', { v: 2, kind: 'link', url: 'https://x.example' });
  const A = await (await browser.createBrowserContext()).newPage();
  watch(A);
  await A.setViewport({ width: 1280, height: 900 });
  await fakeGithub(A);
  await A.goto('http://127.0.0.1:8765/');
  await sleep(300);
  const s2 = await A.evaluate(() => MS.store.spaces()[1].id);
  await A.evaluate((s2) => { MS.cfg.gh = { repo: 'me/notes', token: 'test-token' }; MS.store.saveCfg(); MS.inbox.setSpace(s2); }, s2);
  const st = await A.evaluate(async () => { await MS.sync.now(); return MS.sync.state.status; });
  await sleep(300);
  const got = await A.evaluate((s2) => {
    const d = MS.store.doc(s2), its = Object.values(d.items).filter((x) => /^ib-/.test(x.id));
    return its.map((x) => [x.type, x.kind || '', x.title, x.fields ? x.fields.url : '', x.note || x.body || '']);
  }, s2);
  const toast1 = await A.evaluate(() => document.querySelector('#toast').textContent);
  const byType = (t) => got.filter((g) => g[0] === t);
  check('синхронизация забрала входящие и очистила inbox/', st === 'ok' && inboxFiles().length === 0 && got.length === 4, JSON.stringify([st, inboxFiles(), got.length]));
  check('ссылка — в «Ссылки» спейса для входящих, с названием', byType('record').some((g) => g[1] === 'ty-link' && g[2] === 'Хорошая статья' && g[3] === 'https://example.com/article?utm_source=x'), JSON.stringify(byType('record')));
  check('задачи — в первый список, адрес и текст — в заметке задачи', byType('task').length === 2 && byType('task').some((g) => g[2] === 'Купить молоко' && /и хлеб к выходным/.test(g[4]) && /shop\.example/.test(g[4])), JSON.stringify(byType('task')));
  check('заметка из выделенного', byType('note').some((g) => g[2] === 'Новая вкладка' && g[4] === 'Цитата из статьи'), JSON.stringify(byType('note')));
  check('сообщение о новых записях', /Из входящих: 4 новые записи в «Работа 2»/.test(toast1), toast1);
  // Повтор ссылки и тот же файл на втором устройстве.
  putInbox('9999999999990-dup00000.json', { v: 1, kind: 'link', url: 'https://www.example.com/article/', title: '' });
  const again = await A.evaluate((s2) => {
    const d = MS.store.doc(s2), n0 = Object.keys(d.items).length;
    const a = MS.inbox.apply({ v: 1, kind: 'task', title: 'Тот же файл' }, 'ib-same');
    const b = MS.inbox.apply({ v: 1, kind: 'task', title: 'Тот же файл' }, 'ib-same');
    return { a: !!a.item, b: !!b.skip, n: Object.keys(d.items).length - n0, bad: MS.inbox.apply({ v: 1, kind: 'link', url: 'javascript:alert(1)' }, '').error || '' };
  }, s2);
  await A.evaluate(async () => { await MS.sync.now(); });
  const dup = await A.evaluate((s2) => Object.values(MS.store.doc(s2).items).filter((x) => x.kind === 'ty-link').length, s2);
  check('один файл на двух устройствах — одна запись; повтор ссылки не создаётся; javascript: не ссылка', again.a && again.b && again.n === 1 && dup === 1 && inboxFiles().length === 0 && again.bad === 'Запись не подходит', JSON.stringify([again, dup]));
  const setOk = readRepo('settings.json');
  check('спейс для входящих — в общих настройках (settings.json)', Object.values(setOk.items).some((x) => x.type === 'inboxcfg' && x.space === s2), '');

  // ---- «Поделиться» на телефоне: страница с ?title=&text=.
  const P = await (await browser.createBrowserContext()).newPage();
  watch(P);
  await P.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
  await P.goto('http://127.0.0.1:8765/?title=' + encodeURIComponent('Рецепт пирога') + '&text=' + encodeURIComponent('Смотри, что нашла https://food.example/pie?id=7.'));
  await sleep(500);
  const sh = await P.evaluate(() => ({
    search: location.search, kind: (document.querySelector('[data-in-kind][aria-checked="true"]') || { dataset: {} }).dataset.inKind,
    title: (document.querySelector('#in-title') || {}).value, url: (document.querySelector('#in-url') || {}).value, text: (document.querySelector('#in-text') || {}).value,
  }));
  check('«Поделиться»: окно со ссылкой из текста, адрес страницы очищен', sh.search === '' && sh.kind === 'link' && sh.title === 'Рецепт пирога' && sh.url === 'https://food.example/pie?id=7' && sh.text === 'Смотри, что нашла', JSON.stringify(sh));
  await P.click('#in-save');
  await sleep(400);
  const saved = await P.evaluate(() => {
    const d = MS.store.doc(MS.cfg.space), it = Object.values(d.items).find((x) => x.kind === 'ty-link');
    return { view: !!document.querySelector('[data-link-add]'), title: it && it.title, note: it && it.fields.note, toast: document.querySelector('#toast').textContent, sheet: document.body.classList.contains('sheet-open') };
  });
  check('сохранено ссылкой с текстом, открыт раздел «Ссылки»', saved.title === 'Рецепт пирога' && saved.note === 'Смотри, что нашла' && saved.view && /Сохранено в/.test(saved.toast) && !saved.sheet, JSON.stringify(saved));
  await P.goto('http://127.0.0.1:8765/?text=' + encodeURIComponent('Позвонить маме вечером'));
  await sleep(500);
  const k2 = await P.evaluate(() => document.querySelector('[data-in-kind][aria-checked="true"]').dataset.inKind);
  await P.focus('[data-in-kind="note"]');
  await P.keyboard.press('ArrowLeft');
  await P.evaluate(() => document.querySelector('#in-space').selectedIndex = 2);
  await P.click('#in-save');
  await sleep(400);
  const t2 = await P.evaluate(() => { const d = MS.store.spaces()[2]; return { space: MS.cfg.space === d.id, task: Object.values(d.items).some((x) => x.type === 'task' && x.title === 'Позвонить маме вечером') }; });
  check('без адреса — заметка; стрелкой выбрана задача, в выбранный спейс', k2 === 'note' && t2.space && t2.task, JSON.stringify([k2, t2]));
  const man = await P.evaluate(async () => (await (await fetch('manifest.webmanifest')).json()).share_target);
  check('в манифесте — share_target', man && man.method === 'GET' && man.params.url === 'url' && man.action === './', JSON.stringify(man));

  check('ошибок в консоли нет', errs.length === 0, errs.join(' ; '));
  console.log(res.join('\n'));
  await browser.close();
})().catch((e) => { console.log(res.join('\n')); console.error('CRASH', e.message); process.exit(1); });
