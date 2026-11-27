// Общие ссылки на заметки: шифр в секретном gist, ключ в ссылке после «#», код, срок, отзыв.
const puppeteer = require('puppeteer-core');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const res = [];
const check = (n, ok, x = '') => res.push((ok ? 'PASS  ' : 'FAIL  ') + n + '  ' + x);

const gists = new Map(); let gistN = 0; let denyGists = false;
const rows = new Map(); let serveKey = false; const KEY = 'k'.repeat(43);
async function fakeGithub(page) {
  await page.setRequestInterception(true);
  page.on('request', (req) => {
    const u = new URL(req.url());
    if (u.host !== 'api.github.com' && u.host !== 'msync-share.time2roll.workers.dev') return req.continue();
    const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': '*' };
    if (req.method() === 'OPTIONS') return req.respond({ status: 204, headers: cors });
    const json = (status, body) => req.respond({ status, headers: cors, contentType: 'application/json', body: body === null ? '' : JSON.stringify(body) });
    if (u.host === 'msync-share.time2roll.workers.dev') {
      const own = req.headers()['x-msync-key'] === KEY;
      if (u.pathname === '/s' && req.method() === 'POST') {
        if (!own) return json(401, { error: 'key' });
        const b = JSON.parse(req.postData());
        const id = 'S' + String(rows.size + 1 + Math.floor(Math.random() * 1e6)).padStart(21, '0');
        rows.set(id, { env: b.env, exp: b.exp, once: !!b.once, created: Date.now() });
        return json(201, { id });
      }
      if (u.pathname === '/list') return own ? json(200, { items: [...rows.entries()].map(([id, r]) => ({ id, exp: r.exp, once: r.once, created: r.created })) }) : json(401, {});
      const sm = u.pathname.match(/^\/s\/([\w-]{22})$/);
      if (sm && req.method() === 'GET') {
        const r = rows.get(sm[1]);
        if (!r) return json(404, { error: 'gone' });
        if (r.once) rows.delete(sm[1]);
        return json(200, { env: r.env, exp: r.exp, once: r.once });
      }
      if (sm && req.method() === 'DELETE') { if (!own) return json(401, {}); rows.delete(sm[1]); return req.respond({ status: 204, headers: cors }); }
      return json(404, {});
    }
    if (u.pathname.endsWith('/contents/share.json')) {
      return serveKey ? json(200, { content: Buffer.from(JSON.stringify({ key: KEY })).toString('base64'), sha: 's' }) : json(404, {});
    }
    if (u.pathname === '/gists' && req.method() === 'POST') {
      if (denyGists) return json(403, { message: 'Resource not accessible by personal access token' });
      const b = JSON.parse(req.postData());
      const id = (++gistN).toString(16).padStart(32, 'a');
      gists.set(id, { description: b.description, content: b.files['msync-share.json'].content, created_at: new Date().toISOString() });
      return json(201, { id });
    }
    if (u.pathname === '/gists' && req.method() === 'GET') {
      return json(200, [...gists.entries()].map(([id, g]) => ({ id, description: g.description, created_at: g.created_at, files: {} })));
    }
    const m = u.pathname.match(/^\/gists\/(\w+)$/);
    if (m) {
      const g = gists.get(m[1]);
      if (req.method() === 'DELETE') { gists.delete(m[1]); return req.respond({ status: 204, headers: cors }); }
      return g ? json(200, { id: m[1], files: { 'msync-share.json': { content: g.content, truncated: false } } }) : json(404, { message: 'Not Found' });
    }
    if (req.method() === 'PUT') return json(200, { content: { sha: 'x' } }); // синхронизация владельца
    return json(404, {});
  });
}

(async () => {
  const browser = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new' });
  const mk = async () => {
    const page = await (await browser.createBrowserContext()).newPage();
    const errs = [];
    page.on('pageerror', (e) => errs.push(String(e)));
    page.on('console', (m) => { if (/Content Security Policy/.test(m.text())) errs.push(m.text()); });
    await fakeGithub(page);
    return { page, errs };
  };
  const A = await mk();
  await A.page.goto('http://127.0.0.1:8765/');
  await sleep(300);
  const SECRET = 'пароль: Hunter2-Секрет';
  await A.page.evaluate((secret) => {
    localStorage.setItem('msync-theme', 'neon');
    document.documentElement.dataset.theme = 'neon';
    MS.cfg.gh = { repo: 'me/notes', token: 't' }; MS.store.saveCfg();
    MS.store.put(MS.store.doc('work-1'), { id: 'sh1', type: 'note', title: 'Доступ к хостингу',
      body: `# Хостинг\n${secret}\n![x https://a/src/onerror=window.__pwned=1//](img:abc)\n1. первый\n2. второй` });
    document.querySelector('[data-view="notes"]').click();
  }, SECRET);
  await sleep(300);
  await A.page.evaluate(() => [...document.querySelectorAll('.note')].find((n) => n.textContent.includes('Доступ')).querySelector('[data-act="open-note"]').click());
  await sleep(400);
  await A.page.evaluate(() => document.querySelector('#ns-share').click());
  await sleep(300);
  await A.page.evaluate(() => { const f = document.querySelector('#share-form'); f.elements.ttl.value = '1d'; f.elements.code.checked = true; f.requestSubmit(); });
  await sleep(2500); // PBKDF2 на 600 000 итераций
  const made = await A.page.evaluate(() => ({ url: (document.querySelector('#share-url') || {}).value, code: (document.querySelector('#share-code') || {}).value }));
  check('ссылка и код созданы', /share\.html#[0-9a-f]+\.[\w-]{43}\.c$/.test(made.url || '') && /^[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(made.code || ''), JSON.stringify(made));
  const stored = [...gists.values()][0];
  check('в gist только шифр', stored && !stored.content.includes('Hunter2') && !stored.content.includes('хостинг') && !stored.description.includes('Доступ'));
  const key = (made.url.match(/#[0-9a-f]+\.([\w-]{43})/) || [])[1];
  check('ключа нет в gist', stored && key && !stored.content.includes(key) && !stored.description.includes(key));

  // Получатель: без данных MSync, открывает ссылку.
  const B = await mk();
  await B.page.goto(made.url);
  await sleep(800);
  const st1 = await B.page.evaluate(() => ({ form: !!document.querySelector('#code-form'), hash: location.hash }));
  check('по ссылке с кодом сначала спрашивается код', st1.form);
  check('ключ сразу убран из адресной строки', st1.hash === '', st1.hash);
  await B.page.evaluate(() => { const f = document.querySelector('#code-form'); f.elements.code.value = 'AAAA-BBBB-CCCC'; f.requestSubmit(); });
  await sleep(2500);
  const wrong = await B.page.evaluate(() => document.querySelector('#code-err').textContent);
  check('неверный код — понятная ошибка', /не подошёл/.test(wrong), wrong);
  await B.page.evaluate((c) => { const f = document.querySelector('#code-form'); f.elements.code.value = c.toLowerCase().replace(/-/g, ' '); f.requestSubmit(); }, made.code);
  await sleep(2500);
  const shown = await B.page.evaluate(() => ({
    title: (document.querySelector('.share-title') || {}).textContent, text: (document.querySelector('.share-body') || {}).textContent || '',
    pwned: window.__pwned, onAttrs: [...document.querySelectorAll('.share *')].flatMap((el) => [...el.attributes].map((a) => a.name)).filter((n) => n.startsWith('on')),
    theme: document.documentElement.dataset.theme, ol: document.querySelectorAll('.share-body ol > li').length,
  }));
  check('верный код открывает заметку (регистр и пробелы не важны)', shown.title === 'Доступ к хостингу' && shown.text.includes('Hunter2'), JSON.stringify(shown).slice(0, 160));
  check('в заметке не исполняется чужой код', !shown.pwned && !shown.onAttrs.length);
  check('оформление отправителя применено', shown.theme === 'neon' && shown.ol === 2, JSON.stringify({ theme: shown.theme, ol: shown.ol }));

  await B.page.reload(); await sleep(600);
  check('после обновления страницы — просьба открыть ссылку из сообщения', await B.page.evaluate(() => /из сообщения/.test(document.querySelector('.share-title').textContent)));

  // Без кода, повреждённая ссылка, просрочка, отзыв.
  const plain = await A.page.evaluate(() => MS.share.createShare({ title: 'Без кода', body: 'обычный текст' }, { ttl: '1h', withCode: false }));
  const C = await mk();
  await C.page.goto(plain.url); await sleep(800);
  check('без кода заметка открывается сразу', await C.page.evaluate(() => (document.querySelector('.share-body') || {}).textContent === 'обычный текст'));
  const broken = plain.url.replace(/\.([\w-]{43})$/, (m, k) => '.' + (k[0] === 'A' ? 'B' : 'A') + k.slice(1));
  await C.page.goto('about:blank'); await C.page.goto(broken); await sleep(800);
  check('повреждённая ссылка — понятное сообщение', await C.page.evaluate(() => /повреждена/.test(document.querySelector('.share-title').textContent)));
  const env = JSON.parse(gists.get(plain.id).content); env.exp = Date.now() - 1000; gists.get(plain.id).content = JSON.stringify(env);
  await C.page.goto('about:blank'); await C.page.goto(plain.url); await sleep(800);
  check('просроченная ссылка не открывается', await C.page.evaluate(() => /Срок ссылки истёк/.test(document.querySelector('.share-title').textContent)));
  gists.get(plain.id).description = 'msync-share exp=' + new Date(Date.now() - 1000).toISOString();
  const cleaned = await A.page.evaluate(() => MS.share.cleanupExpired(true));
  check('просроченные gist удаляются при очистке', cleaned === 1 && !gists.has(plain.id), String(cleaned));
  const firstId = [...gists.keys()][0];
  await A.page.evaluate((id) => MS.share.revokeShare(id), firstId);
  await C.page.goto('about:blank'); await C.page.goto(made.url); await sleep(800);
  check('отозванная ссылка не работает', await C.page.evaluate(() => /больше не работает/.test(document.querySelector('.share-title').textContent)) && !gists.has(firstId));

  // Список в настройках и токен без права на gists.
  await A.page.evaluate(() => MS.share.createShare({ title: 'Для списка', body: 'x' }, { ttl: '7d', withCode: false }));
  await A.page.keyboard.press('Escape'); await sleep(400);
  await A.page.evaluate(() => document.querySelector('[data-act="settings"]').click()); await sleep(400);
  await A.page.evaluate(() => document.querySelector('#shares-load').click()); await sleep(500);
  const listed = await A.page.evaluate(() => [...document.querySelectorAll('.share-row b')].map((b) => b.textContent));
  check('«Мои ссылки» показывают ссылки с названиями', listed.includes('Для списка'), listed.join(' | '));
  denyGists = true;
  const denied = await A.page.evaluate(() => MS.share.createShare({ title: 't', body: 'b' }, { ttl: '1h' }).then(() => 'ok', (e) => e.message));
  check('без права на gists — подсказка, что добавить токену', /Gists: Read and write/.test(denied), denied);

  // Сервер ссылок: ключ из share.json в репозитории, одноразовая ссылка, отказ при неверном ключе.
  denyGists = false; serveKey = true;
  const D = await mk();
  await D.page.goto('http://127.0.0.1:8765/'); await sleep(300);
  await D.page.evaluate(() => { MS.cfg.gh = { repo: 'me/notes', token: 't' }; MS.store.saveCfg(); });
  const once = await D.page.evaluate(() => MS.share.createShare({ title: 'Пароль от админки', body: 'admin / S3cret!' }, { ttl: '1d', withCode: false, once: true }));
  check('ключ сервера подтянулся из репозитория данных', await D.page.evaluate(() => !!MS.cfg.shareKey));
  check('одноразовая ссылка создана на сервере', /share\.html#w[\w-]{22}\.[\w-]{43}\.o$/.test(once.url) && rows.size === 1, once.url);
  check('на сервере только шифр', ![...rows.values()].some((r) => JSON.stringify(r).includes('S3cret')));
  const E = await mk();
  await E.page.goto(once.url); await sleep(600);
  check('одноразовая сначала спрашивает «Открыть», не трогая сервер', await E.page.evaluate(() => !!document.querySelector('#open-once')) && rows.size === 1);
  await E.page.evaluate(() => document.querySelector('#open-once').click()); await sleep(600);
  const onceShown = await E.page.evaluate(() => ({ text: (document.querySelector('.share-body') || {}).textContent, meta: (document.querySelector('.share-meta') || {}).textContent }));
  check('одноразовая открылась и предупреждает, что удалена', onceShown.text === 'admin / S3cret!' && /больше не открыть/.test(onceShown.meta || ''), JSON.stringify(onceShown));
  check('после открытия на сервере её нет', rows.size === 0);
  const F2 = await mk();
  await F2.page.goto(once.url); await sleep(500);
  await F2.page.evaluate(() => document.querySelector('#open-once').click()); await sleep(600);
  check('вторая попытка — «уже открыли» с советом сообщить отправителю', await F2.page.evaluate(() => /уже открыли/.test(document.querySelector('.share-text').textContent)));
  const multi = await D.page.evaluate(() => MS.share.createShare({ title: 'Многоразовая', body: 'x' }, { ttl: '1h', withCode: true }));
  const listedD = await D.page.evaluate(() => MS.share.listShares().then((l) => l.map((x) => x.title)));
  check('список включает ссылки сервера', listedD.includes('Многоразовая'), listedD.join(' | '));
  await D.page.evaluate((id) => MS.share.revokeShare(id), multi.id);
  check('отзыв ссылки сервера', rows.size === 0);
  const badKey = await D.page.evaluate(() => { MS.cfg.shareKey = 'wrong-key-wrong-key-wrong'; return MS.share.createShare({ title: 't', body: 'b' }, { ttl: '1h' }).then(() => 'ok', (e) => e.message); });
  check('неверный ключ — понятная ошибка', /не принял ключ/.test(badKey), badKey);
  check('ошибок на страницах сервера нет', !D.errs.length && !E.errs.length && !F2.errs.length, [...D.errs, ...E.errs, ...F2.errs].join(' | '));

  check('ошибок и нарушений CSP нет', !A.errs.length && !B.errs.length && !C.errs.length, [...A.errs, ...B.errs, ...C.errs].join(' | '));
  await browser.close();
  console.log(res.join('\n'));
  process.exit(res.some((r) => r.startsWith('FAIL')) ? 1 : 0);
})();
