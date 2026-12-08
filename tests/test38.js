// Этап 15 «Удобство»: боковая панель с группой «Ещё» и низом всегда на экране, раздел «Итоги» (сделанное
// и итоги года), настройки по вкладкам, тонкая «Где остановился», доска без переключателя на каждой карточке,
// подсказка «Расходов», телефон: кнопка «+», без повтора названия спейса, окно задачи в два столбца, «Закрепить».
const puppeteer = require('puppeteer-core');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const res = [];
const check = (n, ok, x = '') => res.push((ok ? 'PASS  ' : 'FAIL  ') + n + '  ' + x);

(async () => {
  const browser = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new' });
  const errs = [];
  const page = await (await browser.createBrowserContext()).newPage();
  page.on('pageerror', (e) => errs.push(String(e)));
  page.on('dialog', (d) => d.dismiss());
  await page.setViewport({ width: 1366, height: 768 });
  await page.goto('http://127.0.0.1:8765/');
  await sleep(400);
  const lid = await page.evaluate(() => {
    const d = MS.store.doc('work-1');
    const l = Object.values(d.items).find((i) => i.type === 'list' && !i.deleted);
    const id = l ? l.id : 'inbox';
    const put = (n, x) => MS.store.put(d, { id: 'k' + n, type: 'task', listId: id, title: 'Задача ' + n, note: '', due: '', done: false, doneAt: 0, pinned: false, subs: [], order: n, ...x });
    for (let n = 0; n < 8; n++) put(n, { pinned: true, title: 'Закреплённая ' + n });
    put(10, { title: 'Сделанная', done: true, doneAt: Date.now() - 3600e3 });
    return id;
  });
  const vis = (sel) => page.evaluate((s) => { const e = document.querySelector(s); if (!e) return false; const r = e.getBoundingClientRect(); return getComputedStyle(e).display !== 'none' && r.width > 0 && r.height > 0; }, sel);

  // ---- Боковая панель (1366×768): пять главных разделов, «Ещё», низ на экране.
  await page.evaluate(() => document.querySelector('.views [data-view="tasks"]').click()); await sleep(200);
  const s1 = await page.evaluate(() => {
    const shown = [...document.querySelectorAll('#views .view')].filter((b) => b.getBoundingClientRect().height > 0).map((b) => b.textContent.trim());
    const set = document.querySelector('#foot [data-act="settings"]').getBoundingClientRect();
    return { shown, setBottom: Math.round(set.bottom), vh: innerHeight, more: document.querySelector('[data-act="more-views"]').getAttribute('aria-expanded') };
  });
  check('свёрнуто: «Задачи», «План дня», «Доска», «Заметки», «Календарь», «Ещё»', s1.shown.join() === 'Задачи,План дня,Доска,Заметки,Календарь,Ещё' && s1.more === 'false', JSON.stringify(s1.shown));
  check('«Настройки» на экране даже с 8 закреплёнными', s1.setBottom <= s1.vh, JSON.stringify(s1));
  await page.click('[data-act="more-views"]'); await sleep(200);
  const s2 = await page.evaluate(() => ({ shown: [...document.querySelectorAll('#views .view')].filter((b) => b.getBoundingClientRect().height > 0).map((b) => b.textContent.trim()), cfg: MS.cfg.sideMore, exp: document.querySelector('[data-act="more-views"]').getAttribute('aria-expanded'), ctx: !document.querySelector('#ctx') || document.querySelector('#ctx').hidden }));
  s2.focus = await page.evaluate(() => document.activeElement.textContent.trim());
  check('«Ещё» раскрывает группу на своём месте, без меню; внизу «Свернуть»; запоминается', s2.shown.join() === 'Задачи,План дня,Доска,Заметки,Календарь,Коллекции,Расходы,Теги,Итоги,Корзина,Свернуть' && s2.cfg === true && s2.exp === 'true' && s2.ctx, JSON.stringify(s2));
  check('после раскрытия фокус на первом открывшемся разделе', s2.focus === 'Коллекции', s2.focus);
  // Не влезает — прокручивается только список над низом панели; у низа нет подложки (на стекле она была тёмной плашкой).
  const fb = () => page.evaluate(() => { const s = document.querySelector('.sidebar'), w = document.querySelector('.side-scroll'), set = document.querySelector('#foot [data-act="settings"]').getBoundingClientRect(); return { side: s.scrollHeight > s.clientHeight + 1, list: w.scrollHeight > w.clientHeight + 1, set: set.bottom <= innerHeight, bg: getComputedStyle(document.querySelector('#foot')).backgroundColor }; });
  await page.setViewport({ width: 1366, height: 560 }); await sleep(250);
  const fb1 = await fb();
  await page.setViewport({ width: 1366, height: 768 }); await sleep(250);
  check('низкое окно: листается список, низ панели на экране и без подложки', !fb1.side && fb1.list && fb1.set && /rgba\(0, 0, 0, 0\)/.test(fb1.bg), JSON.stringify(fb1));
  await page.evaluate(() => document.querySelector('.views [data-view="journal"]').click()); await sleep(200);
  await page.click('[data-act="more-views"]'); await sleep(200);
  const s3 = await page.evaluate(() => [...document.querySelectorAll('#views .view')].filter((b) => b.getBoundingClientRect().height > 0).map((b) => b.textContent.trim() + (b.classList.contains('on') ? '*' : '')));
  check('свёрнуто, но вы в «Итогах» — пункт виден и выделен', s3.join() === 'Задачи,План дня,Доска,Заметки,Календарь,Итоги*,Ещё', JSON.stringify(s3));

  // ---- «Итоги»: периоды и «Год».
  const t1 = await page.evaluate(() => ({ tabs: [...document.querySelectorAll('.sum-tabs button')].map((b) => b.textContent + (b.classList.contains('on') ? '*' : '')).join(), time: !!document.querySelector('.timebox'), first: document.querySelector('#content').firstElementChild.classList.contains('row-actions') }));
  check('«Итоги»: «7 дней*», «30 дней», «Год», «Всё время», переключатель сверху', t1.tabs === '7 дней*,30 дней,Год,Всё время' && t1.time && t1.first, JSON.stringify(t1));
  await page.click('[data-act="open-year"]'); await sleep(300);
  check('«Год» — итоги года, в меню всё так же «Итоги»', await page.evaluate(() => !!document.querySelector('.yr-tiles') && document.querySelector('#views .view.on').dataset.view === 'journal' && document.querySelector('[data-act="open-year"]').getAttribute('aria-pressed') === 'true'));
  await page.click('.sum-tabs [data-period="month"]'); await sleep(250);
  check('«30 дней» из года — снова сделанное по дням', await page.evaluate(() => !document.querySelector('.yr-tiles') && document.querySelector('.sum-tabs [data-period="month"]').classList.contains('on') && /Сделанная/.test(document.querySelector('#content').textContent)));
  await page.click('.sum-tabs [data-period="week"]'); await sleep(150);

  // ---- Настройки по вкладкам.
  await page.click('[data-act="settings"]'); await sleep(350);
  const g1 = await page.evaluate(() => ({
    tabs: [...document.querySelectorAll('[data-set-tab]')].map((b) => b.textContent + (b.getAttribute('aria-selected') === 'true' ? '*' : '')).join(),
    panes: [...document.querySelectorAll('.set-pane')].filter((p) => !p.hidden).map((p) => p.id).join(),
    theme: !!document.querySelector('#stp-view #theme-grid'), gh: !!document.querySelector('#stp-sync #gh-form'), exp: !!document.querySelector('#stp-data #exp'), tm: !!document.querySelector('#stp-more #tm-seg'),
  }));
  check('четыре вкладки, открыта «Вид»', g1.tabs === 'Вид*,Синхронизация,Данные и копии,Дополнительно' && g1.panes === 'stp-view', JSON.stringify(g1));
  check('разделы по вкладкам: тема, GitHub, копия, учёт времени', g1.theme && g1.gh && g1.exp && g1.tm, JSON.stringify(g1));
  // Вкладки не уезжают за край: в одну строку, а в узком окне — два ряда, все видны без прокрутки вбок.
  const tabsFit = () => page.evaluate(() => { const t = document.querySelector('.set-tabs'), r = t.getBoundingClientRect(); const b = [...t.querySelectorAll('button')].map((x) => x.getBoundingClientRect()); return { inside: b.every((x) => x.left >= r.left - 0.5 && x.right <= r.right + 0.5), rows: new Set(b.map((x) => Math.round(x.top))).size, scroll: t.scrollWidth - t.clientWidth }; });
  const tf1 = await tabsFit();
  await page.evaluate(() => { document.querySelector('#sheet').style.width = '360px'; }); await sleep(250);
  const tf2 = await tabsFit();
  await page.evaluate(() => { document.querySelector('#sheet').style.width = ''; }); await sleep(250);
  const tf3 = await tabsFit();
  check('вкладки настроек: одна строка; узкое окно — два ряда; все видны', tf1.inside && tf1.rows === 1 && tf1.scroll <= 1 && tf2.inside && tf2.rows === 2 && tf2.scroll <= 1 && tf3.rows === 1, JSON.stringify({ tf1, tf2, tf3 }));
  await page.click('[data-set-tab="data"]'); await sleep(100);
  check('вкладка «Данные и копии»: видна, остальные скрыты', await page.evaluate(() => [...document.querySelectorAll('.set-pane')].filter((p) => !p.hidden).map((p) => p.id).join() === 'stp-data' && document.querySelector('#exp').offsetHeight > 0));
  await page.focus('[data-set-tab="data"]'); await page.keyboard.press('ArrowRight'); await sleep(100);
  check('стрелка вправо — «Дополнительно» и фокус на ней', await page.evaluate(() => document.activeElement.dataset.setTab === 'more' && !document.querySelector('#stp-more').hidden));
  await page.keyboard.press('Escape'); await sleep(350);
  await page.click('[data-act="settings"]'); await sleep(350);
  check('снова открыть — та же вкладка', await page.evaluate(() => !document.querySelector('#stp-more').hidden));
  check('«Итогов года» среди скрываемых разделов нет', await page.evaluate(() => { document.querySelector('[data-set-tab="view"]').click(); return !document.querySelector('[data-hide="year"]') && !!document.querySelector('[data-hide="journal"]'); }));
  await page.keyboard.press('Escape'); await sleep(350);
  await page.evaluate(() => document.querySelector('#foot [data-act="sync"]').click()); await sleep(350);
  check('синхронизация не настроена — кнопка открывает вкладку «Синхронизация»', await page.evaluate(() => !document.querySelector('#stp-sync').hidden));
  await page.keyboard.press('Escape'); await sleep(350);

  // ---- «Где остановился»: пустая — тонкая строка, с текстом — как раньше.
  await page.evaluate(() => document.querySelector('.views [data-view="tasks"]').click()); await sleep(200);
  const h0 = await page.evaluate(() => Math.round(document.querySelector('.handoff').getBoundingClientRect().height));
  await page.focus('#handoff'); await sleep(100);
  const hf = await page.evaluate(() => Math.round(document.querySelector('.handoff').getBoundingClientRect().height));
  await page.keyboard.type('Остановился на хабах'); await page.evaluate(() => document.activeElement.blur()); await sleep(150);
  const h1 = await page.evaluate(() => Math.round(document.querySelector('.handoff').getBoundingClientRect().height));
  check('пустая — тонкая (≤ 40 px), в фокусе и с текстом — полная', h0 <= 40 && hf > h0 + 15 && h1 > h0 + 15, JSON.stringify({ h0, hf, h1 }));

  // ---- Доска: на ноутбуке у карточки кнопка в углу, переключатель скрыт.
  await page.evaluate(() => document.querySelector('.views [data-view="board"]').click()); await sleep(250);
  const b1 = await page.evaluate(() => { const c = document.querySelector('.card[data-id="k0"]'); return { seg: getComputedStyle(c.querySelector('.status-seg')).display, mv: getComputedStyle(c.querySelector('.card-move')).opacity }; });
  await page.hover('.card[data-id="k0"]'); await sleep(250);
  const b2 = await page.evaluate(() => getComputedStyle(document.querySelector('.card[data-id="k0"] .card-move')).opacity);
  check('переключатель на карточке скрыт, кнопка в углу — при наведении', b1.seg === 'none' && b1.mv === '0' && b2 === '1', JSON.stringify({ b1, b2 }));
  await page.click('.card[data-id="k0"] .card-move'); await sleep(200);
  const menu = await page.evaluate(() => [...document.querySelectorAll('#ctx button, .ctx button')].map((b) => b.textContent.trim()));
  check('кнопка в углу — меню колонок', menu.some((x) => /В работе/.test(x)) && menu.some((x) => /Сделать/.test(x)), JSON.stringify(menu));
  await page.evaluate(() => [...document.querySelectorAll('#ctx button, .ctx button')].find((b) => /В работе/.test(b.textContent)).click()); await sleep(250);
  check('перенос через меню', await page.evaluate(() => !!document.querySelector('.col[data-status="doing"] .card[data-id="k0"]')));

  // ---- «Расходы»: подсказка под полем, пока записей нет; потом — только в фокусе.
  await page.evaluate(() => document.querySelector('.views [data-view="money"]').click()); await sleep(250);
  check('записей нет — подсказка под полем', await vis('.money-tip') && !(await page.$('.money-pop')));
  await page.evaluate(() => { const M = MS.money; M.add(MS.store.doc('work-1'), M.parse('-300 кофе #еда', new Date().toISOString().slice(0, 10))); });
  await page.evaluate(() => { document.querySelector('.views [data-view="tasks"]').click(); document.querySelector('.views [data-view="money"]').click(); }); await sleep(250);
  const m1 = await page.evaluate(() => ({ tip: !!document.querySelector('.money-tip'), pop: getComputedStyle(document.querySelector('.money-pop')).visibility, desc: document.querySelector('.money-add input').getAttribute('aria-describedby') }));
  await page.focus('.money-add input'); await sleep(250);
  const m2 = await page.evaluate(() => getComputedStyle(document.querySelector('.money-pop')).visibility);
  check('записи есть — подсказка всплывает только в фокусе, поле на неё ссылается', !m1.tip && m1.pop === 'hidden' && m2 === 'visible' && m1.desc === 'money-tip', JSON.stringify({ m1, m2 }));

  // ---- Шапка (900 px): «Ещё» — меню.
  // Группа в панели раскрыта, а окно сузили до шапки — кнопка снова «Ещё» с меню, а не «Свернуть».
  await page.evaluate(() => { if (!MS.cfg.sideMore) document.querySelector('[data-act="more-views"]').click(); }); await sleep(150);
  await page.setViewport({ width: 900, height: 800 }); await sleep(200);
  await page.evaluate(() => document.querySelector('.views [data-view="tasks"]').click()); await sleep(200);
  const md1 = await page.evaluate(() => [...document.querySelectorAll('#views .view')].filter((b) => b.getBoundingClientRect().height > 0).map((b) => b.textContent.trim()).join());
  await page.click('[data-act="more-views"]'); await sleep(250);
  const md2 = await page.evaluate(() => [...document.querySelectorAll('#ctx button, .ctx button')].map((b) => b.textContent.trim()).join());
  check('900 px (и после раскрытой группы): пять разделов и «Ещё»; «Ещё» — меню остальных', md1 === 'Задачи,План дня,Доска,Заметки,Календарь,Ещё' && md2 === 'Коллекции,Расходы,Теги,Итоги,Корзина', md1 + ' / ' + md2);
  await page.keyboard.press('Escape'); await sleep(200);

  // ---- Телефон.
  await page.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true }); await sleep(300);
  await page.evaluate((id) => MS.store.put(MS.store.doc('work-1'), { id: 'k20', type: 'task', listId: id, title: 'Обычная', note: '', due: '', done: false, doneAt: 0, pinned: false, subs: [], order: 20 }), lid);
  await page.evaluate(() => { document.querySelector('.views [data-view="today"]').click(); document.querySelector('.views [data-view="tasks"]').click(); }); await sleep(250);
  const p1 = await page.evaluate(() => {
    const st = (s) => getComputedStyle(document.querySelector(s));
    return { h1: st('#title').display, fab: st('#fab').display, fabHidden: document.querySelector('#fab').hidden,
      pinOff: st('.task[data-id="k20"] > .pin').display, pinOn: st('.task[data-id="k1"] > .pin').display };
  });
  check('телефон: заголовок спейса скрыт, кнопка «+» видна', p1.h1 === 'none' && p1.fab === 'grid' && !p1.fabHidden, JSON.stringify(p1));
  check('телефон: звезда только у закреплённых', p1.pinOn !== 'none' && p1.pinOff === 'none', JSON.stringify(p1));
  await page.click('#fab'); await sleep(500);
  check('«+» — курсор в строке новой задачи', await page.evaluate(() => !!document.activeElement.closest('.add')));
  await page.evaluate(() => document.querySelector('.task[data-id="k20"] [data-act="open"]').click()); await sleep(450);
  const w1 = await page.evaluate(() => {
    const a = document.querySelector('#ts-due').getBoundingClientRect(), b = document.querySelector('#ts-time').getBoundingClientRect();
    return { same: Math.abs(a.top - b.top) < 2, two: b.left > a.right, pin: document.querySelector('#ts-pin').textContent };
  });
  check('окно задачи: срок и время в одной строке', w1.same && w1.two, JSON.stringify(w1));
  await page.evaluate(() => document.querySelector('#ts-pin').click()); await sleep(250);
  const w2 = await page.evaluate(() => ({ pinned: MS.store.doc('work-1').items.k20.pinned, btn: document.querySelector('#ts-pin').textContent, pressed: document.querySelector('#ts-pin').getAttribute('aria-pressed') }));
  check('«Закрепить» в окне задачи', w1.pin === 'Закрепить' && w2.pinned === true && w2.btn === 'Открепить' && w2.pressed === 'true', JSON.stringify({ w1, w2 }));
  await page.keyboard.press('Escape'); await sleep(350);
  await page.click('[data-act="settings"]'); await sleep(400);
  const ph = await page.evaluate(() => { const r = [...document.querySelectorAll('[data-set-tab]')].map((b) => b.getBoundingClientRect()); const sh = document.querySelector('#sheet').getBoundingClientRect(); return { inside: r.every((x) => x.left >= sh.left && x.right <= sh.right + 0.5), rows: new Set(r.map((x) => Math.round(x.top))).size }; });
  check('телефон: все четыре вкладки настроек видны (два ряда)', ph.inside && ph.rows === 2, JSON.stringify(ph));

  check('ошибок в консоли нет', errs.length === 0, errs.join(' ; '));
  console.log(res.join('\n'));
  await browser.close();
})().catch((e) => { console.log(res.join('\n')); console.error('CRASH', e.message); process.exit(1); });
