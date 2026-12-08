// Этап 14 «Валюты и доходы»: основная валюта, другие валюты с курсом, курс в записи на день записи,
// доходы, «нет курса», окно «Валюты», окно записи (расход/доход, валюта, курс), подписка в валюте, CSV,
// «Итоги года», «Коллекции», второе устройство, проверка чужих данных.
const puppeteer = require('puppeteer-core');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const res = [];
const check = (n, ok, x = '') => res.push((ok ? 'PASS  ' : 'FAIL  ') + n + '  ' + x);

// Имитация GitHub (как в test28.js).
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
  const text = (p, sel) => p.evaluate((s) => { const e = document.querySelector(s); return e ? e.textContent.replace(/\s+/g, ' ').trim() : null; }, sel);
  const A = await mk();
  const T = await A.evaluate(() => {
    const p = (n) => String(n).padStart(2, '0'), d = new Date(), iso = (x) => `${x.getFullYear()}-${p(x.getMonth() + 1)}-${p(x.getDate())}`;
    const y = new Date(d); y.setDate(d.getDate() - 1);
    return { today: iso(d), yest: iso(y), ym: iso(d).slice(0, 7) };
  });

  // ---- Разбор строки: знак, слово, код, курс, доход.
  const pure = await A.evaluate((T) => {
    const M = MS.money;
    const p = (s) => { const r = M.parse(s, T.today); return r.error ? 'ERR:' + r.error : [r.inc ? '+' : '-', r.amount, r.ccy, r.rate, r.title, r.cat].join('|'); };
    return {
      salary: p('+1000 $ зарплата'), euro: p('-20 евро обед'), sign: p('-15€ музей'), pre: p('-$20 кофе'),
      code: p('+1 200,50 USD фриланс'), tail: p('обед 300 грн #еда'), rate: p('+1000$ зп @17,85'), rate2: p('+500 usd премия курс 18'),
      plain: p('-500 кофе'), kilo: p('-1.5к лей такси'), badRate: p('+100 $ x @0'), rub: p('-300 руб. книга'),
    };
  }, T);
  check('«+1000 $ зарплата» — доход в долларах', pure.salary === '+|1000|USD|0|зарплата|', pure.salary);
  check('«евро», «€» после числа, «$» перед числом', pure.euro === '-|20|EUR|0|обед|' && pure.sign === '-|15|EUR|0|музей|' && pure.pre === '-|20|USD|0|кофе|', [pure.euro, pure.sign, pure.pre].join(' '));
  check('код USD, сумма в конце с «грн»', pure.code === '+|1200.5|USD|0|фриланс|' && pure.tail === '-|300|UAH|0|обед|еда', pure.code + ' ' + pure.tail);
  check('курс «@17,85» и «курс 18»', pure.rate === '+|1000|USD|17.85|зп|' && pure.rate2 === '+|500|USD|18|премия|', pure.rate + ' ' + pure.rate2);
  check('без валюты — основная; «1.5к лей»; «руб.»', pure.plain === '-|500||0|кофе|' && pure.kilo === '-|1500|MDL|0|такси|' && pure.rub === '-|300|RUB|0|книга|', [pure.plain, pure.kilo, pure.rub].join(' '));
  check('курс 0 — ошибка', /^ERR:Курс/.test(pure.badRate), pure.badRate);

  // ---- Первый вход в «Расходы»: выбор основной валюты.
  await A.evaluate(() => document.querySelector('[data-view="money"]').click()); await sleep(200);
  check('без записей — «В какой валюте считать?»', !!(await A.$('.money-setup')) && /RUB/.test(await text(A, '.money-bar [data-act="money-cur"]')));
  await A.evaluate(() => document.querySelector('[data-act="money-base"][data-code="MDL"]').click()); await sleep(200);
  const b1 = await A.evaluate(() => ({ base: MS.money.base(), sym: MS.money.currency(), set: MS.money.cfg().set, setup: !!document.querySelector('.money-setup'), btn: document.querySelector('[data-act="money-cur"]').textContent.trim() }));
  check('выбрали лей: основная MDL, вопрос пропал', b1.base === 'MDL' && b1.sym === 'лей' && b1.set && !b1.setup && /MDL/.test(b1.btn), JSON.stringify(b1));

  // ---- Курс по умолчанию и курс записи на день записи.
  const r1 = await A.evaluate((T) => {
    const M = MS.money, d = MS.store.doc('work-1');
    M.setRate('USD', 17.85, T.today);
    const a = M.add(d, M.parse('+1000 $ зарплата', T.today));
    M.setRate('USD', 18, T.today);
    const b = M.add(d, M.parse('-10 $ кофе #еда', T.today));
    return { a: [a.ccy, a.rate, a.inc, M.baseOf(a)], b: [b.ccy, b.rate, !!b.inc, M.baseOf(b)], list: M.cfg().list };
  }, T);
  check('курс записался в запись; новый курс старую не пересчитал', r1.a.join() === 'USD,17.85,true,17850' && r1.b.join() === 'USD,18,false,180' && r1.list.includes('USD'), JSON.stringify(r1));
  const r2 = await A.evaluate((T) => {
    const M = MS.money, d = MS.store.doc('work-1');
    const old = M.add(d, M.parse(`+500 $ старая премия ${T.yest.slice(8, 10)}.${T.yest.slice(5, 7)} @17`, T.today));
    const after1 = M.rateOf('USD');
    const nw = M.add(d, M.parse('+100 $ бонус @18,5', T.today));
    return { old: [old.rate, M.dateOf(old) === T.yest], after1, after2: M.rateOf('USD'), nw: nw.rate };
  }, T);
  check('курс из строки: у старой записи — свой, курс по умолчанию не трогает; у новой — становится им', r2.old.join() === '17,true' && r2.after1 === 18 && r2.nw === 18.5 && r2.after2 === 18.5, JSON.stringify(r2));
  // Убираем лишнее, чтобы считать было проще: остаются зарплата 1000 $ @17,85 и кофе 10 $ @18.
  await A.evaluate(() => { const d = MS.store.doc('work-1'); for (const it of MS.money.moneyOf(d)) if (/премия|бонус/.test(it.title)) MS.store.remove(d, it.id, true); });

  // ---- Экран: итоги, доход, «нет курса».
  await A.evaluate((T) => {
    const M = MS.money, d = MS.store.doc('work-1');
    M.add(d, M.parse('-350 обед #еда', T.today));
    M.add(d, M.parse('-15 € музей #развлечения', T.today));
  }, T);
  await A.evaluate(() => { document.querySelector('[data-view="tasks"]').click(); document.querySelector('[data-view="money"]').click(); }); await sleep(200);
  const v1 = await A.evaluate(() => ({
    total: document.querySelector('.ms-total').textContent.replace(/\s+/g, ' '),
    inc: (document.querySelector('.ms-inc') || {}).textContent || '',
    miss: (document.querySelector('.ms-miss') || {}).textContent || '',
    sal: [...document.querySelectorAll('.mx-row')].find((li) => /зарплата/.test(li.textContent)).querySelector('.mx-amt').textContent.replace(/\s+/g, ' '),
    head: [...document.querySelectorAll('.money-list .mb-head h3')].map((h) => h.textContent).join(),
    cats: [...document.querySelectorAll('.mc-name')].map((x) => x.textContent).join(),
  }));
  check('потрачено — только траты в лей: 350 + 10 $ × 18 = 530', /^530 лей$/.test(v1.total.trim()), v1.total);
  check('пришло 17 850 лей, остаток +17 320', /Пришло 17 850 лей/.test(v1.inc.replace(/\s/g, ' ')) && /\+17 320 лей/.test(v1.inc.replace(/\s/g, ' ')), v1.inc);
  check('доход в списке: +1 000 $ ≈ 17 850 лей; заголовок «Траты и доходы»', /\+1 000 \$/.test(v1.sal.replace(/\s/g, ' ')) && /≈ 17 850 лей/.test(v1.sal.replace(/\s/g, ' ')) && v1.head === 'Траты и доходы', v1.sal + ' / ' + v1.head);
  check('музей в евро без курса — «Без курса: 1 запись», в категориях его нет', /Без курса: 1 запись/.test(v1.miss) && !/Развлечения/.test(v1.cats), v1.miss + ' / ' + v1.cats);

  // ---- «Указать курс» → окно «Валюты» с курсором в курсе евро.
  await A.click('.ms-miss'); await sleep(250);
  const s1 = await A.evaluate(() => ({ focus: document.activeElement && document.activeElement.closest('.cur-row') ? document.activeElement.closest('.cur-row').dataset.code : '', rows: [...document.querySelectorAll('.cur-row')].map((r) => r.dataset.code).join() }));
  check('окно «Валюты»: EUR в списке, курсор в его курсе', s1.focus === 'EUR' && /USD/.test(s1.rows) && /EUR/.test(s1.rows), JSON.stringify(s1));
  await A.keyboard.type('19,4'); await A.keyboard.press('Tab'); await sleep(200);
  const s2 = await A.evaluate(() => ({ r: MS.money.rateOf('EUR'), when: document.querySelector('.cur-row[data-code="EUR"] .cur-when').textContent }));
  check('курс евро сохранён, видно «с …»', s2.r === 19.4 && /^с /.test(s2.when), JSON.stringify(s2));
  await A.evaluate(() => { const i = document.querySelector('.cur-row[data-code="USD"] .cur-rate input'); i.value = 'abc'; i.dispatchEvent(new Event('change', { bubbles: true })); }); await sleep(100);
  check('неверный курс не сохраняется', (await A.evaluate(() => MS.money.rateOf('USD'))) === 18.5 && /Курс — число/.test(await text(A, '#toast')));
  await A.select('#cur-add select', 'INR'); await A.evaluate(() => document.querySelector('#cur-add button').click()); await sleep(150);
  check('«Добавить валюту»: INR в списке, курса нет', await A.evaluate(() => MS.money.cfg().list.includes('INR') && /курса нет/.test(document.querySelector('.cur-row[data-code="INR"]').textContent)));
  await A.evaluate(() => document.querySelector('[data-cur-del="INR"]').click()); await sleep(150);
  check('«Убрать» валюту', await A.evaluate(() => !MS.money.cfg().list.includes('INR') && !document.querySelector('.cur-row[data-code="INR"]')));
  await A.evaluate(() => document.querySelector('#sheet [data-close]').click()); await sleep(250);
  const v2 = await A.evaluate(() => ({ total: document.querySelector('.ms-total').textContent.replace(/\s+/g, ' '), miss: !!document.querySelector('.ms-miss') }));
  check('после курса евро: 530 + 15 × 19,4 = 821, «без курса» пропало', /^821 лей$/.test(v2.total.trim()) && !v2.miss, JSON.stringify(v2));

  // ---- Окно записи: расход/доход, валюта, курс.
  await A.evaluate(() => [...document.querySelectorAll('.mx-row')].find((li) => /обед/.test(li.textContent)).querySelector('[data-act="money-open"]').click()); await sleep(300);
  const w1 = await A.evaluate(() => ({ kind: document.querySelector('[data-rs-inc="0"]').classList.contains('on'), ccy: document.querySelector('#rs-ccy').value, rate: !!document.querySelector('#rs-rate'), suf: document.querySelector('.tf-row[data-key="amount"] .tf-suffix').textContent }));
  check('окно записи: «Расход», валюта MDL, курса нет, у суммы «лей»', w1.kind && w1.ccy === 'MDL' && !w1.rate && w1.suf === 'лей', JSON.stringify(w1));
  await A.select('#rs-ccy', 'USD'); await sleep(150);
  const w2 = await A.evaluate(() => { const d = MS.store.doc('work-1'), it = MS.money.moneyOf(d).find((x) => x.title === 'обед'); return { ccy: it.ccy, rate: it.rate, inp: document.querySelector('#rs-rate').value, suf: document.querySelector('.tf-row[data-key="amount"] .tf-suffix').textContent, conv: document.querySelector('#rs-conv').textContent.replace(/\s/g, ' ') }; });
  check('валюта USD: курс по умолчанию 18,5, у суммы «$», = 6 475 лей', w2.ccy === 'USD' && w2.rate === 18.5 && w2.inp === '18,5' && w2.suf === '$' && /= 6 475 лей/.test(w2.conv), JSON.stringify(w2));
  await A.evaluate(() => { const i = document.querySelector('#rs-rate'); i.value = '20'; i.dispatchEvent(new Event('input', { bubbles: true })); i.dispatchEvent(new Event('change', { bubbles: true })); }); await sleep(100);
  await A.evaluate(() => document.querySelector('[data-rs-inc="1"]').click()); await sleep(100);
  const w3 = await A.evaluate(() => { const it = MS.money.moneyOf(MS.store.doc('work-1')).find((x) => x.title === 'обед'); return { rate: it.rate, inc: it.inc, conv: document.querySelector('#rs-conv').textContent.replace(/\s/g, ' '), def: MS.money.rateOf('USD') }; });
  check('курс записи 20 (= 7 000 лей), «Доход», курс по умолчанию тоже 20', w3.rate === 20 && w3.inc === true && /= 7 000 лей/.test(w3.conv) && w3.def === 20, JSON.stringify(w3));
  await A.select('#rs-ccy', 'MDL'); await sleep(100);
  await A.evaluate(() => document.querySelector('[data-rs-inc="0"]').click()); await sleep(100);
  const w4 = await A.evaluate(() => { const it = MS.money.moneyOf(MS.store.doc('work-1')).find((x) => x.title === 'обед'); return { ccy: 'ccy' in it, rate: 'rate' in it, inc: 'inc' in it, rateEl: !!document.querySelector('#rs-rate') }; });
  check('назад в лей и «Расход»: у записи нет валюты, курса и отметки дохода', !w4.ccy && !w4.rate && !w4.inc && !w4.rateEl, JSON.stringify(w4));
  await A.keyboard.press('Escape'); await sleep(250);
  await A.evaluate((T) => MS.money.setRate('USD', 18, T.today), T); // кофе 10 $ — со своим курсом 18

  // ---- Строка новой задачи: «-20 € …» — расход в евро.
  await A.evaluate(() => document.querySelector('[data-view="tasks"]').click()); await sleep(150);
  await A.type('[data-add] input', '-20 € такси #транспорт'); await A.keyboard.press('Enter'); await sleep(200);
  const tl = await A.evaluate(() => { const it = MS.money.moneyOf(MS.store.doc('work-1')).find((x) => x.title === 'такси'); return it ? [it.ccy, it.rate, MS.money.baseOf(it)].join() : ''; });
  check('строка задачи: расход в евро по курсу 19,4', tl === 'EUR,19.4,388', tl);

  // ---- Подписка в долларах: списание с курсом.
  const sub = await A.evaluate((T) => {
    const M = MS.money, d = MS.store.doc('work-1');
    const s = M.saveSub(d, { title: 'Облако', amount: '9,99', period: 'month', next: T.today, cat: 'Подписки', ccy: 'USD' });
    M.chargeDue(d, T.today);
    const ch = d.items[M.chargeId(s.id, T.today)];
    return { ccy: s.ccy, ch: [ch.ccy, ch.rate, M.baseOf(ch)], pm: M.perMonthBase(M.normSub(d.items[s.id])) };
  }, T);
  check('подписка 9,99 $: списание в долларах по курсу 18 (179,82 лей)', sub.ccy === 'USD' && sub.ch.join() === 'USD,18,179.82' && sub.pm === 179.82, JSON.stringify(sub));
  await A.evaluate(() => document.querySelector('[data-view="money"]').click()); await sleep(200);
  check('строка подписки — в долларах', /9,99 \$ в месяц/.test((await text(A, '.sub-row')).replace(/\s/g, ' ')), await text(A, '.sub-row'));
  await A.evaluate(() => document.querySelector('[data-act="sub-open"]').click()); await sleep(200);
  check('окно подписки: валюта USD', (await A.evaluate(() => document.querySelector('#sub-form [name="ccy"]').value)) === 'USD');
  await A.evaluate(() => document.querySelector('#sheet [data-close]').click()); await sleep(200);

  // ---- CSV.
  const csv = await A.evaluate((T) => {
    const rows = MS.money.moneyOf(MS.store.doc('work-1')).map((it) => ({ it, space: 'work-1' })).filter((r) => MS.money.ym(MS.money.dateOf(r.it)) === T.ym);
    return MS.money.csv(rows, () => 'Работа 1');
  }, T);
  const lines = csv.replace(/^\uFEFF/, '').trim().split('\r\n');
  check('CSV: заголовок с основной валютой', lines[0] === 'Дата;Спейс;Вид;Сумма;Валюта;Курс;Сумма, MDL;Категория;Описание;Подписка', lines[0]);
  check('CSV: доход в долларах с курсом и суммой в лей; расход в лей без курса', lines.some((l) => /;Работа 1;Доход;1000;USD;17,85;17850;;зарплата;$/.test(l)) && lines.some((l) => /;Работа 1;Расход;350;MDL;;350;Еда;обед;$/.test(l)), lines.slice(1).join(' | '));

  // ---- «Итоги года»: доходы не считаются, валюта пересчитана.
  const yr = await A.evaluate(() => {
    const r = MS.report.year([MS.store.doc('work-1')], new Date().getFullYear());
    const M = MS.money, C = M.cfg();
    const want = M.moneyOf(MS.store.doc('work-1')).filter((it) => !it.inc).reduce((a, it) => a + (M.baseOf(it, C) || 0), 0);
    return { total: r.money.total, want: Math.round(want * 100) / 100 };
  });
  check('«Итоги года»: только траты, в лей', yr.total === yr.want && yr.total > 0 && yr.total < 17850, JSON.stringify(yr));

  // ---- «Коллекции»: сумма в валюте записи, у дохода плюс, итог — в лей.
  await A.evaluate(() => { MS.cfg.collType = 'ty-expense'; MS.cfg.collMode = MS.cfg.collMode || {}; MS.store.saveCfg(); document.querySelector('[data-view="coll"]').click(); }); await sleep(250);
  if (!(await A.$('.coll-table'))) { await A.evaluate(() => { const b = document.querySelector('[data-act="coll-mode"][data-mode="table"]'); if (b) b.click(); }); await sleep(200); }
  const ct = await A.evaluate(() => {
    const row = (t) => [...document.querySelectorAll('.coll-table tbody tr')].find((tr) => tr.querySelector('.c-title').textContent.trim() === t);
    const amt = (t) => { const tr = row(t); return tr ? tr.querySelector('td.k-money').textContent.replace(/\s/g, ' ') : ''; };
    return { sal: amt('зарплата'), taxi: amt('такси'), foot: document.querySelector('.coll-table tfoot').textContent.replace(/\s/g, ' ') };
  });
  check('«Коллекции»: +1 000 $ и 20 €, итог в лей с доходами отдельно', /^\+1 000 \$$/.test(ct.sal.trim()) && /^20 €$/.test(ct.taxi.trim()) && /лей · \+17 850 лей/.test(ct.foot), JSON.stringify(ct));
  await A.evaluate(() => document.querySelector('[data-act="coll-edit-type"]').click()); await sleep(200);
  check('окно типа «Расходы»: валюту суммы не правят, отсылают к «Валютам»', await A.evaluate(() => !document.querySelector('.tf-def .tfd-cur') && /кнопкой «Валюты»/.test(document.querySelector('#sheet').textContent)));
  await A.evaluate(() => document.querySelector('#sheet [data-close]').click()); await sleep(200);

  // ---- Второе устройство: настройки валют и курсы записей приходят, итоги те же.
  check('синхронизация A', (await sync(A)) === 'ok');
  const B = await mk();
  check('синхронизация B', (await sync(B)) === 'ok');
  const sumOf = (p) => p.evaluate((ym) => { const M = MS.money, s = M.summary(M.moneyOf(MS.store.doc('work-1')), ym); return [M.base(), M.rateOf('USD'), M.rateOf('EUR'), s.total, s.income, s.missing].join('|'); }, T.ym);
  const sa = await sumOf(A), sb = await sumOf(B);
  check('на B та же основная валюта, курсы и итоги', sa === sb && sb.startsWith('MDL|18|19.4|'), sa + ' / ' + sb);

  // ---- Чужие данные: неверные код, курс и отметка дохода отбрасываются.
  const bad = await B.evaluate(() => {
    const d = MS.store.doc('work-1');
    const raw = JSON.parse(JSON.stringify(d));
    raw.items.bad1 = { id: 'bad1', type: 'record', kind: 'ty-expense', title: 'x', updatedAt: Date.now(), fields: { amount: 5, date: '2026-12-01' }, ccy: 'usd"><img>', rate: -3, inc: 'yes' };
    return raw;
  });
  repo.set('spaces/work-1.json', { content: Buffer.from(JSON.stringify(bad)).toString('base64'), sha: 'sha' + (++shaN), size: 10 });
  await sync(B);
  const cl = await B.evaluate(() => { const it = MS.store.doc('work-1').items.bad1; return it ? ['ccy' in it, 'rate' in it, 'inc' in it].join() : 'нет'; });
  check('из GitHub: неверные ccy, rate, inc убраны', cl === 'false,false,false', cl);

  // ---- Смена основной валюты: суммы не пересчитываются, знак у типа меняется.
  const sw = await A.evaluate(() => {
    const M = MS.money;
    M.setBase('USD');
    const ty = M.type(), d = MS.store.doc('work-1');
    const sal = M.moneyOf(d).find((x) => x.title === 'зарплата'), obed = M.moneyOf(d).find((x) => x.title === 'обед');
    const r = [M.base(), ty.defs.find((x) => x.key === 'amount').currency, M.baseOf(sal), M.baseOf(obed), M.cfg().list.includes('USD')].join();
    M.setBase('MDL');
    return r;
  });
  check('смена основной на USD: знак «$», 1000 $ — это 1000, 350 без валюты — 350', sw === 'USD,$,1000,350,false', sw);

  check('ошибок в консоли нет', errs.length === 0, errs.join(' ; '));
  console.log(res.join('\n'));
  await browser.close();
})().catch((e) => { console.log(res.join('\n')); console.error('CRASH', e.message); process.exit(1); });
