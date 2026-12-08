// Правка разметки в тексте заметки: панель оформления и Tab в списках.
// Функции чистые: получают текст и выделение, возвращают, какой кусок заменить и что выделить после.
// Само поле правит app.js — одной вставкой, чтобы Ctrl+Z отменял оформление целиком.

// Метки начала строки, которые ставит панель. Все взаимоисключающие: «Цитата» на пункте списка
// заменяет метку списка, а не добавляется к ней (разметка заметок не умеет список внутри цитаты).
const LINE = { h1: '# ', h2: '## ', h3: '### ', ul: '- ', ol: '1. ', check: '- [ ] ', quote: '> ' };
// Оформление текста: что ставить до и после, и подсказка, если ничего не выделено.
const WRAP = {
  bold: ['**', '**', 'текст'], italic: ['*', '*', 'текст'], strike: ['~~', '~~', 'текст'], mark: ['==', '==', 'текст'],
  code: ['`', '`', 'код'], link: ['[', '](https://)', 'текст'], wiki: ['[[', ']]', 'название'],
};
const LINE_RE = /^(\s*)(#{1,6}\s+|[-*+]\s+\[[ xX]\]\s+|[-*+]\s+|\d{1,4}[.)]\s+|>\s?)?/;
const LIST_RE = /^\s*(?:[-*+]|\d{1,4}[.)])\s/;
const FENCE_RE = /^\s*```/;

const kindOf = (pfx) => {
  if (!pfx) return '';
  if (pfx[0] === '#') return 'h' + pfx.trim().length;
  if (pfx[0] === '>') return 'quote';
  if (/^\d/.test(pfx)) return 'ol';
  return pfx.includes('[') ? 'check' : 'ul';
};

// Начало и конец строки, в которой стоит позиция i. lastIndexOf с отрицательным началом
// ищет с нуля и нашёл бы перевод строки в позиции 0, поэтому i = 0 разбираем отдельно.
const lineStart = (v, i) => (i > 0 ? v.lastIndexOf('\n', i - 1) + 1 : 0);
const lineEnd = (v, i) => { const k = v.indexOf('\n', i); return k < 0 ? v.length : k; };

// Целые строки, которых касается выделение. Выделение до начала следующей строки
// (тройной клик, Shift+↓) эту следующую строку не захватывает.
function lineRange(v, s, e) {
  if (e > s && v[e - 1] === '\n') e--;
  return [lineStart(v, s), lineEnd(v, e)];
}

// Одна строка с курсором: курсор остаётся на том же месте текста, сдвинувшись вместе с меткой.
const shift = (pos, from, oldHead, newHead) => from + newHead + Math.max(0, pos - from - oldHead);

function applyLine(kind, v, s, e) {
  const [from, to] = lineRange(v, s, e);
  const parsed = v.slice(from, to).split('\n').map((raw) => {
    const m = raw.match(LINE_RE);
    return { raw, ind: m[1], head: m[0].length, rest: raw.slice(m[0].length), kind: kindOf(m[2]), empty: !raw.trim() };
  });
  // Пустые строки между абзацами не трогаем, кроме случая, когда курсор стоит на пустой строке.
  const allEmpty = parsed.every((p) => p.empty);
  const touched = parsed.filter((p) => allEmpty || !p.empty);
  const off = touched.every((p) => p.kind === kind);
  const heading = kind[0] === 'h';
  // Нумерация с единицы на каждом уровне отступа. Если строка над выделением — пункт
  // нумерованного списка, счёт продолжается с него.
  const num = {};
  if (from > 0) {
    const pm = v.slice(lineStart(v, from - 1), from - 1).match(/^(\s*)(\d{1,4})[.)]\s/);
    if (pm) num[pm[1].length] = +pm[2];
  }
  const out = parsed.map((p) => {
    if (!allEmpty && p.empty) return p.raw;
    // Заголовок с отступом разметка не узнаёт, поэтому у заголовков отступ убираем.
    const ind = heading ? '' : p.ind;
    if (off) return ind + p.rest;
    if (kind === 'ol') {
      const d = p.ind.length;
      for (const k of Object.keys(num)) if (+k > d) delete num[k]; // вернулись на уровень выше — вложенный счёт заново
      num[d] = (num[d] || 0) + 1;
      return p.ind + num[d] + '. ' + p.rest;
    }
    return ind + LINE[kind] + p.rest;
  });
  const text = out.join('\n');
  if (parsed.length === 1) {
    const head = text.length - parsed[0].rest.length;
    return { from, to, text, sel: [shift(s, from, parsed[0].head, head), shift(e, from, parsed[0].head, head)] };
  }
  return { from, to, text, sel: [from, from + text.length] };
}

// Звёздочки: жирный и курсив пишутся одним знаком, поэтому смотрим длину серии.
// 2 и больше — есть жирный, нечётная (1 или 3) — есть курсив; ***текст*** — оба сразу.
const starsFit = (kind, n) => (kind === 'bold' ? n >= 2 : n % 2 === 1);
const tailStars = (s) => s.length - s.replace(/\*+$/, '').length;
const headStars = (s) => s.length - s.replace(/^\*+/, '').length;

// Оформление снаружи текста: left — что до него в строке, right — что после.
// Возвращает, сколько знаков снять слева и справа, или null.
function outer(kind, left, right) {
  if (kind === 'bold' || kind === 'italic') {
    const w = kind === 'bold' ? 2 : 1;
    return starsFit(kind, Math.min(tailStars(left), headStars(right))) ? [w, w] : null;
  }
  if (kind === 'link') {
    const m = left.endsWith('[') && !left.endsWith('[[') && right.match(/^\]\([^)\s]*\)/);
    return m ? [1, m[0].length] : null;
  }
  const [pre, post] = WRAP[kind];
  return left.endsWith(pre) && right.startsWith(post) ? [pre.length, post.length] : null;
}

// Оформление внутри куска (метки выделены вместе с текстом): текст без меток или null.
function strip(kind, seg) {
  if (kind === 'bold' || kind === 'italic') {
    const w = kind === 'bold' ? 2 : 1;
    const n = Math.min(headStars(seg), tailStars(seg));
    return starsFit(kind, n) && seg.length > 2 * n ? seg.slice(w, seg.length - w) : null;
  }
  if (kind === 'link') { const m = seg.match(/^\[([^\]\n]*)\]\([^)\s]*\)$/); return m ? m[1] : null; }
  const [pre, post] = WRAP[kind];
  return seg.length > pre.length + post.length && seg.startsWith(pre) && seg.endsWith(post)
    ? seg.slice(pre.length, seg.length - post.length) : null;
}

function applyWrap(kind, v, s, e) {
  const [pre, post, ph] = WRAP[kind];
  const sel = v.slice(s, e);
  if (!sel.includes('\n')) {
    const inner = sel ? strip(kind, sel) : null;
    if (inner != null) return { from: s, to: e, text: inner, sel: [s, s + inner.length] };
    const o = outer(kind, v.slice(lineStart(v, s), s), v.slice(e, lineEnd(v, e)));
    if (o) return { from: s - o[0], to: e + o[1], text: sel, sel: [s - o[0], s - o[0] + sel.length] };
    // Пробелы по краям выделения оставляем снаружи: «** текст **» разметка не поймёт.
    const lead = sel.match(/^\s*/)[0];
    const trail = sel.slice(lead.length).match(/\s*$/)[0];
    const core = sel.slice(lead.length, sel.length - trail.length);
    const body = core || ph;
    const text = lead + pre + body + post + trail;
    const a = s + lead.length + pre.length;
    // У ссылки с готовым текстом выделяем адрес: его и нужно вписать следующим.
    if (kind === 'link' && core) return { from: s, to: e, text, sel: [a + body.length + 2, a + body.length + 2 + 'https://'.length] };
    return { from: s, to: e, text, sel: [a, a + body.length] };
  }
  // Несколько строк: каждая оформляется отдельно. Метку списка, заголовка или цитаты
  // в начале строки оставляем снаружи, пустые строки пропускаем.
  const first = s === lineStart(v, s);
  const parts = sel.split('\n').map((seg, i) => {
    const head = (i > 0 || first ? seg.match(LINE_RE)[0] : '') || seg.match(/^\s*/)[0];
    const rest = seg.slice(head.length);
    const trail = rest.match(/\s*$/)[0];
    return { head, core: rest.slice(0, rest.length - trail.length), trail };
  });
  const live = parts.filter((p) => p.core);
  if (!live.length) return null;
  const off = live.every((p) => strip(kind, p.core) != null);
  const text = parts.map((p) => {
    if (!p.core) return p.head + p.trail;
    const inner = strip(kind, p.core);
    // Снимаем со всех, если оформлены все; иначе оформляем только ещё не оформленные.
    return p.head + (off ? inner : inner != null ? p.core : pre + p.core + post) + p.trail;
  }).join('\n');
  return { from: s, to: e, text, sel: [s, s + text.length] };
}

// Разделитель — отдельной строкой под текущей; на пустой строке встаёт в неё саму.
// Нажатие на строке-разделителе убирает её.
function applyHr(v, s, e) {
  const ls = lineStart(v, e), le = lineEnd(v, e);
  const line = v.slice(ls, le);
  if (/^\s*-{3,}\s*$/.test(line)) {
    const a = ls > 0 ? ls - 1 : ls, b = ls > 0 ? le : Math.min(le + 1, v.length);
    return { from: a, to: b, text: '', sel: [a, a] };
  }
  const text = (line.trim() ? '\n---' : '---') + (le === v.length ? '\n' : '');
  return { from: le, to: le, text, sel: [le + text.length, le + text.length] };
}

// Блок кода: строки ``` над и под выделенными строками. Если выделение уже внутри блока
// (или на его строке ```), блок снимается: обе строки ``` удаляются, текст остаётся.
function applyFence(v, s, e) {
  const [from, to] = lineRange(v, s, e);
  const rows = []; // [начало, конец] каждой строки
  for (let i = 0; i <= v.length;) { const j = lineEnd(v, i); rows.push([i, j]); i = j + 1; }
  const fence = (r) => FENCE_RE.test(v.slice(rows[r][0], rows[r][1]));
  const r0 = rows.findIndex((r) => r[0] === from), r1 = rows.findIndex((r) => r[1] === to);
  // Строки ``` идут парами: если выше нечётное их число, мы внутри блока и открывает его последняя из них.
  let open = -1, before = 0;
  for (let r = 0; r < r0; r++) if (fence(r)) { before++; open = r; }
  if (before % 2 === 0) open = fence(r0) ? r0 : -1;
  let close = -1;
  if (open >= 0) for (let r = open + 1; r < rows.length; r++) if (fence(r)) { close = r; break; }
  if (open >= 0 && close >= r1) {
    const a = rows[open][0], inner = close > open + 1 ? v.slice(rows[open + 1][0], rows[close - 1][1]) : '';
    return { from: a, to: rows[close][1], text: inner, sel: [a, a + inner.length] };
  }
  const body = v.slice(from, to);
  return { from, to, text: '```\n' + body + '\n```', sel: [from + 4, from + 4 + body.length] };
}

// Таблица. Выделены строки с табуляцией (скопировали из Excel или Google Таблиц) — они становятся таблицей,
// первая строка — шапкой. Иначе под текущей строкой встаёт заготовка, «Колонка 1» выделена: можно сразу печатать.
const TABLE_TPL = '| Колонка 1 | Колонка 2 | Колонка 3 |\n| --- | --- | --- |\n|  |  |  |';
function applyTable(v, s, e) {
  if (s !== e) {
    const [from, to] = lineRange(v, s, e);
    const rows = v.slice(from, to).split('\n').filter((l) => l.trim());
    if (rows.length && rows.every((l) => l.includes('\t'))) {
      const cells = rows.map((l) => l.split('\t').map((c) => c.trim().replace(/\|/g, '\\|')));
      const n = Math.max(...cells.map((r) => r.length));
      const line = (r) => '| ' + Array.from({ length: n }, (_, i) => r[i] || '').join(' | ') + ' |';
      const text = [line(cells[0]), '|' + ' --- |'.repeat(n), ...cells.slice(1).map(line)].join('\n');
      return { from, to, text, sel: [from, from + text.length] };
    }
  }
  const ls = lineStart(v, e), le = lineEnd(v, e);
  const filled = v.slice(ls, le).trim() !== '';
  const lead = filled ? '\n\n' : '';
  const from = filled ? le : ls;
  const text = lead + TABLE_TPL + (le === v.length ? '\n' : '');
  const start = from + lead.length + 2;
  return { from, to: le, text, sel: [start, start + 'Колонка 1'.length] };
}

// Правка для кнопки панели: { from, to, text, sel } или null, если менять нечего.
export function mdEdit(kind, v, s, e) {
  if (LINE[kind]) return applyLine(kind, v, s, e);
  if (WRAP[kind]) return applyWrap(kind, v, s, e);
  if (kind === 'hr') return applyHr(v, s, e);
  if (kind === 'fence') return applyFence(v, s, e);
  if (kind === 'table') return applyTable(v, s, e);
  return null;
}

// Tab и Shift+Tab: отступ пунктов списка на 2 пробела (разметка считает 2 пробела уровнем вложенности).
// Возвращает null, если выделены не только пункты списка, — тогда Tab работает как обычно
// и переводит фокус дальше. Shift+Tab без отступа тоже возвращает null: фокус уходит назад,
// и клавиатура не застревает в поле.
export function mdIndent(v, s, e, outdent) {
  const [from, to] = lineRange(v, s, e);
  const lines = v.slice(from, to).split('\n');
  const items = lines.filter((l) => l.trim());
  if (!items.length || !items.every((l) => LIST_RE.test(l))) return null;
  if (outdent && !items.some((l) => /^[ \t]/.test(l))) return null;
  const out = lines.map((l) => (!l.trim() ? l : outdent ? l.replace(/^(\t| {1,2})/, '') : '  ' + l));
  const text = out.join('\n');
  if (lines.length === 1) {
    const d = text.length - lines[0].length;
    return { from, to, text, sel: [Math.max(from, s + d), Math.max(from, e + d)] };
  }
  return { from, to, text, sel: [from, from + text.length] };
}
