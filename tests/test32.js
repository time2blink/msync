// Этап 9 «Итоги года»: подсчёт задач, времени, расходов и заметок за год (корзина и сейф не считаются),
// дни подряд и лучший день, сравнение с прошлым годом; экран: плитки, карта по дням (наведение и стрелки),
// столбики по месяцам (подсказка с клавиатуры), категории, спейсы, таблица, переключение года и спейса,
// выгрузка .md и CSV.
const puppeteer = require('puppeteer-core');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const res = [];
const check = (n, ok, x = '') => res.push((ok ? 'PASS  ' : 'FAIL  ') + n + '  ' + x);

(async () => {
  const browser = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new' });
  const errs = [];
  const page = await (await browser.createBrowserContext()).newPage();
  page.on('pageerror', (e) => errs.push(String(e)));
  page.on('dialog', (d) => d.accept());
  await page.setViewport({ width: 1280, height: 900 });
  await page.goto('http://127.0.0.1:8765/');
  await sleep(300);
  const Y = new Date().getFullYear();

  // Данные: прошлый год целиком, чтобы дни и месяцы не зависели от сегодняшней даты.
  const ctx = await page.evaluate((Y) => {
    const S = MS.store, [d1, d2, d3] = S.spaces(), y = Y - 1;
    const at = (m, d, h = 12) => new Date(y, m, d, h).getTime();
    const t = (doc, id, doneAt, extra = {}) => S.put(doc, { id, type: 'task', listId: S.items(doc, 'list')[0].id, title: id, note: '', done: true, doneAt, pinned: false, subs: [], order: 1, ...extra });
    // Три дня подряд в марте (10, 11, 12), 11-го — три задачи; ещё 20 марта и 5 июля во втором спейсе.
    t(d1, 'a1', at(2, 10)); t(d1, 'a2', at(2, 11, 9)); t(d1, 'a3', at(2, 11, 15)); t(d1, 'a4', at(2, 11, 18)); t(d1, 'a5', at(2, 12));
    t(d1, 'a6', at(2, 20)); t(d2, 'b1', at(6, 5));
    t(d1, 'del', at(2, 10), { deleted: true }); // в корзине — не считается
    S.put(d1, { id: 'open', type: 'task', listId: S.items(d1, 'list')[0].id, title: 'не сделана', done: false, doneAt: 0, subs: [] });
    t(d1, 'old', new Date(y - 1, 5, 1).getTime()); // позапрошлый год
    S.put(d1, { id: 'tm1', type: 'time', date: `${y}-03-11`, minutes: 90 });
    S.put(d2, { id: 'tm2', type: 'time', date: `${y}-07-05`, minutes: 45 });
    MS.money.add(d3, { amount: 1200.5, title: 'Продукты', cat: 'Еда', date: `${y}-03-02` });
    MS.money.add(d3, { amount: 300, title: 'Такси', cat: 'Транспорт', date: `${y}-07-15` });
    MS.money.add(d3, { amount: 99.5, title: 'Кофе', cat: 'Еда', date: `${y}-12-31` });
    S.put(d1, { id: 'n1', type: 'note', title: 'Заметка', body: '', pinned: false, createdAt: at(1, 1) });
    S.put(d1, { id: 'n2', type: 'note', title: 'Старая', body: '', pinned: false, createdAt: new Date(y - 1, 1, 1).getTime() });
    // Этот год: две задачи в первом спейсе, по ним сравнение с прошлым.
    t(d1, 'c1', new Date(Y, 0, 2, 12).getTime()); t(d2, 'c2', new Date(Y, 0, 3, 12).getTime());
    return { s1: d1.id, s2: d2.id, s3: d3.id, y };
  }, Y);
  const y = ctx.y;

  const core = await page.evaluate((y) => {
    const R = MS.report, r = R.year(MS.store.spaces(), y);
    const onlyFirst = R.year([MS.store.spaces()[0]], y);
    return {
      tasks: r.tasks.total, mar: r.tasks.months[2], jul: r.tasks.months[6], days: r.tasks.activeDays, streak: r.tasks.streak,
      best: r.tasks.bestDay, bestMonth: r.tasks.bestMonth, time: r.time.total, tMar: r.time.months[2],
      money: r.money.total, count: r.money.count, cats: r.money.cats, mDec: r.money.months[11], notes: r.notes.total,
      sp: r.spaces.map((s) => [s.tasks, s.minutes, s.money]), first: onlyFirst.tasks.total,
      years: R.years(MS.store.spaces()), delta: [R.delta(2, 7), R.delta(5, 0), R.delta(3, 3)],
      md: R.md(r, ''), csv: R.csv(r), empty: R.empty(R.year(MS.store.spaces(), y - 5)),
      vault: R.year([...MS.store.spaces(), { id: MS.VAULT, items: { v: { id: 'v', type: 'task', done: true, doneAt: new Date(y, 2, 10).getTime() } } }], y).tasks.total,
    };
  }, y);
  check('задачи: по дню закрытия, без корзины и открытых, с разбивкой по месяцам', core.tasks === 7 && core.mar === 6 && core.jul === 1 && core.first === 6, JSON.stringify([core.tasks, core.mar, core.jul, core.first]));
  check('дни с задачами, подряд, лучший день и месяц', core.days === 5 && core.streak === 3 && core.best.date === `${y}-03-11` && core.best.n === 3 && core.bestMonth === 2, JSON.stringify([core.days, core.streak, core.best, core.bestMonth]));
  check('время и заметки за год', core.time === 135 && core.tMar === 90 && core.notes === 1, JSON.stringify([core.time, core.tMar, core.notes]));
  check('расходы: всего, по месяцам, категории по убыванию', core.money === 1600 && core.count === 3 && core.mDec === 99.5 && core.cats.map((c) => c.cat + ':' + c.sum).join() === 'Еда:1300,Транспорт:300', JSON.stringify([core.money, core.count, core.cats]));
  check('по спейсам', JSON.stringify(core.sp) === '[[6,90,0],[1,45,0],[0,0,1600]]', JSON.stringify(core.sp));
  check('сейф в итоги не попадает', core.vault === 7, String(core.vault));
  check('годы с данными и изменение к прошлому году', core.years.join() === [y - 1, y, y + 1].filter((v) => v <= new Date().getFullYear()).join() && core.delta.join() === '-71,,0', JSON.stringify([core.years, core.delta]));
  check('пустой год распознаётся', core.empty === true);
  check('отчёт .md: итоги, месяцы, спейсы, категории', core.md.startsWith(`# Итоги ${y} года`) && core.md.includes('| Март | 6 | 1 ч 30 мин |') && core.md.includes('## По спейсам') && core.md.includes('- Еда: 1') && core.md.includes('подряд до 3'), core.md.slice(0, 200));
  check('CSV: BOM, «;», запятая в дробях, итог', core.csv.startsWith('\ufeffМесяц;Задачи') && core.csv.includes(`Декабрь ${y};0;0;99,5;0`) && core.csv.includes('Итого;7;135;1600;1'), core.csv.split('\r\n').slice(12, 14).join(' | '));

  // ---- Экран.
  // «Итоги года» — период «Год» в разделе «Итоги» (этап 15).
  await page.evaluate(() => document.querySelector('.views [data-view="journal"]').click());
  await sleep(200);
  check('«Итоги»: переключатель «7 дней / 30 дней / Год / Всё время»', await page.evaluate(() => [...document.querySelectorAll('.sum-tabs button')].map((b) => b.textContent).join() === '7 дней,30 дней,Год,Всё время'));
  await page.click('[data-act="open-year"]');
  await sleep(300);
  check('«Год» открывает итоги года, в меню выделены «Итоги»', await page.evaluate(() => !!document.querySelector('.yr-tiles') && document.querySelector('.views .view.on').dataset.view === 'journal' && document.querySelector('[data-act="open-year"]').classList.contains('on')));
  const v0 = await page.evaluate(() => ({ y: document.querySelector('.yr-y').textContent, next: document.querySelector('[data-act="yr-year"][data-to]:last-of-type').disabled, tiles: [...document.querySelectorAll('.yr-tile')].map((t) => t.querySelector('.yr-tl').textContent + '=' + t.querySelector('.yr-tv').textContent + '|' + t.querySelector('.yr-td').textContent.trim()) }));
  check('экран открыт на текущем году, «вперёд» выключено', v0.y === String(Y) && v0.next === true, JSON.stringify(v0));
  check('плитка задач: 2 и падение к прошлому году', v0.tiles[0] === `Задач сделано=2|↓ 71% к ${y}`, v0.tiles[0]);
  await page.click(`[data-act="yr-year"][data-to="${y}"]`);
  await sleep(300);
  const v1 = await page.evaluate(() => ({
    y: document.querySelector('.yr-y').textContent, focus: document.activeElement && document.activeElement.dataset.act,
    tiles: [...document.querySelectorAll('.yr-tile')].map((t) => t.querySelector('.yr-tl').textContent + '=' + t.querySelector('.yr-tv').textContent.replace(/\s/g, ' ')),
    cells: document.querySelectorAll('.yr-heat rect').length, lv: [...document.querySelectorAll('.yr-heat rect:not(.h0)')].map((r) => r.dataset.d.slice(5) + ':' + r.getAttribute('class')).join(),
    cols: [...document.querySelectorAll('.yr-card')].map((c) => (c.querySelector('h3') || c.querySelector('summary')).textContent),
    top: [...document.querySelectorAll('.yr-col.top .yr-v')].map((x) => x.textContent),
    facts: document.querySelector('.yr-facts').textContent,
    sp: [...document.querySelectorAll('.yr-card .yr-tbl tbody tr')].slice(0, 3).map((r) => r.textContent.replace(/\s+/g, ' ').trim()),
  }));
  const daysInYear = (new Date(y, 1, 29).getMonth() === 1) ? 366 : 365;
  check('прошлый год: плитки', v1.y === String(y) && v1.focus === 'yr-year' && v1.tiles.join() === 'Задач сделано=7,Время учтено=2 ч 15 мин,Расходы=1 600 ₽,Новых заметок=1', JSON.stringify(v1.tiles));
  check('карта: клетка на каждый день года, ступени по числу задач', v1.cells === daysInYear && v1.lv === '03-10:h2,03-11:h4,03-12:h2,03-20:h2,07-05:h2', v1.lv);
  check('карточки: карта, задачи, время, расходы, категории, спейсы, таблица', v1.cols.join('|') === 'Выполненные задачи по дням|Задачи по месяцам|Время по месяцам|Расходы по месяцам|Расходы по категориям|По спейсам|Таблица по месяцам', v1.cols.join('|'));
  check('подпись только у самого большого месяца', v1.top.join() === '6,2 ч,1 тыс.', v1.top.join());
  check('строка фактов под картой', /5 дней с выполненными задачами · подряд до 3 дней · больше всего — .*11 марта, 3 задачи/.test(v1.facts), v1.facts);
  check('таблица спейсов', v1.sp[0].includes('7') === false && /6/.test(v1.sp[0]) && /1 600 ₽/.test(v1.sp[2]), JSON.stringify(v1.sp));

  // Наведение на клетку: подсказка «3 задачи · дата».
  const box = await (await page.$(`.yr-heat rect[data-d="${y}-03-11"]`)).boundingBox();
  await page.mouse.move(box.x + 2, box.y + 2); await sleep(60);
  await page.mouse.move(box.x + 11, box.y + 11); await sleep(150); // в зазоре справа-снизу — всё ещё эта клетка
  const tip = await page.evaluate(() => ({ hidden: document.querySelector('.yr-tip').hidden, v: document.querySelector('.yr-tip strong').textContent, l: document.querySelector('.yr-tip span').textContent, cur: (document.querySelector('.yr-heat rect.cur') || { dataset: {} }).dataset.d }));
  check('наведение на клетку (и на зазор у неё): подсказка', !tip.hidden && tip.v === '3 задачи' && /11 марта/.test(tip.l) && tip.cur === `${y}-03-11`, JSON.stringify(tip));
  await page.mouse.move(5, 5); await sleep(100);
  check('увели указатель — подсказки нет', await page.evaluate(() => document.querySelector('.yr-tip').hidden && !document.querySelector('.yr-heat rect.cur')));
  // Стрелки на карте.
  await page.evaluate(() => document.querySelector('.yr-heat').focus());
  await sleep(100);
  const k0 = await page.evaluate(() => (document.querySelector('.yr-heat rect.cur') || { dataset: {} }).dataset.d);
  await page.keyboard.press('ArrowLeft'); await sleep(60);
  await page.keyboard.press('ArrowUp'); await sleep(60);
  const k1 = await page.evaluate(() => ({ d: document.querySelector('.yr-heat rect.cur').dataset.d, live: document.querySelector('.yr-live').textContent, tip: !document.querySelector('.yr-tip').hidden }));
  check('карта с клавиатуры: последний день с задачами, стрелки — неделя и день', k0 === `${y}-07-05` && k1.d === `${y}-06-27` && /27 июня: Ничего не сделано/.test(k1.live) && k1.tip, JSON.stringify([k0, k1]));
  await page.keyboard.press('Home'); await sleep(60);
  check('Home — 1 января', await page.evaluate(() => document.querySelector('.yr-heat rect.cur').dataset.d) === `${y}-01-01`);
  // Столбики: Tab попадает на январь, стрелки — по месяцам, подсказка.
  await page.focus('.yr-col');
  await page.keyboard.press('ArrowRight'); await page.keyboard.press('ArrowRight'); await sleep(100);
  const col = await page.evaluate(() => ({ lbl: document.activeElement.getAttribute('aria-label'), tab: [...document.activeElement.parentElement.children].map((c) => c.tabIndex).join(''), tip: document.querySelector('.yr-tip').textContent }));
  check('столбики со стрелками: март, подсказка, один в порядке Tab', col.lbl === `Март ${y}: 6 задач` && col.tab === '-1-10-1-1-1-1-1-1-1-1-1' && col.tip === `6 задачМарт ${y}`, JSON.stringify(col));
  // Только этот спейс.
  await page.click('[data-act="yr-scope"][data-scope="space"]');
  await sleep(250);
  const sc = await page.evaluate(() => ({ t: document.querySelector('.yr-tile .yr-tv').textContent, spaces: [...document.querySelectorAll('.yr-card h3')].some((h) => h.textContent === 'По спейсам'), focus: document.activeElement.dataset.scope }));
  check('«Работа 1»: только её итоги, без таблицы спейсов', sc.t === '6' && !sc.spaces && sc.focus === 'space', JSON.stringify(sc));
  // Выгрузка.
  await page.evaluate(() => {
    window.__dl = [];
    const blobs = new Map(), mk = URL.createObjectURL.bind(URL);
    URL.createObjectURL = (b) => { const u = mk(b); blobs.set(u, b); return u; };
    const orig = HTMLAnchorElement.prototype.click;
    HTMLAnchorElement.prototype.click = function () { if (this.download) { const a = this; blobs.get(a.href).text().then((t) => window.__dl.push([a.download, t])); } else orig.call(this); };
  });
  await page.click('[data-act="yr-md"]');
  await page.click('[data-act="yr-csv"]');
  await sleep(300);
  const dl = await page.evaluate(() => window.__dl);
  const names = dl.map((d) => d[0]).sort().join();
  check('выгрузка .md и CSV с именем года и спейса', names === `Итоги ${y} — Работа 1.csv,Итоги ${y} — Работа 1.md` && dl.some(([n, t]) => n.endsWith('.md') && t.startsWith(`# Итоги ${y} года — Работа 1`)), names);
  await page.click('[data-act="yr-scope"][data-scope="all"]');
  await sleep(200);
  // Пустой год.
  await page.evaluate((y) => { const b = document.querySelector('[data-act="yr-year"]'); b.dataset.to = String(y - 5); b.disabled = false; b.click(); }, y);
  await sleep(250);
  const em = await page.evaluate(() => ({ y: document.querySelector('.yr-y').textContent, e: (document.querySelector('.yr .empty') || {}).textContent || '', prev: document.querySelector('[data-act="yr-year"]').disabled, md: document.querySelector('[data-act="yr-md"]').disabled }));
  check('год без задач: подсказка, «назад» и выгрузка выключены', em.y === String(y - 5) && /пока ничего нет/.test(em.e) && em.prev && em.md, JSON.stringify(em));
  // Раздел скрывается в настройках и есть в «Ещё» на телефоне.
  await page.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
  await sleep(300);
  await page.evaluate(() => document.querySelector('[data-view="tasks"]').click());
  await sleep(200);
  await page.evaluate(() => document.querySelector('[data-act="more-views"]').click());
  await sleep(250);
  const more = await page.evaluate(() => [...document.querySelectorAll('.ctx button, .ctx [role="menuitem"]')].map((b) => b.textContent.trim()));
  check('на телефоне — «Итоги» в «Ещё»', more.some((x) => /^Итоги$/.test(x)) && !more.some((x) => /Итоги года|Сделано/.test(x)), JSON.stringify(more));

  check('ошибок в консоли нет', errs.length === 0, errs.join(' ; '));
  console.log(res.join('\n'));
  await browser.close();
})().catch((e) => { console.log(res.join('\n')); console.error('CRASH', e.message); process.exit(1); });
