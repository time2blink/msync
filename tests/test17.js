// Безопасность сейфа и заметок: XSS в разметке, перенос в сейф, «Отменить» после удаления, блокировка.
const puppeteer = require('puppeteer-core');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const res = [];
const check = (n, ok, x = '') => res.push((ok ? 'PASS  ' : 'FAIL  ') + n + '  ' + x);

(async () => {
  const browser = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new' });
  const page = await (await browser.createBrowserContext()).newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(String(e)));
  await page.goto('http://127.0.0.1:8765/');
  await sleep(300);
  const click = (sel) => page.evaluate((s) => document.querySelector(s).click(), sel);
  const openNote = async (title) => {
    await click('[data-view="notes"]');
    await sleep(150);
    const found = await page.evaluate((t) => {
      const n = [...document.querySelectorAll('.note')].find((x) => x.textContent.includes(t));
      if (n) n.querySelector('[data-act="open-note"]').click();
      return !!n;
    }, title);
    await sleep(250);
    return found;
  };

  // 1. Адрес внутри подписи картинки или вики-ссылки больше не ломает атрибут.
  await page.evaluate(() => {
    MS.store.put(MS.store.doc('work-1'), { id: 'x1', type: 'note', title: 'Атака',
      body: '![x https://a/src/onerror=window.__pwned=1//](img:abc)\n\n[[y https://a/b/onmouseover=window.__pwned=2//]]' });
  });
  await openNote('Атака');
  const xss = await page.evaluate(() => {
    const view = document.querySelector('#ns-view');
    const attrs = [...view.querySelectorAll('*')].flatMap((el) => [...el.attributes].map((a) => a.name));
    view.querySelectorAll('a').forEach((a) => a.dispatchEvent(new MouseEvent('mouseover', { bubbles: true })));
    return { pwned: window.__pwned, onAttrs: attrs.filter((a) => a.startsWith('on')) };
  });
  check('разметка заметки не исполняет код', !xss.pwned && !xss.onAttrs.length, JSON.stringify(xss));
  await click('[data-close]');
  await sleep(450);

  // 2. Перенос из спейса в сейф стирает открытые версии в истории спейса.
  await page.evaluate(async () => {
    await MS.vaultApi.create('длинная фраза для теста');
    MS.store.put(MS.store.doc('work-1'), { id: 's1', type: 'note', title: 'Секрет', body: 'ОТКРЫТЫЙ_ТЕКСТ' });
  });
  await openNote('Секрет');
  await page.evaluate(() => { document.querySelector('#ns-move').value = 'vault'; document.querySelector('#ns-move-go').click(); });
  await sleep(300);
  const moved = await page.evaluate(() => ({
    hist: (localStorage.getItem('ms:hist') || '').includes('ОТКРЫТЫЙ_ТЕКСТ'),
    exp: JSON.stringify(MS.history.exportSpace('work-1')).includes('ОТКРЫТЫЙ_ТЕКСТ'),
    inVault: MS.vault.doc.items.s1 && MS.vault.doc.items.s1.body,
    purged: !!MS.data.spaces['work-1'].items.s1.purged,
  }));
  check('после переноса в сейф текста нет в истории спейса', !moved.hist && !moved.exp, JSON.stringify(moved));
  check('заметка лежит в сейфе', moved.inVault === 'ОТКРЫТЫЙ_ТЕКСТ' && moved.purged);

  // 3. «Отменить» удаление в сейфе из другого спейса возвращает запись в сейф, а не в спейс.
  await click(`[data-space="${'vault'}"]`);
  await sleep(200);
  await openNote('Секрет');
  await click('#ns-del');
  await sleep(150);
  await click('[data-space="work-1"]');
  await sleep(150);
  await click('#toast [data-undo]');
  await sleep(200);
  const undo = await page.evaluate(() => ({
    inSpace: Object.values(MS.data.spaces['work-1'].items).some((i) => !i.deleted && i.body === 'ОТКРЫТЫЙ_ТЕКСТ'),
    inVault: !!(MS.vault.doc.items.s1 && !MS.vault.doc.items.s1.deleted),
  }));
  check('отмена удаления возвращает запись в сейф', !undo.inSpace && undo.inVault, JSON.stringify(undo));

  // 4. Блокировка закрывает окно и стирает его содержимое из страницы.
  await click('[data-space="vault"]');
  await sleep(200);
  if (!await openNote('Секрет')) await page.evaluate(() => MS.store.put(MS.vault.doc, { id: 's2', type: 'note', title: 'Секрет', body: 'ОТКРЫТЫЙ_ТЕКСТ' }))
    .then(() => click('[data-space="vault"]')).then(() => sleep(200)).then(() => openNote('Секрет'));
  await page.evaluate(() => { document.querySelector('[data-act="lock"]').click(); });
  await sleep(700);
  const locked = await page.evaluate(() => ({
    open: document.body.classList.contains('sheet-open'),
    leftover: (document.querySelector('#sheet').innerHTML + document.querySelector('#panel').innerHTML).includes('ОТКРЫТЫЙ_ТЕКСТ'),
    panel: document.body.classList.contains('panel-open'),
    vault: !!MS.vault,
  }));
  check('после блокировки текста сейфа нет в странице', !locked.open && !locked.panel && !locked.leftover && !locked.vault, JSON.stringify(locked));

  check('ошибок в консоли нет', !errs.length, errs.join(' | '));
  await browser.close();
  console.log(res.join('\n'));
  process.exit(res.some((r) => r.startsWith('FAIL')) ? 1 : 0);
})();
