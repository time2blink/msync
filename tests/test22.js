// Этап 2: быстрый ввод фразой («позвонить завтра #работа») и одиночные клавиши на строке задачи.
const puppeteer = require('puppeteer-core');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const res = [];
const check = (n, ok, x = '') => res.push((ok ? 'PASS  ' : 'FAIL  ') + n + '  ' + x);

(async () => {
  const browser = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new' });
  const page = await (await browser.createBrowserContext()).newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(String(e)));
  await page.setViewport({ width: 1366, height: 820 });
  await page.goto('http://127.0.0.1:8765/');
  await sleep(300);

  // ---------- разбор фразы: «сегодня» — пятница 27.11.2026. Название остаётся как написано ----------
  const cases = [
    ['позвонить Саше завтра #работа', '2026-11-28'],
    ['отчёт сегодня', '2026-11-27'],
    ['Позвонить ЗАВТРА', '2026-11-28'],
    ['купить корм послезавтра', '2026-11-29'],
    ['встреча в пятницу', '2026-12-04'], // сегодня пятница — значит следующая
    ['встреча пятница', '2026-12-04'],
    ['встреча в пт в 10', '2026-12-04'],
    ['встреча пт', '2026-12-04'],
    ['созвон в понедельник', '2026-11-30'],
    ['созвон во вторник', '2026-12-01'],
    ['уборка в субботу', '2026-11-28'],
    ['отдых вс', '2026-11-29'],
    ['продлить домен через 3 дня', '2026-11-30'],
    ['продлить через 1 день', '2026-11-28'],
    ['продлить через 5 дней', '2026-12-02'],
    ['оплатить через неделю', '2026-12-04'],
    ['оплатить через 2 недели', '2026-12-11'],
    ['сдать отчёт 28.11', '2026-11-28'],
    ['сдать отчёт 27.11', '2026-11-27'],
    ['сдать отчёт 28.11.2027', '2027-11-28'],
    ['сдать отчёт 28.11.26', '2026-11-28'],
    ['налог 05.01', '2027-01-05'], // прошедшее число этого года — следующий год
    ['налог 26.11', '2027-11-26'],
    ['завтрак с Машей', ''], // «завтрак» — не «завтра»
    ['пятничный созвон', ''],
    ['завтра', ''], // только срок — пустую задачу не создаём
    ['купить 1.5 кг муки', ''],
    ['отчёт 31.02', ''],
    ['версия 1.28.11', ''],
    ['#дом завтра', '2026-11-28'],
    ['запланировать на завтра #работа по друзьям', '2026-11-28'], // слова срока из середины фразы не вырезаются
  ];
  const got = await page.evaluate((cs) => cs.map(([src]) => MS.features.parseQuick(src, '2026-11-27')), cases);
  // Время: «сейчас» — 12:00 (720 минут). Время без даты, которое уже прошло, — завтра.
  const tcases = [
    ['созвон в 15:00', '2026-11-27', '15:00'],
    ['созвон в 9', '2026-11-28', '09:00'],
    ['созвон завтра в 9', '2026-11-28', '09:00'],
    ['встреча в пт в 10', '2026-12-04', '10:00'],
    ['ужин в 7 вечера', '2026-11-27', '19:00'],
    ['обед в 3 дня', '2026-11-27', '15:00'],
    ['отчёт 28.11 к 18:30', '2026-11-28', '18:30'],
    ['дедлайн 16:45 #работа', '2026-11-27', '16:45'],
    ['купить в 10 магазинах', '', ''],
    ['счёт 3:2', '', ''],
    ['в 25:00 что-то', '', ''],
    ['завтра в 10', '', ''],
  ];
  const tgot = await page.evaluate((cs) => cs.map(([src]) => MS.features.parseQuick(src, '2026-11-27', 720)), tcases);
  tcases.forEach(([src, due, time], i) => {
    check(`время «${src}»`, tgot[i].title === src && tgot[i].due === due && tgot[i].time === time, JSON.stringify(tgot[i]));
  });
  cases.forEach(([src, due], i) => {
    check(`разбор «${src}»`, got[i].title === src && got[i].due === due, JSON.stringify(got[i]));
  });

  // ---------- быстрый ввод в строке «Новая задача» ----------
  const T = (title) => page.evaluate((t) => Object.values(MS.store.doc(MS.cfg.space).items).find((x) => x.type === 'task' && !x.deleted && x.title === t) || null, title);
  await page.click('.add input');
  await page.keyboard.type('позвонить завтра #работа');
  await page.keyboard.press('Enter');
  await sleep(200);
  const quick = await page.evaluate(() => {
    const d = new Date(); d.setDate(d.getDate() + 1);
    const tomorrow = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const t = Object.values(MS.store.doc(MS.cfg.space).items).find((x) => x.type === 'task' && x.title.startsWith('позвонить'));
    const li = t && document.querySelector(`#content [data-id="${t.id}"]`);
    return {
      title: t && t.title, ok: t && t.due === tomorrow, chip: li && (li.querySelector('.chip') || {}).textContent,
      tags: t && MS.features.tagsOf(t.title), toast: document.querySelector('#toast').textContent,
      focus: document.activeElement.matches('.add input'),
    };
  });
  check('фраза получает срок завтра, название остаётся как написано', quick.title === 'позвонить завтра #работа' && quick.ok && quick.chip === 'завтра', JSON.stringify(quick));
  check('тег остаётся в названии и распознаётся', JSON.stringify(quick.tags) === '["работа"]', JSON.stringify(quick.tags));
  check('подсказка «Срок: завтра», фокус остаётся в строке ввода', quick.toast.includes('Срок: завтра') && quick.focus, quick.toast);

  for (const t of ['Альфа', 'Бета', 'Гамма', 'Дельта']) { await page.keyboard.type(t); await page.keyboard.press('Enter'); await sleep(60); }
  check('обычное название без срока не меняется', !!(await T('Альфа')) && (await T('Альфа')).due === '');

  // Шаги разбором не затрагиваются: «шаг завтра» остаётся как есть.
  await page.evaluate(() => {
    const d = MS.store.doc(MS.cfg.space);
    const t = Object.values(d.items).find((x) => x.title === 'Альфа');
    t.subs = [{ t: 'первый', d: false }]; MS.store.put(d, t);
  });
  await page.click('[data-view="notes"]'); await sleep(100);
  await page.click('[data-view="tasks"]'); await sleep(200);
  const alphaId = (await T('Альфа')).id;
  await page.click(`[data-id="${alphaId}"] [data-act="expand"]`);
  await sleep(200);
  await page.click(`[data-add-sub="${alphaId}"] input`);
  await page.keyboard.type('шаг завтра');
  await page.keyboard.press('Enter');
  await sleep(200);
  check('шаг «шаг завтра» добавлен без разбора', JSON.stringify((await T('Альфа')).subs.map((s) => s.t)) === '["первый","шаг завтра"]');

  // ---------- клавиши на строке задачи ----------
  const focusRow = (title) => page.evaluate((t) => {
    const li = [...document.querySelectorAll('#content .task')].find((x) => x.querySelector('.t-title').textContent === t);
    li.querySelector('[data-act="open"]').focus();
  }, title);
  const focused = () => page.evaluate(() => {
    const li = document.activeElement.closest('#content .task');
    return li && document.activeElement.matches('[data-act="open"]') ? li.querySelector('.t-title').textContent : null;
  });
  await page.evaluate(() => document.activeElement.blur());
  await page.keyboard.press('ArrowDown');
  await sleep(150);
  check('↓ без панели ставит фокус на первую строку', (await focused()) === 'позвонить завтра #работа', await focused());

  await focusRow('Бета');
  await page.keyboard.press('Space');
  await sleep(800);
  const sp = await page.evaluate(() => ({ panel: document.body.classList.contains('panel-open'), sheet: document.body.classList.contains('sheet-open') }));
  check('Пробел отмечает задачу выполненной и не открывает её', (await T('Бета')).done && !sp.panel && !sp.sheet, JSON.stringify(sp));
  check('после Пробела фокус на следующей строке', (await focused()) === 'Гамма', await focused());

  await page.keyboard.press('KeyP');
  await sleep(200);
  check('P закрепляет задачу, фокус остаётся на ней', (await T('Гамма')).pinned && (await focused()) === 'Гамма', await focused());
  await page.keyboard.press('KeyP');
  await sleep(200);
  check('P ещё раз открепляет', !(await T('Гамма')).pinned);

  await page.keyboard.press('KeyD');
  await sleep(200);
  const dm = await page.evaluate(() => ({ open: !document.getElementById('ctx').hidden, items: [...document.querySelectorAll('#ctx .ctx-item')].map((x) => x.textContent), f: document.activeElement.textContent }));
  check('D открывает меню срока', dm.open && JSON.stringify(dm.items) === '["Срок: сегодня","Срок: завтра","Срок: через неделю"]' && dm.f === 'Срок: сегодня', JSON.stringify(dm));
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await sleep(200);
  const gamma = await page.evaluate(() => {
    const t = Object.values(MS.store.doc(MS.cfg.space).items).find((x) => x.title === 'Гамма');
    return { chip: (document.querySelector(`#content [data-id="${t.id}"] .chip`) || {}).textContent, menu: !document.getElementById('ctx').hidden };
  });
  check('пункт меню ставит срок, фокус возвращается на строку', gamma.chip === 'завтра' && !gamma.menu && (await focused()) === 'Гамма', JSON.stringify(gamma) + ' ' + (await focused()));

  const after = await page.evaluate(() => {
    const rows = [...document.querySelectorAll('#content .task .t-title')].map((x) => x.textContent);
    return rows[rows.indexOf('Гамма') + 1];
  });
  await page.keyboard.press('Delete');
  await sleep(200);
  const del = await page.evaluate(() => document.querySelector('#toast').textContent);
  check('Delete удаляет задачу с подсказкой отмены', !(await T('Гамма')) && del.includes('Задача удалена') && del.includes('Отменить'), del);
  check('после удаления фокус на следующей строке', !!after && (await focused()) === after, after + ' / ' + (await focused()));
  await page.click('#toast [data-undo]');
  await sleep(200);
  check('«Отменить» возвращает задачу', !!(await T('Гамма')));

  await focusRow('Дельта');
  await page.keyboard.press('Backspace');
  await sleep(200);
  check('Backspace тоже удаляет', !(await T('Дельта')));

  // Клавиши не срабатывают в поле ввода, а «n» по-прежнему ведёт в строку новой задачи.
  await page.evaluate(() => document.activeElement.blur());
  await page.keyboard.press('n');
  await sleep(100);
  check('«n» ставит фокус в строку новой задачи', await page.evaluate(() => document.activeElement.matches('.add input')));
  await page.keyboard.type('p d');
  check('буквы в поле ввода печатаются, а не выполняют действия', await page.evaluate(() => document.activeElement.value === 'p d'));

  // Выбор нескольких задач: Ctrl + клик, панель действий, «Удалить» с отменой, Esc снимает выбор.
  await page.evaluate(() => document.activeElement.blur());
  for (const t of ['Выбор 1', 'Выбор 2', 'Выбор 3']) { await page.$eval('.add input', (i) => { i.value = ''; }); await page.focus('.add input'); await page.keyboard.type(t); await page.keyboard.press('Enter'); await sleep(80); }
  const rowAt = (t) => page.evaluate((t) => { const el = [...document.querySelectorAll('#content .t-title')].find((x) => x.textContent === t); const r = el.getBoundingClientRect(); return { x: r.left + 10, y: r.top + r.height / 2 }; }, t);
  for (const t of ['Выбор 1', 'Выбор 3']) { const q = await rowAt(t); await page.keyboard.down('Control'); await page.mouse.click(q.x, q.y); await page.keyboard.up('Control'); await sleep(80); }
  const chosen = await page.evaluate(() => [...document.querySelectorAll('#content .task.is-selected .t-title')].map((x) => x.textContent).join(','));
  check('Ctrl + клик выбирает задачи, внизу панель действий', chosen === 'Выбор 1,Выбор 3' && await page.evaluate(() => !document.querySelector('#selbar').hidden), chosen);
  await page.click('[data-sel="del"]');
  await sleep(200);
  check('«Удалить» на панели удаляет все выбранные', !(await T('Выбор 1')) && !(await T('Выбор 3')) && !!(await T('Выбор 2')));
  await page.click('#toast [data-undo]');
  await sleep(200);
  check('«Отменить» возвращает все выбранные', !!(await T('Выбор 1')) && !!(await T('Выбор 3')));
  { const q = await rowAt('Выбор 2'); await page.keyboard.down('Control'); await page.mouse.click(q.x, q.y); await page.keyboard.up('Control'); await sleep(80); }
  await page.keyboard.press('Escape');
  await sleep(100);
  check('Esc снимает выбор', await page.evaluate(() => !document.querySelector('.task.is-selected') && document.querySelector('#selbar').hidden));

  check('ошибок в консоли нет', !errs.length, errs.join(' | '));
  await browser.close();
  console.log(res.join('\n'));
  process.exit(res.some((r) => r.startsWith('FAIL')) ? 1 : 0);
})();
