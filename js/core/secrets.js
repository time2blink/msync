import { MS } from './state.js';
// Генератор паролей (этап 6). Случайность — crypto.getRandomValues с отбором без перекоса (rejection sampling).
// Похожие знаки (l, I, 1, O, 0) не используются: пароль бывает нужно прочитать и набрать руками.
// В пароле есть хотя бы по одному знаку каждого выбранного набора.

const SETS = {
  lower: 'abcdefghijkmnopqrstuvwxyz',
  upper: 'ABCDEFGHJKLMNPQRSTUVWXYZ',
  digits: '23456789',
  symbols: '!#$%&*+-=?@^_~',
};
export const MIN_LEN = 8;
export const MAX_LEN = 64;

function randInt(n) {
  const a = new Uint32Array(1);
  const lim = Math.floor(0x100000000 / n) * n;
  for (;;) {
    crypto.getRandomValues(a);
    if (a[0] < lim) return a[0] % n;
  }
}
const sets = (o) => [SETS.lower, SETS.upper, ...(o.digits !== false ? [SETS.digits] : []), ...(o.symbols !== false ? [SETS.symbols] : [])];
export const clampLen = (n) => Math.max(MIN_LEN, Math.min(MAX_LEN, Math.round(Number(n)) || 20));

export function genPassword(o = {}) {
  const len = clampLen(o.length);
  const ss = sets(o), all = ss.join('');
  const out = ss.map((s) => s[randInt(s.length)]);
  while (out.length < len) out.push(all[randInt(all.length)]);
  for (let i = out.length - 1; i > 0; i--) { const j = randInt(i + 1); [out[i], out[j]] = [out[j], out[i]]; }
  return out.join('');
}
// Сила пароля из генератора в битах: длина × log2(размер алфавита).
export function bits(o = {}) {
  return Math.floor(clampLen(o.length) * Math.log2(sets(o).join('').length));
}

export const secrets = { genPassword, bits, clampLen, MIN_LEN, MAX_LEN };
MS.secrets = secrets;
