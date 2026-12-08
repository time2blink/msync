import { MS } from '../core/state.js';
import '../core/store.js';
import '../core/crypto.js';
import '../core/sync.js';
import '../core/spring.js';
import '../core/days.js';
import '../core/features.js';
import '../core/images.js';
import '../core/time.js';
import '../core/schema.js';
import '../core/money.js';
import '../core/secrets.js';
import '../core/share.js';
import '../core/links.js';
import '../core/rels.js';
import '../core/plan.js';
import '../core/report.js';
import '../core/s3.js';
import '../core/files.js';
import '../core/inbox.js';
import '../core/shared.js';
import './ripple.js';
import { mdEdit, mdIndent } from './md-edit.js';
import { makeFields } from './fields.js';
// Интерфейс.

  const S = MS.store;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---------- иконки ----------
  // Значки Tabler Icons 3.24 (MIT, лицензия в js/ui/tabler-icons-LICENSE.txt), контурные, сетка 24.
  // В комментарии у каждого — имя значка в наборе Tabler, по нему легко найти замену на tabler.io/icons.
  const P = {
    dots: '<path d="M5 12m-1 0a1 1 0 1 0 2 0a1 1 0 1 0 -2 0"/><path d="M12 12m-1 0a1 1 0 1 0 2 0a1 1 0 1 0 -2 0"/><path d="M19 12m-1 0a1 1 0 1 0 2 0a1 1 0 1 0 -2 0"/>', // dots
    expand: '<path d="M16 4l4 0l0 4"/><path d="M14 10l6 -6"/><path d="M8 20l-4 0l0 -4"/><path d="M4 20l6 -6"/><path d="M16 20l4 0l0 -4"/><path d="M14 14l6 6"/><path d="M8 4l-4 0l0 4"/><path d="M4 4l6 6"/>', // arrows-maximize
    shrink: '<path d="M5 9l4 0l0 -4"/><path d="M3 3l6 6"/><path d="M5 15l4 0l0 4"/><path d="M3 21l6 -6"/><path d="M19 9l-4 0l0 -4"/><path d="M15 9l6 -6"/><path d="M19 15l-4 0l0 4"/><path d="M15 15l6 6"/>', // arrows-minimize
    list: '<path d="M9 6l11 0"/><path d="M9 12l11 0"/><path d="M9 18l11 0"/><path d="M5 6l0 .01"/><path d="M5 12l0 .01"/><path d="M5 18l0 .01"/>', // list
    note: '<path d="M14 3v4a1 1 0 0 0 1 1h4"/><path d="M17 21h-10a2 2 0 0 1 -2 -2v-14a2 2 0 0 1 2 -2h7l5 5v11a2 2 0 0 1 -2 2z"/><path d="M9 9l1 0"/><path d="M9 13l6 0"/><path d="M9 17l6 0"/>', // file-text
    cal: '<path d="M4 7a2 2 0 0 1 2 -2h12a2 2 0 0 1 2 2v12a2 2 0 0 1 -2 2h-12a2 2 0 0 1 -2 -2v-12z"/><path d="M16 3v4"/><path d="M8 3v4"/><path d="M4 11h16"/><path d="M11 15h1"/><path d="M12 15v3"/>', // calendar
    today: '<path d="M4 5m0 2a2 2 0 0 1 2 -2h12a2 2 0 0 1 2 2v12a2 2 0 0 1 -2 2h-12a2 2 0 0 1 -2 -2z"/><path d="M16 3l0 4"/><path d="M8 3l0 4"/><path d="M4 11l16 0"/><path d="M8 15h2v2h-2z"/>', // calendar-event
    board: '<path d="M4 4l6 0"/><path d="M14 4l6 0"/><path d="M4 8m0 2a2 2 0 0 1 2 -2h2a2 2 0 0 1 2 2v8a2 2 0 0 1 -2 2h-2a2 2 0 0 1 -2 -2z"/><path d="M14 8m0 2a2 2 0 0 1 2 -2h2a2 2 0 0 1 2 2v2a2 2 0 0 1 -2 2h-2a2 2 0 0 1 -2 -2z"/>', // layout-kanban
    tag: '<path d="M7.5 7.5m-1 0a1 1 0 1 0 2 0a1 1 0 1 0 -2 0"/><path d="M3 6v5.172a2 2 0 0 0 .586 1.414l7.71 7.71a2.41 2.41 0 0 0 3.408 0l5.592 -5.592a2.41 2.41 0 0 0 0 -3.408l-7.71 -7.71a2 2 0 0 0 -1.414 -.586h-5.172a3 3 0 0 0 -3 3z"/>', // tag
    done: '<path d="M5 12l5 5l10 -10"/>', // check
    lock: '<path d="M5 13a2 2 0 0 1 2 -2h10a2 2 0 0 1 2 2v6a2 2 0 0 1 -2 2h-10a2 2 0 0 1 -2 -2v-6z"/><path d="M11 16a1 1 0 1 0 2 0a1 1 0 0 0 -2 0"/><path d="M8 11v-4a4 4 0 1 1 8 0v4"/>', // lock
    unlock: '<path d="M5 11m0 2a2 2 0 0 1 2 -2h10a2 2 0 0 1 2 2v6a2 2 0 0 1 -2 2h-10a2 2 0 0 1 -2 -2z"/><path d="M12 16m-1 0a1 1 0 1 0 2 0a1 1 0 1 0 -2 0"/><path d="M8 11v-5a4 4 0 0 1 8 0"/>', // lock-open
    sync: '<path d="M20 11a8.1 8.1 0 0 0 -15.5 -2m-.5 -4v4h4"/><path d="M4 13a8.1 8.1 0 0 0 15.5 2m.5 4v-4h-4"/>', // refresh
    gear: '<path d="M14 6m-2 0a2 2 0 1 0 4 0a2 2 0 1 0 -4 0"/><path d="M4 6l8 0"/><path d="M16 6l4 0"/><path d="M8 12m-2 0a2 2 0 1 0 4 0a2 2 0 1 0 -4 0"/><path d="M4 12l2 0"/><path d="M10 12l10 0"/><path d="M17 18m-2 0a2 2 0 1 0 4 0a2 2 0 1 0 -4 0"/><path d="M4 18l11 0"/><path d="M19 18l1 0"/>', // adjustments-horizontal
    plus: '<path d="M12 5l0 14"/><path d="M5 12l14 0"/>', // plus
    star: '<path d="M12 17.75l-6.172 3.245l1.179 -6.873l-5 -4.867l6.9 -1l3.086 -6.253l3.086 6.253l6.9 1l-5 4.867l1.179 6.873z"/>', // star
    search: '<path d="M10 10m-7 0a7 7 0 1 0 14 0a7 7 0 1 0 -14 0"/><path d="M21 21l-6 -6"/>', // search
    trash: '<path d="M4 7l16 0"/><path d="M10 11l0 6"/><path d="M14 11l0 6"/><path d="M5 7l1 12a2 2 0 0 0 2 2h8a2 2 0 0 0 2 -2l1 -12"/><path d="M9 7v-3a1 1 0 0 1 1 -1h4a1 1 0 0 1 1 1v3"/>', // trash
    copy: '<path d="M7 7m0 2.667a2.667 2.667 0 0 1 2.667 -2.667h8.666a2.667 2.667 0 0 1 2.667 2.667v8.666a2.667 2.667 0 0 1 -2.667 2.667h-8.666a2.667 2.667 0 0 1 -2.667 -2.667z"/><path d="M4.012 16.737a2.005 2.005 0 0 1 -1.012 -1.737v-10c0 -1.1 .9 -2 2 -2h10c.75 0 1.158 .385 1.5 1"/>', // copy
    x: '<path d="M18 6l-12 12"/><path d="M6 6l12 12"/>', // x
    left: '<path d="M15 6l-6 6l6 6"/>', // chevron-left
    right: '<path d="M9 6l6 6l-6 6"/>', // chevron-right
    grip: '<path d="M9 5m-1 0a1 1 0 1 0 2 0a1 1 0 1 0 -2 0"/><path d="M9 12m-1 0a1 1 0 1 0 2 0a1 1 0 1 0 -2 0"/><path d="M9 19m-1 0a1 1 0 1 0 2 0a1 1 0 1 0 -2 0"/><path d="M15 5m-1 0a1 1 0 1 0 2 0a1 1 0 1 0 -2 0"/><path d="M15 12m-1 0a1 1 0 1 0 2 0a1 1 0 1 0 -2 0"/><path d="M15 19m-1 0a1 1 0 1 0 2 0a1 1 0 1 0 -2 0"/>', // grip-vertical
    edit: '<path d="M4 20h4l10.5 -10.5a2.828 2.828 0 1 0 -4 -4l-10.5 10.5v4"/><path d="M13.5 6.5l4 4"/>', // pencil
    link: '<path d="M9 15l6 -6"/><path d="M11 6l.463 -.536a5 5 0 0 1 7.071 7.072l-.534 .464"/><path d="M13 18l-.397 .534a5.068 5.068 0 0 1 -7.127 0a4.972 4.972 0 0 1 0 -7.071l.524 -.463"/>', // link
    ol: '<path d="M11 6h9"/><path d="M11 12h9"/><path d="M12 18h8"/><path d="M4 16a2 2 0 1 1 4 0c0 .591 -.5 1 -1 1.5l-3 2.5h4"/><path d="M6 10v-6l-2 2"/>', // list-numbers
    checklist: '<path d="M3.5 5.5l1.5 1.5l2.5 -2.5"/><path d="M3.5 11.5l1.5 1.5l2.5 -2.5"/><path d="M3.5 17.5l1.5 1.5l2.5 -2.5"/><path d="M11 6l9 0"/><path d="M11 12l9 0"/><path d="M11 18l9 0"/>', // list-check
    quote: '<path d="M10 11h-4a1 1 0 0 1 -1 -1v-3a1 1 0 0 1 1 -1h3a1 1 0 0 1 1 1v6c0 2.667 -1.333 4.333 -4 5"/><path d="M19 11h-4a1 1 0 0 1 -1 -1v-3a1 1 0 0 1 1 -1h3a1 1 0 0 1 1 1v6c0 2.667 -1.333 4.333 -4 5"/>', // quote
    hr: '<path d="M3 12l0 .01"/><path d="M7 12l10 0"/><path d="M21 12l0 .01"/>', // separator
    code: '<path d="M7 8l-4 4l4 4"/><path d="M17 8l4 4l-4 4"/><path d="M14 4l-4 16"/>', // code
    play: '<path d="M7 4v16l13 -8z"/>', // player-play
    clock: '<path d="M3 12a9 9 0 1 0 18 0a9 9 0 0 0 -18 0"/><path d="M12 7v5l3 3"/>', // clock
    users: '<path d="M5 7a4 4 0 1 0 8 0a4 4 0 1 0 -8 0"/><path d="M3 21v-2a4 4 0 0 1 4 -4h4a4 4 0 0 1 4 4v2"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/><path d="M21 21v-2a4 4 0 0 0 -3 -3.85"/>', // users
    eye: '<path d="M10 12a2 2 0 1 0 4 0a2 2 0 0 0 -4 0"/><path d="M21 12c-2.4 4 -5.4 6 -9 6c-3.6 0 -6.6 -2 -9 -6c2.4 -4 5.4 -6 9 -6c3.6 0 6.6 2 9 6"/>', // eye
    eyeoff: '<path d="M10.585 10.587a2 2 0 0 0 2.829 2.828"/><path d="M16.681 16.673a8.717 8.717 0 0 1 -4.681 1.327c-3.6 0 -6.6 -2 -9 -6c1.272 -2.12 2.712 -3.678 4.32 -4.674m2.86 -1.146a9.055 9.055 0 0 1 1.82 -.18c3.6 0 6.6 2 9 6c-.666 1.11 -1.379 2.067 -2.138 2.87"/><path d="M3 3l18 18"/>', // eye-off
    external: '<path d="M12 6h-6a2 2 0 0 0 -2 2v10a2 2 0 0 0 2 2h10a2 2 0 0 0 2 -2v-6"/><path d="M11 13l9 -9"/><path d="M15 4h5v5"/>', // external-link
    mail: '<path d="M3 7a2 2 0 0 1 2 -2h14a2 2 0 0 1 2 2v10a2 2 0 0 1 -2 2h-14a2 2 0 0 1 -2 -2v-10z"/><path d="M3 7l9 6l9 -6"/>', // mail
    phone: '<path d="M5 4h4l2 5l-2.5 1.5a11 11 0 0 0 5 5l1.5 -2.5l5 2v4a2 2 0 0 1 -2 2a16 16 0 0 1 -15 -15a2 2 0 0 1 2 -2"/>', // phone
    filter: '<path d="M4 4h16v2.172a2 2 0 0 1 -.586 1.414l-4.414 4.414v7l-6 2v-8.5l-4.48 -4.928a2 2 0 0 1 -.52 -1.345v-2.227z"/>', // filter
    up: '<path d="M6 15l6 -6l6 6"/>', // chevron-up
    down: '<path d="M6 9l6 6l6 -6"/>', // chevron-down
    table: '<path d="M3 5a2 2 0 0 1 2 -2h14a2 2 0 0 1 2 2v14a2 2 0 0 1 -2 2h-14a2 2 0 0 1 -2 -2v-14z"/><path d="M3 10h18"/><path d="M10 3v18"/>', // table
    key: '<path d="M16.555 3.843l3.602 3.602a2.877 2.877 0 0 1 0 4.069l-2.643 2.643a2.877 2.877 0 0 1 -4.069 0l-.301 -.301l-6.558 6.558a2 2 0 0 1 -1.239 .578l-.175 .008h-1.172a1 1 0 0 1 -.993 -.883l-.007 -.117v-1.172a2 2 0 0 1 .467 -1.284l.119 -.13l.414 -.414h2v-2h2v-2l2.144 -2.144l-.301 -.301a2.877 2.877 0 0 1 0 -4.069l2.643 -2.643a2.877 2.877 0 0 1 4.069 0z"/><path d="M15 9h.01"/>', // key
    wallet: '<path d="M17 8v-3a1 1 0 0 0 -1 -1h-10a2 2 0 0 0 0 4h12a1 1 0 0 1 1 1v3m0 4v3a1 1 0 0 1 -1 1h-12a2 2 0 0 1 -2 -2v-12"/><path d="M20 12v4h-4a2 2 0 0 1 0 -4h4"/>', // wallet
    repeat: '<path d="M4 12v-3a3 3 0 0 1 3 -3h13m-3 -3l3 3l-3 3"/><path d="M20 12v3a3 3 0 0 1 -3 3h-13m3 3l-3 -3l3 -3"/>', // repeat
    listview: '<path d="M13 5h8"/><path d="M13 9h5"/><path d="M13 15h8"/><path d="M13 19h5"/><path d="M3 4m0 1a1 1 0 0 1 1 -1h4a1 1 0 0 1 1 1v4a1 1 0 0 1 -1 1h-4a1 1 0 0 1 -1 -1z"/><path d="M3 14m0 1a1 1 0 0 1 1 -1h4a1 1 0 0 1 1 1v4a1 1 0 0 1 -1 1h-4a1 1 0 0 1 -1 -1z"/>', // list-details
    stop: '<path d="M5 5m0 2a2 2 0 0 1 2 -2h10a2 2 0 0 1 2 2v10a2 2 0 0 1 -2 2h-10a2 2 0 0 1 -2 -2z"/>', // player-stop
    clip: '<path d="M15 7l-6.5 6.5a1.5 1.5 0 0 0 3 3l6.5 -6.5a3 3 0 0 0 -6 -6l-6.5 6.5a4.5 4.5 0 0 0 9 9l6.5 -6.5"/>', // paperclip
    download: '<path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2 -2v-2"/><path d="M7 11l5 5l5 -5"/><path d="M12 4l0 12"/>', // download
    chart: '<path d="M3 13a1 1 0 0 1 1 -1h4a1 1 0 0 1 1 1v6a1 1 0 0 1 -1 1h-4a1 1 0 0 1 -1 -1z"/><path d="M15 9a1 1 0 0 1 1 -1h4a1 1 0 0 1 1 1v10a1 1 0 0 1 -1 1h-4a1 1 0 0 1 -1 -1z"/><path d="M9 5a1 1 0 0 1 1 -1h4a1 1 0 0 1 1 1v14a1 1 0 0 1 -1 1h-4a1 1 0 0 1 -1 -1z"/><path d="M4 20h14"/>', // chart-bar
    codeblock: '<path d="M14.5 4h2.5a3 3 0 0 1 3 3v10a3 3 0 0 1 -3 3h-10a3 3 0 0 1 -3 -3v-5"/><path d="M6 5l-2 2l2 2"/><path d="M10 9l2 -2l-2 -2"/>', // source-code
  };
  const icon = (n, size = 20) =>
    `<svg class="ico" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[n]}</svg>`;

  // ---------- даты ----------
  const pad = (n) => String(n).padStart(2, '0');
  const dstr = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const today = () => dstr(new Date());
  const parseD = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  const dayDiff = (s) => Math.round((parseD(s) - parseD(today())) / 864e5);
  function dueLabel(s) {
    const n = dayDiff(s);
    if (n === 0) return 'сегодня';
    if (n === 1) return 'завтра';
    if (n === -1) return 'вчера';
    return parseD(s).toLocaleDateString('ru', { day: 'numeric', month: 'short' });
  }
  // Срок с временем: «сегодня, 15:00». Просрочено и то, что сегодня, но время уже прошло.
  const nowHM = () => { const d = new Date(); return pad(d.getHours()) + ':' + pad(d.getMinutes()); };
  const dueText = (t) => (t.due ? dueLabel(t.due) + (t.time ? ', ' + t.time : '') : '');
  const isLate = (t) => !t.done && !!t.due && (dayDiff(t.due) < 0 || (dayDiff(t.due) === 0 && !!t.time && t.time < nowHM()));
  const longDay = (d) => d.toLocaleDateString('ru', { day: 'numeric', month: 'long', weekday: 'long' });
  function ago(ts) {
    if (!ts) return '';
    const m = Math.round((Date.now() - ts) / 60000);
    if (m < 1) return 'только что';
    if (m < 60) return m + ' мин назад';
    if (m < 60 * 24) return Math.round(m / 60) + ' ч назад';
    return new Date(ts).toLocaleDateString('ru', { day: 'numeric', month: 'short' });
  }

  // ---------- состояние экрана ----------
  let view = 'tasks';
  let query = '';
  let period = 'week';
  let calMonth = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
  let calDay = today();
  let focusAfter = null;
  const expanded = new Set(); // раскрытые задачи: состояние только этого экрана, не синхронизируется
  let justOpened = null;

  const VIEWS = [
    ['tasks', 'Задачи', 'list'],
    ['today', 'План дня', 'today'],
    ['board', 'Доска', 'board'],
    ['notes', 'Заметки', 'note'],
    ['coll', 'Коллекции', 'table'],
    ['money', 'Расходы', 'wallet'],
    ['tags', 'Теги', 'tag'],
    ['calendar', 'Календарь', 'cal'],
    ['journal', 'Итоги', 'chart'],
    ['trash', 'Корзина', 'trash'],
  ];
  // «Итоги года» (view 'year') — не отдельный пункт меню, а период «Год» в разделе «Итоги» (journal).
  // Под «Ещё»: на телефоне — меню над нижней панелью, на ноутбуке — сворачиваемая группа в боковой панели.
  const MORE_VIEWS = ['coll', 'money', 'tags', 'journal', 'year', 'trash'];
  const menuView = () => (view === 'year' ? 'journal' : view);
  // Боковая панель колонкой (широкий экран): «Ещё» раскрывает группу на месте, а не меню.
  const sideCol = () => matchMedia('(min-width: 1100px)').matches;
  // Вид списка: отметка кружком (по умолчанию), номер или маркер. Хранится в записи списка (поле style).
  const LIST_STYLES = [['', 'Чек-лист'], ['num', 'Нумерованный'], ['bullet', 'Маркеры']];
  // Плотность задач: на этом устройстве (cfg.density), у отдельного списка — своя (поле density списка).
  const DENSITIES = [['compact', 'Компактно'], ['normal', 'Обычно'], ['detailed', 'Подробно']];
  const density = () => (DENSITIES.some(([k]) => k === MS.cfg.density) ? MS.cfg.density : 'normal');
  // Разделы, которые можно убрать из меню (Настройки → «Разделы»), на этом устройстве. «Задачи» убрать нельзя.
  const HIDEABLE = () => [...VIEWS.filter(([id]) => id !== 'tasks').map(([id, name]) => [id, name]), ['vault', 'Сейф'], ['timer', 'Учёт времени']];
  const hidden = (id) => Array.isArray(MS.cfg.hidden) && MS.cfg.hidden.includes(id);
  const shownViews = () => VIEWS.filter(([id]) => !hidden(id));
  // Учёт времени «по задачам» (на этом устройстве): у задач кнопка ▶, время копится на задаче.
  const timeMode = () => MS.cfg.timeMode === 'task';
  let tagFilter = '';
  const F = () => MS.features;
  const X = () => MS.schema; // свои типы и поля (core/schema.js)
  const TF = makeFields({ esc, icon }); // разметка полей (ui/fields.js)

  const isVault = () => MS.cfg.space === MS.VAULT;
  const cur = () => S.doc(MS.cfg.space);
  const tasksOf = (doc) => S.items(doc, 'task');
  const listsOf = (doc) => S.items(doc, 'list').sort((a, b) => (a.order || 0) - (b.order || 0));

  // ---------- каркас ----------
  function render() {
    renderSide();
    renderMain();
  }

  function renderSide() {
    const sp = S.spaces();
    $('#spaces').innerHTML =
      sp.map((d) => `
        <div class="space-row"><button class="space ${d.id === MS.cfg.space ? 'on' : ''}" data-space="${esc(d.id)}" style="--c:${esc(d.color)}">
          <span class="dot"></span><span class="space-name">${esc(d.name)}</span>${spaceTag(d)}
        </button>${d.id === MS.cfg.space ? `<button class="space-edit" data-edit-space="${esc(d.id)}" aria-label="Изменить спейс «${esc(d.name)}»" title="Изменить спейс">${icon('edit', 15)}</button>` : ''}</div>`).join('') +
      (hidden('vault') && !isVault() ? '' : `<button class="space ${isVault() ? 'on' : ''}" data-space="${MS.VAULT}" style="--c:${MS.VAULT_COLOR}">
          <span class="dot lockdot">${icon(MS.vault ? 'unlock' : 'lock', 14)}</span><span class="space-name">Сейф</span>
        </button>`) + `
        <button class="space add-space" data-act="new-space">${icon('plus', 16)}<span class="space-name">Новый спейс</span></button>`;

    // Сначала главные разделы, потом те, что под «Ещё», и кнопка «Ещё». На телефоне и в шапке разделы под «Ещё»
    // скрыты стилями (открываются меню). В боковой панели группа раскрывается на месте «Ещё», раздел, где вы сейчас,
    // виден всегда, а кнопка в раскрытой группе — тихое «Свернуть» под ней.
    const vBtn = ([id, name, ic]) => `<button class="view ${MORE_VIEWS.includes(id) ? 'is-more' : ''} ${menuView() === id && !query ? 'on' : ''}" data-view="${id}">${icon(ic)}<span>${name}</span></button>`;
    const mainV = shownViews().filter(([id]) => !MORE_VIEWS.includes(id)), moreV = shownViews().filter(([id]) => MORE_VIEWS.includes(id));
    const moreOn = MORE_VIEWS.includes(view) && !query && !sideCol();
    $('#views').classList.toggle('more-open', !!MS.cfg.sideMore);
    const less = sideCol() && !!MS.cfg.sideMore;
    $('#views').innerHTML = mainV.map(vBtn).join('') + moreV.map(vBtn).join('') +
      (moreV.length
        ? `<button class="view view-more ${moreOn ? 'on' : ''} ${less ? 'is-less' : ''}" data-act="more-views" aria-haspopup="${sideCol() ? 'false' : 'menu'}" aria-expanded="${less}">${less
          ? `${icon('up')}<span>Свернуть</span>`
          : `${icon('dots')}<span>Ещё</span><span class="vm-chev">${icon('down', 14)}</span>`}</button>` : '');

    // Быстрый доступ: закреплённое по всем работам.
    const quick = F().pinnedEverywhere();
    $('#quick').innerHTML = quick.length
      ? '<p class="quick-title">Быстрый доступ</p>' + quick.slice(0, 8).map((q) =>
        `<button class="view quick-item" data-quick-space="${esc(q.space)}" data-quick-id="${esc(q.item.id)}">${icon('star', 15)}<span>${esc(q.item.title || q.item.name || 'Заметка')}</span></button>`).join('')
      : '';

    const st = MS.sync.state;
    const label = !MS.sync.configured() ? 'Синхронизация не настроена'
      : st.status === 'syncing' ? 'Синхронизация…'
        : st.status === 'error' ? st.error
          : st.vaultConflict ? 'Сейф не синхронизирован: другой пароль на GitHub'
          : st.at ? 'Синхронизировано ' + ago(st.at) : 'Готово к синхронизации';
    $('#foot').innerHTML = `
      <button class="foot-btn sync-btn ${st.status}" data-act="sync" title="${esc(label)}">
        ${icon('sync', 18)}<span class="foot-label">${esc(label)}</span>
      </button>
      ${MS.vault ? `<button class="foot-btn" data-act="lock" title="Заблокировать сейф">${icon('lock', 18)}<span class="foot-label">Заблокировать сейф</span></button>` : ''}
      ${hidden('timer') && !MS.time.running() ? '' : `<button class="foot-btn timer-btn ${MS.time.running() ? 'on' : ''}" data-act="timer" title="Учёт времени по работе">${icon('cal', 18)}<span class="foot-label">${MS.time.running() ? 'Идёт учёт времени · стоп' : 'Учёт времени: старт'}</span></button>`}
      <button class="foot-btn" data-act="settings" title="Настройки">${icon('gear', 18)}<span class="foot-label">Настройки</span></button>`;
  }

  function renderMain() {
    relIdxCache = null;
    const doc = cur();
    const color = isVault() ? MS.VAULT_COLOR : (doc ? doc.color : MS.COLORS[0]);
    document.documentElement.style.setProperty('--accent', color);
    paintThemeColor();
    $('#title').textContent = isVault() ? 'Сейф' : (doc ? doc.name : '');
    // Темы «Неон» и «Хром» (neon*): при смене спейса название коротко «сбоит». В остальных темах у класса нет стилей.
    if (shownSpace !== MS.cfg.space) {
      if (shownSpace !== null) closePanel(); // запись из прошлого спейса не остаётся открытой
      const t = $('#title');
      if (shownSpace !== null) { t.classList.remove('glitch'); void t.offsetWidth; t.classList.add('glitch'); }
      shownSpace = MS.cfg.space;
    }
    const c = $('#content');
    // Выбор задач живёт в пределах одного экрана: другой раздел, спейс или поиск — выбор снимается.
    const sk = (query ? 'search' : view) + '|' + MS.cfg.space;
    if (selKey !== sk) { sel.clear(); selAnchor = null; selKey = sk; }
    c.className = 'content view-' + (query ? 'search' : view);
    // Доска с четырьмя и больше колонками шире обычной колонки контента (шапка раздвигается вместе с ней).
    let boardN = view === 'board' && !query && doc && !isVault() ? F().boardCols(doc).length : 0;
    if (view === 'coll' && !query && doc && !(isVault() && !MS.vault)) {
      const ty = collType(), cc = ty && collCfg(ty.id), b = ty && cc.mode === 'board' ? collBoardCols(doc, ty, cc) : null;
      if (b) boardN = b.cols.length;
      // Таблица с шестью и больше колонками тоже раздвигает колонку контента, чтобы суммы справа были видны сразу.
      else if (ty && (cc.mode === 'table' || (cc.mode === 'board' && !b))) boardN = Math.ceil((ty.defs.length + 1 + (ty.base === 'task' ? 1 : 0)) * 0.6);
    }
    $('.main').classList.toggle('board-wide', boardN > 3);
    if (boardN > 3) $('.main').style.setProperty('--board-cols', boardN); else $('.main').style.removeProperty('--board-cols');
    // Смена раздела или спейса: новый экран проявляется (стили есть только у тем «Пастель» и «Графит», material*).
    const vkey = (query ? 'search' : view) + '|' + MS.cfg.space;
    if (shownView !== null && shownView !== vkey) {
      c.classList.add('view-in');
      if (shownTab !== view) { const on = $('#views .view.on'); if (on) on.classList.add('just-on'); }
    }
    const fabWas = shownView !== null && shownView !== vkey;
    shownView = vkey; shownTab = view;
    $('#fab').hidden = true;
    if (isVault() && !MS.vault) { c.innerHTML = vaultGate(); const i = $('input', c); if (i) i.focus(); requestAnimationFrame(cornerArt); return; }
    if (!doc) { c.innerHTML = ''; return; }
    // Фокус стоял на строке записи: после перерисовки вернём его туда же, а если строки больше нет
    // (удалили, отметили выполненной) — на соседнюю. Иначе клавиатура теряется после каждой правки.
    const was = openers(), wasI = was.indexOf(document.activeElement);
    const keepIds = wasI < 0 ? [] : [wasI, wasI + 1, wasI - 1].filter((i) => was[i]).map((i) => was[i].closest('[data-id]').dataset.id);
    c.innerHTML = query ? searchView(doc)
      : view === 'today' ? todayView()
        : view === 'board' ? boardView(doc)
          : view === 'tags' ? tagsView(doc)
            : view === 'notes' ? notesView(doc)
            : view === 'coll' ? collView(doc)
            : view === 'money' ? moneyView(doc)
        : view === 'calendar' ? calendarView(doc)
          : view === 'journal' ? journalView(doc)
          : view === 'year' ? yearView()
          : view === 'trash' ? trashView(doc)
            : tasksView(doc);
    if (isVault() && MS.vault && MS.sync.state.vaultConflict) c.insertAdjacentHTML('afterbegin', vaultConflictBanner());
    const ro = !isVault() && SH$().readonly(doc.id);
    $('.main').classList.toggle('ro-space', ro);
    if (ro) c.insertAdjacentHTML('afterbegin', `<p class="ro-note" role="note">${icon('eye', 16)}<span>Только чтение: у вашего токена нет права менять этот общий спейс. Правки здесь не сохраняются.</span></p>`);
    shownConflict = MS.sync.state.vaultConflict;
    hydrateImgs(c);
    if (view === 'today' && !query) bindPlanView(c);
    if (view === 'year' && !query) bindYear(c);
    if (focusAfter) { const el = $(focusAfter, c); if (el) el.focus(); focusAfter = null; }
    else if (keepIds.length && !c.contains(document.activeElement)) {
      const now = openers();
      const b = keepIds.map((id) => now.find((x) => x.closest('[data-id]').dataset.id === id)).find(Boolean);
      if (b) b.focus({ preventScroll: true });
    }
    markOpenRow();
    paintSel();
    syncFab(c, fabWas);
  }
  let shownConflict = false;
  let shownSpace = null;
  let shownView = null;
  let shownTab = null;

  // Плавающая кнопка тем material* («Пастель», «Графит») и apple* («Стекло», «Обсидиан»): главное действие экрана — новая заметка или новая задача.
  // В остальных темах кнопка скрыта стилями.
  function syncFab(c, animate) {
    const fab = $('#fab');
    const note = $('[data-act="new-note"]', c);
    const add = note ? null : $('.add input', c);
    fab.hidden = !(note || add);
    const label = note ? 'Новая заметка' : 'Новая задача';
    if (fab.dataset.label !== label) { fab.dataset.label = label; fab.innerHTML = `${icon('plus', 24)}<span>${label}</span>`; }
    if (animate && !fab.hidden && !reduced()) { fab.classList.remove('fab-in'); void fab.offsetWidth; fab.classList.add('fab-in'); }
  }

  // ---------- задачи ----------
  // opts: list — название списка чипом; plain — без закрепления и перетаскивания;
  // style и n — вид списка и номер строки; density — плотность (по умолчанию — настройка устройства).
  function taskRow(t, opts = {}) {
    const subs = t.subs || [];
    const meta = [];
    const dens = opts.density || density();
    if (t.due) meta.push(`<span class="chip ${isLate(t) ? 'late' : dayDiff(t.due) === 0 ? 'now' : ''}">${dueText(t)}</span>`);
    else if (t.plan && !t.done && t.plan <= today()) meta.push('<span class="chip now">на сегодня</span>');
    const open = expanded.has(t.id) && dens !== 'compact';
    if (dens !== 'compact') {
      // Задача в колонке доски вида «в работе» — чип с названием колонки (цвет колонки, если задан).
      if (opts.col) meta.push(`<span class="chip doing" ${opts.col.color ? `style="--cc:${opts.col.color}"` : ''}>${esc(opts.col.name)}</span>`);
      relChips(relIdx(), MS.cfg.space, t).forEach((x) => meta.push(x));
      if (subs.length) meta.push(`<button class="chip chip-btn ${open ? 'open' : ''}" data-act="expand" aria-expanded="${open}" aria-label="${open ? 'Скрыть шаги' : 'Показать шаги'}">${icon('right', 12)}${subs.filter((s) => s.d).length}/${subs.length}</button>`);
      if (t.repeat && !t.done) meta.push(`<span class="chip quiet" title="Повтор">↻ ${esc((F().REPEATS.find(([v]) => v === t.repeat) || [, ''])[1])}</span>`);
      if (t.note && dens !== 'detailed') meta.push(`<span class="chip quiet">заметка</span>`);
      if (t.files && t.files.length) meta.push(`<span class="chip quiet" title="Файлы">${icon('clip', 12)}${t.files.length}</span>`);
      if (opts.list) meta.push(`<span class="chip quiet">${esc(opts.list)}</span>`);
      if (opts.mins) meta.push(`<span class="chip quiet time" title="Учтено времени">${icon('clock', 12)}${MS.time.fmt(opts.mins)}</span>`);
      if (t.kind && t.fields) fieldChips(t).forEach((x) => meta.push(x));
      if (dens === 'detailed') F().tagsOf((t.title || '') + ' ' + (t.note || '')).forEach((g) => meta.push(`<span class="chip quiet">#${esc(g)}</span>`));
    }
    // Начало описания: две строки, пустые строки между абзацами не тратят место; нажатие открывает задачу.
    const notePeek = dens === 'detailed' && t.note ? `<p class="t-note" data-act="open">${esc(F().mdToText(t.note).replace(/\n\s*\n+/g, '\n').slice(0, 240))}</p>` : '';
    const mark = opts.style === 'num' ? `<span class="n">${opts.n || ''}</span>` : opts.style === 'bullet' ? '<span class="dotm"></span>' : '';
    return `
      <li class="task d-${dens} ${t.done ? 'is-done' : ''} ${t.pinned ? 'is-pinned' : ''} ${opts.timing ? 'is-timing' : ''}" data-id="${esc(t.id)}">
        <button class="check ${opts.style ? 'st-' + opts.style : ''}" data-act="toggle" aria-label="${t.done ? 'Вернуть в работу' : 'Отметить выполненной'}">${mark}${icon('done', 14)}</button>
        <div class="t-main">
          <button class="t-body" data-act="open"><span class="t-title">${esc(t.title)}</span></button>
          ${notePeek}
          ${meta.length ? `<div class="t-meta">${meta.join('')}</div>` : ''}
        </div>
        ${opts.plain ? '' : `
        ${opts.play && !t.done ? `<button class="play" data-act="play" aria-pressed="${!!opts.timing}" aria-label="${opts.timing ? 'Остановить учёт времени' : 'Учёт времени по задаче'}" title="${opts.timing ? 'Остановить учёт' : 'Учёт времени по задаче'}">${icon(opts.timing ? 'stop' : 'play', 15)}</button>` : ''}
        <button class="pin" data-act="pin" aria-label="${t.pinned ? 'Открепить' : 'Закрепить'}" title="${t.pinned ? 'Открепить' : 'Закрепить'}">${icon('star', 17)}</button>
        <span class="grip" data-grip role="button" tabindex="0" aria-label="Переставить задачу. Стрелки вверх и вниз" title="Перетащить или переставить стрелками">${icon('grip', 16)}</span>`}
        ${open ? `
        <div class="t-subs ${justOpened === t.id ? 'opening' : ''}">
          <ul>${subs.map((s, n) => `
            <li class="sub ${s.d ? 'is-done' : ''}">
              <button class="check small" data-act="sub-toggle" data-sub="${n}" aria-label="${s.d ? 'Вернуть шаг в работу' : 'Отметить шаг'}">${icon('done', 12)}</button>
              <span>${esc(s.t)}</span>
            </li>`).join('')}
          </ul>
          <form class="add-sub" data-add-sub="${esc(t.id)}">
            <span class="add-plus small">${icon('plus', 14)}</span>
            <input name="title" placeholder="Добавить шаг" autocomplete="off" aria-label="Добавить шаг">
          </form>
        </div>` : ''}
      </li>`;
  }

  const openIn = (doc, listId) => tasksOf(doc)
    .filter((t) => !t.done && t.listId === listId)
    .sort((a, b) => (a.order || 0) - (b.order || 0));

  // Список целиком: шапка с названием и датой, задачи, поле добавления.
  function listSection(doc, l, canDelete) {
    const rows = openIn(doc, l.id);
    const style = LIST_STYLES.some(([k]) => k && k === l.style) ? l.style : '';
    const dens = DENSITIES.some(([k]) => k === l.density) ? l.density : '';
    const cols = F().boardCols(doc);
    const doingCol = (t) => { const c = cols.find((x) => x.id === F().statusOf(t, cols)); return c && c.kind === 'doing' ? c : null; };
    const mins = MS.time.minutesByTask(doc), run = MS.time.running();
    const play = timeMode() && !hidden('timer') && !isVault();
    const timing = (t) => !!run && run.space === doc.id && run.task === t.id;
    const late = l.date && l.date < today() && rows.length;
    return `
      <section class="list" data-list="${esc(l.id)}">
        <header class="list-head">
          <input class="list-name" data-list-name="${esc(l.id)}" value="${esc(l.name)}" aria-label="Название списка">
          <span class="count">${rows.length || ''}</span>
          <label class="list-date ${l.date ? 'set' : ''} ${late ? 'late' : ''}" title="${l.date ? 'Изменить дату списка' : 'Назначить списку дату'}">
            ${icon('cal', 15)}<span>${l.date ? dueLabel(l.date) : 'Дата'}</span>
            <input type="date" data-list-date="${esc(l.id)}" value="${esc(l.date || '')}" aria-label="Дата списка ${esc(l.name)}">
          </label>
          <button class="icon-btn" data-act="list-view" data-id="${esc(l.id)}" aria-haspopup="menu" aria-label="Вид списка «${esc(l.name)}»" title="Вид списка">${icon('listview', 16)}</button>
          ${canDelete ? `<button class="icon-btn" data-act="del-list" data-id="${esc(l.id)}" aria-label="Удалить список" title="Удалить список">${icon('trash', 16)}</button>` : ''}
        </header>
        <ul class="tasks ${style ? 'style-' + style : ''}">${rows.map((t, i) => taskRow(t, { style, n: i + 1, density: dens, col: doingCol(t), mins: mins[t.id], play, timing: timing(t) })).join('')}</ul>
        <form class="add" data-add="${esc(l.id)}">
          <span class="add-plus">${icon('plus', 16)}</span>
          <input name="title" placeholder="Новая задача" autocomplete="off" aria-label="Новая задача в списке ${esc(l.name)}">
        </form>
      </section>`;
  }

  // В «Задачах» из списков с датой видны только сегодняшние и просроченные с незакрытыми делами.
  // Остальные дни открываются из календаря, чтобы страница не превращалась в простыню.
  function tasksView(doc) {
    const lists = listsOf(doc);
    const td = today();
    const dated = lists.filter((l) => l.date);
    const shownDated = dated
      .filter((l) => l.date === td || (l.date < td && openIn(doc, l.id).length))
      .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
    const shown = [...shownDated, ...lists.filter((l) => !l.date)];
    const hidden = dated.length - shownDated.length;
    const h = doc.handoff || { text: '', updatedAt: 0 };
    return `
      <section class="handoff">
        <label for="handoff">Где остановился</label>
        <textarea id="handoff" rows="2" placeholder="Пара строк себе на другой компьютер: что сделал и с чего продолжить">${esc(h.text)}</textarea>
        <span class="handoff-at" id="handoff-at">${h.updatedAt ? 'Обновлено ' + ago(h.updatedAt) : ''}</span>
      </section>
      ${shown.map((l) => listSection(doc, l, lists.length > 1)).join('')}
      <div class="row-actions">
        <button class="ghost" data-act="add-list">${icon('plus', 16)} Добавить список</button>
        <button class="ghost" data-act="add-today">${icon('cal', 16)} Список на сегодня</button>
        ${F().templates().length ? `<select class="tpl-select" data-tpl-apply aria-label="Создать список из шаблона">
          <option value="">Из шаблона…</option>${F().templates().map((t) => `<option value="${esc(t.name)}">${esc(t.name)}</option>`).join('')}</select>` : ''}
      </div>
      ${hidden ? `<p class="hint">Списков на другие дни: ${hidden}. <button class="link" data-act="go-cal">Открыть календарь</button></p>` : ''}`;
  }

  const dayName = (s) => parseD(s).toLocaleDateString('ru', { day: 'numeric', month: 'long' });

  function addDayList(doc, day) {
    return S.put(doc, {
      id: MS.uid(), type: 'list', name: dayName(day), date: day,
      order: Math.max(0, ...listsOf(doc).map((x) => x.order || 0)) + 1,
    });
  }

  function addTask(doc, listId, title, due) {
    const sibs = tasksOf(doc).filter((t) => t.listId === listId && !t.done);
    return S.put(doc, {
      id: MS.uid(), type: 'task', listId, title, note: '', due: due || '', done: false, doneAt: 0,
      pinned: false, subs: [], createdAt: Date.now(),
      order: Math.max(0, ...sibs.map((t) => t.order || 0)) + 1,
    });
  }

  function toggleTask(li) {
    const doc = cur();
    const t = doc.items[li.dataset.id];
    if (!t) return;
    if (t.done) {
      t.done = false; t.doneAt = 0; t.status = 'todo'; S.put(doc, t); render();
      return;
    }
    const finish = () => {
      // Повторяющаяся задача создаёт следующую; отмена убирает и её.
      const next = F().completeTask(doc, t);
      render();
      toast('Перенесено в «Итоги».' + doneHint(doc, t), () => {
        if (next) S.remove(doc, next.id);
        t.done = false; t.doneAt = 0; t.status = 'todo'; S.put(doc, t); render();
      });
    };
    li.classList.add('is-done');
    if (reduced() || view !== 'tasks' || query) { setTimeout(finish, 150); return; }
    setTimeout(() => {
      li.style.overflow = 'hidden';
      const a = li.animate(
        [{ height: li.offsetHeight + 'px', opacity: 1 }, { height: '0px', opacity: 0 }],
        { duration: 240, easing: 'cubic-bezier(.3,.7,.2,1)' });
      a.onfinish = finish;
    }, 260);
  }

  // ---------- перетаскивание задач ----------
  // Доска: карточка перетаскивается в другую колонку (меняется статус) или на другое место в колонке.
  // Перетаскивание начинается, только если мышь сдвинулась больше чем на 6 px — иначе это обычный клик.
  function startCardDrag(e, card) {
    const sx = e.clientX, sy = e.clientY;
    let drag = null;
    const begin = () => {
      const r = card.getBoundingClientRect();
      const ghost = card.cloneNode(true);
      ghost.classList.add('card-ghost');
      ghost.removeAttribute('data-id');
      Object.assign(ghost.style, { width: `${r.width}px`, left: `${r.left}px`, top: `${r.top}px` });
      document.body.append(ghost);
      const ph = document.createElement('li');
      ph.className = 'card-drop';
      ph.style.height = `${r.height}px`;
      card.after(ph);
      card.classList.add('card-lifted');
      document.body.classList.add('board-dragging');
      drag = { ghost, ph, dx: sx - r.left, dy: sy - r.top };
    };
    const move = (ev) => {
      if (!drag) { if (Math.hypot(ev.clientX - sx, ev.clientY - sy) < 6) return; begin(); }
      drag.ghost.style.left = `${ev.clientX - drag.dx}px`;
      drag.ghost.style.top = `${ev.clientY - drag.dy}px`;
      const col = $$('.board .col').find((x) => { const b = x.getBoundingClientRect(); return ev.clientX >= b.left && ev.clientX <= b.right; });
      if (!col) return;
      const list = $('.cards', col);
      // Колонка «Готово сегодня» упорядочена по времени закрытия: туда — всегда наверх.
      if (col.dataset.status === 'done') { list.prepend(drag.ph); return; }
      const others = [...list.children].filter((x) => x.classList.contains('card') && x !== card);
      const before = others.find((x) => { const b = x.getBoundingClientRect(); return ev.clientY < b.top + b.height / 2; });
      if (before) list.insertBefore(drag.ph, before); else list.append(drag.ph);
    };
    const up = () => {
      document.removeEventListener('pointermove', move);
      document.removeEventListener('pointerup', up);
      document.removeEventListener('pointercancel', up);
      if (!drag) return;
      // Клик, который придёт следом за отпусканием кнопки, не должен открыть задачу.
      const stop = (ev) => { ev.stopPropagation(); ev.preventDefault(); };
      window.addEventListener('click', stop, true);
      setTimeout(() => window.removeEventListener('click', stop, true), 0);
      drag.ghost.remove();
      document.body.classList.remove('board-dragging');
      const list = drag.ph.parentElement;
      const to = list.closest('.col').dataset.status;
      const ids = [...list.children].filter((x) => x === drag.ph || (x.classList.contains('card') && x !== card))
        .map((x) => (x === drag.ph ? card.dataset.id : x.dataset.id));
      drag.ph.remove();
      card.classList.remove('card-lifted');
      const cb = list.closest('.cboard'); // доска коллекции: колонка — значение поля-выбора
      if (cb) { collSetVal(cur(), card.dataset.id, list.closest('.col').dataset.val, cb.dataset.by); return; }
      const doc = cur();
      const t = doc && doc.items[card.dataset.id];
      if (!t) { render(); return; }
      if (F().statusOf(t, F().boardCols(doc)) !== to) {
        if (to === 'done') { F().completeTask(doc, t); toast('Готово. Завтра задача уйдёт с доски в «Итоги»'); }
        else F().setStatus(doc, t, to);
      }
      if (to !== 'done') ids.forEach((id, n) => { const x = doc.items[id]; if (x && x.boardOrder !== n + 1) { x.boardOrder = n + 1; S.put(doc, x); } });
      render();
    };
    document.addEventListener('pointermove', move);
    document.addEventListener('pointerup', up);
    document.addEventListener('pointercancel', up);
  }

  function startDrag(e, grip) {
    const li = grip.closest('.task');
    const rows = [...li.parentElement.children];
    if (rows.length < 2) return;
    e.preventDefault();
    const i = rows.indexOf(li);
    const rects = rows.map((r) => r.getBoundingClientRect());
    const H = rects[i].height;
    const minDy = rects[0].top - rects[i].top;
    const maxDy = rects[rects.length - 1].bottom - rects[i].bottom;
    const startY = e.clientY;
    let dy = 0, idx = i;
    const samples = [];
    grip.setPointerCapture(e.pointerId);
    li.classList.add('dragging');
    rows.forEach((r) => { if (r !== li) r.style.transition = 'transform 220ms cubic-bezier(.2,.8,.2,1)'; });

    const move = (ev) => {
      let raw = ev.clientY - startY;
      if (raw < minDy) raw = minDy - MS.rubber(minDy - raw);
      else if (raw > maxDy) raw = maxDy + MS.rubber(raw - maxDy);
      dy = raw;
      li.style.transform = `translateY(${dy}px) scale(1.015)`;
      samples.push({ t: ev.timeStamp, y: ev.clientY });
      if (samples.length > 5) samples.shift();
      // Решает передний край, а не центр: иначе высокую (раскрытую) задачу не провести через соседей.
      const edge = dy >= 0 ? rects[i].bottom + dy : rects[i].top + dy;
      const mid = (j) => rects[j].top + rects[j].height / 2;
      idx = dy >= 0
        ? i + rows.filter((r, j) => j > i && mid(j) < edge).length
        : i - rows.filter((r, j) => j < i && mid(j) > edge).length;
      rows.forEach((r, j) => {
        if (j === i) return;
        const s = j < i && j >= idx ? H : j > i && j <= idx ? -H : 0;
        r.style.transform = s ? `translateY(${s}px)` : '';
      });
    };

    const up = () => {
      grip.removeEventListener('pointermove', move);
      grip.removeEventListener('pointerup', up);
      grip.removeEventListener('pointercancel', up);
      let target = 0;
      if (idx > i) for (let j = i + 1; j <= idx; j++) target += rects[j].height;
      if (idx < i) for (let j = idx; j < i; j++) target -= rects[j].height;
      let v = 0;
      if (samples.length > 1) {
        const a = samples[0], b = samples[samples.length - 1];
        if (b.t > a.t) v = ((b.y - a.y) / (b.t - a.t)) * 1000;
      }
      const commit = () => {
        const order = rows.slice();
        order.splice(idx, 0, order.splice(i, 1)[0]);
        saveRowOrder(li.parentElement, order);
        render();
      };
      li.classList.remove('dragging');
      li.classList.add('settling');
      if (reduced()) { commit(); return; }
      MS.spring({
        from: dy, to: target, velocity: v, response: 0.3, damping: 0.85,
        onUpdate: (y) => { li.style.transform = `translateY(${y}px)`; },
        onDone: commit,
      });
    };

    grip.addEventListener('pointermove', move);
    grip.addEventListener('pointerup', up);
    grip.addEventListener('pointercancel', up);
  }

  // Новый порядок строк: у плана дня — в записи дня, у списка задач — поле order у задач.
  function saveRowOrder(ul, lis) {
    if (ul && ul.dataset.plan) { MS.plan.setOrder(ul.dataset.plan, lis.map((r) => r.dataset.key)); return; }
    const doc = cur();
    lis.map((r) => r.dataset.id).forEach((id, n) => {
      const t = doc.items[id];
      if (t && t.order !== n + 1) { t.order = n + 1; S.put(doc, t); }
    });
  }

  // ---------- сегодня, доска, теги ----------
  // ---------- связи (этап 8) ----------
  let relIdxCache = null;
  const relIdx = () => relIdxCache || (relIdxCache = MS.rels.index(MS.rels.docsFor(isVault())));
  const clip = (t, n = 40) => { const x = String(t || 'Без названия'); return x.length > n ? x.slice(0, n - 1) + '…' : x; };
  const relTitle = (it) => it.title || (it.type === 'note' ? F().mdToText(it.body || '').slice(0, 80) : '') || 'Без названия';
  // Чипы строки задачи: ждёт незакрытую задачу, подзадачи (сделано/всего), часть большой задачи.
  function relChips(idx, s, t) {
    const R = MS.rels, out = [];
    if (!t.done) {
      const b = R.blockers(idx, s, t.id);
      if (b.length) out.push(`<span class="chip wait" title="Ждёт: ${esc(b.map((x) => `«${relTitle(x.item)}»`).join(', '))}">${icon('lock', 11)}ждёт «${esc(clip(relTitle(b[0].item), 28))}»${b.length > 1 ? ` +${b.length - 1}` : ''}</span>`);
    }
    const ch = R.children(idx, s, t.id);
    if (ch.length) out.push(`<span class="chip quiet" title="Подзадачи: сделано ${ch.filter((x) => x.item.done).length} из ${ch.length}">${icon('listview', 11)}${ch.filter((x) => x.item.done).length}/${ch.length}</span>`);
    const pa = R.parents(idx, s, t.id);
    if (pa.length) out.push(`<span class="chip quiet" title="Часть задачи «${esc(relTitle(pa[0].item))}»">↑ ${esc(clip(relTitle(pa[0].item), 28))}</span>`);
    return out;
  }
  // После закрытия задачи: кого она держала и кого сама ждала.
  function doneHint(doc, t) {
    const R = MS.rels, idx = R.index(R.docsFor(doc.id === MS.VAULT));
    const free = R.freed(idx, doc.id, t.id), wait = R.blockers(idx, doc.id, t.id);
    if (free.length) return ` Можно браться: «${clip(relTitle(free[0].item))}»${free.length > 1 ? ` и ещё ${free.length - 1}` : ''}`;
    if (wait.length) return ` Она ждала «${clip(relTitle(wait[0].item))}» — та ещё не сделана`;
    return '';
  }
  // Поиск задачи или заметки во всех спейсах (связи, план дня). В сейфе — только записи сейфа.
  // opts.only() === 'task' — только задачи; opts.skip(it, doc) — не показывать.
  function pickerHtml(id, ph) {
    return `<div class="picker" data-picker="${id}">
      <label class="search picker-q">${icon('search', 16)}<input type="search" placeholder="${esc(ph)}" autocomplete="off" aria-label="${esc(ph)}" role="combobox" aria-expanded="false" aria-controls="${id}-list" aria-autocomplete="list"></label>
      <ul class="picker-list" id="${id}-list" role="listbox" aria-label="Найдено" hidden></ul>
    </div>`;
  }
  function pickerFind(q, opts) {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    if (!words.length) return [];
    const only = opts.only ? opts.only() : '';
    const out = [];
    for (const d of MS.rels.docsFor(isVault())) {
      for (const it of Object.values(d.items)) {
        if (it.deleted || !(it.type === 'task' || (it.type === 'note' && only !== 'task'))) continue;
        if (opts.skip && opts.skip(it, d)) continue;
        const title = relTitle(it), l = title.toLowerCase();
        if (!words.every((w) => l.includes(w))) continue;
        out.push({ d, it, title, score: (l.startsWith(words[0]) ? 0 : 1) + (it.done ? 2 : 0) + (d.id === MS.cfg.space ? 0 : 0.5) });
      }
    }
    return out.sort((a, b) => a.score - b.score || a.title.localeCompare(b.title, 'ru')).slice(0, 8);
  }
  function bindPicker(box, opts) {
    const inp = $('input', box), list = $('.picker-list', box);
    let found = [], sel = 0;
    const paint = () => {
      const q = inp.value.trim();
      found = pickerFind(q, opts);
      sel = Math.min(sel, Math.max(0, found.length - 1));
      list.hidden = !q;
      inp.setAttribute('aria-expanded', String(!!q));
      list.innerHTML = !q ? '' : found.length ? found.map((f, i) => `<li role="option" id="${list.id}-${i}" class="${i === sel ? 'on' : ''}" aria-selected="${i === sel}" data-i="${i}">${icon(f.it.type === 'note' ? 'note' : 'done', 15)}<span class="pk-title${f.it.done ? ' is-done' : ''}">${esc(f.title)}</span><span class="chip quiet">${esc(f.d.id === MS.VAULT ? 'Сейф' : f.d.name)}</span></li>`).join('')
        : '<li class="picker-none" role="presentation">Ничего не нашлось</li>';
      if (found.length) inp.setAttribute('aria-activedescendant', `${list.id}-${sel}`); else inp.removeAttribute('aria-activedescendant');
    };
    const pick = (i) => { const f = found[i]; if (!f) return; inp.value = ''; paint(); opts.onPick(f.d, f.it); };
    inp.addEventListener('input', () => { sel = 0; paint(); });
    inp.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { if (!found.length) return; e.preventDefault(); sel = (sel + (e.key === 'ArrowDown' ? 1 : -1) + found.length) % found.length; paint(); }
      else if (e.key === 'Enter') { e.preventDefault(); pick(sel); }
      else if (e.key === 'Escape' && inp.value) { e.preventDefault(); e.stopPropagation(); inp.value = ''; paint(); }
    });
    list.addEventListener('pointerdown', (e) => e.preventDefault()); // фокус остаётся в поле поиска
    list.addEventListener('click', (e) => { const o = e.target.closest('[data-i]'); if (o) pick(+o.dataset.i); });
    inp.addEventListener('blur', () => setTimeout(() => { if (!box.contains(document.activeElement)) { list.hidden = true; inp.setAttribute('aria-expanded', 'false'); } }, 150));
    return { paint };
  }
  // Связи в окне задачи или заметки: вид связи, название, спейс; «Связать» — вид и поиск во всех спейсах.
  const REL_ORDER = { waits: 0, part: 1, sub: 2, blocks: 3, rel: 4 };
  function relBoxHtml(doc, it) {
    const R = MS.rels, list = R.of(relIdx(), doc.id, it.id).slice()
      .sort((a, b) => REL_ORDER[a.k] - REL_ORDER[b.k] || (a.item.done ? 1 : 0) - (b.item.done ? 1 : 0) || relTitle(a.item).localeCompare(relTitle(b.item), 'ru'));
    const kinds = it.type === 'task' ? R.KINDS : R.KINDS.filter(([k]) => k === 'rel');
    const ch = list.filter((r) => r.k === 'sub' && r.item.type === 'task');
    return `<header class="rels-head"><h3>Связи</h3>${ch.length ? `<span class="chip quiet">подзадачи ${ch.filter((r) => r.item.done).length}/${ch.length}</span>` : ''}</header>
      ${list.length ? `<ul class="rel-list">${list.map((r) => `<li data-s="${esc(r.s)}" data-id="${esc(r.id)}" data-k="${esc(r.k)}" class="${r.item.done ? 'is-done' : ''}">
          <span class="rel-k k-${esc(r.k)}">${esc(R.kindName(r.k))}</span>
          <button type="button" class="rel-open" data-rel-open>${icon(r.item.type === 'note' ? 'note' : 'done', 14)}<span>${esc(relTitle(r.item))}</span></button>
          ${r.s !== doc.id ? `<span class="chip quiet">${esc(r.doc.id === MS.VAULT ? 'Сейф' : r.doc.name)}</span>` : ''}
          <button type="button" class="icon-btn" data-rel-del aria-label="Убрать связь с «${esc(relTitle(r.item))}»" title="Убрать связь">${icon('x', 14)}</button>
        </li>`).join('')}</ul>` : ''}
      <div class="rel-add">${kinds.length > 1 ? `<select class="rel-kind" aria-label="Вид связи">${kinds.map(([k, n]) => `<option value="${k}">${n}</option>`).join('')}</select>` : ''}
        ${pickerHtml('rel-pick', 'Найти задачу или заметку')}</div>`;
  }
  function bindRelBox(box, get) {
    if (!box) return;
    let kind = 'rel';
    const paint = () => {
      relIdxCache = null;
      box.innerHTML = relBoxHtml(cur(), get());
      const ks = $('.rel-kind', box);
      if (ks) { ks.value = kind; ks.addEventListener('change', () => { kind = ks.value; }); }
      bindPicker($('[data-picker]', box), {
        only: () => (kind === 'rel' ? '' : 'task'),
        skip: (it, d) => d.id === cur().id && it.id === get().id,
        onPick: (d, o) => {
          const res = MS.rels.link(cur(), get(), d.id, o.id, kind);
          if (res !== true) { toast(res); return; }
          paint();
          panelLive();
          toast(`${MS.rels.kindName(kind)}: «${clip(relTitle(o))}»`);
          const i = $('[data-picker] input', box);
          if (i) i.focus();
        },
      });
    };
    paint();
    box.addEventListener('click', (e) => {
      const li = e.target.closest('.rel-list li');
      if (!li) return;
      const s = li.dataset.s, id = li.dataset.id, k = li.dataset.k;
      if (e.target.closest('[data-rel-open]')) {
        if (s !== MS.cfg.space) moneyGo(s);
        openItem(id);
        return;
      }
      if (e.target.closest('[data-rel-del]')) {
        const from = cur().id;
        MS.rels.unlink(cur(), get(), s, id);
        paint();
        panelLive();
        toast('Связь убрана', () => { const d = cur(); if (d && d.id === from) { MS.rels.link(d, get(), s, id, k); if (box.isConnected) paint(); panelLive(); } });
      }
    });
  }

  // ---------- план дня (этап 8) ----------
  // Задачи всех спейсов на день: со сроком (и просроченные) и взятые в план. Порядок, время начала
  // и заметка дня — в записи дня (core/plan.js). «Завтра» — заранее собрать план на следующий день.
  let planDay = 'today';
  const planDate = () => (planDay === 'tomorrow' ? MS.plan.shift(today(), 1) : today());
  function planRow(r, idx, grip) {
    const t = r.item, meta = [];
    if (t.due) meta.push(`<span class="chip ${isLate(t) ? 'late' : dayDiff(t.due) === 0 ? 'now' : ''}">${dueText(t)}</span>`);
    else meta.push('<span class="chip quiet">в плане</span>');
    meta.push(`<span class="chip quiet">${esc(r.spaceName)}</span>`);
    relChips(idx, r.space, t).forEach((x) => meta.push(x));
    return `
      <li class="task plan-row" data-id="${esc(t.id)}" data-space="${esc(r.space)}" data-key="${esc(r.key)}">
        <button class="check" data-act="today-done" aria-label="Отметить выполненной">${icon('done', 14)}</button>
        <div class="t-main">
          <button class="t-body" data-act="today-open"><span class="t-title">${esc(t.title)}</span></button>
          <div class="t-meta">${meta.join('')}</div>
        </div>
        <button type="button" class="plan-time${r.time ? ' on' : ''}" data-act="plan-time" aria-label="${r.time ? `Время начала ${r.time}. Изменить` : 'Время начала'}" title="Время начала">${r.time ? esc(r.time) : icon('clock', 16)}</button>
        ${t.plan ? `<button class="pin unplan" data-act="today-unplan" aria-label="Убрать из плана" title="Убрать из плана">${icon('x', 16)}</button>` : ''}
        ${grip ? `<span class="grip" data-grip role="button" tabindex="0" aria-label="Переставить задачу. Стрелки вверх и вниз" title="Перетащить или переставить стрелками">${icon('grip', 16)}</span>` : ''}
      </li>`;
  }
  function todayView() {
    const P = MS.plan, date = planDate(), tom = planDay === 'tomorrow';
    const rows = P.rows(date), rec = P.day(date), idx = relIdx();
    const timed = rows.filter((r) => r.time), rest = rows.filter((r) => !r.time);
    const list = (arr, label, grip) => (arr.length ? `<section class="list plan-list">${label ? `<header class="list-head"><h3>${label}</h3><span class="count">${arr.length}</span></header>` : ''}
      <ul class="tasks" ${grip ? `data-plan="${esc(date)}"` : ''}>${arr.map((r) => planRow(r, idx, grip && arr.length > 1)).join('')}</ul></section>` : '');
    const done = tom ? [] : P.doneOn(date);
    return `<div class="plan-bar">
        <div class="seg plan-day" role="group" aria-label="День плана">${[['today', 'Сегодня'], ['tomorrow', 'Завтра']].map(([v, n]) => `<button type="button" data-act="plan-day" data-day="${v}" class="${planDay === v ? 'on' : ''}" aria-pressed="${planDay === v}">${n}</button>`).join('')}</div>
        <h2 class="plan-date">${esc(longDay(parseD(date)))}</h2>
        ${!tom && rows.length ? `<button type="button" class="btn" data-act="plan-carry" title="Взятые в план и задачи со сроком на сегодня — на завтра">${icon('right', 16)} Незаконченное — на завтра</button>` : ''}
      </div>
      <textarea id="plan-note" class="plan-note" rows="2" maxlength="${P.NOTE_MAX}" aria-label="Заметка дня" placeholder="${tom ? 'Что важно завтра' : 'Заметка дня: главное на сегодня, мысли по ходу'}">${esc(rec.note)}</textarea>
      <div class="plan-add">${pickerHtml('plan-pick', tom ? 'Найти задачу в план на завтра' : 'Найти задачу в план')}</div>
      ${rows.length ? list(timed, timed.length ? 'По времени' : '', false) + list(rest, timed.length ? 'В течение дня' : '', true)
        : `<p class="empty">${tom ? 'На завтра пока ничего.' : 'На сегодня пусто.'} Найдите задачу в строке выше или возьмите её в план в меню задачи${tom ? '' : ' («На сегодня») либо клавишей T'}.</p>`}
      ${done.length ? `<details class="plan-done"><summary>Сделано сегодня · ${done.length}</summary><ul class="tasks">${done.map((r) => `
        <li class="task is-done" data-id="${esc(r.item.id)}" data-space="${esc(r.space)}">
          <button class="check" data-act="plan-undone" aria-label="Вернуть в работу">${icon('done', 14)}</button>
          <div class="t-main"><button class="t-body" data-act="today-open"><span class="t-title">${esc(r.item.title)}</span></button><div class="t-meta"><span class="chip quiet">${esc(r.spaceName)}</span></div></div>
        </li>`).join('')}</ul></details>` : ''}`;
  }
  let planNoteTimer = 0;
  function bindPlanView(c) {
    const note = $('#plan-note', c);
    if (note) {
      const date = planDate();
      note.addEventListener('input', () => { clearTimeout(planNoteTimer); planNoteTimer = setTimeout(() => MS.plan.setNote(date, note.value), 400); });
      note.addEventListener('blur', () => { clearTimeout(planNoteTimer); if (note.value !== MS.plan.day(date).note) MS.plan.setNote(date, note.value); });
    }
    const pk = $('[data-picker="plan-pick"]', c);
    if (pk) {
      const date = planDate(), inPlan = new Set(MS.plan.rows(date).map((r) => r.key));
      bindPicker(pk, {
        only: () => 'task',
        skip: (it, d) => it.done || inPlan.has(MS.plan.keyOf(d.id, it.id)),
        onPick: (d, it) => {
          const was = it.plan || '';
          MS.plan.add(d, it, date);
          focusAfter = '[data-picker="plan-pick"] input';
          renderMain();
          toast(`В плане${planDay === 'tomorrow' ? ' на завтра' : ''}: «${clip(it.title)}»`, () => { it.plan = was; S.put(d, it); renderMain(); });
        },
      });
    }
  }
  // Время начала: поле времени на месте кнопки; Enter или уход с поля — сохранить, Esc — отмена, пусто — убрать.
  function editPlanTime(btn, key) {
    const date = planDate(), was = MS.plan.day(date).times[key] || '';
    const inp = document.createElement('input');
    inp.type = 'time'; inp.className = 'plan-time-in'; inp.value = was;
    inp.setAttribute('aria-label', 'Время начала. Enter — сохранить, Esc — отмена');
    btn.replaceWith(inp);
    inp.focus();
    let over = false;
    const end = (ok) => {
      if (over) return;
      over = true;
      if (ok && inp.value !== was) MS.plan.setTime(date, key, inp.value);
      focusAfter = `[data-key="${CSS.escape(key)}"] [data-act="plan-time"]`;
      renderMain();
    };
    inp.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); end(true); }
      else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); end(false); }
    });
    inp.addEventListener('blur', () => end(true));
  }

  // Доска — то, что в работе сейчас. В «Готово» только закрытое сегодня: на следующий день задачи уходят
  // с доски, а все закрытые хранятся в «Сделано» (туда ведёт ссылка под колонкой).
  // Лимит задач у каждой колонки свой (у стандартной «В работе» — 3): больше — колонка подсвечивается.
  // Фильтр доски этого спейса на этом устройстве: '' — все задачи, 'list:<id>' — один список, 'tag:<имя>' — тег.
  function boardScope(doc) {
    const s = (MS.cfg.boardScope || {})[doc.id] || '';
    if (s.startsWith('list:') && !listsOf(doc).some((l) => 'list:' + l.id === s)) return '';
    return s;
  }
  function scopeLabel(doc, s) {
    if (s.startsWith('list:')) return (listsOf(doc).find((l) => 'list:' + l.id === s) || {}).name || 'Все задачи';
    if (s.startsWith('tag:')) return '#' + s.slice(4);
    return 'Все задачи';
  }
  function setBoardScope(doc, s) {
    const m = { ...(MS.cfg.boardScope || {}) };
    if (s) m[doc.id] = s; else delete m[doc.id];
    if (Object.keys(m).length) MS.cfg.boardScope = m; else delete MS.cfg.boardScope;
    S.saveCfg();
    render();
  }
  function scopeItems(doc) {
    const cur0 = boardScope(doc);
    const on = (s, name) => (cur0 === s ? '✓ ' : '') + name;
    const tags = [...new Set(tasksOf(doc).flatMap((t) => F().tagsOf((t.title || '') + ' ' + (t.note || ''))))].sort((a, b) => a.localeCompare(b, 'ru'));
    return [
      [on('', 'Все задачи'), () => setBoardScope(doc, '')],
      ...(listsOf(doc).length > 1 ? ['-', ...listsOf(doc).map((l) => [on('list:' + l.id, 'Список «' + l.name + '»'), () => setBoardScope(doc, 'list:' + l.id)])] : []),
      ...(tags.length ? ['-', ...tags.slice(0, 30).map((g) => [on('tag:' + g, '#' + g), () => setBoardScope(doc, 'tag:' + g)])] : []),
    ];
  }

  function boardView(doc) {
    const cols = F().boardCols(doc);
    const scope = boardScope(doc);
    const all = F().boardTasks(doc, scope);
    const stOf = (t) => F().statusOf(t, cols);
    const dayStart = new Date().setHours(0, 0, 0, 0);
    const doneToday = (t) => (t.doneAt || 0) >= dayStart;
    const olderDone = all.filter((t) => stOf(t) === 'done' && !doneToday(t)).length;
    const lists = listsOf(doc), listName = Object.fromEntries(lists.map((l) => [l.id, l.name]));
    // Порядок на доске свой (boardOrder, задаётся перетаскиванием); у ещё не переставленных — порядок списка.
    const bo = (t) => (t.boardOrder != null ? t.boardOrder : 1e6 + (t.order || 0));
    // Под названием: срок (просроченный — красным), шаги, список (если списков больше одного).
    const cardMeta = (t) => {
      const m = [];
      if (t.due && !t.done) m.push(`<span class="chip ${isLate(t) ? 'late' : dayDiff(t.due) === 0 ? 'now' : ''}">${dueText(t)}</span>`);
      const subs = t.subs || [];
      if (subs.length) m.push(`<span class="chip quiet" title="Шаги">${icon('done', 11)}${subs.filter((s) => s.d).length}/${subs.length}</span>`);
      if (lists.length > 1 && listName[t.listId]) m.push(`<span class="chip quiet">${esc(listName[t.listId])}</span>`);
      return m.length ? `<div class="t-meta">${m.join('')}</div>` : '';
    };
    // Куда перенести карточку. До трёх колонок — переключатель со всеми колонками. Больше — «‹ колонка ›»:
    // стрелки переносят в соседнюю, нажатие на название открывает список всех колонок.
    const mover = (i) => {
      if (cols.length <= 3) {
        return `<div class="status-seg" role="group" aria-label="Колонка задачи">
          ${cols.map((c, j) => `<button type="button" data-act="move-status" data-to="${esc(c.id)}" class="${j === i ? 'on' : ''}" aria-pressed="${j === i}" ${j === i ? 'disabled' : ''}>${esc(c.name)}</button>`).join('')}
        </div>`;
      }
      const prev = cols[i - 1], next = cols[i + 1];
      return `<div class="status-seg stepper" role="group" aria-label="Колонка задачи">
          <button type="button" data-act="move-status" data-to="${prev ? esc(prev.id) : ''}" ${prev ? `aria-label="В «${esc(prev.name)}»" title="В «${esc(prev.name)}»"` : 'disabled aria-label="Первая колонка"'}>${icon('left', 14)}</button>
          <button type="button" class="on" data-act="move-menu" aria-haspopup="menu" aria-label="Колонка «${esc(cols[i].name)}». Перенести в другую" title="Перенести в другую колонку">${esc(cols[i].name)}</button>
          <button type="button" data-act="move-status" data-to="${next ? esc(next.id) : ''}" ${next ? `aria-label="В «${esc(next.name)}»" title="В «${esc(next.name)}»"` : 'disabled aria-label="Последняя колонка"'}>${icon('right', 14)}</button>
        </div>`;
    };
    const bar = `<div class="board-bar">
        <button type="button" class="board-scope ${scope ? 'on' : ''}" data-act="board-scope" aria-haspopup="menu" title="Какие задачи показывать на доске">${icon('filter', 15)}<span>${esc(scopeLabel(doc, scope))}</span>${icon('down', 14)}</button>
        <button type="button" class="board-setup" data-act="board-setup" title="Колонки доски, лимиты, шаблоны">${icon('gear', 15)}<span>Колонки</span></button>
      </div>`;
    return bar + `<div class="board" style="--cols:${cols.length}">${cols.map((c, i) => {
      const isDone = c.kind === 'done';
      const rows = all.filter((t) => stOf(t) === c.id && (!isDone || doneToday(t)))
        .sort((a, b) => (isDone ? (b.doneAt || 0) - (a.doneAt || 0) : bo(a) - bo(b)));
      const over = c.limit > 0 && rows.length > c.limit;
      const head = isDone && c.name === 'Готово' ? 'Готово сегодня' : c.name;
      return `<section class="col ${over ? 'over' : ''}" data-status="${esc(c.id)}"${c.color ? ` style="--cc:${c.color}"` : ''}><header class="list-head">${c.color ? '<span class="col-dot" aria-hidden="true"></span>' : ''}<h3${isDone ? ' title="Выполненные сегодня. Остальные — в «Итогах»"' : ''}>${esc(head)}</h3><span class="count">${rows.length}${c.limit ? `<span class="lim" title="Лимит колонки">/${c.limit}</span>` : ''}</span></header>
        ${over ? `<p class="wip-note">${c.kind === 'doing' ? `Больше ${c.limit} в работе — закончи начатое` : `Больше ${c.limit} в колонке`}</p>` : ''}
        <ul class="cards">${rows.map((t) => `
          <li class="card" data-id="${esc(t.id)}">
            <button class="t-body" data-act="open">${esc(t.title)}</button>
            ${cols.length > 1 ? `<button type="button" class="card-move" data-act="move-menu" aria-haspopup="menu" aria-label="Перенести в другую колонку" title="Перенести в другую колонку">${icon('right', 15)}</button>` : ''}
            ${cardMeta(t)}
            ${mover(i)}
          </li>`).join('')}</ul>${isDone && olderDone ? `<button type="button" class="board-more" data-act="open-journal">Ещё ${olderDone} в «Итогах»</button>` : ''}</section>`;
    }).join('')}</div>`;
  }

  // ---------- коллекции: записи своего типа (этап 4) ----------
  let collQ = '';
  const BASE_ADD = { record: 'Новая запись', task: 'Новая задача', note: 'Новая заметка' };
  const BASE_HINT = {
    record: 'Запись — название и поля: контакт, книга, клиент.',
    task: 'Задача со сроком, списком и шагами, плюс свои поля. Видна и в списках задач.',
    note: 'Заметка с текстом в Markdown, плюс свои поля. Видна и в «Заметках».',
  };
  const baseName = (b) => (X().BASES.find(([x]) => x === b) || [b, b])[1];
  // Вид коллекции — на этом устройстве: карточки, таблица или доска, сортировка, поле доски.
  const collCfg = (id) => ({ mode: id === MS.links.TYPE_ID ? 'cards' : 'table', sort: '', dir: 1, by: '', show: 'todo', ...(((MS.cfg.collView || {})[id]) || {}) });
  function setCollCfg(id, patch) { MS.cfg.collView = { ...(MS.cfg.collView || {}), [id]: { ...collCfg(id), ...patch } }; S.saveCfg(); }
  // Типы «только в сейфе» в обычных спейсах не показываются; в сейфе они идут первыми (этап 6).
  const myTypes = (o = {}) => X().types({ ...o, vault: isVault() });
  const tplList = () => (isVault() ? [...X().VAULT_TEMPLATES, ...X().TYPE_TEMPLATES] : X().TYPE_TEMPLATES);
  const collType = () => { const all = myTypes(); return all.find((t) => t.id === MS.cfg.collType) || all[0] || null; };
  const selectDefs = (ty) => ty.defs.filter((d) => d.kind === 'select' && (d.options || []).length);
  const boardDef = (ty, c) => { const sd = selectDefs(ty); return sd.find((d) => d.key === c.by) || sd[0] || null; };
  // Записи для полей-связей: задачи, заметки и записи этого спейса.
  const relOpts = (doc, skip) => Object.values(doc.items)
    .filter((it) => !it.deleted && (it.type === 'task' || it.type === 'note' || it.type === 'record') && it.id !== skip)
    .map((it) => [it.id, X().titleIn(doc, it.id)]).sort((a, b) => a[1].localeCompare(b[1], 'ru')).slice(0, 500);
  const fctx = (doc, skip) => ({ vault: isVault(), rels: relOpts(doc, skip), lookup: (id) => X().titleIn(doc, id), suggest: suggester(doc), today: today() });
  // Подсказки при наборе (этап 6): прошлые значения этого поля в спейсе, у почты — все адреса из полей-почт.
  // Свежие первыми, не больше 12. Секреты не предлагаются: у них нет подсказок вовсе.
  function suggester(doc) {
    const cache = new Map();
    return (d) => {
      if (cache.has(d.key)) return cache.get(d.key);
      const seen = new Map();
      const keys = new Set([d.key]);
      if (d.kind === 'email') for (const t of X().types({ all: true })) for (const x of t.defs) if (x.kind === 'email') keys.add(x.key);
      for (const it of Object.values(doc.items)) {
        if (it.deleted || !it.fields) continue;
        for (const k of keys) {
          const v = it.fields[k];
          if (typeof v === 'string' && v.trim() && v.length <= 200) seen.set(v, Math.max(seen.get(v) || 0, it.updatedAt || 0));
        }
      }
      const out = [...seen.entries()].sort((a, b) => b[1] - a[1]).map(([v]) => v).slice(0, 12);
      cache.set(d.key, out);
      return out;
    };
  }
  const itemTitle = (it) => it.title || (it.body ? F().mdToText(it.body).slice(0, 80) : '') || 'Без названия';
  const typedEverywhere = (id) => [...S.spaces(), ...(MS.vault && S.doc(MS.VAULT) ? [S.doc(MS.VAULT)] : [])]
    .flatMap((d) => Object.values(d.items).filter((it) => !it.deleted && it.kind === id));
  // Короткие значения полей чипами в строке задачи: выбор, оценка, деньги, число, дата, флажок.
  const CHIP_KINDS = new Set(['select', 'multiselect', 'rating', 'money', 'number', 'date', 'checkbox']);
  function fieldChips(t) {
    const ty = X().typeById(t.kind);
    if (!ty) return [];
    return ty.defs.filter((d) => CHIP_KINDS.has(d.kind)).map((d) => [d, X().valueOf(t, d)])
      .filter(([, v]) => v !== undefined && v !== '' && v !== false && !(Array.isArray(v) && !v.length)).slice(0, 3)
      .map(([d, v]) => `<span class="chip quiet tf-val" title="${esc(d.label)}">${esc(d.kind === 'checkbox' ? d.label : X().display(d, v))}</span>`);
  }
  // Картинки полей подгружаются из репозитория после отрисовки.
  function hydrateImgs(root) {
    if (!root || isVault()) return;
    $$('img.tf-img[data-img], img.tf-thumb[data-img], img.ccard-cover[data-img]', root).forEach((img) => {
      if (img.getAttribute('src')) return;
      img.setAttribute('src', '');
      MS.images.imageUrl(MS.cfg.space, img.dataset.img).then((u) => { if (u) img.src = u; else img.classList.add('broken'); });
    });
  }

  function collRows(doc, ty, c) {
    const q = collQ.trim().toLowerCase();
    let rows = X().itemsOfType(doc, ty);
    if (q) rows = rows.filter((it) => (itemTitle(it) + ' ' + (it.note || '') + ' ' + (it.body || '') + ' ' + X().fieldsText(it, ty)).toLowerCase().includes(q));
    const byTitle = (a, b) => itemTitle(a).localeCompare(itemTitle(b), 'ru', { numeric: true });
    const def = ty.defs.find((d) => d.key === c.sort);
    if (def) rows.sort((a, b) => X().compare(def, X().valueOf(a, def), X().valueOf(b, def), c.dir) || byTitle(a, b));
    else if (c.sort === 'title') rows.sort((a, b) => byTitle(a, b) * c.dir);
    else if (c.sort === 'due') rows.sort((a, b) => (!a.due ? 1 : 0) - (!b.due ? 1 : 0) || (a.due || '').localeCompare(b.due || '') * c.dir);
    else if (ty.base === 'task') rows.sort((a, b) => (a.order || 0) - (b.order || 0));
    else rows.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0) || byTitle(a, b)); // новые сверху
    if (ty.base === 'task') rows.sort((a, b) => (a.done ? 1 : 0) - (b.done ? 1 : 0)); // выполненные — в конце
    return rows;
  }
  // Колонки доски по полю-выбору: варианты поля; «Без значения» — если есть такие записи.
  function collBoardCols(doc, ty, c) {
    const def = boardDef(ty, c);
    if (!def) return null;
    const rows = collRows(doc, ty, c);
    const none = rows.some((it) => !def.options.includes(X().valueOf(it, def)));
    return { def, rows, cols: [...(none ? [['', 'Без значения']] : []), ...def.options.map((o) => [o, o])] };
  }

  function collView(doc) {
    const all = myTypes();
    if (!all.length) {
      return `<div class="coll-empty">
        <p class="empty">${isVault() ? 'В сейфе — логины, почтовые ящики, токены и серверы. Пароли и ключи хранятся здесь зашифрованными, на экране скрыты, копируются в буфер на 30 секунд.' : 'Коллекция — записи одного типа со своими полями: контакты, книги, клиенты. Своего типа бывают и задачи с заметками: у ошибки — важность и версия, у встречи — дата и участники. Типы общие для всех спейсов.'}</p>
        <div class="coll-starts">${tplList().map((t, i) => `<button type="button" class="btn" data-act="coll-tpl" data-i="${i}">${esc(t.name)}<small>${t.vault ? 'для сейфа' : esc(baseName(t.base))}</small></button>`).join('')}
          ${isVault() ? '' : `<button type="button" class="btn" data-act="coll-links">Ссылки<small>прочитать позже</small></button>`}
          <button type="button" class="btn primary" data-act="coll-new-type">${icon('plus', 16)} Свой тип</button></div>
      </div>`;
    }
    const ty = collType(), c = collCfg(ty.id);
    const rows = collRows(doc, ty, c);
    const isLinks = ty.id === L$().TYPE_ID;
    const tabs = `<div class="coll-tabs" role="tablist" aria-label="Коллекции">${all.map((t) => `<button type="button" role="tab" class="coll-tab ${t.id === ty.id ? 'on' : ''}" aria-selected="${t.id === ty.id}" data-act="coll-type" data-ty="${esc(t.id)}">${esc(t.name)}<span class="count">${X().itemsOfType(doc, t).length}</span></button>`).join('')}
      <button type="button" class="coll-tab add" data-act="coll-new-type" aria-label="Новый тип" title="Новый тип">${icon('plus', 15)}</button></div>`;
    const hasBoard = selectDefs(ty).length > 0;
    const mode = c.mode === 'board' && !hasBoard ? 'table' : c.mode;
    const modes = [['cards', 'Карточки'], ['table', 'Таблица'], ...(hasBoard ? [['board', 'Доска']] : [])];
    // Ссылки (этап 7): вместо «Новая запись» — строка для адреса; на доске видны обе колонки, фильтр не нужен.
    const linkTodo = isLinks && mode !== 'board' && c.show !== 'all';
    const shown = linkTodo ? rows.filter((it) => !L$().isRead(it)) : rows;
    const unread = isLinks ? X().itemsOfType(doc, ty).filter((it) => !L$().isRead(it)).length : 0;
    const tools = `${isLinks ? `<form class="link-add" data-link-add novalidate>
          <label class="link-input">${icon('link', 18)}<input name="q" type="text" inputmode="url" placeholder="Вставьте ссылку" autocomplete="off" enterkeyhint="done" aria-label="Ссылка, чтобы прочитать позже"></label>
          <button class="btn primary" type="submit">Сохранить</button>
        </form>` : ''}<div class="row-actions coll-tools">
        ${isLinks ? '' : `<button type="button" class="btn primary" data-act="coll-add" data-ty="${esc(ty.id)}">${icon('plus', 16)} ${BASE_ADD[ty.base]}</button>`}
        <div class="seg coll-mode" role="group" aria-label="Вид коллекции">${modes.map(([m, n]) => `<button type="button" class="${m === mode ? 'on' : ''}" aria-pressed="${m === mode}" data-act="coll-mode" data-ty="${esc(ty.id)}" data-mode="${m}">${n}</button>`).join('')}</div>
        ${isLinks && mode !== 'board' ? `<div class="seg link-show" role="group" aria-label="Какие ссылки показать">${[['todo', 'Прочитать', unread], ['all', 'Все', X().itemsOfType(doc, ty).length]].map(([v, n, k]) => `<button type="button" class="${(c.show === 'all') === (v === 'all') ? 'on' : ''}" aria-pressed="${(c.show === 'all') === (v === 'all')}" data-act="link-show" data-show="${v}">${n}<span class="count">${k}</span></button>`).join('')}</div>` : ''}
        ${mode === 'board' && selectDefs(ty).length > 1 ? `<select id="coll-by" class="tpl-select" data-ty="${esc(ty.id)}" aria-label="Доска по полю">${selectDefs(ty).map((d) => `<option value="${esc(d.key)}" ${d.key === boardDef(ty, c).key ? 'selected' : ''}>По «${esc(d.label)}»</option>`).join('')}</select>` : ''}
        <label class="search notes-search">${icon('search', 16)}<input id="coll-q" type="search" value="${esc(collQ)}" placeholder="Найти в «${esc(ty.name)}»" autocomplete="off" aria-label="Найти в коллекции «${esc(ty.name)}»"></label>
        ${isVault() ? '' : `<button type="button" class="btn" data-act="coll-csv" data-ty="${esc(ty.id)}" title="Скачать коллекцию в CSV для Excel">CSV</button>`}
        <button type="button" class="icon-btn" data-act="coll-edit-type" data-ty="${esc(ty.id)}" aria-label="Поля типа «${esc(ty.name)}»" title="Поля типа">${icon('gear', 18)}</button>
      </div>`;
    const ctx = { lookup: (id) => X().titleIn(doc, id), today: today() };
    // Срок действия (токены и т. п.): что истекло и что скоро — строкой над записями.
    const exp = ty.defs.some((d) => d.expires) ? X().expiring(doc, today(), 14).filter((x) => x.ty.id === ty.id) : [];
    const expLine = exp.length ? `<p class="coll-exp" role="status">${icon('clock', 15)}<span>${exp.map((x) => `<button type="button" class="chip ${x.ex.state}" data-act="coll-open-id" data-id="${esc(x.item.id)}">${esc(itemTitle(x.item))}: ${esc(x.ex.text)}</button>`).join(' ')}</span></p>` : '';
    let body;
    if (!X().itemsOfType(doc, ty).length) {
      body = isLinks ? `<p class="empty">Ссылок пока нет${S.spaces().length > 1 && !isVault() ? ' в этом спейсе' : ''}. Вставьте адрес в строку выше или просто на эту страницу (Ctrl+V)${isVault() ? '' : ': заголовок и картинка подтянутся сами'}. Повтор не сохранится.</p>`
        : `<p class="empty">В «${esc(ty.name)}» пока пусто${S.spaces().length > 1 && !isVault() ? ' в этом спейсе' : ''}. ${BASE_HINT[ty.base]}</p>`;
    } else if (!rows.length) body = `<p class="empty">По запросу «${esc(collQ)}» ничего не нашлось.</p>`;
    else if (!shown.length) body = `<p class="empty">Всё прочитано. Прочитанные ссылки — в «Все».</p>`;
    else if (mode === 'cards') body = isLinks ? linkCards(shown) : collCards(doc, ty, shown, ctx);
    else if (mode === 'board') body = collBoard(doc, ty, c, ctx);
    else body = collTable(ty, shown, c, ctx);
    if (isLinks) metaSoon(doc, rows);
    return tabs + tools + expLine + body;
  }
  const NUM_KINDS = new Set(['number', 'money', 'rating']);
  function collTable(ty, rows, c, ctx) {
    const task = ty.base === 'task';
    const th = (key, label, cls = '') => {
      const on = c.sort === key;
      return `<th scope="col" class="${cls}" aria-sort="${on ? (c.dir > 0 ? 'ascending' : 'descending') : 'none'}"><button type="button" data-act="coll-sort" data-ty="${esc(ty.id)}" data-key="${esc(key)}">${esc(label)}${on ? icon(c.dir > 0 ? 'up' : 'down', 13) : ''}</button></th>`;
    };
    const totals = ty.defs.map((d) => X().total(d, rows.map((it) => X().valueOf(it, d))));
    const mt = moneyColl(ty);
    if (mt) {
      const i = ty.defs.findIndex((d) => d.key === 'amount');
      if (i >= 0) totals[i] = mt.total(rows);
    }
    return `<div class="coll-table-wrap"><table class="coll-table">
      <thead><tr>${th('title', 'Название', 'c-title')}${task ? th('due', 'Срок') : ''}${ty.defs.map((d) => th(d.key, d.label, NUM_KINDS.has(d.kind) ? 'tnum' : '')).join('')}</tr></thead>
      <tbody>${rows.map((it) => `<tr data-id="${esc(it.id)}" class="${it.done ? 'is-done' : ''}">
        <th scope="row" class="c-title"><button type="button" class="coll-open" data-act="coll-open">${esc(itemTitle(it))}</button></th>
        ${task ? `<td class="${isLate(it) ? 'late' : ''}">${it.due ? esc(dueText(it)) : ''}</td>` : ''}
        ${ty.defs.map((d) => `<td class="${NUM_KINDS.has(d.kind) ? 'tnum ' : ''}k-${d.kind}">${mt ? mt.cell(d, it, ctx) : TF.cell(d, X().valueOf(it, d), ctx)}</td>`).join('')}
      </tr>`).join('')}</tbody>
      ${totals.some(Boolean) ? `<tfoot><tr><th scope="row">Итого: ${rows.length}</th>${task ? '<td></td>' : ''}${totals.map((t, i) => `<td class="${NUM_KINDS.has(ty.defs[i].kind) ? 'tnum' : ''}">${t ? esc(t.text) : ''}</td>`).join('')}</tr></tfoot>` : ''}
    </table></div>`;
  }
  // «Расходы» в «Коллекциях» (этап 14): сумма — в валюте записи, у дохода плюс; итог — траты в основной валюте.
  function moneyColl(ty) {
    if (ty.id !== MS.money.TYPE_ID) return null;
    const M = M$(), C = M.cfg();
    return {
      cell: (d, it, ctx) => {
        if (d.key !== 'amount') return TF.cell(d, X().valueOf(it, d), ctx);
        const h = TF.cell({ ...d, currency: M.symbolOf(M.ccyOf(it, C)) }, X().valueOf(it, d), ctx);
        return h && it.inc ? '+' + h : h;
      },
      total: (rows) => {
        let out = 0, inc = 0;
        for (const it of rows) { const b = M.baseOf(it, C); if (b === null) continue; if (it.inc) inc += b; else out += b; }
        return out || inc ? { text: `${fmtM(out)}${inc ? ` · +${fmtM(inc)}` : ''}` } : null;
      },
    };
  }
  function collCards(doc, ty, rows, ctx) {
    const img = ty.defs.find((d) => d.kind === 'image');
    const shown = ty.defs.filter((d) => d.kind !== 'image' && d.kind !== 'longtext');
    const mt = moneyColl(ty);
    return `<div class="coll-cards">${rows.map((it) => {
      const cover = img && X().valueOf(it, img);
      const props = shown.map((d) => [d, mt ? mt.cell(d, it, ctx) : TF.cell(d, X().valueOf(it, d), ctx)]).filter(([, h]) => h).slice(0, 5);
      const text = ty.base === 'note' ? F().mdToText(it.body || '').slice(0, 160) : ty.base === 'task' ? (it.note || '').slice(0, 160) : '';
      return `<article class="ccard ${it.done ? 'is-done' : ''}" data-id="${esc(it.id)}">
        ${cover && !isVault() ? `<img class="ccard-cover" data-img="${esc(String(cover).slice(4))}" alt="">` : ''}
        <button type="button" class="ccard-open" data-act="coll-open"><h3>${esc(itemTitle(it))}</h3>${text ? `<p>${esc(text)}</p>` : ''}</button>
        ${props.length ? `<dl class="ccard-props">${props.map(([d, h]) => `<div><dt>${esc(d.label)}</dt><dd>${h}</dd></div>`).join('')}</dl>` : ''}
      </article>`;
    }).join('')}</div>`;
  }
  // ---------- ссылки (этап 7) ----------
  const L$ = () => MS.links;
  const savedDay = (t) => (t ? new Date(t).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short', ...(new Date(t).getFullYear() !== new Date().getFullYear() ? { year: 'numeric' } : {}) }) : '');
  // Строка ссылки: картинка страницы (через сервер ссылок, по подписи), заголовок, сайт, описание, заметка.
  // Открывается ссылка в новой вкладке без адреса MSync (noreferrer); «Прочитано» — переключатель.
  function linkCards(rows) {
    const L = L$();
    return `<ul class="lcards">${rows.map((it) => {
      const url = L.normUrl(L.urlOf(it)), h = L.host(url || L.urlOf(it)), m = it.meta || {};
      const img = isVault() ? '' : L.imgSrc(it), read = L.isRead(it);
      const site = m.site && m.site.toLowerCase() !== h.toLowerCase() ? `${m.site} · ${h}` : h;
      const note = it.fields && typeof it.fields.note === 'string' ? it.fields.note.trim() : '';
      const a = (cls, inner, extra = '') => (url ? `<a class="${cls}" href="${esc(url)}" target="_blank" rel="noopener noreferrer"${extra}>${inner}</a>` : `<span class="${cls}"${extra}>${inner}</span>`);
      return `<li class="lcard${read ? ' is-read' : ''}" data-id="${esc(it.id)}">
        ${a('lc-pic', `<span class="lc-letter">${esc((h[0] || '?').toUpperCase())}</span>${img ? `<img src="${esc(img)}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer">` : ''}`, ' tabindex="-1" aria-hidden="true"')}
        <div class="lc-body">
          ${a('lc-title', esc(itemTitle(it)))}
          <p class="lc-site">${url ? icon('external', 13) : ''}<span>${esc(site || L.urlOf(it))}</span>${it.createdAt ? `<span class="lc-date">${esc(savedDay(it.createdAt))}</span>` : ''}</p>
          ${m.desc ? `<p class="lc-desc">${esc(m.desc)}</p>` : ''}
          ${note ? `<p class="lc-note">${esc(note)}</p>` : ''}
        </div>
        <div class="lc-acts">
          <button type="button" class="btn lc-read${read ? ' on' : ''}" data-act="link-read" aria-pressed="${read}">${icon('done', 15)}<span>Прочитано</span></button>
          <button type="button" class="icon-btn" data-act="coll-open" aria-label="Заметка и поля: «${esc(itemTitle(it))}»" title="Заметка и поля">${icon('edit', 16)}</button>
        </div>
      </li>`;
    }).join('')}</ul>`;
  }
  // Перерисовать раздел, когда пришло описание страницы, — если это ничему не помешает. Пустая строка адреса
  // не мешает: фокус в неё вернётся. Если человек печатает в другом поле, описание покажется при следующей отрисовке.
  function repaintLinks() {
    if (view !== 'coll' || query || document.body.classList.contains('sheet-open')) return;
    const a = document.activeElement;
    const typing = a && a.closest && a.closest('#content') && a.matches('input, textarea, select');
    if (typing && !(a.matches('[data-link-add] input') && !a.value)) return;
    if (typing) focusAfter = '[data-link-add] input';
    renderMain();
  }
  // Описания для ссылок без него (сохранены без связи, на другом устройстве и т. п.): по одной, раз за сеанс.
  const metaTried = new Set();
  let metaBusy = false;
  function metaSoon(doc, rows) {
    if (metaBusy || isVault() || !doc) return;
    const todo = rows.filter((it) => !it.meta && !metaTried.has(it.id)).slice(0, 8);
    if (!todo.length) return;
    metaBusy = true;
    const from = doc.id;
    setTimeout(async () => {
      let got = 0;
      for (const it of todo) {
        metaTried.add(it.id);
        const d = S.doc(from);
        if (!d) break;
        const r = await L$().enrich(d, it.id);
        if (r === 'nokey') break;
        if (r === 'ok') got++;
      }
      metaBusy = false;
      if (got) repaintLinks();
    }, 0);
  }
  // Сохранить ссылку. Ответ — как у MS.links.add: { item } | { dup } | { error }.
  let metaHint = false;
  function saveLink(doc, text) {
    const L = L$();
    if (!doc) return { error: 'no-doc' };
    const r = L.add(doc, text, isVault() ? [doc] : S.spaces());
    if (r.error) { toast(r.error); return r; }
    if (r.dup) {
      const d = r.dup.doc, it = r.dup.item;
      const what = `Эта ссылка уже сохранена${L.isRead(it) ? ' и прочитана' : ''}`;
      if (d.id === doc.id) { toast(what); openItem(it.id); }
      else toast(`${what} — в спейсе «${d.name}»`, () => { moneyGo(d.id); openItem(it.id); }, 'Открыть');
      return r;
    }
    const it = r.item, from = doc.id;
    if (MS.cfg.collType !== L.TYPE_ID) { MS.cfg.collType = L.TYPE_ID; S.saveCfg(); }
    toast('Ссылка сохранена', () => { const d = S.doc(from) || (cur() && cur().id === from ? cur() : null); if (d) { S.remove(d, it.id, true); render(); } });
    if (!isVault()) {
      metaTried.add(it.id);
      L.enrich(doc, it.id).then((res) => {
        if (res === 'ok') repaintLinks();
        if (res === 'nokey' && !metaHint) { metaHint = true; toast('Заголовок не подтянуть: нет ключа к серверу ссылок (share.json в репозитории данных). Ссылка сохранена'); }
      });
    }
    return r;
  }
  // Открыть «Ссылки» (кнопка в пустом разделе, команда палитры): тип создаётся при первом обращении.
  function linksGo() {
    const ty = L$().ensureType();
    if (ty && ty.archived) X().archiveType(ty.id, false);
    query = ''; $('#search').value = ''; collQ = '';
    MS.cfg.collType = L$().TYPE_ID; S.saveCfg();
    view = 'coll'; focusAfter = '[data-link-add] input';
    render();
  }
  // Над полями ссылки: описание, картинка, «Открыть» и «Обновить описание».
  function linkPrevHtml(r) {
    const L = L$(), url = L.normUrl(L.urlOf(r)), m = r.meta || {}, img = isVault() ? '' : L.imgSrc(r);
    if (!url && !m.desc) return '';
    return `<div class="lprev">
        ${img ? `<img class="lp-img" src="${esc(img)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : ''}
        ${m.desc ? `<p class="lp-desc">${esc(m.desc)}</p>` : ''}
        <p class="lp-acts">
          ${url ? `<a class="btn" href="${esc(url)}" target="_blank" rel="noopener noreferrer">${icon('external', 15)} Открыть ${esc(L.host(url))}</a>` : ''}
          ${isVault() || !url ? '' : `<button type="button" class="btn" id="rs-meta">${icon('sync', 15)} Обновить описание</button>`}
        </p>
      </div>`;
  }

  function collBoard(doc, ty, c, ctx) {
    const b = collBoardCols(doc, ty, c), def = b.def;
    const valOf = (it) => { const v = X().valueOf(it, def); return def.options.includes(v) ? v : ''; };
    const others = ty.defs.filter((d) => d.key !== def.key && !['image', 'longtext', 'secret', 'relation'].includes(d.kind));
    const n = b.cols.length;
    const mover = (i) => {
      if (n <= 3) {
        return `<div class="status-seg" role="group" aria-label="${esc(def.label)}">${b.cols.map(([v, name], j) => `<button type="button" data-act="coll-move" data-to="${esc(v)}" class="${j === i ? 'on' : ''}" aria-pressed="${j === i}" ${j === i ? 'disabled' : ''}>${esc(name)}</button>`).join('')}</div>`;
      }
      const prev = b.cols[i - 1], next = b.cols[i + 1];
      return `<div class="status-seg stepper" role="group" aria-label="${esc(def.label)}">
          <button type="button" data-act="coll-move" data-to="${prev ? esc(prev[0]) : ''}" ${prev ? `aria-label="В «${esc(prev[1])}»" title="В «${esc(prev[1])}»"` : 'disabled aria-label="Первая колонка"'}>${icon('left', 14)}</button>
          <button type="button" class="on" data-act="coll-move-menu" aria-haspopup="menu" aria-label="${esc(def.label)}: «${esc(b.cols[i][1])}». Перенести в другую колонку" title="Перенести в другую колонку">${esc(b.cols[i][1])}</button>
          <button type="button" data-act="coll-move" data-to="${next ? esc(next[0]) : ''}" ${next ? `aria-label="В «${esc(next[1])}»" title="В «${esc(next[1])}»"` : 'disabled aria-label="Последняя колонка"'}>${icon('right', 14)}</button>
        </div>`;
    };
    return `<div class="board cboard" data-by="${esc(def.key)}" style="--cols:${n}">${b.cols.map(([v, name], i) => {
      const rows = b.rows.filter((it) => valOf(it) === v);
      return `<section class="col" data-val="${esc(v)}"><header class="list-head"><h3>${esc(name)}</h3><span class="count">${rows.length}</span></header>
        <ul class="cards">${rows.map((it) => {
          const m = others.map((d) => TF.cell(d, X().valueOf(it, d), ctx)).filter(Boolean).slice(0, 3);
          return `<li class="card ${it.done ? 'is-done' : ''}" data-id="${esc(it.id)}"><button class="t-body" data-act="coll-open">${esc(itemTitle(it))}</button>${m.length ? `<div class="cb-meta">${m.map((h) => `<span>${h}</span>`).join('')}</div>` : ''}${mover(i)}</li>`;
        }).join('')}</ul></section>`;
    }).join('')}</div>`;
  }
  // Значение поля доски у записи (перенос карточки между колонками).
  function collSetVal(doc, id, val, key) {
    const it = doc && doc.items[id];
    const ty = it && X().typeById(it.kind);
    const def = ty && ty.defs.find((d) => d.key === key);
    if (!def) { render(); return; }
    if ((X().valueOf(it, def) || '') !== (val || '')) { X().setValue(it, def, val || undefined); S.put(doc, it); }
    render();
  }
  // «+ Новая …» в коллекции: запись и заметка открываются пустыми, задача создаётся в первом списке.
  function collAdd(doc, ty) {
    if (!doc || !ty) return;
    if (ty.id === L$().TYPE_ID) { linksGo(); return; }
    if (ty.base === 'record') { recordSheet(null, ty.id); return; }
    if (ty.base === 'note') { noteSheet(null, { kind: ty.id }); return; }
    const l = listsOf(doc)[0];
    const t = addTask(doc, l ? l.id : 'inbox', BASE_ADD.task);
    t.kind = ty.id;
    S.put(doc, t);
    render();
    taskSheet(t.id);
    const ti = $('#ts-title');
    if (ti) setTimeout(() => { ti.focus(); ti.select(); }, 40);
  }
  const recRow = (it) => {
    const ty = X().typeById(it.kind);
    return `<li class="rec-row" data-id="${esc(it.id)}"><button type="button" class="rec-open" data-act="coll-open"><span class="rec-title">${esc(itemTitle(it))}</span>${ty ? `<span class="chip quiet">${esc(ty.name)}</span>` : ''}</button></li>`;
  };

  // Поля в окне: значения пишутся сразу, как остальные поля окна. get() — запись, save() — сохранить её.
  function bindFields(box, get, save) {
    if (!box) return;
    const defOf = (row) => { const ty = X().typeById(get().kind); return ty && ty.defs.find((d) => d.key === row.dataset.key); };
    // Проверить и записать значение строки. false — значение неверное (подсказка у поля, ввод не трогаем).
    const apply = (row, show) => {
      const def = defOf(row);
      if (!def) return false;
      const r = X().coerce(def, TF.read(row));
      const err = $('.tf-err', row), inp = $('[data-tf]', row);
      if (r.error) {
        if (show) { err.textContent = r.error; err.hidden = false; if (inp) inp.setAttribute('aria-invalid', 'true'); }
        return false;
      }
      err.hidden = true;
      if (inp) inp.removeAttribute('aria-invalid');
      const it = get();
      if (JSON.stringify(r.value) === JSON.stringify(X().valueOf(it, def))) return true;
      X().setValue(it, def, r.value);
      save();
      return true;
    };
    // Ссылка, почта, телефон, связь и картинка: кнопка рядом с полем зависит от значения — строка перерисовывается.
    const repaint = (row) => {
      // Строка уже перерисовывается: убирая поле с фокусом, браузер шлёт ещё одно «change» (blur) — второй
      // перерисовки не нужно, иначе в окне окажется две копии строки.
      if (!row.isConnected || row._repaint) return;
      const def = defOf(row);
      if (!def) return;
      row._repaint = true;
      const had = row.contains(document.activeElement);
      const tmp = document.createElement('div');
      tmp.innerHTML = TF.rowHtml(def, X().valueOf(get(), def), fctx(cur(), get().id));
      const fresh = tmp.firstElementChild;
      row.replaceWith(fresh);
      hydrateImgs(fresh);
      if (had) { const f = $('[data-tf]:not([type="hidden"]), button', fresh); if (f) f.focus(); }
    };
    box.addEventListener('input', (e) => {
      if (e.target.closest('.tf-gen')) { genPaint(e.target.closest('.tf-gen'), true); return; }
      const row = e.target.closest('.tf-row');
      if (row && !e.target.matches('[data-tf-file]')) apply(row, false);
    });
    box.addEventListener('change', async (e) => {
      if (e.target.closest('.tf-gen')) return;
      const row = e.target.closest('.tf-row');
      if (!row) return;
      if (e.target.matches('[data-tf-file]')) {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        try {
          toast('Картинка загружается…');
          $('[data-tf]', row).value = await MS.images.addImage(MS.cfg.space, file);
          apply(row, true);
          repaint(row);
          toast('Картинка добавлена');
        } catch (err) { toast(err.message || 'Картинку не удалось загрузить'); }
        return;
      }
      if (apply(row, true) && /^(url|email|phone|relation)$/.test(row.dataset.kind)) repaint(row);
      const exp = $('.tf-exp', row);
      if (exp) {
        const ex = X().expiry(X().valueOf(get(), defOf(row) || {}), today());
        exp.hidden = !ex; exp.className = 'tf-exp ' + (ex ? ex.state : ''); exp.textContent = ex ? ex.text : '';
      }
    });
    box.addEventListener('click', (e) => {
      const row = e.target.closest('.tf-row');
      if (!row) return;
      const star = e.target.closest('[data-star]');
      if (star) {
        const n = +star.dataset.star, off = star.getAttribute('aria-checked') === 'true'; // повторное нажатие снимает оценку
        $$('[data-star]', row).forEach((b) => { b.setAttribute('aria-checked', String(!off && +b.dataset.star === n)); b.classList.toggle('on', !off && +b.dataset.star <= n); });
        apply(row, true);
        return;
      }
      const g = e.target.closest('[data-g]');
      if (g && g.closest('.tf-gen')) {
        const box2 = g.closest('.tf-gen');
        if (g.dataset.g === 'again') genPaint(box2, true);
        if (g.dataset.g === 'use') {
          const inp = $('[data-tf]', row), had = !!inp.value;
          inp.value = $('.tfg-out', box2).textContent;
          if (!apply(row, true)) return;
          box2.remove();
          const gb = $('[data-tf-act="gen"]', row);
          if (gb) { gb.setAttribute('aria-expanded', 'false'); gb.focus(); }
          toast(had ? 'Пароль заменён. Прежний — в «Истории версий»' : 'Пароль вставлен');
        }
        return;
      }
      const b = e.target.closest('[data-tf-act], [data-act="rel-open"]');
      if (!b) return;
      if (b.dataset.act === 'rel-open') { openItem(b.dataset.rel); return; }
      const inp = $('[data-tf]', row), k = b.dataset.tfAct;
      if (k === 'reveal') {
        const show = inp.type === 'password';
        const set = (on) => {
          inp.type = on ? 'text' : 'password';
          b.setAttribute('aria-label', on ? 'Скрыть' : 'Показать'); b.title = on ? 'Скрыть' : 'Показать';
          b.innerHTML = icon(on ? 'eyeoff' : 'eye', 16);
        };
        set(show);
        // Открытый секрет сам прячется через 30 секунд: экран не держит пароль на виду, если про него забыли.
        clearTimeout(b._hide);
        if (show) b._hide = setTimeout(() => { if (inp.isConnected && inp.type === 'text') set(false); }, MS.revealMs || 30000);
      } else if (k === 'copy') { if (row.dataset.kind === 'secret') copySecret(inp.value); else copyText(inp.value); }
      else if (k === 'gen') {
        const open = $('.tf-gen', row);
        if (open) { open.remove(); b.setAttribute('aria-expanded', 'false'); return; }
        b.setAttribute('aria-expanded', 'true');
        row.insertAdjacentHTML('beforeend', genHtml());
        genPaint($('.tf-gen', row), true);
        $('[data-g="use"]', row).focus();
      }
      else if (k === 'img-add') $('[data-tf-file]', row).click();
      else if (k === 'img-del') { inp.value = ''; apply(row, true); repaint(row); }
    });
    hydrateImgs(box);
  }

  // Генератор пароля под полем-секретом: длина, цифры, символы. Выбор запоминается на этом устройстве.
  const genOpts = () => ({ length: MS.secrets.clampLen(MS.cfg.genLen || 20), digits: MS.cfg.genDigits !== false, symbols: MS.cfg.genSymbols !== false });
  function genHtml() {
    const o = genOpts();
    return `<div class="tf-gen" role="group" aria-label="Генератор пароля">
      <output class="tfg-out" aria-live="polite"></output>
      <div class="tfg-opts">
        <label class="tfg-len">Длина <input type="range" min="${MS.secrets.MIN_LEN}" max="${MS.secrets.MAX_LEN}" value="${o.length}" data-g="len" aria-label="Длина пароля"><b>${o.length}</b></label>
        <label class="check-row"><input type="checkbox" data-g="digits" ${o.digits ? 'checked' : ''}> Цифры</label>
        <label class="check-row"><input type="checkbox" data-g="symbols" ${o.symbols ? 'checked' : ''}> Символы</label>
        <span class="tfg-bits"></span>
      </div>
      <div class="tfg-btns"><button type="button" class="btn" data-g="again">Другой</button><button type="button" class="btn primary" data-g="use">Вставить</button></div>
    </div>`;
  }
  function genPaint(box, fresh) {
    const len = $('[data-g="len"]', box), dg = $('[data-g="digits"]', box), sy = $('[data-g="symbols"]', box);
    const o = { length: +len.value, digits: dg.checked, symbols: sy.checked };
    MS.cfg.genLen = o.length;
    if (o.digits) delete MS.cfg.genDigits; else MS.cfg.genDigits = false;
    if (o.symbols) delete MS.cfg.genSymbols; else MS.cfg.genSymbols = false;
    S.saveCfg();
    $('b', len.parentElement).textContent = o.length;
    const bits = MS.secrets.bits(o);
    $('.tfg-bits', box).textContent = `≈ ${bits} бит · ${bits >= 100 ? 'очень надёжно' : bits >= 70 ? 'надёжно' : 'слабовато'}`;
    if (fresh) $('.tfg-out', box).textContent = MS.secrets.genPassword(o);
  }
  // Секрет в буфер обмена на 30 секунд. Потом буфер очищается, если там всё ещё он (браузер разрешил прочитать)
  // или вслепую (не разрешил). Окно без фокуса писать в буфер не может — тогда очищаем при возврате в окно.
  let clipTimer = 0, clipVal = '', clipAt = 0;
  async function copySecret(text) {
    if (!text) { toast('Поле пустое'); return; }
    try { await navigator.clipboard.writeText(text); } catch { toast('Браузер не дал доступ к буферу обмена'); return; }
    clipVal = text; clipAt = Date.now();
    clearTimeout(clipTimer);
    const ms = MS.clipClearMs || 30000;
    clipTimer = setTimeout(clearClip, ms);
    toast(`Скопировано. Буфер очистится через ${Math.round(ms / 1000)} с`);
  }
  async function clearClip() {
    clearTimeout(clipTimer); clipTimer = 0;
    if (!clipVal) return;
    if (Date.now() - clipAt > 10 * 60000) { clipVal = ''; return; } // давно: в буфере уже наверняка другое
    try {
      const p = navigator.permissions && await navigator.permissions.query({ name: 'clipboard-read' });
      if (p && p.state === 'granted' && (await navigator.clipboard.readText()) !== clipVal) { clipVal = ''; return; }
    } catch { /* разрешения на чтение нет: очищаем вслепую */ }
    try { await navigator.clipboard.writeText(''); clipVal = ''; } catch { /* окно без фокуса: попробуем при возврате */ }
  }
  window.addEventListener('focus', () => { if (clipVal && !clipTimer) clearClip(); });

  // Окно записи (основа «Запись»): название и поля типа.
  function recordSheet(id, tyId) {
    const doc = cur();
    if (!doc) return;
    let r = id ? doc.items[id] : null;
    if (id && (!r || r.deleted)) return;
    const fresh = !r;
    const ty = X().typeById(fresh ? tyId : r.kind);
    if (fresh) { if (!ty) return; r = X().blank(ty); }
    const isM = r.kind === MS.money.TYPE_ID;
    // Запись «Расходов» (этап 14): у суммы — знак валюты записи, над полями — расход или доход, валюта и курс.
    const tyShow = () => (isM && ty ? { ...ty, defs: ty.defs.map((d) => (d.key === 'amount' ? { ...d, currency: M$().symbolOf(M$().ccyOf(r)) } : d)) } : ty);
    const convText = () => {
      const M = M$(), C = M.cfg();
      if (M.ccyOf(r, C) === C.base) return '';
      const b = M.baseOf(r, C);
      return b === null ? 'Курса нет: запись не входит в итоги' : `= ${esc(fmtM(b))}`;
    };
    const mbox = () => {
      const M = M$(), C = M.cfg(), code = M.ccyOf(r, C), list = [...new Set([...M.codes(C), code])];
      const rate = r.rate > 0 ? r.rate : M.rateOf(code, C);
      return `<div class="seg rs-kind" role="group" aria-label="Расход или доход"><button type="button" data-rs-inc="0" class="${r.inc ? '' : 'on'}" aria-pressed="${!r.inc}">Расход</button><button type="button" data-rs-inc="1" class="${r.inc ? 'on' : ''}" aria-pressed="${!!r.inc}">Доход</button></div>
        <label class="rs-ccy">Валюта<select id="rs-ccy">${curOpts(list, code)}</select></label>
        ${code !== C.base ? `<label class="rs-rate">Курс: 1 ${esc(code)} =<span class="rs-rate-in"><input id="rs-rate" inputmode="decimal" value="${rate ? esc(String(rate).replace('.', ',')) : ''}" placeholder="курс" autocomplete="off"><span>${esc(M.symbolOf(C.base))}</span></span></label>` : ''}
        <p class="hint rs-conv" id="rs-conv">${convText()}</p>`;
    };
    const save = () => {
      const d = cur();
      if (!d) return;
      // Описание страницы могло прийти, пока окно открыто: не затираем его.
      const now = d.items[r.id];
      if (now && now.meta && (!r.meta || (now.meta.at || 0) > (r.meta.at || 0))) r.meta = now.meta;
      S.put(d, r); panelLive();
      const cv = document.getElementById('rs-conv');
      if (cv) cv.innerHTML = convText();
    };
    openSheet(`
      <p class="sheet-kicker">${icon(r.kind === MS.money.TYPE_ID ? 'wallet' : r.kind === L$().TYPE_ID ? 'link' : 'table', 15)}<span>${esc(ty ? ty.name : 'Запись')}${ty && ty.archived ? ' · тип в архиве' : ''}${r.sub ? ` · по подписке${doc.items[r.sub] && !doc.items[r.sub].deleted ? ` «${esc(doc.items[r.sub].title || '')}»` : ''}` : ''}</span></p>
      <textarea class="sheet-title" id="rs-title" rows="1" placeholder="Название" aria-label="Название записи" ${fresh ? 'autofocus' : ''}>${esc(r.title || '')}</textarea>
      ${!fresh && L$().isLink(r) ? linkPrevHtml(r) : ''}
      ${isM ? `<div class="rs-money" id="rs-money">${mbox()}</div>` : ''}
      <div id="rs-fields">${ty ? TF.formHtml(tyShow(), r, fctx(doc, r.id)) : '<p class="hint">Тип этой записи удалён, поля не показать.</p>'}</div>
      ${fresh ? '' : `<details class="hist"><summary>История версий</summary><div id="rs-hist">${histHtml(doc, r.id)}</div></details>`}
      <div class="sheet-foot">
        ${fresh ? '' : `<button type="button" class="btn danger" id="rs-del">${icon('trash', 16)} Удалить</button>`}
        ${ty ? `<button type="button" class="btn" id="rs-type">Поля типа</button>` : ''}
        <span class="grow"></span>
        <button type="button" class="btn primary" data-close>Готово</button>
      </div>`,
    (sh) => {
      $('#rs-title', sh).addEventListener('input', (e) => { r.title = oneLine(e.target.value).slice(0, 300); delete r.titleAuto; save(); });
      const mb = $('#rs-meta', sh);
      if (mb) mb.addEventListener('click', async () => {
        mb.disabled = true;
        const res = await L$().enrich(cur(), r.id);
        if (res === 'ok') { toast('Описание обновлено'); if (document.body.contains(mb)) recordSheet(r.id); return; }
        mb.disabled = false;
        toast(res === 'nokey' ? 'Нет ключа к серверу ссылок: нужен share.json в репозитории данных' : 'Сайт не ответил. Попробуйте позже');
      });
      $('#rs-title', sh).addEventListener('keydown', titleEnter);
      bindFields($('#rs-fields', sh), () => r, save);
      const mbx = $('#rs-money', sh);
      if (mbx) {
        const repaintM = () => { mbx.innerHTML = mbox(); const suf = $('.tf-row[data-key="amount"] .tf-suffix', sh); if (suf) suf.textContent = M$().symbolOf(M$().ccyOf(r)); };
        mbx.addEventListener('click', (e) => {
          const b = e.target.closest('[data-rs-inc]');
          if (!b) return;
          if (b.dataset.rsInc === '1') r.inc = true; else delete r.inc;
          save(); repaintM();
        });
        mbx.addEventListener('input', (e) => {
          if (e.target.id !== 'rs-rate') return;
          const v = M$().parseRate(e.target.value);
          if (v) { r.rate = v; $('#rs-conv', sh).innerHTML = convText(); }
        });
        mbx.addEventListener('change', (e) => {
          if (e.target.id === 'rs-ccy') {
            M$().setItemCcy(r, e.target.value);
            save(); repaintM();
            const ri = $('#rs-rate', sh);
            if (ri && !ri.value) ri.focus();
            return;
          }
          if (e.target.id !== 'rs-rate' || !e.target.value.trim()) return;
          const v = M$().parseRate(e.target.value);
          if (!v) { toast('Курс — число больше нуля, например 17,85'); return; }
          r.rate = v;
          save();
          // Курс, указанный в записи, — и курс по умолчанию, если запись не старее прежнего курса.
          M$().setRate(r.ccy, v, M$().dateOf(r), false);
        });
      }
      const tb = $('#rs-type', sh);
      if (tb) tb.addEventListener('click', () => typeSheet(ty.id));
      const hist = $('#rs-hist', sh);
      if (hist) hist.addEventListener('click', (e) => {
        const b = e.target.closest('[data-restore]');
        if (!b) return;
        S.restore(cur(), r.id, Number(b.dataset.restore));
        toast('Версия возвращена');
        recordSheet(r.id);
      });
      const del = $('#rs-del', sh);
      if (del) del.addEventListener('click', () => {
        const from = MS.cfg.space, prev = S.remove(cur(), r.id);
        closeSheet();
        toast('Запись удалена', () => undoRemove(from, prev));
      });
    }, render, { panel: r.id });
  }

  // Окно типа: название, основа, поля (название, вид, варианты, валюта, порядок).
  function typeSheet(id) {
    const old = id ? X().typeById(id) : null;
    if (id && !old) return;
    const d = old
      ? { id: old.id, name: old.name, base: old.base, archived: old.archived, vault: old.vault, defs: old.defs.map((f) => ({ ...f, ...(f.options ? { options: [...f.options] } : {}) })) }
      : { name: '', base: 'record', vault: isVault(), defs: [{ key: X().newKey(), label: '', kind: 'text' }] };
    const tpls = tplList();
    const used = old ? X().usage(old.id) : 0;
    const kindOpts = (k) => X().KINDS.map(([v, n]) => `<option value="${v}" ${v === k ? 'selected' : ''}>${n}</option>`).join('');
    // У «Расходов» сумма, дата и категория — основа экрана «Расходы»: вид у них не меняется, убрать нельзя.
    const locked = (f) => !!old && ((old.id === MS.money.TYPE_ID && MS.money.LOCKED.has(f.key)) || (old.id === L$().TYPE_ID && L$().LOCKED.has(f.key)));
    const lockWhy = old && old.id === L$().TYPE_ID ? 'Поле нужно разделу «Ссылки»' : 'Поле нужно экрану «Расходы»';
    const defsHtml = () => d.defs.map((f, i) => `
      <li class="tf-def" data-i="${i}">
        <input class="tfd-label" value="${esc(f.label)}" maxlength="60" placeholder="Название поля" aria-label="Название поля ${i + 1}" autocomplete="off">
        <select class="tfd-kind" aria-label="Вид поля ${i + 1}" ${locked(f) ? `disabled title="${lockWhy}"` : ''}>${kindOpts(f.kind)}</select>
        <span class="tfd-btns">
          <button type="button" class="icon-btn" data-tfd="up" ${i === 0 ? 'disabled' : ''} aria-label="Поле ${i + 1} выше" title="Выше">${icon('up', 16)}</button>
          <button type="button" class="icon-btn" data-tfd="down" ${i === d.defs.length - 1 ? 'disabled' : ''} aria-label="Поле ${i + 1} ниже" title="Ниже">${icon('down', 16)}</button>
          <button type="button" class="icon-btn" data-tfd="del" ${locked(f) ? `disabled aria-label="${lockWhy}" title="${lockWhy}"` : `aria-label="Убрать поле ${i + 1}" title="Убрать поле"`}>${icon('x', 16)}</button>
        </span>
        ${X().hasOptions(f.kind) ? `<input class="tfd-opts" value="${esc((f.options || []).join(', '))}" placeholder="Варианты через запятую: Хочу, Начал, Готово" aria-label="Варианты поля ${i + 1}" autocomplete="off">` : ''}
        ${f.kind === 'money' ? (old && old.id === MS.money.TYPE_ID && f.key === 'amount' ? '<p class="hint tfd-curl">Валюта — кнопкой «Валюты» на экране «Расходы»</p>' : `<label class="tfd-curl">Валюта<input class="tfd-cur" value="${esc(f.currency || '₽')}" maxlength="5" aria-label="Валюта поля ${i + 1}" autocomplete="off"></label>`) : ''}
        ${f.kind === 'date' ? `<label class="tfd-curl tfd-expl"><input type="checkbox" class="tfd-exp" ${f.expires ? 'checked' : ''}> Срок действия — показывать, сколько осталось</label>` : ''}
      </li>`).join('') || '<li class="hint tf-def-none">Полей нет: у записей будет только название.</li>';
    openSheet(`
      <h2>${old ? `Тип «${esc(old.name)}»` : 'Новый тип'}</h2>
      ${old ? `<p class="hint">${esc(baseName(old.base))} · записей: ${used}${old.archived ? ' · в архиве' : ''}. Переименование поля данные не трогает.</p>`
        : `<div class="ty-tpls"><span class="hint">Начать с готового:</span> ${tpls.map((t, i) => `<button type="button" class="chip-btn" data-ty-tpl="${i}">${esc(t.name)}</button>`).join('')}</div>`}
      <form id="ty-form" novalidate>
        <div class="fields">
          <label>Название<input name="name" value="${esc(d.name)}" maxlength="60" placeholder="Например, Клиенты" autocomplete="off" ${old ? '' : 'autofocus'}></label>
          <label>Основа<select name="base" ${old ? 'disabled' : ''}>${X().BASES.map(([b, n]) => `<option value="${b}" ${b === d.base ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
        </div>
        <p class="hint" id="ty-base-hint">${BASE_HINT[d.base]}</p>
        <label class="check-row ty-vault"><input type="checkbox" name="vault" ${d.vault ? 'checked' : ''}> Только в сейфе — в спейсах этого типа не видно</label>
        <h3>Поля</h3>
        <ol class="tf-defs" id="ty-defs">${defsHtml()}</ol>
        <div><button type="button" class="btn" id="ty-add">${icon('plus', 16)} Поле</button></div>
        <div class="sheet-foot">
          ${old ? (used ? `<button type="button" class="btn" id="ty-arch">${old.archived ? 'Вернуть из архива' : 'В архив'}</button>` : `<button type="button" class="btn danger" id="ty-del">${icon('trash', 16)} Удалить тип</button>`) : ''}
          <span class="grow"></span>
          <button class="btn primary">${old ? 'Сохранить' : 'Создать'}</button>
        </div>
      </form>`,
    (sh) => {
      const f = $('#ty-form', sh), list = $('#ty-defs', sh);
      const paint = (focusI, sel = '.tfd-label') => {
        list.innerHTML = defsHtml();
        $('#ty-add', sh).disabled = d.defs.length >= X().MAX_DEFS;
        const el = focusI != null && $(`[data-i="${focusI}"] ${sel}`, list);
        if (el && !el.disabled) el.focus();
      };
      const tpl = $('.ty-tpls', sh);
      if (tpl) tpl.addEventListener('click', (e) => {
        const b = e.target.closest('[data-ty-tpl]');
        if (!b) return;
        const t = tpls[+b.dataset.tyTpl];
        d.name = t.name; d.base = t.base; d.defs = t.defs.map(X().normDef);
        if (t.vault) d.vault = true;
        f.elements.name.value = d.name; f.elements.base.value = d.base; f.elements.vault.checked = !!d.vault;
        $('#ty-base-hint', sh).textContent = BASE_HINT[d.base];
        paint();
      });
      f.elements.base.addEventListener('change', (e) => { d.base = e.target.value; $('#ty-base-hint', sh).textContent = BASE_HINT[d.base]; });
      list.addEventListener('input', (e) => {
        const li = e.target.closest('[data-i]');
        if (!li) return;
        const x = d.defs[+li.dataset.i];
        if (e.target.matches('.tfd-label')) x.label = e.target.value;
        else if (e.target.matches('.tfd-opts')) x.options = e.target.value.split(/[,;\n]/).map((o) => o.trim()).filter(Boolean);
        else if (e.target.matches('.tfd-cur')) x.currency = e.target.value.trim();
      });
      list.addEventListener('change', (e) => {
        const li = e.target.closest('[data-i]');
        if (li && e.target.matches('.tfd-exp')) { d.defs[+li.dataset.i].expires = e.target.checked; return; }
        if (!li || !e.target.matches('.tfd-kind')) return;
        const x = d.defs[+li.dataset.i];
        x.kind = e.target.value;
        if (X().hasOptions(x.kind) && !x.options) x.options = [];
        if (x.kind === 'money' && !x.currency) x.currency = '₽';
        paint(+li.dataset.i, X().hasOptions(x.kind) ? '.tfd-opts' : '.tfd-kind');
      });
      list.addEventListener('click', (e) => {
        const b = e.target.closest('[data-tfd]');
        if (!b) return;
        const i = +b.closest('[data-i]').dataset.i, k = b.dataset.tfd;
        if (k === 'del') { d.defs.splice(i, 1); paint(d.defs.length ? Math.min(i, d.defs.length - 1) : null); return; }
        const j = k === 'up' ? i - 1 : i + 1;
        if (j < 0 || j >= d.defs.length) return;
        [d.defs[i], d.defs[j]] = [d.defs[j], d.defs[i]];
        paint(j, `[data-tfd="${k}"]`);
      });
      $('#ty-add', sh).addEventListener('click', () => { d.defs.push({ key: X().newKey(), label: '', kind: 'text' }); paint(d.defs.length - 1); });
      f.addEventListener('submit', (e) => {
        e.preventDefault();
        d.name = f.elements.name.value.trim();
        d.vault = f.elements.vault.checked;
        if (!d.name) { toast('Назовите тип'); f.elements.name.focus(); return; }
        // Новое поле без названия не создаётся; у старого остаётся прежнее название.
        const was = new Map((old ? old.defs : []).map((x) => [x.key, x]));
        const defs = d.defs.map((x) => ({ ...x, label: (x.label || '').trim() || (was.get(x.key) || {}).label || '' })).filter((x) => x.label);
        const noOpts = defs.find((x) => X().hasOptions(x.kind) && !(x.options || []).length);
        if (noOpts) { toast(`У поля «${noOpts.label}» нет вариантов: впишите их через запятую`); return; }
        if (old && used) {
          const items = typedEverywhere(old.id);
          const gone = old.defs.filter((x) => !defs.some((y) => y.key === x.key) && items.some((it) => it.fields && it.fields[x.key] !== undefined));
          if (gone.length && !confirm(`Убрать ${gone.length > 1 ? 'поля' : 'поле'} ${gone.map((x) => `«${x.label}»`).join(', ')}? Значения в записях останутся в данных, но видно их не будет.`)) return;
        }
        const saved = X().saveType({ ...d, defs });
        if (saved.id === MS.money.TYPE_ID) MS.money.ensureType();
        if (saved.id === L$().TYPE_ID) L$().ensureType();
        if (!old || saved.vault !== old.vault) { MS.cfg.collType = saved.id; S.saveCfg(); }
        closeSheet();
        toast(old ? 'Тип сохранён' : `Тип «${saved.name}» создан`);
        render();
      });
      const arch = $('#ty-arch', sh);
      if (arch) arch.addEventListener('click', () => {
        X().archiveType(old.id, !old.archived);
        closeSheet();
        toast(old.archived ? `Тип «${old.name}» снова в коллекциях` : `Тип «${old.name}» в архиве. Вернуть: Настройки → «Свои типы»`);
        render();
      });
      const del = $('#ty-del', sh);
      if (del) del.addEventListener('click', () => {
        if (!confirm(`Удалить тип «${old.name}»? Записей этого типа нет.`)) return;
        X().removeType(old.id);
        closeSheet();
        toast('Тип удалён');
        render();
      });
    }, render);
  }
  function typeRows() {
    const list = X().types({ all: true });
    if (!list.length) return '<p class="hint">Своих типов пока нет.</p>';
    return list.map((t) => `<div class="hist-row"><span>${esc(t.name)} · ${esc(baseName(t.base).toLowerCase())}, полей: ${t.defs.length}${t.vault ? ' · только в сейфе' : ''}${t.archived ? ' · в архиве' : ''}</span>
      <button type="button" class="btn" data-ty-edit="${esc(t.id)}" aria-label="Изменить тип «${esc(t.name)}»">Изменить</button></div>`).join('');
  }

  // ---------- расходы (этап 5) ----------
  let moneyM = ''; // месяц на экране, '' — текущий
  let moneyCat = null; // фильтр по категории: null — все, '' — без категории
  const M$ = () => MS.money;
  // «Все спейсы» — настройка этого устройства. В сейфе и при одном спейсе — только текущий спейс.
  const moneyAll = () => !!MS.cfg.moneyAll && !isVault() && S.spaces().length > 1;
  const moneyDocs = (doc) => (moneyAll() ? S.spaces() : [doc]);
  const moneyRows = (doc) => moneyDocs(doc).flatMap((d) => M$().moneyOf(d).map((it) => ({ it, space: d.id })));
  const moneySubs = (doc) => (isVault() ? [] : moneyDocs(doc).flatMap((d) => M$().subsOf(d).map((x) => ({ s: x, space: d.id }))));
  const fmtM = (n) => X().fmtMoney(Math.round(n * 100) / 100, M$().currency());
  const plural = (n, one, few, many) => { const a = n % 10, b = n % 100; return a === 1 && b !== 11 ? one : a >= 2 && a <= 4 && (b < 12 || b > 14) ? few : many; };
  function moneyDay(d) {
    if (d === today()) return 'Сегодня';
    const y = new Date(); y.setDate(y.getDate() - 1);
    if (d === dstr(y)) return 'Вчера';
    const [yy, mm, dd] = d.split('-').map(Number);
    return new Date(yy, mm - 1, dd).toLocaleDateString('ru', { weekday: 'short', day: 'numeric', month: 'long' });
  }
  const shortDay = (d) => { const [yy, mm, dd] = d.split('-').map(Number); return new Date(yy, mm - 1, dd).toLocaleDateString('ru', { day: 'numeric', month: 'short' }).replace('.', ''); };
  // Сумма записи в её валюте; у другой валюты — ещё в основной (или «нет курса»). Доход — с плюсом.
  function moneyAmt(it, C) {
    const M = M$(), code = M.ccyOf(it, C), own = (it.inc ? '+' : '') + M.fmtIn(M.amountOfItem(it), code);
    if (code === C.base) return esc(own);
    const b = M.baseOf(it, C);
    return `${esc(own)}<small class="mx-conv">${b === null ? 'нет курса' : '≈ ' + esc(fmtM(b))}</small>`;
  }
  // Варианты выбора валюты: «USD · Доллар США».
  const curOpts = (list, sel) => list.map((c) => `<option value="${esc(c)}" ${c === sel ? 'selected' : ''}>${esc(c)} · ${esc(M$().nameOf(c))}</option>`).join('');
  const SETUP_CUR = ['UAH', 'EUR', 'USD', 'MDL', 'RUB', 'INR', 'PLN', 'KZT'];
  function moneyView(doc) {
    const M = M$(), C = M.cfg(), thisM = today().slice(0, 7), m = moneyM || thisM, year = thisM.slice(0, 4);
    const all = moneyRows(doc), items = all.map((r) => r.it);
    const sum = M.summary(items, m, C), prev = M.summary(items, M.shiftYm(m, -1), C);
    const hist = M.months(items, m < thisM ? M.shiftYm(m, Math.min(2, (+thisM.slice(0, 4) - +m.slice(0, 4)) * 12 + (+thisM.slice(5) - +m.slice(5)))) : m, 6, C);
    const top = Math.max(1, ...hist.map((x) => x.total));
    const names = Object.fromEntries(S.spaces().map((d) => [d.id, d.name]));
    const many = moneyAll();
    const scopeSeg = S.spaces().length > 1 && !isVault() ? `<div class="seg money-scope" role="group" aria-label="Чьи расходы">
        <button type="button" class="${many ? '' : 'on'}" aria-pressed="${!many}" data-act="money-scope" data-all="0">Этот спейс</button>
        <button type="button" class="${many ? 'on' : ''}" aria-pressed="${many}" data-act="money-scope" data-all="1">Все спейсы</button></div>` : '';
    const days = (() => { const [yy, mm] = m.split('-').map(Number); return m === thisM ? +today().slice(8) : new Date(yy, mm, 0).getDate(); })();
    let cmp = '';
    if (prev.total > 0) {
      const p = Math.round(((sum.total - prev.total) / prev.total) * 100);
      cmp = ` · ${M.monthIn(M.shiftYm(m, -1), year)} ${fmtM(prev.total)}${sum.total && p ? ` <span class="ms-delta ${p > 0 ? 'up' : 'down'}">${p > 0 ? '+' : '−'}${Math.abs(p)}%</span>` : ''}`;
    }
    // Первый раз, пока записей нет: какую валюту считать основной.
    const setup = !C.set && !items.length ? `<section class="money-setup" aria-labelledby="ms-setup-h">
        <h3 id="ms-setup-h">В какой валюте считать?</h3>
        <p class="hint">В ней будут все итоги. Другие валюты и их курсы — потом, кнопкой «Валюты».</p>
        <div class="cur-chips">${SETUP_CUR.map((c) => `<button type="button" class="chip-btn" data-act="money-base" data-code="${c}"><b>${esc(M.symbolOf(c))}</b> ${esc(M.nameOf(c))}</button>`).join('')}<button type="button" class="chip-btn" data-act="money-cur">Другая…</button></div>
      </section>` : '';
    const head = `<form class="money-add" data-money-add autocomplete="off">
        <label class="money-input">${icon('wallet', 18)}<input name="q" placeholder="-500 кофе #еда" aria-label="Расход или доход: сумма, на что, #категория" aria-describedby="money-tip" enterkeyhint="done" maxlength="300"></label>
        <button class="btn primary">Записать</button>
        ${items.length ? `<p class="money-pop" id="money-tip">-500 кофе #еда — расход, +1000 $ зарплата — доход. Валюта: €, грн, лей или код (USD), курс: @17,85. Дата: «вчера» или 05.12.</p>` : ''}
      </form>
      ${items.length ? '' : `<p class="hint money-tip" id="money-tip">-500 кофе #еда — расход, +1000 $ зарплата — доход. Валюта: €, грн, лей или код (USD), курс: @17,85. Дата: «вчера» или 05.12.</p>`}
      ${setup}
      <div class="money-bar">
        <div class="month-nav">
          <button type="button" class="icon-btn" data-act="money-m" data-to="${M.shiftYm(m, -1)}" aria-label="Прошлый месяц" title="Прошлый месяц">${icon('left', 18)}</button>
          <h3 id="money-month">${M.monthName(m)}</h3>
          <button type="button" class="icon-btn" data-act="money-m" data-to="${M.shiftYm(m, 1)}" aria-label="Следующий месяц" title="Следующий месяц" ${m >= thisM ? 'disabled' : ''}>${icon('right', 18)}</button>
        </div>
        ${scopeSeg}
        <span class="grow"></span>
        <button type="button" class="btn" data-act="money-cur" title="Основная валюта, другие валюты и курсы">Валюты · ${esc(C.base)}</button>
        ${isVault() ? '' : `<button type="button" class="btn" data-act="money-csv" title="Записи месяца в CSV для Excel">CSV</button>`}
      </div>`;
    const net = Math.round((sum.income - sum.total) * 100) / 100;
    const incLine = sum.incCount ? `<span class="ms-inc">Пришло ${fmtM(sum.income)} · остаток <b class="${net < 0 ? 'neg' : 'pos'}">${net < 0 ? '−' : '+'}${fmtM(Math.abs(net))}</b></span>` : '';
    const missLine = sum.missing ? `<button type="button" class="ms-miss" data-act="money-cur" data-miss="1">Без курса: ${sum.missing} ${plural(sum.missing, 'запись', 'записи', 'записей')} — не в итогах. Указать курс</button>` : '';
    const card = `<section class="money-sum">
        <div class="ms-head">
          <span class="ms-label">${m === thisM ? 'Потрачено в этом месяце' : 'Потрачено ' + M.monthIn(m, year)}</span>
          <strong class="ms-total">${fmtM(sum.total)}</strong>
          <span class="ms-sub">${sum.count ? `${sum.count} ${plural(sum.count, 'трата', 'траты', 'трат')} · ≈ ${fmtM(Math.round(sum.total / days))} в день` : 'Трат нет'}${cmp}</span>
          ${incLine}${missLine}
        </div>
        <div class="ms-chart" role="group" aria-label="Траты по месяцам">${hist.map((x) => `<button type="button" class="ms-bar ${x.m === m ? 'on' : ''}" data-act="money-m" data-to="${x.m}" ${x.m > thisM ? 'disabled' : ''} aria-label="${M.monthName(x.m)}: ${fmtM(x.total)}" title="${M.monthName(x.m)}: ${fmtM(x.total)}"><span class="ms-col"><span class="ms-fill" style="--h:${x.total ? Math.max(4, Math.round((x.total / top) * 100)) : 0}%"></span></span><span class="ms-mon">${M.monthShort(x.m)}</span></button>`).join('')}</div>
      </section>`;
    const catRows = sum.cats.length ? `<ul class="mc-list">${sum.cats.map((x) => {
      const pct = sum.total ? Math.round((x.sum / sum.total) * 100) : 0;
      const on = moneyCat === x.cat;
      return `<li><button type="button" class="mc-row ${on ? 'on' : ''}" data-act="money-cat" data-cat="${esc(x.cat)}" aria-pressed="${on}">
          <span class="mc-name">${esc(x.cat || 'Без категории')}</span><span class="mc-sum">${fmtM(x.sum)}</span>
          <span class="mc-bar" aria-hidden="true"><span style="--w:${Math.max(2, pct)}%"></span></span><span class="mc-pct">${pct}%</span></button></li>`;
    }).join('')}</ul>` : `<p class="hint">Категорий нет: трат ${M.monthIn(m, year)} не было.</p>`;
    const shown = all.filter((r) => M.ym(M.dateOf(r.it)) === m && (moneyCat === null || M.catOf(r.it) === moneyCat))
      .sort((a, b) => M.dateOf(b.it).localeCompare(M.dateOf(a.it)) || (b.it.createdAt || 0) - (a.it.createdAt || 0));
    const groups = [];
    for (const r of shown) { const d = M.dateOf(r.it); const g = groups[groups.length - 1]; if (g && g.d === d) g.rows.push(r); else groups.push({ d, rows: [r] }); }
    // Сумма дня — только траты, в основной валюте.
    const daySum = (rows) => rows.reduce((a, r) => { if (r.it.inc) return a; const b = M.baseOf(r.it, C); return b === null ? a : a + b; }, 0);
    const list = !items.length
      ? '<p class="empty">Записей пока нет. Впишите первую сверху: «-350 обед #еда» или «+1000 $ зарплата». Подписки ниже записываются сами в день списания.</p>'
      : !shown.length ? `<p class="empty">${moneyCat !== null ? `В «${esc(moneyCat || 'Без категории')}» ` : ''}${M.monthIn(m, year)} записей нет.</p>`
        : groups.map((g) => { const ds = daySum(g.rows); return `<div class="mx-day"><h4><span>${esc(moneyDay(g.d))}</span><span class="mx-dsum">${ds ? fmtM(ds) : ''}</span></h4>
          <ul class="mx-list">${g.rows.map((r) => `<li class="mx-row${r.it.inc ? ' is-inc' : ''}" data-id="${esc(r.it.id)}" data-sp="${esc(r.space)}"><button type="button" class="mx-open" data-act="money-open">
            <span class="mx-title">${r.it.sub ? `<span class="mx-sub" title="По подписке">${icon('repeat', 13)}</span>` : ''}${esc(r.it.title || (r.it.inc ? 'Доход' : 'Расход'))}</span>
            <span class="mx-meta">${r.it.inc ? '<span class="chip quiet mx-kind">доход</span>' : ''}${M.catOf(r.it) && moneyCat === null ? `<span class="chip quiet">${esc(M.catOf(r.it))}</span>` : ''}${many ? `<span class="chip quiet">${esc(names[r.space] || '')}</span>` : ''}</span>
            <span class="mx-amt">${moneyAmt(r.it, C)}</span></button></li>`).join('')}</ul></div>`; }).join('');
    const filter = moneyCat !== null ? `<button type="button" class="chip-btn mc-clear" data-act="money-cat" data-cat="${esc(moneyCat)}" aria-label="Показать все категории">${esc(moneyCat || 'Без категории')} ${icon('x', 12)}</button>` : '';
    let subsHtml = '';
    if (!isVault()) {
      const subs = moneySubs(doc);
      const monthly = subs.filter((x) => !x.s.paused).reduce((a, x) => { const b = M.perMonthBase(x.s, C); return b === null ? a : a + b; }, 0);
      subsHtml = `<section class="money-subs">
        <header class="mb-head"><h3>Подписки</h3>${monthly ? `<span class="hint">≈ ${fmtM(Math.round(monthly))} в месяц</span>` : ''}<span class="grow"></span>
          <button type="button" class="btn" data-act="sub-add">${icon('plus', 15)} Подписка</button></header>
        ${subs.length ? `<ul class="sub-list">${subs.map((x) => `<li class="sub-row ${x.s.paused ? 'paused' : ''}" data-id="${esc(x.s.id)}" data-sp="${esc(x.space)}"><button type="button" class="sub-open" data-act="sub-open">
            <span class="sub-title">${icon('repeat', 14)}${esc(x.s.title)}</span>
            <span class="sub-meta">${esc(M.fmtIn(x.s.amount, x.s.ccy || C.base))} ${(M.PERIODS.find(([p]) => p === x.s.period) || ['', '', ''])[2]} · ${x.s.paused ? 'на паузе' : 'следующее ' + shortDay(x.s.next)}${many ? ` · ${esc(names[x.space] || '')}` : ''}</span></button></li>`).join('')}</ul>`
          : '<p class="hint">Музыка, облако, связь: впишите один раз — в день списания расход запишется сам, на всех устройствах один раз.</p>'}
      </section>`;
    }
    return `<div class="money">${head}${card}
      <div class="money-cols">
        <section class="money-cats"><header class="mb-head"><h3>По категориям</h3></header>${catRows}</section>
        <section class="money-list"><header class="mb-head"><h3>${items.some((it) => it.inc) ? 'Траты и доходы' : 'Траты'}</h3>${filter}</header>${list}</section>
      </div>
      ${subsHtml}</div>`;
  }
  // Окно «Валюты»: основная, другие валюты и их курсы по умолчанию. focus — код, у которого поставить курсор в курс.
  function currencySheet(focus) {
    const M = M$();
    const paint = () => {
      const C = M.cfg(), used = new Set(M.codes(C));
      const baseOpts = M.CURRENCIES.map(([c, n, sym]) => `<option value="${c}" ${c === C.base ? 'selected' : ''}>${esc(sym === c ? c : `${sym} ${c}`)} · ${esc(n)}</option>`).join('')
        + (M.CURRENCIES.some(([c]) => c === C.base) ? '' : `<option value="${esc(C.base)}" selected>${esc(C.base)}</option>`);
      return `
      <h2>Валюты</h2>
      <p class="hint">Все итоги — в основной валюте. Запись в другой валюте запоминает курс на день записи: новый курс её не пересчитает. Курс можно написать и прямо в строке: «+1000 $ зарплата @17,85».</p>
      <label class="te-field">Основная валюта<select id="cur-base">${baseOpts}</select></label>
      <p class="hint">Смена основной валюты суммы не пересчитывает: «500» станет 500 в новой валюте. Это чтобы выбрать валюту в начале или исправить ошибку.</p>
      <h3>Другие валюты и курс</h3>
      ${C.list.length ? `<ul class="cur-list">${C.list.map((c) => {
        const r = C.rates[c];
        return `<li class="cur-row" data-code="${esc(c)}">
          <span class="cur-name"><b>${esc(c)}</b> ${esc(M.nameOf(c))}</span>
          <label class="cur-rate"><span>1 ${esc(c)} =</span><input inputmode="decimal" value="${r ? esc(String(r.r).replace('.', ',')) : ''}" placeholder="курс" aria-label="Курс: сколько ${esc(C.base)} в 1 ${esc(c)}" autocomplete="off"><span>${esc(M.symbolOf(C.base))}</span></label>
          <span class="cur-when">${r ? (r.d ? 'с ' + esc(shortDay(r.d)) : '') : 'курса нет'}</span>
          <button type="button" class="icon-btn" data-cur-del="${esc(c)}" aria-label="Убрать ${esc(c)}" title="Убрать валюту">${icon('x', 16)}</button>
        </li>`;
      }).join('')}</ul>` : '<p class="hint">Пока только основная. Добавьте валюту, в которой бывают траты или доходы.</p>'}
      <form id="cur-add" class="cur-add"><select name="code" aria-label="Валюта, которую добавить"><option value="">Добавить валюту…</option>${M.CURRENCIES.filter(([c]) => !used.has(c)).map(([c, n]) => `<option value="${c}">${c} · ${esc(n)}</option>`).join('')}</select><button class="btn">Добавить</button></form>
      <div class="sheet-foot"><span class="grow"></span><button type="button" class="btn primary" data-close>Готово</button></div>`;
    };
    openSheet(`<div id="cur-box">${paint()}</div>`, (sh) => {
      const box = $('#cur-box', sh);
      const again = (sel) => { box.innerHTML = paint(); const el = sel && $(sel, box); if (el) el.focus(); };
      box.addEventListener('change', (e) => {
        if (e.target.id === 'cur-base') { M.setBase(e.target.value); toast(`Основная валюта — ${M.nameOf(e.target.value)}`); again('#cur-base'); return; }
        const row = e.target.closest('.cur-row');
        if (!row || !e.target.matches('.cur-rate input') || !e.target.value.trim()) return;
        const r = M.parseRate(e.target.value);
        if (!r) { toast('Курс — число больше нуля, например 17,85'); e.target.focus(); return; }
        M.setRate(row.dataset.code, r, today());
        again(`[data-code="${row.dataset.code}"] .cur-rate input`);
      });
      box.addEventListener('click', (e) => {
        const b = e.target.closest('[data-cur-del]');
        if (!b) return;
        M.removeCur(b.dataset.curDel);
        toast(`${b.dataset.curDel} убрана. Записи в ней остались со своим курсом`);
        again('#cur-add select');
      });
      box.addEventListener('submit', (e) => {
        e.preventDefault();
        const code = e.target.elements.code.value;
        if (!code) return;
        M.addCur(code);
        again(`[data-code="${code}"] .cur-rate input`);
      });
      if (focus) { const el = $(`[data-code="${focus}"] .cur-rate input`, box); if (el) setTimeout(() => el.focus(), 40); }
    }, render);
  }
  // Записать расход строкой. Возвращает запись или показывает подсказку и даёт null.
  function addExpense(doc, text) {
    const M = M$(), p = M.parse(text, today());
    if (p.error) { toast(p.error); return null; }
    const ex = M.add(doc, p);
    const from = doc.id, C = M.cfg(), code = M.ccyOf(ex, C);
    const cat = M.catOf(ex);
    const b = M.baseOf(ex, C);
    const conv = code === C.base ? '' : b === null ? ` · курса ${code} нет, в итоги не войдёт` : ` ≈ ${fmtM(b)}`;
    toast(`${ex.inc ? 'Доход' : 'Записано'}: ${ex.inc ? '+' : ''}${M.fmtIn(p.amount, code)}${conv}${cat ? ' · ' + cat : ''}${p.date !== today() ? ' · ' + shortDay(p.date) : ''}`, () => { const d = S.doc(from); if (d) { S.remove(d, ex.id, true); render(); } });
    return ex;
  }
  // Перейти к записи из другого спейса (на экране «Все спейсы»): спейс меняется, экран остаётся.
  function moneyGo(spaceId) {
    if (spaceId && spaceId !== MS.cfg.space && S.doc(spaceId)) { MS.cfg.space = spaceId; S.saveCfg(); render(); }
  }
  // Окно подписки: название, сумма, как часто, ближайшее списание, категория.
  function subSheet(id) {
    const doc = cur();
    if (!doc || isVault()) return;
    const M = M$(), s = id ? M.normSub(doc.items[id]) : null;
    if (id && !s) return;
    const cats = M.cats();
    const cat = s ? s.cat || '' : 'Подписки';
    const C = M.cfg(), multi = M.codes(C).length > 1 || (s && s.ccy);
    const sc = s && s.ccy ? s.ccy : C.base;
    openSheet(`
      <h2>${s ? 'Подписка' : 'Новая подписка'}</h2>
      <form id="sub-form" novalidate>
        <label class="te-field">Название<input name="title" value="${esc(s ? s.title : '')}" maxlength="100" placeholder="Музыка, облако, связь" autocomplete="off" ${s ? '' : 'autofocus'}></label>
        <div class="fields">
          <label>Сумма${multi ? '' : ', ' + esc(M.currency())}<input name="amount" value="${s ? esc(String(s.amount).replace('.', ',')) : ''}" inputmode="decimal" placeholder="299" autocomplete="off"></label>
          ${multi ? `<label>Валюта<select name="ccy">${curOpts([...new Set([...M.codes(C), sc])], sc)}</select></label>` : ''}
        </div>
        <div class="fields">
          <label>Как часто<select name="period">${M.PERIODS.map(([p, n]) => `<option value="${p}" ${(s ? s.period : 'month') === p ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
        </div>
        <div class="fields">
          <label>Ближайшее списание<input name="next" type="date" value="${esc(s ? s.next : today())}"></label>
          <label>Категория<select name="cat"><option value="">Без категории</option>${[...new Set([...cats, ...(cat ? [cat] : [])])].map((c) => `<option ${c === cat ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select></label>
        </div>
        <p class="hint">В день списания расход запишется сам — на всех устройствах один раз. Если дата уже прошла, он запишется сразу.${s && s.paused ? ' Сейчас подписка на паузе.' : ''}</p>
        <div class="sheet-foot">
          ${s ? `<button type="button" class="btn danger" id="sub-del">${icon('trash', 16)} Удалить</button><button type="button" class="btn" id="sub-pause">${s.paused ? 'Возобновить' : 'Пауза'}</button>` : ''}
          <span class="grow"></span>
          <button class="btn primary">${s ? 'Сохранить' : 'Добавить'}</button>
        </div>
      </form>`,
    (sh) => {
      $('#sub-form', sh).addEventListener('submit', (e) => {
        e.preventDefault();
        const f = e.target.elements;
        const r = M.saveSub(cur(), { id: s ? s.id : '', title: f.title.value, amount: f.amount.value, period: f.period.value, next: f.next.value, cat: f.cat.value, ccy: f.ccy ? f.ccy.value : '' });
        if (r.error) { toast(r.error); return; }
        const n = M.chargeDue(cur(), today());
        closeSheet();
        toast(s ? 'Подписка сохранена' : `Подписка «${r.title}» добавлена${n ? ` · записано списаний: ${n}` : ''}`);
      });
      const del = $('#sub-del', sh);
      if (del) del.addEventListener('click', () => {
        const d = cur(), was = { ...d.items[s.id] };
        M.removeSub(d, s.id);
        closeSheet();
        toast('Подписка удалена. Прошлые списания остались в расходах', () => { S.put(d, was); render(); });
      });
      const pause = $('#sub-pause', sh);
      if (pause) pause.addEventListener('click', () => {
        M.pauseSub(cur(), s.id, !s.paused, today());
        closeSheet();
        toast(s.paused ? 'Подписка снова идёт' : 'Подписка на паузе: списаний не будет');
      });
    }, render);
  }

  // ---------- учёт времени: запись вручную ----------
  const hm = (m) => `${Math.floor(m / 60)}:${pad(m % 60)}`;
  const DUR_HELP = 'Не понял, сколько времени: например 1:30, 45 мин или 2ч (до 24 часов)';
  function timeSheet(doc, id, taskId) {
    if (!doc || isVault()) return;
    const e = id ? doc.items[id] : null;
    if (id && (!e || e.deleted || e.type !== 'time')) return;
    const sel = e ? e.task || '' : taskId || '';
    const tasks = tasksOf(doc).filter((t) => !t.done || t.id === sel).sort((a, b) => (a.title || '').localeCompare(b.title || '', 'ru')).slice(0, 400);
    openSheet(`
      <h2>${e ? 'Запись времени' : 'Добавить время'}</h2>
      <form id="te-form">
        <div class="fields">
          <label>Сколько<input name="d" value="${e ? esc(hm(e.minutes)) : ''}" placeholder="1:30, 45 мин, 2ч" required autocomplete="off" autofocus></label>
          <label>Дата<input name="date" type="date" value="${esc(e ? e.date : today())}" required></label>
        </div>
        <label class="te-field">Задача<select name="task"><option value="">Без задачи — работа «${esc(doc.name)}»</option>${tasks.map((t) => `<option value="${esc(t.id)}" ${t.id === sel ? 'selected' : ''}>${esc(t.title)}</option>`).join('')}</select></label>
        <label class="te-field">Заметка<input name="note" value="${esc((e && e.note) || '')}" maxlength="200" placeholder="Что делали, необязательно" autocomplete="off"></label>
        <div class="sheet-foot">
          ${e ? `<button type="button" class="btn danger" id="te-del">${icon('trash', 16)} Удалить</button>` : ''}
          <span class="grow"></span>
          <button class="btn primary">${e ? 'Сохранить' : 'Добавить'}</button>
        </div>
      </form>`,
    (sh) => {
      $('#te-form', sh).addEventListener('submit', (ev) => {
        ev.preventDefault();
        const f = ev.target.elements;
        const m = MS.time.parseDuration(f.d.value);
        if (!m || m > 1440) { toast(DUR_HELP); f.d.focus(); return; }
        const data = { date: f.date.value, minutes: m, task: f.task.value, note: f.note.value };
        if (!(e ? MS.time.editEntry(doc, e.id, data) : MS.time.addEntry(doc, data))) { toast('Проверьте дату'); f.date.focus(); return; }
        closeSheet();
        toast(e ? 'Запись времени сохранена' : `Добавлено: ${MS.time.fmt(m)}`);
      });
      const del = $('#te-del', sh);
      if (del) del.addEventListener('click', () => {
        const was = { ...e };
        MS.time.removeEntry(doc, e.id);
        closeSheet();
        toast('Запись времени удалена', () => { S.put(doc, was); render(); });
      });
    }, render);
  }
  // Время на задаче в её окне: сколько учтено, ▶/■ и «+ Время» (поле прямо тут, без второго окна).
  function taskTimeHtml(doc, t) {
    const m = MS.time.minutesByTask(doc)[t.id] || 0;
    const r = MS.time.running(), on = !!r && r.space === doc.id && r.task === t.id;
    return `<div class="tt-row">
        <span class="tt-total">${icon('clock', 16)}<span>${m ? 'Учтено ' + MS.time.fmt(m) : 'Время не учтено'}</span></span>
        <span class="tt-btns">
          ${t.done ? '' : `<button type="button" class="btn ${on ? 'on' : ''}" data-tt="play" aria-pressed="${on}">${icon(on ? 'stop' : 'play', 15)} ${on ? 'Стоп' : 'Учёт'}</button>`}
          <button type="button" class="btn" data-tt="add" aria-expanded="false">${icon('plus', 15)} Время</button>
        </span>
      </div>
      <form class="tt-form" hidden>
        <input name="d" placeholder="1:30, 45 мин, 2ч" aria-label="Сколько времени" autocomplete="off">
        <input name="date" type="date" value="${today()}" aria-label="Дата">
        <button class="btn primary">Добавить</button>
      </form>`;
  }
  // ▶ у задачи: учёт по ней. Идёт по ней же — стоп. Идёт по другому — тот записывается, этот начинается.
  function playTask(doc, id) {
    const t = doc && doc.items[id];
    if (!t || t.deleted || isVault()) return;
    const r = MS.time.running();
    if (r && r.space === doc.id && r.task === id) { toggleTimer(); return; }
    const prev = r ? MS.time.stop() : null;
    MS.time.start(doc.id, id);
    toast(`Учёт: «${t.title}»` + (prev ? `. Прошлое записано: ${MS.time.fmt(prev.minutes)}` : ''));
    render();
    showTimer();
  }

  // ---------- колонки доски: окно настройки ----------
  // Правки идут в черновик и применяются по «Сохранить». map — куда переходят задачи из колонок,
  // которых больше нет (после шаблона — по месту колонки); без записи в map — в первую колонку.
  const COLOR_NAMES = ['синий', 'бирюзовый', 'оранжевый', 'малиновый', 'зелёный', 'фиолетовый', 'голубой'];
  const colorName = (c) => (c ? COLOR_NAMES[MS.COLORS.indexOf(c)] || c : 'без цвета');
  function boardSheet(doc) {
    if (!doc || isVault()) return;
    const saved = F().boardCols(doc);
    let draft = saved.map((c) => ({ ...c }));
    let map = Object.fromEntries(saved.map((c) => [c.id, c.id]));
    const counts = {};
    tasksOf(doc).forEach((t) => { if (!t.done) { const st = F().statusOf(t, saved); counts[st] = (counts[st] || 0) + 1; } });
    // Сколько открытых задач сейчас в колонке черновика: из всех сохранённых колонок, что ведут в неё.
    const countOf = (id) => Object.entries(map).reduce((n, [from, to]) => n + (to === id ? counts[from] || 0 : 0), 0);
    const rowHtml = (c, i) => {
      const done = c.kind === 'done';
      const n = done ? 0 : countOf(c.id);
      return `<li class="ce-row ${done ? 'ce-done' : ''}" data-i="${i}" style="${c.color ? `--cc:${c.color}` : ''}">
        <button type="button" class="ce-dot ${c.color ? '' : 'none'}" data-ce="color" aria-expanded="false" aria-label="Цвет колонки «${esc(c.name)}»: ${colorName(c.color)}. Сменить"></button>
        <input class="ce-name" data-ce="name" value="${esc(c.name)}" maxlength="40" aria-label="Название колонки ${i + 1}">
        ${done ? '<span class="ce-note">сюда — выполненные</span>' : `
        <select class="ce-kind" data-ce="kind" aria-label="Вид колонки «${esc(c.name)}»"><option value="todo"${c.kind === 'todo' ? ' selected' : ''}>Обычная</option><option value="doing"${c.kind === 'doing' ? ' selected' : ''}>В работе</option></select>
        <input class="ce-limit" data-ce="limit" type="number" min="0" max="99" inputmode="numeric" value="${c.limit || ''}" placeholder="—" aria-label="Лимит задач в колонке «${esc(c.name)}», пусто — без лимита" title="Лимит задач, пусто — без лимита">
        <span class="ce-btns">
          <button type="button" class="icon-btn" data-ce="up" ${i === 0 ? 'disabled' : ''} aria-label="Левее на доске">${icon('up', 16)}</button>
          <button type="button" class="icon-btn" data-ce="down" ${i >= draft.length - 2 ? 'disabled' : ''} aria-label="Правее на доске">${icon('down', 16)}</button>
          <button type="button" class="icon-btn" data-ce="del" ${draft.length <= 2 ? 'disabled' : ''} aria-label="Удалить колонку «${esc(c.name)}»${n ? `: задачи (${n}) перейдут в первую` : ''}">${icon('trash', 16)}</button>
        </span>`}
        ${n ? `<span class="ce-count">задач: ${n}</span>` : ''}
        <div class="swatches ce-swatches" hidden>${['', ...MS.COLORS].map((col) => `<button type="button" class="swatch ${col ? '' : 'none'} ${col === c.color ? 'on' : ''}" data-ce-color="${col}" style="--c:${col || 'transparent'}" aria-label="${col ? colorName(col) : 'Без цвета'}" aria-pressed="${col === c.color}"></button>`).join('')}</div>
      </li>`;
    };
    const tplsHtml = () => F().boardTemplates().map((t) => `
      <div class="be-tpl">
        <button type="button" class="be-tpl-use" data-tpl="${esc(t.name)}"><b>${esc(t.name)}</b><span>${t.cols.map((c) => esc(c.name)).join(' → ')}</span></button>
        ${t.builtin ? '' : `<button type="button" class="icon-btn be-tpl-x" data-tpl-x="${esc(t.name)}" aria-label="Удалить шаблон «${esc(t.name)}»">${icon('x', 14)}</button>`}
      </div>`).join('');
    openSheet(`
      <h2>Колонки доски</h2>
      <p class="hint">Колонки — слева направо. «В работе» — задача видна с названием колонки и в списках; лимит подсвечивает колонку, когда задач больше. «${esc(draft[draft.length - 1].name)}» всегда последняя: туда уходят выполненные задачи.</p>
      <ol class="ce-list" id="ce-list"></ol>
      <button type="button" class="btn" id="ce-add">${icon('plus', 16)} Колонка</button>
      <h3>Шаблоны</h3>
      <p class="hint">Шаблон заменяет колонки, задачи встают по порядку: из второй колонки — во вторую. Применится по «Сохранить».</p>
      <div class="be-tpls" id="be-tpls">${tplsHtml()}</div>
      <div class="be-save">
        <input id="be-tpl-name" placeholder="Название шаблона" maxlength="40" aria-label="Название шаблона">
        <button type="button" class="btn" id="be-tpl-save">Сохранить как шаблон</button>
      </div>
      <div class="sheet-foot">
        <button type="button" class="btn" id="ce-reset">Три колонки, как было</button>
        <span class="grow"></span>
        <button type="button" class="btn primary" id="ce-ok">Сохранить</button>
      </div>`,
    (sh) => {
      const list = $('#ce-list', sh);
      const paint = (focus) => {
        list.innerHTML = draft.map(rowHtml).join('');
        if (focus) { const [i, sel] = focus; const el = $(`[data-i="${i}"] ${sel}`, list); if (el) { el.focus(); if (el.select && sel === '.ce-name') el.select(); } }
      };
      paint();
      const useCols = ({ cols, map: m }) => {
        for (const k of Object.keys(map)) map[k] = m[map[k]] || cols[0].id;
        draft = cols.map((c) => ({ ...c }));
        paint();
      };
      list.addEventListener('input', (e) => {
        const row = e.target.closest('[data-i]'); if (!row) return;
        const c = draft[+row.dataset.i];
        if (e.target.dataset.ce === 'name') c.name = e.target.value;
        if (e.target.dataset.ce === 'limit') c.limit = Math.max(0, Math.min(99, Math.floor(+e.target.value || 0)));
      });
      list.addEventListener('change', (e) => {
        const row = e.target.closest('[data-i]'); if (!row) return;
        if (e.target.dataset.ce === 'kind') draft[+row.dataset.i].kind = e.target.value;
      });
      list.addEventListener('click', (e) => {
        const row = e.target.closest('[data-i]'); if (!row) return;
        const i = +row.dataset.i;
        const sw = e.target.closest('[data-ce-color]');
        if (sw) { draft[i].color = sw.dataset.ceColor; paint([i, '.ce-dot']); return; }
        const b = e.target.closest('[data-ce]'); if (!b || b.disabled) return;
        const k = b.dataset.ce;
        if (k === 'color') {
          const box = $('.ce-swatches', row);
          box.hidden = !box.hidden;
          b.setAttribute('aria-expanded', String(!box.hidden));
          if (!box.hidden) $('.swatch.on', box)?.focus();
        } else if (k === 'up' || k === 'down') {
          const j = k === 'up' ? i - 1 : i + 1;
          [draft[i], draft[j]] = [draft[j], draft[i]];
          const dis = k === 'up' ? j === 0 : j >= draft.length - 2;
          paint([j, `[data-ce="${dis ? (k === 'up' ? 'down' : 'up') : k}"]`]);
        } else if (k === 'del') {
          const gone = draft[i].id;
          for (const key of Object.keys(map)) if (map[key] === gone) delete map[key];
          draft.splice(i, 1);
          paint([Math.min(i, draft.length - 2), '.ce-name']);
        }
      });
      $('#ce-add', sh).addEventListener('click', () => {
        draft.splice(draft.length - 1, 0, { id: 'c-' + MS.uid(), name: 'Новая колонка', kind: 'todo', color: '', limit: 0 });
        paint([draft.length - 2, '.ce-name']);
      });
      $('#be-tpls', sh).addEventListener('click', (e) => {
        const x = e.target.closest('[data-tpl-x]');
        if (x) {
          if (!confirm(`Удалить шаблон «${x.dataset.tplX}»? Он пропадёт на всех устройствах.`)) return;
          F().removeBoardTemplate(x.dataset.tplX);
          $('#be-tpls', sh).innerHTML = tplsHtml();
          toast('Шаблон удалён');
          return;
        }
        const b = e.target.closest('[data-tpl]'); if (!b) return;
        const tpl = F().boardTemplates().find((t) => t.name === b.dataset.tpl);
        if (!tpl) return;
        useCols(F().templateCols(draft, tpl));
        toast(`Шаблон «${tpl.name}»: проверьте и сохраните`);
      });
      $('#be-tpl-save', sh).addEventListener('click', () => {
        const inp = $('#be-tpl-name', sh), name = inp.value.trim();
        if (!name) { inp.focus(); toast('Назовите шаблон'); return; }
        F().saveBoardTemplate(name, draft);
        inp.value = '';
        $('#be-tpls', sh).innerHTML = tplsHtml();
        toast(`Шаблон «${name}» сохранён на всех устройствах`);
      });
      $('#ce-reset', sh).addEventListener('click', () => useCols(F().templateCols(draft, { cols: F().BOARD_DEFAULT })));
      $('#ce-ok', sh).addEventListener('click', () => {
        const moved = F().setBoardCols(doc, draft, map);
        closeSheet();
        toast(moved ? `Колонки сохранены. Задач перенесено: ${moved}` : 'Колонки сохранены');
      });
    }, render);
  }

  function tagsView(doc) {
    const tags = F().allTags(doc);
    if (!tags.length) return '<p class="empty">Тегов пока нет. Напиши в задаче или заметке #слово, например #сервер/доступы.</p>';
    const chips = tags.map((t) => `<button class="chip-btn tagchip ${tagFilter === t.tag ? 'open' : ''}" data-act="tag" data-tag="${esc(t.tag)}">#${esc(t.tag)} <span class="count">${t.count}</span></button>`).join(' ');
    let body = '<p class="hint">Выбери тег, чтобы увидеть задачи и заметки с ним.</p>';
    if (tagFilter) {
      const items = F().itemsWithTag(doc, tagFilter);
      const tasks = items.filter((i) => i.type === 'task');
      const notes = F().sortNotes(items.filter((i) => i.type === 'note'));
      const recs = items.filter((i) => i.type === 'record');
      body = (tasks.length ? `<section class="list"><ul class="tasks">${tasks.map((t) => taskRow(t, { plain: true })).join('')}</ul></section>` : '')
        + (notes.length ? `<div class="notes">${notes.map(noteCard).join('')}</div>` : '')
        + (recs.length ? `<section class="list"><ul class="recs">${recs.map(recRow).join('')}</ul></section>` : '');
    }
    return `<div class="tagbar">${chips}</div>${body}`;
  }

  // Номер обложки заметки (0–35) для тем с картинками: считается из id, поэтому у заметки всегда одна и та же
  // обложка, как бы ни менялся порядок списка. Темы без обложек этот атрибут не используют.
  const COVERS = 36;
  const coverOf = (id) => { let h = 0; for (const ch of String(id)) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return h % COVERS; };
  // Обложки для сетки заметок: соседние карточки (рядом, одна под другой и по диагонали в две колонки) не повторяются.
  // Совпавший номер сдвигается на следующий, поэтому у заметки обложка меняется, только если меняются соседи.
  function coversFor(list) {
    const out = new Map(), last = [];
    for (const n of list) {
      let c = coverOf(n.id);
      for (let k = 0; k < COVERS && last.includes(c); k++) c = (c + 1) % COVERS;
      out.set(n.id, c); last.push(c); if (last.length > 3) last.shift();
    }
    return out;
  }

  function noteCard(n) {
    return `
      <article class="note" data-id="${esc(n.id)}" data-cover="${coverOf(n.id)}">
        <button class="note-open" data-act="open-note">
          <h3>${esc(n.title || 'Без названия')}</h3>
          <p class="${isVault() ? 'veiled' : ''}">${esc(F().mdToText(n.body).slice(0, 240))}</p>
        </button>
        <footer><span>${ago(n.updatedAt)}</span>${n.files && n.files.length ? `<span class="n-files" title="Файлы">${icon('clip', 13)}${n.files.length}</span>` : ''}
          <button class="icon-btn ${n.pinned ? 'on' : ''}" data-act="pin-note" aria-label="${n.pinned ? 'Открепить' : 'Закрепить'}">${icon('star', 16)}</button>
        </footer>
      </article>`;
  }

  // ---------- заметки ----------
  // Поиск и порядок заметок. Запрос живёт, пока открыт раздел; порядок запоминается на этом компьютере.
  let notesQ = '';
  const NOTE_SORTS = [['updated', 'Недавно изменённые'], ['created', 'Недавно созданные'], ['title', 'По названию']];
  function notesView(doc) {
    const all = S.items(doc, 'note');
    const sortBy = MS.cfg.noteSort || 'updated';
    const notes = F().filterNotes(F().sortNotes(all, sortBy), notesQ);
    const covers = coversFor(notes);
    const bar = all.length > 1 || notesQ ? `
        <label class="search notes-search">${icon('search', 16)}<input id="notes-q" type="search" value="${esc(notesQ)}" placeholder="Найти в заметках" autocomplete="off" aria-label="Найти в заметках"></label>
        <select id="notes-sort" class="tpl-select" aria-label="Порядок заметок">${NOTE_SORTS.map(([v, n]) => `<option value="${v}" ${sortBy === v ? 'selected' : ''}>${n}</option>`).join('')}</select>` : '';
    return `
      <div class="row-actions"><button class="btn primary" data-act="new-note">${icon('plus', 16)} Новая заметка</button>${bar}</div>
      ${notesQ && !notes.length ? `<p class="empty">По запросу «${esc(notesQ)}» ничего не нашлось.</p>` : ''}
      ${notes.length ? `<div class="notes">${notes.map((n) => `
        <article class="note" data-id="${esc(n.id)}" data-cover="${covers.get(n.id)}">
          <button class="note-open" data-act="open-note">
            <h3>${esc(n.title || 'Без названия')}</h3>
            <p class="${isVault() ? 'veiled' : ''}">${esc(F().mdToText(n.body).slice(0, 240))}</p>
          </button>
          <footer><span>${ago(n.updatedAt)}</span>${n.files && n.files.length ? `<span class="n-files" title="Файлы">${icon('clip', 13)}${n.files.length}</span>` : ''}
            <button class="icon-btn" data-act="copy-note" aria-label="Скопировать текст" title="Скопировать текст">${icon('copy', 16)}</button>
          </footer>
        </article>`).join('')}</div>`
        : notesQ ? '' : `<p class="empty">${isVault() ? 'В сейфе пока пусто. Заметки отсюда уходят на GitHub только в зашифрованном виде.' : 'Заметок пока нет. Сюда удобно класть то, что не является задачей: ссылки, черновики, договорённости.'}</p>`}`;
  }

  // ---------- календарь ----------
  function calendarView(doc) {
    const y = calMonth.getFullYear(), m = calMonth.getMonth();
    // Прошлый месяц приглушается, текущий выделяется, будущий обычный (см. styles.css, .cal-past/.cal-now).
    const nowIdx = new Date().getFullYear() * 12 + new Date().getMonth();
    const monthState = y * 12 + m < nowIdx ? 'past' : y * 12 + m === nowIdx ? 'now' : 'future';
    const first = new Date(y, m, 1);
    const offset = (first.getDay() + 6) % 7;
    const allLists = listsOf(doc);
    const listDate = Object.fromEntries(allLists.map((l) => [l.id, l.date || '']));
    const listsByDay = {};
    allLists.filter((l) => l.date).forEach((l) => { (listsByDay[l.date] = listsByDay[l.date] || []).push(l); });
    // Отдельные задачи со своим сроком. Если срок совпадает с датой списка, задача уже видна в нём.
    const open = tasksOf(doc).filter((t) => !t.done && t.due && listDate[t.listId] !== t.due);
    const byDay = {};
    open.forEach((t) => { (byDay[t.due] = byDay[t.due] || []).push(t); });
    const td = today();
    const offList = MS.days.listDays(doc);
    const offs = Object.fromEntries(offList.map((d) => [d.date, d.label]));
    let cells = '';
    for (let n = 0; n < 42; n++) {
      const d = new Date(y, m, 1 - offset + n);
      const s = dstr(d);
      const chips = [
        ...(listsByDay[s] || []).map((l) => {
          const left = openIn(doc, l.id).length;
          return `<span class="ev lst ${left ? '' : 'clear'} ${s < td && left ? 'late' : ''}" draggable="true" data-evlist="${esc(l.id)}"><span>${esc(l.name)}</span>${left ? `<b>${left}</b>` : ''}</span>`;
        }),
        ...(byDay[s] || []).map((t) => `<span class="ev ${s < td ? 'late' : ''}" draggable="true" data-ev="${esc(t.id)}">${esc(t.title)}</span>`),
      ];
      cells += `
        <div class="cell ${d.getMonth() !== m ? 'out' : ''} ${s === td ? 'today' : ''} ${s === calDay ? 'sel' : ''} ${offs[s] ? 'off' : ''}" data-day="${s}" tabindex="0" role="button" aria-label="${longDay(d)}${offs[s] ? ', нерабочий день' : ''}">
          <span class="num">${d.getDate()}</span>
          ${chips.slice(0, 3).join('')}
          ${chips.length > 3 ? `<span class="more">ещё ${chips.length - 3}</span>` : ''}
        </div>`;
    }
    const dayLists = listsByDay[calDay] || [];
    const dayTasks = (byDay[calDay] || []).sort((a, b) => (a.order || 0) - (b.order || 0));
    const lists = Object.fromEntries(allLists.map((l) => [l.id, l.name]));
    return `
      <div class="cal-head cal-${monthState}">
        <h2>${calMonth.toLocaleDateString('ru', { month: 'long' })} ${calMonth.getFullYear()}</h2>
        <div class="cal-nav">
          <button class="icon-btn" data-act="cal-prev" aria-label="Предыдущий месяц">${icon('left')}</button>
          <button class="btn" data-act="cal-today">Сегодня</button>
          <button class="icon-btn" data-act="cal-next" aria-label="Следующий месяц">${icon('right')}</button>
        </div>
      </div>
      <div class="cal-week">${['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'].map((d) => `<span>${d}</span>`).join('')}</div>
      <div class="cal-grid cal-${monthState}">${cells}</div>
      <section class="offdays">
        <header class="list-head"><h3>Нерабочие дни</h3><span class="count">${offList.length || ''}</span></header>
        <div class="off-actions">
          <button class="btn" data-act="off-toggle" data-day="${calDay}">${offs[calDay] ? 'Убрать выход: ' : 'Отметить выходным: '}${esc(calDay.split('-').reverse().join('.'))}</button>
          <button class="btn" data-act="ics">${icon('copy', 16)} Скачать календарь (.ics)</button>
        </div>
        <form class="off-import" data-off-import>
          <textarea name="text" rows="3" placeholder="15.10.2027 выход&#10;16.10.2027 выход" aria-label="Список дней: одна дата в строке"></textarea>
          <button class="btn primary">Импортировать</button>
        </form>
        ${offList.length ? `<ul class="tasks">${offList.map((d) => `
          <li class="task"><div class="t-main"><span class="t-title">${esc(d.date.split('-').reverse().join('.'))} — ${esc(d.label)}</span></div>
            <button class="icon-btn" data-act="off-del" data-day="${esc(d.date)}" aria-label="Убрать день">${icon('x', 14)}</button></li>`).join('')}</ul>`
          : '<p class="hint">Отмеченных дней пока нет. Отметь день в календаре или вставь список вида «15.10.2027 выход».</p>'}
      </section>
      <h2 class="day-title">${longDay(parseD(calDay))}</h2>
      ${dayLists.map((l) => listSection(doc, l, allLists.length > 1)).join('')}
      ${dayTasks.length ? `
      <section class="list">
        <header class="list-head"><h3>Со сроком на этот день</h3><span class="count">${dayTasks.length}</span></header>
        <ul class="tasks">${dayTasks.map((t) => taskRow(t, { plain: true, list: lists[t.listId] })).join('')}</ul>
      </section>` : ''}
      ${dayLists.length ? `<button class="ghost" data-act="add-day-list">${icon('plus', 16)} Ещё один список на этот день</button>` : `
      <section class="list">
        <form class="add solo" data-add-day="${calDay}">
          <span class="add-plus">${icon('plus', 16)}</span>
          <input name="title" placeholder="Первая задача на этот день: список создастся сам" autocomplete="off" aria-label="Первая задача на этот день">
        </form>
      </section>`}`;
  }

  // ---------- сделано ----------
  // Отчёт «Сделано» можно сузить до одного списка или тега (отчёт по проекту). raw — без этого фильтра.
  let jList = '', jTag = '';
  const taskTags = (t) => F().tagsOf(t.title + ' ' + (t.note || ''));
  function doneTasks(doc, raw) {
    const from = period === 'week' ? Date.now() - 7 * 864e5 : period === 'month' ? Date.now() - 30 * 864e5 : 0;
    const list = jList && doc.items[jList] && !doc.items[jList].deleted ? jList : '';
    return tasksOf(doc).filter((t) => t.done && (t.doneAt || 0) >= from
      && (raw || ((!list || t.listId === list) && (!jTag || taskTags(t).some((x) => x === jTag || x.startsWith(jTag + '/'))))))
      .sort((a, b) => b.doneAt - a.doneAt);
  }
  function groupByDay(tasks) {
    const g = new Map();
    tasks.forEach((t) => { const k = dstr(new Date(t.doneAt)); if (!g.has(k)) g.set(k, []); g.get(k).push(t); });
    return g;
  }
  const PERIODS = [['week', '7 дней'], ['month', '30 дней'], ['all', 'Всё время']];
  // Переключатель раздела «Итоги»: «7 дней», «30 дней», «Всё время» — сделанное по дням (journal), «Год» — итоги года (year).
  const sumTabs = () => {
    const btn = (on, attrs, n) => `<button type="button" class="${on ? 'on' : ''}" ${attrs} aria-pressed="${on}">${n}</button>`;
    const p = PERIODS.map(([id, n]) => btn(view !== 'year' && period === id, `data-period="${id}"`, n));
    p.splice(2, 0, btn(view === 'year', 'data-act="open-year"', 'Год'));
    return `<div class="seg sum-tabs" role="group" aria-label="Период итогов">${p.join('')}</div>`;
  };

  function journalView(doc) {
    const tasks = doneTasks(doc);
    const lists = Object.fromEntries(listsOf(doc).map((l) => [l.id, l.name]));
    // Фильтры показываем, только когда есть из чего выбрать: списков больше одного, у сделанных есть теги.
    const usedLists = [...new Set(doneTasks(doc, true).map((t) => t.listId))].filter((id) => lists[id]);
    // Вложенный тег даёт и родителя: #сайт/вёрстка → #сайт и #сайт/вёрстка.
    const usedTags = [...new Set(doneTasks(doc, true).flatMap(taskTags).flatMap((g) => g.split('/').map((_, i, a) => a.slice(0, i + 1).join('/'))))].sort((a, b) => a.localeCompare(b, 'ru'));
    const filters = `
        ${usedLists.length > 1 || jList ? `<select id="j-list" class="tpl-select" aria-label="Отчёт по списку"><option value="">Все списки</option>${usedLists.map((id) => `<option value="${esc(id)}" ${jList === id ? 'selected' : ''}>${esc(lists[id])}</option>`).join('')}</select>` : ''}
        ${usedTags.length || jTag ? `<select id="j-tag" class="tpl-select" aria-label="Отчёт по тегу"><option value="">Все теги</option>${usedTags.map((g) => `<option value="${esc(g)}" ${jTag === g ? 'selected' : ''}>#${esc(g)}</option>`).join('')}</select>` : ''}`;
    const days = period === 'week' ? 7 : period === 'month' ? 30 : 3650;
    const spent = MS.time.totalSince(S.spaces(), days).filter((r) => r.minutes > 0);
    // Записи времени этой работы за период: нажатие открывает правку; «+ Время» — добавить вручную.
    const log = isVault() ? [] : MS.time.entries(doc, days);
    const taskTitle = (id) => (id && doc.items[id] && !doc.items[id].deleted ? doc.items[id].title : '');
    const timeHtml = isVault() || (hidden('timer') && !spent.length) ? '' : `<section class="timebox">
        <header class="tb-head"><h3>Время за период</h3><button type="button" class="btn" data-act="time-add">${icon('plus', 15)} Время</button></header>
        ${spent.length ? spent.map((r) => `<div class="hist-row"><span>${esc(r.name)}</span><span>${MS.time.fmt(r.minutes)}</span></div>`).join('') : '<p class="hint">За этот период время не учтено.</p>'}
        ${log.length ? `<details class="time-log"><summary>Записи «${esc(doc.name)}»: ${log.length}</summary><ul>${log.slice(0, 300).map((it) => `
          <li><button type="button" class="time-entry" data-act="time-edit" data-time-id="${esc(it.id)}" aria-label="${esc(dueLabel(it.date))}, ${esc(taskTitle(it.task) || it.note || 'без задачи')}, ${MS.time.fmt(it.minutes)}. Изменить">
            <span class="te-date">${esc(dueLabel(it.date))}</span><span class="te-what">${esc(taskTitle(it.task) || it.note || 'Без задачи')}</span><span class="te-min">${MS.time.fmt(it.minutes)}</span>
          </button></li>`).join('')}</ul></details>` : ''}
      </section>`;
    return `
      <div class="row-actions">
        ${sumTabs()}
        ${filters}
        <span class="report-btns">
          <button class="btn" data-act="copy-report" ${tasks.length ? '' : 'disabled'}>${icon('copy', 16)} Скопировать отчёт</button>
          <button class="btn" data-act="save-report" ${tasks.length ? '' : 'disabled'}>Скачать .md</button>
        </span>
      </div>
      ${timeHtml}
      ${tasks.length ? [...groupByDay(tasks)].map(([day, items]) => `
        <section class="list">
          <header class="list-head"><h3>${longDay(parseD(day))}</h3><span class="count">${items.length}</span></header>
          <ul class="tasks">${items.map((t) => taskRow(t, { plain: true, list: lists[t.listId] })).join('')}</ul>
        </section>`).join('')
        : `<p class="empty">${jList || jTag ? 'По этому списку или тегу за период ничего не сделано.' : 'За этот период ничего не отмечено. Выполненные задачи попадают сюда с датой, и из них собирается отчёт.'}</p>`}`;
  }

  function reportMd(doc) {
    const lists = Object.fromEntries(listsOf(doc).map((l) => [l.id, l.name]));
    const name = PERIODS.find((p) => p[0] === period)[1].toLowerCase();
    const scope = [jList && lists[jList] ? `«${lists[jList]}»` : '', jTag ? `#${jTag}` : ''].filter(Boolean).join(' ');
    let md = `# Сделано: ${doc.name}${scope ? ' — ' + scope : ''} (${name})\n`;
    for (const [day, items] of groupByDay(doneTasks(doc))) {
      md += `\n## ${longDay(parseD(day))}\n`;
      items.forEach((t) => { md += `- ${t.title}${lists[t.listId] ? ` (${lists[t.listId]})` : ''}\n`; });
    }
    return md;
  }

  // ---------- общие спейсы (этап 12) ----------
  const SH$ = () => MS.shared;
  // Спейсы, куда можно писать: общий спейс только для чтения в выборе «куда перенести» и «куда сохранить» не стоит.
  const writableSpaces = () => S.spaces().filter((d) => !SH$().readonly(d.id));
  const RO_MSG = 'Этот спейс только для чтения: правка не сохранена';
  let roAt = 0;
  MS.onReadonly = () => { roAt = Date.now(); toast(RO_MSG); };
  function spaceTag(d) {
    if (!SH$().isShared(d.id)) return '';
    const ro = SH$().readonly(d.id), t = ro ? 'Общий спейс, только чтение' : 'Общий спейс';
    return `<span class="space-tag" role="img" aria-label="${t}" title="${t}">${icon(ro ? 'eye' : 'users', 13)}</span>`;
  }
  // Автор последней правки записи в общем спейсе.
  function authorHtml(doc, it) {
    if (!doc || !it || !it.au || !SH$().isShared(doc.id)) return '';
    const when = new Date(it.updatedAt || 0).toLocaleString('ru-RU', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
    return `<p class="au-line">${icon('users', 14)}<span>Последняя правка: <b>${esc(it.au)}</b>, ${esc(when)}</span></p>`;
  }
  function sharedListHtml() {
    const groups = [...SH$().byRepo()];
    if (!groups.length) return '';
    return `<ul class="sh-list">${groups.map(([repo, ids]) => {
      const st = SH$().stateOf(repo);
      const role = st.err ? `<span class="sh-err">${esc(st.err)}</span>` : st.checked ? (st.ro ? 'только чтение' : 'правка') : 'ещё не проверен';
      return `<li><div class="sh-repo"><code>${esc(repo)}</code><span class="sh-role">${role}${st.login && !st.err ? ` · вы — ${esc(st.login)}` : ''}</span></div>
        ${ids.map((id) => { const d = S.doc(id); return `<div class="sh-space"><span class="dot" style="--c:${esc(d ? d.color : MS.COLORS[0])}"></span><span class="grow">${esc(d ? d.name : 'Ждёт синхронизации')}</span>
          <button type="button" class="btn sh-btn" data-sh-leave="${esc(id)}">Отключить</button></div>`; }).join('')}</li>`;
    }).join('')}</ul>`;
  }
  function sharedSettingsHtml() {
    return `
      <h3>Общие спейсы</h3>
      <p class="hint">Общий спейс лежит в отдельном приватном репозитории — обычно в организации GitHub, куда вы приглашаете участников. Каждый подключает его своим токеном (fine-grained, владелец — организация, доступ — этот репозиторий): с правом Contents: Read and write — правит, с правом только Read — видит, но не меняет. Кто последним менял запись, видно в её окне. Файлы записей общего спейса лежат в его репозитории.</p>
      <div id="sh-list">${sharedListHtml()}</div>
      <form id="sh-form" class="fields sh-form">
        <label>Репозиторий<input name="repo" placeholder="организация/репозиторий" autocomplete="off" spellcheck="false" required></label>
        <label>Токен<input name="token" type="password" placeholder="Пусто — токен синхронизации" autocomplete="off"></label>
        <div class="sh-actions"><button class="btn" id="sh-check">Проверить доступ</button></div>
      </form>
      <div id="sh-found" aria-live="polite"></div>`;
  }
  function bindSharedSettings(sh) {
    const form = $('#sh-form', sh), found = $('#sh-found', sh);
    let info = null;
    const refresh = () => { $('#sh-list', sh).innerHTML = sharedListHtml(); };
    const paintFound = () => {
      if (!info) { found.innerHTML = ''; return; }
      const bound = SH$().bindings();
      const mine = S.spaces().filter((d) => !SH$().isShared(d.id));
      found.innerHTML = `<p class="sh-status">${icon('done', 15)}<span>Доступ: ${info.ro ? 'только чтение' : 'правка'}${info.login ? ` · вы — ${esc(info.login)}` : ''}</span></p>
        ${info.spaces.length ? `<ul class="sh-found">${info.spaces.map((s) => `<li class="sh-space"><span class="dot" style="--c:${esc(s.color)}"></span><span class="grow">${esc(s.name)}</span>
          ${bound.get(s.id) === info.repo ? '<span class="sh-role">подключён</span>' : `<button type="button" class="btn primary sh-btn" data-sh-join="${esc(s.id)}">Подключить</button>`}</li>`).join('')}</ul>`
          : `<p class="hint">В репозитории пока нет спейсов.${info.ro ? ' Записать в него свой спейс нельзя: у токена только чтение.' : ''}</p>`}
        ${!info.ro && mine.length ? `<div class="move-row sh-share"><label>Сделать общим свой спейс<select id="sh-mine">${mine.map((d) => `<option value="${esc(d.id)}">${esc(d.name)}</option>`).join('')}</select></label>
          <button type="button" class="btn" id="sh-share">Перенести в репозиторий</button></div>` : ''}`;
    };
    const after = (msg) => {
      refresh(); paintFound(); render(); toast(msg);
      MS.sync.now().then(() => { refresh(); paintFound(); });
    };
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const btn = $('#sh-check', sh);
      btn.disabled = true; info = null;
      found.innerHTML = '<p class="hint">Проверяю доступ…</p>';
      try { info = await SH$().inspect(form.elements.repo.value, form.elements.token.value); form.elements.repo.value = info.repo; paintFound(); }
      catch (err) { found.innerHTML = `<p class="sh-err">${esc(err.message || 'Не удалось проверить')}</p>`; }
      finally { btn.disabled = false; }
    });
    sh.addEventListener('click', (e) => {
      const j = e.target.closest('[data-sh-join]'), l = e.target.closest('[data-sh-leave]');
      if (j && info) {
        try { SH$().join(info, [j.dataset.shJoin]); after('Спейс подключён'); } catch (err) { toast(err.message); }
      } else if (l) {
        const d = S.doc(l.dataset.shLeave);
        if (!confirm(`Отключить общий спейс «${d ? d.name : ''}» на всех ваших устройствах? У остальных участников он останется.`)) return;
        SH$().leave(l.dataset.shLeave);
        refresh(); paintFound(); render(); toast('Общий спейс отключён');
      } else if (e.target.closest('#sh-share') && info) {
        const id = $('#sh-mine', sh).value, d = S.doc(id);
        if (!confirm(`Спейс «${d.name}» переедет в репозиторий ${info.repo} и станет общим: его увидят все, у кого есть доступ к репозиторию. Продолжить?`)) return;
        try { SH$().share(info, id); after(`«${d.name}» теперь общий`); } catch (err) { toast(err.message); }
      }
    });
  }

  // ---------- «Поделиться» на телефоне (этап 11) ----------
  // Установленный MSync стоит в списке «Поделиться» (share_target в manifest.webmanifest): страница
  // открывается с ?title=&text=&url=. Показываем окно «Сохранить в MSync»: ссылка, задача или заметка, спейс.
  function inboxSheet(got) {
    const e0 = MS.inbox.clean({ v: 1, kind: 'note', ...got }) || { title: got.title || '', text: got.text || '', url: '' };
    let kind = e0.url ? 'link' : 'note';
    const sp = MS.inbox.space(), spaces = writableSpaces();
    openSheet(`
      <h2>Сохранить в MSync</h2>
      <div class="seg in-kinds" role="radiogroup" aria-label="Что сохранить" id="in-kinds"></div>
      <div class="fields in-fields">
        <label>Название<input id="in-title" value="${esc(e0.title)}" maxlength="300" autocomplete="off"></label>
        <label>Адрес<input id="in-url" value="${esc(e0.url)}" maxlength="2000" inputmode="url" autocomplete="off" spellcheck="false"></label>
        <label>Текст<textarea id="in-text" rows="4" maxlength="20000">${esc(e0.text)}</textarea></label>
        <label>Спейс<select id="in-space">${spaces.map((d) => `<option value="${esc(d.id)}" ${sp && d.id === sp.id ? 'selected' : ''}>${esc(d.name)}</option>`).join('')}</select></label>
      </div>
      <div class="sheet-foot"><button type="button" class="btn primary" id="in-save">Сохранить</button><span class="grow"></span><button type="button" class="btn" data-close>Отмена</button></div>`,
    (sh) => {
      const seg = $('#in-kinds', sh);
      const paint = () => { seg.innerHTML = MS.inbox.KINDS.map(([k, n]) => `<button type="button" role="radio" data-in-kind="${k}" aria-checked="${k === kind}" class="${k === kind ? 'on' : ''}">${n}</button>`).join(''); };
      paint();
      seg.addEventListener('click', (e) => { const b = e.target.closest('[data-in-kind]'); if (!b) return; kind = b.dataset.inKind; paint(); $(`[data-in-kind="${kind}"]`, seg).focus(); });
      seg.addEventListener('keydown', (e) => {
        if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
        e.preventDefault();
        const ks = MS.inbox.KINDS.map(([k]) => k), i = ks.indexOf(kind);
        kind = ks[(i + (e.key === 'ArrowRight' ? 1 : ks.length - 1)) % ks.length];
        paint(); $(`[data-in-kind="${kind}"]`, seg).focus();
      });
      $('#in-save', sh).addEventListener('click', () => {
        const spaceId = $('#in-space', sh).value;
        const r = MS.inbox.apply({ v: 1, kind, title: $('#in-title', sh).value, url: $('#in-url', sh).value, text: $('#in-text', sh).value }, '', spaceId);
        if (r.dup) { toast(`Такая ссылка уже есть в «${r.dup.doc.name}»`); return; }
        if (r.error || !r.item) { toast(kind === 'link' ? 'Для ссылки нужен адрес страницы' : 'Нечего сохранять: пустое название и текст'); return; }
        closeSheet();
        MS.cfg.space = r.doc.id; S.saveCfg();
        query = '';
        if (kind === 'link') { MS.cfg.collType = MS.links.TYPE_ID; S.saveCfg(); view = 'coll'; } else view = kind === 'task' ? 'tasks' : 'notes';
        render();
        toast(`Сохранено в «${r.doc.name}»`);
      });
      $('#in-title', sh).focus();
    });
  }

  // ---------- файлы у задач и заметок (этап 10) ----------
  // Файл шифруется на этом устройстве своим ключом и уходит в выбранное хранилище (GitHub или своё S3).
  // Открыть во вкладке можно только картинки, PDF и текст; остальное скачивается.
  const FL$ = () => MS.files;
  function filesBoxHtml(it, busy) {
    const list = FL$().listOf(it), k = FL$().kind();
    const where = k === 's3' ? 'своё хранилище' : 'репозиторий GitHub';
    const rows = list.map((f) => {
      const view = FL$().viewable(f);
      return `<li data-file="${esc(f.id)}">
          <button type="button" class="file-open" data-file-open title="${view ? 'Открыть во вкладке' : 'Скачать'}">${icon(view ? 'external' : 'download', 15)}<span class="file-name">${esc(f.name)}</span></button>
          <span class="file-size">${FL$().size(f.size)}</span>
          ${view ? `<button type="button" class="icon-btn" data-file-save aria-label="Скачать «${esc(f.name)}»" title="Скачать">${icon('download', 15)}</button>` : ''}
          <button type="button" class="icon-btn" data-file-del aria-label="Убрать «${esc(f.name)}»" title="Убрать">${icon('x', 15)}</button></li>`;
    }).join('') + busy.map((n) => `<li class="file-busy" aria-live="polite"><span class="file-name">${esc(n)}</span><span class="file-size">шифруется и загружается…</span></li>`).join('');
    return `<header class="files-head"><h3>Файлы${list.length ? ` <span class="count">${list.length}</span>` : ''}</h3>
        ${FL$().ready() ? `<label class="btn file-add">${icon('clip', 15)} Прикрепить<input type="file" multiple hidden data-files-input></label>` : ''}</header>
      ${rows ? `<ul class="file-list">${rows}</ul>` : `<p class="hint files-hint">${FL$().ready()
        ? `Перетащите файлы сюда или нажмите «Прикрепить». Файл шифруется на этом устройстве и уходит в ${where}, до ${FL$().MAX[k] / 1048576} МБ.`
        : 'Для файлов нужна синхронизация с GitHub или своё хранилище: Настройки → «Файлы».'}</p>`}`;
  }
  // get — свежая запись, own — объект открытого окна: его сохранение не должно стереть новые файлы.
  function bindFilesBox(box, get, own) {
    if (!box) return;
    const docId = MS.cfg.space, id = get().id, busy = [];
    const D = () => S.doc(docId);
    const syncOwn = () => { const it = D().items[id]; if (own && it && it !== own) { if (it.files) own.files = it.files; else delete own.files; } };
    const paint = () => { const it = D().items[id] || get(); box.innerHTML = filesBoxHtml(it, busy); };
    paint();
    const upload = async (list) => {
      let n = 0;
      for (const f of list) {
        busy.push(f.name); paint();
        try { await FL$().attach(D(), id, f); n++; syncOwn(); } catch (e) { toast(e.message || 'Не удалось прикрепить файл'); }
        busy.splice(busy.indexOf(f.name), 1);
        if (box.isConnected) paint();
        panelLive();
      }
      if (n) toast(n === 1 ? 'Файл прикреплён' : `Прикреплено файлов: ${n}`);
    };
    box.addEventListener('change', (e) => {
      const i = e.target.closest('[data-files-input]');
      if (!i) return;
      const l = [...i.files];
      i.value = '';
      if (l.length) upload(l);
    });
    const hasFiles = (e) => e.dataTransfer && [...(e.dataTransfer.types || [])].includes('Files');
    box.addEventListener('dragover', (e) => { if (hasFiles(e) && FL$().ready()) { e.preventDefault(); box.classList.add('drop'); } });
    box.addEventListener('dragleave', (e) => { if (!box.contains(e.relatedTarget)) box.classList.remove('drop'); });
    box.addEventListener('drop', (e) => {
      box.classList.remove('drop');
      if (!hasFiles(e) || !e.dataTransfer.files.length || !FL$().ready()) return;
      e.preventDefault();
      upload([...e.dataTransfer.files]);
    });
    box.addEventListener('click', async (e) => {
      const li = e.target.closest('li[data-file]');
      if (!li) return;
      const f = FL$().listOf(D().items[id]).find((x) => x.id === li.dataset.file);
      if (!f) return;
      if (e.target.closest('[data-file-del]')) {
        const ent = FL$().detach(D(), id, f.id);
        if (!ent) return;
        syncOwn(); paint(); panelLive();
        const b = $('.file-add', box);
        if (b) b.focus();
        let undone = false;
        toast(`Файл «${clip(f.name)}» убран`, () => { undone = true; FL$().reattach(D(), id, ent); syncOwn(); if (box.isConnected) paint(); panelLive(); });
        // Из хранилища файл удаляется, когда отменить уже нельзя (и если на него не ссылается другая запись).
        setTimeout(() => { if (!undone) FL$().purge(ent).catch(() => {}); }, 7000);
        return;
      }
      const openIt = e.target.closest('[data-file-open]'), saveIt = e.target.closest('[data-file-save]');
      if (!openIt && !saveIt) return;
      const asTab = !!openIt && FL$().viewable(f);
      // Вкладку открываем сразу по нажатию: после ожидания браузер счёл бы её всплывающим окном.
      const win = asTab ? window.open('', '_blank') : null;
      li.classList.add('loading');
      try {
        const bytes = await FL$().bytes(f);
        const url = URL.createObjectURL(new Blob([bytes], { type: asTab ? f.type : 'application/octet-stream' }));
        if (win) win.location.href = url;
        else { const a = document.createElement('a'); a.href = url; a.download = f.name; a.click(); }
        setTimeout(() => URL.revokeObjectURL(url), 60000);
      } catch (err) {
        if (win) win.close();
        toast(err.message || 'Не удалось открыть файл');
      } finally { li.classList.remove('loading'); }
    });
  }

  // Настройки → «Файлы»: где хранить, своё хранилище с проверкой, уборка ненужных файлов.
  function filesSettingsHtml() {
    const c = MS.cfg.files || {}, s3 = c.s3 || {}, k = FL$().kind(), wantS3 = c.store === 's3';
    const cors = JSON.stringify([{ AllowedOrigins: [location.origin], AllowedMethods: ['GET', 'PUT', 'DELETE'], AllowedHeaders: ['*'], MaxAgeSeconds: 3600 }], null, 2);
    return `
      <h3>Файлы</h3>
      <p class="hint">Файлы у задач и заметок шифруются на этом устройстве своим ключом: хранилище видит только шифр. В GitHub — до 20 МБ на файл, и удалённые файлы остаются в истории репозитория. Своё хранилище — до 100 МБ: Cloudflare R2, Backblaze B2, Wasabi, Tigris или Storj. Ключи хранилища хранятся в этом браузере, как токен GitHub.</p>
      <div class="seg size-seg" id="fs-seg" role="group" aria-label="Где хранить новые файлы">
        <button type="button" class="${k === 'gh' && !wantS3 ? 'on' : ''}" data-fs-set="gh" aria-pressed="${k === 'gh' && !wantS3}">GitHub</button>
        <button type="button" class="${k === 's3' || wantS3 ? 'on' : ''}" data-fs-set="s3" aria-pressed="${k === 's3' || wantS3}">Своё хранилище</button>
      </div>
      <form id="s3-form" ${k === 's3' || wantS3 ? '' : 'hidden'}>
        <label>Адрес хранилища<input name="endpoint" value="${esc(s3.endpoint || '')}" placeholder="https://<аккаунт>.r2.cloudflarestorage.com" inputmode="url" autocomplete="off" spellcheck="false"></label>
        <label>Бакет<input name="bucket" value="${esc(s3.bucket || '')}" placeholder="msync-files" autocomplete="off" spellcheck="false"></label>
        <label>Регион<input name="region" value="${esc(s3.region || '')}" placeholder="Подставится сам для R2, B2, Wasabi, Tigris, Storj" autocomplete="off" spellcheck="false"></label>
        <label>Access Key ID<input name="keyId" value="${esc(s3.keyId || '')}" autocomplete="off" spellcheck="false"></label>
        <label>Secret Access Key<input name="secret" type="password" value="${esc(s3.secret || '')}" autocomplete="off"></label>
        <details class="s3-cors"><summary>Правило CORS для бакета</summary>
          <p class="hint">Без него браузер не пустит MSync к бакету. Вставьте в настройках CORS бакета:</p>
          <pre class="cors-json">${esc(cors)}</pre>
          <button type="button" class="btn" id="s3-cors-copy">${icon('copy', 15)} Скопировать</button></details>
        <div class="sheet-foot"><button class="btn primary">Проверить и сохранить</button>
          ${FL$().s3cfg() ? '<button type="button" class="btn" id="s3-off">Забыть хранилище</button>' : ''}</div>
        <p class="hint s3-status" id="s3-status" role="status"></p>
      </form>
      <div class="sheet-foot"><button type="button" class="btn" id="fs-orphans">Найти ненужные файлы</button></div>
      <div id="fs-orphans-list" role="status"></div>`;
  }
  function bindFilesSettings(sh) {
    const seg = $('#fs-seg', sh), form = $('#s3-form', sh), status = $('#s3-status', sh);
    if (!seg) return;
    const setSeg = (v) => $$('[data-fs-set]', seg).forEach((b) => { const on = b.dataset.fsSet === v; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
    seg.addEventListener('click', (e) => {
      const b = e.target.closest('[data-fs-set]');
      if (!b) return;
      const v = b.dataset.fsSet;
      MS.cfg.files = { ...(MS.cfg.files || {}), store: v };
      S.saveCfg();
      setSeg(v);
      form.hidden = v !== 's3';
      if (v === 's3' && !FL$().s3cfg()) { status.textContent = 'Заполните поля и нажмите «Проверить и сохранить». Пока хранилище не проверено, файлы идут в GitHub.'; form.elements.endpoint.focus(); }
      else if (v === 's3') status.textContent = 'Новые файлы пойдут в своё хранилище.';
      else status.textContent = '';
      if (v === 'gh') toast('Новые файлы пойдут в GitHub. Старые остаются там, где лежат');
    });
    form.elements.endpoint.addEventListener('change', (e) => {
      const r = MS.s3.guessRegion(e.target.value.trim());
      if (r && !form.elements.region.value.trim()) form.elements.region.value = r;
    });
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const f = form.elements;
      const cfg = { endpoint: f.endpoint.value.trim().replace(/\/+$/, ''), bucket: f.bucket.value.trim(), region: f.region.value.trim(), keyId: f.keyId.value.trim(), secret: f.secret.value.trim() };
      if (!cfg.region) cfg.region = MS.s3.guessRegion(cfg.endpoint) || 'auto';
      const bad = MS.s3.checkEndpoint(cfg.endpoint) || (!/^[a-z0-9][a-z0-9.-]{1,61}[a-z0-9]$/.test(cfg.bucket) ? 'Название бакета: строчные латинские буквы, цифры, точки и дефисы' : '')
        || (!cfg.keyId || !cfg.secret ? 'Нужны оба ключа: Access Key ID и Secret Access Key' : '');
      if (bad) { status.textContent = bad; return; }
      status.textContent = 'Проверяю: кладу, читаю и удаляю маленький файл…';
      const btn = $('.btn.primary', form);
      btn.disabled = true;
      try {
        await FL$().test(cfg);
        MS.cfg.files = { store: 's3', s3: cfg };
        S.saveCfg();
        f.region.value = cfg.region;
        status.textContent = 'Готово: хранилище отвечает. Новые файлы пойдут туда.';
        setSeg('s3');
      } catch (err) {
        status.textContent = err.message || 'Хранилище не ответило';
      } finally { btn.disabled = false; }
    });
    const off = $('#s3-off', sh);
    if (off) off.addEventListener('click', () => {
      if (!confirm('Забыть ключи хранилища на этом устройстве? Файлы в нём останутся, но открыть их здесь будет нельзя, пока не введёте ключи снова.')) return;
      MS.cfg.files = { store: 'gh' };
      S.saveCfg();
      settingsSheet();
    });
    const copy = $('#s3-cors-copy', sh);
    if (copy) copy.addEventListener('click', () => copyText($('.cors-json', sh).textContent));
    $('#fs-orphans', sh).addEventListener('click', async (e) => {
      const out = $('#fs-orphans-list', sh), b = e.currentTarget;
      b.disabled = true;
      out.innerHTML = '<p class="hint">Смотрю хранилища…</p>';
      try {
        const list = await FL$().orphans();
        const total = list.reduce((a, x) => a + x.size, 0);
        out.innerHTML = list.length
          ? `<p class="hint">Файлов без записи: ${list.length}, ${FL$().size(total)}. Это файлы удалённых записей и прерванных загрузок.</p>
            <div class="sheet-foot"><button type="button" class="btn danger" id="fs-orphans-del">Удалить их</button></div>`
          : '<p class="hint">Ненужных файлов нет.</p>';
        const del = $('#fs-orphans-del', out);
        if (del) del.addEventListener('click', async () => {
          if (!confirm(`Удалить ${list.length} ${plural(list.length, 'файл', 'файла', 'файлов')} из хранилища? Вернуть будет нельзя.`)) return;
          del.disabled = true;
          try { const n = await FL$().removeOrphans(list); out.innerHTML = `<p class="hint">Удалено файлов: ${n}.</p>`; } catch (err) { out.innerHTML = `<p class="hint">${esc(err.message)}</p>`; }
        });
      } catch (err) {
        out.innerHTML = `<p class="hint">${esc(err.message || 'Хранилище не ответило')}</p>`;
      } finally { b.disabled = false; }
    });
  }

  // ---------- итоги года (этап 9) ----------
  // Задачи, время, расходы и заметки за календарный год: плитки с изменением к прошлому году, карта
  // активности по дням, столбики по месяцам, категории расходов, спейсы, таблица по месяцам и выгрузка.
  // Шкала карты — один цвет спейса от слабого к сильному; ступени проверены на контраст и различимость
  // для всех цветов спейсов в светлой и тёмной теме (в тёмной сильнее — светлее).
  let yrYear = new Date().getFullYear();
  let yrAll = true;
  const R$ = () => MS.report;
  const yrAllOn = () => yrAll || isVault();
  const yrDocs = () => (yrAllOn() ? S.spaces() : [cur()]);
  const HM = { C: 10, STEP: 13, LX: 26, TY: 16 }; // клетка, шаг сетки, поле подписей дней и месяцев
  const compactM = (n) => {
    const c = M$().currency();
    return n >= 1e6 ? `${(n / 1e6).toLocaleString('ru-RU', { maximumFractionDigits: 1 })} млн ${c}`
      : n >= 1e5 ? `${Math.round(n / 1e3).toLocaleString('ru-RU')} тыс. ${c}` : fmtM(n);
  };
  const hoursOf = (min) => (min >= 600 ? `${Math.floor(min / 60).toLocaleString('ru-RU')} ч` : MS.time.fmt(min));
  const nTasks = (n) => `${n} ${plural(n, 'задача', 'задачи', 'задач')}`;

  function yrTile(label, value, now, before) {
    const d = R$().delta(now, before), py = yrYear - 1;
    const cmp = !now && !before ? '' : d === null ? `в ${py} не было` : d === 0 ? `как в ${py}` : `${d > 0 ? '↑' : '↓'} ${Math.abs(d)}% к ${py}`;
    return `<div class="yr-tile"><span class="yr-tl">${label}</span><strong class="yr-tv">${value}</strong><span class="yr-td">${cmp || '&nbsp;'}</span></div>`;
  }

  function yrHeat(r) {
    const y = r.year, last = y === new Date().getFullYear() ? today() : `${y}-12-31`;
    const off = (new Date(y, 0, 1).getDay() + 6) % 7; // неделя с понедельника
    const max = Math.max(0, ...r.tasks.days.values());
    const lvl = (n) => (!n ? 0 : Math.min(4, Math.ceil((n / max) * 4)));
    const { C, STEP, LX, TY } = HM;
    let cells = '', months = '', weeks = 0;
    for (let i = 0; ; i++) {
      const d = new Date(y, 0, 1 + i), ds = dstr(d);
      if (d.getFullYear() !== y || ds > last) break;
      const k = off + i, w = Math.floor(k / 7), row = k % 7, n = r.tasks.days.get(ds) || 0;
      weeks = w + 1;
      if (d.getDate() === 1) months += `<text x="${LX + w * STEP}" y="10">${R$().MONTHS_SHORT[d.getMonth()]}</text>`;
      cells += `<rect class="h${lvl(n)}" x="${LX + w * STEP}" y="${TY + row * STEP}" width="${C}" height="${C}" rx="2" data-w="${w}" data-r="${row}" data-d="${ds}" data-n="${n}"/>`;
    }
    const W = LX + Math.max(weeks, 1) * STEP, H = TY + 7 * STEP;
    const days = [[0, 'Пн'], [2, 'Ср'], [4, 'Пт']].map(([row, t]) => `<text x="0" y="${TY + row * STEP + C - 1}">${t}</text>`).join('');
    const steps = max ? [1, 2, 3, 4].map((l) => {
      const lo = Math.floor(((l - 1) / 4) * max) + 1, hi = Math.ceil((l / 4) * max);
      return lo > hi ? '' : `<i class="h${l}" title="${lo === hi ? lo : lo + '–' + hi}"></i>`;
    }).join('') : '';
    const t = r.tasks, facts = t.total ? [
      `${t.activeDays} ${plural(t.activeDays, 'день', 'дня', 'дней')} с выполненными задачами`,
      t.streak > 1 ? `подряд до ${t.streak} ${plural(t.streak, 'дня', 'дней', 'дней')}` : '',
      t.bestDay ? `больше всего — ${longDay(parseD(t.bestDay.date))}, ${nTasks(t.bestDay.n)}` : '',
    ].filter(Boolean).join(' · ') : 'Выполненных задач за этот год нет.';
    return `<section class="yr-card yr-act">
        <header class="yr-head"><h3>Выполненные задачи по дням</h3></header>
        <div class="yr-heat-wrap"><svg class="yr-heat" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" tabindex="0" role="img"
          aria-label="Карта активности за ${y} год: ${esc(facts)}. Стрелки переходят по дням.">${months}${days}${cells}</svg></div>
        <div class="yr-foot"><p class="yr-facts">${esc(facts)}</p>
          <span class="yr-legend" aria-hidden="true">Меньше <i class="h0"></i>${steps} Больше</span></div>
      </section>`;
  }

  // Столбики по месяцам: одна шкала, подпись только у самого большого месяца, остальное — при наведении,
  // с клавиатуры (стрелки) и в таблице внизу.
  function yrCols(title, vals, fmtV, short, sum) {
    const max = Math.max(...vals), mi = max ? vals.indexOf(max) : -1;
    return `<section class="yr-card">
        <header class="yr-head"><h3>${title}</h3><span class="yr-sum">${sum}</span></header>
        <div class="yr-cols" role="group" aria-label="${title}">${vals.map((v, i) => {
          const m = `${R$().MONTHS[i]} ${yrYear}`;
          return `<div class="yr-col${i === mi ? ' top' : ''}" tabindex="${i ? -1 : 0}" data-tip-v="${esc(fmtV(v))}" data-tip-l="${m}" aria-label="${m}: ${esc(fmtV(v))}">
            <span class="yr-v">${i === mi ? esc(short(v)) : ''}</span>
            <span class="yr-track"><span class="yr-fill" style="--h:${v && max ? Math.max(2, Math.round((v / max) * 100)) : 0}%"></span></span>
            <span class="yr-m">${R$().MONTHS_SHORT[i]}</span></div>`;
        }).join('')}</div>
      </section>`;
  }

  function yrCats(r) {
    const all = r.money.cats;
    if (!all.length) return '';
    const rows = all.length > 8 ? [...all.slice(0, 7), { cat: 'Остальное', sum: Math.round(all.slice(7).reduce((a, c) => a + c.sum, 0) * 100) / 100, other: true }] : all;
    const top = Math.max(...rows.map((c) => c.sum)) || 1;
    return `<section class="yr-card">
        <header class="yr-head"><h3>Расходы по категориям</h3></header>
        <ul class="yr-meters">${rows.map((c) => `<li><span class="ym-name">${esc(c.cat || 'Без категории')}</span>
          <span class="ym-bar" aria-hidden="true"><span style="--w:${Math.max(1, Math.round((c.sum / top) * 100))}%"></span></span>
          <span class="ym-v">${fmtM(c.sum)}</span></li>`).join('')}</ul>
      </section>`;
  }

  function yrSpaces(r, showTime, showMoney) {
    const rows = r.spaces.filter((s) => s.tasks || s.minutes || s.money);
    if (!yrAllOn() || rows.length < 2) return '';
    return `<section class="yr-card">
        <header class="yr-head"><h3>По спейсам</h3></header>
        <table class="yr-tbl"><thead><tr><th scope="col">Спейс</th><th scope="col">Задачи</th>${showTime ? '<th scope="col">Время</th>' : ''}${showMoney ? '<th scope="col">Расходы</th>' : ''}</tr></thead>
        <tbody>${rows.map((s) => `<tr><th scope="row"><span class="yr-dot" style="--c:${esc(s.color)}"></span>${esc(s.name)}</th><td>${s.tasks}</td>${showTime ? `<td>${s.minutes ? MS.time.fmt(s.minutes) : '—'}</td>` : ''}${showMoney ? `<td>${s.money ? fmtM(s.money) : '—'}</td>` : ''}</tr>`).join('')}</tbody></table>
      </section>`;
  }

  function yrTable(r, showTime, showMoney) {
    const td = (i) => `<td>${r.tasks.months[i]}</td>${showTime ? `<td>${r.time.months[i] ? MS.time.fmt(r.time.months[i]) : '—'}</td>` : ''}${showMoney ? `<td>${r.money.months[i] ? fmtM(r.money.months[i]) : '—'}</td>` : ''}<td>${r.notes.months[i]}</td>`;
    return `<details class="yr-card yr-more"><summary>Таблица по месяцам</summary>
        <table class="yr-tbl"><thead><tr><th scope="col">Месяц</th><th scope="col">Задачи</th>${showTime ? '<th scope="col">Время</th>' : ''}${showMoney ? '<th scope="col">Расходы</th>' : ''}<th scope="col">Заметки</th></tr></thead>
        <tbody>${R$().MONTHS.map((m, i) => `<tr><th scope="row">${m}</th>${td(i)}</tr>`).join('')}</tbody>
        <tfoot><tr><th scope="row">Итого</th><td>${r.tasks.total}</td>${showTime ? `<td>${r.time.total ? MS.time.fmt(r.time.total) : '—'}</td>` : ''}${showMoney ? `<td>${r.money.total ? fmtM(r.money.total) : '—'}</td>` : ''}<td>${r.notes.total}</td></tr></tfoot></table>
      </details>`;
  }

  function yearView() {
    const now = new Date().getFullYear();
    const ys = R$().years(S.spaces());
    const minY = Math.min(ys[0], yrYear), maxY = Math.max(now, ys[ys.length - 1]);
    const r = R$().year(yrDocs(), yrYear), p = R$().year(yrDocs(), yrYear - 1);
    const showTime = !!(r.time.total || p.time.total || !hidden('timer'));
    const showMoney = !!(r.money.total || p.money.total || !hidden('money'));
    const dark = getComputedStyle(document.documentElement).colorScheme === 'dark';
    const doc = cur();
    const scope = isVault() ? '' : `<div class="seg" role="group" aria-label="Чьи итоги">
        <button type="button" class="${yrAll ? 'on' : ''}" data-act="yr-scope" data-scope="all" aria-pressed="${yrAll}">Все спейсы</button>
        <button type="button" class="${yrAll ? '' : 'on'}" data-act="yr-scope" data-scope="space" aria-pressed="${!yrAll}">${esc(doc.name)}</button></div>`;
    const body = R$().empty(r)
      ? `<p class="empty">За ${yrYear} год пока ничего нет. Выполненные задачи, учтённое время, расходы и новые заметки появятся здесь сами.</p>`
      : `${yrHeat(r)}
        <div class="yr-grid">
          ${yrCols('Задачи по месяцам', r.tasks.months, (v) => nTasks(v), String, r.tasks.total ? `всего ${r.tasks.total}` : '')}
          ${showTime && r.time.total ? yrCols('Время по месяцам', r.time.months, (v) => (v ? MS.time.fmt(v) : '0 мин'), (v) => (v >= 60 ? `${Math.round(v / 60)} ч` : `${v} мин`), `всего ${MS.time.fmt(r.time.total)}`) : ''}
          ${showMoney && r.money.total ? yrCols('Расходы по месяцам', r.money.months, (v) => fmtM(v), (v) => (v >= 1e6 ? `${(v / 1e6).toLocaleString('ru-RU', { maximumFractionDigits: 1 })} млн` : v >= 1e3 ? `${Math.round(v / 1e3)} тыс.` : String(Math.round(v))), `всего ${fmtM(r.money.total)}`) : ''}
          ${showMoney ? yrCats(r) : ''}
        </div>
        ${yrSpaces(r, showTime, showMoney)}
        ${yrTable(r, showTime, showMoney)}`;
    return `<div class="row-actions">${sumTabs()}</div>
      <div class="yr${dark ? ' on-dark' : ''}">
        <div class="row-actions yr-bar">
          <div class="yr-years" role="group" aria-label="Год">
            <button type="button" class="icon-btn" data-act="yr-year" data-to="${yrYear - 1}" ${yrYear <= minY ? 'disabled' : ''} aria-label="${yrYear - 1} год">${icon('left', 18)}</button>
            <strong class="yr-y" aria-live="polite">${yrYear}</strong>
            <button type="button" class="icon-btn" data-act="yr-year" data-to="${yrYear + 1}" ${yrYear >= maxY ? 'disabled' : ''} aria-label="${yrYear + 1} год">${icon('right', 18)}</button>
          </div>
          ${scope}
          <span class="grow"></span>
          <span class="report-btns">
            <button type="button" class="btn" data-act="yr-md" ${R$().empty(r) ? 'disabled' : ''}>Скачать .md</button>
            <button type="button" class="btn" data-act="yr-csv" ${R$().empty(r) ? 'disabled' : ''}>CSV</button>
          </span>
        </div>
        <div class="yr-tiles">
          ${yrTile('Задач сделано', r.tasks.total.toLocaleString('ru-RU'), r.tasks.total, p.tasks.total)}
          ${showTime ? yrTile('Время учтено', hoursOf(r.time.total), r.time.total, p.time.total) : ''}
          ${showMoney ? yrTile('Расходы', compactM(r.money.total), r.money.total, p.money.total) : ''}
          ${yrTile('Новых заметок', r.notes.total.toLocaleString('ru-RU'), r.notes.total, p.notes.total)}
        </div>
        ${body}
        <div class="yr-tip" role="tooltip" hidden><strong></strong><span></span></div>
        <p class="yr-live" aria-live="polite"></p>
      </div>`;
  }

  // Подсказка у столбика и клетки карты: при наведении, касании и с клавиатуры. Клетку карты ищем по месту
  // указателя в сетке, поэтому попадать в саму клетку не нужно — хватает зазора вокруг неё.
  function bindYear(c) {
    const root = $('.yr', c);
    if (!root) return;
    const tip = $('.yr-tip', root), live = $('.yr-live', root), heat = $('.yr-heat', root);
    const show = (el, v, l) => {
      tip.firstElementChild.textContent = v;
      tip.lastElementChild.textContent = l;
      tip.hidden = false;
      const rr = root.getBoundingClientRect(), er = el.getBoundingClientRect(), tw = tip.offsetWidth;
      tip.style.left = Math.max(0, Math.min(rr.width - tw, er.left + er.width / 2 - rr.left - tw / 2)) + 'px';
      tip.style.top = (er.top - rr.top - tip.offsetHeight - 6) + 'px';
    };
    const hide = () => { tip.hidden = true; };
    let cell = null;
    const at = (w, r) => (heat ? heat.querySelector(`rect[data-w="${w}"][data-r="${r}"]`) : null);
    const mark = (rc, say) => {
      if (cell) cell.classList.remove('cur');
      cell = rc;
      if (!rc) { hide(); return; }
      rc.classList.add('cur');
      const n = +rc.dataset.n, v = n ? nTasks(n) : 'Ничего не сделано', l = longDay(parseD(rc.dataset.d));
      show(rc, v, l);
      if (say) live.textContent = `${l}: ${v}`;
    };
    root.addEventListener('pointermove', (e) => {
      if (heat && heat.contains(e.target)) {
        const b = heat.getBoundingClientRect();
        const rc = at(Math.floor((e.clientX - b.left - HM.LX + 1.5) / HM.STEP), Math.floor((e.clientY - b.top - HM.TY + 1.5) / HM.STEP));
        if (rc !== cell) mark(rc);
        return;
      }
      if (cell && document.activeElement !== heat) mark(null);
      const t = e.target.closest('[data-tip-v]');
      if (t) show(t, t.dataset.tipV, t.dataset.tipL); else if (!cell) hide();
    });
    root.addEventListener('pointerleave', () => { if (document.activeElement !== heat) mark(null); hide(); });
    root.addEventListener('focusin', (e) => {
      if (e.target === heat) { const all = heat.querySelectorAll('rect'); mark(cell || [...all].reverse().find((x) => +x.dataset.n) || all[all.length - 1], true); return; }
      const t = e.target.closest('[data-tip-v]');
      if (t) show(t, t.dataset.tipV, t.dataset.tipL);
    });
    root.addEventListener('focusout', (e) => { if (e.target === heat) mark(null); else hide(); });
    root.addEventListener('keydown', (e) => {
      const k = e.key, dir = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[k];
      if (e.target === heat && cell && (dir || k === 'Home' || k === 'End')) {
        e.preventDefault(); e.stopPropagation();
        const all = heat.querySelectorAll('rect');
        const next = k === 'Home' ? all[0] : k === 'End' ? all[all.length - 1] : at(+cell.dataset.w + dir[0], +cell.dataset.r + dir[1]);
        if (next) mark(next, true);
        return;
      }
      const col = e.target.closest('.yr-col');
      if (col && (k === 'ArrowLeft' || k === 'ArrowRight' || k === 'Home' || k === 'End')) {
        e.preventDefault(); e.stopPropagation();
        const cols = [...col.parentElement.children], i = cols.indexOf(col);
        const to = cols[k === 'Home' ? 0 : k === 'End' ? cols.length - 1 : Math.max(0, Math.min(cols.length - 1, i + (k === 'ArrowLeft' ? -1 : 1)))];
        col.tabIndex = -1; to.tabIndex = 0; to.focus();
      }
    });
    // Карта шире телефона: показываем последние месяцы, начало года — прокруткой влево.
    const wrap = $('.yr-heat-wrap', root);
    if (wrap) wrap.scrollLeft = wrap.scrollWidth;
  }

  function yrFile(ext) {
    const sc = yrAllOn() ? '' : cur().name;
    return `Итоги ${yrYear}${sc ? ' — ' + sc : ''}.${ext}`;
  }

  // ---------- корзина ----------
  // Удалённые задачи и заметки текущего спейса за 30 дней: вернуть, удалить навсегда, очистить всё.
  function trashView(doc) {
    const rows = F().trashOf(doc);
    return `
      <div class="row-actions">
        <p class="hint trash-hint">Удалённые задачи и заметки лежат здесь ${F().TRASH_DAYS} дней, потом исчезают сами.</p>
        ${rows.length ? '<span class="grow"></span><button type="button" class="btn danger" data-act="trash-empty">Очистить корзину</button>' : ''}
      </div>
      ${rows.length ? `<ul class="trash">${rows.map((it) => `
        <li data-trash="${esc(it.id)}">
          <span class="trash-ico">${icon(it.type === 'note' ? 'note' : it.type === 'record' ? 'table' : 'list', 16)}</span>
          <div class="trash-text"><b>${esc(it.title || F().mdToText(it.body || '').slice(0, 80) || 'Без названия')}</b>
            <small>${it.type === 'note' ? 'Заметка' : it.type === 'record' ? 'Запись' : 'Задача'} · удалено ${ago(it.updatedAt)}</small></div>
          <button type="button" class="btn" data-act="trash-back">Вернуть</button>
          <button type="button" class="icon-btn" data-act="trash-forget" aria-label="Удалить навсегда" title="Удалить навсегда">${icon('trash', 16)}</button>
        </li>`).join('')}</ul>`
        : '<p class="empty">Корзина пуста. Удалённые задачи и заметки появятся здесь, их можно будет вернуть.</p>'}`;
  }

  // ---------- поиск ----------
  function searchView(doc) {
    const q = query.toLowerCase();
    const hit = (s) => (s || '').toLowerCase().includes(q);
    const fx = (it) => (it.fields ? X().fieldsText(it) : ''); // значения своих полей (без секретов)
    const tasks = tasksOf(doc).filter((t) => hit(t.title) || hit(t.note) || (t.subs || []).some((s) => hit(s.t)) || hit(fx(t)));
    const notes = S.items(doc, 'note').filter((n) => hit(n.title) || hit(n.body) || hit(fx(n)));
    const recs = S.items(doc, 'record').filter((r) => hit(r.title) || hit(fx(r)));
    const lists = Object.fromEntries(listsOf(doc).map((l) => [l.id, l.name]));
    if (!tasks.length && !notes.length && !recs.length) return `<p class="empty">По запросу «${esc(query)}» в этом спейсе ничего нет.</p>`;
    return `
      ${tasks.length ? `<section class="list"><header class="list-head"><h3>Задачи</h3><span class="count">${tasks.length}</span></header>
        <ul class="tasks">${tasks.map((t) => taskRow(t, { plain: true, list: lists[t.listId] })).join('')}</ul></section>` : ''}
      ${notes.length ? `<div class="notes">${notes.map((n) => `
        <article class="note" data-id="${esc(n.id)}" data-cover="${coverOf(n.id)}"><button class="note-open" data-act="open-note">
          <h3>${esc(n.title || 'Без названия')}</h3><p>${esc(F().mdToText(n.body).slice(0, 240))}</p></button>
          <footer><span>${ago(n.updatedAt)}</span></footer></article>`).join('')}</div>` : ''}
      ${recs.length ? `<section class="list"><header class="list-head"><h3>Записи</h3><span class="count">${recs.length}</span></header><ul class="recs">${recs.map(recRow).join('')}</ul></section>` : ''}`;
  }

  // ---------- сейф ----------
  // Постер в углу экрана сейфа: показывают только темы, которые его оформили (сейчас «Оушен-драйв»).
  const gatePoster = '<div class="gate-posters" aria-hidden="true"><i class="gp-girl"></i><i class="gp gp-1"></i><i class="gp gp-2"></i></div>';
  function vaultGate() {
    if (!MS.vaultApi.exists()) {
      return gatePoster + `
        <form class="gate" data-gate="create">
          <span class="gate-ico">${icon('lock', 28)}</span>
          <h2>Создайте сейф</h2>
          <p>Записи шифруются на этом устройстве, на GitHub уходит только шифр. Мастер-пароль нигде не хранится и не восстанавливается: забудете его — содержимое сейфа будет потеряно.</p>
          <input type="password" name="p1" aria-label="Мастер-пароль" placeholder="Мастер-пароль: фраза из 4–5 слов" autocomplete="new-password" required minlength="10">
          <input type="password" name="p2" aria-label="Повторите мастер-пароль" placeholder="Повторите мастер-пароль" autocomplete="new-password" required>
          <p class="gate-err" id="gate-err"></p>
          <button class="btn primary big">Создать сейф</button>
        </form>`;
    }
    return gatePoster + `
      <form class="gate" data-gate="unlock">
        <span class="gate-ico">${icon('lock', 28)}</span>
        <h2>Сейф заблокирован</h2>
        <input type="password" name="p1" aria-label="Мастер-пароль" placeholder="Мастер-пароль" autocomplete="current-password" required>
        <p class="gate-err" id="gate-err"></p>
        <button class="btn primary big">Открыть сейф</button>
      </form>`;
  }

  async function submitGate(form) {
    const err = $('#gate-err');
    const btn = $('button', form);
    const p1 = form.elements.p1.value;
    err.textContent = '';
    if (form.dataset.gate === 'create') {
      if (p1.length < 10) { err.textContent = 'Нужно хотя бы 10 символов. Лучше фраза из нескольких слов.'; return; }
      if (p1 !== form.elements.p2.value) { err.textContent = 'Пароли не совпадают.'; return; }
    }
    btn.disabled = true;
    try {
      if (form.dataset.gate === 'create') await MS.vaultApi.create(p1);
      else await MS.vaultApi.unlock(p1);
      armAutoLock();
      render();
      const exp = X().expiring(MS.vault && MS.vault.doc, today(), 14);
      if (exp.length) toast(`Срок: «${itemTitle(exp[0].item)}» — ${exp[0].ex.text}${exp.length > 1 ? `, и ещё ${exp.length - 1}` : ''}. Подробнее — в «Коллекциях»`);
      MS.sync.now();
    } catch (e) {
      btn.disabled = false;
      err.textContent = 'Пароль не подошёл.';
      form.classList.remove('shake');
      void form.offsetWidth;
      form.classList.add('shake');
      form.elements.p1.select();
    }
  }

  async function fixVault(form, otherPass) {
    const err = $('#fix-err', form);
    const btns = [...form.querySelectorAll('button')];
    btns.forEach((b) => { b.disabled = true; });
    try {
      await MS.sync.resolveVault(otherPass);
      toast(otherPass ? 'Сейфы объединены' : 'Сейф записан на GitHub');
      render();
    } catch (e) {
      btns.forEach((b) => { b.disabled = false; });
      if (err) err.textContent = e.message || 'Не получилось';
    }
  }

  let lockTimer = 0;
  const LOCK_MS = 5 * 60 * 1000;
  function armAutoLock() {
    clearTimeout(lockTimer);
    if (MS.vault) lockTimer = setTimeout(lockVault, LOCK_MS);
  }
  function lockVault() {
    if (!MS.vault) return;
    clearTimeout(lockTimer);
    if (clipVal) clearClip(); // сейф закрыт — скопированный из него секрет в буфере не остаётся
    MS.vaultApi.lock(); // последнее состояние дописывается в очередь записи сейфа
    // Открытое окно могло показывать запись сейфа: закрываем и стираем его содержимое из страницы.
    closeSheet();
    clearSheet();
    closePanel();
    render();
  }

  // Вкладка ушла в фон: через минуту сейф закрывается. Минута — чтобы можно было
  // переключиться за паролем или кодом и вернуться. Закрытие страницы закрывает сейф сразу.
  const HIDDEN_LOCK_MS = 60 * 1000;
  let hiddenAt = 0, hiddenTimer = 0;
  function onVisibility() {
    clearTimeout(hiddenTimer);
    if (document.hidden) {
      hiddenAt = Date.now();
      if (MS.vault) hiddenTimer = setTimeout(lockVault, HIDDEN_LOCK_MS);
    } else {
      // Таймеры в фоне браузер может притормозить, поэтому проверяем время и при возвращении.
      if (MS.vault && hiddenAt && Date.now() - hiddenAt >= HIDDEN_LOCK_MS) lockVault();
      hiddenAt = 0;
    }
  }

  // Сейф на GitHub зашифрован другим паролем: предлагаем объединить или записать этот сейф поверх.
  function vaultConflictBanner() {
    return `
      <form class="vault-fix" data-vault-fix>
        <p><strong>Сейф на GitHub зашифрован другим паролем.</strong> Похоже, сейф создали на двух устройствах. Пока это не решено, сейф не синхронизируется.</p>
        <input type="password" name="p1" aria-label="Пароль сейфа на GitHub" placeholder="Пароль сейфа на GitHub" autocomplete="off" required>
        <p class="gate-err" id="fix-err"></p>
        <div class="vault-fix-row">
          <button class="btn primary">Объединить сейфы</button>
          <button type="button" class="btn danger" data-act="vault-overwrite">Записать этот сейф поверх</button>
        </div>
        <p class="hint">Объединение перенесёт записи с GitHub в этот сейф, общий сейф будет под паролем этого устройства.</p>
      </form>`;
  }

  // «Отменить» возвращает запись туда, откуда её удалили, а не в спейс, открытый сейчас.
  // Иначе запись сейфа могла уйти открытым текстом в обычный спейс и на GitHub.
  function undoRemove(spaceId, prev) {
    const d = S.doc(spaceId);
    if (!d || !prev) {
      setTimeout(() => toast(spaceId === MS.VAULT ? 'Сейф закрыт, запись не вернуть' : 'Запись не вернуть'), 0);
      return;
    }
    S.put(d, prev);
    render();
  }

  // ---------- окна ----------
  // Широкий экран (ноутбук и больше): задача и заметка открываются в правой панели рядом со списком,
  // а не во всплывающем окне. Остальные окна (настройки, спейс, «Поделиться») всегда всплывающие.
  const wideMQ = matchMedia('(min-width: 1100px)');
  const panelOpen = () => document.body.classList.contains('panel-open');
  let panelClose = null;
  let panelId = null;
  let liveTimer = 0;
  function openPanel(html, onMount, onClose, id) {
    const p = $('#panel');
    // Другая запись уже открыта: сначала закрываем её как обычно (onClose перерисовывает экран).
    const prev = panelClose; panelClose = null;
    if (prev) prev();
    p.innerHTML = `<button class="icon-btn sheet-x" data-close aria-label="Закрыть панель" title="Закрыть (Esc)">${icon('x', 18)}</button>${html}`;
    p.hidden = false;
    p.scrollTop = 0;
    document.body.classList.add('panel-open');
    panelClose = onClose || null;
    panelId = id || null;
    if (onMount) onMount(p);
    if (!$('#ns-wide', p)) document.body.classList.remove('note-wide');
    panelArtWatch(p);
    markOpenRow();
    const f = $('[autofocus]', p);
    if (f) setTimeout(() => f.focus(), 30);
  }
  function closePanel() {
    if (!panelOpen()) return;
    const p = $('#panel');
    // Фокус был в панели: вернём его на строку открытой записи, чтобы клавиатура не потерялась.
    const hadFocus = p.contains(document.activeElement);
    const was = panelId;
    document.body.classList.remove('panel-open', 'note-wide');
    p.hidden = true;
    p.replaceChildren(); // текст заметки не остаётся в странице
    const fn = panelClose; panelClose = null; panelId = null;
    clearTimeout(liveTimer);
    if (fn) fn();
    markOpenRow();
    if (hadFocus && was) {
      const row = $(`#content [data-id="${CSS.escape(was)}"] :is([data-act="open"], [data-act="open-note"])`);
      if (row) row.focus();
    }
  }
  // Заметка на всё окно приложения: панель (или всплывающее окно на узком экране) занимает всё место справа
  // от боковой панели, список прячется; текст остаётся в удобной для чтения колонке. Esc сначала сворачивает.
  const noteWide = () => document.body.classList.contains('note-wide');
  const noteWideBtn = () => {
    const on = noteWide();
    return `<button type="button" class="icon-btn sheet-wide" id="ns-wide" aria-pressed="${on}" aria-label="${on ? 'Свернуть заметку' : 'Развернуть заметку на всё окно'}" title="${on ? 'Свернуть (Esc)' : 'Развернуть на всё окно'}">${icon(on ? 'shrink' : 'expand', 18)}</button>`;
  };
  function setNoteWide(on) {
    document.body.classList.toggle('note-wide', on);
    const b = $('#ns-wide');
    if (b) b.outerHTML = noteWideBtn();
    const nb = $('#ns-wide');
    if (nb) { nb.addEventListener('click', () => setNoteWide(!noteWide())); nb.focus(); }
    requestAnimationFrame(cornerArt);
  }

  // Правка в панели сразу видна в списке рядом (с короткой задержкой, чтобы не перерисовывать на каждую букву).
  function panelLive() {
    if (!panelOpen()) return;
    clearTimeout(liveTimer);
    liveTimer = setTimeout(() => { if (!document.body.classList.contains('sheet-open')) renderMain(); }, 300);
  }
  // Картинка внизу панели (если тема её рисует) видна, только когда под формой не меньше 220px свободного места.
  // Блок .panel-art забирает всё место под кнопками; его высоту меряем при каждом изменении.
  const panelArtRO = 'ResizeObserver' in window
    ? new ResizeObserver((es) => es.forEach((e) => e.target.classList.toggle('fits', e.contentRect.height >= 220)))
    : null;
  function panelArtWatch(p) {
    if (!panelArtRO) return;
    panelArtRO.disconnect();
    const art = $('.panel-art', p);
    if (art) panelArtRO.observe(art);
  }

  // Строка открытой записи подсвечена, чтобы было видно, что показано справа.
  function markOpenRow() {
    $$('#content .is-open').forEach((el) => el.classList.remove('is-open'));
    if (panelId) $$(`#content [data-id="${CSS.escape(panelId)}"]`).forEach((el) => el.classList.add('is-open'));
    requestAnimationFrame(cornerArt);
  }

  // Картинка в углу раздела (если тема её показывает) прячется, как только на неё наезжает
  // содержимое списка: при длинном списке, прокрутке, открытой панели или узком окне.
  // Первая проверка на новом экране (другой раздел или спейс) — без анимации: картинка, которой здесь нет места,
  // сразу не показывается, а не мелькает и плавно уходит. Плавно — только на том же экране (список дорос, окно сузили).
  let artShown = null;
  function cornerArt() {
    const instant = artShown !== shownView;
    artShown = shownView;
    $$('.corner-art').forEach((el) => cornerArtOne(el, null, instant));
    // Девушка на экране сейфа: прячется, если заходит на форму пароля.
    const g = $('#content .gp-girl'), gate = $('#content .gate');
    if (g && gate) cornerArtOne(g, [gate], instant);
  }
  // Картинка прячется (класс covered), если на неё наезжает содержимое — или если ей не хватает места и она
  // вышла бы заметно мельче общего масштаба темы (--o-want-h — какой она должна быть): крошечная фигура
  // смотрится хуже, чем никакой.
  function cornerArtOne(el, obstacles, instant) {
    // Скрыта сама или внутри скрытого блока (другая тема, узкий экран): нечего проверять.
    if (!el.offsetParent || getComputedStyle(el).display === 'none') return;
    const want = parseFloat(getComputedStyle(el).getPropertyValue('--o-want-h')) || 0;
    const small = want > 0 && el.offsetHeight < want * 0.75;
    // Место фигуры без её сдвига: спрятанная (covered) уезжает на 24px вниз, и если мерить её со сдвигом,
    // то при небольшом перекрытии она «не перекрыта» и снова показывается. Тогда результат зависел бы от того,
    // была ли она спрятана в прошлом разделе. offsetTop и offsetLeft сдвиг (transform) не учитывают.
    const box = el.offsetParent.getBoundingClientRect();
    const left = box.left + el.offsetParent.clientLeft + el.offsetLeft, top = box.top + el.offsetParent.clientTop + el.offsetTop;
    const r = { left, top, right: left + el.offsetWidth, bottom: top + el.offsetHeight };
    // Ряд кнопок «Добавить список» не в счёт: кнопки слева, фигура справа и пропускает клики сквозь себя.
    // Сетка заметок шире самих карточек: считаем по карточкам, а не по всей сетке.
    // Доска — по заголовкам и спискам карточек каждой колонки: низ у колонок разный, а у самой доски есть отступы.
    const hit = (obstacles || [...$('#content').children].filter((c) => !c.matches('.row-actions')))
      .flatMap((c) => (c.matches('.notes') ? [...c.children] : c.matches('.board') ? [...c.querySelectorAll('.list-head, .cards')] : [c])).some((c) => {
      const b = c.getBoundingClientRect();
      return b.width && b.height && b.right > r.left && b.left < r.right && b.bottom > r.top && b.top < r.bottom;
    });
    const covered = hit || small;
    if (covered === el.classList.contains('covered')) return;
    if (instant) el.style.transition = 'none';
    el.classList.toggle('covered', covered);
    if (instant) { void el.offsetWidth; el.style.transition = ''; } // новое состояние применено — анимация снова включена
  }

  let sheetClose = null;
  function openSheet(html, onMount, onClose, opts) {
    if (opts && opts.panel && wideMQ.matches) { openPanel(html, onMount, onClose, opts.panel); return; }
    const sh = $('#sheet');
    sh.innerHTML = `<button class="icon-btn sheet-x" data-close aria-label="Закрыть">${icon('x', 18)}</button>${html}`;
    sheetClose = onClose || null;
    // Запоминаем, откуда открыли, и делаем фон недоступным, пока открыто окно.
    sheetOpener = document.activeElement;
    document.body.classList.add('sheet-open');
    const shell = $('.app'); if (shell) shell.inert = true;
    if (onMount) onMount(sh);
    if (!$('#ns-wide', sh)) document.body.classList.remove('note-wide');
    const f = $('[autofocus]', sh);
    if (f) setTimeout(() => f.focus(), 30);
  }
  let sheetOpener = null;
  let sheetClearTimer = 0;
  // Закрытое окно скрыто стилями, но его HTML остаётся в странице (текст заметок, токен в поле настроек).
  function clearSheet() {
    clearTimeout(sheetClearTimer);
    if (!document.body.classList.contains('sheet-open')) $('#sheet').replaceChildren();
  }
  // Закрывает всплывающее окно, а если его нет — правую панель (так работают Esc, «Готово» и удаление).
  function closeSheet() {
    if (!document.body.classList.contains('sheet-open')) { closePanel(); return; }
    document.body.classList.remove('sheet-open', 'note-wide');
    const shell = $('.app'); if (shell) shell.inert = false;
    const fn = sheetClose;
    sheetClose = null;
    const back = sheetOpener; sheetOpener = null;
    if (fn) fn(); // onClose обычно перерисовывает экран
    clearTimeout(sheetClearTimer);
    sheetClearTimer = setTimeout(clearSheet, 400); // после анимации закрытия
    // Фокус возвращаем туда, откуда открывали. Если перерисовка заменила элемент, ищем новый по его data-атрибуту.
    let target = back && back.isConnected ? back : null;
    if (!target && back) {
      const a = [...back.attributes].find((x) => x.name.startsWith('data-'));
      if (a) target = document.querySelector(`[${a.name}="${CSS.escape(a.value)}"]`);
    }
    if (target && typeof target.focus === 'function') target.focus();
  }

  // Название — одна строка по смыслу, но переносится по ширине панели. Enter не вставляет перевод строки,
  // а завершает правку названия; вставленный текст с переводами строк склеивается в одну строку.
  const oneLine = (v) => v.replace(/\s*\n+\s*/g, ' ');
  function titleEnter(e) {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    e.target.blur();
  }

  function taskSheet(id) {
    const doc = cur();
    const t = doc.items[id];
    if (!t) return;
    const lists = listsOf(doc);
    const save = () => { const d = cur(); if (d && d.items[id] && !d.items[id].deleted) { S.put(d, t); panelLive(); } };
    // Свой тип задачи: выбор появляется, когда есть типы с основой «Задача».
    const tKinds = myTypes({ base: 'task' }), tTy = t.kind ? X().typeById(t.kind) : null;
    if (tTy && !tKinds.some((k) => k.id === tTy.id)) tKinds.push(tTy);
    const subsHtml = () => (t.subs || []).map((s, n) => `
      <li class="sub ${s.d ? 'is-done' : ''}">
        <button class="check small" data-sub="${n}" aria-label="Отметить шаг">${icon('done', 12)}</button>
        <span>${esc(s.t)}</span>
        <button class="icon-btn" data-sub-del="${n}" aria-label="Удалить шаг">${icon('x', 14)}</button>
      </li>`).join('');
    openSheet(`
      <textarea class="sheet-title" id="ts-title" rows="1" aria-label="Название задачи">${esc(t.title)}</textarea>
      <div class="fields ts-fields">
        <label>Срок<input type="date" id="ts-due" value="${esc(t.due || '')}"></label>
        <label>Время<input type="time" id="ts-time" value="${esc(t.time || '')}"></label>
        <label>Список<select id="ts-list">${lists.map((l) => `<option value="${esc(l.id)}" ${l.id === t.listId ? 'selected' : ''}>${esc(l.name)}</option>`).join('')}</select></label>
        <label>Повтор<select id="ts-repeat">${F().REPEATS.map(([v, n]) => `<option value="${v}" ${(t.repeat || '') === v ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
        ${tKinds.length ? `<label>Тип<select id="ts-kind"><option value="">Обычная задача</option>${tKinds.map((k) => `<option value="${esc(k.id)}" ${k.id === t.kind ? 'selected' : ''}>${esc(k.name)}</option>`).join('')}</select></label>` : ''}
      </div>
      <div id="ts-tf">${tTy ? TF.formHtml(tTy, t, fctx(doc, t.id)) : ''}</div>
      <ul class="subs" id="ts-subs">${subsHtml()}</ul>
      <form class="add inline" id="ts-sub-add"><span class="add-plus">${icon('plus', 16)}</span><input name="t" placeholder="Добавить шаг" autocomplete="off" aria-label="Добавить шаг"></form>
      <textarea id="ts-note" rows="4" placeholder="Заметка к задаче">${esc(t.note || '')}</textarea>
      ${F().linksOf(t.note).length ? `<div class="links">${F().linksOf(t.note).map((l) => `<a href="${esc(l)}" target="_blank" rel="noopener">${esc(l)}</a>`).join(' ')}</div>` : ''}
      <section class="rels" id="ts-rels" aria-label="Связи"></section>
      <section class="files" id="ts-files" aria-label="Файлы"></section>
      ${!isVault() && (!hidden('timer') || MS.time.minutesByTask(doc)[t.id]) ? `<div class="ts-timebox" id="ts-timebox">${taskTimeHtml(doc, t)}</div>` : ''}
      ${moveTargets().length ? `<div class="move-row"><label>Перенести в<select id="ts-move">${moveTargets().map(([sid, name]) => `<option value="${esc(sid)}">${esc(name)}</option>`).join('')}</select></label>
        <button class="btn" id="ts-move-go">Перенести</button></div>` : ''}
      ${authorHtml(doc, t)}
      <details class="hist"><summary>История версий</summary><div id="ts-hist">${histHtml(doc, id)}</div></details>
      <div class="sheet-foot">
        <button class="btn danger" id="ts-del">${icon('trash', 16)} Удалить задачу</button>

        ${t.done ? '' : `<button class="btn ${t.plan ? 'on' : ''}" id="ts-plan" aria-pressed="${!!t.plan}">${t.plan ? 'В плане дня' : 'На сегодня'}</button>`}
        <button class="btn ${t.pinned ? 'on' : ''}" id="ts-pin" aria-pressed="${!!t.pinned}">${t.pinned ? 'Открепить' : 'Закрепить'}</button>
        <span class="grow"></span>
        <button class="btn primary" data-close>Готово</button>
      </div>
      <div class="panel-art" aria-hidden="true"></div>`,
    (sh) => {


      bindRelBox($('#ts-rels', sh), () => cur().items[id] || t);
      bindFilesBox($('#ts-files', sh), () => cur().items[id] || t, t);
      const tbox = $('#ts-timebox', sh);
      if (tbox) {
        const paintTT = () => { tbox.innerHTML = taskTimeHtml(cur(), t); };
        tbox.addEventListener('click', (e) => {
          const b = e.target.closest('[data-tt]');
          if (!b) return;
          if (b.dataset.tt === 'play') { playTask(cur(), t.id); paintTT(); return; }
          const f = $('.tt-form', tbox);
          f.hidden = !f.hidden;
          b.setAttribute('aria-expanded', String(!f.hidden));
          if (!f.hidden) f.elements.d.focus();
        });
        tbox.addEventListener('submit', (e) => {
          e.preventDefault();
          const f = e.target.elements;
          const m = MS.time.parseDuration(f.d.value);
          if (!m || m > 1440) { toast(DUR_HELP); f.d.focus(); return; }
          if (!MS.time.addEntry(cur(), { date: f.date.value || today(), minutes: m, task: t.id })) { toast('Проверьте дату'); return; }
          paintTT();
          renderMain();
          toast(`Добавлено: ${MS.time.fmt(m)}`);
        });
      }
      const tk = $('#ts-kind', sh);
      if (tk) tk.addEventListener('change', (e) => {
        if (e.target.value) t.kind = e.target.value; else delete t.kind; // значения полей остаются: вернёте тип — вернутся
        save();
        const ty = X().typeById(t.kind), box = $('#ts-tf', sh);
        box.innerHTML = ty ? TF.formHtml(ty, t, fctx(cur(), t.id)) : '';
        hydrateImgs(box);
      });
      bindFields($('#ts-tf', sh), () => t, save);
      const tmv = $('#ts-move-go', sh);
      if (tmv) tmv.addEventListener('click', () => { if (moveTasksTo([t.id], $('#ts-move', sh).value)) closeSheet(); });
      const pinBtn = $('#ts-pin', sh);
      pinBtn.addEventListener('click', () => {
        pinTask(cur(), id);
        const on = !!(cur().items[id] || t).pinned;
        pinBtn.classList.toggle('on', on); pinBtn.setAttribute('aria-pressed', String(on));
        pinBtn.textContent = on ? 'Открепить' : 'Закрепить';
      });
      const planBtn = $('#ts-plan', sh);
      if (planBtn) planBtn.addEventListener('click', () => {
        F().togglePlan(cur(), t, today());
        planBtn.classList.toggle('on', !!t.plan); planBtn.setAttribute('aria-pressed', String(!!t.plan));
        planBtn.textContent = t.plan ? 'В плане дня' : 'На сегодня';
        panelLive();
      });
      $('#ts-title', sh).addEventListener('input', (e) => { t.title = oneLine(e.target.value).trim() || t.title; save(); });
      $('#ts-title', sh).addEventListener('keydown', titleEnter);
      $('#ts-due', sh).addEventListener('change', (e) => {
        t.due = e.target.value;
        if (!t.due) { t.time = ''; $('#ts-time', sh).value = ''; } // время без даты не имеет смысла
        save();
      });
      $('#ts-time', sh).addEventListener('change', (e) => {
        t.time = e.target.value;
        if (t.time && !t.due) { t.due = today(); $('#ts-due', sh).value = t.due; } // время без даты — сегодня
        save();
      });
      $('#ts-list', sh).addEventListener('change', (e) => { t.listId = e.target.value; save(); });
      $('#ts-note', sh).addEventListener('input', (e) => { t.note = e.target.value; save(); });
      $('#ts-subs', sh).addEventListener('click', (e) => {
        const a = e.target.closest('[data-sub]'), d = e.target.closest('[data-sub-del]');
        if (a) t.subs[+a.dataset.sub].d = !t.subs[+a.dataset.sub].d;
        else if (d) t.subs.splice(+d.dataset.subDel, 1);
        else return;
        save();
        $('#ts-subs', sh).innerHTML = subsHtml();
      });
      $('#ts-sub-add', sh).addEventListener('submit', (e) => {
        e.preventDefault();
        const inp = e.target.elements.t;
        const v = inp.value.trim();
        if (!v) return;
        t.subs = t.subs || [];
        t.subs.push({ t: v, d: false });
        inp.value = '';
        save();
        $('#ts-subs', sh).innerHTML = subsHtml();
      });
      $('#ts-repeat', sh).addEventListener('change', (e) => {
        t.repeat = e.target.value;
        if (t.repeat && !t.due) { t.due = today(); $('#ts-due', sh).value = t.due; } // повтор считается от срока
        save();
      });
      $('#ts-hist', sh).addEventListener('click', (e) => {
        const b = e.target.closest('[data-restore]');
        if (!b) return;
        S.restore(cur(), id, Number(b.dataset.restore));
        toast('Версия возвращена');
        taskSheet(id);
      });
      $('#ts-del', sh).addEventListener('click', () => {
        const from = MS.cfg.space, prev = S.remove(cur(), id);
        closeSheet();
        toast('Задача удалена', () => undoRemove(from, prev));
      });
    }, render, { panel: id });
  }

  // Список версий элемента для окна: последние 20, с кнопкой «Вернуть».
  function histHtml(doc, id) {
    const list = MS.history.list(doc.id, id);
    if (!list.length) return '<p class="hint">Версий пока нет. Они появятся после первых правок.</p>';
    return list.slice(0, 20).map((v) => `
      <div class="hist-row">
        <span>${esc(new Date(v.t).toLocaleString('ru', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }))}
          · ${esc(v.item.title || (v.item.body || '').slice(0, 40) || 'без названия')}</span>
        <button class="btn" data-restore="${Number(v.t) || 0}">Вернуть</button>
      </div>`).join('');
  }

  // Открыть заметку или задачу по id в текущей работе.
  function openItem(id) {
    const it = cur() && cur().items[id];
    if (!it || it.deleted) return;
    if (it.type === 'note') noteSheet(id); else if (it.type === 'record') recordSheet(id); else taskSheet(id);
  }
  // Открыть по названию из [[...]]. Если такой заметки нет, создаём её.
  function openTitle(title) {
    const doc = cur();
    if (!doc) return;
    const found = F().findByTitle(doc, title);
    if (found) { openItem(found.id); return; }
    const n = S.put(doc, { id: MS.uid(), type: 'note', title, body: '', pinned: false });
    noteSheet(n.id);
  }
  function backlinksHtml(doc, n) {
    const refs = F().backlinksOf(doc, n);
    if (!refs.length) return '<p class="hint">На эту заметку пока ничего не ссылается. Чтобы сослаться, напиши [[' + esc(n.title || 'название') + ']] в другой заметке.</p>';
    return `<p class="hint">Ссылаются сюда:</p>` + refs.map((r) => `<button class="chip-btn" data-open-id="${esc(r.id)}">${esc(r.title || (r.body || '').slice(0, 30) || 'без названия')}</button>`).join(' ');
  }

  // Кнопки оформления по группам. Группы разделены тонкой чертой (стили .md-group), чтобы
  // шестнадцать кнопок читались как четыре набора, а не как сплошной ряд значков.
  const MD_TOOLS = [
    ['Текст', [
      ['bold', 'Жирный', 'Ctrl+B', '<b>B</b>'],
      ['italic', 'Курсив', 'Ctrl+I', '<i class="md-i">I</i>'],
      ['strike', 'Зачёркнутый', '', '<s>S</s>'],
      ['mark', 'Маркер', '', '<span class="md-hl">A</span>'],
      ['code', 'Код', '', icon('code', 18)],
    ]],
    ['Заголовки', [
      ['h1', 'Заголовок 1', '', '<span class="md-h">H<small>1</small></span>'],
      ['h2', 'Заголовок 2', '', '<span class="md-h">H<small>2</small></span>'],
      ['h3', 'Заголовок 3', '', '<span class="md-h">H<small>3</small></span>'],
    ]],
    ['Списки', [
      ['ul', 'Маркированный список', 'Tab — вложить пункт', icon('list', 18)],
      ['ol', 'Нумерованный список', 'Tab — вложить пункт', icon('ol', 18)],
      ['check', 'Чек-бокс', '', icon('checklist', 18)],
      ['quote', 'Цитата', '', icon('quote', 18)],
    ]],
    ['Вставка', [
      ['link', 'Ссылка', '', icon('link', 18)],
      ['wiki', 'Ссылка на заметку', '[[название]]', '<span class="md-wiki">[[ ]]</span>'],
      ['table', 'Таблица', 'выделенные строки из Excel станут таблицей', icon('table', 18)],
      ['hr', 'Разделитель', '', icon('hr', 18)],
      ['fence', 'Блок кода', '', icon('codeblock', 18)],
    ]],
  ];
  // Внутри панели фокус по Tab попадает только на одну кнопку, дальше ходят стрелками
  // (как в любой панели инструментов): иначе до текста заметки шестнадцать нажатий Tab.
  const mdToolsHtml = () => '<div class="md-groups">' + MD_TOOLS.map(([g, btns], gi) =>
    `<div class="md-group" role="group" aria-label="${g}">${btns.map(([k, label, hint, face], bi) =>
      `<button type="button" data-md="${k}" aria-label="${label}" title="${label}${hint ? ` (${hint})` : ''}"${hint.startsWith('Ctrl') ? ` aria-keyshortcuts="${hint.replace('Ctrl', 'Control')}"` : ''} tabindex="${gi + bi === 0 ? 0 : -1}">${face}</button>`).join('')}</div>`).join('') + '</div>';

  function noteSheet(id, preset) {
    const doc = cur();
    let n = id ? doc.items[id] : null;
    const fresh = !n;
    if (fresh) n = { id: MS.uid(), type: 'note', title: '', body: '', createdAt: Date.now(), ...(preset || {}) };
    const nKinds = myTypes({ base: 'note' }), nTy = n.kind ? X().typeById(n.kind) : null;
    if (nTy && !nKinds.some((k) => k.id === nTy.id)) nKinds.push(nTy);
    // Существующая заметка открывается на «Читать», новая — сразу на «Править».
    const startRead = !fresh;
    const save = () => { const d = cur(); if (d) { S.put(d, n); panelLive(); } };
    const others = SH$().readonly(MS.cfg.space) ? [] : writableSpaces().filter((d) => d.id !== MS.cfg.space);
    const moveOpts = SH$().readonly(MS.cfg.space) ? '' : [...others.map((d) => `<option value="${esc(d.id)}">${esc(d.name)}</option>`),
      MS.cfg.space !== MS.VAULT ? `<option value="${MS.VAULT}">Сейф</option>` : ''].join('');
    openSheet(`
      ${noteWideBtn()}
      <textarea class="sheet-title" id="ns-title" rows="1" placeholder="Название" ${fresh ? 'autofocus' : ''} aria-label="Название заметки">${esc(n.title)}</textarea>
      ${nKinds.length ? `<div class="note-props"><label class="note-kind">Тип<select id="ns-kind"><option value="">Обычная заметка</option>${nKinds.map((k) => `<option value="${esc(k.id)}" ${k.id === n.kind ? 'selected' : ''}>${esc(k.name)}</option>`).join('')}</select></label>
        <div id="ns-tf">${nTy ? TF.formHtml(nTy, n, fctx(doc, n.id)) : ''}</div></div>` : ''}
      <div class="seg note-mode" role="tablist">
        <button role="tab" class="${startRead ? '' : 'on'}" aria-selected="${!startRead}" data-mode="edit">Править</button><button role="tab" class="${startRead ? 'on' : ''}" aria-selected="${startRead}" data-mode="read">Читать</button>
      </div>
      <div class="md-tools" id="ns-tools" role="toolbar" aria-label="Оформление текста" ${startRead ? 'hidden' : ''}>${mdToolsHtml()}</div>
      <textarea id="ns-body" class="tall" rows="12" ${startRead ? 'hidden' : ''} placeholder="Текст заметки. Можно Markdown: # заголовок, - список, **жирный**, [ссылка](https://...)">${esc(n.body)}</textarea>
      <div class="md-view" id="ns-view" ${startRead ? '' : 'hidden'}></div>
      ${fresh ? '' : `<div class="backlinks" id="ns-back">${backlinksHtml(doc, n)}</div>`}
      ${fresh ? '' : '<section class="rels" id="ns-rels" aria-label="Связи"></section>'}
      ${fresh ? '' : '<section class="files" id="ns-files" aria-label="Файлы"></section>'}
      ${fresh || !moveOpts ? '' : `<div class="move-row"><label>Перенести в<select id="ns-move">${moveOpts}</select></label>
        <button class="btn" id="ns-move-go">Перенести</button></div>`}
      ${fresh ? '' : authorHtml(doc, n)}
      <details class="hist"><summary>История версий</summary><div id="ns-hist">${fresh ? '' : histHtml(doc, n.id)}</div></details>
      <div class="sheet-foot">
        ${fresh ? '' : `<button class="btn danger" id="ns-del">${icon('trash', 16)} Удалить</button>`}
        ${fresh ? '' : `<button class="btn" id="ns-share">${icon('link', 16)} Поделиться</button>`}
        <button class="btn" id="ns-copy">${icon('copy', 16)} Скопировать текст</button>
        <button class="btn" id="ns-md">Скачать .md</button>
        ${MS.cfg.space === MS.VAULT ? '' : `<button class="btn" id="ns-img">Картинка</button><input type="file" id="ns-file" accept="image/*" hidden>`}
        ${fresh ? '' : `<button class="btn ${n.pinned ? 'on' : ''}" id="ns-pin">${n.pinned ? 'Открепить' : 'Закрепить'}</button>`}
        <span class="grow"></span>
        <button class="btn primary" data-close>Готово</button>
      </div>`,
    (sh) => {
      $('#ns-wide', sh).addEventListener('click', () => setNoteWide(!noteWide()));
      if (!fresh) bindRelBox($('#ns-rels', sh), () => cur().items[n.id] || n);
      if (!fresh) bindFilesBox($('#ns-files', sh), () => cur().items[n.id] || n, n);
      const nk = $('#ns-kind', sh);
      if (nk) nk.addEventListener('change', (e) => {
        if (e.target.value) n.kind = e.target.value; else delete n.kind;
        save();
        const ty = X().typeById(n.kind), box = $('#ns-tf', sh);
        box.innerHTML = ty ? TF.formHtml(ty, n, fctx(cur(), n.id)) : '';
        hydrateImgs(box);
      });
      bindFields($('#ns-tf', sh), () => n, save);
      $('#ns-title', sh).addEventListener('input', (e) => { n.title = oneLine(e.target.value); save(); });
      $('#ns-title', sh).addEventListener('keydown', titleEnter);
      $('#ns-body', sh).addEventListener('input', (e) => { n.body = e.target.value; save(); });
      $('#ns-copy', sh).addEventListener('click', () => copyText(n.body));
      const shareBtn = $('#ns-share', sh);
      if (shareBtn) shareBtn.addEventListener('click', () => shareSheet(n));
      $('#ns-md', sh).addEventListener('click', () => download(`${n.title || 'заметка'}.md`, F().noteToMd(n), 'text/markdown'));
      const pinBtn = $('#ns-pin', sh);
      if (pinBtn) pinBtn.addEventListener('click', () => { F().togglePin(cur(), n.id); noteSheet(n.id); });
      $$('[data-mode]', sh).forEach((b) => b.addEventListener('click', () => {
        const read = b.dataset.mode === 'read';
        $$('[data-mode]', sh).forEach((x) => { x.classList.toggle('on', x === b); x.setAttribute('aria-selected', String(x === b)); });
        $('#ns-body', sh).hidden = read;
        $('#ns-tools', sh).hidden = read;
        $('#ns-view', sh).hidden = !read;
        if (read) renderView();
      }));
      // Читать: оглавление сверху, ссылки [[...]] открываются, по оглавлению — переход к разделу.
      function renderView() {
        const body = $('#ns-body', sh).value;
        const heads = F().headingsOf(body);
        const toc = heads.length >= 2
          ? `<nav class="toc" aria-label="Оглавление">${heads.map((h) => `<button class="toc-item l${h.level}" data-toc="${esc(h.id)}">${esc(h.text)}</button>`).join('')}</nav>` : '';
        $('#ns-view', sh).innerHTML = (toc + F().mdToHtml(body)) || '<p class="hint">Пока пусто.</p>';
        // Картинки подгружаются по ссылке img:<id> из репозитория.
        $$('img[data-img]', $('#ns-view', sh)).forEach((img) => {
          MS.images.imageUrl(MS.cfg.space, img.dataset.img).then((u) => {
            if (u) img.src = u; else img.alt = (img.alt || 'картинка') + ' (не загрузилась: проверьте связь)';
          });
        });
      }
      if (startRead) renderView();
      // Панель оформления: ставит разметку Markdown в выделенные строки (сам текст остаётся текстом).
      // Что именно поменять, считает md-edit.js; здесь — только замена в поле.
      const ta = $('#ns-body', sh);
      // Замена одной вставкой через execCommand: Ctrl+Z отменяет оформление целиком, как обычный ввод.
      // Где execCommand не работает, меняем напрямую — без отмены, но с тем же итогом.
      const applyEdit = (ed) => {
        if (!ed) return false;
        ta.focus();
        ta.setSelectionRange(ed.from, ed.to);
        const ok = ed.text ? document.execCommand('insertText', false, ed.text)
          : ed.from === ed.to || document.execCommand('delete');
        if (!ok) ta.setRangeText(ed.text, ed.from, ed.to, 'end');
        ta.setSelectionRange(ed.sel[0], ed.sel[1]);
        n.body = ta.value; save();
        return true;
      };
      const applyMd = (kind) => { ta.focus(); applyEdit(mdEdit(kind, ta.value, ta.selectionStart, ta.selectionEnd)); };
      const tools = $('#ns-tools', sh);
      tools.addEventListener('click', (e) => {
        const b = e.target.closest('[data-md]');
        if (b) applyMd(b.dataset.md);
      });
      // Нажатие мышью не забирает фокус у текста: выделение не мигает, на телефоне не прячется клавиатура.
      tools.addEventListener('mousedown', (e) => { if (e.target.closest('[data-md]')) e.preventDefault(); });
      // Стрелки ходят по кнопкам панели; в порядке Tab стоит одна кнопка — та, на которой были последней.
      tools.addEventListener('keydown', (e) => {
        const btns = $$('[data-md]', tools);
        const i = btns.indexOf(document.activeElement);
        if (i < 0) return;
        const to = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: btns.length - 1 }[e.key];
        if (to === undefined) return;
        e.preventDefault();
        const b = btns[(to + btns.length) % btns.length];
        btns.forEach((x) => { x.tabIndex = x === b ? 0 : -1; });
        b.focus();
      });
      ta.addEventListener('keydown', (e) => {
        if (e.key === 'Tab' && !e.ctrlKey && !e.altKey && !e.metaKey) {
          // Только на пунктах списка; на обычном тексте Tab переводит фокус дальше, как везде.
          if (applyEdit(mdIndent(ta.value, ta.selectionStart, ta.selectionEnd, e.shiftKey))) e.preventDefault();
          return;
        }
        if (!(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey) return;
        // По коду клавиши, чтобы Ctrl+B и Ctrl+I работали и в русской раскладке.
        if (e.code === 'KeyB') { e.preventDefault(); applyMd('bold'); }
        if (e.code === 'KeyI') { e.preventDefault(); applyMd('italic'); }
      });
      const imgBtn = $('#ns-img', sh);
      if (imgBtn) imgBtn.addEventListener('click', () => $('#ns-file', sh).click());
      const fileInput = $('#ns-file', sh);
      if (fileInput) fileInput.addEventListener('change', async (e) => {
        const f = e.target.files[0];
        if (!f) return;
        try {
          toast('Загружаю картинку…');
          const link = await MS.images.addImage(MS.cfg.space, f);
          const ta = $('#ns-body', sh);
          ta.value = (ta.value ? ta.value + '\n\n' : '') + `![картинка](${link})\n`;
          n.body = ta.value; save();
          toast('Картинка добавлена');
          if (!$('#ns-view', sh).hidden) renderView();
        } catch (err) { toast(err.message || 'Картинка не добавлена'); }
        e.target.value = '';
      });
      $('#ns-view', sh).addEventListener('click', (e) => {
        const w = e.target.closest('.wikilink');
        if (w) { e.preventDefault(); openTitle(w.dataset.wiki); return; }
        const t = e.target.closest('[data-toc]');
        if (t) { const el = document.getElementById(t.dataset.toc) || $('#ns-view', sh).querySelector('#' + t.dataset.toc); if (el) el.scrollIntoView({ block: 'start' }); }
      });
      const back = $('#ns-back', sh);
      if (back) back.addEventListener('click', (e) => {
        const b = e.target.closest('[data-open-id]');
        if (b) openItem(b.dataset.openId);
      });
      const mv = $('#ns-move-go', sh);
      if (mv) mv.addEventListener('click', () => {
        const to = $('#ns-move', sh).value;
        const target = to === MS.VAULT ? (MS.vault && MS.vault.doc) : S.doc(to);
        if (!target) { toast('Сначала откройте сейф'); return; }
        const intoVault = to === MS.VAULT && !isVault();
        F().moveItem(cur(), target, n.id);
        closeSheet();
        toast(intoVault ? 'Заметка в сейфе. Её открытые версии в спейсе стёрты' : 'Заметка перенесена');
        render();
      });
      const hist = $('#ns-hist', sh);
      if (hist) hist.addEventListener('click', (e) => {
        const b = e.target.closest('[data-restore]');
        if (!b) return;
        S.restore(cur(), n.id, Number(b.dataset.restore));
        toast('Версия возвращена');
        noteSheet(n.id);
      });
      const del = $('#ns-del', sh);
      if (del) del.addEventListener('click', () => {
        const from = MS.cfg.space, prev = S.remove(cur(), n.id);
        closeSheet();
        toast('Заметка удалена', () => undoRemove(from, prev));
      });
    }, render, { panel: n.id });
  }

  function spaceSheet(id) {
    const doc = id ? MS.data.spaces[id] : null;
    let color = doc ? doc.color : MS.COLORS[S.spaces().length % MS.COLORS.length];
    const shRepo = doc ? SH$().repoOf(doc.id) : '', shRo = !!doc && SH$().readonly(doc.id), shLogin = doc ? SH$().loginOf(doc.id) : '';
    openSheet(`
      <h2>${doc ? (shRepo ? 'Общий спейс' : 'Спейс') : 'Новый спейс'}</h2>
      ${shRepo ? `<p class="hint sp-shared">${icon(shRo ? 'eye' : 'users', 15)}<span>Лежит в репозитории <code>${esc(shRepo)}</code>${shLogin ? `, вы — ${esc(shLogin)}` : ''}. ${shRo ? 'Только чтение: менять его нельзя.' : 'Название и цвет меняются у всех участников.'}</span></p>` : ''}
      <form id="sp-form">
        <input name="name" value="${esc(doc ? doc.name : '')}" placeholder="Название, например «Работа 1»" required ${shRo ? 'disabled' : 'autofocus'} aria-label="Название спейса">
        <div class="swatches" id="sp-colors">${MS.COLORS.map((c) => `<button type="button" class="swatch ${c === color ? 'on' : ''}" data-color="${c}" style="--c:${c}" aria-label="Цвет ${c}" ${shRo ? 'disabled' : ''}></button>`).join('')}</div>
        <div class="sheet-foot">
          ${doc && S.spaces().length > 1 ? (shRepo ? `<button type="button" class="btn danger" id="sp-leave">Отключить общий спейс</button>` : `<button type="button" class="btn danger" id="sp-del">${icon('trash', 16)} Удалить спейс</button>`) : ''}
          <span class="grow"></span>
          ${shRo ? '' : `<button class="btn primary">${doc ? 'Сохранить' : 'Создать спейс'}</button>`}
        </div>
      </form>`,
    (sh) => {
      $('#sp-colors', sh).addEventListener('click', (e) => {
        const b = e.target.closest('[data-color]');
        if (!b) return;
        color = b.dataset.color;
        $$('.swatch', sh).forEach((s) => s.classList.toggle('on', s === b));
      });
      $('#sp-form', sh).addEventListener('submit', (e) => {
        e.preventDefault();
        const name = e.target.elements.name.value.trim();
        if (!name) return;
        if (doc) { doc.name = name; doc.color = color; S.touchDoc(doc); }
        else { MS.cfg.space = S.addSpace(name, color).id; S.saveCfg(); }
        closeSheet();
      });
      const leave = $('#sp-leave', sh);
      if (leave) leave.addEventListener('click', () => {
        if (!confirm(`Отключить общий спейс «${doc.name}» на всех ваших устройствах? У остальных участников он останется.`)) return;
        SH$().leave(doc.id);
        closeSheet();
        render();
        toast('Общий спейс отключён');
      });
      const del = $('#sp-del', sh);
      if (del) del.addEventListener('click', () => {
        const count = tasksOf(doc).length + S.items(doc, 'note').length;
        if (!confirm(`Удалить спейс «${doc.name}» и всё, что в нём (${count} записей)? Отменить это нельзя.`)) return;
        S.removeSpace(doc.id);
        MS.cfg.space = S.spaces()[0].id;
        S.saveCfg();
        closeSheet();
      });
    }, render);
  }

  // Тема: «auto» следует системной, светлая и тёмная фиксируются. Хранится в браузере, не в данных.
  // Превью: фон, поверхность, текст, акцент. Сами цвета тем задаёт styles.css.
  const THEMES = [
    ['auto', 'Как в системе', ['#f2f2f7', '#ffffff', '#1d1d1f', '#3a6cf0']],
    ['rose-dawn', 'Рассвет', ['#faf4ed', '#fffaf3', '#575279', '#286983']],
    ['tokyo-night', 'Токио', ['#1a1b26', '#24283b', '#c0caf5', '#7aa2f7']],
    ['neon', 'Неон', ['#08070f', '#12101f', '#ece9ff', '#ff2d95']],
    ['neon-light', 'Хром', ['#d9d8e5', '#f8f7fc', '#1b1930', '#c4105f']],
    ['material', 'Пастель', ['#efeef4', '#fbfbfe', '#1b1b20', '#4b5bdb']],
    ['material-dark', 'Графит', ['#1e1f24', '#131418', '#e4e2e8', '#b9c3ff']],
    ['apple', 'Стекло', ['#f2f2f7', '#ffffff', '#000000', '#4b5bdb']],
    ['apple-dark', 'Обсидиан', ['#000000', '#1c1c1e', '#ffffff', '#4b5bdb']],
    ['ocean', 'Оушен-драйв', ['#f7a1c4', '#fff0f6', '#3a1238', '#16c7c0']],
  ];
  const readTheme = () => { try { return localStorage.getItem('msync-theme') || 'auto'; } catch { return 'auto'; } };
  // Темы neon* («Неон», «Хром»): строка состояния телефона и рамка окна браузера — под цвет фона темы.
  // В остальных темах возвращаем цвета из index.html.
  function paintThemeColor() {
    const metas = document.querySelectorAll('meta[name="theme-color"]');
    const theme = document.documentElement.dataset.theme;
    clearTimeout(paintTimer);
    // Темы material* и apple*: берём готовый цвет фона страницы (у Material он выводится из цвета спейса
    // и плавно меняется вместе с ним, поэтому — сейчас и ещё раз после перехода).
    if (theme && (theme.startsWith('material') || theme.startsWith('apple'))) {
      const apply = () => {
        const c = cssToHex(getComputedStyle(document.body).backgroundColor);
        metas.forEach((m) => { if (!m.dataset.def) m.dataset.def = m.content; m.content = c; });
      };
      apply();
      paintTimer = setTimeout(apply, 480);
      return;
    }
    if (theme && (theme.startsWith('neon') || theme === 'ocean')) {
      const c = { neon: '#08070f', 'neon-light': '#d9d8e5', ocean: '#c2407e' }[theme] || '#08070f';
      metas.forEach((m) => { if (!m.dataset.def) m.dataset.def = m.content; m.content = c; });
      return;
    }
    metas.forEach((m) => { if (m.dataset.def) m.content = m.dataset.def; });
  }

  let paintTimer = 0;
  // Любой цвет CSS (в том числе oklch) → #rrggbb: так его понимает строка состояния телефона.
  let probe = null;
  function cssToHex(color) {
    if (!probe) { const cv = document.createElement('canvas'); cv.width = cv.height = 1; probe = cv.getContext('2d', { willReadFrequently: true }); }
    probe.clearRect(0, 0, 1, 1);
    probe.fillStyle = '#000';
    probe.fillStyle = color;
    probe.fillRect(0, 0, 1, 1);
    const [r, g, b] = probe.getImageData(0, 0, 1, 1).data;
    return '#' + [r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('');
  }

  function setTheme(id) {
    try { if (id === 'auto') localStorage.removeItem('msync-theme'); else localStorage.setItem('msync-theme', id); } catch { /* без хранилища тема действует до перезагрузки */ }
    if (id === 'auto') delete document.documentElement.dataset.theme;
    else document.documentElement.dataset.theme = id;
    paintThemeColor();
  }

  function backupRows() {
    const list = F().backupList();
    if (!list.length) return '<p class="hint">Копий пока нет. Первая появится в ближайший запуск.</p>';
    return list.map((b) => `<div class="hist-row"><span>${esc(b.date)}</span><button class="btn" data-bk="${esc(b.date)}">Вернуть</button></div>`).join('');
  }
  function templateRows() {
    const list = F().templates();
    if (!list.length) return '<p class="hint">Шаблонов пока нет.</p>';
    return list.map((t) => `<div class="hist-row"><span>${esc(t.name)} · задач: ${t.lines.length}</span>
      <button type="button" class="btn" data-tpl-del="${esc(t.name)}" aria-label="Удалить шаблон «${esc(t.name)}»">Удалить</button></div>`).join('');
  }
  // Размер: «812 Б», «64 КБ», «1,2 МБ».
  const fmtSize = (n) => (n < 1024 ? n + ' Б' : n < 1048576 ? Math.round(n / 1024) + ' КБ'
    : (n / 1048576).toLocaleString('ru', { maximumFractionDigits: 1 }) + ' МБ');
  // Место в памяти браузера: полоска и разбивка по видам данных.
  function usageHtml() {
    const u = F().localUsage();
    const pct = Math.min(100, Math.round((u.total / u.limit) * 100));
    return `<div class="meter ${pct >= 80 ? 'warn' : ''}" role="meter" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}" aria-label="Занято памяти браузера"><i style="width:${pct}%"></i></div>
      <p class="hint">Занято ${fmtSize(u.total)} из примерно ${fmtSize(u.limit)} (${pct}%).</p>
      ${u.rows.filter((r) => r.size).map((r) => `<div class="hist-row"><span>${esc(r.name)}</span><span class="size-val">${fmtSize(r.size)}</span></div>`).join('')}`;
  }
  function ghSizesHtml(r) {
    const big = r.files.some((f) => f.size >= 1048576);
    return r.files.map((f) => `<div class="hist-row"><span>${esc(f.path)}</span><span class="size-val">${fmtSize(f.size)}</span></div>`).join('')
      + (big ? '<p class="hint">Файлы больше 1 МБ синхронизируются, но каждый раз скачиваются целиком: чем меньше файл, тем быстрее синхронизация.</p>' : '')
      + (r.repoKb != null ? `<p class="hint">Весь репозиторий вместе с историей коммитов и картинками: ${fmtSize(r.repoKb * 1024)}.</p>` : '');
  }

  // Размер интерфейса: S меньше, M по умолчанию, L и XL крупнее. Хранится в браузере.
  const SIZES = [['s', 'S'], ['m', 'M'], ['l', 'L'], ['xl', 'XL']];
  // Картинка у выбранного раздела в боковой панели (тема «Оушен-драйв»): предметы или лица девушек.
  const PLATES = [['things', 'Предметы'], ['faces', 'Девушки']];
  const readPlates = () => { try { return localStorage.getItem('msync-plates') === 'faces' ? 'faces' : 'things'; } catch { return 'things'; } };
  function setPlates(id) {
    try { if (id === 'faces') localStorage.setItem('msync-plates', 'faces'); else localStorage.removeItem('msync-plates'); } catch { /* до перезагрузки */ }
    if (id === 'faces') document.documentElement.dataset.plates = 'faces';
    else delete document.documentElement.dataset.plates;
  }
  const readSize = () => { try { return localStorage.getItem('msync-size') || 'm'; } catch { return 'm'; } };
  function setSize(id) {
    try { if (id === 'm') localStorage.removeItem('msync-size'); else localStorage.setItem('msync-size', id); } catch { /* без хранилища размер действует до перезагрузки */ }
    if (id === 'm') delete document.documentElement.dataset.size;
    else document.documentElement.dataset.size = id;
  }

  // ---------- общие ссылки ----------
  const fmtWhen = (t) => new Date(t).toLocaleString('ru-RU', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
  function shareSheet(note) {
    const vault = isVault();
    const doc = cur();
    const accent = vault ? MS.VAULT_COLOR : (doc ? doc.color : '');
    openSheet(`
      <h2>Поделиться заметкой</h2>
      <p class="hint">Получатель откроет «${esc(note.title || 'Без названия')}» по ссылке, только для чтения. Заметка шифруется на этом устройстве: на GitHub уходит шифр, ключ есть только в ссылке.</p>
      ${vault ? '<p class="hint share-warn">Это запись из сейфа. Тот, у кого будет ссылка (и код), прочитает её.</p>' : ''}
      <form id="share-form">
        <label>Срок<select name="ttl">${MS.share.TTLS.map(([id, name]) => `<option value="${id}" ${id === '7d' ? 'selected' : ''}>${name}</option>`).join('')}</select></label>
        <label class="check-row"><input type="checkbox" name="code" ${vault ? 'checked' : ''}><span>Нужен код. Его вы отправите отдельно, не в том же сообщении, что ссылку</span></label>
        <label class="check-row" id="share-once-row"><input type="checkbox" name="once" disabled ${vault ? 'checked' : ''}><span>Открыть можно один раз. После открытия заметка удалится с сервера</span></label>
        <div class="sheet-foot"><button class="btn primary">Создать ссылку</button></div>
      </form>
      <div id="share-out"></div>`, (sh) => {
      const form = $('#share-form', sh);
      // Одноразовые ссылки — только через сервер ссылок: проверяем, подключён ли он.
      MS.share.serverKey().then((key) => {
        const row = $('#share-once-row', sh);
        if (!row) return;
        if (key) form.elements.once.disabled = false;
        else { form.elements.once.checked = false; row.querySelector('span').textContent = 'Одноразовые ссылки появятся, когда подключён сервер ссылок'; }
      });
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const btn = $('button', form);
        btn.disabled = true;
        btn.textContent = 'Шифрую…';
        try {
          const theme = readTheme();
          const r = await MS.share.createShare({ title: note.title, body: note.body },
            { vault, ttl: form.elements.ttl.value, withCode: form.elements.code.checked, once: form.elements.once.checked && !form.elements.once.disabled, theme: theme === 'auto' ? '' : theme, accent });
          form.hidden = true;
          $('#share-out', sh).innerHTML = `
            <label>Ссылка<input id="share-url" readonly value="${esc(r.url)}"></label>
            <div class="sheet-foot"><button class="btn primary" id="share-copy">${icon('copy', 16)} Скопировать ссылку</button></div>
            ${r.code ? `<label>Код<input id="share-code" class="share-code-field" readonly value="${esc(r.code)}"></label>
            <div class="sheet-foot"><button class="btn" id="share-copy-code">${icon('copy', 16)} Скопировать код</button></div>
            <p class="hint">Код отправьте другим способом: голосом или в другом мессенджере. Без кода ссылка не откроется.</p>` : ''}
            <p class="hint">${r.once ? 'Откроется один раз. ' : ''}Действует до ${esc(fmtWhen(r.exp))}. Сохраните ссылку сейчас: показать её ещё раз нельзя, только отозвать в настройках, в разделе «Общие ссылки».</p>`;
          $('#share-copy', sh).addEventListener('click', () => copyText(r.url));
          const cc = $('#share-copy-code', sh);
          if (cc) cc.addEventListener('click', () => copyText(r.code));
          $('#share-url', sh).addEventListener('focus', (ev) => ev.target.select());
        } catch (err) {
          btn.disabled = false;
          btn.textContent = 'Создать ссылку';
          toast(err.message || 'Не получилось создать ссылку');
        }
      });
    });
  }

  async function loadShares(box) {
    box.innerHTML = '<p class="hint">Загружаю…</p>';
    try {
      const list = await MS.share.listShares();
      box.innerHTML = list.length ? list.map((x) => `<div class="hist-row share-row">
          <span><b>${esc(x.title || 'Заметка с другого устройства')}</b><br><small>${x.exp < Date.now() ? 'срок истёк' : 'до ' + esc(fmtWhen(x.exp))}${x.code ? ', с кодом' : ''}${x.once ? ', одноразовая' : ''}</small></span>
          <button class="btn danger" data-revoke="${esc(x.id)}">Отозвать</button></div>`).join('')
        : '<p class="hint">Активных ссылок нет.</p>';
    } catch (err) { box.innerHTML = `<p class="hint">${esc(err.message || 'Не удалось загрузить список')}</p>`; }
  }

  // ---------- справка по клавишам: «?» ----------
  function keysSheet() {
    const K = (...k) => k.map((x) => `<kbd>${esc(x)}</kbd>`).join(' ');
    const ctrl = isMac ? '⌘' : 'Ctrl';
    const groups = [
      ['Везде', [
        [K(ctrl, 'K'), 'Палитра команд: раздел, спейс, задача, заметка, действие'],
        [K('/'), 'Поиск в спейсе'],
        [K('N'), 'Новая задача в первом списке'],
        [K('?'), 'Эта справка'],
        [K('Esc'), 'Закрыть меню, окно или панель; развёрнутую заметку — свернуть'],
      ]],
      ['Задача в списке (выделена стрелками)', [
        [K('↑', '↓'), 'Перейти к соседней задаче'],
        [K('Enter'), 'Открыть'],
        [K('Пробел'), 'Отметить выполненной'],
        [K('T'), 'Взять в план на сегодня или убрать из плана'],
        [K('D'), 'Срок: сегодня, завтра, через неделю'],
        [K('P'), 'Закрепить сверху'],
        [K('Delete'), 'Удалить (можно отменить)'],
        [K('Shift', 'F10'), 'Меню задачи: список, спейс, срок'],
        [K('↑', '↓') + ' на ручке ⋮⋮', 'Переставить в списке'],
      ]],
      ['Несколько задач', [
        [K(ctrl) + ' + клик', 'Выбрать задачу или убрать из выбора'],
        [K('Shift') + ' + клик', 'Выбрать все задачи между двумя'],
        [K('Shift', '↑', '↓'), 'Расширить выбор'],
        [K('Delete'), 'Удалить выбранные (можно отменить)'],
        [K('Esc'), 'Снять выбор'],
      ]],
      ['Текст заметки', [
        [K(ctrl, 'B'), 'Жирный'],
        [K(ctrl, 'I'), 'Курсив'],
        [K('Tab'), 'Отступ пункта списка; ' + K('Shift', 'Tab') + ' — назад'],
      ]],
      ['Быстрый ввод в строке задачи', [
        ['<code>завтра</code>, <code>в пятницу</code>, <code>28.11</code>, <code>через 3 дня</code>', 'Срок'],
        ['<code>в 15:00</code>, <code>в 9</code>, <code>в 7 вечера</code>', 'Время'],
        ['<code>#тег</code>, <code>#проект/этап</code>', 'Тег'],
      ]],
    ];
    openSheet(`
      <h2>Горячие клавиши</h2>
      <p class="hint">Одиночные клавиши работают в любой раскладке и не срабатывают, пока курсор в поле ввода.</p>
      ${groups.map(([g, rows]) => `<h3>${g}</h3><dl class="keys">${rows.map(([k, d]) => `<dt>${k}</dt><dd>${d}</dd>`).join('')}</dl>`).join('')}`);
  }

  // Настройки по вкладкам: открывается та, что была открыта в прошлый раз (до перезагрузки страницы).
  const SET_TABS = [['view', 'Вид'], ['sync', 'Синхронизация'], ['data', 'Данные и копии'], ['more', 'Дополнительно']];
  let setTab = 'view';
  function settingsSheet(tab) {
    if (tab && SET_TABS.some(([id]) => id === tab)) setTab = tab;
    const gh = MS.cfg.gh || {};
    openSheet(`
      <h2>Настройки</h2>
      <div class="seg set-tabs" role="tablist" aria-label="Разделы настроек">${SET_TABS.map(([id, n]) => `<button type="button" class="${setTab === id ? 'on' : ''}" role="tab" id="stt-${id}" aria-controls="stp-${id}" aria-selected="${setTab === id}" tabindex="${setTab === id ? 0 : -1}" data-set-tab="${id}">${n}</button>`).join('')}</div>
      <section class="set-pane" role="tabpanel" id="stp-view" aria-labelledby="stt-view" ${setTab === 'view' ? '' : 'hidden'}>
      <h3>Оформление</h3>
      <div class="theme-grid" id="theme-grid" role="group" aria-label="Тема оформления">
        ${THEMES.map(([id, n, c]) => `<button type="button" class="theme-card ${readTheme() === id ? 'on' : ''}" data-theme-set="${id}" aria-pressed="${readTheme() === id}" style="--pb:${c[0]};--ps:${c[1]};--pt:${c[2]};--pa:${c[3]}"><span class="theme-prev"><i></i><b></b></span><span class="theme-name">${n}</span></button>`).join('')}
      </div>
      <h3>Размер</h3>
      <div class="seg size-seg" id="size-seg" role="group" aria-label="Размер интерфейса">
        ${SIZES.map(([id, n]) => `<button type="button" class="${readSize() === id ? 'on' : ''}" data-size-set="${id}" aria-pressed="${readSize() === id}">${n}</button>`).join('')}
      </div>
      <h3>Задачи в списке</h3>
      <p class="hint">Компактно — одна строка без шагов и пометок. Подробно — ещё начало заметки к задаче и теги. У отдельного списка можно выбрать своё в его меню «Вид списка».</p>
      <div class="seg size-seg" id="dens-seg" role="group" aria-label="Плотность задач">
        ${DENSITIES.map(([id, n]) => `<button type="button" class="${density() === id ? 'on' : ''}" data-dens-set="${id}" aria-pressed="${density() === id}">${n}</button>`).join('')}
      </div>
      <h3>Разделы</h3>
      <p class="hint">Снимите отметку с того, чем не пользуетесь на этом устройстве: раздел пропадёт из меню и палитры. Данные остаются, раздел можно вернуть.</p>
      <div class="check-grid" id="hide-views">
        ${HIDEABLE().map(([id, n]) => `<label class="check-row"><input type="checkbox" data-hide="${id}" ${hidden(id) ? '' : 'checked'}> ${n}</label>`).join('')}
      </div>
      <h3>Картинки разделов</h3>
      <p class="hint">В теме «Оушен-драйв» у выбранного раздела в боковой панели — картинка: предмет (небоскрёбы, пепельница, блокнот…) или лицо девушки с этой страницы.</p>
      <div class="seg size-seg" id="plates-seg" role="group" aria-label="Картинки разделов">
        ${PLATES.map(([id, n]) => `<button type="button" class="${readPlates() === id ? 'on' : ''}" data-plates-set="${id}" aria-pressed="${readPlates() === id}">${n}</button>`).join('')}
      </div>
      </section>
      <section class="set-pane" role="tabpanel" id="stp-sync" aria-labelledby="stt-sync" ${setTab === 'sync' ? '' : 'hidden'}>
      <h3>Синхронизация через GitHub</h3>
      <p class="hint">Нужен приватный репозиторий и токен fine-grained с доступом только к нему (право Contents: Read and write). Токен хранится в этом браузере.</p>
      <form id="gh-form">
        <label>Репозиторий<input name="repo" value="${esc(gh.repo || '')}" placeholder="логин/название-репозитория" autocomplete="off"></label>
        <label>Токен<input name="token" type="password" value="${esc(gh.token || '')}" placeholder="github_pat_…" autocomplete="off"></label>
        <div class="sheet-foot"><button class="btn primary">Сохранить и синхронизировать</button>
          ${gh.token ? '<button type="button" class="btn" id="gh-off">Отключить</button>' : ''}</div>
      </form>
      ${filesSettingsHtml()}
      <h3>Входящие</h3>
      <p class="hint">Сюда попадает то, что вы сохраняете расширением MSync для Chrome и кнопкой «Поделиться» на телефоне, когда MSync установлен как приложение. Ссылки идут в «Ссылки», задачи — в первый список, заметки — в «Заметки». Расширение лежит в папке <code>extension</code> кода MSync: в Chrome откройте chrome://extensions, включите «Режим разработчика», нажмите «Загрузить распакованное расширение» и укажите в его настройках репозиторий данных и токен. Оно же по нажатию подставляет логин и пароль из сейфа на странице входа: пароль сейфа спрашивается каждый раз и нигде не сохраняется.</p>
      <label class="in-space-row">Спейс для входящих<select id="inbox-space">${writableSpaces().map((d) => `<option value="${esc(d.id)}" ${MS.inbox.space() && MS.inbox.space().id === d.id ? 'selected' : ''}>${esc(d.name)}</option>`).join('')}</select></label>
      ${sharedSettingsHtml()}
      <h3>Общие ссылки</h3>
      <p class="hint">Заметки, которыми вы поделились. Просроченные удаляются сами. Ссылки идут через сервер ссылок, если он подключён (файл share.json в репозитории данных), иначе через gist — тогда токену нужно право Gists: Read and write.</p>
      <div id="shares"><button type="button" class="btn" id="shares-load">Показать мои ссылки</button></div>
      </section>
      <section class="set-pane" role="tabpanel" id="stp-data" aria-labelledby="stt-data" ${setTab === 'data' ? '' : 'hidden'}>
      <h3>Корзина</h3>
      <p class="hint">Удалённые задачи и заметки текущего спейса можно вернуть в течение ${F().TRASH_DAYS} дней — раздел «Корзина» в меню под «Ещё».</p>
      <div class="sheet-foot"><button type="button" class="btn" id="open-trash">Открыть корзину</button></div>
      <h3>Резервная копия</h3>
      <p class="hint">Файл со всеми спейсами. Сейф попадает в него зашифрованным.</p>
      <div class="sheet-foot">
        <button class="btn" id="exp">Скачать копию</button>
        <label class="btn file">Загрузить копию<input type="file" id="imp" accept="application/json,.json" hidden></label>
      </div>
      <h3>Копии за 7 дней</h3>
      <p class="hint">Снимок данных делается раз в день на этом компьютере. Возврат заменяет текущие данные на этом компьютере.</p>
      <div id="bk-list">${backupRows()}</div>
      <h3>Место</h3>
      <p class="hint">Данные MSync лежат в памяти браузера: сайту её дают около 5 МБ. Когда места мало, MSync сначала сокращает ежедневные копии и историю версий.</p>
      <div id="usage">${usageHtml()}</div>
      ${MS.sync.configured() ? `<div class="sheet-foot"><button type="button" class="btn" id="gh-sizes">Размер файлов на GitHub</button></div>
      <div id="gh-size-list"></div>` : ''}
      <h3>Экспорт работы</h3>
      <p class="hint">Текущая работа в файл .md: задачи по спискам и заметки. В CSV для Excel и Google Таблиц: все задачи текущей работы, время — по всем работам.</p>
      <div class="sheet-foot"><button class="btn" id="md-space">Скачать работу в .md</button>
        <button class="btn" id="csv-tasks">Задачи в CSV</button>
        <button class="btn" id="csv-time">Время в CSV</button></div>
      </section>
      <section class="set-pane" role="tabpanel" id="stp-more" aria-labelledby="stt-more" ${setTab === 'more' ? '' : 'hidden'}>
      <h3>Учёт времени</h3>
      <p class="hint">По работе — таймер на весь спейс, кнопка внизу боковой панели. По задачам — ещё кнопка ▶ у каждой задачи: время копится на задаче и видно в списке. Таймер один на все устройства: идущий видно и можно остановить на другом.</p>
      <div class="seg size-seg" id="tm-seg" role="group" aria-label="Учёт времени">
        ${[['', 'По работе'], ['task', 'По задачам']].map(([id, n]) => `<button type="button" class="${(timeMode() ? 'task' : '') === id ? 'on' : ''}" data-tm-set="${id}" aria-pressed="${(timeMode() ? 'task' : '') === id}">${n}</button>`).join('')}
      </div>
      <h3>Напоминания</h3>
      <p class="hint">Уведомление в момент срока у задач, где указано время. Работает, пока MSync открыт — вкладкой или приложением. Задачи сейфа не напоминаются: их текст попал бы в системное уведомление.</p>
      <label class="check-row"><input type="checkbox" id="remind-on" ${MS.cfg.remind ? 'checked' : ''}> Напоминать о задачах со временем</label>
      <h3>Шаблоны списков</h3>
      <p class="hint">Шаблон создаёт список с задачами одним нажатием. Одна строка — одна задача. Шаблоны общие для всех устройств.</p>
      <form id="tpl-form">
        <input name="name" placeholder="Название, например «Публикация статьи»" required autocomplete="off">
        <textarea name="lines" rows="4" placeholder="Одна задача в строке"></textarea>
        <div class="sheet-foot"><button class="btn primary">Сохранить шаблон</button></div>
      </form>
      <div id="tpl-list">${templateRows()}</div>
      <h3>Свои типы</h3>
      <p class="hint">Типы задач, заметок и записей со своими полями: текст, число, деньги, дата, выбор, оценка и другие. Общие для всех спейсов и устройств. Записи — в разделе «Коллекции».</p>
      <div id="ty-rows">${typeRows()}</div>
      <div class="sheet-foot"><button type="button" class="btn" id="ty-new">${icon('plus', 16)} Новый тип</button></div>
      </section>`,
    (sh) => {
      const tabs = $('.set-tabs', sh);
      const showTab = (id, focus) => {
        setTab = id;
        $$('[data-set-tab]', tabs).forEach((b) => {
          const on = b.dataset.setTab === id;
          b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; b.classList.toggle('on', on);
          if (on && focus) b.focus();
        });
        $$('.set-pane', sh).forEach((p) => { p.hidden = p.id !== 'stp-' + id; });
        sh.scrollTop = 0;
      };
      tabs.addEventListener('click', (e) => { const b = e.target.closest('[data-set-tab]'); if (b) showTab(b.dataset.setTab); });
      tabs.addEventListener('keydown', (e) => {
        const ids = SET_TABS.map(([id]) => id), i = ids.indexOf(setTab);
        const to = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: ids.length - 1 }[e.key];
        if (to === undefined) return;
        e.preventDefault();
        showTab(ids[(to + ids.length) % ids.length], true);
      });
      // Не влезают в строку (узкое окно, крупный шрифт темы) — два ряда по две, все видны сразу, без прокрутки вбок.
      const fitTabs = () => {
        tabs.classList.remove('two-rows');
        tabs.classList.toggle('two-rows', tabs.scrollWidth > tabs.clientWidth + 1);
      };
      fitTabs();
      let tabsW = tabs.clientWidth;
      new ResizeObserver(() => {
        if (tabs.clientWidth === tabsW) return; // высота меняется от самого переключения рядов — это не повод
        tabsW = tabs.clientWidth;
        requestAnimationFrame(fitTabs);
      }).observe(tabs);
      if (document.fonts) document.fonts.ready.then(fitTabs);
      $('#open-trash', sh).addEventListener('click', () => { closeSheet(); view = 'trash'; query = ''; $('#search').value = ''; render(); });
      bindFilesSettings(sh);
      bindSharedSettings(sh);
      $('#inbox-space', sh).addEventListener('change', (e) => { MS.inbox.setSpace(e.target.value); toast(`Входящие — в «${S.doc(e.target.value).name}»`); });
      $('#remind-on', sh).addEventListener('change', async (e) => {
        MS.cfg.remind = e.target.checked; S.saveCfg();
        if (!e.target.checked) return;
        const N = 'Notification' in window ? Notification : null;
        if (N && N.permission === 'default') {
          if (await N.requestPermission() !== 'granted') toast('Браузер не разрешил уведомления: напоминания будут только внутри MSync');
        } else if (!N || N.permission === 'denied') toast('Уведомления запрещены в браузере: напоминания будут только внутри MSync');
        remindTick();
      });
      $('#plates-seg', sh).addEventListener('click', (e) => {
        const b = e.target.closest('[data-plates-set]');
        if (!b) return;
        setPlates(b.dataset.platesSet);
        $$('[data-plates-set]', sh).forEach((x) => { const on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-pressed', String(on)); });
      });
      $('#tm-seg', sh).addEventListener('click', (e) => {
        const b = e.target.closest('[data-tm-set]');
        if (!b) return;
        if (b.dataset.tmSet) MS.cfg.timeMode = b.dataset.tmSet; else delete MS.cfg.timeMode;
        S.saveCfg();
        $$('[data-tm-set]', sh).forEach((x) => { const on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-pressed', String(on)); });
        renderMain();
      });
      $('#dens-seg', sh).addEventListener('click', (e) => {
        const b = e.target.closest('[data-dens-set]');
        if (!b) return;
        if (b.dataset.densSet === 'normal') delete MS.cfg.density; else MS.cfg.density = b.dataset.densSet;
        S.saveCfg();
        $$('[data-dens-set]', sh).forEach((x) => { const on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-pressed', String(on)); });
        renderMain();
      });
      $('#hide-views', sh).addEventListener('change', (e) => {
        const box = e.target.closest('[data-hide]');
        if (!box) return;
        const set = new Set(Array.isArray(MS.cfg.hidden) ? MS.cfg.hidden : []);
        if (box.checked) set.delete(box.dataset.hide); else set.add(box.dataset.hide);
        if (set.size) MS.cfg.hidden = [...set]; else delete MS.cfg.hidden;
        S.saveCfg();
        // Открытый сейчас раздел убрали — возвращаемся к задачам; убрали сейф, когда он открыт, — к первому спейсу.
        if (hidden(view)) view = 'tasks';
        if (hidden('vault') && isVault() && S.spaces()[0]) { lockVault(); MS.cfg.space = S.spaces()[0].id; S.saveCfg(); }
        render();
      });
      $('#size-seg', sh).addEventListener('click', (e) => {
        const b = e.target.closest('[data-size-set]');
        if (!b) return;
        setSize(b.dataset.sizeSet);
        $$('[data-size-set]', sh).forEach((x) => {
          const on = x === b;
          x.classList.toggle('on', on);
          x.setAttribute('aria-pressed', String(on));
        });
      });
      $('#theme-grid', sh).addEventListener('click', (e) => {
        const b = e.target.closest('[data-theme-set]');
        if (!b) return;
        setTheme(b.dataset.themeSet);
        $$('[data-theme-set]', sh).forEach((x) => {
          const on = x === b;
          x.classList.toggle('on', on);
          x.setAttribute('aria-pressed', String(on));
        });
      });
      $('#gh-form', sh).addEventListener('submit', (e) => {
        e.preventDefault();
        const el = e.target.elements;
        const repo = el.repo.value.trim().replace(/^https:\/\/github\.com\//, '').replace(/\.git$/, '').replace(/\/$/, '');
        MS.cfg.gh = { repo, token: el.token.value.trim() };
        S.saveCfg();
        closeSheet();
        if (MS.sync.configured()) { MS.sync.now(); toast('Синхронизация запущена'); }
        else toast('Укажите репозиторий в виде логин/название и токен');
      });
      const off = $('#gh-off', sh);
      if (off) off.addEventListener('click', () => { delete MS.cfg.gh; S.saveCfg(); MS.sync.state.status = 'off'; closeSheet(); });
      const sharesBox = $('#shares', sh);
      sharesBox.addEventListener('click', async (e) => {
        if (e.target.closest('#shares-load')) { loadShares(sharesBox); return; }
        const b = e.target.closest('[data-revoke]');
        if (!b) return;
        if (!confirm('Отозвать ссылку? Получатель больше не сможет её открыть.')) return;
        b.disabled = true;
        try { await MS.share.revokeShare(b.dataset.revoke); toast('Ссылка отозвана'); loadShares(sharesBox); }
        catch (err) { b.disabled = false; toast(err.message || 'Не получилось отозвать'); }
      });
      $('#bk-list', sh).addEventListener('click', (e) => {
        const b = e.target.closest('[data-bk]');
        if (!b) return;
        if (!confirm(`Вернуть данные к копии «${b.dataset.bk}»? Текущее состояние сохранится отдельной копией, так что возврат можно отменить.`)) return;
        if (!F().restoreBackup(b.dataset.bk)) { toast('Копия не найдена'); return; }
        closeSheet(); render(); toast('Данные возвращены из копии');
      });
      const ghSizes = $('#gh-sizes', sh);
      if (ghSizes) ghSizes.addEventListener('click', async () => {
        const box = $('#gh-size-list', sh);
        ghSizes.disabled = true;
        box.innerHTML = '<p class="hint">Смотрю на GitHub…</p>';
        try { box.innerHTML = ghSizesHtml(await MS.sync.sizes()); }
        catch (err) { box.innerHTML = `<p class="hint">${esc(err.message || 'GitHub не ответил')}</p>`; }
        ghSizes.disabled = false;
      });
      $('#tpl-list', sh).addEventListener('click', (e) => {
        const b = e.target.closest('[data-tpl-del]');
        if (!b) return;
        if (!confirm(`Удалить шаблон «${b.dataset.tplDel}»? Списки, уже созданные по нему, останутся.`)) return;
        F().removeTemplate(b.dataset.tplDel);
        $('#tpl-list', sh).innerHTML = templateRows();
        toast('Шаблон удалён');
      });
      $('#tpl-form', sh).addEventListener('submit', (e) => {
        e.preventDefault();
        const el = e.target.elements;
        const name = el.name.value.trim();
        if (!name) return;
        F().saveTemplate(name, el.lines.value.split('\n'));
        toast('Шаблон сохранён');
        settingsSheet();
      });
      $('#ty-rows', sh).addEventListener('click', (e) => { const b = e.target.closest('[data-ty-edit]'); if (b) typeSheet(b.dataset.tyEdit); });
      $('#ty-new', sh).addEventListener('click', () => typeSheet());
      $('#csv-tasks', sh).addEventListener('click', () => {
        const doc = cur();
        if (!doc || isVault()) { toast('Откройте работу: задачи сейфа в CSV не выгружаются'); return; }
        download(`${doc.name} — задачи.csv`, F().tasksCsv(doc), 'text/csv;charset=utf-8');
      });
      $('#csv-time', sh).addEventListener('click', () => download('MSync — время.csv', F().timeCsv(S.spaces()), 'text/csv;charset=utf-8'));
      $('#md-space', sh).addEventListener('click', () => {
        const doc = cur();
        if (!doc) { toast('Откройте работу'); return; }
        download(`${doc.name}.md`, F().spaceToMd(doc), 'text/markdown');
      });
      $('#exp', sh).addEventListener('click', () => {
        download(`msync-${today()}.json`, JSON.stringify({ msync: 1, data: MS.data, vault: MS.vaultApi.blob() }, null, 2), 'application/json');
      });
      $('#imp', sh).addEventListener('change', async (e) => {
        const f = e.target.files[0];
        if (!f) return;
        let j;
        try { j = JSON.parse(await f.text()); } catch { toast('Это не файл копии MSync'); return; }
        try {
          const r = F().importCopy(j);
          closeSheet();
          render();
          toast(r.skipped ? `Копия загружена. Повреждённых спейсов пропущено: ${r.skipped}` : 'Копия загружена и объединена с текущими данными');
          MS.sync.schedule();
        } catch (err) { toast(err.message || 'Это не файл копии MSync'); }
      });
    }, render);
  }

  // ---------- мелочи ----------
  let toastTimer = 0;
  // Закрепить задачу: она встаёт первой в своём списке.
  function pinTask(doc, id) {
    const t = doc.items[id];
    if (!t) return;
    t.pinned = !t.pinned;
    if (t.pinned) t.order = Math.min(0, ...tasksOf(doc).filter((x) => x.listId === t.listId).map((x) => x.order || 0)) - 1;
    S.put(doc, t); render();
  }
  // Куда можно перенести запись: другие спейсы и сейф (из сейфа — только в спейсы).
  const moveTargets = () => (!isVault() && SH$().readonly(MS.cfg.space) ? [] : [...writableSpaces().filter((d) => d.id !== MS.cfg.space).map((d) => [d.id, d.name]),
    ...(isVault() ? [] : [[MS.VAULT, 'Сейф']])]);
  // Перенести задачи в другой спейс (в его первый список). Возвращает число перенесённых; отмена возвращает их
  // в прежние списки. Перенос в сейф не отменяется: открытые версии в спейсе стираются.
  function moveTasksTo(ids, to) {
    const from = cur();
    const target = to === MS.VAULT ? (MS.vault && MS.vault.doc) : S.doc(to);
    if (!target) { toast('Сначала откройте сейф'); return 0; }
    const was = ids.map((id) => from.items[id]).filter((t) => t && !t.deleted).map((t) => [t.id, t.listId]);
    was.forEach(([id]) => F().moveItem(from, target, id));
    if (panelId && was.some(([id]) => id === panelId)) closePanel();
    render();
    const name = to === MS.VAULT ? 'Сейф' : target.name;
    const msg = (was.length === 1 ? 'Задача перенесена' : `Перенесено задач: ${was.length}`) + ` в «${name}»`;
    if (to === MS.VAULT) toast(msg + '. Открытые версии в спейсе стёрты');
    else toast(msg, () => {
      const back = S.doc(from.id);
      if (!back) return;
      was.forEach(([id, listId]) => { const m = F().moveItem(target, back, id); if (m) { m.listId = listId; S.put(back, m); } });
      render();
    });
    return was.length;
  }
  // ---------- выбор нескольких задач ----------
  // Ctrl (⌘) + клик — добавить или убрать задачу, Shift + клик — все задачи между двумя, Shift + стрелки — расширить
  // выбор с клавиатуры. На телефоне — «Выбрать несколько» в меню задачи, дальше касания выбирают.
  // Пока что-то выбрано, внизу панель действий; Esc снимает выбор.
  const sel = new Set();
  let selAnchor = null, selKey = '';
  const selRows = () => $$('#content .task[data-id]:not([data-space])');
  function selectClick(row, range) {
    const id = row.dataset.id;
    if (range && selAnchor) {
      const ids = selRows().map((r) => r.dataset.id);
      const a = ids.indexOf(selAnchor), b = ids.indexOf(id);
      if (a >= 0 && b >= 0) ids.slice(Math.min(a, b), Math.max(a, b) + 1).forEach((x) => sel.add(x));
      else sel.add(id);
    } else {
      if (sel.has(id)) sel.delete(id); else sel.add(id);
      selAnchor = id;
    }
    paintSel();
  }
  function clearSel() { sel.clear(); selAnchor = null; paintSel(); }
  function paintSel() {
    const doc = cur();
    for (const id of [...sel]) { const t = doc && doc.items[id]; if (!t || t.deleted || t.type !== 'task') sel.delete(id); }
    $$('#content .task[data-id]').forEach((r) => r.classList.toggle('is-selected', sel.has(r.dataset.id)));
    const bar = $('#selbar');
    document.body.classList.toggle('selecting', sel.size > 0);
    if (!sel.size) { bar.hidden = true; bar.replaceChildren(); return; }
    bar.hidden = false;
    bar.innerHTML = `<span class="selbar-n">Выбрано: ${sel.size}</span>
      <button type="button" class="btn" data-sel="done">${icon('done', 15)} Готово</button>
      <button type="button" class="btn" data-sel="today">На сегодня</button>
      <button type="button" class="btn" data-sel="due">Срок</button>
      ${listsOf(doc).length > 1 ? '<button type="button" class="btn" data-sel="list">В список</button>' : ''}
      ${moveTargets().length ? '<button type="button" class="btn" data-sel="space">В спейс</button>' : ''}
      <button type="button" class="btn danger" data-sel="del">${icon('trash', 15)} Удалить</button>
      <input type="date" class="selbar-date" aria-label="Срок для выбранных" tabindex="-1">
      <button type="button" class="icon-btn" data-sel="clear" aria-label="Снять выбор (Esc)" title="Снять выбор (Esc)">${icon('x', 16)}</button>`;
  }
  // Действие над всеми выбранными. Удаление и перенос можно отменить.
  function selAction(kind, btn) {
    const doc = cur();
    const tasks = [...sel].map((id) => doc.items[id]).filter((t) => t && !t.deleted);
    const n = tasks.length;
    if (!n) return;
    const done = (msg, undo) => { clearSel(); render(); toast(msg, undo); };
    const setDue = (d) => { tasks.forEach((t) => { t.due = d; if (!d) t.time = ''; S.put(doc, t); }); done(d ? `Срок ${dueLabel(d)}: ${n}` : `Срок убран: ${n}`); };
    const at = () => { const r = btn.getBoundingClientRect(); return [r.left, r.top - 8]; };
    if (kind === 'clear') { clearSel(); return; }
    if (kind === 'done') { tasks.forEach((t) => { if (!t.done) F().completeTask(doc, t); }); done(`Отмечено выполненными: ${n}`); return; }
    if (kind === 'today') { tasks.forEach((t) => { if (!t.plan) { t.plan = today(); S.put(doc, t); } }); done(`В плане на сегодня: ${n}`); return; }
    if (kind === 'del') {
      const prevs = tasks.map((t) => S.remove(doc, t.id));
      if (panelId && sel.has(panelId)) closePanel();
      done(`Удалено задач: ${n}. Есть в корзине`, () => { prevs.forEach((p) => S.put(doc, p)); render(); });
      return;
    }
    if (kind === 'due') {
      const inDays = (k) => { const d = new Date(); d.setDate(d.getDate() + k); return dstr(d); };
      openCtx(...at(), [
        ['Сегодня', () => setDue(today())], ['Завтра', () => setDue(inDays(1))], ['Через неделю', () => setDue(inDays(7))],
        ['Выбрать дату…', () => { const i = $('.selbar-date'); i.onchange = () => { if (i.value) setDue(i.value); }; try { i.showPicker(); } catch { i.focus(); } }],
        '-', ['Убрать срок', () => setDue('')],
      ], btn);
      return;
    }
    if (kind === 'list') {
      openCtx(...at(), listsOf(doc).map((l) => [l.name, () => {
        tasks.forEach((t) => { t.listId = l.id; S.put(doc, t); }); done(`В список «${l.name}»: ${n}`);
      }]), btn);
      return;
    }
    if (kind === 'space') {
      openCtx(...at(), moveTargets().map(([sid, name]) => [sid === MS.VAULT ? 'В сейф' : name, () => {
        const ids = tasks.map((t) => t.id); clearSel(); moveTasksTo(ids, sid);
      }]), btn);
    }
  }
  function planTask(doc, it) {
    F().togglePlan(doc, it, today()); render();
    toast(it.plan ? 'В плане на сегодня' : 'Убрано из плана');
  }
  // ---------- напоминания ----------
  // Включаются в настройках, на этом компьютере. Раз в 30 секунд ищем задачи спейсов со сроком и временем,
  // которое уже наступило (не больше 12 часов назад). О задаче на это время напоминаем один раз.
  const NOTIFIED = 'msync-notified';
  function remindTick() {
    if (!MS.cfg.remind) return;
    let seen;
    try { seen = JSON.parse(localStorage.getItem(NOTIFIED) || '[]'); } catch { seen = []; }
    const now = Date.now();
    let changed = false;
    for (const d of S.spaces()) {
      for (const t of tasksOf(d)) {
        if (t.done || !t.due || !t.time) continue;
        const at = new Date(`${t.due}T${t.time}`).getTime();
        if (!(at <= now && now - at < 12 * 3600e3)) continue;
        const key = `${t.id}|${t.due}|${t.time}`;
        if (seen.includes(key)) continue;
        seen.push(key); changed = true;
        remindOne(d, t);
      }
    }
    if (changed) try { localStorage.setItem(NOTIFIED, JSON.stringify(seen.slice(-300))); } catch { /* без хранилища напомним ещё раз */ }
  }
  function remindOne(d, t) {
    const title = t.title || 'Задача', body = `${t.time} · ${d.name}`;
    if (document.visibilityState === 'visible') toast(`Пора: ${title}`);
    if (!('Notification' in window) || Notification.permission !== 'granted') return;
    try {
      const n = new Notification(title, { body, tag: t.id, icon: 'icon.svg' });
      n.onclick = () => { window.focus(); MS.cfg.space = d.id; S.saveCfg(); view = 'tasks'; render(); taskSheet(t.id); n.close(); };
    } catch {
      // Телефон: уведомление только через сервис-воркер; по нажатию он открывает приложение.
      if (navigator.serviceWorker) navigator.serviceWorker.ready.then((r) => r.showNotification(title, { body, tag: t.id, icon: 'icon.svg' })).catch(() => {});
    }
  }
  function removeItem(id, msg) {
    const from = MS.cfg.space, prev = S.remove(cur(), id);
    if (panelId === id) closePanel();
    render();
    toast(msg + (isVault() ? '' : '. Есть в корзине 30 дней'), () => undoRemove(from, prev));
  }

  // ---------- меню записи: клик двумя пальцами на тачпаде, правый клик или клавиша меню ----------
  // Всё, что раньше требовало перетаскивания или открытия окна, доступно здесь: срок, список, закрепить, удалить.
  // Пункты срока: в меню записи и отдельным меню по клавише D.
  function dueItems(doc, it) {
    const setDue = (d) => () => { it.due = d; if (!d) it.time = ''; S.put(doc, it); render(); toast(d ? 'Срок: ' + dueText(it) : 'Срок убран'); };
    const inDays = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return dstr(d); };
    return [
      ['Срок: сегодня', setDue(today())],
      ['Срок: завтра', setDue(inDays(1))],
      ['Срок: через неделю', setDue(inDays(7))],
      it.due ? ['Убрать срок', setDue('')] : null,
    ].filter(Boolean);
  }
  function ctxItemsFor(id) {
    const doc = cur();
    const it = doc && doc.items[id];
    if (!it || it.deleted) return null;
    if (it.type === 'note') {
      return [
        ['Открыть', () => noteSheet(id)],
        [it.pinned ? 'Открепить' : 'Закрепить', () => { F().togglePin(doc, id); render(); }],
        ['Скопировать текст', () => copyText(it.body)],
        ['Поделиться…', () => shareSheet(it)],
        '-',
        ['Удалить', () => removeItem(id, 'Заметка удалена'), 'danger'],
      ];
    }
    if (it.type !== 'task') return null;
    const others = listsOf(doc).filter((l) => l.id !== it.listId).slice(0, 8);
    return [
      ['Открыть', () => taskSheet(id)],
      [it.done ? 'Вернуть в работу' : 'Отметить выполненной', () => { const row = $(`#content [data-id="${CSS.escape(id)}"]`); if (row) toggleTask(row); }],
      [it.pinned ? 'Открепить' : 'Закрепить', () => pinTask(doc, id)],
      it.done ? null : [it.plan ? 'Убрать из плана' : 'На сегодня', () => planTask(doc, it)],
      ['Выбрать несколько', () => { sel.add(id); selAnchor = id; paintSel(); }],
      '-',
      ...dueItems(doc, it),
      others.length ? '-' : null,
      ...others.map((l) => [`В список «${l.name}»`, () => { it.listId = l.id; S.put(doc, it); render(); toast(`Перенесено в «${l.name}»`); }]),
      moveTargets().length ? '-' : null,
      ...moveTargets().map(([sid, name]) => [sid === MS.VAULT ? 'В сейф' : `В спейс «${name}»`, () => moveTasksTo([id], sid)]),
      '-',
      ['Удалить', () => removeItem(id, 'Задача удалена'), 'danger'],
    ].filter(Boolean);
  }
  // Меню «Вид списка»: стиль отметок и плотность только этого списка. Текущий выбор отмечен галочкой.
  function listViewItems(doc, id) {
    const l = doc && doc.items[id];
    if (!l || l.type !== 'list') return null;
    const set = (k, v, msg) => () => { if (v) l[k] = v; else delete l[k]; S.put(doc, l); render(); toast(msg); };
    const on = (yes, name) => (yes ? '✓ ' : '') + name;
    return [
      ...LIST_STYLES.map(([k, n]) => [on((l.style || '') === k, n), set('style', k, 'Вид списка: ' + n.toLowerCase())]),
      '-',
      [on(!l.density, 'Плотность как в настройках'), set('density', '', 'Плотность списка как в настройках')],
      ...DENSITIES.map(([k, n]) => [on(l.density === k, n), set('density', k, 'Плотность списка: ' + n.toLowerCase())]),
    ];
  }
  let ctxList = null, ctxFrom = null;
  const ctxOpen = () => !$('#ctx').hidden;
  function openCtx(x, y, items, from) {
    const m = $('#ctx');
    m.innerHTML = items.map((it, i) => (it === '-'
      ? '<div class="ctx-sep" role="separator"></div>'
      : `<button type="button" role="menuitem" class="ctx-item ${it[2] || ''}" data-i="${i}" tabindex="-1">${esc(it[0])}</button>`)).join('');
    m.hidden = false;
    // Меню не выходит за край окна: у правого и нижнего края раскрывается в другую сторону.
    const r = m.getBoundingClientRect();
    m.style.left = Math.max(8, Math.min(x, innerWidth - r.width - 8)) + 'px';
    m.style.top = Math.max(8, Math.min(y, innerHeight - r.height - 8)) + 'px';
    ctxList = items; ctxFrom = from;
    $('.ctx-item', m).focus({ preventScroll: true });
  }
  function closeCtx(refocus) {
    if (!ctxOpen()) return;
    const m = $('#ctx');
    m.hidden = true; m.replaceChildren();
    if (refocus && ctxFrom && ctxFrom.isConnected) ctxFrom.focus({ preventScroll: true });
    ctxList = null; ctxFrom = null;
  }
  function bindCtx(c) {
    const m = $('#ctx');
    c.addEventListener('contextmenu', (e) => {
      if (e.target.closest('input, textarea, select, a')) return; // в полях — обычное меню браузера
      const row = e.target.closest('[data-id]');
      if (!row || row.dataset.space) return; // строки «Сегодня» из других спейсов — без меню
      const items = ctxItemsFor(row.dataset.id);
      if (!items) return;
      e.preventDefault();
      let x = e.clientX, y = e.clientY;
      if (!x && !y) { const r = row.getBoundingClientRect(); x = r.left + 24; y = r.top + r.height / 2; } // вызвано с клавиатуры
      openCtx(x, y, items, e.target.closest('button') || row);
    });
    m.addEventListener('click', (e) => {
      const b = e.target.closest('[data-i]');
      if (!b) return;
      const it = ctxList && ctxList[+b.dataset.i];
      closeCtx(true);
      if (it) it[1]();
    });
    m.addEventListener('keydown', (e) => {
      const btns = $$('.ctx-item', m);
      const i = btns.indexOf(document.activeElement);
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        btns[(i + (e.key === 'ArrowDown' ? 1 : btns.length - 1)) % btns.length].focus();
      } else if (e.key === 'Home' || e.key === 'End') {
        e.preventDefault(); btns[e.key === 'Home' ? 0 : btns.length - 1].focus();
      } else if (e.key === 'Escape') {
        e.preventDefault(); e.stopPropagation(); closeCtx(true);
      } else if (e.key === 'Tab') {
        e.preventDefault(); closeCtx(true);
      }
    });
    // Клик мимо меню, прокрутка, смена размера или уход со страницы — меню закрывается.
    document.addEventListener('pointerdown', (e) => { if (ctxOpen() && !m.contains(e.target)) closeCtx(false); }, true);
    window.addEventListener('blur', () => closeCtx(false));
    window.addEventListener('resize', () => closeCtx(false));
    window.addEventListener('resize', cornerArt, { passive: true });
    $('.main').addEventListener('scroll', cornerArt, { passive: true });
    // Список меняет размер и после отрисовки (тема сужает колонку, подгружаются обложки, переносятся строки):
    // перепроверяем картинку в углу при каждом изменении размера содержимого.
    if ('ResizeObserver' in window) new ResizeObserver(() => cornerArt()).observe($('#content'));
    // Меню закрывается, когда прокрутка сдвигает то, откуда его открыли. Прокрутка в другом месте
    // (например, в окне настроек, которое очищается после закрытия) меню не трогает.
    document.addEventListener('scroll', (e) => {
      if (!ctxOpen()) return;
      const t = e.target;
      if (t === document || !ctxFrom || !t.contains || t.contains(ctxFrom)) closeCtx(false);
    }, true);
  }

  // ---------- стрелки: следующая и предыдущая запись ----------
  // Открыта панель — ↑/↓ показывают в ней соседнюю запись. Панели нет — фокус переходит по строкам.
  const openers = () => $$('#content [data-id]:not([data-space]) :is([data-act="open"], [data-act="open-note"])');
  function stepItem(dir) {
    const list = openers();
    if (!list.length) return false;
    const rowOfFocus = document.activeElement && document.activeElement.closest ? document.activeElement.closest('#content [data-id]') : null;
    const fromId = panelOpen() && panelId ? panelId : (rowOfFocus ? rowOfFocus.dataset.id : null);
    let i = list.findIndex((b) => b.closest('[data-id]').dataset.id === fromId);
    i = i < 0 ? (dir > 0 ? 0 : list.length - 1) : Math.min(list.length - 1, Math.max(0, i + dir));
    const b = list[i];
    b.focus({ preventScroll: true });
    b.scrollIntoView({ block: 'nearest', behavior: reduced() ? 'auto' : 'smooth' });
    if (panelOpen()) openItem(b.closest('[data-id]').dataset.id);
    return true;
  }

  // ---------- одиночные клавиши на строке задачи ----------
  // Фокус на задаче (стрелками или Tab): Пробел — выполнено, D — срок, P — закрепить, Delete — удалить с отменой.
  // Enter открывает задачу сам: строка — это кнопка. e.code, а не e.key: клавиши работают и в русской раскладке (В, З).
  function rowKey(e) {
    if (e.shiftKey || document.body.classList.contains('sheet-open') || ctxOpen() || palOpen()) return false;
    const b = document.activeElement;
    if (!b || !b.matches || !b.matches('#content [data-id]:not([data-space]) [data-act="open"]')) return false;
    const row = b.closest('[data-id]');
    const doc = cur();
    const it = doc && doc.items[row.dataset.id];
    if (!it || it.type !== 'task' || it.deleted) return false;
    const act = { Space: 'toggle', KeyD: 'due', KeyP: 'pin', KeyT: 'plan', Delete: 'del', Backspace: 'del' }[e.code];
    if (!act) return false;
    e.preventDefault(); // и Пробел не «нажимает» кнопку строки, открывая задачу
    if (e.repeat) return true; // зажатая клавиша не переключает задачу туда-обратно
    if (act === 'toggle') toggleTask(row);
    else if (act === 'pin') pinTask(doc, it.id);
    else if (act === 'plan') { if (!it.done) planTask(doc, it); }
    else if (act === 'del') removeItem(it.id, 'Задача удалена');
    else { const r = b.getBoundingClientRect(); openCtx(r.left + 24, r.bottom + 4, dueItems(doc, it), b); }
    return true;
  }

  // ---------- палитра команд: Ctrl+K (⌘K на Mac) ----------
  // Перейти в раздел или спейс, найти задачу или заметку, создать запись, сменить тему — не отрывая рук от клавиатуры.
  const isMac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
  const palOpen = () => !$('#pal').hidden;
  let palItems = [], palSel = 0, palFrom = null;
  function newTask() {
    if (!$('.add input', $('#content'))) { view = 'tasks'; query = ''; $('#search').value = ''; render(); }
    const i = $('.add input', $('#content'));
    if (i) { i.scrollIntoView({ block: 'center' }); i.focus({ preventScroll: true }); }
  }
  function palSource(q) {
    const out = [];
    const add = (group, label, run, hint) => out.push({ group, label, run, hint: hint || '' });
    add('Действия', 'Новая задача', newTask, 'N');
    add('Действия', 'Новая заметка', () => { if (view !== 'notes') { view = 'notes'; render(); } noteSheet(); });
    add('Действия', 'Синхронизировать', () => $('[data-act="sync"]').click());
    if (!isVault() && !hidden('board')) add('Действия', 'Колонки доски', () => boardSheet(cur()));
    add('Действия', 'Новый тип с полями', () => typeSheet());
    if (!hidden('money')) add('Действия', 'Записать расход', () => { query = ''; $('#search').value = ''; view = 'money'; focusAfter = '[data-money-add] input'; render(); });
    if (!hidden('money')) add('Действия', 'Валюты и курсы', () => currencySheet());
    if (!hidden('money') && !isVault()) add('Действия', 'Новая подписка', () => subSheet());
    if (!hidden('coll')) add('Действия', 'Сохранить ссылку', linksGo);
    if (!hidden('coll')) myTypes().forEach((t) => add('Коллекции', t.name, () => { query = ''; $('#search').value = ''; view = 'coll'; collQ = ''; MS.cfg.collType = t.id; S.saveCfg(); render(); }));
    if (!hidden('timer') || MS.time.running()) add('Действия', MS.time.running() ? 'Остановить учёт времени' : 'Начать учёт времени', toggleTimer);
    if (!hidden('timer') && !isVault()) add('Действия', 'Добавить время вручную', () => timeSheet(cur()));
    add('Действия', 'Новый спейс', () => $('[data-act="new-space"]').click());
    add('Действия', 'Настройки', () => $('[data-act="settings"]').click());
    add('Действия', 'Горячие клавиши', keysSheet, '?');
    shownViews().forEach(([id, name]) => add('Разделы', name, () => { query = ''; $('#search').value = ''; view = id; render(); }));
    S.spaces().forEach((d) => add('Спейсы', d.name, () => $(`[data-space="${CSS.escape(d.id)}"]`).click()));
    if (!hidden('vault')) add('Спейсы', 'Сейф', () => $(`[data-space="${MS.VAULT}"]`).click());
    THEMES.forEach(([id, name]) => add('Темы', 'Тема: ' + name, () => { setTheme(id); toast('Тема: ' + name); }));
    // Записи текущего спейса появляются, когда начинаешь печатать.
    const doc = cur();
    if (q && doc && !(isVault() && !MS.vault)) {
      Object.values(doc.items).filter((it) => !it.deleted && (it.type === 'task' || it.type === 'note' || it.type === 'record'))
        .forEach((it) => add(it.type === 'note' ? 'Заметки' : it.type === 'record' ? 'Записи' : 'Задачи', it.title || (it.body || '').slice(0, 60) || 'Без названия',
          () => { if (it.type === 'note' && view !== 'notes') { view = 'notes'; render(); } openItem(it.id); }, it.type === 'task' && it.done ? 'сделано' : ''));
    }
    if (!q) return out.filter((x) => x.group !== 'Темы');
    // Совпадают все слова запроса; выше — то, что начинается с запроса.
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    return out.map((x) => {
      const l = x.label.toLowerCase();
      if (!words.every((w) => l.includes(w))) return null;
      const score = l.startsWith(words[0]) ? 0 : l.split(/[\s«:]+/).some((p) => p.startsWith(words[0])) ? 1 : 2;
      return { ...x, score };
    }).filter(Boolean).sort((a, b) => a.score - b.score).slice(0, 40);
  }
  function palRender() {
    const q = $('#pal-q').value.trim();
    palItems = palSource(q);
    palSel = Math.min(palSel, Math.max(0, palItems.length - 1));
    const list = $('#pal-list');
    if (!palItems.length) { list.innerHTML = '<p class="pal-empty">Ничего не нашлось</p>'; $('#pal-q').removeAttribute('aria-activedescendant'); return; }
    let lastGroup = '';
    list.innerHTML = palItems.map((x, i) => {
      const head = x.group !== lastGroup ? `<p class="pal-group" role="presentation">${esc(x.group)}</p>` : '';
      lastGroup = x.group;
      return `${head}<div class="pal-item ${i === palSel ? 'on' : ''}" role="option" id="pal-o${i}" data-i="${i}" aria-selected="${i === palSel}"><span>${esc(x.label)}</span>${x.hint ? `<kbd>${esc(x.hint)}</kbd>` : ''}</div>`;
    }).join('');
    $('#pal-q').setAttribute('aria-activedescendant', 'pal-o' + palSel);
  }
  function palMove(d) {
    if (!palItems.length) return;
    palSel = (palSel + d + palItems.length) % palItems.length;
    $$('#pal-list .pal-item').forEach((el, i) => { el.classList.toggle('on', i === palSel); el.setAttribute('aria-selected', String(i === palSel)); });
    const on = $(`#pal-o${palSel}`);
    if (on) on.scrollIntoView({ block: 'nearest' });
    $('#pal-q').setAttribute('aria-activedescendant', 'pal-o' + palSel);
  }
  function openPalette() {
    if (palOpen()) { $('#pal-q').select(); return; }
    closeCtx(false);
    palFrom = document.activeElement;
    $('#pal').hidden = false;
    $('#pal-q').value = '';
    palSel = 0;
    palRender();
    $('#pal-q').focus();
  }
  function closePalette(refocus) {
    if (!palOpen()) return;
    $('#pal').hidden = true;
    $('#pal-list').replaceChildren();
    if (refocus && palFrom && palFrom.isConnected) palFrom.focus({ preventScroll: true });
    palFrom = null;
  }
  function palRun(i) {
    const x = palItems[i];
    if (!x) return;
    closePalette(false);
    x.run();
  }
  function bindPalette() {
    $('#pal-q').addEventListener('input', () => { palSel = 0; palRender(); });
    $('#pal-q').addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); palMove(e.key === 'ArrowDown' ? 1 : -1); }
      else if (e.key === 'Enter') { e.preventDefault(); palRun(palSel); }
      else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closePalette(true); }
      else if (e.key === 'Tab') e.preventDefault();
    });
    $('#pal-list').addEventListener('pointermove', (e) => {
      const o = e.target.closest('[data-i]');
      if (o && +o.dataset.i !== palSel) palMove(+o.dataset.i - palSel);
    });
    $('#pal-list').addEventListener('click', (e) => { const o = e.target.closest('[data-i]'); if (o) palRun(+o.dataset.i); });
    $('#pal').addEventListener('pointerdown', (e) => { if (e.target === $('#pal')) closePalette(true); });
    const k = $('#search-kbd');
    k.textContent = isMac ? '⌘K' : 'Ctrl K';
    k.addEventListener('click', (e) => { e.preventDefault(); openPalette(); });
    document.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && (e.key === 'k' || e.key === 'K' || e.key === 'л' || e.key === 'Л')) {
        if (document.body.classList.contains('sheet-open')) return; // поверх всплывающего окна палитра не открывается
        e.preventDefault();
        openPalette();
      }
    });
  }

  function toast(msg, undo, label = 'Отменить') {
    if (msg !== RO_MSG && Date.now() - roAt < 500) return; // правку только что не пустил режим чтения: «Удалено» не показываем
    const el = $('#toast');
    el.innerHTML = `<span>${esc(msg)}</span>${undo ? `<button data-undo>${esc(label)}</button>` : ''}`;
    el.classList.add('on');
    const b = $('[data-undo]', el);
    if (b) b.onclick = () => { undo(); el.classList.remove('on'); };
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('on'), undo ? 6000 : 2600);
  }

  async function copyText(text) {
    try { await navigator.clipboard.writeText(text || ''); toast('Скопировано'); }
    catch { toast('Браузер не дал доступ к буферу обмена'); }
  }

  function download(name, text, type) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type: type || 'text/plain' }));
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  // ---------- учёт времени ----------
  function toggleTimer() {
    if (MS.time.running()) {
      const done = MS.time.stop();
      toast(done ? `Записано: ${MS.time.fmt(done.minutes)}` : 'Слишком коротко, не записано');
    } else if (isVault()) {
      toast('Учёт времени не ведётся в сейфе');
    } else {
      MS.time.start(MS.cfg.space);
      toast('Учёт времени запущен');
    }
    render();
    showTimer();
  }
  // Идущий таймер виден всегда: пилюля в шапке с живым временем и точкой цвета спейса,
  // время в заголовке вкладки. Нажатие на пилюлю останавливает учёт и записывает время.
  // Больше 8 часов — пилюля краснеет и один раз спрашивает, не забыли ли остановить.
  const LONG_MS = 8 * 3600e3;
  let timerTick = 0, longWarned = false;
  const clock = (ms, secs) => {
    const s = Math.max(0, Math.floor(ms / 1000)), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60;
    return secs ? `${h ? h + ':' + pad(m) : m}:${pad(s % 60)}` : `${h}:${pad(m)}`;
  };
  function showTimer() {
    const r = MS.time.running();
    const pill = $('#timer-pill');
    if (!r) {
      pill.hidden = true; pill.replaceChildren();
      document.title = 'MSync';
      clearInterval(timerTick); timerTick = 0; longWarned = false;
      return;
    }
    const d = S.doc(r.space);
    if (!pill.firstChild) pill.innerHTML = `<span class="tp-dot" aria-hidden="true"></span><span class="tp-time"></span><span class="tp-space"></span><span class="tp-stop" aria-hidden="true">${icon('stop', 14)}<span class="tp-stop-t">Стоп</span></span>`;
    pill.hidden = false;
    pill.style.setProperty('--sc', d ? d.color : MS.COLORS[0]);
    const task = r.task && d && d.items[r.task] && !d.items[r.task].deleted ? d.items[r.task] : null;
    $('.tp-space', pill).textContent = task ? task.title : d && d.id !== MS.cfg.space ? d.name : '';
    pill.classList.toggle('remote', MS.time.elsewhere(r));
    tickTimer();
    if (!timerTick) timerTick = setInterval(tickTimer, 1000);
  }
  function tickTimer() {
    const r = MS.time.running();
    const pill = $('#timer-pill');
    if (!r || pill.hidden) return;
    const ms = Date.now() - r.start, d = S.doc(r.space);
    const long = ms > LONG_MS;
    $('.tp-time', pill).textContent = clock(ms, true);
    pill.classList.toggle('long', long);
    const task = r.task && d && d.items[r.task] && !d.items[r.task].deleted ? d.items[r.task] : null;
    const label = `Идёт учёт времени${task ? ` по задаче «${task.title}»` : ''}${d ? ` в «${d.name}»` : ''}${MS.time.elsewhere(r) ? ', запущен на другом устройстве' : ''}: ${clock(ms, true)}. Нажмите, чтобы остановить и записать`;
    pill.title = label; pill.setAttribute('aria-label', label);
    document.title = `● ${clock(ms)} — MSync`;
    if (long && !longWarned) { longWarned = true; toast('Учёт времени идёт больше 8 часов. Не забыли остановить?'); }
  }

  // ---------- события ----------
  function bind() {
    $('#search-ico').innerHTML = icon('search', 16);

    $('#timer-pill').addEventListener('click', toggleTimer);
    // Таймер запустили или остановили в другой вкладке: показываем сразу, без перезагрузки.
    window.addEventListener('storage', (e) => { if (e.key === 'ms:timer') { MS.time.fromMirror(e.newValue); render(); showTimer(); } });
    $('.sidebar').addEventListener('click', (e) => {
      const ed = e.target.closest('[data-edit-space]');
      if (ed) { spaceSheet(ed.dataset.editSpace); return; }
      const qi = e.target.closest('[data-quick-id]');
      if (qi) {
        const qdoc = S.doc(qi.dataset.quickSpace);
        const item = qdoc && qdoc.items[qi.dataset.quickId];
        MS.cfg.space = qi.dataset.quickSpace; S.saveCfg();
        view = 'tasks'; query = ''; $('#search').value = ''; render();
        if (item) { if (item.type === 'note') noteSheet(item.id); else taskSheet(item.id); }
        return;
      }
      const sp = e.target.closest('[data-space]');
      if (sp) {
        MS.cfg.space = sp.dataset.space;
        S.saveCfg();
        query = ''; $('#search').value = '';
        render();
        return;
      }
      const v = e.target.closest('[data-view]');
      if (v) { if (noteWide()) setNoteWide(false); view = v.dataset.view; query = ''; notesQ = ''; collQ = ''; $('#search').value = ''; render(); return; }
      const act = e.target.closest('[data-act]');
      if (!act) return;
      if (act.dataset.act === 'new-space') spaceSheet();
      if (act.dataset.act === 'more-views' && sideCol()) {
        MS.cfg.sideMore = !MS.cfg.sideMore; S.saveCfg(); renderSide();
        // Раскрыли — фокус на первый открывшийся раздел (он на месте «Ещё», список не прыгает); свернули — на «Ещё».
        const b = (MS.cfg.sideMore && $('#views .view.is-more:not(.on)')) || $('#views [data-act="more-views"]');
        if (b) b.focus();
        return;
      }
      if (act.dataset.act === 'more-views') {
        const r = act.getBoundingClientRect();
        openCtx(r.left, r.top - 8, shownViews().filter(([id]) => MORE_VIEWS.includes(id))
          .map(([id, name]) => [name, () => { if (noteWide()) setNoteWide(false); view = id; query = ''; $('#search').value = ''; render(); }]), act);
      }
      if (act.dataset.act === 'sync') { if (MS.sync.configured()) MS.sync.now(); else settingsSheet('sync'); }
      if (act.dataset.act === 'settings') settingsSheet();
      if (act.dataset.act === 'lock') lockVault();
      if (act.dataset.act === 'vault-overwrite') {
        if (confirm('Записать сейф этого устройства на GitHub поверх? Записи сейфа с GitHub пропадут, если их нет здесь.')) fixVault(act.closest('form'), null);
      }
      if (act.dataset.act === 'timer') toggleTimer();
    });

    // Поиск перерисовывает колонку не на каждую букву, а через 150 мс после последней.
    let searchTimer = 0;
    $('#search').addEventListener('input', (e) => {
      const v = e.target.value.trim();
      clearTimeout(searchTimer);
      searchTimer = setTimeout(() => {
        if ($('#search').value.trim() !== v) return; // поле уже очистили или поменяли
        query = v; renderSide(); renderMain();
      }, 150);
    });

    const c = $('#content');
    // Shift + клик по задаче выбирает диапазон — без выделения текста.
    c.addEventListener('mousedown', (e) => { if (e.shiftKey && e.target.closest('.task[data-id]')) e.preventDefault(); });
    c.addEventListener('click', (e) => {
      const trow = e.target.closest('.task[data-id]:not([data-space])');
      if (trow && (e.ctrlKey || e.metaKey || e.shiftKey || sel.size)
        && !e.target.closest('.check, .grip, .pin, .t-subs, input, select, textarea, [data-act="expand"]')) {
        e.preventDefault();
        selectClick(trow, e.shiftKey);
        return;
      }
      const per = e.target.closest('[data-period]');
      if (per) { period = per.dataset.period; if (view === 'year') view = 'journal'; renderMain(); return; }
      const ld = e.target.closest('.list-date');
      if (ld) {
        const i = $('input', ld);
        e.preventDefault();
        try { i.showPicker(); } catch { i.focus(); }
        return;
      }
      const act = e.target.closest('[data-act]');
      if (act) {
        const doc = cur();
        const li = act.closest('[data-id]');
        const a = act.dataset.act;
        if (a === 'board-scope') {
          const r = act.getBoundingClientRect();
          openCtx(r.left, r.bottom + 4, scopeItems(doc), act);
          return;
        }
        if (a === 'board-setup') { boardSheet(doc); return; }
        if (a === 'time-add') { timeSheet(doc); return; }
        if (a === 'time-edit') { timeSheet(doc, act.dataset.timeId); return; }
        if (a === 'money-m') { moneyM = act.dataset.to === today().slice(0, 7) ? '' : act.dataset.to; moneyCat = null; renderMain(); return; }
        if (a === 'money-scope') { if (act.dataset.all === '1') MS.cfg.moneyAll = true; else delete MS.cfg.moneyAll; S.saveCfg(); moneyCat = null; renderMain(); return; }
        if (a === 'money-cat') { moneyCat = moneyCat === act.dataset.cat ? null : act.dataset.cat; renderMain(); return; }
        if (a === 'money-open' || a === 'sub-open') {
          const row = act.closest('[data-sp]');
          moneyGo(row.dataset.sp);
          if (a === 'sub-open') subSheet(row.dataset.id); else recordSheet(row.dataset.id);
          return;
        }
        if (a === 'sub-add') { subSheet(); return; }
        if (a === 'money-base') {
          MS.money.setBase(act.dataset.code);
          toast(`Считаю в валюте: ${MS.money.nameOf(act.dataset.code)}. Другие валюты — кнопкой «Валюты»`);
          renderMain();
          return;
        }
        if (a === 'money-cur') {
          // «Указать курс»: валюты записей без курса попадают в список, курсор — в курс первой.
          let focus = '';
          if (act.dataset.miss) {
            const M = MS.money, C = M.cfg(), m = moneyM || today().slice(0, 7);
            const miss = [...new Set(moneyRows(doc).map((r) => r.it).filter((it) => M.ym(M.dateOf(it)) === m && M.baseOf(it, C) === null).map((it) => M.ccyOf(it, C)))];
            for (const c of miss) M.addCur(c);
            focus = miss[0] || '';
          }
          currencySheet(focus);
          return;
        }
        if (a === 'money-csv') {
          const m = moneyM || today().slice(0, 7);
          const names = Object.fromEntries(S.spaces().map((d) => [d.id, d.name]));
          const rows = moneyRows(doc).filter((r) => MS.money.ym(MS.money.dateOf(r.it)) === m);
          download(`Расходы ${m}${moneyAll() ? '' : ' — ' + doc.name}.csv`, MS.money.csv(rows, (id) => names[id] || ''), 'text/csv;charset=utf-8');
          return;
        }
        if (a === 'coll-type') { MS.cfg.collType = act.dataset.ty; S.saveCfg(); collQ = ''; renderMain(); return; }
        if (a === 'coll-new-type') { typeSheet(); return; }
        if (a === 'coll-tpl') {
          const ty = X().saveType(tplList()[+act.dataset.i]);
          MS.cfg.collType = ty.id; S.saveCfg(); render();
          toast(`Тип «${ty.name}» создан. Поля меняются кнопкой с шестерёнкой`);
          return;
        }
        if (a === 'coll-edit-type') { typeSheet(act.dataset.ty); return; }
        if (a === 'coll-open-id') { openItem(act.dataset.id); return; }
        if (a === 'secret-copy') {
          const it = li && doc && doc.items[li.dataset.id];
          const v = it && it.fields ? it.fields[act.dataset.key] : '';
          copySecret(typeof v === 'string' ? v : '');
          return;
        }
        if (a === 'coll-mode') { setCollCfg(act.dataset.ty, { mode: act.dataset.mode }); renderMain(); return; }
        if (a === 'coll-sort') {
          // Первое нажатие — по возрастанию, второе — по убыванию, третье — обычный порядок.
          const cc = collCfg(act.dataset.ty), k = act.dataset.key;
          setCollCfg(act.dataset.ty, cc.sort !== k ? { sort: k, dir: 1 } : cc.dir > 0 ? { dir: -1 } : { sort: '', dir: 1 });
          renderMain();
          const sb = $(`[data-act="coll-sort"][data-key="${CSS.escape(k)}"]`);
          if (sb) sb.focus();
          return;
        }
        if (a === 'coll-csv') {
          const ty = X().typeById(act.dataset.ty);
          if (ty) download(`${ty.name} — ${doc.name}.csv`, X().collectionCsv(doc, ty, collRows(doc, ty, collCfg(ty.id))), 'text/csv;charset=utf-8');
          return;
        }
        if (a === 'coll-add') { collAdd(doc, X().typeById(act.dataset.ty)); return; }
        if (a === 'coll-links') { linksGo(); return; }
        if (a === 'link-show') { setCollCfg(L$().TYPE_ID, { show: act.dataset.show }); renderMain(); const b = $(`[data-act="link-show"][data-show="${act.dataset.show}"]`); if (b) b.focus(); return; }
        if (a === 'link-read') {
          const it = li && doc.items[li.dataset.id];
          if (!L$().isLink(it)) return;
          const on = !L$().isRead(it), from = doc.id;
          L$().setRead(doc, it.id, on);
          renderMain();
          if (on) toast('Отмечено: прочитано', () => { const d = cur(); if (d && d.id === from) { L$().setRead(d, it.id, false); renderMain(); } });
          return;
        }
        if (a === 'coll-open') { openItem(li.dataset.id); return; }
        if (a === 'rel-open') { openItem(act.dataset.rel); return; }
        if (a === 'coll-move') { if (act.dataset.to !== undefined && !act.disabled) collSetVal(doc, li.dataset.id, act.dataset.to, act.closest('.cboard').dataset.by); return; }
        if (a === 'coll-move-menu') {
          const bd = act.closest('.cboard'), it = doc.items[li.dataset.id];
          const ty = it && X().typeById(it.kind), def = ty && ty.defs.find((x) => x.key === bd.dataset.by);
          if (!def) return;
          const here = def.options.includes(X().valueOf(it, def)) ? X().valueOf(it, def) : '';
          const r = act.getBoundingClientRect();
          openCtx(r.left, r.bottom + 4, $$('.col', bd).map((x) => [(x.dataset.val === here ? '✓ ' : '') + $('h3', x).textContent, () => { if (x.dataset.val !== here) collSetVal(doc, it.id, x.dataset.val, bd.dataset.by); }]), act);
          return;
        }
        if (a === 'today-unplan') {
          const tdoc = S.doc(li.dataset.space), t = tdoc && tdoc.items[li.dataset.id];
          if (t) {
            const was = t.plan;
            t.plan = ''; S.put(tdoc, t); render();
            toast('Убрано из плана', () => { t.plan = was; S.put(tdoc, t); render(); });
          }
          return;
        }
        if (a === 'today-done' || a === 'today-open' || a === 'plan-undone') {
          const tdoc = S.doc(li.dataset.space);
          const t = tdoc && tdoc.items[li.dataset.id];
          if (!t) return;
          if (a === 'today-open') {
            // План дня остаётся на экране: спейс задачи становится текущим, задача открывается в окне.
            if (MS.cfg.space !== li.dataset.space) { MS.cfg.space = li.dataset.space; S.saveCfg(); render(); }
            taskSheet(t.id);
          } else if (a === 'plan-undone') {
            t.done = false; t.doneAt = 0; t.status = 'todo'; S.put(tdoc, t); render();
          } else {
            const next = F().completeTask(tdoc, t);
            render();
            toast('Отмечено выполненной.' + doneHint(tdoc, t), () => {
              if (next) S.remove(tdoc, next.id);
              t.done = false; t.doneAt = 0; t.status = 'todo'; S.put(tdoc, t); render();
            });
          }
          return;
        }
        if (a === 'plan-day') { planDay = act.dataset.day === 'tomorrow' ? 'tomorrow' : 'today'; focusAfter = `[data-act="plan-day"][data-day="${planDay}"]`; renderMain(); return; }
        if (a === 'plan-time') { editPlanTime(act, li.dataset.key); return; }
        if (a === 'plan-carry') {
          const undo = MS.plan.carryOver(today());
          render();
          if (undo.length) toast(`На завтра: ${undo.length} ${plural(undo.length, 'задача', 'задачи', 'задач')}`, () => { MS.plan.undoCarry(undo); render(); });
          return;
        }
        if (a === 'move-menu') {
          const t = doc.items[li.dataset.id];
          const cols = F().boardCols(doc), here = F().statusOf(t, cols);
          const r = act.getBoundingClientRect();
          openCtx(r.left, r.bottom + 4, cols.map((c) => [(c.id === here ? '✓ ' : '') + c.name, () => {
            if (c.id === here) return;
            if (c.id === 'done') { F().completeTask(doc, t); toast('Готово. Завтра задача уйдёт с доски в «Итоги»'); }
            else F().setStatus(doc, t, c.id);
            render();
          }]), act);
          return;
        }
        if (a === 'move-status') {
          if (!act.dataset.to) return;
          const t = doc.items[li.dataset.id];
          // В «Готово» — как отметить выполненной: у повторяющейся задачи появляется следующая.
          if (act.dataset.to === 'done') { F().completeTask(doc, t); render(); toast('Готово. Завтра задача уйдёт с доски в «Итоги»'); }
          else { F().setStatus(doc, t, act.dataset.to); render(); }
          return;
        }
        if (a === 'open-journal') { view = 'journal'; render(); return; }
        if (a === 'open-year') { view = 'year'; renderMain(); return; }
        if (a === 'yr-year') {
          const back = +act.dataset.to < yrYear;
          yrYear = +act.dataset.to; renderMain();
          const bs = $$('[data-act="yr-year"]'), b = bs[back ? 0 : 1];
          if (b) (b.disabled ? bs[back ? 1 : 0] : b).focus();
          return;
        }
        if (a === 'yr-scope') { yrAll = act.dataset.scope === 'all'; renderMain(); const b = $(`[data-act="yr-scope"][data-scope="${act.dataset.scope}"]`); if (b) b.focus(); return; }
        if (a === 'yr-md' || a === 'yr-csv') {
          const r = MS.report.year(yrDocs(), yrYear);
          if (a === 'yr-md') download(yrFile('md'), MS.report.md(r, yrAllOn() ? '' : cur().name), 'text/markdown;charset=utf-8');
          else download(yrFile('csv'), MS.report.csv(r), 'text/csv;charset=utf-8');
          return;
        }
        if (a === 'trash-back' || a === 'trash-forget') {
          const id = act.closest('[data-trash]').dataset.trash;
          if (a === 'trash-back') { F().restoreFromTrash(doc, id); render(); toast('Возвращено'); return; }
          if (!confirm('Удалить навсегда? Вернуть будет нельзя.')) return;
          const gone = MS.files.listOf(doc.items[id]);
          F().forget(doc, id); render();
          gone.forEach((f) => MS.files.purge(f).catch(() => {})); // файлы записи — из хранилища тоже
          return;
        }
        if (a === 'trash-empty') {
          const all = F().trashOf(doc);
          if (!confirm(`Удалить навсегда всё из корзины (${all.length})? Вернуть будет нельзя.`)) return;
          all.forEach((it) => F().forget(doc, it.id)); render(); toast('Корзина очищена');
          return;
        }
        if (a === 'tag') { tagFilter = tagFilter === act.dataset.tag ? '' : act.dataset.tag; renderMain(); return; }
        if (a === 'pin-note') { F().togglePin(doc, li.dataset.id); render(); return; }
        if (a === 'off-toggle') {
          if (MS.days.listDays(doc).some((d) => d.date === act.dataset.day)) MS.days.removeDay(doc, act.dataset.day);
          else MS.days.setDay(doc, act.dataset.day, 'выход');
          render(); return;
        }
        if (a === 'off-del') { MS.days.removeDay(doc, act.dataset.day); render(); return; }
        if (a === 'ics') { download(`${doc.name}.ics`, MS.days.toIcs(doc), 'text/calendar'); return; }
        if (a === 'toggle') toggleTask(li);
        else if (a === 'expand') {
          const id = li.dataset.id;
          if (expanded.has(id)) expanded.delete(id); else { expanded.add(id); justOpened = id; }
          render();
          justOpened = null;
        } else if (a === 'sub-toggle') {
          const task = doc.items[li.dataset.id];
          const s = task.subs[+act.dataset.sub];
          s.d = !s.d;
          S.put(doc, task);
          render();
        } else if (a === 'open') taskSheet(li.dataset.id);
        else if (a === 'pin') pinTask(doc, li.dataset.id);
        else if (a === 'play') playTask(doc, li.dataset.id);
        else if (a === 'add-list') {
          const l = S.put(doc, { id: MS.uid(), type: 'list', name: 'Новый список', order: Math.max(0, ...listsOf(doc).map((x) => x.order || 0)) + 1 });
          render();
          const inp = $(`[data-list-name="${esc(l.id)}"]`);
          if (inp) { inp.focus(); inp.select(); }
        } else if (a === 'add-today' || a === 'add-day-list') {
          const l = addDayList(doc, a === 'add-today' ? today() : calDay);
          focusAfter = `[data-add="${esc(l.id)}"] input`;
          render();
        } else if (a === 'go-cal') {
          view = 'calendar';
          render();
        } else if (a === 'list-view') {
          const items = listViewItems(doc, act.dataset.id);
          const r = act.getBoundingClientRect();
          if (items) openCtx(r.left, r.bottom + 4, items, act);
        } else if (a === 'del-list') {
          const id = act.dataset.id;
          const inside = tasksOf(doc).filter((t) => t.listId === id);
          const fallback = listsOf(doc).find((l) => l.id !== id);
          const prev = S.remove(doc, id);
          inside.forEach((t) => { t.listId = fallback.id; S.put(doc, t); });
          render();
          toast(inside.length ? `Список удалён, задачи перенесены в «${fallback.name}»` : 'Список удалён', () => {
            S.put(doc, prev);
            inside.forEach((t) => { t.listId = id; S.put(doc, t); });
            render();
          });
        } else if (a === 'new-note') noteSheet();
        else if (a === 'open-note') noteSheet(li.dataset.id);
        else if (a === 'copy-note') copyText(doc.items[li.dataset.id].body);
        else if (a === 'cal-prev') { calMonth = new Date(calMonth.getFullYear(), calMonth.getMonth() - 1, 1); renderMain(); }
        else if (a === 'cal-next') { calMonth = new Date(calMonth.getFullYear(), calMonth.getMonth() + 1, 1); renderMain(); }
        else if (a === 'cal-today') { const n = new Date(); calMonth = new Date(n.getFullYear(), n.getMonth(), 1); calDay = today(); renderMain(); }
        else if (a === 'copy-report') copyText(reportMd(doc));
        else if (a === 'save-report') download(`сделано-${doc.name}-${today()}.md`, reportMd(doc), 'text/markdown');
        return;
      }
      const cell = e.target.closest('[data-day]');
      if (cell) { calDay = cell.dataset.day; renderMain(); }
    });

    c.addEventListener('error', (e) => {
      const t = e.target;
      if (t && t.tagName === 'IMG' && t.parentElement && t.parentElement.classList.contains('lc-pic')) t.remove();
      else if (t && t.tagName === 'IMG' && t.classList.contains('lp-img')) t.remove();
    }, true);

    c.addEventListener('submit', (e) => {
      e.preventDefault();
      const f = e.target;
      if (f.dataset.gate) { submitGate(f); return; }
      if (f.matches('[data-vault-fix]')) { fixVault(f, f.elements.p1.value); return; }
      if (f.matches('[data-link-add]')) {
        const q = f.elements.q.value.trim();
        if (!q) return;
        const r = saveLink(cur(), q);
        if (r.error) { f.elements.q.focus(); return; }
        f.elements.q.value = '';
        if (r.item) { focusAfter = '[data-link-add] input'; render(); }
        return;
      }
      if (f.matches('[data-money-add]')) {
        const q = f.elements.q.value.trim();
        if (!q) return;
        const ex = addExpense(cur(), q);
        if (!ex) { f.elements.q.focus(); return; }
        const m = MS.money.ym(MS.money.dateOf(ex));
        moneyM = m === today().slice(0, 7) ? '' : m;
        moneyCat = null;
        focusAfter = '[data-money-add] input';
        render();
        return;
      }
      if (f.matches('[data-off-import]')) {
        const r = MS.days.importText(cur(), f.elements.text.value);
        const bad = r.bad.map((b) => b.line).join(', ');
        toast(`Добавлено дней: ${r.added}` + (bad ? `. Не поняли строки ${bad}: проверьте дату` : ''));
        render();
        return;
      }
      const doc = cur();
      const title = f.elements.title ? f.elements.title.value.trim() : '';
      if (!title) return;
      if (f.dataset.addSub) {
        const task = doc.items[f.dataset.addSub];
        task.subs = task.subs || [];
        task.subs.push({ t: title, d: false });
        S.put(doc, task);
        focusAfter = `[data-add-sub="${esc(task.id)}"] input`;
      } else if ((f.dataset.add || f.dataset.addDay) && /^[-−]\d/.test(title) && !hidden('money') && !MS.money.parse(title, today()).error) {
        // «-500 кофе #еда» в строке новой задачи — это расход, а не задача.
        addExpense(doc, title);
        focusAfter = `[data-add${f.dataset.add ? '' : '-day'}="${esc(f.dataset.add || f.dataset.addDay)}"] input`;
      } else if (f.dataset.add || f.dataset.addDay) {
        // Быстрый ввод: «позвонить завтра #работа» сразу получает срок, название остаётся как написано.
        const nowD = new Date();
        const q = F().parseQuick(title, today(), nowD.getHours() * 60 + nowD.getMinutes());
        let listId = f.dataset.add;
        if (!listId) {
          const day = f.dataset.addDay;
          listId = (listsOf(doc).find((x) => x.date === day) || addDayList(doc, day)).id;
        }
        const nt = addTask(doc, listId, q.title, q.due);
        if (q.time) { nt.time = q.time; S.put(doc, nt); }
        focusAfter = `[data-add="${esc(listId)}"] input`;
        if (q.due) toast('Срок: ' + dueText(nt));
      }
      render();
    });

    c.addEventListener('input', (e) => {
      if (e.target.id === 'coll-q') {
        collQ = e.target.value;
        renderMain();
        const i = $('#coll-q');
        if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); }
        return;
      }
      if (e.target.id === 'notes-q') {
        notesQ = e.target.value;
        renderMain();
        const i = $('#notes-q');
        if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); }
        return;
      }
      if (e.target.id === 'handoff') {
        const doc = cur();
        doc.handoff = { text: e.target.value, ...S.stamp() };
        S.save(doc.id);
        $('#handoff-at').textContent = 'Обновлено только что';
      }
    });

    c.addEventListener('change', (e) => {
      if (e.target.id === 'notes-sort') { MS.cfg.noteSort = e.target.value; S.saveCfg(); renderMain(); return; }
      if (e.target.id === 'coll-by') { setCollCfg(e.target.dataset.ty, { by: e.target.value }); renderMain(); return; }
      if (e.target.id === 'j-list') { jList = e.target.value; renderMain(); return; }
      if (e.target.id === 'j-tag') { jTag = e.target.value; renderMain(); return; }
      if (e.target.dataset.tplApply !== undefined) {
        const name = e.target.value;
        if (name) {
          const list = F().applyTemplate(cur(), name);
          if (list) { focusAfter = `[data-list="${esc(list.id)}"] input`; toast('Список создан из шаблона'); }
          render();
        }
        return;
      }
      const dateOf = e.target.dataset.listDate;
      if (dateOf) {
        const doc = cur();
        const l = doc.items[dateOf];
        l.date = e.target.value || '';
        S.put(doc, l);
        if (view === 'calendar' && l.date) { calDay = l.date; calMonth = new Date(parseD(l.date).getFullYear(), parseD(l.date).getMonth(), 1); }
        render();
        return;
      }
      const id = e.target.dataset.listName;
      if (!id) return;
      const doc = cur();
      const l = doc.items[id];
      const name = e.target.value.trim();
      if (name) { l.name = name; S.put(doc, l); } else e.target.value = l.name;
    });

    c.addEventListener('keydown', (e) => {
      if (e.target.id === 'notes-q' && e.key === 'Escape' && e.target.value) {
        e.stopPropagation(); notesQ = ''; renderMain(); const i = $('#notes-q'); if (i) i.focus(); return;
      }
      // Порядок задач с клавиатуры: стрелки на ручке переставляют задачу в своём списке.
      if (e.target.matches && e.target.matches('[data-grip]') && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
        e.preventDefault();
        const li = e.target.closest('.task');
        const sib = e.key === 'ArrowUp' ? li.previousElementSibling : li.nextElementSibling;
        if (!sib || !sib.classList.contains('task')) return;
        const lis = [...li.parentElement.children];
        const i = lis.indexOf(li), j = lis.indexOf(sib);
        [lis[i], lis[j]] = [lis[j], lis[i]];
        saveRowOrder(li.parentElement, lis);
        focusAfter = `[data-id="${esc(li.dataset.id)}"] [data-grip]`;
        render();
        return;
      }
      if (e.key === 'Enter' && e.target.dataset.listName) e.target.blur();
      if ((e.key === 'Enter' || e.key === ' ') && e.target.dataset.day) { calDay = e.target.dataset.day; renderMain(); }
    });

    c.addEventListener('pointerdown', (e) => {
      const g = e.target.closest('[data-grip]');
      if (g && e.button === 0) startDrag(e, g);
      // Доска: карточку тянут мышью или пером. Пальцем — нет: мешало бы листать; на телефоне есть кнопки статуса.
      const card = e.target.closest('.board .card');
      if (card && e.button === 0 && e.pointerType !== 'touch' && !e.target.closest('.status-seg')) startCardDrag(e, card);
    });

    // Календарь: перенос задачи на другой день.
    c.addEventListener('dragstart', (e) => {
      const ev = e.target.closest && e.target.closest('[data-ev], [data-evlist]');
      if (ev) { e.dataTransfer.setData('text/plain', ev.dataset.ev || ev.dataset.evlist); e.dataTransfer.effectAllowed = 'move'; }
    });
    c.addEventListener('dragover', (e) => {
      const cell = e.target.closest && e.target.closest('[data-day]');
      if (!cell) return;
      e.preventDefault();
      $$('.cell.drop', c).forEach((x) => x !== cell && x.classList.remove('drop'));
      cell.classList.add('drop');
    });
    c.addEventListener('dragleave', (e) => {
      const cell = e.target.closest && e.target.closest('[data-day]');
      if (cell && !cell.contains(e.relatedTarget)) cell.classList.remove('drop');
    });
    c.addEventListener('drop', (e) => {
      const cell = e.target.closest && e.target.closest('[data-day]');
      const id = e.dataTransfer.getData('text/plain');
      if (!cell || !id) return;
      e.preventDefault();
      const doc = cur();
      const t = doc.items[id];
      if (!t || t.deleted) return;
      // Список переезжает на другой день целиком, отдельная задача получает срок.
      if (t.type === 'list') t.date = cell.dataset.day; else t.due = cell.dataset.day;
      S.put(doc, t);
      calDay = cell.dataset.day;
      renderMain();
    });

    $('#fab').addEventListener('click', () => {
      const note = $('[data-act="new-note"]', c);
      if (note) { note.click(); return; }
      const i = $('.add input', c);
      if (!i) return;
      i.scrollIntoView({ block: 'center', behavior: reduced() ? 'auto' : 'smooth' });
      i.focus({ preventScroll: true });
    });
    $('#fab').addEventListener('animationend', (e) => e.currentTarget.classList.remove('fab-in'));

    $('#selbar').addEventListener('click', (e) => { const b = e.target.closest('[data-sel]'); if (b) selAction(b.dataset.sel, b); });
    $('#scrim').addEventListener('click', closeSheet);
    $('#sheet').addEventListener('click', (e) => { if (e.target.closest('[data-close]')) closeSheet(); });
    $('#panel').addEventListener('click', (e) => { if (e.target.closest('[data-close]')) closePanel(); });
    bindCtx(c);
    bindPalette();
    setTimeout(remindTick, 2000);
    F().pruneTrash();
    setInterval(remindTick, 30000);
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') remindTick(); });
    // Окно сузили: панели больше нет места, закрываем её (правки уже сохранены).
    wideMQ.addEventListener('change', (e) => { if (!e.matches) closePanel(); renderSide(); }); // «Ещё»: группа в панели или меню

    // В «Ссылках» адрес можно вставить прямо на страницу (Ctrl+V), не попадая в строку.
    document.addEventListener('paste', (e) => {
      if (view !== 'coll' || query || palOpen() || document.body.classList.contains('sheet-open')) return;
      const t = e.target;
      if (t && t.closest && t.closest('input, textarea, select, [contenteditable="true"]')) return;
      const ty = collType();
      if (!ty || ty.id !== L$().TYPE_ID) return;
      const text = (e.clipboardData && e.clipboardData.getData('text/plain')) || '';
      if (!L$().extractUrl(text)) return;
      e.preventDefault();
      const r = saveLink(cur(), text);
      if (r.item) render();
    });

    document.addEventListener('keydown', (e) => {
      if (palOpen()) return; // клавиши палитры обрабатывает она сама
      if (e.key === 'Escape') {
        if (ctxOpen()) closeCtx(true);
        else if (sel.size && !document.body.classList.contains('sheet-open')) clearSel();
        else if (noteWide()) setNoteWide(false);
        else closeSheet();
        return;
      }
      const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName);
      if (typing || e.metaKey || e.ctrlKey || e.altKey) return;
      // Shift + стрелки на задаче — расширить выбор; Delete при выборе — удалить выбранные.
      const onRow = document.activeElement.matches && document.activeElement.matches('#content .task[data-id]:not([data-space]) [data-act="open"]');
      if (e.shiftKey && (e.key === 'ArrowDown' || e.key === 'ArrowUp') && onRow) {
        e.preventDefault();
        const from = document.activeElement.closest('[data-id]').dataset.id;
        sel.add(from); if (!selAnchor) selAnchor = from;
        if (stepItem(e.key === 'ArrowDown' ? 1 : -1)) { const r = document.activeElement.closest('.task[data-id]'); if (r) sel.add(r.dataset.id); }
        paintSel();
        return;
      }
      if (sel.size && (e.key === 'Delete' || e.key === 'Backspace') && !document.body.classList.contains('sheet-open')) {
        e.preventDefault(); selAction('del', $('[data-sel="del"]')); return;
      }
      if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && !document.body.classList.contains('sheet-open') && !ctxOpen()
        && !(document.activeElement.matches && document.activeElement.matches('[data-grip]'))) {
        if (stepItem(e.key === 'ArrowDown' ? 1 : -1)) e.preventDefault();
        return;
      }
      if (rowKey(e)) return;
      if (e.key === '/') { e.preventDefault(); $('#search').focus(); }
      if (e.key === '?') { e.preventDefault(); keysSheet(); return; } // и в английской (Shift+/), и в русской (Shift+7) раскладке
      if (e.key === 'n' || e.key === 'т') {
        const i = $('.add input', $('#content'));
        if (i) { e.preventDefault(); i.focus(); }
      }
    });

    ['pointerdown', 'keydown'].forEach((ev) => document.addEventListener(ev, armAutoLock, { passive: true }));

    MS.onChange = () => MS.sync.schedule();
    MS.onSync = (changed) => {
      if (changed) F().scrubPurgedBackups(); // синхронизация могла принести записи, ушедшие в сейф
      // С другого устройства могла прийти подписка, а у этого мог смениться день.
      if (MS.money.chargeAll(today())) changed = true;
      // Таймер могли запустить или остановить на другом устройстве.
      MS.time.refreshMirror();
      showTimer();
      renderSide();
      if (MS.sync.state.inbox) {
        const n = MS.sync.state.inbox;
        MS.sync.state.inbox = 0;
        toast(`Из входящих: ${n} ${plural(n, 'новая запись', 'новые записи', 'новых записей')} в «${(MS.inbox.space() || {}).name || ''}»`);
      }
      if (MS.sync.state.status === 'ok') MS.share.cleanupExpired().catch(() => { /* нет права на gists или нет связи: попробуем позже */ });
      const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName);
      const conflictChanged = isVault() && shownConflict !== MS.sync.state.vaultConflict;
      if ((changed || conflictChanged) && !typing && !document.body.classList.contains('sheet-open')) renderMain();
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', lockVault);
    // Память браузера кончилась даже после чистки копий и истории: правки на этом устройстве не сохраняются.
    let fullShownAt = 0;
    MS.onStorageFull = () => {
      if (Date.now() - fullShownAt < 30000) return;
      fullShownAt = Date.now();
      toast(MS.sync.configured()
        ? 'Память браузера заполнена: правки не сохраняются на этом устройстве. Они уйдут на GitHub при синхронизации.'
        : 'Память браузера заполнена: правки не сохраняются. Сохраните копию в настройках.');
    };
    // Просим браузер не стирать данные приложения при нехватке места на диске.
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
    window.addEventListener('focus', () => {
      if (MS.money.chargeAll(today()) && !document.body.classList.contains('sheet-open')) renderMain();
      if (MS.sync.configured() && Date.now() - MS.sync.state.at > 60000) MS.sync.now();
    });
    window.addEventListener('online', () => MS.sync.now());
    setInterval(renderSide, 60000);
  }

  // ---------- запуск ----------
  S.init();
  SH$().keepAll(); // чистые копии общих спейсов только для чтения
  F().migrateTemplates();
  MS.time.init();
  MS.money.chargeAll(today());
  F().backupIfDue(today());
  F().scrubPurgedBackups();
  bind();
  render();
  showTimer();
  {
    const got = MS.inbox.fromQuery(location.search);
    if (got) { history.replaceState(null, '', location.pathname + location.hash); inboxSheet(got); }
  }
  MS.sync.now();
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }

