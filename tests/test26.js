// Этап 3 «Учёт времени по задачам»: режим «по задачам», ▶ у задачи, один таймер на все устройства
// (запись в settings.json), время на задаче, ручное добавление и правка записей.
const puppeteer = require('puppeteer-core');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const res = [];
const check = (n, ok, x = '') => res.push((ok ? 'PASS  ' : 'FAIL  ') + n + '  ' + x);

// Имитация GitHub (как в test23.js).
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
  const mk = async (before) => {
    const page = await (await browser.createBrowserContext()).newPage();
    page.on('pageerror', (e) => errs.push(String(e)));
    page.on('dialog', (d) => d.accept());
    await page.setViewport({ width: 1280, height: 900 });
    await fakeGithub(page);
    if (before) await page.evaluateOnNewDocument(before);
    await page.goto('http://127.0.0.1:8765/');
    await sleep(300);
    await page.evaluate(() => { MS.cfg.gh = { repo: 'me/notes', token: 'test-token' }; MS.store.saveCfg(); });
    return page;
  };
  const sync = (p) => p.evaluate(async () => { await MS.sync.now(); return MS.sync.state.status; });

  // ---- Таймер прежней версии ({space, start} в ms:timer) переносится в общие настройки.
  const legacyStart = Date.now() - 7 * 60000;
  const L = await mk(`if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); localStorage.setItem('ms:timer', JSON.stringify({ space: 'work-1', start: ${legacyStart} })); }`);
  const leg = await L.evaluate(() => ({ r: MS.time.running(), mirror: JSON.parse(localStorage.getItem('ms:timer')), pill: !document.querySelector('#timer-pill').hidden }));
  check('старый таймер перенесён в настройки', leg.r && leg.r.space === 'work-1' && Math.abs(leg.r.start - legacyStart) < 5 && leg.mirror.id === 'timer' && leg.pill, JSON.stringify(leg));
  await L.close();

  const A = await mk();
  await A.evaluate(() => {
    const d = MS.store.doc('work-1');
    const t = (id, title) => MS.store.put(d, { id, type: 'task', listId: 'inbox', title, note: '', due: '', done: false, doneAt: 0, pinned: false, subs: [], order: 1 });
    t('t1', 'Вёрстка'); t('t2', 'Созвон'); t('t3', 'Почта');
  });
  await A.evaluate(() => document.querySelector('[data-view="tasks"]').click());
  await sleep(200);
  check('по умолчанию ▶ у задач нет', await A.evaluate(() => !document.querySelector('.task [data-act="play"]')));

  // ---- Настройки → «Учёт времени»: по задачам.
  await A.click('[data-act="settings"]');
  await sleep(350);
  await A.click('[data-set-tab="more"]');
  await A.click('[data-tm-set="task"]');
  await sleep(150);
  await A.keyboard.press('Escape');
  await sleep(350);
  check('режим «по задачам»: ▶ у каждой задачи', await A.evaluate(() => MS.cfg.timeMode === 'task' && document.querySelectorAll('.task [data-act="play"]').length === 3));

  // ---- ▶ у задачи: таймер в общих настройках, строка подсвечена, в пилюле название задачи.
  await A.evaluate(() => document.querySelector('.task[data-id="t1"] [data-act="play"]').click());
  await sleep(300);
  const run1 = await A.evaluate(() => ({
    item: MS.store.settings().items.timer, mirror: JSON.parse(localStorage.getItem('ms:timer')),
    timing: document.querySelector('.task[data-id="t1"]').classList.contains('is-timing'),
    btn: document.querySelector('.task[data-id="t1"] [data-act="play"]').getAttribute('aria-pressed'),
    pill: document.querySelector('.tp-space').textContent,
  }));
  check('таймер по задаче — запись в settings.json', run1.item && run1.item.type === 'timer' && run1.item.task === 't1' && run1.item.space === 'work-1' && run1.mirror.task === 't1', JSON.stringify(run1.item));
  check('строка задачи подсвечена, кнопка — «стоп»', run1.timing && run1.btn === 'true');
  check('в пилюле — название задачи', run1.pill === 'Вёрстка', run1.pill);

  // ---- ▶ у другой задачи: прошлое записывается на свою задачу, новый таймер — на эту.
  await A.evaluate(() => { MS.store.settings().items.timer.start = Date.now() - 30 * 60000; });
  await A.evaluate(() => document.querySelector('.task[data-id="t2"] [data-act="play"]').click());
  await sleep(300);
  const sw = await A.evaluate(() => {
    const d = MS.store.doc('work-1');
    return { e: MS.store.items(d, 'time').map((x) => ({ task: x.task, m: x.minutes, id: x.id })), r: MS.time.running() };
  });
  check('переключение: 30 мин записаны на первую задачу', sw.e.length === 1 && sw.e[0].task === 't1' && sw.e[0].m === 30 && /^time-/.test(sw.e[0].id), JSON.stringify(sw.e));
  check('таймер теперь на второй задаче', sw.r && sw.r.task === 't2');
  // ■ у той же задачи — стоп.
  await A.evaluate(() => { MS.store.settings().items.timer.start = Date.now() - 10 * 60000; });
  await A.evaluate(() => document.querySelector('.task[data-id="t2"] [data-act="play"]').click());
  await sleep(300);
  const st2 = await A.evaluate(() => ({ r: MS.time.running(), m: MS.time.minutesByTask(MS.store.doc('work-1')), pill: document.querySelector('#timer-pill').hidden }));
  check('стоп у задачи: время на задаче, пилюли нет', !st2.r && st2.m.t2 === 10 && st2.m.t1 === 30 && st2.pill, JSON.stringify(st2));
  const chip = await A.evaluate(() => document.querySelector('.task[data-id="t1"] .chip.time')?.textContent);
  check('время на задаче видно в списке', chip === '30 мин', String(chip));

  // ---- Окно задачи: «Учтено …», добавить время прямо там.
  await A.evaluate(() => document.querySelector('.task[data-id="t1"] [data-act="open"]').click());
  await sleep(400);
  check('в окне задачи — сколько учтено', await A.evaluate(() => /Учтено 30 мин/.test(document.querySelector('#ts-timebox').textContent)));
  await A.evaluate(() => document.querySelector('[data-tt="add"]').click());
  await sleep(100);
  await A.type('.tt-form input[name="d"]', '1:15');
  await A.keyboard.press('Enter');
  await sleep(300);
  const after = await A.evaluate(() => ({ box: document.querySelector('#ts-timebox').textContent, chip: document.querySelector('.task[data-id="t1"] .chip.time')?.textContent }));
  check('время добавлено вручную из окна задачи', /Учтено 1 ч 45 мин/.test(after.box) && after.chip === '1 ч 45 мин', JSON.stringify(after));
  check('после добавления поле закрылось', await A.evaluate(() => document.querySelector('.tt-form').hidden));
  await A.evaluate(() => document.querySelector('[data-tt="add"]').click());
  await sleep(100);
  await A.type('.tt-form input[name="d"]', 'много');
  await A.keyboard.press('Enter');
  await sleep(200);
  check('непонятное время — подсказка, запись не создана', await A.evaluate(() => [...document.querySelectorAll('.toast')].some((t) => /Не понял/.test(t.textContent)) && MS.time.minutesByTask(MS.store.doc('work-1')).t1 === 105));
  await A.keyboard.press('Escape');
  await sleep(300);

  // ---- Разбор длительности.
  const pd = await A.evaluate(() => ['90', '1:30', '1ч 30м', '1,5 ч', '45 мин', '2ч', '2 часа', 'abc', '', '1:75'].map((x) => MS.time.parseDuration(x)));
  check('разбор длительности', JSON.stringify(pd) === JSON.stringify([90, 90, 90, 90, 45, 120, 120, null, null, null]), JSON.stringify(pd));

  // ---- «Сделано»: записи за период, добавить и поправить вручную.
  await A.evaluate(() => document.querySelector('[data-view="journal"]').click());
  await sleep(300);
  check('в «Сделано» записи времени работы', await A.evaluate(() => document.querySelectorAll('.time-log .time-entry').length === 3));
  await A.click('[data-act="time-add"]');
  await sleep(400);
  await A.type('#te-form input[name="d"]', '45 мин');
  await A.type('#te-form input[name="note"]', 'почта и счета');
  await A.click('#te-form .btn.primary');
  await sleep(300);
  const added = await A.evaluate(() => MS.store.items(MS.store.doc('work-1'), 'time').find((x) => x.note === 'почта и счета'));
  check('запись без задачи добавлена', added && added.minutes === 45 && !added.task, JSON.stringify(added));
  await A.evaluate((id) => document.querySelector(`[data-time-id="${id}"]`).click(), added.id);
  await sleep(400);
  check('правка: поля заполнены', await A.evaluate(() => document.querySelector('#te-form input[name="d"]').value === '0:45' && document.querySelector('#te-form input[name="note"]').value === 'почта и счета'));
  await A.evaluate(() => { const f = document.querySelector('#te-form'); f.elements.d.value = '1:00'; f.elements.task.value = 't3'; });
  await A.click('#te-form .btn.primary');
  await sleep(300);
  const edited = await A.evaluate((id) => MS.store.doc('work-1').items[id], added.id);
  check('запись поправлена: час и задача', edited.minutes === 60 && edited.task === 't3', JSON.stringify(edited));
  await A.evaluate((id) => document.querySelector(`[data-time-id="${id}"]`).click(), added.id);
  await sleep(400);
  await A.click('#te-del');
  await sleep(300);
  check('запись удалена', await A.evaluate((id) => MS.store.doc('work-1').items[id].deleted === true, added.id));
  check('CSV времени: задача в отдельной колонке', await A.evaluate(() => /;Минуты;Часы;Задача;Заметка/.test(MS.features.timeCsv(MS.store.spaces())) && /;30;0,50;Вёрстка;/.test(MS.features.timeCsv(MS.store.spaces()))));
  await A.screenshot({ path: __dirname + '/out/stage3-journal.png' });

  // ---- Один таймер на все устройства: B видит таймер A и может его остановить; запись одна.
  await A.evaluate(() => { MS.time.start('work-1', 't3'); MS.store.settings().items.timer.start = Date.now() - 20 * 60000; MS.store.save(MS.SETTINGS); });
  check('синхронизация A', (await sync(A)) === 'ok');
  const B = await mk();
  check('синхронизация B', (await sync(B)) === 'ok');
  await sleep(300);
  const onB = await B.evaluate(() => ({
    r: MS.time.running(), else: MS.time.elsewhere(MS.time.running()),
    pill: !document.querySelector('#timer-pill').hidden, label: document.querySelector('#timer-pill').getAttribute('aria-label') || '',
  }));
  check('на втором устройстве идущий таймер виден', onB.r && onB.r.task === 't3' && onB.else && onB.pill && /на другом устройстве/.test(onB.label) && /«Почта»/.test(onB.label), JSON.stringify(onB));
  await B.click('#timer-pill');
  await sleep(300);
  // A не знает об остановке и тоже останавливает — запись должна остаться одна.
  await A.evaluate(() => MS.time.stop());
  await sync(B); await sync(A); await sync(B);
  const one = await A.evaluate(() => MS.store.items(MS.store.doc('work-1'), 'time').filter((x) => x.task === 't3' && !x.deleted).map((x) => x.minutes));
  const oneB = await B.evaluate(() => MS.store.items(MS.store.doc('work-1'), 'time').filter((x) => x.task === 't3' && !x.deleted).map((x) => x.minutes));
  check('остановили на двух устройствах — запись одна', one.length === 1 && oneB.length === 1 && one[0] === 20, JSON.stringify({ one, oneB }));
  check('таймер остановлен везде', await A.evaluate(() => !MS.time.running()) && await B.evaluate(() => !MS.time.running()));
  // Таймер, запущенный на B, после синхронизации появляется на A.
  await B.evaluate(() => MS.time.start('work-2'));
  await sync(B); await sync(A);
  await sleep(200);
  check('таймер с B появился на A', await A.evaluate(() => { const r = MS.time.running(); return !!r && r.space === 'work-2' && !document.querySelector('#timer-pill').hidden && JSON.parse(localStorage.getItem('ms:timer')).space === 'work-2'; }));
  await A.screenshot({ path: __dirname + '/out/stage3-remote-timer.png' });

  check('ошибок в консоли нет', errs.length === 0, errs.join(' ; '));
  console.log(res.join('\n'));
  await browser.close();
})().catch((e) => { console.log(res.join('\n')); console.error('CRASH', e.message); process.exit(1); });
