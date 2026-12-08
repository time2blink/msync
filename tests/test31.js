// Этап 8 «Связи и план дня»: связи «связано / ждёт / блокирует / часть задачи / подзадача» между спейсами
// (обратная сторона считается, круг не даём, перенос в другой спейс и в сейф), окно задачи и заметки,
// подсказки после закрытия; «План дня»: задачи всех спейсов, свой порядок и время в записи дня, заметка дня,
// добавление поиском, «Завтра», перенос незаконченного, «Сделано сегодня»; синхронизация на второе устройство.
const puppeteer = require('puppeteer-core');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const res = [];
const check = (n, ok, x = '') => res.push((ok ? 'PASS  ' : 'FAIL  ') + n + '  ' + x);

// Имитация GitHub (как в test29.js).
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
  const toastText = (p) => p.evaluate(() => document.querySelector('#toast').textContent);
  const A = await mk();

  // Данные: два спейса, задачи и заметка.
  const ctx = await A.evaluate(() => {
    const S = MS.store, [d1, d2] = S.spaces();
    const iso = (n) => { const x = new Date(); x.setDate(x.getDate() + n); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
    const l1 = S.items(d1, 'list')[0].id, l2 = S.items(d2, 'list')[0].id;
    const t = (d, l, id, title, extra = {}) => S.put(d, { id, type: 'task', listId: l, title, note: '', done: false, doneAt: 0, pinned: false, subs: [], order: 1, ...extra });
    t(d1, l1, 'tA', 'Согласовать макет');
    t(d1, l1, 'tB', 'Сверстать лендинг');
    t(d1, l1, 'tP', 'Запуск сайта');
    t(d2, l2, 'tC', 'Купить домен');
    t(d2, l2, 'tD', 'Настроить почту');
    S.put(d1, { id: 'nN', type: 'note', title: 'Требования к сайту', body: 'текст', pinned: false });
    return { s1: d1.id, s2: d2.id, today: iso(0), tomorrow: iso(1) };
  });
  const { s1, s2 } = ctx;

  // ---- Ядро: обе стороны, замена вида, круг, заметки.
  const core = await A.evaluate((s1, s2) => {
    const R = MS.rels, S = MS.store, d1 = S.doc(s1), d2 = S.doc(s2);
    const view = (s, id) => R.of(R.index(S.spaces()), s, id).map((r) => r.k + ':' + r.id).sort().join(',');
    const out = {};
    out.link = R.link(d1, d1.items.tB, s2, 'tC', 'waits');
    out.b = view(s1, 'tB'); out.c = view(s2, 'tC');
    out.relB = JSON.stringify(d1.items.tB.rel); out.relC = d2.items.tC.rel || null;
    out.replace = R.link(d2, d2.items.tC, s1, 'tB', 'waits'); // теперь C ждёт B — прежняя связь заменяется
    out.b2 = view(s1, 'tB'); out.relB2 = d1.items.tB.rel || null;
    out.self = R.link(d1, d1.items.tA, s1, 'tA', 'rel');
    // Круг через три задачи: A ждёт B, B ждёт D, тогда «D ждёт A» и «A блокирует D» — нельзя.
    R.link(d1, d1.items.tA, s1, 'tB', 'waits');
    R.link(d1, d1.items.tB, s2, 'tD', 'waits');
    out.cycle3 = R.link(d2, d2.items.tD, s1, 'tA', 'waits');
    out.cycle3b = R.link(d1, d1.items.tA, s2, 'tD', 'blocks');
    // У пары одна связь: «B ждёт A» заменяет «A ждёт B», круга тут нет.
    out.pair = R.link(d1, d1.items.tB, s1, 'tA', 'waits');
    out.pairA = view(s1, 'tA');
    out.swap = R.link(d1, d1.items.tA, s1, 'tB', 'blocks'); // то же самое с другой стороны — заменяет, не круг
    out.swapA = view(s1, 'tA');
    R.unlink(d1, d1.items.tB, s2, 'tD');
    R.unlink(d1, d1.items.tB, s1, 'tA');
    R.link(d1, d1.items.tA, s2, 'tD', 'waits'); // дальше: A ждёт D
    out.note = R.link(d1, d1.items.nN, s1, 'tP', 'waits');
    out.noteRel = R.link(d1, d1.items.nN, s1, 'tP', 'rel');
    out.blockedA = R.blockers(R.index(S.spaces()), s1, 'tA').map((r) => r.id).join(',');
    // Убрать связь с той стороны, где она не записана.
    R.unlink(d1, d1.items.tP, s1, 'nN');
    out.afterUnlink = view(s1, 'nN');
    // Чужие значения в rel не считаются связями.
    d1.items.tP.rel = [{ s: '"><img>', id: 'x', k: 'rel' }, { s: s1, id: 'tA', k: 'evil' }];
    out.bad = view(s1, 'tP');
    delete d1.items.tP.rel;
    return out;
  }, s1, s2);
  check('связь «ждёт» видна с двух сторон, записана у одной', core.link === true && core.b === 'waits:tC' && core.c === 'blocks:tB' && core.relC === null, JSON.stringify([core.b, core.c, core.relB]));
  check('новая связь той же пары заменяет прежнюю', core.replace === true && core.b2 === 'blocks:tC' && core.relB2 === null, JSON.stringify([core.b2, core.relB2]));
  check('с самой собой нельзя', /самой/.test(core.self), core.self);
  check('круг через три задачи не даём («ждёт» и «блокирует»)', /круг/.test(core.cycle3) && /круг/.test(core.cycle3b), JSON.stringify([core.cycle3, core.cycle3b]));
  check('у пары одна связь: новая заменяет прежнюю, круга нет', core.pair === true && core.pairA === 'blocks:tB' && core.swap === true && core.swapA === 'blocks:tB', JSON.stringify([core.pair, core.pairA, core.swap, core.swapA]));
  check('заметка — только «связано с»', /только задачи/.test(core.note) && core.noteRel === true, JSON.stringify([core.note, core.noteRel]));
  check('кого задача ждёт (незакрытое)', core.blockedA === 'tD', core.blockedA);
  check('связь убирается и с той стороны, где не записана', core.afterUnlink === '', core.afterUnlink);
  check('чужие значения в rel не становятся связями', core.bad === '', core.bad);

  // ---- Строка задачи: «ждёт», подзадачи.
  await A.evaluate((s1, s2) => {
    const R = MS.rels, S = MS.store, d1 = S.doc(s1), d2 = S.doc(s2);
    R.link(d1, d1.items.tB, s1, 'tP', 'part');
    R.link(d2, d2.items.tC, s1, 'tP', 'part');
  }, s1, s2);
  await A.click('.views [data-view="tasks"]');
  await sleep(300);
  const chips = await A.evaluate(() => ({
    a: [...document.querySelectorAll('[data-id="tA"] .t-meta .chip')].map((c) => c.textContent.trim()),
    p: [...document.querySelectorAll('[data-id="tP"] .t-meta .chip')].map((c) => c.textContent.trim()),
    b: [...document.querySelectorAll('[data-id="tB"] .t-meta .chip')].map((c) => c.textContent.trim()),
  }));
  check('в строке: «ждёт «…»», подзадачи 0/2, «↑ большая задача»', chips.a.includes('ждёт «Настроить почту»') && chips.p.includes('0/2') && chips.b.some((x) => x === '↑ Запуск сайта'), JSON.stringify(chips));

  // ---- Окно задачи: связать поиском, открыть связанную, убрать с отменой.
  await A.evaluate(() => document.querySelector('[data-id="tP"] [data-act="open"]').click());
  await sleep(500);
  const box0 = await A.evaluate(() => ({ head: (document.querySelector('#ts-rels .rels-head') || {}).textContent, rows: [...document.querySelectorAll('#ts-rels .rel-list li')].map((li) => li.querySelector('.rel-k').textContent + '|' + li.querySelector('.rel-open').textContent.trim() + '|' + ((li.querySelector('.chip') || {}).textContent || '')) }));
  check('окно задачи: подзадачи из двух спейсов, счёт 0/2', /подзадачи 0\/2/.test(box0.head) && box0.rows.join(';') === 'Подзадача|Купить домен|Работа 2;Подзадача|Сверстать лендинг|', JSON.stringify(box0));
  await A.select('#ts-rels .rel-kind', 'rel');
  await A.type('#ts-rels [data-picker] input', 'требования');
  await sleep(200);
  const found = await A.evaluate(() => [...document.querySelectorAll('#rel-pick-list li')].map((x) => x.textContent.trim()));
  await A.keyboard.press('Enter');
  await sleep(300);
  const box1 = await A.evaluate(() => [...document.querySelectorAll('#ts-rels .rel-list li')].map((li) => li.dataset.k + ':' + li.dataset.id));
  check('поиск нашёл заметку, Enter связал', found.length === 1 && /Требования к сайту/.test(found[0]) && box1.includes('rel:nN'), JSON.stringify([found, box1]));
  await A.select('#ts-rels .rel-kind', 'waits');
  await A.type('#ts-rels [data-picker] input', 'требования');
  await sleep(200);
  const onlyTasks = await A.evaluate(() => document.querySelector('#rel-pick-list').textContent);
  check('для «Ждёт» заметки не ищутся', /Ничего не нашлось/.test(onlyTasks), onlyTasks);
  await A.evaluate(() => { const i = document.querySelector('#ts-rels [data-picker] input'); i.value = ''; i.dispatchEvent(new Event('input')); });
  // Убрать подзадачу из другого спейса и вернуть.
  await A.evaluate(() => document.querySelector('#ts-rels .rel-list li[data-id="tC"] [data-rel-del]').click());
  await sleep(250);
  const del = await A.evaluate(() => [...document.querySelectorAll('#ts-rels .rel-list li')].map((li) => li.dataset.id).join(','));
  await A.click('#toast [data-undo]');
  await sleep(250);
  const back = await A.evaluate(() => [...document.querySelectorAll('#ts-rels .rel-list li')].map((li) => li.dataset.k + ':' + li.dataset.id).sort().join(','));
  check('убрать связь и вернуть отменой', !del.includes('tC') && back === 'rel:nN,sub:tB,sub:tC', JSON.stringify([del, back]));
  // Открыть связанную задачу из другого спейса.
  await A.evaluate(() => document.querySelector('#ts-rels .rel-list li[data-id="tC"] [data-rel-open]').click());
  await sleep(500);
  const opened = await A.evaluate(() => ({ space: MS.cfg.space, title: (document.querySelector('#ts-title') || {}).value, k: [...document.querySelectorAll('#ts-rels .rel-list li')].map((li) => li.querySelector('.rel-k').textContent).join(',') }));
  check('связанная задача открывается в своём спейсе, у неё «Ждёт» и «Часть задачи»', opened.space === s2 && opened.title === 'Купить домен' && opened.k === 'Ждёт,Часть задачи', JSON.stringify(opened));
  await A.keyboard.press('Escape');
  await sleep(300);

  // ---- Окно заметки: только «связано с», связанные задачи видны.
  await A.click(`[data-space="${s1}"]`);
  await sleep(200);
  await A.click('.views [data-view="notes"]');
  await sleep(250);
  await A.evaluate(() => document.querySelector('[data-id="nN"] [data-act="open"], [data-id="nN"] .n-open, [data-id="nN"] button').click());
  await sleep(500);
  const nbox = await A.evaluate(() => ({ kinds: !!document.querySelector('#ns-rels .rel-kind'), rows: [...document.querySelectorAll('#ns-rels .rel-list li')].map((li) => li.querySelector('.rel-k').textContent + ':' + li.dataset.id) }));
  check('в заметке: связь с задачей видна, выбора вида нет', !nbox.kinds && nbox.rows.join() === 'Связано с:tP', JSON.stringify(nbox));
  await A.keyboard.press('Escape');
  await sleep(300);

  // ---- Закрыть задачу, которую ждут: подсказка «Можно браться» (C ждёт B).
  await A.click('.views [data-view="tasks"]');
  await sleep(250);
  await A.evaluate(() => document.querySelector('[data-id="tB"] [data-act="toggle"]').click());
  await sleep(700);
  const t1 = await toastText(A);
  check('после закрытия: «Можно браться» за ту, что ждала (из другого спейса)', /Можно браться: «Купить домен»/.test(t1), t1);
  await A.click('#toast [data-undo]');
  await sleep(300);
  await A.evaluate(() => document.querySelector('[data-id="tA"] [data-act="toggle"]').click());
  await sleep(700);
  const t2 = await toastText(A);
  check('закрыли задачу, которая ждала: предупреждение', /ждала «Настроить почту» — та ещё не сделана/.test(t2), t2);
  await A.click('#toast [data-undo]');
  await sleep(300);

  // ---- Перенос в другой спейс: связи идут за задачей; в сейф — рвутся.
  const mv = await A.evaluate((s1, s2) => {
    const S = MS.store, F = MS.features, R = MS.rels;
    F.moveItem(S.doc(s2), S.doc(s1), 'tD');
    const a = JSON.stringify(S.doc(s1).items.tA.rel);
    const idx = R.index(S.spaces());
    return { a, dSide: R.of(idx, s1, 'tD').map((r) => r.k + ':' + r.id).join() };
  }, s1, s2);
  check('перенос в другой спейс: ссылка на задачу на новом месте', mv.a.includes(`"s":"${s1}","id":"tD"`) && mv.dSide === 'blocks:tA', JSON.stringify(mv));
  await A.evaluate(async () => { await MS.vaultApi.create('длинная фраза для сейфа'); });
  const vm = await A.evaluate((s1) => {
    const S = MS.store, F = MS.features;
    F.moveItem(S.doc(s1), MS.vault.doc, 'tD');
    return { a: S.doc(s1).items.tA.rel ? JSON.stringify(S.doc(s1).items.tA.rel) : '', d: MS.vault.doc.items.tD.rel || null };
  }, s1);
  check('перенос в сейф: связи рвутся с обеих сторон', !vm.a.includes('tD') && vm.d === null, JSON.stringify(vm));

  // ---- План дня.
  await A.evaluate((s1, s2, t) => {
    const S = MS.store, d1 = S.doc(s1), d2 = S.doc(s2);
    Object.assign(d1.items.tA, { plan: t }); S.put(d1, d1.items.tA);
    Object.assign(d1.items.tB, { plan: t }); S.put(d1, d1.items.tB);
    Object.assign(d2.items.tC, { due: t }); S.put(d2, d2.items.tC);
  }, s1, s2, ctx.today);
  await A.click('.views [data-view="today"]');
  await sleep(300);
  const pv = await A.evaluate(() => ({ label: document.querySelector('.views [data-view="today"]').textContent.trim(), keys: [...document.querySelectorAll('.plan-row')].map((r) => r.dataset.key.split(':')[1]), date: document.querySelector('.plan-date').textContent }));
  check('«План дня»: задачи двух спейсов', pv.label === 'План дня' && pv.keys.length === 3 && ['tA', 'tB', 'tC'].every((k) => pv.keys.includes(k)) && pv.date.length > 5, JSON.stringify(pv));
  // Порядок стрелками на ручке: пишется в запись дня, задачи не трогаются.
  const ordBefore = await A.evaluate((s1) => MS.store.doc(s1).items.tB.updatedAt, s1);
  const last = pv.keys[2];
  await A.focus(`.plan-row[data-key$=":${last}"] [data-grip]`);
  await A.keyboard.press('ArrowUp');
  await sleep(250);
  await A.keyboard.press('ArrowUp');
  await sleep(250);
  const ord = await A.evaluate((t, s1) => ({ keys: [...document.querySelectorAll('.plan-row')].map((r) => r.dataset.key.split(':')[1]), rec: MS.store.settings().items['dp-' + t.replace(/-/g, '')], focus: document.activeElement && document.activeElement.closest('.plan-row') && document.activeElement.closest('.plan-row').dataset.key, bAt: MS.store.doc(s1).items.tB.updatedAt }), ctx.today, s1);
  check('порядок стрелками: задача наверху, порядок в записи дня, фокус на ручке', ord.keys[0] === last && ord.rec && ord.rec.type === 'dayplan' && ord.rec.order[0].endsWith(':' + last) && ord.focus.endsWith(':' + last) && ord.bAt === ordBefore, JSON.stringify(ord).slice(0, 220));
  // Время начала.
  await A.evaluate(() => document.querySelector('.plan-row[data-key$=":tC"] [data-act="plan-time"]').click());
  await sleep(150);
  await A.evaluate(() => { const i = document.querySelector('.plan-time-in'); i.value = '09:30'; i.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); });
  await sleep(300);
  const tm = await A.evaluate((t) => ({ heads: [...document.querySelectorAll('.plan-list .list-head h3')].map((h) => h.textContent), first: document.querySelector('.plan-row').dataset.key, time: document.querySelector('.plan-row .plan-time').textContent, grip: !!document.querySelector('.plan-row[data-key$=":tC"] [data-grip]'), rec: MS.store.settings().items['dp-' + t.replace(/-/g, '')].times }), ctx.today);
  check('время начала: задача в «По времени», без ручки, время в записи дня', tm.heads.join() === 'По времени,В течение дня' && tm.first.endsWith(':tC') && tm.time === '09:30' && !tm.grip && Object.values(tm.rec).join() === '09:30', JSON.stringify(tm));
  await A.evaluate(() => document.querySelector('.plan-row[data-key$=":tC"] [data-act="plan-time"]').click());
  await sleep(150);
  await A.evaluate(() => { const i = document.querySelector('.plan-time-in'); i.value = '10:00'; i.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); });
  await sleep(250);
  const esc = await A.evaluate(() => document.querySelector('.plan-row[data-key$=":tC"] .plan-time').textContent);
  check('Esc в поле времени — без изменений', esc === '09:30', esc);
  // Заметка дня.
  await A.type('#plan-note', 'Главное — макет');
  await sleep(700);
  const note = await A.evaluate((t) => MS.store.settings().items['dp-' + t.replace(/-/g, '')].note, ctx.today);
  check('заметка дня сохраняется в записи дня', note === 'Главное — макет', note);
  // Добавить в план поиском (задача без срока из другого спейса).
  await A.evaluate((s2) => { const S = MS.store, d2 = S.doc(s2); S.put(d2, { id: 'tE', type: 'task', listId: S.items(d2, 'list')[0].id, title: 'Оплатить хостинг', note: '', done: false, doneAt: 0, pinned: false, subs: [], order: 2 }); }, s2);
  await A.click('.views [data-view="today"]');
  await sleep(200);
  await A.type('[data-picker="plan-pick"] input', 'хостинг');
  await sleep(200);
  const pf = await A.evaluate(() => [...document.querySelectorAll('#plan-pick-list li')].map((x) => x.textContent.trim()));
  await A.keyboard.press('Enter');
  await sleep(300);
  const added = await A.evaluate((s2) => ({ plan: MS.store.doc(s2).items.tE.plan, row: !!document.querySelector('.plan-row[data-key$=":tE"]'), focus: document.activeElement && document.activeElement.closest('[data-picker="plan-pick"]') !== null }), s2);
  check('добавить в план поиском: из другого спейса, фокус в строке поиска', pf.length === 1 && /Оплатить хостинг/.test(pf[0]) && added.plan === ctx.today && added.row && added.focus, JSON.stringify([pf, added]));
  await A.type('[data-picker="plan-pick"] input', 'макет');
  await sleep(200);
  const skipIn = await A.evaluate(() => document.querySelector('#plan-pick-list').textContent);
  check('то, что уже в плане, поиск не предлагает', /Ничего не нашлось/.test(skipIn), skipIn);
  await A.evaluate(() => { const i = document.querySelector('[data-picker="plan-pick"] input'); i.value = ''; i.dispatchEvent(new Event('input')); });
  // Открыть задачу из плана: экран остаётся, спейс — её.
  await A.evaluate(() => document.querySelector('.plan-row[data-key$=":tE"] [data-act="today-open"]').click());
  await sleep(500);
  const op = await A.evaluate(() => ({ view: !!document.querySelector('.plan-bar'), space: MS.cfg.space, title: (document.querySelector('#ts-title') || {}).value }));
  check('задача из плана открывается, «План дня» остаётся на экране', op.view && op.space === s2 && op.title === 'Оплатить хостинг', JSON.stringify(op));
  await A.keyboard.press('Escape');
  await sleep(300);
  // Отметить выполненной: уходит в «Сделано сегодня», возвращается оттуда.
  await A.evaluate(() => document.querySelector('.plan-row[data-key$=":tE"] [data-act="today-done"]').click());
  await sleep(300);
  const dn = await A.evaluate(() => ({ row: !!document.querySelector('.plan-row[data-key$=":tE"]'), done: document.querySelector('.plan-done summary') && document.querySelector('.plan-done summary').textContent }));
  check('выполненная — в «Сделано сегодня»', !dn.row && /Сделано сегодня · 1/.test(dn.done), JSON.stringify(dn));
  await A.evaluate(() => { document.querySelector('.plan-done').open = true; document.querySelector('.plan-done [data-act="plan-undone"]').click(); });
  await sleep(300);
  check('из «Сделано сегодня» возвращается в план', await A.evaluate(() => !!document.querySelector('.plan-row[data-key$=":tE"]')), '');
  // Завтра: свой план, добавление поиском ставит завтрашнюю дату.
  await A.click('[data-act="plan-day"][data-day="tomorrow"]');
  await sleep(250);
  const tom0 = await A.evaluate(() => ({ carry: !!document.querySelector('[data-act="plan-carry"]'), date: document.querySelector('.plan-date').textContent }));
  await A.evaluate((s1) => { const S = MS.store, d1 = S.doc(s1); S.put(d1, { id: 'tF', type: 'task', listId: S.items(d1, 'list')[0].id, title: 'Созвон с заказчиком', note: '', done: false, doneAt: 0, pinned: false, subs: [], order: 3 }); }, s1);
  await A.type('[data-picker="plan-pick"] input', 'созвон');
  await sleep(200);
  await A.keyboard.press('Enter');
  await sleep(300);
  const tom1 = await A.evaluate((s1) => MS.store.doc(s1).items.tF.plan, s1);
  check('«Завтра»: без «на завтра», задача берётся в план на завтра', !tom0.carry && tom1 === ctx.tomorrow && tom0.date !== pv.date, JSON.stringify([tom0, tom1]));
  await A.click('[data-act="plan-day"][data-day="today"]');
  await sleep(250);
  // Незаконченное — на завтра, и отмена.
  const before = await A.evaluate((s1, s2) => { const S = MS.store; return [S.doc(s1).items.tA.plan, S.doc(s2).items.tC.due, S.doc(s2).items.tC.plan || ''].join(); }, s1, s2);
  await A.click('[data-act="plan-carry"]');
  await sleep(300);
  const car = await A.evaluate((s1, s2, t) => { const S = MS.store; return { rows: document.querySelectorAll('.plan-row').length, a: S.doc(s1).items.tA.plan, c: S.doc(s2).items.tC.due, tom: (S.settings().items['dp-' + t.replace(/-/g, '')] || {}).order || [], toast: document.querySelector('#toast').textContent }; }, s1, s2, ctx.tomorrow);
  check('«Незаконченное — на завтра»: план и срок на завтра, сегодня пусто', car.rows === 0 && car.a === ctx.tomorrow && car.c === ctx.tomorrow && car.tom.length >= 4 && /На завтра: 4 задачи/.test(car.toast), JSON.stringify(car).slice(0, 220));
  await A.click('#toast [data-undo]');
  await sleep(300);
  const after = await A.evaluate((s1, s2) => { const S = MS.store; return [S.doc(s1).items.tA.plan, S.doc(s2).items.tC.due, S.doc(s2).items.tC.plan || ''].join(); }, s1, s2);
  check('отмена переноса возвращает даты', after === before && (await A.evaluate(() => document.querySelectorAll('.plan-row').length)) === 4, after);

  // ---- Синхронизация: запись дня и связи — на втором устройстве.
  check('синхронизация A', (await sync(A)) === 'ok');
  const files = [...repo.entries()].map(([k, v]) => [k, Buffer.from(v.content, 'base64').toString('utf8')]);
  const st = files.find(([k]) => /settings\.json$/.test(k));
  check('в settings.json — запись дня с порядком, временем и заметкой', !!st && /"type":\s*"dayplan"/.test(st[1]) && st[1].includes('Главное — макет') && st[1].includes('09:30'), st ? st[0] : 'нет');
  const B = await mk();
  check('синхронизация B', (await sync(B)) === 'ok');
  await B.click('.views [data-view="today"]');
  await sleep(300);
  const onB = await B.evaluate(() => ({ note: document.querySelector('#plan-note').value, first: (document.querySelector('.plan-row') || { dataset: {} }).dataset.key || '', time: (document.querySelector('.plan-row .plan-time.on') || {}).textContent }));
  check('на втором устройстве: заметка дня, время и порядок', onB.note === 'Главное — макет' && onB.first.endsWith(':tC') && onB.time === '09:30', JSON.stringify(onB));
  await B.click('.views [data-view="tasks"]');
  await sleep(250);
  const bChips = await B.evaluate(() => [...document.querySelectorAll('[data-id="tP"] .t-meta .chip')].map((c) => c.textContent.trim()));
  check('на втором устройстве: подзадачи у большой задачи', bChips.includes('0/2'), JSON.stringify(bChips));

  check('ошибок в консоли нет', errs.length === 0, errs.join(' ; '));
  console.log(res.join('\n'));
  await browser.close();
})().catch((e) => { console.log(res.join('\n')); console.error('CRASH', e.message); process.exit(1); });
