// Этап 5 «Расходы»: быстрый ввод «-500 кофе #еда», готовый тип «Расходы», экран по месяцам и категориям,
// подписки со списаниями без повторов (и между устройствами), CSV, «Все спейсы», защита основных полей типа.
const puppeteer = require('puppeteer-core');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const res = [];
const check = (n, ok, x = '') => res.push((ok ? 'PASS  ' : 'FAIL  ') + n + '  ' + x);

// Имитация GitHub (как в test27.js).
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
  const text = (sel) => A.evaluate((s) => { const el = document.querySelector(s); return el ? el.textContent.replace(/\s+/g, ' ').trim() : null; }, sel);

  // ---- Разбор строки.
  const pure = await A.evaluate(() => {
    const M = MS.money, T = '2026-12-08';
    const p = (s) => { const r = M.parse(s, T); return r.error ? 'ERR' : [r.amount, r.title, r.cat, r.date].join('|'); };
    return {
      basic: p('-500 кофе #еда'),
      thousands: p('-1 200,50 такси вчера #транспорт'),
      tail: p('обед 350 #еда 05.12'),
      kilo: p('-1.5к билеты'),
      cur: p('-500р кофе'),
      past: p('-300 подарок 20.12'),
      year: p('-300 подарок 20.12.2026'),
      tags: p('-90 хлеб #еда #дача'),
      onlySum: p('-700'),
      noSum: p('кофе'), plus: (() => { const r = M.parse('+5000 зарплата', T); return r.error ? 'ERR' : (r.inc ? 'inc' : '') + r.amount; })(), zero: p('-0 воздух'), badDate: p('-500 кофе 31.02'),
      adv: [M.advance('2026-01-31', 'month', 31), M.advance('2026-02-28', 'month', 31), M.advance('2024-02-29', 'year', 29), M.advance('2026-12-29', 'week')],
      week: Math.round(M.perMonth({ period: 'week', amount: 120 }) * 100) / 100,
    };
  });
  check('«-500 кофе #еда»', pure.basic === '500|кофе|еда|2026-12-08', pure.basic);
  check('тысячи, копейки, «вчера»', pure.thousands === '1200.5|такси|транспорт|2026-12-07', pure.thousands);
  check('сумма в конце, дата 05.12', pure.tail === '350|обед|еда|2026-12-05', pure.tail);
  check('«1.5к» — 1500, «500р»', pure.kilo === '1500|билеты||2026-12-08' && pure.cur === '500|кофе||2026-12-08', pure.kilo + ' ' + pure.cur);
  check('дата без года — прошедшая', pure.past === '300|подарок||2025-12-20' && pure.year === '300|подарок||2026-12-20', pure.past + ' ' + pure.year);
  check('первый тег — категория, остальные в названии', pure.tags === '90|хлеб #дача|еда|2026-12-08', pure.tags);
  check('только сумма', pure.onlySum === '700|||2026-12-08', pure.onlySum);
  check('без суммы, ноль, 31.02 — ошибка; «+» — доход (этап 14)', pure.noSum === 'ERR' && pure.zero === 'ERR' && pure.plus === 'inc5000' && pure.badDate === 'ERR', JSON.stringify([pure.noSum, pure.zero, pure.plus, pure.badDate]));
  check('следующее списание: конец месяца, 29 февраля, неделя', pure.adv.join(',') === '2026-02-28,2026-03-31,2025-02-28,2027-01-05', pure.adv.join(','));
  check('неделя в месяц — 52/12', pure.week === 520, String(pure.week));

  // ---- Экран «Расходы»: пустой, затем первый расход строкой.
  check('раздел «Расходы» в меню', await A.evaluate(() => !!document.querySelector('.views [data-view="money"]')));
  await A.evaluate(() => document.querySelector('.views [data-view="money"]').click());
  await sleep(250);
  check('пустой экран с подсказкой', /Записей пока нет/.test(await text('.money-list')) && await A.evaluate(() => !MS.schema.typeById('ty-expense')));
  const T = await A.evaluate(() => {
    const d = new Date(), pad = (n) => String(n).padStart(2, '0');
    const iso = (x) => `${x.getFullYear()}-${pad(x.getMonth() + 1)}-${pad(x.getDate())}`;
    const prev = new Date(d.getFullYear(), d.getMonth() - 1, 5);
    return { today: iso(d), ym: iso(d).slice(0, 7), prevYm: iso(prev).slice(0, 7), prevDdmm: `05.${pad(prev.getMonth() + 1)}`, first2: iso(new Date(d.getFullYear(), d.getMonth() - 2, 1)), prevName: MS.money.monthName(iso(prev).slice(0, 7)) };
  });
  const addLine = async (s) => { await A.click('[data-money-add] input'); await A.type('[data-money-add] input', s); await A.keyboard.press('Enter'); await sleep(250); };
  await addLine('-350 кофе #еда');
  const first = await A.evaluate(() => {
    const ty = MS.schema.typeById('ty-expense');
    const ex = MS.store.items(MS.store.doc('work-1'), 'record').find((x) => x.kind === 'ty-expense');
    return { ty: ty && ty.name, keys: ty && ty.defs.map((d) => d.key + ':' + d.kind).join(','), ex: ex && [ex.title, ex.fields.amount, ex.fields.cat].join('|'), focus: document.activeElement === document.querySelector('[data-money-add] input'), val: document.querySelector('[data-money-add] input').value };
  });
  check('первый расход создаёт тип «Расходы»', first.ty === 'Расходы' && first.keys === 'amount:money,date:date,cat:select', JSON.stringify(first));
  check('расход записан: кофе, 350, Еда', first.ex === 'кофе|350|Еда', first.ex);
  check('строка очищена, фокус в ней', first.focus && first.val === '', JSON.stringify(first));
  check('итог месяца 350 ₽', /^350 ₽$/.test(await text('.ms-total')), await text('.ms-total'));

  await addLine('-1 200,50 такси #транспорт');
  await addLine('-120 кофе');
  await addLine('-800 латте #кофейни');
  const cats = await A.evaluate(() => {
    const ex = MS.store.items(MS.store.doc('work-1'), 'record').filter((x) => x.kind === 'ty-expense');
    return { coffee: ex.filter((x) => x.title === 'кофе').map((x) => x.fields.cat).join(','), opts: MS.money.cats().slice(-1)[0], rows: [...document.querySelectorAll('.mc-row .mc-name')].map((x) => x.textContent) };
  });
  check('категория угадана по прошлому «кофе»', cats.coffee === 'Еда,Еда', cats.coffee);
  check('новая категория «Кофейни» добавлена в тип', cats.opts === 'Кофейни', cats.opts);
  check('категории по убыванию суммы', cats.rows.join(',') === 'Транспорт,Кофейни,Еда', cats.rows.join(','));
  check('итог 2 470,5 ₽, 4 траты', /2 470,5 ₽/.test(await text('.ms-total')) && /4 траты/.test(await text('.ms-sub')), (await text('.ms-total')) + ' / ' + (await text('.ms-sub')));
  // Фильтр по категории.
  await A.evaluate(() => [...document.querySelectorAll('.mc-row')].find((b) => /Еда/.test(b.textContent)).click());
  await sleep(150);
  const filt = await A.evaluate(() => ({ rows: document.querySelectorAll('.mx-row').length, chip: !!document.querySelector('.mc-clear'), on: document.querySelector('.mc-row.on .mc-name').textContent }));
  check('фильтр «Еда»: две траты', filt.rows === 2 && filt.chip && filt.on === 'Еда', JSON.stringify(filt));
  await A.click('.mc-clear');
  await sleep(150);
  check('фильтр снят', await A.evaluate(() => document.querySelectorAll('.mx-row').length === 4 && !document.querySelector('.mc-row.on')));

  // Расход прошлого месяца: экран переходит на тот месяц.
  await addLine(`-1000 подарок ${T.prevDdmm} #подарки`);
  check('расход с датой прошлого месяца — экран на том месяце', (await text('#money-month')) === T.prevName && /1 000 ₽/.test(await text('.ms-total')), await text('#money-month'));
  const nav = await A.evaluate(() => {
    const next = document.querySelector('[data-act="money-m"][aria-label="Следующий месяц"]');
    next.click();
    return { month: document.querySelector('#money-month').textContent, nextDisabled: document.querySelector('[data-act="money-m"][aria-label="Следующий месяц"]').disabled, bars: document.querySelectorAll('.ms-bar').length, on: document.querySelector('.ms-bar.on .ms-mon').textContent };
  });
  check('вперёд к текущему месяцу, дальше нельзя', nav.month === MS_month(T.ym) && nav.nextDisabled && nav.bars === 6, JSON.stringify(nav));
  check('сравнение с прошлым месяцем', /1 000 ₽/.test(await text('.ms-sub')) && /\+147%/.test(await text('.ms-sub')), await text('.ms-sub'));

  // ---- Строка новой задачи: «-450 обед #еда» — расход, обычный текст — задача.
  await A.click('.views [data-view="tasks"]');
  await sleep(200);
  const before = await A.evaluate(() => MS.store.items(MS.store.doc('work-1'), 'task').length);
  await A.click('form.add[data-add] input');
  await A.type('form.add[data-add] input', '-450 обед #еда');
  await A.keyboard.press('Enter');
  await sleep(250);
  await A.type('form.add[data-add] input', 'купить хлеб');
  await A.keyboard.press('Enter');
  await sleep(250);
  const quick = await A.evaluate(() => ({
    tasks: MS.store.items(MS.store.doc('work-1'), 'task').map((t) => t.title),
    ex: MS.store.items(MS.store.doc('work-1'), 'record').some((x) => x.kind === 'ty-expense' && x.title === 'обед' && x.fields.amount === 450),
  }));
  check('«-450 обед #еда» в строке задачи стал расходом', quick.ex && !quick.tasks.some((t) => /обед/.test(t)), JSON.stringify(quick));
  check('обычный текст остаётся задачей', quick.tasks.length === before + 1 && quick.tasks.includes('купить хлеб'));

  // ---- Подписка: окно, списания с прошлых месяцев, без повторов.
  await A.evaluate(() => document.querySelector('.views [data-view="money"]').click());
  await sleep(200);
  await A.click('[data-act="sub-add"]');
  await sleep(350);
  await A.type('#sub-form [name="title"]', 'Музыка');
  await A.type('#sub-form [name="amount"]', '299');
  await A.evaluate((d) => { const i = document.querySelector('#sub-form [name="next"]'); i.value = d; }, T.first2);
  await A.click('#sub-form .btn.primary');
  await sleep(350);
  const sub = await A.evaluate(() => {
    const d = MS.store.doc('work-1');
    const s = MS.money.subsOf(d)[0];
    const ch = MS.store.items(d, 'record').filter((x) => x.sub === s.id).map((x) => x.fields.date).sort();
    return { s: s && [s.title, s.amount, s.period, s.cat].join('|'), next: s.next, ch, row: document.querySelector('.sub-row') && document.querySelector('.sub-row').textContent.replace(/\s+/g, ' ').trim() };
  });
  check('подписка сохранена (категория «Подписки»)', sub.s === 'Музыка|299|month|Подписки', sub.s);
  check('три списания: 1-е число за три месяца', sub.ch.length === 3 && sub.ch[0] === T.first2, sub.ch.join(','));
  check('следующее списание — 1-е число следующего месяца', sub.next === MS_next(T.ym), sub.next);
  check('строка подписки: сумма, период, дата', /299 ₽ в месяц/.test(sub.row) && /следующее/.test(sub.row), sub.row);
  check('у списания значок подписки', await A.evaluate(() => [...document.querySelectorAll('.mx-row')].some((r) => /Музыка/.test(r.textContent) && r.querySelector('.mx-sub'))));
  const again = await A.evaluate((T) => {
    const d = MS.store.doc('work-1'), M = MS.money, s = M.subsOf(d)[0];
    const n1 = M.chargeAll(T.today);
    // Удалённое списание не возвращается, даже если дату подписки вернуть назад.
    const one = MS.store.items(d, 'record').find((x) => x.sub === s.id && x.fields.date === T.first2);
    MS.store.remove(d, one.id);
    MS.store.put(d, { ...d.items[s.id], next: T.first2 });
    const n2 = M.chargeDue(d, T.today);
    return { n1, n2, left: MS.store.items(d, 'record').filter((x) => x.sub === s.id).length, next: M.subsOf(d)[0].next };
  }, T);
  check('повторный запуск списаний ничего не добавляет', again.n1 === 0 && again.n2 === 0 && again.left === 2, JSON.stringify(again));
  // Пауза: списаний нет; при возобновлении пропущенное не списывается.
  const pause = await A.evaluate((T) => {
    const d = MS.store.doc('work-1'), M = MS.money, s = M.subsOf(d)[0];
    M.pauseSub(d, s.id, true, T.today);
    MS.store.put(d, { ...d.items[s.id], next: '2020-01-01' });
    const n = M.chargeDue(d, T.today);
    M.pauseSub(d, s.id, false, T.today);
    const after = M.subsOf(d)[0];
    return { n, next: after.next, paused: !!after.paused, made: M.chargeDue(d, T.today) };
  }, T);
  check('на паузе не списывается, после паузы — без долгов', pause.n === 0 && !pause.paused && pause.next >= T.today && pause.made <= 1, JSON.stringify(pause));
  await A.evaluate(() => { MS.money.saveSub(MS.store.doc('work-1'), { ...MS.money.subsOf(MS.store.doc('work-1'))[0], next: MS.money.advance(new Date().toISOString().slice(0, 10), 'month', 1) }); });

  // ---- CSV.
  const csv = await A.evaluate((T) => {
    const rows = MS.money.expensesOf(MS.store.doc('work-1')).map((it) => ({ it, space: 'work-1' })).filter((r) => MS.money.ym(MS.money.dateOf(r.it)) === T.ym);
    return MS.money.csv(rows, () => 'Работа 1');
  }, T);
  const lines = csv.replace(/^\uFEFF/, '').trim().split('\r\n');
  check('CSV: заголовок', lines[0] === 'Дата;Спейс;Вид;Сумма;Валюта;Курс;Сумма, RUB;Категория;Описание;Подписка', lines[0]);
  check('CSV: копейки с запятой, подписка отмечена', lines.some((l) => /;Работа 1;Расход;1200,5;RUB;;1200,5;Транспорт;такси;$/.test(l)) && lines.some((l) => /;299;RUB;;299;Подписки;Музыка;да$/.test(l)), lines.slice(1).join(' | '));

  // ---- «Все спейсы»: расход другого спейса виден, по нажатию — переход в его спейс.
  await A.evaluate((T) => MS.money.add(MS.store.doc('personal'), { amount: 5000, title: 'стрижка', cat: 'Здоровье', date: T.today }), T);
  await A.click('[data-act="money-scope"][data-all="1"]');
  await sleep(200);
  const all = await A.evaluate(() => ({ cfg: MS.cfg.moneyAll, row: [...document.querySelectorAll('.mx-row')].find((r) => /стрижка/.test(r.textContent)), total: document.querySelector('.ms-total').textContent }));
  check('«Все спейсы»: видна трата из «Личного» с названием спейса', all.cfg === true && await A.evaluate(() => { const r = [...document.querySelectorAll('.mx-row')].find((x) => /стрижка/.test(x.textContent)); return !!r && /Личное/.test(r.textContent); }), JSON.stringify(all.total));
  await A.evaluate(() => [...document.querySelectorAll('.mx-row')].find((x) => /стрижка/.test(x.textContent)).querySelector('[data-act="money-open"]').click());
  await sleep(400);
  check('нажатие открывает расход в его спейсе', await A.evaluate(() => MS.cfg.space === 'personal' && document.querySelector('#rs-title') && document.querySelector('#rs-title').value === 'стрижка'));
  await A.keyboard.press('Escape');
  await sleep(250);
  await A.click('[data-act="money-scope"][data-all="0"]');
  await sleep(150);
  check('«Этот спейс»: только «Личное»', await A.evaluate(() => !('moneyAll' in MS.cfg) && document.querySelectorAll('.mx-row').length === 1));
  await A.click('.spaces [data-space="work-1"], [data-space="work-1"]');
  await sleep(200);

  // ---- Тип «Расходы»: основные поля нельзя убрать, ensureType их возвращает; тип виден в «Коллекциях».
  const lock = await A.evaluate(() => {
    const X = MS.schema, ty = X.typeById('ty-expense');
    X.saveType({ ...ty, defs: ty.defs.filter((d) => d.key !== 'date').map((d) => (d.key === 'amount' ? { ...d, kind: 'text' } : d)) });
    const broken = X.typeById('ty-expense').defs.map((d) => d.key + ':' + d.kind).join(',');
    MS.money.ensureType();
    return { broken, fixed: X.typeById('ty-expense').defs.map((d) => d.key + ':' + d.kind).sort().join(',') };
  });
  check('ensureType возвращает сумму и дату', lock.fixed === 'amount:money,cat:select,date:date', JSON.stringify(lock));
  await A.evaluate(() => document.querySelector('.views [data-view="coll"]').click());
  await sleep(200);
  await A.evaluate(() => [...document.querySelectorAll('.coll-tab')].find((b) => /Расходы/.test(b.textContent)).click());
  await sleep(200);
  check('«Расходы» — вкладка в «Коллекциях» с итогом суммы', await A.evaluate(() => /Итого/.test(document.querySelector('.coll-table tfoot').textContent) && /₽/.test(document.querySelector('.coll-table tfoot').textContent)));
  await A.click('[data-act="coll-edit-type"]');
  await sleep(350);
  const tsh = await A.evaluate(() => {
    const rows = [...document.querySelectorAll('.tf-def')];
    const row = (lbl) => rows.find((r) => r.querySelector('.tfd-label').value === lbl);
    return ['Сумма', 'Дата', 'Категория'].map((l) => { const r = row(l); return r && r.querySelector('.tfd-kind').disabled && r.querySelector('[data-tfd="del"]').disabled; });
  });
  check('в окне типа сумма, дата и категория не убираются', tsh.every(Boolean), JSON.stringify(tsh));
  await A.keyboard.press('Escape');
  await sleep(250);

  // ---- Палитра: «Записать расход».
  await A.keyboard.down('Control'); await A.keyboard.press('k'); await A.keyboard.up('Control');
  await sleep(200);
  await A.type('#pal-q', 'записать расход');
  await sleep(150);
  await A.keyboard.press('Enter');
  await sleep(350);
  check('палитра: «Записать расход» — экран и фокус в строке', await A.evaluate(() => document.activeElement === document.querySelector('[data-money-add] input')));

  // ---- Синхронизация: второе устройство видит расходы и подписку, своих повторных списаний не делает.
  check('синхронизация A', (await sync(A)) === 'ok');
  const B = await mk();
  check('синхронизация B', (await sync(B)) === 'ok');
  const onB = await B.evaluate((T) => {
    const d = MS.store.doc('work-1'), M = MS.money;
    return { ex: M.expensesOf(d).length, subs: M.subsOf(d).length, made: M.chargeAll(T.today), cats: M.cats().includes('Кофейни') };
  }, T);
  const onA = await A.evaluate(() => MS.money.expensesOf(MS.store.doc('work-1')).length);
  check('на B те же расходы, подписка и категории; повторов нет', onB.ex === onA && onB.subs === 1 && onB.made === 0 && onB.cats, JSON.stringify({ onB, onA }));
  // Оба устройства списывают один и тот же будущий день до синхронизации — запись всё равно одна.
  const far = await A.evaluate(() => MS.money.advance(MS.money.subsOf(MS.store.doc('work-1'))[0].next, 'month', 1));
  const nA = await A.evaluate((f) => MS.money.chargeDue(MS.store.doc('work-1'), f), far);
  const nB = await B.evaluate((f) => MS.money.chargeDue(MS.store.doc('work-1'), f), far);
  await sync(A); await sync(B); await sync(A);
  const both = await Promise.all([A, B].map((p) => p.evaluate(() => { const d = MS.store.doc('work-1'); const s = MS.money.subsOf(d)[0]; return [MS.store.items(d, 'record').filter((x) => x.sub === s.id).length, s.next].join('|'); })));
  check('одно списание на двух устройствах не удваивается', nA === 2 && nB === 2 && both[0] === both[1], JSON.stringify({ nA, nB, both }));

  check('ошибок в консоли нет', errs.length === 0, errs.join(' ; '));
  console.log(res.join('\n'));
  await browser.close();

  function MS_month(ym) { return ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'][+ym.slice(5) - 1] + ' ' + ym.slice(0, 4); }
  function MS_next(ym) { const [y, m] = ym.split('-').map(Number); const d = new Date(y, m, 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`; }
})().catch((e) => { console.log(res.join('\n')); console.error('CRASH', e.message); process.exit(1); });
