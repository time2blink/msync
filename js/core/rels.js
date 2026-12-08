import { MS } from './state.js';
import './store.js';
// Связи между задачами и заметками (этап 8), в том числе из разных спейсов.
// У элемента — rel: [{ s: id спейса, id, k }]. Вид k — с точки зрения этого элемента:
//   rel — «связано с», waits — «ждёт» (браться после той), blocks — «блокирует»,
//   part — «часть задачи» (та — большая задача), sub — «подзадача» (эта — большая задача).
// Хранится одна сторона, обратная считается: если A ждёт B, у B видно «блокирует A». Между двумя
// элементами одна связь; новая заменяет прежнюю, с какой бы стороны та ни была записана.
// Связи сейфа живут только внутри сейфа: спейсы о записях сейфа не знают.

export const KINDS = [['rel', 'Связано с'], ['waits', 'Ждёт'], ['blocks', 'Блокирует'], ['part', 'Часть задачи'], ['sub', 'Подзадача']];
export const BACK = { rel: 'rel', waits: 'blocks', blocks: 'waits', part: 'sub', sub: 'part' };
export const kindName = (k) => (KINDS.find(([x]) => x === k) || [k, k])[1];
export const MAX = 100;
const S = () => MS.store;
const ID = /^[\w-]{1,64}$/;
const key = (s, id) => s + ':' + id;
const live = (it) => !!it && !it.deleted && (it.type === 'task' || it.type === 'note');

export function relOf(it) {
  return Array.isArray(it && it.rel) ? it.rel.filter((r) => r && ID.test(String(r.s)) && ID.test(String(r.id)) && BACK[r.k]) : [];
}
// Документы, внутри которых ищем и связываем: спейсы — или сейф отдельно, когда он открыт.
export const docsFor = (inVault) => (inVault ? (MS.vault ? [MS.vault.doc] : []) : S().spaces());

// Все связи: «спейс:id» → [{ s, id, k, item, doc, own }] с точки зрения этого элемента. own — записана у него.
export function index(docs) {
  const byId = new Map(docs.map((d) => [d.id, d]));
  const out = new Map();
  const push = (from, e) => {
    const a = out.get(from) || [];
    if (!a.some((x) => x.s === e.s && x.id === e.id)) a.push(e);
    out.set(from, a);
  };
  for (const d of docs) {
    for (const it of Object.values(d.items)) {
      if (!live(it) || !it.rel) continue;
      for (const r of relOf(it)) {
        const td = byId.get(r.s), t = td && td.items[r.id];
        if (!live(t) || (td.id === d.id && t.id === it.id)) continue;
        push(key(d.id, it.id), { s: td.id, id: t.id, k: r.k, item: t, doc: td, own: true });
        push(key(td.id, t.id), { s: d.id, id: it.id, k: BACK[r.k], item: it, doc: d, own: false });
      }
    }
  }
  return out;
}
export const of = (idx, s, id) => idx.get(key(s, id)) || [];
const open = (r) => r.item.type === 'task' && !r.item.done;
// Чего задача ждёт и что ещё не сделано.
export const blockers = (idx, s, id) => of(idx, s, id).filter((r) => r.k === 'waits' && open(r));
// Подзадачи большой задачи и большие задачи, частью которых она стала.
export const children = (idx, s, id) => of(idx, s, id).filter((r) => r.k === 'sub' && r.item.type === 'task');
export const parents = (idx, s, id) => of(idx, s, id).filter((r) => r.k === 'part' && r.item.type === 'task');
// После того как задачу закрыли: кто её ждал и теперь свободен.
export const freed = (idx, s, id) => of(idx, s, id).filter((r) => r.k === 'blocks' && open(r) && !blockers(idx, r.s, r.id).length);

// Убрать связь между элементами, с какой бы стороны она ни была записана.
export function unlink(doc, item, s, id) {
  const own = relOf(item);
  if (own.some((r) => r.s === s && r.id === id)) {
    item.rel = own.filter((r) => !(r.s === s && r.id === id));
    if (!item.rel.length) delete item.rel;
    S().put(doc, item);
  }
  const od = S().doc(s), o = od && od.items[id];
  if (o && relOf(o).some((r) => r.s === doc.id && r.id === item.id)) {
    o.rel = relOf(o).filter((r) => !(r.s === doc.id && r.id === item.id));
    if (!o.rel.length) delete o.rel;
    S().put(od, o);
  }
}
// Связать элемент item (в doc) с элементом id в спейсе s. Ответ: true или текст ошибки.
export function link(doc, item, s, id, k) {
  if (!BACK[k]) return 'Нет такого вида связи';
  if (doc.id === s && item.id === id) return 'Задачу нельзя связать с ней самой';
  if ((doc.id === MS.VAULT) !== (s === MS.VAULT)) return 'Сейф связывается только со своими записями';
  const od = S().doc(s), o = od && od.items[id];
  if (!live(o)) return 'Этой записи больше нет';
  if (k !== 'rel' && (item.type !== 'task' || o.type !== 'task')) return 'Ждать и быть частью могут только задачи';
  if (relOf(item).length >= MAX) return `У одной записи не больше ${MAX} связей`;
  // Круг «A ждёт B, B ждёт A» не даём: ни одну из двух задач тогда не начать.
  if (k === 'waits' || k === 'blocks') {
    const [from, to] = k === 'waits' ? [[doc.id, item.id], [s, id]] : [[s, id], [doc.id, item.id]];
    const pair = new Set([key(doc.id, item.id), key(s, id)]); // прежняя связь этих двух заменяется — её не считаем
    if (waitsPath(index(docsFor(doc.id === MS.VAULT)), to, from, pair)) return 'Получится круг: задачи будут ждать друг друга';
  }
  unlink(doc, item, s, id);
  item.rel = [...relOf(item), { s, id, k }];
  S().put(doc, item);
  return true;
}
// Ждёт ли a (прямо или через другие задачи) задачу b. Связь внутри пары skip не считается.
function waitsPath(idx, a, b, skip) {
  const seen = new Set();
  const go = ([s, id]) => {
    const k = key(s, id);
    if (k === key(...b)) return true;
    if (seen.has(k)) return false;
    seen.add(k);
    return of(idx, s, id).some((r) => r.k === 'waits' && !(skip.has(k) && skip.has(key(r.s, r.id))) && go([r.s, r.id]));
  };
  return go(a);
}

// Задачу перенесли в другой спейс: ссылки на неё — на новое место. Через границу сейфа связи рвутся.
export function moved(from, to, id) {
  const cross = (from.id === MS.VAULT) !== (to.id === MS.VAULT);
  const docs = [...S().spaces(), ...(MS.vault ? [MS.vault.doc] : [])];
  for (const d of docs) {
    for (const it of Object.values(d.items)) {
      if (!live(it) || !it.rel) continue;
      let changed = false;
      const next = relOf(it).flatMap((r) => {
        if (r.s !== from.id || r.id !== id) return [r];
        changed = true;
        return cross ? [] : [{ ...r, s: to.id }];
      });
      if (!changed) continue;
      if (next.length) it.rel = next; else delete it.rel;
      S().put(d, it);
    }
  }
  const m = to.items[id];
  if (cross && m && m.rel) { delete m.rel; S().put(to, m); }
}

export const rels = { KINDS, BACK, kindName, MAX, relOf, docsFor, index, of, blockers, children, parents, freed, unlink, link, moved };
MS.rels = rels;
