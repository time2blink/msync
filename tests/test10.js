// Функции очереди 1 и 2: теги, закрепление, статусы, повторы, перенос, Markdown, шаблоны, копии.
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
  const r = await page.evaluate(() => {
    const F = MS.features;
    const d = MS.store.doc('work-1');
    const d2 = MS.store.doc('work-2');
    localStorage.removeItem('ms:backups');
    const out = {};
    out.tags = F.tagsOf('Купить #Сервер/доступы и #покупки, ссылка https://x.y/z');
    MS.store.put(d, { id: 'tg1', type: 'task', listId: 'inbox', title: 'Заход #сервер/доступы', note: '', due: '', done: false, doneAt: 0, pinned: false, subs: [], order: 50 });
    out.allTags = F.allTags(d).map((x) => x.tag + ':' + x.count);
    out.withTag = F.itemsWithTag(d, 'сервер').map((i) => i.id).includes('tg1');

    const n = { id: 'nt1', type: 'note', title: 'Обычная', body: 'текст', pinned: false, updatedAt: 1 };
    MS.store.put(d, n);
    F.togglePin(d, 'nt1');
    MS.store.put(d, { id: 'nt2', type: 'note', title: 'Новая', body: '', pinned: false });
    out.pinnedFirst = F.sortNotes(MS.store.items(d, 'note'))[0].id === 'nt1';
    MS.store.put(d, { id: 'nt3', type: 'note', title: 'Ёжик и Альфа', body: 'договор с подрядчиком', pinned: false });
    const byTitle = F.sortNotes(MS.store.items(d, 'note'), 'title').map((n) => n.id);
    out.sortTitle = byTitle[0] === 'nt1' && byTitle.indexOf('nt3') < byTitle.indexOf('nt2') /* «Ёжик» раньше «Новая» */;
    out.find = F.filterNotes(MS.store.items(d, 'note'), 'ежик ДОГОВОР').map((n) => n.id).join(',');
    out.pinnedEverywhere = F.pinnedEverywhere().some((x) => x.item.id === 'nt1');

    MS.store.put(d, { id: 'st1', type: 'task', listId: 'inbox', title: 'Статус', note: '', due: '', done: false, doneAt: 0, pinned: false, subs: [], order: 60 });
    F.setStatus(d, d.items.st1, 'doing');
    out.status = F.statusOf(d.items.st1) + '/' + d.items.st1.done;
    F.setStatus(d, d.items.st1, 'done');
    out.statusDone = F.statusOf(d.items.st1) + '/' + d.items.st1.done;

    const today = new Date(); const pad = (x) => String(x).padStart(2, '0');
    const todayIso = today.getFullYear() + '-' + pad(today.getMonth() + 1) + '-' + pad(today.getDate());
    MS.store.put(d, { id: 'rp1', type: 'task', listId: 'inbox', title: 'Ежедневно', note: '', due: todayIso, done: false, doneAt: 0, pinned: false, subs: [{ t: 'шаг', d: true }], order: 70, repeat: 'daily' });
    const next = F.completeTask(d, d.items.rp1);
    out.repeatNext = next ? next.due === F.todayAcrossSpaces ? '' : next.due : null;
    out.repeatDone = d.items.rp1.done && next && !next.done && next.subs[0].d === false;
    out.nextDue = [['2026-11-27', 'weekdays'], ['2026-11-30', 'weekdays'], ['2026-01-31', 'monthly'], ['2026-12-31', 'monthly'], ['2026-03-15', 'monthly'], ['2026-11-27', 'weekly'], ['2026-11-27', 'daily']]
      .map(([iso, r]) => F.nextDue(iso, r)).join(' ') + ' ' + F.nextDue('2026-02-28', 'monthly', 31);

    MS.store.put(d, { id: 'mv1', type: 'note', title: 'Переезд', body: 'тело', pinned: false });
    const moved = F.moveItem(d, d2, 'mv1');
    out.moved = !!moved && d.items.mv1.deleted === true;
    MS.store.put(d, { id: 'mvt', type: 'task', listId: 'inbox', title: 'Задача переезжает', note: '', due: '', done: false, doneAt: 0, pinned: false, subs: [{ t: 'шаг', d: false }], order: 80 });
    const mt = F.moveItem(d, d2, 'mvt');
    out.taskMoved = !!mt && d.items.mvt.deleted === true && !d.items.mvt.title && d2.items.mvt.subs.length === 1
      && MS.store.items(d2, 'list').some((l) => l.id === d2.items.mvt.listId);
    out.movedInTarget = !!d2.items.mv1 && d2.items.mv1.title === 'Переезд';

    out.md = F.spaceToMd(MS.store.doc('work-1'));
    out.mdHasBox = out.md.includes('- [') && out.md.includes('## Заметки');
    const safe = F.mdToHtml('<script>x</script> **жирно** `код` [ссылка](https://a.b) https://c.d\n- [x] готово\n- [ ] нет\n```\n<b>\n```');
    out.htmlSafe = !safe.includes('<script>') && safe.includes('&lt;script&gt;');
    out.htmlBold = safe.includes('<strong>жирно</strong>') && safe.includes('<code>код</code>');
    out.htmlLinks = safe.includes('href="https://a.b"') && safe.includes('href="https://c.d"');
    out.htmlBoxes = safe.includes('☑') && safe.includes('☐') && safe.includes('<pre><code>') && safe.includes('&lt;b&gt;');

    MS.store.put(d2, { id: 'td1', type: 'task', listId: MS.store.items(d2, 'list')[0].id, title: 'Сегодня', note: '', due: todayIso, done: false, doneAt: 0, pinned: false, subs: [], order: 1 });
    out.today = F.todayAcrossSpaces(todayIso).some((x) => x.item.id === 'td1');
    MS.store.put(d2, { id: 'pl1', type: 'task', listId: MS.store.items(d2, 'list')[0].id, title: 'Без срока', note: '', due: '', done: false, doneAt: 0, pinned: false, subs: [], order: 2 });
    out.planBefore = F.todayAcrossSpaces(todayIso).some((x) => x.item.id === 'pl1');
    F.togglePlan(d2, d2.items.pl1, '2000-01-01'); // взяли в план давно и не сделали — всё ещё в «Сегодня»
    const pr = F.todayAcrossSpaces(todayIso).find((x) => x.item.id === 'pl1');
    out.planIn = !!pr && pr.planned && !pr.late;
    F.togglePlan(d2, d2.items.pl1, todayIso);
    out.planOut = !F.todayAcrossSpaces(todayIso).some((x) => x.item.id === 'pl1');

    MS.store.put(d, { id: 'tr1', type: 'task', listId: 'inbox', title: 'В корзину', note: 'заметка', due: '', done: false, doneAt: 0, pinned: false, subs: [], order: 90 });
    MS.store.remove(d, 'tr1');
    out.trashKept = d.items.tr1.deleted === true && d.items.tr1.title === 'В корзину' && !MS.store.items(d, 'task').some((t) => t.id === 'tr1');
    out.trashListed = F.trashOf(d).some((t) => t.id === 'tr1');
    F.restoreFromTrash(d, 'tr1');
    out.trashBack = !d.items.tr1.deleted && MS.store.items(d, 'task').some((t) => t.id === 'tr1');
    MS.store.remove(d, 'tr1');
    F.forget(d, 'tr1');
    out.trashForgot = d.items.tr1.deleted && !d.items.tr1.title && !F.trashOf(d).some((t) => t.id === 'tr1');
    MS.store.put(d, { id: 'tr2', type: 'note', title: 'Старая', body: 'x', pinned: false });
    MS.store.remove(d, 'tr2');
    d.items.tr2.updatedAt = Date.now() - 31 * 864e5;
    F.pruneTrash();
    out.trashPruned = d.items.tr2.deleted && !d.items.tr2.title;

    F.saveTemplate('Публикация', ['Написать текст', '', 'Проверить ссылки']);
    const tplList = F.applyTemplate(d, 'Публикация');
    out.template = !!tplList && MS.store.items(d, 'task').filter((t) => t.listId === tplList.id).length === 2;
    out.templateSaved = F.templates().some((t) => t.name === 'Публикация' && t.lines.length === 2);

    out.backupFirst = F.backupIfDue(todayIso);
    out.backupSecond = F.backupIfDue(todayIso);
    out.backupCount = F.backupList().length;
    return out;
  });
  check('теги с вложенностью и без учёта регистра', JSON.stringify(r.tags) === JSON.stringify(['сервер/доступы', 'покупки']), r.tags.join(','));
  check('сводка тегов учитывает вложенность', r.allTags.includes('сервер:1') && r.allTags.includes('сервер/доступы:1'), r.allTags.join(' '));
  check('поиск по тегу находит вложенные', r.withTag);
  check('закреплённые заметки сверху', r.pinnedFirst);
  check('корзина: удалённое хранит текст и скрыто из списков', r.trashKept && r.trashListed, `${r.trashKept}/${r.trashListed}`);
  check('корзина: возврат, удаление навсегда, очистка через 30 дней', r.trashBack && r.trashForgot && r.trashPruned, `${r.trashBack}/${r.trashForgot}/${r.trashPruned}`);
  check('заметки по названию: закреплённая всё равно первая', r.sortTitle);
  check('поиск по заметкам: все слова, без регистра и «ё»', r.find === 'nt3', r.find);
  check('закреплённое попадает в быстрый доступ', r.pinnedEverywhere);
  check('статус «в работе» не означает готово', r.status === 'doing/false', r.status);
  check('статус «готово» отмечает задачу', r.statusDone === 'done/true', r.statusDone);
  check('повторяющаяся задача создаёт следующую и сбрасывает шаги', r.repeatDone);
  check('следующий срок: по будням через выходные, каждый месяц с концом месяца',
    r.nextDue === '2026-11-30 2026-12-01 2026-02-28 2027-01-31 2026-04-15 2026-12-04 2026-11-28 2026-03-31', r.nextDue);
  check('перенос заметки в другую работу', r.moved && r.movedInTarget);
  check('перенос задачи в другой спейс: с шагами, в его список', r.taskMoved);
  check('задача без срока попадает в «Сегодня», когда её взяли в план, и уходит, когда убрали', !r.planBefore && r.planIn && r.planOut, `${r.planBefore}/${r.planIn}/${r.planOut}`);
  check('Markdown спейса с галочками и заметками', r.mdHasBox);
  check('Markdown безопасен: скрипты экранируются', r.htmlSafe);
  check('Markdown: жирный, код', r.htmlBold);
  check('Markdown: ссылки', r.htmlLinks);
  check('Markdown: чек-листы и блоки кода', r.htmlBoxes);
  check('сегодняшние задачи собираются по всем работам', r.today);
  check('шаблон создаёт список с задачами', r.template);
  check('шаблон сохраняется для следующих раз', r.templateSaved);
  check('ежедневная копия создаётся один раз в день', r.backupFirst === true && r.backupSecond === false);
  check('копия видна в списке', r.backupCount === 1, 'копий: ' + r.backupCount);
  check('ошибок в консоли нет', errs.length === 0, errs.join(';'));
  console.log(res.join('\n'));
  await browser.close();
})().catch((e) => { console.log(res.join('\n')); console.error('CRASH', e.message); process.exit(1); });
