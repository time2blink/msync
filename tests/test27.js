// Этап 4 «Типы и поля»: свои типы задач, заметок и записей, поля разных видов, коллекции (таблица, карточки,
// доска по полю-выбору), поиск, теги, корзина, CSV, синхронизация типов между устройствами.
const puppeteer = require('puppeteer-core');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const res = [];
const check = (n, ok, x = '') => res.push((ok ? 'PASS  ' : 'FAIL  ') + n + '  ' + x);

// Имитация GitHub (как в test23.js и test26.js).
const repo = new Map(); let shaN = 0;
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
  const mk = async () => {
    const page = await (await browser.createBrowserContext()).newPage();
    page.on('pageerror', (e) => errs.push(String(e)));
    page.on('dialog', (d) => d.accept());
    await page.setViewport({ width: 1280, height: 900 });
    await fakeGithub(page);
    await page.goto('http://127.0.0.1:8765/');
    await sleep(300);
    await page.evaluate(() => { MS.cfg.gh = { repo: 'me/notes', token: 'test-token' }; MS.store.saveCfg(); });
    return page;
  };
  const sync = (p) => p.evaluate(async () => { await MS.sync.now(); return MS.sync.state.status; });
  const A = await mk();

  // ---- Чистые функции: приведение значений, показ, сортировка, итоги.
  const pure = await A.evaluate(() => {
    const X = MS.schema;
    const d = (kind, extra = {}) => ({ key: 'k', label: 'Поле', kind, ...extra });
    return {
      num: X.coerce(d('number'), '1 234,5').value,
      money: X.coerce(d('money'), '99,999').value,
      badNum: !!X.coerce(d('number'), '12abc').error,
      rating: [X.coerce(d('rating'), '4').value, !!X.coerce(d('rating'), '7').error],
      email: [X.coerce(d('email'), 'a@b.ru').value, !!X.coerce(d('email'), 'ab.ru').error],
      sel: [X.coerce(d('select', { options: ['Да', 'Нет'] }), 'Да').value, !!X.coerce(d('select', { options: ['Да'] }), 'Может').error],
      url: X.coerce(d('url'), 'example.com/x').value,
      empty: X.coerce(d('text'), '   ').value === undefined,
      multi: X.coerce(d('multiselect', { options: ['a', 'b'] }), ['b', 'zzz', 'b']).value,
      money2: X.display(d('money', { currency: '$' }), 1500.5),
      date: X.display(d('date'), '2026-12-08'),
      stars: X.display(d('rating'), 3),
      sort: [5, undefined, 1, 3].sort((a, b) => X.compare(d('number'), a, b, 1)),
      sortDesc: [5, undefined, 1, 3].sort((a, b) => X.compare(d('number'), a, b, -1)),
      total: X.total(d('money'), [100, 50.25, undefined]).text,
      avg: X.total(d('rating'), [4, 5]).text,
      boxes: X.total(d('checkbox'), [true, undefined, true]).text,
      undefKey: X.normDef({ label: 'x', kind: 'text' }).key !== 'undefined',
    };
  });
  check('число с запятой и пробелами', pure.num === 1234.5, String(pure.num));
  check('деньги округляются до копеек', pure.money === 100, String(pure.money));
  check('неверное число — ошибка', pure.badNum);
  check('оценка 1–5', pure.rating[0] === 4 && pure.rating[1]);
  check('почта проверяется', pure.email[0] === 'a@b.ru' && pure.email[1]);
  check('выбор только из вариантов', pure.sel[0] === 'Да' && pure.sel[1]);
  check('адрес без https дополняется', pure.url === 'https://example.com/x', pure.url);
  check('пустое значение не хранится', pure.empty);
  check('несколько из списка: только варианты, без повторов', JSON.stringify(pure.multi) === '["b"]');
  check('показ денег, даты, оценки', /1\s500,5\s\$/.test(pure.money2) && /8 дек/.test(pure.date) && pure.stars === '★★★☆☆', `${pure.money2} | ${pure.date} | ${pure.stars}`);
  check('сортировка: пустые всегда в конце', JSON.stringify(pure.sort) === '[1,3,5,null]' && JSON.stringify(pure.sortDesc) === '[5,3,1,null]', JSON.stringify([pure.sort, pure.sortDesc]));
  check('итоги: сумма, среднее, флажки', /150,25/.test(pure.total) && pure.avg === 'в среднем 4,5' && pure.boxes === '2 из 3', `${pure.total} | ${pure.avg} | ${pure.boxes}`);
  check('поле без ключа получает новый ключ', pure.undefKey);

  // ---- Очистка данных: плохие значения полей и kind отбрасываются, описание типа (defs) не трогается.
  const san = await A.evaluate(() => {
    const doc = { id: 'x1', name: 'x', items: {
      r1: { id: 'r1', type: 'record', kind: 'ty-a', title: 'a', fields: { ok: 'текст', n: 5, b: true, arr: ['a', 1, 'b'], bad: { x: 1 }, 'плохой ключ': 'x', nan: NaN } },
      r2: { id: 'r2', type: 'record', kind: '../x', title: 'b', fields: 'строка' },
      s1: { id: 's1', type: 'schema', name: 'T', base: 'record', defs: [{ key: 'ok', label: 'L', kind: 'text' }] },
    } };
    MS.store.sanitize(doc);
    return { f: doc.items.r1.fields, k2: 'kind' in doc.items.r2, f2: 'fields' in doc.items.r2, defs: doc.items.s1.defs.length };
  });
  check('плохие значения полей отброшены', JSON.stringify(san.f) === '{"ok":"текст","n":5,"b":true,"arr":["a","b"]}', JSON.stringify(san.f));
  check('плохой kind и fields удалены, описание типа цело', !san.k2 && !san.f2 && san.defs === 1);

  // ---- Пустой раздел «Коллекции»: заготовки типов.
  await A.evaluate(() => document.querySelector('[data-view="coll"]').click());
  await sleep(250);
  check('в пустом разделе — заготовки типов', await A.evaluate(() => document.querySelectorAll('[data-act="coll-tpl"]').length === 5));
  await A.evaluate(() => [...document.querySelectorAll('[data-act="coll-tpl"]')].find((b) => /Клиенты/.test(b.textContent)).click());
  await sleep(300);
  const ty1 = await A.evaluate(() => MS.schema.types().find((t) => t.name === 'Клиенты'));
  const inSettings = await A.evaluate((id) => MS.store.settings().items[id].type === 'schema', ty1.id);
  check('тип из заготовки создан в settings.json', ty1.base === 'record' && ty1.defs.length === 5 && inSettings, JSON.stringify(ty1.defs.map((d) => d.kind)));
  const K = Object.fromEntries(ty1.defs.map((d) => [d.label, d.key]));

  // ---- Новая запись через окно: название и поля, число с запятой, неверная почта — подсказка.
  await A.click('[data-act="coll-add"]');
  await sleep(400);
  await A.type('#rs-title', 'ООО Ромашка');
  await A.type(`#tf-${K['Контакт']}`, 'Ирина');
  await A.type(`#tf-${K['Почта']}`, 'ирина-без-собаки');
  await A.focus(`#tf-${K['Бюджет']}`);
  await sleep(100);
  check('неверная почта — подсказка у поля', await A.evaluate((k) => { const r = document.querySelector(`.tf-row[data-key="${k}"] .tf-err`); return !r.hidden && /Почта/.test(r.textContent); }, K['Почта']));
  await A.evaluate((k) => { const i = document.querySelector(`#tf-${k}`); i.value = 'irina@romashka.ru'; i.dispatchEvent(new Event('input', { bubbles: true })); i.dispatchEvent(new Event('change', { bubbles: true })); }, K['Почта']);
  await A.type(`#tf-${K['Бюджет']}`, '250 000,50');
  await A.select(`#tf-${K['Стадия']}`, 'Переговоры');
  await sleep(150);
  await A.keyboard.press('Escape');
  await sleep(300);
  const rec = await A.evaluate(() => MS.store.items(MS.store.doc('work-1'), 'record')[0]);
  check('запись сохранена с полями', rec && rec.title === 'ООО Ромашка' && rec.fields[K['Бюджет']] === 250000.5 && rec.fields[K['Стадия']] === 'Переговоры' && rec.fields[K['Почта']] === 'irina@romashka.ru' && rec.fields[K['Контакт']] === 'Ирина', JSON.stringify(rec));
  await A.evaluate((k) => {
    const d = MS.store.doc('work-1'), ty = MS.schema.types()[0];
    const add = (title, f) => MS.store.put(d, { ...MS.schema.blank(ty), title, fields: f });
    add('Кафе Липа', { [k['Стадия']]: 'Оплачено', [k['Бюджет']]: 80000 });
    add('ИП Смирнов', { [k['Стадия']]: 'Заявка', [k['Бюджет']]: 45000, [k['Почта']]: 'smirnov@mail.ru' });
    add('Без бюджета', {});
  }, K);
  await A.evaluate(() => document.querySelector('[data-view="coll"]').click());
  await sleep(250);

  // ---- Таблица: сортировка по клику, итог, фильтр.
  await A.evaluate(() => document.querySelector('[data-mode="table"]').click());
  await sleep(200);
  const order = () => A.evaluate(() => [...document.querySelectorAll('.coll-table tbody .coll-open')].map((b) => b.textContent));
  await A.evaluate((k) => document.querySelector(`[data-act="coll-sort"][data-key="${k}"]`).click(), K['Бюджет']);
  await sleep(200);
  const asc = await order();
  await A.evaluate((k) => document.querySelector(`[data-act="coll-sort"][data-key="${k}"]`).click(), K['Бюджет']);
  await sleep(200);
  const desc = await order();
  check('сортировка по деньгам: по возрастанию, пустые в конце', JSON.stringify(asc) === JSON.stringify(['ИП Смирнов', 'Кафе Липа', 'ООО Ромашка', 'Без бюджета']), JSON.stringify(asc));
  check('второе нажатие — по убыванию', JSON.stringify(desc) === JSON.stringify(['ООО Ромашка', 'Кафе Липа', 'ИП Смирнов', 'Без бюджета']), JSON.stringify(desc));
  check('заголовок знает порядок (aria-sort)', await A.evaluate((k) => document.querySelector(`[data-key="${k}"]`).closest('th').getAttribute('aria-sort') === 'descending', K['Бюджет']));
  const foot = await A.evaluate(() => document.querySelector('.coll-table tfoot').textContent.replace(/\s+/g, ' '));
  check('строка итога: сумма денег', /375\s000,5/.test(foot) && /Итого: 4/.test(foot), foot);
  await A.type('#coll-q', 'smirnov');
  await sleep(200);
  check('фильтр по значению поля', JSON.stringify(await order()) === '["ИП Смирнов"]');
  await A.evaluate(() => { const i = document.querySelector('#coll-q'); i.value = ''; i.dispatchEvent(new Event('input', { bubbles: true })); });
  await sleep(200);
  await A.screenshot({ path: __dirname + '/out/stage4-table.png' });

  // ---- Карточки и доска по полю-выбору; перенос карточки кнопкой.
  await A.evaluate(() => document.querySelector('[data-mode="cards"]').click());
  await sleep(200);
  check('карточки: 4 штуки, поля подписаны', await A.evaluate(() => document.querySelectorAll('.ccard').length === 4 && /Бюджет/.test(document.querySelector('.ccard-props').textContent)));
  await A.evaluate(() => document.querySelector('[data-mode="board"]').click());
  await sleep(200);
  const cols = await A.evaluate(() => [...document.querySelectorAll('.cboard .col h3')].map((h) => h.textContent));
  check('доска: колонки — варианты поля, «Без значения» первой', JSON.stringify(cols) === JSON.stringify(['Без значения', 'Заявка', 'Переговоры', 'Договор', 'Оплачено']), JSON.stringify(cols));
  check('доска с 5 колонками шире колонки контента', await A.evaluate(() => document.querySelector('.main').classList.contains('board-wide')));
  const smId = await A.evaluate(() => MS.store.items(MS.store.doc('work-1'), 'record').find((r) => r.title === 'ИП Смирнов').id);
  await A.evaluate((id) => document.querySelector(`.cboard .card[data-id="${id}"] .stepper [data-act="coll-move"]:last-child`).click(), smId);
  await sleep(200);
  check('стрелка переносит в следующую колонку', await A.evaluate(([id, k]) => MS.store.doc('work-1').items[id].fields[k] === 'Переговоры', [smId, K['Стадия']]));
  await A.screenshot({ path: __dirname + '/out/stage4-board.png' });

  // ---- Окно типа: переименовать поле (ключ и значения те же), добавить поле, убрать поле с данными.
  await A.click('[data-act="coll-edit-type"]');
  await sleep(400);
  const labelIdx = await A.evaluate(() => [...document.querySelectorAll('.tfd-label')].findIndex((i) => i.value === 'Контакт'));
  await A.evaluate((i) => { const el = document.querySelectorAll('.tfd-label')[i]; el.value = 'Контактное лицо'; el.dispatchEvent(new Event('input', { bubbles: true })); }, labelIdx);
  await A.click('#ty-add');
  await sleep(100);
  await A.evaluate(() => { const ls = document.querySelectorAll('.tfd-label'); const el = ls[ls.length - 1]; el.value = 'Пароль кабинета'; el.dispatchEvent(new Event('input', { bubbles: true })); const k = document.querySelectorAll('.tfd-kind'); const s = k[k.length - 1]; s.value = 'secret'; s.dispatchEvent(new Event('change', { bubbles: true })); });
  await sleep(100);
  // Убрать «Телефон» (данных нет) — без вопроса; «Почта» с данными — вопрос (диалог принимается).
  const phoneI = await A.evaluate(() => [...document.querySelectorAll('.tfd-label')].findIndex((i) => i.value === 'Телефон'));
  await A.evaluate((i) => document.querySelectorAll('[data-tfd="del"]')[i].click(), phoneI);
  await sleep(100);
  await A.click('#ty-form .btn.primary');
  await sleep(300);
  const ty2 = await A.evaluate(() => MS.schema.types().find((t) => t.name === 'Клиенты'));
  const rom = await A.evaluate(() => MS.store.items(MS.store.doc('work-1'), 'record').find((r) => r.title === 'ООО Ромашка'));
  check('переименование поля: ключ и значение те же', ty2.defs.some((d) => d.key === K['Контакт'] && d.label === 'Контактное лицо') && rom.fields[K['Контакт']] === 'Ирина', JSON.stringify(ty2.defs.map((d) => d.label)));
  check('новое поле добавлено, убранное исчезло', ty2.defs.some((d) => d.kind === 'secret' && d.label === 'Пароль кабинета') && !ty2.defs.some((d) => d.label === 'Телефон'));
  const secKey = ty2.defs.find((d) => d.kind === 'secret').key;

  // ---- Секрет: скрыт в таблице, не ищется, не выгружается в CSV; в окне — «Показать».
  await A.evaluate(([id, k]) => { const d = MS.store.doc('work-1'); const r = d.items[id]; r.fields = { ...r.fields, [k]: 'S3cret-пароль' }; MS.store.put(d, r); }, [rom.id, secKey]);
  await A.evaluate(() => document.querySelector('[data-mode="table"]').click());
  await sleep(200);
  check('секрет в таблице скрыт', await A.evaluate(() => !document.querySelector('.coll-table').textContent.includes('S3cret') && /••••••/.test(document.querySelector('.coll-table').textContent)));
  const csv = await A.evaluate(() => { const ty = MS.schema.types()[0]; return MS.schema.collectionCsv(MS.store.doc('work-1'), ty); });
  check('CSV коллекции: заголовок, деньги с запятой, без секрета', /^\ufeff?Название;Контактное лицо;Почта;Стадия;Бюджет, ₽/.test(csv) && /250000,5/.test(csv) && !/S3cret/.test(csv) && !/Пароль/.test(csv), csv.split('\n')[0]);
  await A.evaluate(() => { const s = document.querySelector('#search'); s.value = 'S3cret'; s.dispatchEvent(new Event('input', { bubbles: true })); });
  await sleep(300);
  check('секрет не находится поиском', await A.evaluate(() => !document.querySelector('.rec-row')));
  await A.evaluate(() => { const s = document.querySelector('#search'); s.value = 'romashka'; s.dispatchEvent(new Event('input', { bubbles: true })); });
  await sleep(300);
  check('поиск находит запись по значению поля', await A.evaluate(() => [...document.querySelectorAll('.rec-row')].some((r) => /Ромашка/.test(r.textContent))));
  await A.evaluate(() => document.querySelector('.rec-row [data-act="coll-open"]').click());
  await sleep(400);
  const rev = await A.evaluate((k) => { const i = document.querySelector(`#tf-${k}`); const t0 = i.type; i.closest('.tf-row').querySelector('[data-tf-act="reveal"]').click(); return [t0, i.type]; }, secKey);
  check('секрет в окне: скрыт, «Показать» открывает', rev[0] === 'password' && rev[1] === 'text', JSON.stringify(rev));
  check('вне сейфа — предупреждение у секрета', await A.evaluate((k) => /сейфе/.test(document.querySelector(`.tf-row[data-key="${k}"] .tf-hint`).textContent), secKey));
  await A.keyboard.press('Escape');
  await sleep(300);
  await A.evaluate(() => { const s = document.querySelector('#search'); s.value = ''; s.dispatchEvent(new Event('input', { bubbles: true })); });
  await sleep(200);

  // ---- Тип с основой «Задача»: выбор типа в окне задачи, поля, чип в строке, доска по полю.
  const bugId = await A.evaluate(() => MS.schema.saveType(MS.schema.TYPE_TEMPLATES[3]).id);
  await A.evaluate(() => { const d = MS.store.doc('work-1'); MS.store.put(d, { id: 't-bug', type: 'task', listId: 'inbox', title: 'Падает вход', note: '', due: '', done: false, doneAt: 0, pinned: false, subs: [], order: 1 }); });
  await A.evaluate(() => document.querySelector('[data-view="tasks"]').click());
  await sleep(200);
  await A.evaluate(() => document.querySelector('.task[data-id="t-bug"] [data-act="open"]').click());
  await sleep(400);
  await A.select('#ts-kind', bugId);
  await sleep(200);
  const bugTy = await A.evaluate((id) => MS.schema.typeById(id), bugId);
  const imp = bugTy.defs.find((d) => d.label === 'Важность').key;
  check('у задачи выбран тип — появились поля', await A.evaluate((k) => !!document.querySelector(`#ts-tf .tf-row[data-key="${k}"]`), imp));
  await A.select(`#tf-${imp}`, 'Срочно');
  await sleep(150);
  await A.keyboard.press('Escape');
  await sleep(300);
  check('значение у задачи и чип в строке', await A.evaluate((k) => MS.store.doc('work-1').items['t-bug'].kind && MS.store.doc('work-1').items['t-bug'].fields[k] === 'Срочно' && /Срочно/.test(document.querySelector('.task[data-id="t-bug"] .t-meta').textContent), imp));
  await A.evaluate((id) => { MS.cfg.collType = id; MS.store.saveCfg(); document.querySelector('[data-view="coll"]').click(); }, bugId);
  await sleep(250);
  check('коллекция «Ошибки» показывает задачу', await A.evaluate(() => [...document.querySelectorAll('[data-act="coll-open"]')].some((b) => /Падает вход/.test(b.textContent))));
  await A.click('[data-act="coll-add"]');
  await sleep(500);
  const newBug = await A.evaluate((id) => Object.values(MS.store.doc('work-1').items).find((t) => t.type === 'task' && t.kind === id && t.id !== 't-bug'), bugId);
  check('«Новая задача» в коллекции — задача этого типа в первом списке', !!newBug && newBug.listId === 'inbox', JSON.stringify(newBug && { kind: newBug.kind, list: newBug.listId }));
  await A.keyboard.press('Escape');
  await sleep(300);

  // ---- Тип с основой «Заметка»: новая заметка этого типа, поля сохраняются.
  const meetId = await A.evaluate(() => MS.schema.saveType(MS.schema.TYPE_TEMPLATES[4]).id);
  await A.evaluate((id) => { MS.cfg.collType = id; MS.store.saveCfg(); document.querySelector('[data-view="coll"]').click(); }, meetId);
  await sleep(250);
  await A.click('[data-act="coll-add"]');
  await sleep(400);
  const who = await A.evaluate((id) => MS.schema.typeById(id).defs.find((d) => d.label === 'Участники').key, meetId);
  await A.type('#ns-title', 'Планёрка');
  await A.type(`#tf-${who}`, 'Ира, Олег');
  await sleep(150);
  await A.keyboard.press('Escape');
  await sleep(300);
  check('заметка своего типа с полями', await A.evaluate(([id, k]) => MS.store.items(MS.store.doc('work-1'), 'note').some((n) => n.kind === id && n.title === 'Планёрка' && n.fields && n.fields[k] === 'Ира, Олег'), [meetId, who]));

  // ---- Поле-связь: запись ссылается на задачу; в таблице — кнопка, открывает задачу.
  await A.evaluate(() => {
    const ty = MS.schema.types().find((t) => t.name === 'Клиенты');
    MS.schema.saveType({ ...ty, defs: [...ty.defs, { key: 'frel', label: 'Задача', kind: 'relation' }] });
    const d = MS.store.doc('work-1'); const r = MS.store.items(d, 'record').find((x) => x.title === 'Кафе Липа');
    r.fields = { ...r.fields, frel: 't-bug' }; MS.store.put(d, r);
    MS.cfg.collType = ty.id; MS.store.saveCfg();
    document.querySelector('[data-view="coll"]').click();
  });
  await sleep(250);
  await A.evaluate(() => document.querySelector('[data-mode="table"]').click());
  await sleep(200);
  check('связь показывает название задачи', await A.evaluate(() => [...document.querySelectorAll('.tf-rel')].some((b) => b.textContent === 'Падает вход')));
  await A.evaluate(() => [...document.querySelectorAll('.tf-rel')].find((b) => b.textContent === 'Падает вход').click());
  await sleep(400);
  check('нажатие на связь открывает задачу', await A.evaluate(() => (document.querySelector('#ts-title') || {}).value === 'Падает вход'));
  await A.keyboard.press('Escape');
  await sleep(300);

  // ---- Оценка, флажок, несколько из списка и картинка — через окно записи.
  const bk = await A.evaluate(() => {
    const t = MS.schema.saveType({ name: 'Книги', base: 'record', defs: [
      { key: 'fr', label: 'Оценка', kind: 'rating' }, { key: 'fc', label: 'Прочитана', kind: 'checkbox' },
      { key: 'fm', label: 'Жанры', kind: 'multiselect', options: ['Роман', 'Фантастика', 'История'] }, { key: 'fi', label: 'Обложка', kind: 'image' }] });
    const d = MS.store.doc('work-1');
    MS.store.put(d, { ...MS.schema.blank(t), id: 'book1', title: 'Пикник на обочине' });
    MS.cfg.collType = t.id; MS.store.saveCfg();
    document.querySelector('[data-view="coll"]').click();
    return t.id;
  });
  await sleep(250);
  await A.evaluate(() => document.querySelector('[data-id="book1"] [data-act="coll-open"]').click());
  await sleep(400);
  await A.click('#tf-fr').catch(() => {});
  await A.evaluate(() => document.querySelector('.tf-row[data-key="fr"] [data-star="4"]').click());
  await A.evaluate(() => document.querySelector('#tf-fc').click());
  await A.evaluate(() => [...document.querySelectorAll('.tf-row[data-key="fm"] .tf-chip')].find((l) => /Фантастика/.test(l.textContent)).querySelector('input').click());
  const png = require('path').join(__dirname, '..', 'themes', 'ocean', 'plate-board.webp'); // любая настоящая картинка
  const file = await A.$('.tf-row[data-key="fi"] [data-tf-file]');
  await file.uploadFile(png);
  await sleep(1200);
  const book = await A.evaluate(() => MS.store.doc('work-1').items.book1.fields || {});
  check('оценка, флажок и жанры из окна', book.fr === 4 && book.fc === true && JSON.stringify(book.fm) === '["Фантастика"]', JSON.stringify(book));
  check('картинка загружена в репозиторий и стоит в поле', /^img:[\w-]+$/.test(book.fi || '') && [...repo.keys()].some((k) => k === `images/work-1/${book.fi.slice(4)}.jpg`), String(book.fi));
  await A.evaluate(() => document.querySelector('.tf-row[data-key="fr"] [data-star="4"]').click());
  await sleep(150);
  check('повторное нажатие на ту же звезду снимает оценку', await A.evaluate(() => !('fr' in (MS.store.doc('work-1').items.book1.fields || {}))));
  await A.keyboard.press('Escape');
  await sleep(300);
  await A.evaluate(() => document.querySelector('[data-mode="cards"]').click());
  await sleep(1200);
  check('обложка карточки из поля-картинки загружена', await A.evaluate(() => { const i = document.querySelector('[data-id="book1"] .ccard-cover'); return !!i && i.src.startsWith('blob:'); }));
  await A.screenshot({ path: __dirname + '/out/stage4-cards.png' });

  // ---- Теги из значения поля: запись видна в «Тегах».
  await A.evaluate(() => { const d = MS.store.doc('work-1'); const ty = MS.schema.types().find((t) => t.name === 'Клиенты'); const k = ty.defs.find((x) => x.label === 'Контактное лицо').key; const r = MS.store.items(d, 'record').find((x) => x.title === 'ИП Смирнов'); r.fields = { ...r.fields, [k]: 'Пётр #вип' }; MS.store.put(d, r); });
  await A.evaluate(() => document.querySelector('[data-view="tags"]').click());
  await sleep(200);
  await A.evaluate(() => document.querySelector('[data-tag="вип"]').click());
  await sleep(200);
  check('тег из поля: запись в «Тегах»', await A.evaluate(() => [...document.querySelectorAll('.rec-row')].some((r) => /ИП Смирнов/.test(r.textContent))));

  // ---- Корзина: удалённая запись лежит как «Запись» и возвращается.
  await A.evaluate(() => { const d = MS.store.doc('work-1'); const r = MS.store.items(d, 'record').find((x) => x.title === 'Без бюджета'); MS.store.remove(d, r.id); });
  await A.evaluate(() => document.querySelector('[data-view="trash"]').click());
  await sleep(200);
  check('удалённая запись в корзине', await A.evaluate(() => [...document.querySelectorAll('.trash li')].some((li) => /Без бюджета/.test(li.textContent) && /Запись/.test(li.textContent))));
  await A.evaluate(() => [...document.querySelectorAll('.trash li')].find((li) => /Без бюджета/.test(li.textContent)).querySelector('[data-act="trash-back"]').click());
  await sleep(200);
  check('запись возвращена из корзины', await A.evaluate(() => MS.store.items(MS.store.doc('work-1'), 'record').some((x) => x.title === 'Без бюджета')));

  // ---- Архив и удаление типа: тип с записями — только в архив, пустой — удаляется.
  const archOk = await A.evaluate(() => {
    const X = MS.schema, ty = X.types().find((t) => t.name === 'Клиенты');
    const canDel = X.removeType(ty.id);
    X.archiveType(ty.id, true);
    const hidden = !X.types().some((t) => t.id === ty.id) && X.types({ all: true }).some((t) => t.id === ty.id && t.archived);
    X.archiveType(ty.id, false);
    const empty = X.saveType({ name: 'Пустой', base: 'record', defs: [] });
    return { canDel, hidden, delEmpty: X.removeType(empty.id) && !X.typeById(empty.id) };
  });
  check('тип с записями не удаляется, а уходит в архив', archOk.canDel === false && archOk.hidden, JSON.stringify(archOk));
  check('пустой тип удаляется', archOk.delEmpty);

  // ---- Синхронизация: типы (settings.json) и записи с полями приходят на второе устройство.
  check('синхронизация A', (await sync(A)) === 'ok');
  const B = await mk();
  check('синхронизация B', (await sync(B)) === 'ok');
  const onB = await B.evaluate(() => {
    const ty = MS.schema.types().find((t) => t.name === 'Клиенты');
    const r = ty && MS.store.items(MS.store.doc('work-1'), 'record').find((x) => x.title === 'ООО Ромашка');
    return { ty: !!ty, defs: ty ? ty.defs.length : 0, budget: r && ty ? r.fields[ty.defs.find((d) => d.label === 'Бюджет').key] : null, types: MS.schema.types().length };
  });
  check('на втором устройстве те же типы и записи с полями', onB.ty && onB.defs === 6 && onB.budget === 250000.5 && onB.types === 4, JSON.stringify(onB));
  // B правит только название записи (как старая версия: запись целиком) — поля не теряются при слиянии.
  await B.evaluate(() => { const d = MS.store.doc('work-1'); const r = MS.store.items(d, 'record').find((x) => x.title === 'ООО Ромашка'); MS.store.put(d, { ...r, title: 'ООО «Ромашка»' }); });
  await sync(B); await sync(A);
  check('правка названия на другом устройстве не теряет поля', await A.evaluate(() => { const r = MS.store.items(MS.store.doc('work-1'), 'record').find((x) => x.title === 'ООО «Ромашка»'); return !!r && Object.keys(r.fields).length >= 4; }));

  check('ошибок в консоли нет', errs.length === 0, errs.join(' ; '));
  console.log(res.join('\n'));
  await browser.close();
})().catch((e) => { console.log(res.join('\n')); console.error('CRASH', e.message); process.exit(1); });
