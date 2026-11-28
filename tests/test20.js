// Ноутбук и шире: задача и заметка открываются в правой панели рядом со списком; уже — всплывающим окном.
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
  for (const t of ['Первая', 'Вторая', 'Третья']) { await page.click('.add input'); await page.keyboard.type(t); await page.keyboard.press('Enter'); await sleep(60); }
  await page.evaluate(() => document.activeElement.blur());

  await page.click('.task:nth-child(2) .t-body');
  await sleep(300);
  const st = await page.evaluate(() => ({
    panel: document.body.classList.contains('panel-open'),
    modal: document.body.classList.contains('sheet-open'),
    title: document.querySelector('#panel .sheet-title') && document.querySelector('#panel .sheet-title').value,
    open: [...document.querySelectorAll('#content .task.is-open .t-title')].map((x) => x.textContent),
    inert: document.querySelector('.app').inert,
  }));
  check('задача открывается в панели, список доступен', st.panel && !st.modal && st.title === 'Вторая' && !st.inert, JSON.stringify(st));
  check('строка открытой задачи подсвечена', st.open.length === 1 && st.open[0] === 'Вторая', JSON.stringify(st.open));

  await page.focus('#ts-title');
  await page.keyboard.press('End');
  await page.keyboard.type(' задача');
  await sleep(500);
  const live = await page.evaluate(() => [...document.querySelectorAll('#content .t-title')].map((x) => x.textContent).includes('Вторая задача'));
  check('правка в панели сразу видна в списке', live);

  await page.click('.task:nth-child(1) .t-body');
  await sleep(300);
  const sw = await page.evaluate(() => ({ title: document.querySelector('#panel .sheet-title').value, open: document.querySelectorAll('#content .is-open').length }));
  check('клик по другой задаче меняет содержимое панели', sw.title === 'Первая' && sw.open === 1, JSON.stringify(sw));

  await page.keyboard.press('Escape');
  await sleep(200);
  const closed = await page.evaluate(() => ({ panel: document.body.classList.contains('panel-open'), kids: document.querySelector('#panel').childElementCount, open: document.querySelectorAll('#content .is-open').length }));
  check('Esc закрывает панель и стирает её содержимое', !closed.panel && closed.kids === 0 && closed.open === 0, JSON.stringify(closed));

  // Меню по клику двумя пальцами (правый клик): срок одним пунктом.
  const box = await (await page.$('.task:nth-child(3) .t-body')).boundingBox();
  await page.mouse.click(box.x + 30, box.y + box.height / 2, { button: 'right' });
  await sleep(200);
  const menu = await page.evaluate(() => ({ open: !document.getElementById('ctx').hidden, items: [...document.querySelectorAll('#ctx .ctx-item')].map((x) => x.textContent) }));
  check('правый клик по задаче открывает меню', menu.open && menu.items.includes('Срок: завтра') && menu.items.includes('Удалить'), JSON.stringify(menu.items));
  await page.evaluate(() => [...document.querySelectorAll('#ctx .ctx-item')].find((x) => x.textContent === 'Срок: завтра').click());
  await sleep(200);
  check('пункт меню ставит срок', await page.evaluate(() => (document.querySelector('.task:nth-child(3) .chip') || {}).textContent === 'завтра'));
  await page.mouse.click(box.x + 30, box.y + box.height / 2, { button: 'right' });
  await sleep(150);
  await page.keyboard.press('Escape');
  await sleep(100);
  check('Esc закрывает меню', await page.evaluate(() => document.getElementById('ctx').hidden));

  // Стрелки: открыта первая задача, ↓ показывает вторую.
  await page.click('.task:nth-child(1) .t-body');
  await sleep(200);
  await page.evaluate(() => document.activeElement.blur());
  await page.keyboard.press('ArrowDown');
  await sleep(300);
  check('↓ открывает в панели следующую задачу', await page.evaluate(() => document.querySelector('#panel .sheet-title').value === 'Вторая задача'));
  await page.keyboard.press('Escape');
  await sleep(100);

  // Палитра команд: Ctrl+K, поиск задачи, Enter открывает её.
  await page.keyboard.down('Control'); await page.keyboard.press('KeyK'); await page.keyboard.up('Control');
  await sleep(200);
  check('Ctrl+K открывает палитру с фокусом в поле', await page.evaluate(() => !document.getElementById('pal').hidden && document.activeElement.id === 'pal-q'));
  await page.keyboard.type('треть');
  await sleep(100);
  await page.keyboard.press('Enter');
  await sleep(300);
  check('палитра находит и открывает задачу', await page.evaluate(() => document.getElementById('pal').hidden && (document.querySelector('#panel .sheet-title') || {}).value === 'Третья'));
  await page.keyboard.press('Escape');
  await sleep(100);

  // Новая заметка — тоже в панели.
  await page.click('[data-view="notes"]');
  await sleep(200);
  await page.evaluate(() => document.querySelector('[data-act="new-note"]').click());
  await sleep(300);
  check('новая заметка открывается в панели', await page.evaluate(() => document.body.classList.contains('panel-open') && !!document.querySelector('#panel #ns-body')));

  // Окно сузили — панель закрывается; уже 1100 px задача открывается всплывающим окном.
  await page.setViewport({ width: 1000, height: 800 });
  await sleep(300);
  check('при сужении окна панель закрывается', await page.evaluate(() => !document.body.classList.contains('panel-open')));
  await page.click('[data-view="tasks"]');
  await sleep(200);
  await page.click('.task:nth-child(1) .t-body');
  await sleep(300);
  check('на узком окне задача открывается всплывающим окном', await page.evaluate(() => document.body.classList.contains('sheet-open') && !document.body.classList.contains('panel-open')));

  check('ошибок в консоли нет', !errs.length, errs.join(' | '));
  await browser.close();
  console.log(res.join('\n'));
  process.exit(res.some((r) => r.startsWith('FAIL')) ? 1 : 0);
})();
