// Этап 7 «Ссылки»: тип «Ссылки», сохранение адреса строкой и вставкой на страницу, заголовок и картинка
// с сервера ссылок (/meta, /img — подмена), повторы не сохраняются (и в другом спейсе), «Прочитано»,
// ручное название не затирается, описание для ссылок без него, сейф не ходит на сервер, данные на GitHub.
const puppeteer = require('puppeteer-core');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const res = [];
const check = (n, ok, x = '') => res.push((ok ? 'PASS  ' : 'FAIL  ') + n + '  ' + x);

const KEY = 'test-share-key-0123456789abcdef';
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
const META = {
  'github.com/cloudflare/workers-sdk': { title: 'cloudflare/workers-sdk: Wrangler', desc: 'Home to Wrangler', site: 'GitHub', image: 'https://opengraph.githubassets.com/1/cloudflare/workers-sdk', sig: 'SIG_github_0123456789' },
  'habr.com/ru/articles/1': { title: 'Статья на Хабре', desc: 'Описание статьи', site: 'Хабр', image: 'https://habr.com/broken.png', sig: 'SIG_habr_0123456789ab' },
  'example.com/page': { title: 'Пример страницы', desc: '', site: '' },
  'news.site/later': { title: 'Новость без описания', desc: 'Пришла позже', site: 'News' },
  'docs.site/refresh': { title: 'Заголовок с сайта', desc: 'Свежее описание', site: 'Docs' },
};
const metaKey = (s) => { const x = new URL(s); return x.hostname.replace(/^www\./, '') + x.pathname.replace(/\/+$/, ''); };
const calls = { meta: [], img: [] };

// Имитация GitHub (как в test29.js) и сервера ссылок.
const repo = new Map(); let shaN = 0;
const putFile = (p, text) => { const content = Buffer.from(text).toString('base64'); repo.set(p, { content, sha: 'sha' + (++shaN), size: text.length }); };
async function fake(page) {
  await page.setRequestInterception(true);
  page.on('request', (req) => {
    const url = new URL(req.url());
    const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': '*' };
    if ((url.host === 'api.github.com' || url.host === 'msync-share.time2roll.workers.dev') && req.method() === 'OPTIONS') return req.respond({ status: 204, headers: cors });
    const json = (status, body) => req.respond({ status, headers: cors, contentType: 'application/json', body: JSON.stringify(body) });
    if (url.host === 'msync-share.time2roll.workers.dev') {
      if (url.pathname === '/meta') {
        const key = req.headers()['x-msync-key'] || '';
        calls.meta.push({ url: url.searchParams.get('url'), key });
        if (key !== KEY) return json(401, { error: 'key' });
        const m = META[metaKey(url.searchParams.get('url'))];
        return m ? json(200, { url: url.searchParams.get('url'), status: 200, ...m }) : json(502, { error: 'fetch' });
      }
      if (url.pathname === '/img') {
        calls.img.push({ u: url.searchParams.get('u'), s: url.searchParams.get('s') });
        if (/opengraph/.test(url.searchParams.get('u'))) return req.respond({ status: 200, contentType: 'image/png', body: PNG });
        return req.respond({ status: 404, body: '' });
      }
      return json(404, {});
    }
    if (url.host !== 'api.github.com') return req.continue();
    const m = req.url().match(/^https:\/\/api\.github\.com\/repos\/me\/notes(?:\/(.*))?$/);
    if (!m) return json(404, {});
    const sub = m[1] || '';
    if (!sub) return json(200, { size: 1 });
    const p = decodeURIComponent(sub.replace(/^contents\/?/, ''));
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
      return json(200, { content: { sha } });
    }
    json(400, {});
  });
}

(async () => {
  const browser = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new' });
  const errs = [];
  const mk = async (gh) => {
    const page = await (await browser.createBrowserContext()).newPage();
    page.on('pageerror', (e) => errs.push(String(e)));
    page.on('dialog', (d) => d.accept());
    await page.setViewport({ width: 1280, height: 900 });
    await fake(page);
    await page.goto('http://127.0.0.1:8765/');
    await sleep(300);
    if (gh) await page.evaluate(() => { MS.cfg.gh = { repo: 'me/notes', token: 'test-token' }; MS.store.saveCfg(); });
    return page;
  };
  const toastText = (p) => p.evaluate(() => document.querySelector('#toast').textContent);
  const links = (p) => p.evaluate(() => MS.links.linksOf(MS.store.doc(MS.cfg.space)).map((x) => ({ id: x.id, title: x.title, url: x.fields.url, state: x.fields.state, meta: x.meta || null, auto: !!x.titleAuto })));
  const goColl = (p) => p.evaluate(() => document.querySelector('.views [data-view="coll"]').click());

  // ---- Чистые функции: адрес, ключ повтора, название без описания.
  const N = await mk(false);
  const pure = await N.evaluate(() => {
    const L = MS.links;
    return {
      norm: [L.normUrl('example.com/a b'), L.normUrl('example.com/x'), L.normUrl('javascript:alert(1)'), L.normUrl('ftp://x.ru'), L.normUrl('http://localhost'), L.normUrl('  https://ya.ru  ')],
      same: [
        ['https://www.example.com/a/?utm_source=tg&b=2&a=1#top', 'http://example.com/a?a=1&b=2'],
        ['https://youtu.be/abc123?si=XYZ', 'https://www.youtube.com/watch?v=abc123&feature=share'],
        ['https://m.habr.com/ru/1/', 'https://habr.com/ru/1'],
      ].map(([a, b]) => L.urlKey(a) === L.urlKey(b)),
      diff: [['https://site.ru/a', 'https://site.ru/b'], ['https://site.ru/?id=1', 'https://site.ru/?id=2'], ['https://app.ru/#/inbox', 'https://app.ru/#/sent']].map(([a, b]) => L.urlKey(a) !== L.urlKey(b)),
      title: L.titleFrom('https://www.example.com/docs/guide/'),
      extract: [L.extractUrl('текст https://a.ru'), L.extractUrl('https://a.ru/x')],
    };
  });
  check('адрес: без схемы — https, javascript:/ftp:/localhost и текст — нет', JSON.stringify(pure.norm) === JSON.stringify([null, 'https://example.com/x', null, null, null, 'https://ya.ru/']), JSON.stringify(pure.norm));
  check('повторы: www, «/», utm, порядок параметров, #, youtu.be, m.', pure.same.every(Boolean), JSON.stringify(pure.same));
  check('разные страницы — разные ссылки (путь, параметр, #/ у приложений)', pure.diff.every(Boolean), JSON.stringify(pure.diff));
  check('название без описания: сайт и путь', pure.title === 'example.com/docs/guide', pure.title);
  check('ссылка из вставки — только если весь текст ссылка', pure.extract[0] === null && pure.extract[1] === 'https://a.ru/x', JSON.stringify(pure.extract));

  // ---- Без ключа к серверу: ссылка сохраняется, заголовок — адрес, подсказка про share.json.
  await goColl(N);
  await sleep(250);
  const starts = await N.evaluate(() => ({ tpl: document.querySelectorAll('[data-act="coll-tpl"]').length, links: !!document.querySelector('[data-act="coll-links"]') }));
  check('в пустом разделе — заготовки и кнопка «Ссылки»', starts.tpl === 5 && starts.links, JSON.stringify(starts));
  await N.click('[data-act="coll-links"]');
  await sleep(300);
  const opened = await N.evaluate(() => ({ ty: MS.schema.typeById('ty-link'), focus: document.activeElement && document.activeElement.matches('[data-link-add] input') }));
  check('тип «Ссылки» создан, строка адреса в фокусе', opened.ty && opened.ty.defs.map((d) => d.key + ':' + d.kind).join(',') === 'url:url,state:select,note:longtext' && opened.focus, JSON.stringify(opened));
  await N.type('[data-link-add] input', 'example.com/page');
  await N.keyboard.press('Enter');
  await sleep(500);
  const nk = await links(N);
  check('без ключа: ссылка сохранена, название — адрес', nk.length === 1 && nk[0].url === 'https://example.com/page' && nk[0].title === 'example.com/page' && nk[0].state === 'Прочитать' && !nk[0].meta, JSON.stringify(nk));
  check('без ключа: подсказка про share.json', /share\.json/.test(await toastText(N)), await toastText(N));
  check('без ключа запросов к серверу нет', calls.meta.length === 0, String(calls.meta.length));
  await N.close();

  // ---- С ключом из share.json: заголовок, описание, картинка через /img.
  putFile('share.json', JSON.stringify({ key: KEY }));
  const A = await mk(true);
  await goColl(A);
  await sleep(250);
  await A.click('[data-act="coll-links"]');
  await sleep(250);
  await A.type('[data-link-add] input', 'https://github.com/cloudflare/workers-sdk?utm_source=x');
  await A.keyboard.press('Enter');
  await sleep(700);
  let la = await links(A);
  const gh = la[0];
  check('запрос /meta с ключом владельца', calls.meta.length === 1 && calls.meta[0].key === KEY && calls.meta[0].url === 'https://github.com/cloudflare/workers-sdk?utm_source=x', JSON.stringify(calls.meta));
  check('заголовок и описание пришли, название заменено', gh && gh.title === 'cloudflare/workers-sdk: Wrangler' && gh.meta.desc === 'Home to Wrangler' && gh.meta.site === 'GitHub' && !gh.auto, JSON.stringify(gh));
  const card = await A.evaluate(() => {
    const li = document.querySelector('.lcard');
    const img = li && li.querySelector('.lc-pic img');
    const a = li && li.querySelector('a.lc-title');
    return li && { title: a.textContent, href: a.href, target: a.target, rel: a.rel, img: img ? img.src : '', w: img ? img.naturalWidth : 0, site: li.querySelector('.lc-site').textContent, desc: (li.querySelector('.lc-desc') || {}).textContent };
  });
  check('строка ссылки: заголовок, сайт, описание, открывается в новой вкладке без referrer', card && card.title === 'cloudflare/workers-sdk: Wrangler' && card.target === '_blank' && /noreferrer/.test(card.rel) && /GitHub · github\.com/.test(card.site) && card.desc === 'Home to Wrangler', JSON.stringify(card));
  check('картинка через сервер ссылок по подписи и видна (CSP пускает)', card && card.img.startsWith('https://msync-share.time2roll.workers.dev/img?u=') && card.w === 1 && calls.img.some((c) => c.s === 'SIG_github_0123456789' && /opengraph/.test(c.u)), card ? card.img.slice(0, 80) + ' w=' + card.w : '');

  // Картинка не загрузилась — остаётся буква сайта.
  await A.type('[data-link-add] input', 'https://habr.com/ru/articles/1/');
  await A.keyboard.press('Enter');
  await sleep(800);
  const broken = await A.evaluate(() => { const li = [...document.querySelectorAll('.lcard')].find((x) => /Хабре/.test(x.textContent)); return li && { img: !!li.querySelector('.lc-pic img'), letter: li.querySelector('.lc-letter').textContent }; });
  check('битая картинка убрана, вместо неё буква сайта', broken && !broken.img && broken.letter === 'H', JSON.stringify(broken));

  // ---- Повтор в том же спейсе: новой записи нет, открывается прежняя.
  const before = (await links(A)).length;
  await A.type('[data-link-add] input', 'http://www.github.com/cloudflare/workers-sdk/');
  await A.keyboard.press('Enter');
  await sleep(500);
  const dup = await A.evaluate(() => ({ n: MS.links.linksOf(MS.store.doc(MS.cfg.space)).length, title: (document.querySelector('#rs-title') || {}).value, toast: document.querySelector('#toast').textContent, input: document.querySelector('[data-link-add] input').value }));
  check('повтор не сохранён, открыта прежняя ссылка', dup.n === before && dup.title === 'cloudflare/workers-sdk: Wrangler' && /уже сохранена/.test(dup.toast) && dup.input === '', JSON.stringify(dup));
  const prev = await A.evaluate(() => ({ desc: (document.querySelector('.lprev .lp-desc') || {}).textContent, open: (document.querySelector('.lprev a.btn') || {}).href, refresh: !!document.querySelector('#rs-meta') }));
  check('в окне ссылки — описание, «Открыть», «Обновить описание»', prev.desc === 'Home to Wrangler' && prev.open === 'https://github.com/cloudflare/workers-sdk?utm_source=x' && prev.refresh, JSON.stringify(prev));
  await A.keyboard.press('Escape');
  await sleep(300);

  // ---- «Прочитано»: уходит из «Прочитать», отмена возвращает; «Все» показывает всё.
  const ghId = gh.id;
  await A.evaluate((id) => document.querySelector(`.lcard[data-id="${id}"] [data-act="link-read"]`).click(), ghId);
  await sleep(300);
  let rd = await A.evaluate((id) => ({ state: MS.store.doc(MS.cfg.space).items[id].fields.state, shown: !!document.querySelector(`.lcard[data-id="${id}"]`), count: document.querySelector('[data-show="todo"] .count').textContent }), ghId);
  check('«Прочитано»: статус сменился, ссылка ушла из «Прочитать»', rd.state === 'Прочитано' && !rd.shown && rd.count === '1', JSON.stringify(rd));
  await A.click('#toast [data-undo]');
  await sleep(300);
  rd = await A.evaluate((id) => ({ state: MS.store.doc(MS.cfg.space).items[id].fields.state, shown: !!document.querySelector(`.lcard[data-id="${id}"]`) }), ghId);
  check('отмена возвращает ссылку в «Прочитать»', rd.state === 'Прочитать' && rd.shown, JSON.stringify(rd));
  await A.evaluate((id) => document.querySelector(`.lcard[data-id="${id}"] [data-act="link-read"]`).click(), ghId);
  await sleep(250);
  await A.click('[data-act="link-show"][data-show="all"]');
  await sleep(250);
  rd = await A.evaluate((id) => { const b = document.querySelector(`.lcard[data-id="${id}"] [data-act="link-read"]`); return { n: document.querySelectorAll('.lcard').length, pressed: b && b.getAttribute('aria-pressed'), read: b && b.closest('.lcard').classList.contains('is-read') }; }, ghId);
  check('«Все»: прочитанная видна и отмечена', rd.n === 2 && rd.pressed === 'true' && rd.read, JSON.stringify(rd));

  // ---- Вставка адреса прямо на страницу (не в поле).
  const paste = (text, inInput) => A.evaluate((t, inp) => {
    const dt = new DataTransfer();
    dt.setData('text/plain', t);
    const target = inp ? document.querySelector('#coll-q') : document.body;
    if (inp) target.focus(); else document.activeElement.blur();
    target.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }));
  }, text, inInput);
  await paste('https://news.site/later', false);
  await sleep(600);
  la = await links(A);
  const pasted = la.find((x) => x.url === 'https://news.site/later');
  check('вставка на страницу сохраняет ссылку и тянет описание', pasted && pasted.title === 'Новость без описания' && pasted.meta && pasted.meta.desc === 'Пришла позже', JSON.stringify(pasted));
  const n1 = la.length;
  await paste('https://other.site/in-search', true);
  await paste('просто текст', false);
  await sleep(300);
  check('вставка в поле поиска и не-ссылка — не сохраняются', (await links(A)).length === n1, String((await links(A)).length));

  // ---- Описание для ссылок, у которых его нет (пришли с другого устройства).
  const metaBefore = calls.meta.length;
  await A.evaluate(() => {
    const d = MS.store.doc(MS.cfg.space);
    MS.store.put(d, { id: 'lnkLATER0001', type: 'record', kind: 'ty-link', title: 'docs.site/refresh', titleAuto: true, createdAt: Date.now(), fields: { url: 'https://docs.site/refresh', state: 'Прочитать' } });
  });
  await A.click('[data-act="link-show"][data-show="todo"]');
  await sleep(700);
  const later = await A.evaluate(() => { const it = MS.store.doc(MS.cfg.space).items.lnkLATER0001; return { title: it.title, meta: it.meta, card: (document.querySelector('.lcard[data-id="lnkLATER0001"] .lc-title') || {}).textContent }; });
  check('ссылка без описания получает его при показе', later.title === 'Заголовок с сайта' && later.meta && later.meta.desc === 'Свежее описание' && later.card === 'Заголовок с сайта' && calls.meta.length === metaBefore + 1, JSON.stringify(later));

  // ---- Своё название не затирается «Обновить описание».
  await A.evaluate(() => document.querySelector('.lcard[data-id="lnkLATER0001"] [data-act="coll-open"]').click());
  await sleep(400);
  await A.evaluate(() => { const t = document.querySelector('#rs-title'); t.value = 'Моё название'; t.dispatchEvent(new Event('input', { bubbles: true })); });
  const at0 = await A.evaluate(() => MS.store.doc(MS.cfg.space).items.lnkLATER0001.meta.at);
  await sleep(20);
  await A.click('#rs-meta');
  await sleep(600);
  const own = await A.evaluate(() => { const it = MS.store.doc(MS.cfg.space).items.lnkLATER0001; return { title: it.title, auto: !!it.titleAuto, at: it.meta.at, sheet: (document.querySelector('#rs-title') || {}).value }; });
  check('«Обновить описание» обновляет описание, своё название остаётся', own.title === 'Моё название' && !own.auto && own.at > at0 && own.sheet === 'Моё название' && /обновлено/.test(await toastText(A)), JSON.stringify(own));
  await A.keyboard.press('Escape');
  await sleep(300);

  // ---- Отмена сохранения убирает ссылку.
  await A.type('[data-link-add] input', 'https://example.com/page');
  await A.keyboard.press('Enter');
  await sleep(500);
  const tmp = (await links(A)).find((x) => x.url === 'https://example.com/page');
  await A.click('#toast [data-undo]');
  await sleep(300);
  const gone = await A.evaluate((id) => { const it = MS.store.doc(MS.cfg.space).items[id]; return !it || !!it.deleted; }, tmp && tmp.id);
  check('«Отменить» после сохранения убирает ссылку', !!tmp && gone, JSON.stringify(tmp));

  // ---- Поля типа: адрес и статус закреплены.
  await A.click('[data-act="coll-edit-type"]');
  await sleep(400);
  const lock = await A.evaluate(() => [...document.querySelectorAll('.tf-def')].map((li) => li.querySelector('.tfd-kind').disabled + '/' + li.querySelector('[data-tfd="del"]').disabled + '/' + (li.querySelector('.tfd-kind').title || '')));
  check('у «Ссылок» вид и удаление адреса и статуса закрыты', lock.length === 3 && lock[0] === 'true/true/Поле нужно разделу «Ссылки»' && lock[1].startsWith('true/true') && lock[2].startsWith('false/false'), JSON.stringify(lock));
  await A.keyboard.press('Escape');
  await sleep(300);

  // ---- Повтор из другого спейса: «Открыть» переводит в тот спейс.
  const sp = await A.evaluate(() => MS.store.spaces().map((d) => d.id));
  const home = await A.evaluate(() => MS.cfg.space);
  const other = sp.find((x) => x !== home);
  await A.click(`[data-space="${other}"]`);
  await sleep(300);
  const tabOk = await A.evaluate(() => !!document.querySelector('[data-link-add] input'));
  await A.type('[data-link-add] input', 'https://habr.com/ru/articles/1?utm_medium=social');
  await A.keyboard.press('Enter');
  await sleep(400);
  const t2 = await toastText(A);
  const nOther = await A.evaluate(() => MS.links.linksOf(MS.store.doc(MS.cfg.space)).length);
  check('повтор в другом спейсе: не сохранён, тост называет спейс', tabOk && nOther === 0 && /уже сохранена — в спейсе «/.test(t2) && /Открыть$/.test(t2), t2);
  await A.click('#toast [data-undo]');
  await sleep(500);
  const jumped = await A.evaluate(() => ({ space: MS.cfg.space, title: (document.querySelector('#rs-title') || {}).value }));
  check('«Открыть» — в спейс со ссылкой, окно ссылки открыто', jumped.space === home && jumped.title === 'Статья на Хабре', JSON.stringify(jumped));
  await A.keyboard.press('Escape');
  await sleep(300);

  // ---- Палитра: «Сохранить ссылку».
  await A.click('.views [data-view="tasks"]');
  await sleep(200);
  await A.keyboard.down('Control'); await A.keyboard.press('k'); await A.keyboard.up('Control');
  await sleep(250);
  await A.keyboard.type('Сохранить ссылку');
  await sleep(200);
  await A.keyboard.press('Enter');
  await sleep(400);
  const pal = await A.evaluate(() => ({ coll: !!document.querySelector('.coll-tab.on') && /Ссылки/.test(document.querySelector('.coll-tab.on').textContent), focus: document.activeElement && document.activeElement.matches('[data-link-add] input') }));
  check('палитра «Сохранить ссылку» — в «Ссылки», строка в фокусе', pal.coll && pal.focus, JSON.stringify(pal));

  // ---- Сейф: ссылки сохраняются, на сервер не уходят.
  await A.evaluate(async () => { await MS.vaultApi.create('длинная фраза для сейфа'); });
  await A.click('[data-space="vault"]');
  await sleep(250);
  await goColl(A);
  await sleep(250);
  const mv = calls.meta.length, iv = calls.img.length;
  const vaultTab = await A.evaluate(() => { const b = [...document.querySelectorAll('.coll-tab')].find((x) => /Ссылки/.test(x.textContent)); if (b) b.click(); return !!b; });
  await sleep(250);
  await A.type('[data-link-add] input', 'https://bank.example/login');
  await A.keyboard.press('Enter');
  await sleep(500);
  const vl = await A.evaluate(() => MS.links.linksOf(MS.vault.doc).map((x) => x.title + '|' + !!x.meta));
  check('в сейфе ссылка сохранена без запросов к серверу', vaultTab && vl.join() === 'bank.example/login|false' && calls.meta.length === mv && calls.img.length === iv, JSON.stringify(vl));
  const homeBtn = await A.$(`[data-space="${home}"]`);
  await homeBtn.click();
  await sleep(300);

  // ---- GitHub: тип и ссылки с описанием — в данных, адрес из сейфа — нет.
  const st = await A.evaluate(async () => { await MS.sync.now(); return MS.sync.state.status; });
  check('синхронизация', st === 'ok', st);
  const files = [...repo.entries()].map(([k, v]) => [k, Buffer.from(v.content, 'base64').toString('utf8')]);
  const set = files.find(([k]) => /settings\.json$/.test(k));
  const spaceFile = files.find(([, t]) => t.includes('"ty-link"') && t.includes('cloudflare/workers-sdk'));
  check('в settings.json — тип «Ссылки»', !!set && /"ty-link"/.test(set[1]) && /"Ссылки"/.test(set[1]), set ? set[0] : 'нет');
  const ghRow = spaceFile && Object.values(JSON.parse(spaceFile[1]).items || {}).find((x) => x.kind === 'ty-link' && /workers-sdk/.test(x.fields.url));
  check('в файле спейса — адрес, статус и описание страницы', !!ghRow && ghRow.fields.state === 'Прочитано' && ghRow.meta.title === 'cloudflare/workers-sdk: Wrangler' && ghRow.meta.sig === 'SIG_github_0123456789', ghRow ? JSON.stringify(ghRow).slice(0, 160) : 'нет');
  check('адрес из сейфа на GitHub открытым текстом не лежит', !files.some(([, t]) => t.includes('bank.example')), '');

  check('ошибок в консоли нет', errs.length === 0, errs.join(' ; '));
  console.log(res.join('\n'));
  await browser.close();
})().catch((e) => { console.log(res.join('\n')); console.error('CRASH', e.message); process.exit(1); });
