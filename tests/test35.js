// Этап 12 «Общие спейсы»: спейс в отдельном репозитории организации, несколько источников в синхронизации,
// авторы правок, режим только чтения. Три участника со своими репозиториями данных и токенами:
// Анна (правка, делает свой спейс общим), Борис (правка, подключает; второе устройство Бориса), Кот (только чтение).
const puppeteer = require('puppeteer-core');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const res = [];
const check = (n, ok, x = '') => res.push((ok ? 'PASS  ' : 'FAIL  ') + n + '  ' + x);

// Имитация GitHub с несколькими репозиториями и токенами. acc: репозиторий → право записи.
const repos = { 'me/notes': new Map(), 'bob/data': new Map(), 'cat/data': new Map(), 'team/proj': new Map() };
const TOK = {
  tokA: { login: 'anna', acc: { 'me/notes': true } },
  'tA-team': { login: 'anna', acc: { 'team/proj': true } },
  tokB: { login: 'boris', acc: { 'bob/data': true } },
  'tB-team': { login: 'boris', acc: { 'team/proj': true } },
  tokC: { login: 'kot', acc: { 'cat/data': true } },
  'tC-team': { login: 'kot', acc: { 'team/proj': false } },
};
let shaN = 0;
const writes = [];
function fakeGithub(page, who) {
  page.on('request', (req) => {
    const u = req.url();
    if (!u.startsWith('https://api.github.com/')) return req.continue();
    const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': '*' };
    if (req.method() === 'OPTIONS') return req.respond({ status: 204, headers: cors });
    const json = (status, body) => req.respond({ status, headers: cors, contentType: 'application/json', body: JSON.stringify(body) });
    const t = TOK[(req.headers().authorization || '').replace(/^Bearer /, '')];
    if (!t) return json(401, {});
    if (u.replace(/\?.*$/, '') === 'https://api.github.com/user') return json(200, { login: t.login });
    const m = u.replace(/\?.*$/, '').match(/^https:\/\/api\.github\.com\/repos\/([\w.-]+\/[\w.-]+)(?:\/(.*))?$/);
    if (!m || !(m[1] in t.acc)) return json(404, {});
    const repo = repos[m[1]], push = t.acc[m[1]];
    const sub = m[2] || '';
    if (!sub) return json(200, { full_name: m[1], permissions: { pull: true, push } });
    const p = decodeURIComponent(sub.replace(/^contents\/?/, ''));
    if (req.method() === 'GET') {
      const pre = p ? p + '/' : '';
      const kids = [...repo.entries()].filter(([k]) => k.startsWith(pre) && !k.slice(pre.length).includes('/'));
      if (!repo.has(p)) return kids.length ? json(200, kids.map(([k, v]) => ({ name: k.slice(pre.length), sha: v.sha, size: v.size, type: 'file' }))) : json(404, {});
      const f = repo.get(p);
      return json(200, { type: 'file', sha: f.sha, size: f.size, encoding: 'base64', content: f.content });
    }
    if (!push) { writes.push(`${who} ОТКАЗ ${m[1]}/${p}`); return json(403, {}); }
    const b = JSON.parse(req.postData() || '{}');
    const f = repo.get(p);
    if (req.method() === 'PUT') {
      if (f && f.sha !== b.sha) return json(409, {});
      const sha = 'sha' + (++shaN);
      repo.set(p, { content: b.content, sha, size: Buffer.from(b.content, 'base64').length });
      writes.push(`${who} PUT ${m[1]}/${p}`);
      return json(200, { content: { sha } });
    }
    if (req.method() === 'DELETE') {
      if (!f) return json(404, {});
      if (f.sha !== b.sha) return json(409, {});
      repo.delete(p);
      writes.push(`${who} DELETE ${m[1]}/${p}`);
      return json(200, { commit: {} });
    }
    json(400, {});
  });
}
const readRepo = (r, k) => { const f = repos[r].get(k); return f ? JSON.parse(Buffer.from(f.content, 'base64').toString('utf8')) : null; };
const repoText = (r) => [...repos[r].values()].map((f) => Buffer.from(f.content, 'base64').toString('utf8')).join('\n');

(async () => {
  const browser = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new' });
  const errs = [];
  const mk = async (who, repo, token, w = 1280) => {
    const page = await (await browser.createBrowserContext()).newPage();
    page.on('pageerror', (e) => errs.push(who + ': ' + e));
    page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push(who + ' console: ' + m.text()); });
    page.on('dialog', (d) => d.accept());
    await page.setViewport({ width: w, height: 900 });
    await page.setRequestInterception(true);
    fakeGithub(page, who);
    await page.goto('http://127.0.0.1:8765/');
    await sleep(300);
    await page.evaluate((repo, token) => { MS.cfg.gh = { repo, token }; MS.store.saveCfg(); }, repo, token);
    return page;
  };
  const sync = (p) => p.evaluate(async () => { await MS.sync.now(); return MS.sync.state.status + (MS.sync.state.error ? ': ' + MS.sync.state.error : ''); });
  const openSettings = async (p) => { await p.click('[data-act="settings"]'); await sleep(300); await p.click('[data-set-tab="sync"]'); };
  const closeSheet = async (p) => { await p.evaluate(() => { const b = document.querySelector('#sheet [data-close]'); if (b && document.body.classList.contains('sheet-open')) b.click(); }); await sleep(250); };
  const sharedId = () => { const f = [...repos['team/proj'].keys()].find((k) => /^spaces\/.+\.json$/.test(k)); return f ? f.slice(7, -5) : ''; };

  // ---- Анна: свой спейс «Работа 2» с задачей становится общим.
  const A = await mk('anna', 'me/notes', 'tokA');
  await A.evaluate(() => {
    const S = MS.store, d = S.doc('work-2');
    S.put(d, { id: 'tk1', type: 'task', listId: 'inbox', title: 'Собрать требования', note: '', due: '', done: false, doneAt: 0, pinned: false, subs: [], order: 1 });
  });
  check('Анна: синхронизация до общих спейсов', (await sync(A)) === 'ok');
  await openSettings(A);
  await A.type('#sh-form [name="repo"]', 'https://github.com/team/proj');
  await A.type('#sh-form [name="token"]', 'bad-token');
  await A.click('#sh-check');
  await sleep(400);
  const bad = await A.evaluate(() => document.querySelector('#sh-found').textContent.trim());
  await A.evaluate(() => { document.querySelector('#sh-form [name="token"]').value = 'tA-team'; });
  await A.click('#sh-check');
  await sleep(400);
  const insp = await A.evaluate(() => ({ status: document.querySelector('.sh-status').textContent, repo: document.querySelector('#sh-form [name="repo"]').value, empty: /пока нет спейсов/.test(document.querySelector('#sh-found').textContent), mine: [...document.querySelectorAll('#sh-mine option')].map((o) => o.textContent) }));
  check('проверка доступа: неверный токен — ошибка; верный — «правка · вы — anna», репозиторий пуст', /не принял токен/.test(bad) && /правка/.test(insp.status) && /anna/.test(insp.status) && insp.repo === 'team/proj' && insp.empty && insp.mine.includes('Работа 2'), JSON.stringify([bad, insp]));
  await A.select('#sh-mine', 'work-2');
  await A.click('#sh-share');
  await sleep(900);
  const sid = sharedId();
  const a1 = await A.evaluate((sid) => {
    const d = MS.store.doc(sid);
    return { name: d && d.name, task: d && d.items.tk1 && d.items.tk1.title, old: !!MS.store.doc('work-2') && !MS.store.doc('work-2').deleted, space: MS.cfg.space === sid,
      tag: !!document.querySelector(`[data-space="${sid}"] .space-tag`), list: document.querySelector('#sh-list').textContent, tokens: MS.cfg.tokens };
  }, sid);
  const remoteShared = readRepo('team/proj', `spaces/${sid}.json`);
  const mainOld = readRepo('me/notes', 'spaces/work-2.json');
  check('«Сделать общим»: спейс с задачей — в team/proj под новым id, в своём репозитории — удалён', sid && sid !== 'work-2' && remoteShared && remoteShared.items.tk1 && remoteShared.name === 'Работа 2' && !a1.old && mainOld && mainOld.deleted, JSON.stringify([sid, a1, mainOld && mainOld.deleted]));
  check('общий спейс в боковой панели со значком и в списке настроек', a1.tag && /team\/proj/.test(a1.list) && /Работа 2/.test(a1.list) && /вы — anna/.test(a1.list), a1.list);
  const set = readRepo('me/notes', 'settings.json');
  check('привязка — в settings.json, токен — только на устройстве', set && Object.values(set.items).some((x) => x.type === 'source' && x.space === sid && x.repo === 'team/proj') && !repoText('me/notes').includes('tA-team') && !repoText('team/proj').includes('tA-team') && a1.tokens['team/proj'] === 'tA-team', '');
  await closeSheet(A);
  // Правка Анны помечается автором.
  await A.evaluate((sid) => { const d = MS.store.doc(sid); MS.store.put(d, { ...d.items.tk1, title: 'Собрать требования к API' }); }, sid);
  await sync(A);
  check('правка в общем спейсе — с автором (au: anna)', readRepo('team/proj', `spaces/${sid}.json`).items.tk1.au === 'anna', JSON.stringify(readRepo('team/proj', `spaces/${sid}.json`).items.tk1));

  // ---- Борис подключает спейс и правит.
  const B = await mk('boris', 'bob/data', 'tokB');
  await sync(B);
  await openSettings(B);
  await B.type('#sh-form [name="repo"]', 'team/proj');
  await B.type('#sh-form [name="token"]', 'tB-team');
  await B.click('#sh-check');
  await sleep(500);
  const bf = await B.evaluate(() => document.querySelector('#sh-found').textContent);
  await B.click(`[data-sh-join="${sid}"]`);
  await sleep(900);
  const b1 = await B.evaluate((sid) => { const d = MS.store.doc(sid); return { name: d && d.name, t: d && d.items.tk1 && d.items.tk1.title, found: document.querySelector('#sh-found').textContent }; }, sid);
  check('Борис: в репозитории видно «Работа 2», «Подключить» приносит спейс с задачей', /Работа 2/.test(bf) && b1.name === 'Работа 2' && b1.t === 'Собрать требования к API' && /подключён/.test(b1.found), JSON.stringify(b1));
  await closeSheet(B);
  await B.evaluate((sid) => {
    const S = MS.store, d = S.doc(sid);
    S.put(d, { ...d.items.tk1, title: 'Требования к API — черновик готов' });
    S.put(d, { id: 'tk2', type: 'task', listId: 'inbox', title: 'Ревью схемы', note: '', due: '', done: false, doneAt: 0, pinned: false, subs: [], order: 2 });
  }, sid);
  await A.evaluate((sid) => { const S = MS.store, d = S.doc(sid); S.put(d, { id: 'tk3', type: 'task', listId: 'inbox', title: 'Созвон с заказчиком', note: '', due: '', done: false, doneAt: 0, pinned: false, subs: [], order: 3 }); }, sid);
  await sync(B);
  await sync(A);
  await sync(B);
  const both = await Promise.all([A, B].map((p) => p.evaluate((sid) => { const d = MS.store.doc(sid); return ['tk1', 'tk2', 'tk3'].map((k) => d.items[k] && d.items[k].title + '/' + (d.items[k].au || '')).join(' | '); }, sid)));
  check('правки Анны и Бориса сливаются у обоих, у каждой записи свой автор', both[0] === both[1] && both[0] === 'Требования к API — черновик готов/boris | Ревью схемы/boris | Созвон с заказчиком/anna', JSON.stringify(both));
  check('Борис не пишет общий спейс в свой репозиторий', ![...repos['bob/data'].keys()].some((k) => k.includes(sid)), JSON.stringify([...repos['bob/data'].keys()]));
  // Автор в окне задачи у Анны.
  await A.click(`[data-space="${sid}"]`);
  await sleep(200);
  await A.click('.views [data-view="tasks"]');
  await sleep(200);
  await A.evaluate(() => document.querySelector('[data-id="tk1"] [data-act="open"]').click());
  await sleep(400);
  const au = await A.evaluate(() => (document.querySelector('.au-line') || {}).textContent || '');
  check('в окне задачи: «Последняя правка: boris»', /Последняя правка: boris/.test(au), au);
  await closeSheet(A);

  // ---- Файл в общем спейсе: лежит в team/proj, Борис его открывает.
  const fe = await A.evaluate(async (sid) => {
    const e = await MS.files.attach(MS.store.doc(sid), 'tk2', new File(['план созвона'], 'план.txt', { type: 'text/plain' }));
    return e;
  }, sid);
  await sync(A);
  await sync(B);
  const fb = await B.evaluate(async (sid) => { const e = MS.store.doc(sid).items.tk2.files[0]; return { r: e.r, text: new TextDecoder().decode(await MS.files.bytes(e)) }; }, sid);
  check('файл общего спейса — в его репозитории, Борис открывает', fe.r === 'team/proj' && repos['team/proj'].has(`files/${fe.id}.bin`) && !repos['me/notes'].has(`files/${fe.id}.bin`) && fb.r === 'team/proj' && fb.text === 'план созвона', JSON.stringify([fe.r, fb]));

  // ---- Кот: только чтение.
  const C = await mk('kot', 'cat/data', 'tokC', 390);
  await sync(C);
  const info = await C.evaluate(async () => { const i = await MS.shared.inspect('team/proj', 'tC-team'); MS.shared.join(i, i.spaces.map((s) => s.id)); return { ro: i.ro, login: i.login }; });
  await sync(C);
  await C.evaluate((sid) => { MS.cfg.space = sid; MS.store.saveCfg(); }, sid);
  await C.reload();
  await sleep(500);
  const c1 = await C.evaluate((sid) => ({
    ro: MS.shared.readonly(sid), note: (document.querySelector('.ro-note') || {}).textContent || '', addHidden: [...document.querySelectorAll('.content form.add')].every((f) => getComputedStyle(f).display === 'none'),
    tasks: Object.keys(MS.store.doc(sid).items).filter((k) => /^tk/.test(k)).length,
  }), sid);
  check('Кот: доступ «только чтение», плашка в разделе, поле добавления скрыто', info.ro && info.login === 'kot' && c1.ro && /Только чтение/.test(c1.note) && c1.addHidden && c1.tasks === 3, JSON.stringify([info, c1]));
  await C.evaluate(() => document.querySelector('[data-id="tk3"] [data-act="toggle"]').click());
  await sleep(800);
  const c2 = await C.evaluate((sid) => ({ done: MS.store.doc(sid).items.tk3.done, row: !!document.querySelector('[data-id="tk3"]:not(.is-done)'), toast: document.querySelector('#toast').textContent, dirty: MS.meta.dirty[sid] || 0 }), sid);
  const before = writes.length;
  await sync(C);
  const cw = writes.slice(before).filter((w) => /team\/proj/.test(w));
  check('Кот: отметка задачи не сохраняется, сообщение о режиме чтения, в общий репозиторий ничего не пишется', !c2.done && c2.row && /только для чтения/.test(c2.toast) && !c2.dirty && cw.length === 0 && !writes.some((w) => /^kot .*team\/proj/.test(w)), JSON.stringify([c2, cw]));
  const c3 = await C.evaluate((sid) => {
    const s = MS.store, d = s.doc(sid), n0 = Object.keys(d.items).length;
    s.put(d, { id: 'x1', type: 'note', title: 'Попытка', body: '' });
    s.remove(d, 'tk1');
    d.name = 'Чужое имя'; s.touchDoc(d);
    return { n: Object.keys(d.items).length - n0, tk1: !d.items.tk1.deleted, inbox: !!MS.inbox.apply({ v: 1, kind: 'task', title: 'Из расширения' }, '', sid).error };
  }, sid);
  await sync(C);
  const cName = await C.evaluate((sid) => MS.store.doc(sid).name + (document.querySelector('#title').textContent === 'Работа 2' ? '' : ' (заголовок другой)'), sid);
  check('только чтение на уровне данных: put/remove/touchDoc и входящие не проходят; синхронизация возвращает файл как есть', c3.n === 0 && c3.tk1 && c3.inbox && cName === 'Работа 2', JSON.stringify([c3, cName]));
  const moves = await C.evaluate((sid) => ({ targets: [...document.querySelectorAll('#inbox-space option')].map((o) => o.value) }), sid);
  await openSettings(C);
  const inboxOpts = await C.evaluate(() => [...document.querySelectorAll('#inbox-space option')].map((o) => o.value));
  await closeSheet(C);
  check('спейс только для чтения нельзя выбрать для входящих', !inboxOpts.includes(sid) && inboxOpts.length === 3, JSON.stringify([inboxOpts, moves]));
  const editBtn = await C.evaluate((sid) => { const b = document.querySelector(`[data-edit-space="${sid}"]`); if (b) b.click(); return !!b; }, sid);
  await sleep(300);
  const sp = await C.evaluate(() => ({ h: (document.querySelector('#sheet h2') || {}).textContent, dis: (document.querySelector('#sp-form [name="name"]') || {}).disabled, save: !!document.querySelector('#sp-form .btn.primary'), leave: !!document.querySelector('#sp-leave'), hint: (document.querySelector('.sp-shared') || {}).textContent || '' }));
  check('окно спейса у Кота: общий, только чтение, без «Сохранить», есть «Отключить»', editBtn && sp.h === 'Общий спейс' && sp.dis && !sp.save && sp.leave && /team\/proj/.test(sp.hint) && /Только чтение/.test(sp.hint), JSON.stringify(sp));
  await closeSheet(C);

  // ---- Второе устройство Бориса: без токена для team/proj — ошибка в настройках, остальное синхронизируется.
  const B2 = await mk('boris2', 'bob/data', 'tokB');
  const st2 = await sync(B2);
  const b2 = await B2.evaluate((sid) => ({ bound: MS.shared.isShared(sid), has: !!MS.store.doc(sid), err: MS.shared.stateOf('team/proj').err || '' }), sid);
  check('второе устройство: привязка пришла, без токена — понятная ошибка, синхронизация не падает', st2 === 'ok' && b2.bound && !b2.has && /не найден|токен/.test(b2.err), JSON.stringify([st2, b2]));
  await B2.evaluate(() => { MS.cfg.tokens = { 'team/proj': 'tB-team' }; MS.shared.setState('team/proj', { err: 'x' }); MS.store.saveCfg(); });
  await sync(B2);
  const b2b = await B2.evaluate((sid) => ({ has: !!MS.store.doc(sid) && Object.keys(MS.store.doc(sid).items).length, err: MS.shared.stateOf('team/proj').err || '' }), sid);
  check('с токеном спейс приходит и на второе устройство', b2b.has > 3 && !b2b.err, JSON.stringify(b2b));

  // ---- Борис отключает спейс: у него и на втором устройстве пропадает, у Анны и в репозитории — остаётся.
  await B.click(`[data-space="${sid}"]`);
  await sleep(200);
  await B.click(`[data-edit-space="${sid}"]`);
  await sleep(300);
  await B.click('#sp-leave');
  await sleep(300);
  await sync(B);
  await sync(B2);
  await sync(A);
  const gone = await Promise.all([B, B2].map((p) => p.evaluate((sid) => !MS.store.doc(sid) && !MS.shared.isShared(sid) && !document.querySelector(`[data-space="${sid}"]`), sid)));
  const stay = await A.evaluate((sid) => !!MS.store.doc(sid) && Object.keys(MS.store.doc(sid).items).length, sid);
  check('«Отключить»: спейс уходит с обоих устройств Бориса, у Анны и в репозитории остаётся', gone.every(Boolean) && stay > 3 && readRepo('team/proj', `spaces/${sid}.json`) && !readRepo('team/proj', `spaces/${sid}.json`).deleted, JSON.stringify([gone, stay]));
  check('Борис не создал копию спейса в своём репозитории и после отключения', ![...repos['bob/data'].keys()].some((k) => k.includes(sid)), '');

  // ---- Проверка чужих данных: au и r из файла.
  const san = await A.evaluate(() => {
    const d = { id: 'zz', name: 'x', items: { a: { id: 'a', type: 'task', au: '<img src=x onerror=1>', files: [{ id: 'f1', k: 'A'.repeat(43) + '=', s: 'gh', r: '../../evil', name: 'a', size: 1 }] }, b: { id: 'b', type: 'task', au: 'good-login' } } };
    MS.store.sanitize(d);
    return { a: 'au' in d.items.a, r: 'r' in d.items.a.files[0], b: d.items.b.au };
  });
  check('проверка: плохой автор и путь репозитория у файла отбрасываются', !san.a && !san.r && san.b === 'good-login', JSON.stringify(san));

  check('ошибок в консоли нет', errs.length === 0, errs.join(' ; '));
  console.log(res.join('\n'));
  await browser.close();
})().catch((e) => { console.log(res.join('\n')); console.error('CRASH', e.message); process.exit(1); });
