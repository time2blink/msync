// Этап 1 «Быстрые победы»: таблицы в заметках, CSV, вид и плотность списков,
// скрытие разделов, заметный индикатор учёта времени.
const puppeteer = require('puppeteer-core');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const res = [];
const check = (n, ok, x = '') => res.push((ok ? 'PASS  ' : 'FAIL  ') + n + '  ' + x);

(async () => {
  const browser = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new' });
  const errs = [];
  const page = await (await browser.createBrowserContext()).newPage();
  page.on('pageerror', (e) => errs.push(String(e)));
  await page.setViewport({ width: 1280, height: 900 });
  await page.goto('http://127.0.0.1:8765/');
  await sleep(400);

  // ---- Таблица в Markdown: разметка, выравнивание, \| в ячейке, оформление внутри ячеек.
  const md = await page.evaluate(() => {
    const F = MS.features;
    const src = '| Что | Сумма | Когда |\n|:---|---:|:-:|\n| **Кофе** | 500 | 01.12 |\n| Чай \\| сахар | 120 |  |\n\nПосле';
    const box = document.createElement('div');
    box.innerHTML = F.mdToHtml(src);
    const t = box.querySelector('.md-table table');
    return {
      table: !!t,
      th: t ? [...t.querySelectorAll('th')].map((x) => x.textContent) : [],
      rows: t ? t.querySelectorAll('tbody tr').length : 0,
      right: t ? t.querySelector('th:nth-child(2)').className : '',
      center: t ? t.querySelector('td:nth-child(3)').className : '',
      bold: t ? !!t.querySelector('tbody strong, tbody b') : false,
      pipe: t ? t.querySelector('tbody tr:nth-child(2) td').textContent : '',
      after: /После/.test(box.querySelector('.md-table').nextElementSibling?.textContent || ''),
      // Без строки-разделителя это не таблица; разное число колонок — тоже нет.
      noSep: !/<table/.test(F.mdToHtml('a | b\nc | d')),
      badCols: !/<table/.test(F.mdToHtml('| a | b |\n| --- |\n| c | d |')),
      text: F.mdToText(src),
    };
  });
  check('таблица из Markdown', md.table && md.th.join(',') === 'Что,Сумма,Когда' && md.rows === 2, JSON.stringify(md.th) + ' rows=' + md.rows);
  check('выравнивание колонок', /al-r/.test(md.right) && /al-c/.test(md.center), md.right + ' / ' + md.center);
  check('оформление и \\| в ячейках', md.bold && md.pipe === 'Чай | сахар', md.pipe);
  check('текст после таблицы — отдельный абзац', md.after);
  check('без разделителя или с разным числом колонок — не таблица', md.noSep && md.badCols);
  check('превью: «ячейка · ячейка» построчно', /^Что · Сумма · Когда$/m.test(md.text) && /^Кофе · 500 · 01\.12$/m.test(md.text) && !/---/.test(md.text), JSON.stringify(md.text));

  // ---- Кнопка «Таблица»: заготовка и превращение строк с табуляцией.
  const ed = await page.evaluate(async () => {
    const { mdEdit } = await import('/js/ui/md-edit.js');
    const apply = (v, s, e) => { const r = mdEdit('table', v, s, e); return { v: v.slice(0, r.from) + r.text + v.slice(r.to), sel: r.sel }; };
    const empty = apply('', 0, 0);
    const after = apply('Список покупок', 5, 5);
    const tsv = 'Имя\tСумма\nКофе\t500\nЧай|сахар\t120';
    const conv = apply(tsv, 0, tsv.length);
    return { empty, after, conv, selText: empty.v.slice(empty.sel[0], empty.sel[1]) };
  });
  check('заготовка таблицы, «Колонка 1» выделена', /^\| Колонка 1 \| Колонка 2 \| Колонка 3 \|\n\| --- \| --- \| --- \|\n/.test(ed.empty.v) && ed.selText === 'Колонка 1', JSON.stringify(ed.empty));
  check('заготовка встаёт под строкой, отбитой пустой строкой', ed.after.v.startsWith('Список покупок\n\n| Колонка 1'), JSON.stringify(ed.after.v));
  check('строки с табуляцией → таблица', ed.conv.v === '| Имя | Сумма |\n| --- | --- |\n| Кофе | 500 |\n| Чай\\|сахар | 120 |', JSON.stringify(ed.conv.v));

  // ---- CSV: BOM, «;», кавычки, защита от формул, десятичная запятая у часов.
  const csv = await page.evaluate(() => {
    const d = MS.store.doc('work-1');
    MS.store.put(d, { id: 'c1', type: 'task', listId: 'inbox', title: 'Купить; молоко "2"', note: 'строка 1\nстрока 2', due: '2026-12-20', done: false, doneAt: 0, pinned: false, subs: [{ t: 'a', d: true }, { t: 'b', d: false }], order: 1 });
    MS.store.put(d, { id: 'c2', type: 'task', listId: 'inbox', title: '=SUM(A1)', note: '', due: '', done: true, doneAt: Date.parse('2026-12-01T10:00:00'), pinned: false, subs: [], order: 2 });
    MS.store.put(d, { id: 'tm1', type: 'time', date: '2026-12-05', minutes: 90 });
    const tasks = MS.features.tasksCsv(d);
    const time = MS.features.timeCsv([d]);
    return { tasks, time };
  });
  const tl = csv.tasks.split('\r\n');
  check('CSV задач: BOM и шапка', csv.tasks.charCodeAt(0) === 0xfeff && tl[0].replace('\ufeff', '').startsWith('Название;Список;Статус;Срок'), JSON.stringify(tl[0]));
  check('CSV задач: кавычки и перевод строки внутри ячейки', csv.tasks.includes('"Купить; молоко ""2"""') && csv.tasks.includes('"строка 1\nстрока 2"'));
  check('CSV задач: формулы не выполняются', csv.tasks.includes("'=SUM(A1)") && !/;=SUM/.test(csv.tasks));
  const minus = await page.evaluate(() => MS.features.toCsv([['-купить', '-5', '-1,5', '+7']]));
  check('CSV: «-текст» остаётся текстом, отрицательные числа — числами', minus === "﻿'-купить;-5;-1,5;'+7\r\n", JSON.stringify(minus));
  check('CSV задач: шаги 1/2', /;1\/2;/.test(csv.tasks));
  check('CSV времени: часы с запятой', /2026-12-05;Работа 1;90;1,5/.test(csv.time), JSON.stringify(csv.time));

  // ---- Вид списка: меню у списка, нумерация, маркеры.
  await page.evaluate(() => { document.querySelector('[data-view="tasks"]').click(); });
  await sleep(200);
  const openListView = async () => {
    await page.evaluate(() => document.querySelector('.list [data-act="list-view"]').click());
    await sleep(150);
  };
  const pick = (label) => page.evaluate((label) => {
    const b = [...document.querySelectorAll('#ctx .ctx-item')].find((x) => x.textContent.replace('✓ ', '') === label);
    if (b) b.click();
    return !!b;
  }, label);
  await page.evaluate(() => MS.store.put(MS.store.doc('work-1'), { id: 'c0', type: 'task', listId: 'inbox', title: 'Ещё одна', note: '', due: '', done: false, doneAt: 0, pinned: false, subs: [], order: 0 }));
  await openListView();
  const menu = await page.evaluate(() => [...document.querySelectorAll('#ctx .ctx-item')].map((x) => x.textContent));
  check('меню «Вид списка»: стили и плотность', menu.includes('✓ Чек-лист') && menu.includes('Нумерованный') && menu.includes('Маркеры') && menu.includes('✓ Плотность как в настройках'), JSON.stringify(menu));
  await pick('Нумерованный');
  await sleep(200);
  const num = await page.evaluate(() => ({
    cls: document.querySelector('.list .tasks').className,
    ns: [...document.querySelectorAll('.list .task .check .n')].map((x) => x.textContent),
    saved: MS.store.doc('work-1').items.inbox.style,
  }));
  check('нумерованный список: номера 1, 2…', /style-num/.test(num.cls) && num.ns[0] === '1' && num.ns[1] === '2' && num.saved === 'num', JSON.stringify(num));
  await openListView();
  await pick('Маркеры');
  await sleep(200);
  check('список с маркерами', await page.evaluate(() => !!document.querySelector('.list .task .check.st-bullet') && MS.store.doc('work-1').items.inbox.style === 'bullet'));
  await openListView();
  await pick('Чек-лист');
  await sleep(200);
  check('вид «Чек-лист» снимает поле style', await page.evaluate(() => !('style' in MS.store.doc('work-1').items.inbox) && !document.querySelector('.list .check.st-num, .list .check.st-bullet')));

  // ---- Плотность: в настройках на устройстве, у списка своя.
  await page.evaluate(() => {
    const d = MS.store.doc('work-1');
    MS.store.put(d, { id: 'c3', type: 'task', listId: 'inbox', title: 'С заметкой #срочно', note: 'Первая строка заметки', due: '', done: false, doneAt: 0, pinned: false, subs: [], order: 3 });
  });
  const setDensity = async (k) => {
    await page.click('[data-act="settings"]');
    await sleep(350);
    await page.click(`[data-dens-set="${k}"]`);
    await sleep(150);
    await page.keyboard.press('Escape');
    await sleep(350);
  };
  await setDensity('compact');
  const comp = await page.evaluate(() => {
    const row = document.querySelector('.task[data-id="c1"]');
    return { cls: row.className, steps: !!row.querySelector('[data-act="expand"]'), due: !!row.querySelector('.chip'), cfg: MS.cfg.density };
  });
  check('компактно: без шагов, срок остаётся', /d-compact/.test(comp.cls) && !comp.steps && comp.due && comp.cfg === 'compact', JSON.stringify(comp));
  await setDensity('detailed');
  const det = await page.evaluate(() => {
    const row = document.querySelector('.task[data-id="c3"]');
    return { note: row.querySelector('.t-note')?.textContent || '', tag: [...row.querySelectorAll('.chip')].some((c) => c.textContent === '#срочно'), chipNote: [...row.querySelectorAll('.chip')].some((c) => c.textContent === 'заметка') };
  });
  check('подробно: начало заметки и теги', det.note === 'Первая строка заметки' && det.tag && !det.chipNote, JSON.stringify(det));
  await openListView();
  const picked = await pick('Компактно');
  await sleep(200);
  const own = await page.evaluate(() => ({ picked: 0, cls: document.querySelector('.task[data-id="c3"]').className, note: !!document.querySelector('.task[data-id="c3"] .t-note'), saved: MS.store.doc('work-1').items.inbox.density, ctx: document.querySelector('#ctx').hidden }));
  own.picked = picked;
  check('у списка своя плотность поверх настройки', /d-compact/.test(own.cls) && !own.note && own.saved === 'compact', JSON.stringify(own));
  await page.screenshot({ path: __dirname + '/out/stage1-tasks.png' });
  await setDensity('normal');
  check('«Обычно» убирает настройку', await page.evaluate(() => !('density' in MS.cfg)));

  // ---- Разделы: снятые флажки убирают раздел из меню и палитры, открытый раздел закрывается.
  await page.evaluate(() => document.querySelector('[data-view="board"]').click());
  await sleep(200);
  await page.click('[data-act="settings"]');
  await sleep(350);
  const boxes = await page.evaluate(() => [...document.querySelectorAll('[data-hide]')].map((x) => x.dataset.hide));
  check('флажки разделов (без «Задач»)', !boxes.includes('tasks') && boxes.includes('board') && boxes.includes('vault') && boxes.includes('timer'), JSON.stringify(boxes));
  for (const id of ['board', 'coll', 'money', 'trash', 'tags', 'journal', 'vault', 'timer']) await page.click(`[data-hide="${id}"]`);
  await sleep(150);
  await page.keyboard.press('Escape');
  await sleep(350);
  const hid = await page.evaluate(() => ({
    board: !!document.querySelector('#views [data-view="board"]'),
    more: !!document.querySelector('#views .view-more'),
    vault: !!document.querySelector(`.space[data-space="${MS.VAULT}"]`),
    timer: !!document.querySelector('.timer-btn'),
    onTasks: !!document.querySelector('#views [data-view="tasks"].on'),
    cfg: MS.cfg.hidden,
  }));
  check('скрытые разделы пропали из меню', !hid.board && !hid.more && !hid.vault && !hid.timer, JSON.stringify(hid));
  check('открытый скрытый раздел сменился на «Задачи»', hid.onTasks);
  await page.keyboard.down('Control'); await page.keyboard.press('k'); await page.keyboard.up('Control');
  await sleep(250);
  await page.type('#pal-q', 'доска');
  await sleep(200);
  const pal = await page.evaluate(() => [...document.querySelectorAll('#pal-list .pal-item')].map((x) => x.textContent));
  check('в палитре скрытого раздела нет', !pal.some((x) => /^Доска/.test(x)), JSON.stringify(pal));
  await page.keyboard.press('Escape');
  await sleep(200);
  await page.evaluate(() => { delete MS.cfg.hidden; MS.store.saveCfg(); });

  // ---- Выгрузка CSV из настроек: файл с нужным именем и содержимым.
  await page.evaluate(() => {
    window.__dl = [];
    const orig = URL.createObjectURL;
    URL.createObjectURL = (b) => { window.__dl.push({ blob: b }); return orig(b); };
    const click = HTMLAnchorElement.prototype.click;
    HTMLAnchorElement.prototype.click = function () { if (this.download) { window.__dl[window.__dl.length - 1].name = this.download; return; } return click.call(this); };
  });
  await page.click('[data-act="settings"]');
  await sleep(350);
  await page.click('[data-set-tab="data"]');
  await page.click('#csv-tasks');
  await page.click('#csv-time');
  await sleep(150);
  const dl = await page.evaluate(async () => Promise.all(window.__dl.map(async (d) => ({ name: d.name, type: d.blob.type, text: await d.blob.text() }))));
  check('кнопки CSV скачивают файлы', dl.length === 2 && dl[0].name === 'Работа 1 — задачи.csv' && /^text\/csv/.test(dl[0].type) && /Купить; молоко/.test(dl[0].text) && dl[1].name === 'MSync — время.csv' && /1,5/.test(dl[1].text), JSON.stringify(dl.map((d) => d.name)));
  await page.keyboard.press('Escape');
  await sleep(300);

  // ---- Таймер: пилюля в шапке, время во вкладке, «долгий» таймер, остановка нажатием.
  check('без таймера пилюли нет', await page.evaluate(() => document.querySelector('#timer-pill').hidden && document.title === 'MSync'));
  await page.click('.timer-btn');
  await sleep(1200);
  const run = await page.evaluate(() => {
    const p = document.querySelector('#timer-pill');
    return { hidden: p.hidden, time: p.querySelector('.tp-time').textContent, title: document.title, label: p.getAttribute('aria-label') };
  });
  check('таймер идёт: пилюля и время во вкладке', !run.hidden && /^0:0\d$/.test(run.time) && /^● 0:00 — MSync$/.test(run.title) && /остановить/.test(run.label), JSON.stringify(run));
  await page.evaluate(() => { MS.store.settings().items.timer.start = Date.now() - 8.5 * 3600e3; });
  await sleep(1200);
  const long = await page.evaluate(() => ({
    long: document.querySelector('#timer-pill').classList.contains('long'),
    toast: [...document.querySelectorAll('.toast')].map((t) => t.textContent).join(' '),
    title: document.title,
  }));
  check('больше 8 часов: пилюля красная, предупреждение', long.long && /больше 8 часов/.test(long.toast) && /^● 8:30 — MSync$/.test(long.title), JSON.stringify(long));
  await page.screenshot({ path: __dirname + '/out/stage1-timer.png' });
  await page.click('#timer-pill');
  await sleep(300);
  const stopped = await page.evaluate(() => ({
    hidden: document.querySelector('#timer-pill').hidden,
    title: document.title,
    running: !!MS.time.running(),
    rec: MS.store.items(MS.store.doc('work-1'), 'time').some((t) => t.minutes >= 509 && t.minutes <= 511),
  }));
  check('нажатие на пилюлю останавливает и записывает время', stopped.hidden && stopped.title === 'MSync' && !stopped.running && stopped.rec, JSON.stringify(stopped));
  // Таймер запустили в другой вкладке: событие storage показывает пилюлю без перезагрузки.
  await page.evaluate(() => {
    const it = { id: 'timer', type: 'timer', space: 'work-2', task: '', start: Date.now() - 65e3, updatedAt: Date.now(), by: 'другая-вкладка' };
    localStorage.setItem('ms:timer', JSON.stringify(it));
    window.dispatchEvent(new StorageEvent('storage', { key: 'ms:timer', newValue: JSON.stringify(it) }));
  });
  await sleep(300);
  const other = await page.evaluate(() => ({ hidden: document.querySelector('#timer-pill').hidden, space: document.querySelector('.tp-space').textContent, btn: document.querySelector('.timer-btn').classList.contains('on') }));
  check('таймер из другой вкладки виден сразу, с названием спейса', !other.hidden && other.space === 'Работа 2' && other.btn, JSON.stringify(other));

  // ---- Телефон: пилюля второй строкой шапки, заголовок не обрезан.
  // puppeteer перезагружает страницу при смене на телефон; таймер «из другой вкладки» жил только в памяти — запускаем снова.
  await page.setViewport({ width: 390, height: 800, isMobile: true, hasTouch: true });
  await sleep(400);
  await page.evaluate(() => { MS.time.start('work-2'); window.dispatchEvent(new StorageEvent('storage', { key: 'ms:timer', newValue: localStorage.getItem('ms:timer') })); });
  await sleep(300);
  const phone = await page.evaluate(() => {
    const h = document.querySelector('#title'), p = document.querySelector('#timer-pill');
    return { cut: h.scrollWidth > h.clientWidth, below: p.getBoundingClientRect().top >= h.getBoundingClientRect().bottom - 2, stop: getComputedStyle(p.querySelector('.tp-stop-t')).display };
  });
  check('телефон: пилюля под заголовком, подпись «Стоп»', !phone.cut && phone.below && phone.stop !== 'none', JSON.stringify(phone));
  await page.screenshot({ path: __dirname + '/out/stage1-phone.png' });
  await page.evaluate(() => MS.time.stop());

  // ---- Вид и плотность списка переживают перезагрузку (это поля записи, они синхронизируются).
  await page.setViewport({ width: 1280, height: 900 });
  await page.evaluate(() => { const d = MS.store.doc('work-1'); d.items.inbox.style = 'num'; MS.store.put(d, d.items.inbox); });
  await page.reload();
  await sleep(500);
  check('вид списка сохраняется', await page.evaluate(() => !!document.querySelector('.list .tasks.style-num')));

  check('ошибок в консоли нет', errs.length === 0, errs.join(' ; '));
  console.log(res.join('\n'));
  await browser.close();
})().catch((e) => { console.log(res.join('\n')); console.error('CRASH', e.message); process.exit(1); });
