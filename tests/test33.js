// Этап 10 «Файлы»: прикрепить к задаче и заметке, шифр в хранилище (GitHub и своё S3), открыть и скачать,
// убрать с отменой и удалить из хранилища, второе устройство открывает файл, проверка и подпись S3,
// ограничения размера, проверка данных извне, уборка ненужных файлов, удаление навсегда из корзины.
const puppeteer = require('puppeteer-core');
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const res = [];
const check = (n, ok, x = '') => res.push((ok ? 'PASS  ' : 'FAIL  ') + n + '  ' + x);

const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'msync-t33-'));
const TEXT = 'Секретный отчёт за декабрь: выручка 1 234 567 ₽\n';
fs.writeFileSync(path.join(TMP, 'отчёт.txt'), TEXT);
fs.writeFileSync(path.join(TMP, 'data.bin'), Buffer.from([0, 1, 2, 3, 250, 251, 252, 253, 254, 255]));
fs.writeFileSync(path.join(TMP, 'смета.txt'), 'Смета на ремонт\n');

// Имитация GitHub (как в test31.js) и удаление файлов.
const repo = new Map(); let shaN = 0; const ghLog = [];
// Имитация S3-хранилища: https://acc1.r2.cloudflarestorage.com/<бакет>/<ключ>.
const bucket = new Map(); const s3Log = [];
const S3HOST = 'https://acc1.r2.cloudflarestorage.com/';
async function fakes(page) {
  await page.setRequestInterception(true);
  page.on('request', async (req) => {
    const u = req.url();
    const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': '*' };
    if (u.startsWith(S3HOST)) {
      if (req.method() === 'OPTIONS') return req.respond({ status: 204, headers: cors });
      const url = new URL(u), parts = url.pathname.split('/').slice(1), b = parts.shift(), key = decodeURIComponent(parts.join('/'));
      const h = req.headers();
      const entry = { m: req.method(), b, key, auth: h.authorization || '', sha: h['x-amz-content-sha256'] || '', q: url.search };
      s3Log.push(entry);
      const xml = (status, body) => req.respond({ status, headers: cors, contentType: 'application/xml', body });
      if (/Credential=BAD\//.test(entry.auth)) return xml(403, '<?xml version="1.0"?><Error><Code>SignatureDoesNotMatch</Code></Error>');
      if (b !== 'msync-test') return xml(404, '<?xml version="1.0"?><Error><Code>NoSuchBucket</Code></Error>');
      if (req.method() === 'PUT') {
        const body = Buffer.from(await req.content());
        entry.bodySha = crypto.createHash('sha256').update(body).digest('hex');
        bucket.set(key, body);
        return req.respond({ status: 200, headers: cors, body: '' });
      }
      if (req.method() === 'DELETE') { bucket.delete(key); return req.respond({ status: 204, headers: cors, body: '' }); }
      if (req.method() === 'GET' && url.searchParams.get('list-type') === '2') {
        const pre = url.searchParams.get('prefix') || '';
        const items = [...bucket.entries()].filter(([k]) => k.startsWith(pre)).map(([k, v]) => `<Contents><Key>${k}</Key><Size>${v.length}</Size><LastModified>2026-12-01T00:00:00.000Z</LastModified></Contents>`).join('');
        return xml(200, `<?xml version="1.0"?><ListBucketResult><IsTruncated>false</IsTruncated>${items}</ListBucketResult>`);
      }
      if (req.method() === 'GET') {
        const v = bucket.get(key);
        if (!v) return xml(404, '<?xml version="1.0"?><Error><Code>NoSuchKey</Code></Error>');
        return req.respond({ status: 200, headers: cors, contentType: 'application/octet-stream', body: v });
      }
      return xml(400, '<Error/>');
    }
    if (!u.startsWith('https://api.github.com/')) return req.continue();
    if (req.method() === 'OPTIONS') return req.respond({ status: 204, headers: cors });
    const json = (status, body) => req.respond({ status, headers: cors, contentType: 'application/json', body: JSON.stringify(body) });
    const m = u.match(/^https:\/\/api\.github\.com\/repos\/me\/notes(?:\/(.*))?$/);
    if (!m) return json(404, {});
    const sub = m[1] || '';
    if (!sub) return json(200, { size: 1 });
    const p = decodeURIComponent(sub.replace(/^contents\/?/, '').replace(/\?.*$/, ''));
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
    if (req.method() === 'DELETE') {
      const b = JSON.parse(req.postData());
      const f = repo.get(p);
      if (!f) return json(404, {});
      if (f.sha !== b.sha) return json(409, {});
      repo.delete(p);
      ghLog.push('DELETE ' + p);
      return json(200, { commit: {} });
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
    page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push('console: ' + m.text()); });
    page.on('dialog', (d) => d.accept());
    await page.setViewport({ width: 1280, height: 900 });
    await fakes(page);
    await page.goto('http://127.0.0.1:8765/');
    await sleep(300);
    await page.evaluate(() => {
      MS.cfg.gh = { repo: 'me/notes', token: 'test-token' }; MS.store.saveCfg();
      // Скачивание и вкладка: запоминаем, что ушло пользователю.
      window.__dl = []; window.__tab = null;
      const blobs = new Map(), mkUrl = URL.createObjectURL.bind(URL);
      URL.createObjectURL = (b) => { const u = mkUrl(b); blobs.set(u, b); return u; };
      window.__blob = (u) => blobs.get(u);
      const click = HTMLAnchorElement.prototype.click;
      HTMLAnchorElement.prototype.click = function () { if (this.download) { const a = this; blobs.get(a.href).text().then((t) => window.__dl.push([a.download, t])); return; } return click.call(this); };
      window.open = () => { const w = { closed: false, close() { this.closed = true; }, location: {} }; window.__tab = w; return w; };
    });
    return page;
  };
  const sync = (p) => p.evaluate(async () => { await MS.sync.now(); return MS.sync.state.status; });
  const A = await mk();

  const ctx = await A.evaluate(() => {
    const S = MS.store, [d1] = S.spaces();
    S.put(d1, { id: 'tF', type: 'task', listId: S.items(d1, 'list')[0].id, title: 'Сдать отчёт', note: '', done: false, doneAt: 0, pinned: false, subs: [], order: 1 });
    S.put(d1, { id: 'nF', type: 'note', title: 'Ремонт', body: 'текст', pinned: false });
    return { s1: d1.id };
  });

  // ---- Прикрепить к задаче (GitHub).
  await A.click('.views [data-view="tasks"]');
  await sleep(200);
  await A.evaluate(() => document.querySelector('[data-id="tF"] [data-act="open"]').click());
  await sleep(400);
  const hint = await A.evaluate(() => document.querySelector('#ts-files .files-hint').textContent);
  check('окно задачи: блок «Файлы» с подсказкой (GitHub, 20 МБ)', /репозиторий GitHub, до 20 МБ/.test(hint), hint);
  await (await A.$('#ts-files [data-files-input]')).uploadFile(path.join(TMP, 'отчёт.txt'), path.join(TMP, 'data.bin'));
  await sleep(1200);
  const up = await A.evaluate((s1) => ({ files: MS.store.doc(s1).items.tF.files, rows: [...document.querySelectorAll('#ts-files li[data-file]')].map((li) => li.querySelector('.file-name').textContent + '|' + li.querySelector('.file-size').textContent), toast: document.querySelector('#toast').textContent }), ctx.s1);
  check('два файла прикреплены, в окне — имя и размер', up.files.length === 2 && up.rows.join() === 'отчёт.txt|' + Buffer.byteLength(TEXT) + ' Б,data.bin|10 Б' && /Прикреплено файлов: 2/.test(up.toast), JSON.stringify([up.rows, up.toast]));
  const f0 = up.files[0];
  const stored = repo.get(`files/${f0.id}.bin`);
  const raw = stored ? Buffer.from(stored.content, 'base64') : Buffer.alloc(0);
  check('в репозитории — шифр: на 28 байт длиннее, текста не видно', !!stored && raw.length === Buffer.byteLength(TEXT) + 28 && !raw.toString('utf8').includes('выручка') && f0.s === 'gh' && /^[A-Za-z0-9+/]{43}=$/.test(f0.k) && f0.type === 'text/plain', JSON.stringify({ len: raw.length, s: f0.s, type: f0.type }));
  // Открыть во вкладке (текст) и скачать.
  await A.evaluate(() => document.querySelector('#ts-files li[data-file] [data-file-open]').click());
  await sleep(400);
  const tab = await A.evaluate(async () => { const u = window.__tab && window.__tab.location.href; const b = u && window.__blob(u); return { u: (u || '').slice(0, 5), type: b && b.type, text: b && await b.text() }; });
  check('текст открывается во вкладке расшифрованным', tab.u === 'blob:' && tab.type === 'text/plain' && tab.text === TEXT, JSON.stringify(tab));
  await A.evaluate(() => document.querySelector('#ts-files li[data-file]:nth-child(2) [data-file-open]').click());
  await sleep(400);
  const dl = await A.evaluate(() => window.__dl.map(([n, t]) => [n, t.length]));
  check('двоичный файл не открывается во вкладке, а скачивается', dl.length === 1 && dl[0][0] === 'data.bin', JSON.stringify(dl));
  // Убрать и вернуть.
  await A.evaluate(() => document.querySelector('#ts-files li[data-file]:nth-child(2) [data-file-del]').click());
  await sleep(250);
  const del1 = await A.evaluate((s1) => ({ n: (MS.store.doc(s1).items.tF.files || []).length, toast: document.querySelector('#toast').textContent }), ctx.s1);
  await A.click('#toast [data-undo]');
  await sleep(250);
  const back = await A.evaluate((s1) => ({ n: MS.store.doc(s1).items.tF.files.length, rows: document.querySelectorAll('#ts-files li[data-file]').length }), ctx.s1);
  check('убрать файл и вернуть отменой', del1.n === 1 && /Файл «data.bin» убран/.test(del1.toast) && back.n === 2 && back.rows === 2, JSON.stringify([del1, back]));
  await sleep(7300);
  check('после отмены файл из хранилища не удалён', ghLog.length === 0, ghLog.join());
  // Убрать без отмены — через 7 секунд файл удаляется и из репозитория.
  const binId = await A.evaluate((s1) => MS.store.doc(s1).items.tF.files[1].id, ctx.s1);
  await A.evaluate(() => document.querySelector('#ts-files li[data-file]:nth-child(2) [data-file-del]').click());
  await sleep(7500);
  check('убранный файл удалён из репозитория', ghLog.includes(`DELETE files/${binId}.bin`) && !repo.has(`files/${binId}.bin`), ghLog.join());
  await A.keyboard.press('Escape');
  await sleep(300);
  const chip = await A.evaluate(() => [...document.querySelectorAll('[data-id="tF"] .t-meta .chip')].map((c) => c.textContent.trim()));
  check('в строке задачи — скрепка с числом файлов', chip.includes('1'), JSON.stringify(chip));

  // ---- Второе устройство: ключ приходит с файлом спейса, файл открывается.
  check('синхронизация A', (await sync(A)) === 'ok');
  const B = await mk();
  check('синхронизация B', (await sync(B)) === 'ok');
  await B.click('.views [data-view="tasks"]');
  await sleep(200);
  await B.evaluate(() => document.querySelector('[data-id="tF"] [data-act="open"]').click());
  await sleep(400);
  await B.evaluate(() => document.querySelector('#ts-files li[data-file] [data-file-save]').click());
  await sleep(600);
  const onB = await B.evaluate(() => window.__dl);
  check('на втором устройстве файл скачивается тем же текстом', onB.length === 1 && onB[0][0] === 'отчёт.txt' && onB[0][1] === TEXT, JSON.stringify(onB).slice(0, 120));
  await B.keyboard.press('Escape');

  // ---- Своё хранилище.
  await A.click('[data-act="settings"]');
  await sleep(400);
  await A.evaluate(() => document.querySelector('[data-fs-set="s3"]').click());
  await sleep(150);
  const st0 = await A.evaluate(() => ({ form: !document.querySelector('#s3-form').hidden, status: document.querySelector('#s3-status').textContent, kind: MS.files.kind() }));
  check('«Своё хранилище»: форма, файлы пока в GitHub', st0.form && /Пока хранилище не проверено/.test(st0.status) && st0.kind === 'gh', JSON.stringify(st0));
  const fill = async (o) => A.evaluate((o) => { const f = document.querySelector('#s3-form').elements; for (const [k, v] of Object.entries(o)) f[k].value = v; f.endpoint.dispatchEvent(new Event('change', { bubbles: true })); }, o);
  await fill({ endpoint: 'https://evil.example.com', bucket: 'msync-test', region: '', keyId: 'AKTEST', secret: 'sekret' });
  await A.evaluate(() => document.querySelector('#s3-form .btn.primary').click());
  await sleep(200);
  const bad = await A.evaluate(() => document.querySelector('#s3-status').textContent);
  check('чужой адрес хранилища не принимается', /браузер не пустит.*Cloudflare R2/.test(bad) && s3Log.length === 0, bad);
  await fill({ endpoint: 'https://acc1.r2.cloudflarestorage.com/', bucket: 'msync-test', region: '', keyId: 'BAD', secret: 'sekret' });
  await A.evaluate(() => document.querySelector('#s3-form .btn.primary').click());
  await sleep(600);
  const bad2 = await A.evaluate(() => ({ s: document.querySelector('#s3-status').textContent, region: document.querySelector('#s3-form').elements.region.value, kind: MS.files.kind() }));
  check('неверный ключ: понятная ошибка; регион R2 подставлен', /не приняло подпись/.test(bad2.s) && bad2.region === 'auto' && bad2.kind === 'gh', JSON.stringify(bad2));
  s3Log.length = 0;
  await fill({ keyId: 'AKTEST' });
  await A.evaluate(() => document.querySelector('#s3-form .btn.primary').click());
  await sleep(800);
  const ok = await A.evaluate(() => ({ s: document.querySelector('#s3-status').textContent, kind: MS.files.kind(), cfg: MS.cfg.files.s3.endpoint }));
  const put = s3Log.find((e) => e.m === 'PUT');
  check('проверка хранилища: положить, прочитать, удалить — «Готово»', /Готово: хранилище отвечает/.test(ok.s) && ok.kind === 's3' && ok.cfg === 'https://acc1.r2.cloudflarestorage.com' && s3Log.map((e) => e.m).join() === 'PUT,GET,DELETE' && bucket.size === 0, JSON.stringify([ok, s3Log.map((e) => e.m + ' ' + e.key)]));
  check('подпись S3: AWS4-HMAC-SHA256, регион auto, хэш тела совпадает', !!put && /^AWS4-HMAC-SHA256 Credential=AKTEST\/\d{8}\/auto\/s3\/aws4_request, SignedHeaders=content-type;host;x-amz-content-sha256;x-amz-date, Signature=[0-9a-f]{64}$/.test(put.auth) && put.sha === put.bodySha, put ? put.auth.slice(0, 120) : 'нет PUT');
  const cors = await A.evaluate(() => JSON.parse(document.querySelector('.cors-json').textContent));
  check('правило CORS с адресом сайта', cors[0].AllowedOrigins[0] === 'http://127.0.0.1:8765' && cors[0].AllowedMethods.join() === 'GET,PUT,DELETE', JSON.stringify(cors));
  await A.keyboard.press('Escape');
  await sleep(300);

  // ---- Заметка: файл уходит в своё хранилище.
  await A.click('.views [data-view="notes"]');
  await sleep(250);
  await A.evaluate(() => document.querySelector('[data-id="nF"] [data-act="open-note"]').click());
  await sleep(400);
  await (await A.$('#ns-files [data-files-input]')).uploadFile(path.join(TMP, 'смета.txt'));
  await sleep(1000);
  const nf = await A.evaluate((s1) => MS.store.doc(s1).items.nF.files, ctx.s1);
  const obj = nf && bucket.get(`msync/files/${nf[0].id}.bin`);
  check('заметка: файл в своём хранилище, зашифрован', nf && nf.length === 1 && nf[0].s === 's3' && !!obj && !obj.toString('utf8').includes('Смета'), JSON.stringify(nf));
  await A.evaluate(() => document.querySelector('#ns-files li[data-file] [data-file-save]').click());
  await sleep(500);
  const dl2 = await A.evaluate(() => window.__dl.slice(-1)[0]);
  check('файл из своего хранилища скачивается расшифрованным', dl2 && dl2[0] === 'смета.txt' && dl2[1] === 'Смета на ремонт\n', JSON.stringify(dl2));
  await A.keyboard.press('Escape');
  await sleep(300);
  const card = await A.evaluate(() => (document.querySelector('[data-id="nF"] .n-files') || {}).textContent);
  check('на карточке заметки — скрепка', card === '1', String(card));

  // ---- Ограничения и проверка данных извне.
  const lim = await A.evaluate(async (s1) => {
    const big = (n) => ({ name: 'big.zip', size: n, type: 'application/zip', arrayBuffer: async () => new ArrayBuffer(1) });
    const out = {};
    try { await MS.files.attach(MS.store.doc(s1), 'tF', big(101 * 1024 * 1024)); } catch (e) { out.s3 = e.message; }
    MS.cfg.files.store = 'gh';
    try { await MS.files.attach(MS.store.doc(s1), 'tF', big(21 * 1024 * 1024)); } catch (e) { out.gh = e.message; }
    MS.cfg.files.store = 's3';
    const doc = { id: 'x1', items: { a: { id: 'a', type: 'task', files: [
      { id: 'ok1', name: 'a/b\\c\u0001.txt', size: 5, type: 'Text/Plain', k: 'A'.repeat(43) + '=', s: 'gh', at: 1 },
      { id: 'bad"id', name: 'x', size: 1, type: '', k: 'A'.repeat(43) + '=', s: 'gh' },
      { id: 'ok2', name: '<b>', size: -5, type: 'text/html<script>', k: 'A'.repeat(43) + '=', s: 's3' },
      { id: 'ok3', name: 'x', size: 1, type: '', k: 'short', s: 'gh' },
      { id: 'ok4', name: 'x', size: 1, type: '', k: 'A'.repeat(43) + '=', s: 'ftp' },
    ] }, b: { id: 'b', type: 'note', files: 'нет' } } };
    MS.store.sanitize(doc);
    out.clean = doc.items.a.files;
    out.b = 'files' in doc.items.b;
    return out;
  }, ctx.s1);
  check('ограничение размера: своё — 100 МБ, GitHub — 20 МБ', /больше 100 МБ/.test(lim.s3) && /больше 20 МБ: в GitHub крупные файлы не кладём/.test(lim.gh), JSON.stringify([lim.s3, lim.gh]));
  check('файлы из чужого источника проверяются', lim.clean.length === 2 && lim.clean[0].name === 'a_b_c_.txt' && lim.clean[0].type === 'text/plain' && lim.clean[1].type === '' && lim.clean[1].size === 0 && !lim.b, JSON.stringify(lim.clean));

  // ---- Уборка: файлы без записи в обоих хранилищах.
  repo.set('files/zzzzzz.bin', { content: Buffer.from('x').toString('base64'), sha: 'shaZ', size: 1 });
  bucket.set('msync/files/yyyyyy.bin', Buffer.from('yy'));
  bucket.set('other/keep.bin', Buffer.from('k'));
  await A.click('[data-act="settings"]');
  await sleep(400);
  await A.evaluate(() => document.querySelector('#fs-orphans').click());
  await sleep(800);
  const orf = await A.evaluate(() => document.querySelector('#fs-orphans-list').textContent.replace(/\s+/g, ' ').trim());
  check('найдены два ненужных файла (по одному в каждом хранилище)', /Файлов без записи: 2, 3 Б/.test(orf), orf);
  await A.evaluate(() => document.querySelector('#fs-orphans-del').click());
  await sleep(800);
  const orf2 = await A.evaluate(() => document.querySelector('#fs-orphans-list').textContent.trim());
  check('ненужные удалены, нужные и чужие на месте', /Удалено файлов: 2/.test(orf2) && !repo.has('files/zzzzzz.bin') && !bucket.has('msync/files/yyyyyy.bin') && bucket.has('other/keep.bin') && repo.has(`files/${f0.id}.bin`) && bucket.has(`msync/files/${nf[0].id}.bin`), orf2);
  await A.keyboard.press('Escape');
  await sleep(300);

  // ---- Удалить заметку навсегда из корзины: её файл уходит из хранилища.
  await A.evaluate((s1) => { MS.features.toTrash ? MS.features.toTrash(MS.store.doc(s1), 'nF') : MS.store.remove(MS.store.doc(s1), 'nF'); }, ctx.s1);
  await A.evaluate(() => document.querySelector('[data-view="trash"]') ? document.querySelector('[data-view="trash"]').click() : null);
  await sleep(300);
  const inTrash = await A.evaluate(() => !!document.querySelector('[data-trash="nF"]'));
  if (inTrash) {
    await A.evaluate(() => document.querySelector('[data-trash="nF"] [data-act="trash-forget"]').click());
    await sleep(600);
  }
  check('удалить навсегда: файл заметки удалён из хранилища', inTrash && !bucket.has(`msync/files/${nf[0].id}.bin`), String(inTrash));

  check('ошибок в консоли нет', errs.length === 0, errs.join(' ; '));
  console.log(res.join('\n'));
  await browser.close();
  fs.rmSync(TMP, { recursive: true, force: true });
})().catch((e) => { console.log(res.join('\n')); console.error('CRASH', e.message); process.exit(1); });
