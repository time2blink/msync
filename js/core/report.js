import { MS } from './state.js';
import './store.js';
import './money.js';
// Итоги года (этап 9): сделанные задачи, учтённое время, расходы и новые заметки за календарный год.
// Считается на лету из данных спейсов, ничего не хранит. Сейф не считается: его записи не должны
// попадать в общий отчёт, а время и расходы в сейфе не ведутся.

const S = () => MS.store;
const M = () => MS.money;
const pad = (n) => String(n).padStart(2, '0');
const dstr = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const r2 = (n) => Math.round(n * 100) / 100;
export const MONTHS = ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'];
export const MONTHS_SHORT = ['янв', 'фев', 'мар', 'апр', 'май', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];
const zeros = () => Array(12).fill(0);
const plural = (n, one, few, many) => { const a = n % 10, b = n % 100; return a === 1 && b !== 11 ? one : a >= 2 && a <= 4 && (b < 12 || b > 14) ? few : many; };

// Итоги года по спейсам docs. Задача считается в день закрытия (doneAt), время — в день записи,
// расход — в день траты (в основной валюте; доходы не считаются), заметка — в день создания. Удалённое (в корзине) не считается.
export function year(docs, y) {
  y = +y;
  const Y = String(y);
  const days = new Map(); // 'ГГГГ-ММ-ДД' → сколько задач закрыто
  const out = {
    year: y,
    tasks: { total: 0, months: zeros(), days },
    time: { total: 0, months: zeros() },
    money: { total: 0, months: zeros(), count: 0, cats: [] },
    notes: { total: 0, months: zeros() },
    spaces: [],
  };
  const cats = new Map();
  const mc = M().cfg(); // валюты (этап 14): расходы — в основной валюте, без курса не считаются
  for (const doc of docs) {
    if (!doc || doc.id === MS.VAULT) continue;
    const sp = { id: doc.id, name: doc.name, color: doc.color, tasks: 0, minutes: 0, money: 0 };
    for (const it of Object.values(doc.items)) {
      if (!it || it.deleted) continue;
      if (it.type === 'task') {
        if (!it.done || !(it.doneAt > 0)) continue;
        const d = dstr(new Date(it.doneAt));
        if (d.slice(0, 4) !== Y) continue;
        days.set(d, (days.get(d) || 0) + 1);
        out.tasks.months[+d.slice(5, 7) - 1]++;
        out.tasks.total++;
        sp.tasks++;
      } else if (it.type === 'time') {
        if (typeof it.date !== 'string' || it.date.slice(0, 4) !== Y) continue;
        const m = Math.max(0, Math.round(+it.minutes) || 0);
        out.time.months[+it.date.slice(5, 7) - 1] += m;
        out.time.total += m;
        sp.minutes += m;
      } else if (it.type === 'note') {
        if (!(it.createdAt > 0)) continue;
        const c = new Date(it.createdAt);
        if (c.getFullYear() !== y) continue;
        out.notes.months[c.getMonth()]++;
        out.notes.total++;
      } else if (M().isExpense(it)) {
        const d = M().dateOf(it);
        if (d.slice(0, 4) !== Y) continue;
        const a = M().baseOf(it, mc);
        if (a === null) continue;
        out.money.months[+d.slice(5, 7) - 1] += a;
        out.money.total += a;
        out.money.count++;
        sp.money += a;
        const c = M().catOf(it);
        cats.set(c, (cats.get(c) || 0) + a);
      }
    }
    sp.money = r2(sp.money);
    out.spaces.push(sp);
  }
  out.money.total = r2(out.money.total);
  out.money.months = out.money.months.map(r2);
  out.money.cats = [...cats].map(([cat, sum]) => ({ cat, sum: r2(sum) }))
    .sort((a, b) => b.sum - a.sum || a.cat.localeCompare(b.cat, 'ru'));
  // Самый длинный ряд дней подряд с закрытыми задачами, лучший день и лучший месяц.
  const sorted = [...days.keys()].sort();
  let streak = 0, run = 0, prev = null;
  for (const d of sorted) {
    const [yy, mm, dd] = d.split('-').map(Number);
    run = prev && dstr(new Date(yy, mm - 1, dd - 1)) === prev ? run + 1 : 1;
    streak = Math.max(streak, run);
    prev = d;
  }
  let best = null;
  for (const [d, n] of days) if (!best || n > best.n || (n === best.n && d < best.date)) best = { date: d, n };
  const bm = out.tasks.months.reduce((b, n, i) => (n > (b ? out.tasks.months[b.i] : 0) ? { i } : b), null);
  out.tasks.activeDays = days.size;
  out.tasks.streak = streak;
  out.tasks.bestDay = best;
  out.tasks.bestMonth = bm ? bm.i : -1;
  return out;
}

// Есть ли за год хоть что-то: пустой год экран показывает подсказкой, а не нулевыми графиками.
export const empty = (r) => !r.tasks.total && !r.time.total && !r.money.total && !r.notes.total;

// Годы, за которые есть данные (и текущий): для переключателя года.
export function years(docs) {
  const ys = new Set([new Date().getFullYear()]);
  for (const doc of docs) {
    if (!doc || doc.id === MS.VAULT) continue;
    for (const it of Object.values(doc.items)) {
      if (!it || it.deleted) continue;
      if (it.type === 'task' && it.done && it.doneAt > 0) ys.add(new Date(it.doneAt).getFullYear());
      else if (it.type === 'time' && typeof it.date === 'string') ys.add(+it.date.slice(0, 4));
      else if (it.type === 'note' && it.createdAt > 0) ys.add(new Date(it.createdAt).getFullYear());
      else if (M().isExpense(it)) ys.add(+M().dateOf(it).slice(0, 4));
    }
  }
  return [...ys].filter((n) => n >= 2000 && n <= 2100).sort((a, b) => a - b);
}

// Изменение к прошлому году в процентах (целое со знаком) или null, если сравнивать не с чем.
export function delta(now, before) {
  if (!before) return null;
  return Math.round(((now - before) / before) * 100);
}

const hm = (min) => {
  const h = Math.floor(min / 60), m = min % 60;
  return h ? `${h} ч${m ? ' ' + m + ' мин' : ''}` : `${m} мин`;
};
const money = (n) => n.toLocaleString('ru-RU', { maximumFractionDigits: 2 }) + ' ' + M().currency();

// Отчёт в Markdown: итоги, таблица по месяцам, спейсы и категории расходов.
export function md(r, scopeName) {
  const L = [`# Итоги ${r.year} года${scopeName ? ' — ' + scopeName : ''}`, ''];
  L.push(`- Задач сделано: ${r.tasks.total}${r.tasks.activeDays ? ` (дней с выполненными задачами: ${r.tasks.activeDays}, подряд до ${r.tasks.streak})` : ''}`);
  if (r.time.total) L.push(`- Время учтено: ${hm(r.time.total)}`);
  if (r.money.total) L.push(`- Расходы: ${money(r.money.total)} (${r.money.count} ${plural(r.money.count, 'запись', 'записи', 'записей')})`);
  L.push(`- Заметок создано: ${r.notes.total}`);
  L.push('', '## По месяцам', '', '| Месяц | Задачи | Время | Расходы | Заметки |', '|---|---:|---:|---:|---:|');
  for (let i = 0; i < 12; i++) {
    L.push(`| ${MONTHS[i]} | ${r.tasks.months[i]} | ${r.time.months[i] ? hm(r.time.months[i]) : '—'} | ${r.money.months[i] ? money(r.money.months[i]) : '—'} | ${r.notes.months[i]} |`);
  }
  const sp = r.spaces.filter((s) => s.tasks || s.minutes || s.money);
  if (sp.length > 1) {
    L.push('', '## По спейсам', '', '| Спейс | Задачи | Время | Расходы |', '|---|---:|---:|---:|');
    for (const s of sp) L.push(`| ${s.name} | ${s.tasks} | ${s.minutes ? hm(s.minutes) : '—'} | ${s.money ? money(s.money) : '—'} |`);
  }
  if (r.money.cats.length) {
    L.push('', '## Расходы по категориям', '');
    for (const c of r.money.cats) L.push(`- ${c.cat || 'Без категории'}: ${money(c.sum)}`);
  }
  return L.join('\n') + '\n';
}

// CSV по месяцам для Excel: разделитель «;», дробная часть через запятую.
export function csv(r) {
  const q = (s) => (/[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);
  const rows = [['Месяц', 'Задачи', 'Минуты', 'Расходы', 'Заметки']];
  for (let i = 0; i < 12; i++) rows.push([`${MONTHS[i]} ${r.year}`, r.tasks.months[i], r.time.months[i], String(r.money.months[i]).replace('.', ','), r.notes.months[i]]);
  rows.push(['Итого', r.tasks.total, r.time.total, String(r.money.total).replace('.', ','), r.notes.total]);
  return '﻿' + rows.map((x) => x.map((v) => q(String(v))).join(';')).join('\r\n') + '\r\n';
}

export const report = { MONTHS, MONTHS_SHORT, year, empty, years, delta, md, csv };
MS.report = report;
