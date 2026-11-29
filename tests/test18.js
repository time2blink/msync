// Защита от чужих данных и сбоев: CSP, проверка файлов, импорт, возврат копии, переполнение памяти,
// блокировка сейфа в фоне и при гонке, сейфы с разными паролями на двух устройствах.
const puppeteer = require('puppeteer-core');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const res = [];
const check = (n, ok, x = '') => res.push((ok ? 'PASS  ' : 'FAIL  ') + n + '  ' + x);

const repo = new Map(); let shaN = 0;
async function fakeGithub(page) {
  await page.setRequestInterception(true);
  page.on('request', (req) => {
    const u = req.url();
    if (!u.startsWith('https://api.github.com/')) return req.continue();
    const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': '*' };
    if (req.method() === 'OPTIONS') return req.respond({ status: 204, headers: cors });
    const json = (status, body) => req.respond({ status, headers: cors, contentType: 'application/json', body: JSON.stringify(body) });
    const p = decodeURIComponent(u.split('/contents/')[1]);
    if (req.method() === 'GET') {
      if (p === 'spaces' || p === 'history') {
        const list = [...repo.entries()].filter(([k]) => k.startsWith(p + '/')).map(([k, v]) => ({ name: k.slice(p.length + 1), sha: v.sha }));
        return list.length ? json(200, list) : json(404, {});
      }
      const f = repo.get(p);
      return f ? json(200, { content: f.content, sha: f.sha }) : json(404, {});
    }
    if (req.method() === 'PUT') {
      const b = JSON.parse(req.postData());
      const f = repo.get(p);
      if (f && f.sha !== b.sha) return json(409, {});
      const sha = 'sha' + (++shaN);
      repo.set(p, { content: b.content, sha });
      return json(200, { content: { sha } });
    }
    json(400, {});
  });
}

(async () => {
  const browser = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new' });
  const mk = async (github) => {
    const page = await (await browser.createBrowserContext()).newPage();
    const errs = [], csp = [];
    page.on('pageerror', (e) => errs.push(String(e)));
    page.on('console', (m) => { if (/Content Security Policy/i.test(m.text())) csp.push(m.text()); });
    if (github) await fakeGithub(page);
    await page.goto('http://127.0.0.1:8765/');
    await sleep(300);
    return { page, errs, csp };
  };
  const A = await mk(false);
  const p = A.page;

  // 1. CSP: приложение работает без нарушений, а встроенный обработчик не исполняется.
  const theme = await p.evaluate(() => { localStorage.setItem('msync-theme', 'tokyo-night'); return true; });
  await p.reload(); await sleep(300);
  check('тема применяется до отрисовки (boot.js)', theme && await p.evaluate(() => document.documentElement.dataset.theme === 'tokyo-night'));
  await p.evaluate(() => { document.body.insertAdjacentHTML('beforeend', '<img src="x:y" onerror="window.__inl=1">'); });
  await sleep(200);
  check('CSP не даёт исполнить встроенный обработчик', !(await p.evaluate(() => window.__inl)) && A.csp.length === 1, A.csp.length);
  A.csp.length = 0; // это нарушение вызвали мы сами; дальше нарушений быть не должно

  // 2. Проверка данных из файла: id, цвет, даты, история.
  const san = await p.evaluate(() => {
    const out = {};
    try { MS.store.sanitize({ id: 'x" onfocus="a', items: {} }); out.badId = 'принят'; } catch { out.badId = 'отклонён'; }
    const d = MS.store.sanitize({ id: 'ok', name: 'N', color: 'red;background:url(//evil)', items: {
      good: { id: 'good', type: 'task', due: '2026-01-02', listId: 'inbox', updatedAt: 5 },
      'x"y': { id: 'x"y', type: 'task' },
      mism: { id: 'other', type: 'task' },
      baddate: { id: 'baddate', type: 'list', date: '"><b>', updatedAt: 'NaN' },
    }, hist: { 'vault/good': [{ t: '1" x', by: 'a', snap: '{}' }] } });
    out.color = d.color; out.items = Object.keys(d.items).sort().join(',');
    out.date = 'date' in d.items.baddate; out.t = d.hist['vault/good'][0].t; out.upd = d.items.baddate.updatedAt;
    return out;
  });
  check('плохой id спейса отклоняется', san.badId === 'отклонён');
  check('чужой цвет заменяется', /^#[0-9a-f]{6}$/i.test(san.color), san.color);
  check('записи с плохим id выбрасываются', san.items === 'baddate,good', san.items);
  check('плохая дата и метки чистятся', !san.date && san.t === 0 && san.upd === 0, JSON.stringify(san));

  // 3. Импорт: новая версия не принимается, повреждённые спейсы пропускаются, мусорный сейф не берётся.
  const imp = await p.evaluate(() => {
    const before = JSON.stringify(MS.data);
    const out = {};
    try { MS.features.importCopy({ data: { spaces: { 'work-1': { id: 'work-1', v: 99, items: {} } } } }); out.newer = 'принят'; } catch (e) { out.newer = e.message; }
    out.unchanged = JSON.stringify(MS.data) === before;
    const r = MS.features.importCopy({ data: { spaces: {
      imp1: { id: 'imp1', name: 'Импорт', color: '#112233', items: { a: { id: 'a', type: 'note', title: 'Из копии', updatedAt: 1 } } },
      'bad"': { id: 'bad"', items: {} },
    } }, vault: { v: 1, kdf: 'PBKDF2-SHA256', iter: 1e12, salt: 'AAAA', iv: 'AAAA', ct: 'AAAA' } });
    out.r = r; out.has = !!MS.data.spaces.imp1 && !MS.data.spaces['bad"']; out.vault = MS.vaultApi.exists();
    return out;
  });
  check('копия новой версии не принимается и ничего не меняет', /новой версией/.test(imp.newer) && imp.unchanged, imp.newer);
  check('повреждённый спейс пропущен, хороший принят', imp.has && imp.r.spaces === 1 && imp.r.skipped === 1, JSON.stringify(imp.r));
  check('сейф с опасными параметрами не принят', !imp.vault && !imp.r.vault);

  // 4. Возврат копии: правки откатываются свежими метками, текущее состояние сохраняется отдельно.
  const rb = await p.evaluate(() => {
    localStorage.removeItem('ms:backups');
    const doc = MS.store.doc('work-1');
    MS.store.put(doc, { id: 'rb1', type: 'note', title: 'Было', body: '' });
    MS.features.backupIfDue('2026-01-01');
    const old = doc.items.rb1.updatedAt;
    MS.store.put(doc, { ...doc.items.rb1, title: 'Стало' });
    MS.store.put(doc, { id: 'rb2', type: 'note', title: 'Новая', body: '' });
    MS.meta.dirty = {};
    MS.features.restoreBackup('2026-01-01');
    const d = MS.store.doc('work-1');
    return { title: d.items.rb1.title, newer: d.items.rb1.updatedAt > old, rb2: !!d.items.rb2.deleted,
      dirty: !!MS.meta.dirty['work-1'], snaps: MS.features.backupList().map((b) => b.date) };
  });
  check('возврат копии откатывает правку свежей меткой', rb.title === 'Было' && rb.newer, JSON.stringify(rb));
  check('запись, созданная после копии, удалена', rb.rb2);
  check('возврат уйдёт на GitHub (спейс помечен)', rb.dirty);
  check('текущее состояние сохранено копией «до возврата»', rb.snaps.some((s) => s.includes('до возврата')), rb.snaps.join(' | '));

  // 4б. Запись перенесли в сейф на другом компьютере: синхронизация принесла надгробие с меткой purged.
  // Открытый текст этой записи должен исчезнуть и из дневных копий этого компьютера.
  const sp = await p.evaluate(() => {
    localStorage.removeItem('ms:backups');
    const doc = MS.store.doc('work-1');
    MS.store.put(doc, { id: 'sp1', type: 'note', title: 'Пароль от банка', body: 'SECRET-IN-BACKUP' });
    MS.features.backupIfDue('2026-01-02');
    const before = localStorage.getItem('ms:backups').includes('SECRET-IN-BACKUP');
    MS.store.remove(doc, 'sp1', true); // так выглядит запись после слияния с компьютером, где её перенесли
    MS.onSync(true);
    return { before, after: localStorage.getItem('ms:backups').includes('SECRET-IN-BACKUP') };
  });
  check('копии чистятся от записи, ушедшей в сейф на другом компьютере', sp.before && !sp.after, JSON.stringify(sp));

  // 5. Переполнение памяти: сначала жертвуем копиями, если не помогло — говорим пользователю.
  const q = await p.evaluate(() => {
    const real = Storage.prototype.setItem;
    let failData = true;
    Storage.prototype.setItem = function (k, v) {
      if (k === 'ms:data' && failData) { const e = new Error('full'); e.name = 'QuotaExceededError'; throw e; }
      return real.call(this, k, v);
    };
    const origRemove = Storage.prototype.removeItem;
    Storage.prototype.removeItem = function (k) { if (k === 'ms:backups') failData = false; return origRemove.call(this, k); };
    const before = MS.features.backupList().length;
    const ok1 = MS.store.write('ms:data', MS.data);
    const after = MS.features.backupList().length;
    failData = true;
    Storage.prototype.removeItem = origRemove;
    localStorage.removeItem('ms:backups');
    localStorage.removeItem('ms:hist');
    const ok2 = MS.store.write('ms:data', MS.data);
    Storage.prototype.setItem = real;
    return { before, after, ok1, ok2, toast: document.querySelector('#toast').textContent };
  });
  check('при нехватке места удаляются старые копии и запись проходит', q.ok1 && q.after < q.before, JSON.stringify(q));
  check('если места нет совсем — пользователь видит сообщение', !q.ok2 && /Память браузера заполнена/.test(q.toast), q.toast);

  // 6. Сейф: правка перед блокировкой не теряется; вкладка в фоне дольше минуты — сейф закрыт.
  const race = await p.evaluate(async () => {
    await MS.vaultApi.create('фраза для проверки гонки');
    MS.store.put(MS.vault.doc, { id: 'r1', type: 'note', title: 'Последняя правка', body: '' });
    MS.vaultApi.lock();
    await MS.vaultApi.unlock('фраза для проверки гонки');
    return !!MS.vault.doc.items.r1;
  });
  check('правка прямо перед блокировкой сохранена', race);
  const bg = await p.evaluate(async () => {
    let hidden = true;
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden });
    document.dispatchEvent(new Event('visibilitychange'));
    const real = Date.now;
    Date.now = () => real() + 61000;
    hidden = false;
    document.dispatchEvent(new Event('visibilitychange'));
    Date.now = real;
    return !!MS.vault;
  });
  check('после минуты в фоне сейф закрыт', !bg);
  check('нарушений CSP и ошибок нет (устройство A)', !A.csp.length && !A.errs.length, [...A.csp, ...A.errs].join(' | '));

  // 7. Сейфы с разными паролями на двух устройствах: остальное синхронизируется, сейфы можно объединить.
  const B = await mk(true), C = await mk(true);
  const gh = (pg) => pg.evaluate(() => { MS.cfg.gh = { repo: 'me/notes', token: 't' }; MS.store.saveCfg(); return MS.sync.now(); });
  await B.page.evaluate(async () => {
    await MS.vaultApi.create('пароль устройства бэ');
    MS.store.put(MS.vault.doc, { id: 'vb', type: 'note', title: 'Запись B', body: '' });
  });
  await gh(B.page); await sleep(800);
  await C.page.evaluate(async () => {
    await MS.vaultApi.create('пароль устройства цэ');
    MS.store.put(MS.vault.doc, { id: 'vc', type: 'note', title: 'Запись C', body: '' });
    MS.store.put(MS.store.doc('work-1'), { id: 'sc', type: 'note', title: 'Обычная C', body: '' });
  });
  await gh(C.page); await sleep(800);
  const cst = await C.page.evaluate(() => ({ status: MS.sync.state.status, conflict: MS.sync.state.vaultConflict }));
  const spaceUp = [...repo.keys()].some((k) => k.startsWith('spaces/')) && Buffer.from(repo.get('spaces/work-1.json').content, 'base64').toString().includes('Обычная C');
  check('конфликт сейфов не ломает синхронизацию спейсов', cst.status === 'ok' && cst.conflict && spaceUp, JSON.stringify(cst));
  await C.page.evaluate(() => { MS.cfg.space = MS.VAULT; MS.store.saveCfg(); document.querySelector('[data-space="vault"]').click(); });
  await sleep(200);
  const banner = await C.page.evaluate(() => !!document.querySelector('[data-vault-fix]'));
  check('в сейфе показан выбор: объединить или записать поверх', banner);
  await C.page.evaluate(() => {
    const f = document.querySelector('[data-vault-fix]');
    f.elements.p1.value = 'неверный пароль';
    f.requestSubmit();
  });
  await sleep(1500);
  const wrong = await C.page.evaluate(() => document.querySelector('#fix-err').textContent);
  check('неверный пароль чужого сейфа — понятная ошибка', /не подходит/.test(wrong), wrong);
  await C.page.evaluate(() => {
    const f = document.querySelector('[data-vault-fix]');
    f.elements.p1.value = 'пароль устройства бэ';
    f.requestSubmit();
  });
  await sleep(2000);
  const merged = await C.page.evaluate(() => ({ b: !!MS.vault.doc.items.vb, c: !!MS.vault.doc.items.vc, conflict: MS.sync.state.vaultConflict, banner: !!document.querySelector('[data-vault-fix]') }));
  check('сейфы объединены, выбор исчез', merged.b && merged.c && !merged.conflict && !merged.banner, JSON.stringify(merged));
  // Устройство B теперь видит конфликт (общий сейф под паролем C) и может влиться тем же способом.
  await gh(B.page); await sleep(800);
  const bConf = await B.page.evaluate(() => MS.sync.state.vaultConflict);
  await B.page.evaluate(() => MS.sync.resolveVault('пароль устройства цэ'));
  const bAll = await B.page.evaluate(() => !!MS.vault.doc.items.vb && !!MS.vault.doc.items.vc);
  check('второе устройство тоже получает объединённый сейф', bConf && bAll);
  check('нарушений CSP и ошибок нет (B, C)', !B.csp.length && !C.csp.length && !B.errs.length && !C.errs.length, [...B.csp, ...C.csp, ...B.errs, ...C.errs].join(' | '));

  await browser.close();
  console.log(res.join('\n'));
  process.exit(res.some((r) => r.startsWith('FAIL')) ? 1 : 0);
})();
