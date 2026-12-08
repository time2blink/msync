// Этап 0 «Основа»: файлы больше 1 МБ на GitHub, общий settings.json с шаблонами,
// история без записей времени, раздел «Место» в настройках.
const puppeteer = require('puppeteer-core');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const res = [];
const check = (n, ok, x = '') => res.push((ok ? 'PASS  ' : 'FAIL  ') + n + '  ' + x);

// Имитация GitHub: содержимое файлов, sha, списки папок с размерами, Git Blobs API.
// Пути из BIG отдаются как файл больше 1 МБ: без содержимого (encoding: none), как настоящий GitHub.
const repo = new Map(); let shaN = 0;
const BIG = new Set();
const seen = { object: 0, blobs: 0 };
async function fakeGithub(page) {
  await page.setRequestInterception(true);
  page.on('request', (req) => {
    const u = req.url();
    if (!u.startsWith('https://api.github.com/')) return req.continue();
    const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': '*' };
    if (req.method() === 'OPTIONS') return req.respond({ status: 204, headers: cors });
    const json = (status, body) => req.respond({ status, headers: cors, contentType: 'application/json', body: JSON.stringify(body) });
    const m = u.match(/^https:\/\/api\.github\.com\/repos\/me\/notes(?:\/(.*))?$/);
    if (!m) return json(404, {});
    const sub = m[1] || '';
    if (!sub) return json(200, { size: 777 });
    if (sub.startsWith('git/blobs/')) {
      seen.blobs++;
      const sha = sub.slice('git/blobs/'.length);
      const f = [...repo.values()].find((v) => v.sha === sha);
      return f ? json(200, { sha, encoding: 'base64', content: f.content }) : json(404, {});
    }
    const p = decodeURIComponent(sub.replace(/^contents\/?/, ''));
    if (req.method() === 'GET') {
      const pre = p ? p + '/' : '';
      const kids = [...repo.entries()].filter(([k]) => k.startsWith(pre) && !k.slice(pre.length).includes('/'));
      if (!repo.has(p) && (p === '' || kids.length)) {
        return kids.length ? json(200, kids.map(([k, v]) => ({ name: k.slice(pre.length), sha: v.sha, size: v.size, type: 'file' }))) : json(404, {});
      }
      const f = repo.get(p);
      if (!f) return json(404, {});
      if (/object/.test(req.headers().accept || '')) seen.object++;
      if (BIG.has(p)) return json(200, { type: 'file', sha: f.sha, size: 2e6, encoding: 'none', content: '' });
      return json(200, { type: 'file', sha: f.sha, size: f.size, encoding: 'base64', content: f.content });
    }
    if (req.method() === 'PUT') {
      const b = JSON.parse(req.postData());
      const f = repo.get(p);
      if (f && f.sha !== b.sha) return json(409, {});
      const sha = 'sha' + (++shaN);
      repo.set(p, { content: b.content, sha, size: Buffer.from(b.content, 'base64').length });
      return json(200, { content: { sha } });
    }
    json(400, {});
  });
}
const remoteJson = (p) => JSON.parse(Buffer.from(repo.get(p).content, 'base64').toString('utf8'));

(async () => {
  const browser = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new' });
  const errs = [];
  const mk = async () => {
    const page = await (await browser.createBrowserContext()).newPage();
    page.on('pageerror', (e) => errs.push(String(e)));
    await fakeGithub(page);
    await page.goto('http://127.0.0.1:8765/');
    await sleep(300);
    await page.evaluate(() => { MS.cfg.gh = { repo: 'me/notes', token: 'test-token' }; MS.store.saveCfg(); });
    return page;
  };
  const sync = (p) => p.evaluate(async () => { await MS.sync.now(); return { status: MS.sync.state.status, error: MS.sync.state.error }; });

  // ---- Устройство A: первая синхронизация без шаблонов не создаёт settings.json.
  const A = await mk();
  let st = await sync(A);
  check('синхронизация прошла', st.status === 'ok', JSON.stringify(st));
  check('пустые настройки не уходят на GitHub', !repo.has('settings.json'));

  // ---- Шаблон, задача и запись времени на A.
  const a = await A.evaluate(() => {
    const d = MS.store.doc('work-1');
    MS.features.saveTemplate('Поездка', ['Билеты', ' ', 'Отель']);
    MS.store.put(d, { id: 'big-t', type: 'task', listId: 'inbox', title: 'Из большого файла', note: '', due: '', done: false, doneAt: 0, pinned: false, subs: [], order: 9 });
    MS.store.put(d, { id: 'time-x', type: 'time', date: '2026-12-08', minutes: 25 });
    return { hist: MS.history.list('work-1', 'time-x').length, taskHist: MS.history.list('work-1', 'big-t').length };
  });
  check('запись времени не попадает в историю', a.hist === 0 && a.taskHist === 1, JSON.stringify(a));
  st = await sync(A);
  check('settings.json с шаблоном на GitHub', repo.has('settings.json')
    && Object.values(remoteJson('settings.json').items).some((i) => i.type === 'template' && i.name === 'Поездка' && i.lines.length === 2), JSON.stringify(st));
  check('в истории на GitHub нет записи времени', repo.has('history/work-1.json') && !('time-x' in remoteJson('history/work-1.json')));

  // ---- Файл спейса больше 1 МБ: устройство B читает его через Git Blobs API.
  BIG.add('spaces/work-1.json');
  const B = await mk();
  st = await sync(B);
  const b = await B.evaluate(() => ({ task: !!MS.store.doc('work-1').items['big-t'], tpl: MS.features.templates().map((t) => t.name + ':' + t.lines.length) }));
  check('большой файл спейса прочитан, синхронизация не встала', st.status === 'ok' && b.task, JSON.stringify(st) + ' ' + JSON.stringify(b));
  check('для большого файла был запрос к Git Blobs API', seen.blobs > 0 && seen.object > 0, JSON.stringify(seen));
  check('шаблон пришёл на второе устройство', b.tpl.includes('Поездка:2'), b.tpl.join(','));

  // ---- Удаление шаблона на B доходит до A.
  await B.evaluate(() => MS.features.removeTemplate('Поездка'));
  await sync(B);
  await sync(A);
  check('удалённый шаблон пропал на другом устройстве', await A.evaluate(() => !MS.features.templates().some((t) => t.name === 'Поездка')));

  // ---- Перенос старых шаблонов этого браузера (cfg.templates) в общие настройки.
  const mig = await B.evaluate(() => {
    MS.cfg.templates = [{ name: 'Старый', lines: ['раз', 'два'] }, { name: '', lines: [] }];
    MS.store.saveCfg();
    const n = MS.features.migrateTemplates();
    const cfg = JSON.parse(localStorage.getItem('ms:cfg'));
    return { n, has: MS.features.templates().some((t) => t.name === 'Старый' && t.lines.length === 2), left: 'templates' in cfg };
  });
  check('старые шаблоны перенесены в общие настройки', mig.n === 1 && mig.has && !mig.left, JSON.stringify(mig));

  // ---- Шаблон, сохранённый на двух устройствах до синхронизации, виден один раз.
  await A.evaluate(() => MS.features.saveTemplate('Двойной', ['A']));
  await B.evaluate(() => MS.features.saveTemplate('Двойной', ['B']));
  await sync(A); await sync(B); await sync(A);
  const dbl = await A.evaluate(() => MS.features.templates().filter((t) => t.name === 'Двойной').length);
  check('одинаковые шаблоны с двух устройств не двоятся', dbl === 1, String(dbl));

  // ---- Старые версии записей времени в истории этого браузера убираются.
  const old = await A.evaluate(() => {
    const h = JSON.parse(localStorage.getItem('ms:hist') || '{}');
    h['work-1/time-old'] = [{ t: 1, by: 'x', snap: JSON.stringify({ id: 'time-old', type: 'time', date: '2026-11-01', minutes: 5 }) }];
    localStorage.setItem('ms:hist', JSON.stringify(h));
    const out = MS.history.exportSpace('work-1');
    return { exported: 'time-old' in out, kept: 'work-1/time-old' in JSON.parse(localStorage.getItem('ms:hist')) };
  });
  check('старые версии записей времени вычищены', !old.exported && !old.kept, JSON.stringify(old));

  // ---- Копия из файла приносит и общие настройки.
  const imp = await A.evaluate(() => {
    const copy = JSON.parse(JSON.stringify({ msync: 1, data: MS.data }));
    const id = 'tpl-from-copy';
    copy.data.settings.items[id] = { id, type: 'template', name: 'Из копии', lines: ['x'], order: 99, updatedAt: Date.now() + 5000, by: 'zz' };
    MS.features.importCopy(copy);
    return MS.features.templates().some((t) => t.name === 'Из копии');
  });
  check('копия из файла приносит шаблоны', imp);

  // ---- Место: память браузера и размеры файлов на GitHub.
  const sz = await A.evaluate(async () => {
    const u = MS.features.localUsage();
    const g = await MS.sync.sizes();
    return { total: u.total, rows: u.rows.map((r) => r.name), files: g.files.map((f) => f.path), repoKb: g.repoKb };
  });
  check('занятое место в браузере считается', sz.total > 0 && sz.rows.includes('История версий'), JSON.stringify(sz.rows));
  check('размеры файлов на GitHub', sz.files.includes('settings.json') && sz.files.includes('spaces/work-1.json') && sz.files.includes('history/work-1.json') && sz.repoKb === 777, JSON.stringify(sz));

  // ---- Окно настроек: раздел «Место», кнопка размеров GitHub, удаление шаблона.
  await A.click('[data-act="settings"]');
  await sleep(400);
  const ui = await A.evaluate(() => ({
    meter: !!document.querySelector('#usage .meter'),
    btn: !!document.querySelector('#gh-sizes'),
    del: document.querySelectorAll('[data-tpl-del]').length,
  }));
  check('в настройках есть «Место» и кнопка размеров GitHub', ui.meter && ui.btn, JSON.stringify(ui));
  await A.click('[data-set-tab="data"]');
  await A.click('#gh-sizes');
  await sleep(600);
  check('размеры файлов показаны в окне', await A.evaluate(() => /settings\.json/.test(document.querySelector('#gh-size-list').textContent)));
  check('у шаблонов есть кнопка «Удалить»', ui.del >= 1, String(ui.del));
  await A.screenshot({ path: __dirname + '/out/stage0-settings.png' });

  check('ошибок в консоли нет', errs.length === 0, errs.join(' ; '));
  console.log(res.join('\n'));
  await browser.close();
})().catch((e) => { console.log(res.join('\n')); console.error('CRASH', e.message); process.exit(1); });
