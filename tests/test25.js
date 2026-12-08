// Этап 2 «Доска со своими колонками»: колонки спейса записью board, лимиты, окно настройки,
// шаблоны досок (свои — в settings.json), фильтр доски по списку и тегу, синхронизация колонок.
const puppeteer = require('puppeteer-core');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const res = [];
const check = (n, ok, x = '') => res.push((ok ? 'PASS  ' : 'FAIL  ') + n + '  ' + x);

// Имитация GitHub (как в test23.js): файлы, sha, списки папок.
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
  const A = await mk();
  const page = A;
  const board = () => page.evaluate(() => {
    document.querySelector('[data-view="board"]').click();
  }).then(() => sleep(250));
  const state = () => page.evaluate(() => ({
    cols: [...document.querySelectorAll('.board .col')].map((c) => c.querySelector('h3').textContent),
    ids: [...document.querySelectorAll('.board .col')].map((c) => c.dataset.status),
    cards: Object.fromEntries([...document.querySelectorAll('.board .col')].map((c) => [c.dataset.status, [...c.querySelectorAll('.card')].map((x) => x.dataset.id)])),
  }));

  await page.evaluate(() => {
    const d = MS.store.doc('work-1');
    const t = (id, title, status, extra = {}) => MS.store.put(d, { id, type: 'task', listId: 'inbox', title, note: '', due: '', done: false, doneAt: 0, pinned: false, subs: [], order: 1, status, ...extra });
    t('a', 'Первая #блог', 'todo'); t('b', 'Вторая', 'doing'); t('c', 'Третья #блог', 'doing'); t('d', 'Четвёртая', 'todo');
    MS.store.put(d, { id: 'l2', type: 'list', name: 'Идеи', order: 2 });
    t('e', 'Из второго списка', 'todo', { listId: 'l2' });
  });
  await board();

  // ---- Без записи board — три стандартные колонки, всё как раньше.
  let st = await state();
  check('по умолчанию три колонки', st.ids.join() === 'todo,doing,done' && st.cols.join() === 'Сделать,В работе,Готово сегодня', JSON.stringify(st.cols));
  check('записи board нет', await page.evaluate(() => !MS.store.doc('work-1').items.board));
  check('лимит «В работе» 3 виден в шапке', await page.evaluate(() => document.querySelector('.col[data-status="doing"] .count').textContent === '2/3'));

  // ---- Окно «Колонки»: добавить колонку, назвать, лимит 1, вид «в работе», сохранить.
  await page.click('[data-act="board-setup"]');
  await sleep(400);
  check('в окне три строки колонок', await page.evaluate(() => document.querySelectorAll('#ce-list .ce-row').length === 3));
  await page.click('#ce-add');
  await sleep(100);
  const focusName = await page.evaluate(() => document.activeElement.classList.contains('ce-name') && document.activeElement.closest('[data-i]').dataset.i);
  check('новая колонка перед «Готово», фокус на названии', focusName === '2', String(focusName));
  await page.keyboard.type('Проверка');
  await page.evaluate(() => {
    const row = document.querySelector('#ce-list [data-i="2"]');
    const lim = row.querySelector('[data-ce="limit"]'); lim.value = '1'; lim.dispatchEvent(new Event('input', { bubbles: true }));
    const k = row.querySelector('[data-ce="kind"]'); k.value = 'doing'; k.dispatchEvent(new Event('change', { bubbles: true }));
  });
  // Цвет колонки «В работе».
  await page.evaluate(() => document.querySelector('#ce-list [data-i="1"] [data-ce="color"]').click());
  await page.evaluate(() => document.querySelector('#ce-list [data-i="1"] [data-ce-color="#cf3a72"]').click());
  await page.click('#ce-ok');
  await sleep(300);
  st = await state();
  const rec = await page.evaluate(() => MS.store.doc('work-1').items.board);
  check('четыре колонки на доске', st.cols.join() === 'Сделать,В работе,Проверка,Готово сегодня', JSON.stringify(st.cols));
  check('колонки — запись board в спейсе', rec && rec.type === 'board' && rec.cols.length === 4 && rec.cols[2].limit === 1 && rec.cols[2].kind === 'doing' && rec.cols[1].color === '#cf3a72', JSON.stringify(rec && rec.cols));
  check('цвет колонки — точка в шапке', await page.evaluate(() => !!document.querySelector('.col[data-status="doing"] .col-dot')));
  check('больше трёх колонок — «‹ колонка ›» на карточках', await page.evaluate(() => document.querySelectorAll('.card .status-seg.stepper').length === document.querySelectorAll('.card').length));
  check('доска шире обычной колонки и помещается без прокрутки', await page.evaluate(() => { const b = document.querySelector('.board'); return document.querySelector('.main').classList.contains('board-wide') && b.scrollWidth <= b.clientWidth + 1; }));

  // ---- Стрелка «›» переносит в соседнюю колонку; лимит подсвечивает колонку.
  const third = await page.evaluate(() => MS.store.doc('work-1').items.board.cols[2].id);
  await page.evaluate(() => document.querySelector('.card[data-id="b"] .stepper button:last-child').click());
  await page.evaluate(() => document.querySelector('.card[data-id="c"] .stepper button:last-child').click());
  await sleep(200);
  st = await state();
  check('стрелка переносит в следующую колонку', st.cards[third].sort().join() === 'b,c', JSON.stringify(st.cards));
  const over = await page.evaluate((id) => ({ over: document.querySelector(`.col[data-status="${id}"]`).classList.contains('over'), note: document.querySelector(`.col[data-status="${id}"] .wip-note`)?.textContent }), third);
  check('больше лимита — колонка подсвечена', over.over && over.note === 'Больше 1 в работе — закончи начатое', JSON.stringify(over));

  // ---- Название колонки открывает список колонок; «Готово» отмечает задачу выполненной.
  await page.evaluate(() => document.querySelector('.card[data-id="c"] [data-act="move-menu"]').click());
  await sleep(150);
  const menu = await page.evaluate(() => [...document.querySelectorAll('#ctx .ctx-item')].map((x) => x.textContent));
  check('меню колонок у карточки', menu.length === 4 && menu[2] === '✓ Проверка', JSON.stringify(menu));
  await page.evaluate(() => [...document.querySelectorAll('#ctx .ctx-item')].find((x) => x.textContent === 'Готово').click());
  await sleep(200);
  check('в «Готово» — задача выполнена', await page.evaluate(() => MS.store.doc('work-1').items.c.done === true));

  // ---- Перетаскивание карточки мышью в другую колонку.
  const from = await page.$('.card[data-id="d"] .t-body');
  const fb = await from.boundingBox();
  const tb = await (await page.$(`.col[data-status="doing"] .list-head`)).boundingBox();
  await page.mouse.move(fb.x + 20, fb.y + 8);
  await page.mouse.down();
  await page.mouse.move(fb.x + 60, fb.y + 30, { steps: 4 });
  await page.mouse.move(tb.x + 40, tb.y + 60, { steps: 8 });
  await page.mouse.up();
  await sleep(250);
  check('перетаскивание в другую колонку', await page.evaluate(() => MS.store.doc('work-1').items.d.status === 'doing'));

  // ---- В списке задача из колонки «в работе» — чип с названием колонки.
  await page.evaluate(() => document.querySelector('[data-view="tasks"]').click());
  await sleep(250);
  const chips = await page.evaluate(() => ({ d: document.querySelector('.task[data-id="d"] .chip.doing')?.textContent, b: document.querySelector('.task[data-id="b"] .chip.doing')?.textContent, a: !!document.querySelector('.task[data-id="a"] .chip.doing') }));
  check('чип колонки «в работе» в списке', chips.d === 'В работе' && chips.b === 'Проверка' && !chips.a, JSON.stringify(chips));
  check('CSV: статус — название колонки', await page.evaluate(() => /Вторая;Входящие;Проверка;/.test(MS.features.tasksCsv(MS.store.doc('work-1')))));
  await board();

  // ---- Удалить колонку с задачами: задачи переходят в первую.
  await page.click('[data-act="board-setup"]');
  await sleep(400);
  const cnt = await page.evaluate(() => document.querySelector('#ce-list [data-i="2"] .ce-count')?.textContent);
  check('в окне видно, сколько задач в колонке', cnt === 'задач: 1', String(cnt));
  await page.evaluate(() => document.querySelector('#ce-list [data-i="2"] [data-ce="del"]').click());
  await sleep(100);
  check('удалённой колонки нет в черновике', await page.evaluate(() => document.querySelectorAll('#ce-list .ce-row').length === 3));
  await page.click('#ce-ok');
  await sleep(300);
  const toastDel = await page.evaluate(() => [...document.querySelectorAll('.toast')].map((t) => t.textContent).join(' '));
  check('задачи удалённой колонки — в первой', await page.evaluate(() => MS.features.statusOf(MS.store.doc('work-1').items.b, MS.features.boardCols(MS.store.doc('work-1'))) === 'todo') && /перенесено: 1/.test(toastDel), toastDel);
  st = await state();
  check('после удаления — три колонки (запись осталась: у «В работе» свой цвет)', st.ids.join() === 'todo,doing,done' && !!(await page.evaluate(() => MS.store.doc('work-1').items.board.cols)), JSON.stringify(st.ids));

  // ---- Шаблон «Статьи»: колонки по шаблону, задачи по месту колонки (из второй — во вторую).
  await page.click('[data-act="board-setup"]');
  await sleep(400);
  await page.evaluate(() => document.querySelector('[data-tpl="Статьи"]').click());
  await sleep(100);
  check('шаблон заполнил черновик', await page.evaluate(() => [...document.querySelectorAll('#ce-list .ce-name')].map((x) => x.value).join() === 'Идеи,Пишу,Редактура,Опубликовано'));
  // Сохранить свой шаблон из черновика (общий для всех устройств).
  await page.type('#be-tpl-name', 'Мой процесс');
  await page.click('#be-tpl-save');
  await sleep(100);
  check('свой шаблон в списке шаблонов', await page.evaluate(() => !!document.querySelector('[data-tpl="Мой процесс"]') && !!document.querySelector('[data-tpl-x="Мой процесс"]')));
  check('свой шаблон — запись в settings.json', await page.evaluate(() => MS.store.items(MS.store.settings(), 'board-tpl').some((t) => t.name === 'Мой процесс' && t.cols.length === 4 && !t.cols[0].id)));
  await page.click('#ce-ok');
  await sleep(300);
  st = await state();
  check('доска по шаблону', st.cols.join() === 'Идеи,Пишу,Редактура,Опубликовано', JSON.stringify(st.cols));
  check('задачи по местам: «В работе» → «Пишу»', st.cards.doing && st.cards.doing.includes('d') && st.cards.todo.includes('a'), JSON.stringify(st.cards));

  // ---- Фильтр доски: по тегу и по списку, на этом устройстве.
  await page.click('[data-act="board-scope"]');
  await sleep(150);
  const scopeMenu = await page.evaluate(() => [...document.querySelectorAll('#ctx .ctx-item')].map((x) => x.textContent));
  check('меню фильтра: все, списки, теги', scopeMenu[0] === '✓ Все задачи' && scopeMenu.includes('Список «Идеи»') && scopeMenu.includes('#блог'), JSON.stringify(scopeMenu));
  await page.evaluate(() => [...document.querySelectorAll('#ctx .ctx-item')].find((x) => x.textContent === '#блог').click());
  await sleep(250);
  const tagged = await page.evaluate(() => ({ ids: [...document.querySelectorAll('.board .card')].map((x) => x.dataset.id).sort().join(), label: document.querySelector('.board-scope span').textContent, on: document.querySelector('.board-scope').classList.contains('on'), cfg: MS.cfg.boardScope }));
  check('доска по тегу', tagged.ids === 'a,c' && tagged.label === '#блог' && tagged.on && tagged.cfg['work-1'] === 'tag:блог', JSON.stringify(tagged));
  await page.click('[data-act="board-scope"]');
  await sleep(150);
  await page.evaluate(() => [...document.querySelectorAll('#ctx .ctx-item')].find((x) => x.textContent === 'Список «Идеи»').click());
  await sleep(250);
  check('доска по списку', await page.evaluate(() => [...document.querySelectorAll('.board .card')].map((x) => x.dataset.id).join() === 'e'));
  await page.click('[data-act="board-scope"]');
  await sleep(150);
  await page.evaluate(() => document.querySelector('#ctx .ctx-item').click());
  await sleep(250);
  check('«Все задачи» снимает фильтр', await page.evaluate(() => !MS.cfg.boardScope && document.querySelectorAll('.board .card').length >= 4));
  await page.screenshot({ path: __dirname + '/out/stage2-board.png' });

  // ---- Синхронизация: колонки и свой шаблон доходят до второго устройства.
  const sync = (p) => p.evaluate(async () => { await MS.sync.now(); return MS.sync.state.status; });
  check('синхронизация A', (await sync(A)) === 'ok');
  const B = await mk();
  check('синхронизация B', (await sync(B)) === 'ok');
  const onB = await B.evaluate(() => ({
    cols: MS.features.boardCols(MS.store.doc('work-1')).map((c) => c.name).join(),
    tpl: MS.features.boardTemplates().some((t) => t.name === 'Мой процесс'),
  }));
  check('колонки на втором устройстве', onB.cols === 'Идеи,Пишу,Редактура,Опубликовано', onB.cols);
  check('свой шаблон на втором устройстве', onB.tpl);
  // Удаление своего шаблона (подтверждение принимается) расходится по устройствам.
  await B.evaluate(() => document.querySelector('[data-view="board"]').click());
  await sleep(250);
  await B.click('[data-act="board-setup"]');
  await sleep(400);
  await B.evaluate(() => document.querySelector('[data-tpl-x="Мой процесс"]').click());
  await sleep(150);
  check('свой шаблон удалён', await B.evaluate(() => !MS.features.boardTemplates().some((t) => t.name === 'Мой процесс') && !document.querySelector('[data-tpl="Мой процесс"]')));
  await B.keyboard.press('Escape');
  await sleep(300);
  await sync(B);
  await sync(A);
  check('удаление шаблона дошло до A', await A.evaluate(() => !MS.features.boardTemplates().some((t) => t.name === 'Мой процесс')));

  // ---- Палитра: «Колонки доски».
  await A.keyboard.down('Control'); await A.keyboard.press('k'); await A.keyboard.up('Control');
  await sleep(200);
  await A.type('#pal-q', 'колонки');
  await sleep(150);
  await A.keyboard.press('Enter');
  await sleep(400);
  check('палитра открывает окно колонок', await A.evaluate(() => !!document.querySelector('#ce-list')));
  await A.keyboard.press('Escape');
  await sleep(300);

  // ---- Телефон: колонки друг под другом, окно колонок помещается по ширине.
  await A.setViewport({ width: 390, height: 800, isMobile: true, hasTouch: true }); // puppeteer перезагружает страницу
  await sleep(500);
  await A.evaluate(() => document.querySelector('[data-view="board"]').click());
  await sleep(300);
  await A.click('[data-act="board-setup"]');
  await sleep(500);
  check('телефон: окно колонок без прокрутки вбок', await A.evaluate(() => { const s = document.querySelector('#sheet'); return s.scrollWidth <= s.clientWidth + 1; }));
  await A.screenshot({ path: __dirname + '/out/stage2-phone-sheet.png' });
  // «Три колонки, как было»: стандартные колонки, запись board убирается, задачи по местам.
  await A.click('#ce-reset');
  await sleep(100);
  await A.click('#ce-ok');
  await sleep(300);
  const reset = await A.evaluate(() => {
    const d = MS.store.doc('work-1'), b = d.items.board, cols = MS.features.boardCols(d);
    return { gone: !b || b.deleted === true, ids: cols.map((c) => c.id).join(), d: MS.features.statusOf(d.items.d, cols), a: MS.features.statusOf(d.items.a, cols) };
  });
  check('«Три колонки, как было»: записи board нет, задачи по местам', reset.gone && reset.ids === 'todo,doing,done' && reset.d === 'doing' && reset.a === 'todo', JSON.stringify(reset));

  check('ошибок в консоли нет', errs.length === 0, errs.join(' ; '));
  console.log(res.join('\n'));
  await browser.close();
})().catch((e) => { console.log(res.join('\n')); console.error('CRASH', e.message); process.exit(1); });
