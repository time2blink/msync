// Свои поля (этап 4): разметка формы и показ значений в карточках и таблице.
// Только HTML и чтение значений из формы. События и сохранение — в app.js (bindFields).
import { MS } from '../core/state.js';

const X = () => MS.schema;
const httpish = (s) => /^https?:\/\//i.test(String(s || ''));
const shortUrl = (s) => String(s).replace(/^https?:\/\/(www\.)?/i, '').replace(/\/$/, '');
const SUGGEST = new Set(['text', 'email', 'url', 'phone']);

export function makeFields({ esc, icon }) {
  const numIn = (v) => (typeof v === 'number' ? String(v).replace('.', ',') : esc(v || ''));

  // Поле ввода по виду поля. ctx: { vault, rels: [[id, название]], suggest(def) → прошлые значения, today }.
  function control(d, v, ctx, id) {
    const val = v == null ? '' : v;
    const base = `id="${id}" data-tf`;
    // Подсказка в пустом поле — из описания типа (этап 6).
    const ph = (fb = '') => (d.hint || fb ? ` placeholder="${esc(d.hint || fb)}"` : '');
    // Прошлые значения этого поля в спейсе — подставляются при наборе (datalist). Секреты сюда не попадают.
    const sug = ctx.suggest && SUGGEST.has(d.kind) ? ctx.suggest(d) : [];
    const list = sug.length ? ` list="${id}-dl"` : '';
    const dl = sug.length ? `<datalist id="${id}-dl">${sug.map((x) => `<option value="${esc(x)}"></option>`).join('')}</datalist>` : '';
    // В сейфе у логина и почты — кнопка «Скопировать».
    const copy = ctx.vault ? `<button type="button" class="icon-btn" data-tf-act="copy" aria-label="Скопировать" title="Скопировать">${icon('copy', 16)}</button>` : '';
    switch (d.kind) {
      case 'longtext': return `<textarea ${base} rows="3" maxlength="5000"${ph()}>${esc(val)}</textarea>`;
      case 'number': return `<input ${base} inputmode="decimal" value="${numIn(val)}" autocomplete="off"${ph()}>`;
      case 'money': return `<span class="tf-money"><input ${base} inputmode="decimal" value="${numIn(val)}" autocomplete="off"${ph()}><span class="tf-suffix">${esc(d.currency || '₽')}</span></span>`;
      case 'date': return `<input ${base} type="date" value="${esc(val)}">`;
      case 'url': return `<span class="tf-with"><input ${base} type="url" value="${esc(val)}"${ph('https://')} autocomplete="off"${list}>${httpish(val) ? `<a class="icon-btn" href="${esc(val)}" target="_blank" rel="noopener noreferrer" aria-label="Открыть ссылку" title="Открыть">${icon('external', 16)}</a>` : ''}${dl}</span>`;
      case 'email': return `<span class="tf-with"><input ${base} type="email" value="${esc(val)}" autocomplete="off"${ph()}${list}>${val ? `<a class="icon-btn" href="mailto:${esc(val)}" aria-label="Написать на ${esc(val)}" title="Написать">${icon('mail', 16)}</a>` : ''}${copy}${dl}</span>`;
      case 'phone': return `<span class="tf-with"><input ${base} type="tel" value="${esc(val)}" autocomplete="off"${ph()}${list}>${val ? `<a class="icon-btn" href="tel:${esc(String(val).replace(/[^\d+]/g, ''))}" aria-label="Позвонить" title="Позвонить">${icon('phone', 16)}</a>` : ''}${dl}</span>`;
      case 'select': {
        const opts = d.options || [];
        const orphan = val && !opts.includes(val) ? `<option value="${esc(val)}" selected>${esc(val)} (нет в списке)</option>` : '';
        return `<select ${base}><option value="">—</option>${opts.map((o) => `<option value="${esc(o)}" ${o === val ? 'selected' : ''}>${esc(o)}</option>`).join('')}${orphan}</select>`;
      }
      case 'multiselect': {
        const on = new Set(Array.isArray(val) ? val : []);
        return `<div class="tf-multi" role="group" aria-labelledby="${id}-l">${(d.options || []).map((o) => `<label class="tf-chip"><input type="checkbox" data-tf-opt value="${esc(o)}" ${on.has(o) ? 'checked' : ''}><span>${esc(o)}</span></label>`).join('') || '<span class="hint">Вариантов нет: добавьте их в настройке типа</span>'}</div>`;
      }
      case 'checkbox': return `<input ${base} type="checkbox" class="tf-box" ${val === true ? 'checked' : ''}>`;
      case 'rating': {
        const n = typeof val === 'number' ? val : 0;
        return `<div class="tf-stars" role="radiogroup" aria-labelledby="${id}-l">${[1, 2, 3, 4, 5].map((i) => `<button type="button" role="radio" data-star="${i}" aria-checked="${i === n}" aria-label="${i} из 5" class="${i <= n ? 'on' : ''}">★</button>`).join('')}</div>`;
      }
      case 'secret': return `<span class="tf-with"><input ${base} type="password" value="${esc(val)}" autocomplete="new-password" spellcheck="false"${ph()}>
          <button type="button" class="icon-btn" data-tf-act="reveal" aria-label="Показать" title="Показать">${icon('eye', 16)}</button>
          <button type="button" class="icon-btn" data-tf-act="copy" aria-label="Скопировать" title="Скопировать">${icon('copy', 16)}</button>
          <button type="button" class="icon-btn" data-tf-act="gen" aria-expanded="false" aria-label="Придумать пароль" title="Придумать пароль">${icon('key', 16)}</button></span>`;
      case 'image':
        if (ctx.vault) return `<input ${base} type="hidden" value="${esc(val)}"><span class="hint">В сейф картинки пока не добавляются</span>`;
        return `<input ${base} type="hidden" value="${esc(val)}">${val
          ? `<span class="tf-img-wrap"><img class="tf-img" data-img="${esc(String(val).slice(4))}" alt=""><button type="button" class="btn" data-tf-act="img-del">Убрать</button></span>`
          : `<button type="button" class="btn" data-tf-act="img-add">${icon('plus', 15)} Картинка</button>`}<input type="file" accept="image/*" data-tf-file hidden>`;
      case 'relation': {
        const rels = ctx.rels || [];
        const orphan = val && !rels.some(([rid]) => rid === val) ? `<option value="${esc(val)}" selected>Запись удалена</option>` : '';
        return `<span class="tf-with"><select ${base}><option value="">—</option>${rels.map(([rid, t]) => `<option value="${esc(rid)}" ${rid === val ? 'selected' : ''}>${esc(t)}</option>`).join('')}${orphan}</select>${val && !orphan ? `<button type="button" class="icon-btn" data-act="rel-open" data-rel="${esc(val)}" aria-label="Открыть связанную запись" title="Открыть">${icon('right', 16)}</button>` : ''}</span>`;
      }
      default: {
        const inp = `<input ${base} value="${esc(val)}" maxlength="500" autocomplete="off"${ph()}${list}>`;
        return copy || dl ? `<span class="tf-with">${inp}${copy}${dl}</span>` : inp;
      }
    }
  }

  function rowHtml(d, v, ctx) {
    const id = 'tf-' + d.key;
    const group = d.kind === 'multiselect' || d.kind === 'rating';
    const lab = group ? `<span class="tf-label" id="${id}-l">${esc(d.label)}</span>` : `<label class="tf-label" for="${id}" id="${id}-l">${esc(d.label)}</label>`;
    const ex = d.expires ? X().expiry(v, ctx.today) : null;
    return `<div class="tf-row k-${d.kind}" data-key="${esc(d.key)}" data-kind="${d.kind}">${lab}<div class="tf-input">${control(d, v, ctx, id)}</div>
      ${d.expires ? `<small class="tf-exp ${ex ? ex.state : ''}" ${ex ? '' : 'hidden'}>${ex ? esc(ex.text) : ''}</small>` : ''}
      ${d.kind === 'secret' && !ctx.vault ? '<small class="tf-hint">Не зашифровано. Пароли и ключи надёжнее хранить в сейфе.</small>' : ''}
      <small class="tf-err" role="alert" hidden></small></div>`;
  }

  // Форма всех полей типа для записи.
  function formHtml(ty, item, ctx) {
    if (!ty || !ty.defs.length) return ty ? '<p class="hint tf-none">У этого типа пока нет полей. Добавить: «Поля типа».</p>' : '';
    return `<div class="tf-form" data-ty="${esc(ty.id)}">${ty.defs.map((d) => rowHtml(d, X().valueOf(item, d), ctx)).join('')}</div>`;
  }

  // Сырое значение из строки формы (до проверки schema.coerce).
  function read(row) {
    const kind = row.dataset.kind;
    if (kind === 'multiselect') return [...row.querySelectorAll('[data-tf-opt]:checked')].map((x) => x.value);
    if (kind === 'checkbox') return row.querySelector('[data-tf]').checked;
    if (kind === 'rating') { const on = row.querySelector('[aria-checked="true"]'); return on ? on.dataset.star : ''; }
    const el = row.querySelector('[data-tf]');
    return el ? el.value : '';
  }

  // Значение для показа в карточке или таблице. ctx: { lookup(id) }.
  function cell(d, v, ctx) {
    if (v === undefined || v === null || v === '' || v === false || (Array.isArray(v) && !v.length)) return '';
    const text = X().display(d, v, ctx && ctx.lookup);
    switch (d.kind) {
      case 'url': return httpish(v) ? `<a class="tf-link" href="${esc(v)}" target="_blank" rel="noopener noreferrer">${esc(shortUrl(v))}</a>` : esc(v);
      case 'email': return `<a class="tf-link" href="mailto:${esc(v)}">${esc(v)}</a>`;
      case 'phone': return `<a class="tf-link" href="tel:${esc(String(v).replace(/[^\d+]/g, ''))}">${esc(v)}</a>`;
      case 'select': return `<span class="chip quiet">${esc(v)}</span>`;
      case 'multiselect': return (Array.isArray(v) ? v : [v]).map((x) => `<span class="chip quiet">${esc(x)}</span>`).join(' ');
      case 'rating': return `<span class="tf-rate" aria-label="Оценка ${esc(v)} из 5">${esc(text)}</span>`;
      case 'checkbox': return `<span class="tf-yes" aria-label="Да">${icon('done', 15)}</span>`;
      case 'image': return /^img:/.test(v) ? `<img class="tf-thumb" data-img="${esc(String(v).slice(4))}" alt="">` : '';
      case 'relation': return `<button type="button" class="tf-rel" data-act="rel-open" data-rel="${esc(v)}">${esc(text)}</button>`;
      case 'secret': return `<span class="tf-secret" aria-label="Скрыто">••••••</span><button type="button" class="icon-btn tf-copy" data-act="secret-copy" data-key="${esc(d.key)}" aria-label="Скопировать «${esc(d.label)}»" title="Скопировать">${icon('copy', 14)}</button>`;
      case 'date': {
        const ex = d.expires && ctx && ctx.today ? X().expiry(v, ctx.today) : null;
        return esc(text) + (ex && ex.state !== 'ok' ? ` <span class="chip ${ex.state}">${esc(ex.text)}</span>` : '');
      }
      default: return esc(text);
    }
  }

  return { formHtml, rowHtml, read, cell };
}
