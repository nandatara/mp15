// 15C-style 11-cell LCD: number formatting (FIX / SCI / ENG) and cell layout.
// Pure functions, so they can be tested without a browser.
import { D } from '../core/precision.js';
import { S } from '../core/state.js';
import { keyCodes } from '../programming/codes.js';
import { isMat } from '../core/matref.js';

const group = intStr => intStr.replace(/\B(?=(\d{3})+(?!\d))/g, ',');

function sci(a, n, eng) {
  if (eng) {
    if (a.isZero()) return { mant: '0.' + '0'.repeat(Math.min(n, 6)), exp: 0 };
    const r = a.toSD(n + 1, D.ROUND_HALF_UP), e = r.e, e3 = Math.floor(e / 3) * 3, intD = e - e3 + 1;
    const cells = 10 - Math.max(2, String(Math.abs(e3)).length) - 1;
    const dec = Math.max(0, Math.min(n - (e - e3), cells - intD));
    let ms = r.div(new D(10).pow(e3)).toFixed(dec); if (!ms.includes('.')) ms += '.';
    return { mant: ms, exp: e3 };
  }
  const d = Math.min(n, 6);
  let [m, e] = a.toExponential(d, D.ROUND_HALF_UP).split('e');
  const cells = 10 - Math.max(2, String(Math.abs(+e)).length) - 1;
  if (d > cells - 1) [m, e] = a.toExponential(cells - 1, D.ROUND_HALF_UP).split('e');
  if (!m.includes('.')) m += '.';
  return { mant: m, exp: +e };
}

/** Format a value the way the 15C display would. */
export function fmt(x) {
  const neg = x.isNeg() && !x.isZero(), a = x.abs(), n = S.n; let o;
  if (S.disp === 'FIX') {
    if (a.gte('1e10')) o = sci(a, n);
    else {
      const intD = a.lt(1) ? 1 : a.trunc().toFixed(0).length;
      const s = a.toFixed(Math.min(n, 10 - intD), D.ROUND_HALF_UP);
      if (s.split('.')[0].length > 10 || (!a.isZero() && new D(s).isZero())) o = sci(a, n);
      else { const [i, f] = s.split('.'); o = { mant: group(i) + '.' + (f || ''), exp: null }; }
    }
  } else o = sci(a, n, S.disp === 'ENG');
  o.neg = neg; return o;
}

/** Lay a mantissa (+ optional exponent) into 11 cells: sign + 10 digits, marks hang off cells. */
export function numCells(neg, mant, exp, tail = false, expNeg = false) {
  let ds = [];
  for (const ch of mant) {
    if (ch === '.' || ch === ',') { if (!ds.length) ds.push({ c: '0' }); ds[ds.length - 1].m = ch; }
    else ds.push({ c: ch });
  }
  let ec = [];
  if (exp !== null) {
    const isStr = typeof exp === 'string';
    const es = (isStr ? exp : String(Math.abs(exp))).padStart(2, '0');
    ec = [{ c: (isStr ? expNeg : exp < 0) ? '-' : ' ' }, ...es.split('').map(c => ({ c }))];
  }
  const max = 10 - ec.length;
  if (ds.length > max) ds = tail ? ds.slice(-max) : ds.slice(0, max);
  const out = [{ c: neg ? '-' : ' ' }, ...ds];
  while (out.length < 11 - ec.length) out.push({ c: ' ' });
  return out.concat(ec);
}

export function textCells(t) {
  const out = [];
  for (const ch of t) { if ((ch === '.' || ch === ',') && out.length) out[out.length - 1].m = ch; else out.push({ c: ch }); }
  while (out.length < 11) out.push({ c: ' ' });
  return out.slice(0, 11);
}

function entryCells() {
  const e = S.ent, m = e.m || '0'; const [i, f] = m.split('.');
  const mant = group(i || '0') + (m.includes('.') ? '.' + f : '');
  return numCells(e.neg, mant, e.exp !== null ? e.exp : null, true, e.eneg);
}

/** Cells showing any number, e.g. the imaginary part for f (i). */
export function valueCells(v) { const f = fmt(v); return numCells(f.neg, f.mant, f.exp); }
/** A matrix descriptor, as on the 15C: " A    2  3" (name, rows, columns). */
export function matCells(ref) {
  const m = S.M[ref.mat];
  return textCells(' ' + ref.mat + '   ' + String(m.r).padStart(2) + ' ' + String(m.c).padStart(2));
}

/** Program-mode line: " 001-42,21,11", key codes right-aligned in the last six cells. */
export function progCells(line) {
  const head = textCells(' ' + String(line).padStart(3, '0') + '-').slice(0, 5);
  let codes = [];
  if (line > 0) {
    keyCodes(S.prog[line - 1]).forEach((c, i, all) => {
      for (const ch of c) codes.push({ c: ch });
      if (i < all.length - 1) codes[codes.length - 1].m = ',';
    });
    while (codes.length && codes[0].c === ' ') codes.shift();
  }
  if (codes.length > 6) codes = codes.slice(-6);
  while (codes.length < 6) codes.unshift({ c: ' ' });
  return head.concat(codes);
}

/** Cells for the current machine state; `temp` overrides with a message. */
export function lcdCells(temp) {
  if (!S.on) return textCells('');
  if (temp) return Array.isArray(temp) ? temp : textCells(temp);
  if (S.error !== null) return textCells('  Error ' + S.error);
  if (S.running && !S.paused) return textCells(' running');
  if (S.prgm) return progCells(S.pc);
  if (S.entering) return entryCells();
  if (isMat(S.x)) return matCells(S.x);
  return valueCells(S.x);
}

/** Readable string of the LCD, e.g. " 3.1416    " — handy in tests. */
export const lcdText = (temp) => lcdCells(temp).map(o => o.c + (o.m || '')).join('');
