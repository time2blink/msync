// Этап 6 «Сейф: типы записей»: готовые типы сейфа (логины, почта, токены, серверы), тип «только в сейфе»,
// генератор паролей, копирование секрета с очисткой буфера, показ секрета на время, срок действия токена,
// подсказки и подстановка прошлых значений в полях. Значения секретов не попадают на GitHub открытым текстом.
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
const PASS = 'длинная фраза для сейфа';
const SECRET = 'Zx9-SECRET-pass-77';
const TOKEN = 'ghp_TOKENVALUE123456';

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
    await page.evaluate(() => {
      MS.cfg.gh = { repo: 'me/notes', token: 'test-token' }; MS.store.saveCfg();
      // Буфер обмена — подмена: в безголовом браузере настоящего нет.
      window.__clip = '';
      Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async (t) => { window.__clip = t; }, readText: async () => window.__clip } });
    });
    return page;
  };
  const sync = (p) => p.evaluate(async () => { await MS.sync.now(); return MS.sync.state.status; });
  const A = await mk();

  // ---- Чистые функции: генератор, сила, срок действия, описание полей.
  const pure = await A.evaluate(() => {
    const G = MS.secrets, X = MS.schema;
    const many = Array.from({ length: 40 }, () => G.genPassword({ length: 20 }));
    const plain = G.genPassword({ length: 30, digits: false, symbols: false });
    const t = '2026-12-08';
    return {
      len: many.every((p) => p.length === 20),
      classes: many.every((p) => /[a-z]/.test(p) && /[A-Z]/.test(p) && /\d/.test(p) && /[!#$%&*+\-=?@^_~]/.test(p)),
      noAmbig: many.every((p) => !/[lIO01]/.test(p)),
      uniq: new Set(many).size === many.length,
      plain: /^[a-zA-Z]{30}$/.test(plain),
      clamp: [G.genPassword({ length: 3 }).length, G.genPassword({ length: 500 }).length],
      bits: [G.bits({ length: 20 }), G.bits({ length: 20, digits: false, symbols: false })],
      exp: [-2, 0, 1, 5, 21, 30].map((n) => { const d = new Date(Date.UTC(2026, 11, 8 + n)).toISOString().slice(0, 10); const e = X.expiry(d, t); return e.state + ':' + e.text; }),
      def: X.normDef({ key: 'k1', label: 'До', kind: 'date', expires: true, hint: 'когда истекает' }),
      defText: X.normDef({ key: 'k2', label: 'Т', kind: 'text', expires: true }),
    };
  });
  check('генератор: длина 20, все наборы, без похожих знаков', pure.len && pure.classes && pure.noAmbig && pure.uniq, JSON.stringify(pure).slice(0, 200));
  check('генератор: только буквы, длина 8…64', pure.plain && pure.clamp.join(',') === '8,64', pure.clamp.join(','));
  check('сила в битах', pure.bits[0] >= 115 && pure.bits[1] >= 110 && pure.bits[1] < pure.bits[0], pure.bits.join(','));
  check('срок: истёк, сегодня, завтра, дни', pure.exp.join(' | ') === 'late:истёк 2 дня назад | soon:истекает сегодня | soon:истекает завтра | soon:истекает через 5 дней | ok:истекает через 21 день | ok:истекает через 30 дней', pure.exp.join(' | '));
  check('у поля хранятся подсказка и «срок» (только у даты)', pure.def.expires === true && pure.def.hint === 'когда истекает' && !('expires' in pure.defText), JSON.stringify([pure.def, pure.defText]));

  // ---- Сейф: заготовки типов, тип «только в сейфе».
  await A.evaluate(async (p) => { await MS.vaultApi.create(p); }, PASS);
  await A.click('[data-space="vault"]');
  await sleep(200);
  await A.evaluate(() => document.querySelector('.views [data-view="coll"]').click());
  await sleep(250);
  const starts = await A.evaluate(() => [...document.querySelectorAll('.coll-starts [data-act="coll-tpl"]')].map((b) => b.firstChild.textContent.trim()));
  check('в сейфе первые заготовки — логины, почта, токены, серверы', starts.slice(0, 4).join(',') === 'Логины,Почтовые ящики,Токены,Серверы' && starts.length === 9, starts.join(','));
  await A.evaluate(() => [...document.querySelectorAll('[data-act="coll-tpl"]')].find((b) => /Логины/.test(b.textContent)).click());
  await sleep(250);
  const lg = await A.evaluate(() => { const t = MS.schema.types({ all: true }).find((x) => x.name === 'Логины'); return t && { id: t.id, vault: t.vault, keys: t.defs.map((d) => d.label + ':' + d.kind).join(',') }; });
  check('тип «Логины» создан только для сейфа', lg && lg.vault === true && lg.keys === 'Сайт:url,Логин:text,Пароль:secret,Почта:email,Резервные коды:secret,Заметка:longtext', JSON.stringify(lg));

  // Новая запись: подсказка в поле, значения пишутся в сейф.
  await A.click('[data-act="coll-add"]');
  await sleep(400);
  const keyOf = (label) => A.evaluate((l) => MS.schema.types({ all: true }).find((x) => x.name === 'Логины').defs.find((d) => d.label === l).key, label);
  const kLogin = await keyOf('Логин'), kPass = await keyOf('Пароль'), kMail = await keyOf('Почта');
  check('подсказка в пустом поле', await A.evaluate((k) => document.querySelector(`#tf-${k}`).placeholder === 'Имя или почта для входа', kLogin));
  await A.type('#rs-title', 'GitHub');
  await A.type(`#tf-${kLogin}`, 'octo-user');
  await A.type(`#tf-${kPass}`, SECRET);
  await A.type(`#tf-${kMail}`, 'octo@example.com');
  await A.evaluate((k) => document.querySelector(`#tf-${k}`).dispatchEvent(new Event('change', { bubbles: true })), kMail);
  await sleep(150);
  const rec = await A.evaluate(() => { const r = Object.values(MS.vault.doc.items).find((x) => x.title === 'GitHub'); return r && r.fields; });
  check('запись в сейфе с логином и паролем', rec && rec[kLogin] === 'octo-user' && rec[kPass] === SECRET, JSON.stringify(rec));
  // Поле с фокусом перерисовалось (почта): строка в окне одна, без копии.
  await A.click(`#tf-${kLogin}`);
  await sleep(100);
  check('после правки почты строка поля одна', await A.evaluate((k) => document.querySelectorAll(`.tf-row[data-key="${k}"]`).length === 1, kMail));
  check('у логина и почты в сейфе есть «Скопировать»', await A.evaluate((a) => a.every((k) => !!document.querySelector(`.tf-row[data-key="${k}"] [data-tf-act="copy"]`)), [kLogin, kMail]));

  // Показ секрета сам прячется.
  await A.evaluate(() => { MS.revealMs = 300; });
  await A.click(`.tf-row[data-key="${kPass}"] [data-tf-act="reveal"]`);
  const shown = await A.evaluate((k) => document.querySelector(`#tf-${k}`).type, kPass);
  await sleep(500);
  const hiddenAgain = await A.evaluate((k) => document.querySelector(`#tf-${k}`).type, kPass);
  check('показанный пароль прячется сам', shown === 'text' && hiddenAgain === 'password', shown + '→' + hiddenAgain);

  // Копирование секрета с очисткой буфера.
  await A.evaluate(() => { MS.clipClearMs = 300; });
  await A.click(`.tf-row[data-key="${kPass}"] [data-tf-act="copy"]`);
  await sleep(60);
  const clip1 = await A.evaluate(() => window.__clip);
  const toast1 = await A.evaluate(() => document.querySelector('#toast').textContent);
  await sleep(500);
  const clip2 = await A.evaluate(() => window.__clip);
  check('пароль скопирован, буфер очищен по таймеру', clip1 === SECRET && clip2 === '' && /очистится/.test(toast1), JSON.stringify([clip1, clip2, toast1]));
  // Если в буфере уже другое (и чтение разрешено) — не трогаем.
  await A.evaluate(() => { navigator.permissions.query = async () => ({ state: 'granted' }); });
  await A.click(`.tf-row[data-key="${kPass}"] [data-tf-act="copy"]`);
  await sleep(60);
  await A.evaluate(() => { window.__clip = 'чужой текст'; });
  await sleep(500);
  check('чужой текст в буфере не стирается', await A.evaluate(() => window.__clip === 'чужой текст'));

  // Генератор: длина, без символов, вставка.
  await A.click(`.tf-row[data-key="${kPass}"] [data-tf-act="gen"]`);
  await sleep(150);
  const gen0 = await A.evaluate(() => ({ open: !!document.querySelector('.tf-gen'), out: document.querySelector('.tfg-out').textContent, bits: document.querySelector('.tfg-bits').textContent, exp: document.querySelector('[data-tf-act="gen"]').getAttribute('aria-expanded') }));
  check('генератор открыт, пароль 20 знаков, сила видна', gen0.open && gen0.out.length === 20 && /бит/.test(gen0.bits) && gen0.exp === 'true', JSON.stringify(gen0));
  await A.evaluate(() => { const r = document.querySelector('[data-g="len"]'); r.value = '32'; r.dispatchEvent(new Event('input', { bubbles: true })); });
  await A.click('[data-g="symbols"]');
  await sleep(100);
  const gen1 = await A.evaluate(() => ({ out: document.querySelector('.tfg-out').textContent, cfg: [MS.cfg.genLen, MS.cfg.genSymbols] }));
  check('длина 32, без символов, выбор запомнен', gen1.out.length === 32 && /^[a-zA-Z0-9]+$/.test(gen1.out) && gen1.cfg[0] === 32 && gen1.cfg[1] === false, JSON.stringify(gen1));
  await A.click('[data-g="use"]');
  await sleep(200);
  const used = await A.evaluate((k) => ({ v: Object.values(MS.vault.doc.items).find((x) => x.title === 'GitHub').fields[k], open: !!document.querySelector('.tf-gen'), toast: document.querySelector('#toast').textContent }), kPass);
  check('«Вставить»: пароль заменён, старый — в истории', used.v === gen1.out && !used.open && /Истории версий/.test(used.toast), JSON.stringify(used));
  // Вернём прежний пароль для проверки GitHub ниже.
  await A.evaluate((a) => { const r = Object.values(MS.vault.doc.items).find((x) => x.title === 'GitHub'); r.fields[a[0]] = a[1]; MS.store.put(MS.vault.doc, r); }, [kPass, SECRET]);
  await A.keyboard.press('Escape');
  await sleep(300);

  // Подстановка прошлых значений: вторая запись предлагает прежний логин и почту; у пароля подсказок нет.
  await A.click('[data-act="coll-add"]');
  await sleep(400);
  const dl = await A.evaluate((a) => {
    const opts = (k) => { const i = document.querySelector(`#tf-${k}`); const l = i && i.list; return l ? [...l.options].map((o) => o.value) : null; };
    return { login: opts(a[0]), mail: opts(a[1]), pass: document.querySelector(`#tf-${a[2]}`).getAttribute('list') };
  }, [kLogin, kMail, kPass]);
  check('логин и почта подставляются из прошлых записей', dl.login && dl.login.includes('octo-user') && dl.mail && dl.mail.includes('octo@example.com') && dl.pass === null, JSON.stringify(dl));
  await A.keyboard.press('Escape');
  await sleep(300);

  // Таблица: секрет скрыт, копируется кнопкой; тип в обычном спейсе не виден.
  check('в таблице пароль скрыт', await A.evaluate((s) => !document.querySelector('.coll-table').textContent.includes(s) && !!document.querySelector('.coll-table [data-act="secret-copy"]'), SECRET));
  await A.evaluate(() => { navigator.permissions.query = async () => ({ state: 'prompt' }); MS.clipClearMs = 60000; });
  await A.evaluate(() => [...document.querySelectorAll('.coll-table tbody tr')].find((r) => /GitHub/.test(r.textContent)).querySelector('[data-act="secret-copy"]').click());
  await sleep(100);
  check('кнопка в таблице копирует пароль', await A.evaluate((s) => window.__clip === s, SECRET));
  // Блокировка сейфа сразу очищает скопированный секрет.
  await A.click('[data-act="lock"]');
  await sleep(250);
  check('блокировка сейфа очищает буфер', await A.evaluate(() => window.__clip === '' && !MS.vault));

  await A.click('[data-space="work-1"]');
  await sleep(200);
  check('в обычном спейсе тип «Логины» не виден', await A.evaluate(() => !document.querySelector('.coll-tab') || ![...document.querySelectorAll('.coll-tab')].some((b) => /Логины/.test(b.textContent))));
  check('в обычном спейсе заготовок сейфа нет', await A.evaluate(() => ![...document.querySelectorAll('[data-act="coll-tpl"]')].some((b) => /Логины|Токены/.test(b.textContent))));

  // ---- Токены: срок действия, строка «скоро истекает», напоминание при открытии сейфа.
  await A.click('[data-space="vault"]');
  await sleep(200);
  await A.type('form[data-gate] input[name="p1"]', PASS);
  await A.keyboard.press('Enter');
  await sleep(600);
  check('сейф открыт снова', await A.evaluate(() => !!MS.vault));
  const tk = await A.evaluate((tok) => {
    const X = MS.schema, t = X.saveType(X.VAULT_TEMPLATES[2]);
    const k = Object.fromEntries(t.defs.map((d) => [d.label, d.key]));
    const iso = (n) => { const x = new Date(); x.setDate(x.getDate() + n); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
    const put = (title, f) => MS.store.put(MS.vault.doc, { id: MS.uid(), type: 'record', kind: t.id, title, createdAt: Date.now(), fields: f });
    put('GitHub API', { [k['Токен']]: tok, [k['Действует до']]: iso(3) });
    put('Старый ключ', { [k['Токен']]: 'old', [k['Действует до']]: iso(-1) });
    put('Надолго', { [k['Токен']]: 'long', [k['Действует до']]: iso(200) });
    MS.cfg.collType = t.id; MS.store.saveCfg();
    return { id: t.id, exp: t.defs.find((d) => d.label === 'Действует до').expires, kDate: k['Действует до'] };
  }, TOKEN);
  await A.evaluate(() => document.querySelector('.views [data-view="coll"]').click());
  await sleep(250);
  const tkView = await A.evaluate(() => ({
    line: document.querySelector('.coll-exp') ? document.querySelector('.coll-exp').textContent.replace(/\s+/g, ' ').trim() : '',
    soon: [...document.querySelectorAll('.coll-table .chip.soon')].map((x) => x.textContent),
    late: [...document.querySelectorAll('.coll-table .chip.late')].map((x) => x.textContent),
  }));
  check('строка сроков: истёкший и скорый, без долгого', /Старый ключ: истёк 1 день назад/.test(tkView.line) && /GitHub API: истекает через 3 дня/.test(tkView.line) && !/Надолго/.test(tkView.line), tkView.line);
  check('в таблице у срока цветные отметки', tkView.soon.join() === 'истекает через 3 дня' && tkView.late.join() === 'истёк 1 день назад', JSON.stringify(tkView));
  // В окне записи срок пересчитывается при смене даты.
  await A.evaluate(() => [...document.querySelectorAll('.coll-exp .chip')].find((b) => /GitHub API/.test(b.textContent)).click());
  await sleep(400);
  const before = await A.evaluate(() => document.querySelector('.tf-exp').textContent);
  await A.evaluate((k) => { const i = document.querySelector(`#tf-${k}`); const x = new Date(); x.setDate(x.getDate() + 40); i.value = `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; i.dispatchEvent(new Event('change', { bubbles: true })); }, tk.kDate);
  await sleep(150);
  const after = await A.evaluate(() => ({ t: document.querySelector('.tf-exp').textContent, c: document.querySelector('.tf-exp').className }));
  check('срок в окне записи пересчитан', before === 'истекает через 3 дня' && after.t === 'истекает через 40 дней' && /ok/.test(after.c), JSON.stringify([before, after]));
  await A.keyboard.press('Escape');
  await sleep(300);
  // Окно типа: «только в сейфе» отмечено, у даты — «срок действия».
  await A.click('[data-act="coll-edit-type"]');
  await sleep(350);
  const tsh = await A.evaluate(() => ({ vault: document.querySelector('#ty-form [name="vault"]').checked, exp: [...document.querySelectorAll('.tf-def')].filter((r) => r.querySelector('.tfd-exp')).map((r) => r.querySelector('.tfd-label').value + ':' + r.querySelector('.tfd-exp').checked) }));
  check('окно типа: «только в сейфе» и «срок действия»', tsh.vault && tsh.exp.join() === 'Действует до:true', JSON.stringify(tsh));
  await A.keyboard.press('Escape');
  await sleep(250);
  // Блокировка и открытие: напоминание о сроке.
  await A.click('[data-act="lock"]');
  await sleep(250);
  await A.type('form[data-gate] input[name="p1"]', PASS);
  await A.keyboard.press('Enter');
  await sleep(600);
  const tt = await A.evaluate(() => document.querySelector('#toast').textContent);
  check('при открытии сейфа — напоминание о сроке', /Срок: «Старый ключ» — истёк 1 день назад\. Подробнее/.test(tt), tt);

  // ---- Настройки: тип помечен «только в сейфе».
  await A.click('[data-act="settings"]');
  await sleep(350);
  check('в настройках тип помечен «только в сейфе»', await A.evaluate(() => [...document.querySelectorAll('#ty-rows .hist-row')].some((r) => /Логины/.test(r.textContent) && /только в сейфе/.test(r.textContent))));
  await A.keyboard.press('Escape');
  await sleep(250);

  // ---- GitHub: описания типов открыты, значения секретов — нет (сейф шифруется).
  check('синхронизация A', (await sync(A)) === 'ok');
  const leak = [...repo.entries()].map(([k, v]) => [k, Buffer.from(v.content, 'base64').toString('utf8')]);
  const st = leak.find(([k]) => /settings\.json$/.test(k));
  check('в settings.json есть тип «Логины» с пометкой сейфа', !!st && /"Логины"/.test(st[1]) && /"vault":\s*true/.test(st[1]), st ? st[0] : 'нет файла');
  const bad = leak.filter(([, t]) => t.includes(SECRET) || t.includes(TOKEN) || t.includes('octo-user')).map(([k]) => k);
  check('пароль, токен и логин из сейфа на GitHub не лежат открытым текстом', bad.length === 0, bad.join(','));

  // ---- Второе устройство: типы приходят, значения — после пароля сейфа.
  const B = await mk();
  check('синхронизация B', (await sync(B)) === 'ok');
  await B.evaluate(async (p) => { await MS.vaultApi.unlock(p); }, PASS);
  const onB = await B.evaluate((a) => {
    const r = Object.values(MS.vault.doc.items).find((x) => x.title === 'GitHub' && !x.deleted);
    return { pass: r && r.fields[a], hiddenOutside: !MS.schema.types({ vault: false }).some((t) => t.name === 'Логины' || t.name === 'Токены') };
  }, kPass);
  check('на втором устройстве пароль из сейфа, типы сейфа вне сейфа скрыты', onB.pass === SECRET && onB.hiddenOutside, JSON.stringify(onB));

  check('ошибок в консоли нет', errs.length === 0, errs.join(' ; '));
  console.log(res.join('\n'));
  await browser.close();
})().catch((e) => { console.log(res.join('\n')); console.error('CRASH', e.message); process.exit(1); });
