// Оформление заметок: разметка на несколько строк сразу, снятие повторным нажатием, нумерация,
// Tab в списках, курсив/зачёркнутый/маркер в «Читать» и контраст маркера во всех темах.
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
  await page.evaluate(() => {
    MS.store.put(MS.store.doc('work-1'), { id: 'fm1', type: 'note', title: 'Оформление', body: 'x', pinned: false });
    document.querySelector('[data-view="notes"]').click();
  });
  await sleep(150);
  await page.evaluate(() => { [...document.querySelectorAll('.note')].find((n) => n.textContent.includes('Оформление')).querySelector('[data-act="open-note"]').click(); });
  await sleep(300);
  await page.evaluate(() => document.querySelector('#panel [data-mode="edit"]').click());
  await sleep(100);

  // Панель: четыре группы, у каждой кнопки подпись и подсказка.
  const tb = await page.evaluate(() => {
    const btns = [...document.querySelectorAll('#ns-tools [data-md]')];
    return {
      panel: document.body.classList.contains('panel-open'),
      groups: document.querySelectorAll('#ns-tools .md-group').length,
      kinds: btns.map((b) => b.dataset.md).join(','),
      labelled: btns.every((b) => b.getAttribute('aria-label') && b.title),
      boldTitle: document.querySelector('#ns-tools [data-md="bold"]').title,
      tabbable: btns.filter((b) => b.tabIndex === 0).length,
    };
  });
  check('заметка открыта в правой панели', tb.panel);
  check('панель оформления: 4 группы и все кнопки', tb.groups === 4 && tb.kinds === 'bold,italic,strike,mark,code,h1,h2,h3,ul,ol,check,quote,link,wiki,table,hr,fence', tb.kinds);
  check('у кнопок есть aria-label и title, у жирного — клавиша', tb.labelled && tb.boldTitle.includes('Ctrl+B'), tb.boldTitle);
  check('в порядке Tab одна кнопка панели', tb.tabbable === 1, String(tb.tabbable));

  const set = (v, s, e) => page.evaluate((v, s, e) => { const t = document.querySelector('#ns-body'); t.value = v; t.focus(); t.setSelectionRange(s, e); }, v, s, e);
  const tool = (k) => page.evaluate((kind) => document.querySelector(`#ns-tools [data-md="${kind}"]`).click(), k);
  const body = () => page.evaluate(() => document.querySelector('#ns-body').value);
  const sel = () => page.evaluate(() => { const t = document.querySelector('#ns-body'); return t.value.slice(t.selectionStart, t.selectionEnd); });
  const all = async (v) => set(v, 0, v.length);

  // Список на все выделенные строки, пустая строка не трогается; повторно — снимается.
  await all('один\nдва\n\nтри');
  await tool('ul');
  check('список ставится в каждую строку', (await body()) === '- один\n- два\n\n- три', JSON.stringify(await body()));
  check('после правки выделены все строки', (await sel()) === '- один\n- два\n\n- три', JSON.stringify(await sel()));
  await tool('ul');
  check('повторное нажатие снимает список', (await body()) === 'один\nдва\n\nтри', JSON.stringify(await body()));

  // Заголовок на несколько строк, H1 поверх H2 заменяет, повтор снимает.
  await all('альфа\nбета');
  await tool('h2');
  check('заголовок 2 на каждой строке', (await body()) === '## альфа\n## бета', JSON.stringify(await body()));
  await tool('h1');
  check('заголовок 1 заменяет заголовок 2', (await body()) === '# альфа\n# бета', JSON.stringify(await body()));
  await tool('h1');
  check('повторный заголовок 1 снимается', (await body()) === 'альфа\nбета', JSON.stringify(await body()));

  // Нумерованный список: подряд с единицы, поверх маркированного тоже.
  await all('- a\n- b\n- c');
  await tool('ol');
  check('нумерация по порядку', (await body()) === '1. a\n2. b\n3. c', JSON.stringify(await body()));
  await set('1. a\nb\nc', 5, 8);
  await tool('ol');
  check('нумерация продолжает список выше', (await body()) === '1. a\n2. b\n3. c', JSON.stringify(await body()));

  // Чек-бокс и цитата.
  await all('купить\nпродать');
  await tool('check');
  check('чек-бокс на каждой строке', (await body()) === '- [ ] купить\n- [ ] продать', JSON.stringify(await body()));
  await tool('quote');
  check('цитата заменяет метку списка', (await body()) === '> купить\n> продать', JSON.stringify(await body()));

  // Жирный на несколько строк: каждая отдельно, метка списка снаружи; повтор снимает.
  await all('- один\nдва\n\n## три');
  await tool('bold');
  check('жирный оборачивает каждую строку', (await body()) === '- **один**\n**два**\n\n## **три**', JSON.stringify(await body()));
  await page.evaluate(() => { const t = document.querySelector('#ns-body'); t.setSelectionRange(0, t.value.length); });
  await tool('bold');
  check('повторный жирный снимается со всех строк', (await body()) === '- один\nдва\n\n## три', JSON.stringify(await body()));

  // Одна строка: выделен текст без звёздочек, повторное нажатие снимает их снаружи.
  await set('слово', 0, 5);
  await tool('italic');
  check('курсив оборачивает и выделяет текст', (await body()) === '*слово*' && (await sel()) === 'слово', JSON.stringify(await body()));
  await tool('italic');
  check('повторный курсив снимается', (await body()) === 'слово', JSON.stringify(await body()));
  await set('**x**', 2, 3);
  await tool('italic');
  check('курсив внутри жирного не путается с ним', (await body()) === '***x***', JSON.stringify(await body()));
  await set('слово', 0, 5);
  await tool('strike'); await tool('mark');
  check('зачёркнутый и маркер', (await body()) === '~~==слово==~~', JSON.stringify(await body()));

  // Разделитель и блок кода.
  await set('abc\ndef', 1, 1);
  await tool('hr');
  check('разделитель отдельной строкой', (await body()) === 'abc\n---\ndef', JSON.stringify(await body()));
  await all('a = 1\nb = 2');
  await tool('fence');
  check('блок кода оборачивает строки', (await body()) === '```\na = 1\nb = 2\n```', JSON.stringify(await body()));
  await page.evaluate(() => { const t = document.querySelector('#ns-body'); t.setSelectionRange(5, 5); });
  await tool('fence');
  check('повторно (курсор внутри блока) — блок кода снимается', (await body()) === 'a = 1\nb = 2', JSON.stringify(await body()));

  // Ctrl+B с клавиатуры.
  await set('жирно', 0, 5);
  await page.keyboard.down('Control'); await page.keyboard.press('KeyB'); await page.keyboard.up('Control');
  check('Ctrl+B делает жирным', (await body()) === '**жирно**', JSON.stringify(await body()));

  // Tab на пунктах списка — отступ, Shift+Tab — назад; на обычной строке фокус уходит дальше.
  await all('- a\n- b');
  await page.keyboard.press('Tab');
  const tab = await page.evaluate(() => ({ v: document.querySelector('#ns-body').value, focus: document.activeElement.id }));
  check('Tab сдвигает пункты списка на 2 пробела', tab.v === '  - a\n  - b' && tab.focus === 'ns-body', JSON.stringify(tab));
  await page.keyboard.down('Shift'); await page.keyboard.press('Tab'); await page.keyboard.up('Shift');
  check('Shift+Tab возвращает пункты назад', (await body()) === '- a\n- b', JSON.stringify(await body()));
  await set('- a\n- b', 7, 7);
  await page.keyboard.press('Tab');
  check('Tab с курсором на пункте сдвигает только его', (await body()) === '- a\n  - b', JSON.stringify(await body()));
  await sleep(100);
  check('правки сохраняются в заметку', await page.evaluate(() => MS.store.doc('work-1').items.fm1.body === '- a\n  - b'));
  await set('обычный текст', 3, 3);
  await page.keyboard.press('Tab');
  const plain = await page.evaluate(() => ({ v: document.querySelector('#ns-body').value, focus: document.activeElement.id }));
  check('Tab на обычной строке не меняет текст и уводит фокус', plain.v === 'обычный текст' && plain.focus !== 'ns-body', JSON.stringify(plain));


  // Показ разметки: курсив, зачёркнутый, маркер, безопасность.
  const md = await page.evaluate(() => {
    const F = MS.features;
    return {
      it: F.mdToHtml('*курсив* и **жирный** и ***оба***'),
      sm: F.mdToHtml('~~старое~~ ==важно== a == b'),
      xss: F.mdToHtml('*<img src=x onerror=alert(1)>* ~~<b>~~ ==<script>x</script>=='),
      no: F.mdToHtml('2*3*4 5 * 3 * 2'),
      intra: F.mdToHtml('(64), *eibar-*cronica, обреж**ет их в в**ыдаче, Реком==ндации==, ~~prox~~imos'),
      list: F.mdToHtml('* пункт *курсив*'),
      bold: F.mdToHtml('**жирный *с курсивом* внутри**'),
      link2: F.mdToHtml('строка\nвторая https://a.b'),
      txt: F.mdToText('*к* ~~з~~ ==м== **ж**'),
    };
  });
  check('курсив показывается', md.it.includes('<em>курсив</em>'), md.it);
  check('**жирный** по-прежнему жирный', md.it.includes('<strong>жирный</strong>') && md.it.includes('<em><strong>оба</strong></em>'), md.it);
  check('зачёркнутый и маркер показываются', md.sm.includes('<s>старое</s>') && md.sm.includes('<mark>важно</mark>') && md.sm.includes('a == b'), md.sm);
  check('разметка внутри курсива экранируется', !md.xss.includes('<img') && !md.xss.includes('<script') && !md.xss.includes('<b>')
    && md.xss.includes('<em>&lt;img src=x onerror=alert(1)&gt;</em>'), md.xss);
  check('звёздочки между цифрами и с пробелами — не курсив', !md.no.includes('<em>'), md.no);
  // Панель оформления оборачивает выделенную часть слова: такое выделение должно показываться (как в CommonMark).
  check('выделение внутри слова: курсив, жирный, маркер, зачёркнутый',
    md.intra.includes('<em>eibar-</em>cronica') && md.intra.includes('обреж<strong>ет их в в</strong>ыдаче')
      && md.intra.includes('Реком<mark>ндации</mark>') && md.intra.includes('<s>prox</s>imos'), md.intra);
  check('* в начале строки — пункт списка, курсив в нём работает', md.list.includes('<li>пункт <em>курсив</em>'), md.list);
  check('курсив внутри жирного', md.bold.includes('<strong>жирный <em>с курсивом</em> внутри</strong>'), md.bold);
  check('ссылка во второй строке абзаца работает', md.link2.includes('href="https://a.b"'), md.link2);
  check('в превью заметки метки убраны', md.txt === 'к з м ж', md.txt);

  // «Читать» показывает новое оформление.
  await set('*курсив* ~~зачёркнуто~~ ==маркер==', 0, 0);
  await page.evaluate(() => document.querySelector('#ns-body').dispatchEvent(new Event('input')));
  await page.evaluate(() => document.querySelector('#panel [data-mode="read"]').click());
  await sleep(100);
  check('«Читать»: em, s и mark на месте', await page.evaluate(() => !!document.querySelector('#ns-view em') && !!document.querySelector('#ns-view s') && !!document.querySelector('#ns-view mark')));

  // Контраст текста маркера к подложке — во всех темах, светлой и тёмной системе.
  const contrast = async () => page.evaluate(() => {
    const cv = document.createElement('canvas'); cv.width = cv.height = 1;
    const cx = cv.getContext('2d', { willReadFrequently: true });
    // Холст переводит любой цвет CSS (color-mix, oklch) в sRGB; фон под полупрозрачным — поверхность панели.
    const rgb = (c, under) => { cx.clearRect(0, 0, 1, 1); if (under) { cx.fillStyle = under; cx.fillRect(0, 0, 1, 1); } cx.fillStyle = c; cx.fillRect(0, 0, 1, 1); return [...cx.getImageData(0, 0, 1, 1).data].slice(0, 3); };
    const lum = (c) => { const [r, g, b] = c.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
    const m = document.querySelector('#ns-view mark');
    const cs = getComputedStyle(m);
    const bg = rgb(cs.backgroundColor, getComputedStyle(document.querySelector('#panel')).backgroundColor || '#fff');
    const fg = rgb(cs.color, `rgb(${bg.join(',')})`);
    const [a, b] = [lum(bg), lum(fg)].sort((x, y) => y - x);
    return Math.round(((a + 0.05) / (b + 0.05)) * 10) / 10;
  });
  const low = [];
  for (const scheme of ['light', 'dark']) {
    await page.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: scheme }]);
    for (const t of ['auto', 'rose-dawn', 'tokyo-night', 'neon', 'neon-light', 'material', 'material-dark', 'apple', 'apple-dark']) {
      await page.evaluate((t) => { if (t === 'auto') delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = t; }, t);
      await sleep(30);
      const c = await contrast();
      if (!(c >= 4.5)) low.push(`${scheme}/${t}: ${c}`);
    }
  }
  check('маркер читается во всех темах (контраст от 4.5:1)', !low.length, low.join('; '));

  check('ошибок в консоли нет', !errs.length, errs.join(' | '));
  await browser.close();
  console.log(res.join('\n'));
  process.exit(res.some((r) => r.startsWith('FAIL')) ? 1 : 0);
})().catch((e) => { console.log(res.join('\n')); console.error('CRASH', e.message); process.exit(1); });
