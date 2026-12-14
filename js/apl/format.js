// Display of APL arrays in Dyalog's default style (no boxes): numbers with high minus ¯ and ⎕PP
// significant digits, matrices with aligned columns, nested items surrounded by a blank on each side.
import { Arr, asArr, isNS, toInt, intVec, domain, str } from './array.js';
import { sys } from './fn.js';

export function fmtNum(x) {
  if (typeof x !== 'number') return String(x);
  if (Number.isNaN(x)) return 'NaN';
  if (x === Infinity) return '∞'; if (x === -Infinity) return '¯∞';
  if (Number.isInteger(x) && Math.abs(x) < 2 ** 53) return String(x).replace('-', '¯');
  const pp = sys.PP, ax = Math.abs(x);
  let s;
  if (ax !== 0 && (ax < 1e-6 || ax >= 10 ** pp)) {
    s = x.toExponential(pp - 1);
    let [m, e] = s.split('e'); if (m.includes('.')) m = m.replace(/0+$/, '').replace(/\.$/, '');
    s = `${m}E${e.replace('+', '')}`;
  } else {
    s = x.toPrecision(pp);
    if (s.includes('e')) { s = Number(s).toString(); }
    if (s.includes('.')) s = s.replace(/0+$/, '').replace(/\.$/, '');
  }
  return s.replace(/-/g, '¯');
}
const fmtScalar = x => (typeof x === 'string' ? x : isNS(x) ? x.path() : x === null ? '[Null]' : fmtNum(x));

/* A formatted block: { lines: string[], w } with all lines padded to width w */
const block = lines => { const w = Math.max(0, ...lines.map(l => [...l].length)); return { lines: lines.map(l => padR(l, w)), w }; };
const padR = (s, w) => s + ' '.repeat(Math.max(0, w - [...s].length));
const padL = (s, w) => ' '.repeat(Math.max(0, w - [...s].length)) + s;

function fmtBlock(a) {
  a = asArr(a);
  const simple = a.data.every(x => !(x instanceof Arr));
  if (a.shape.length === 0) return simple ? block([fmtScalar(a.data[0])]) : pad1(fmtBlock(a.data[0]));
  if (simple) return simpleBlock(a);
  return nestedBlock(a);
}
const pad1 = b => block(b.lines.map(l => ` ${l} `));

function simpleBlock(a) {
  const r = a.shape.length;
  if (r === 1) {
    if (a.data.every(x => typeof x === 'string')) return block([a.data.join('')]);
    let s = '';
    a.data.forEach((x, i) => {
      const t = fmtScalar(x);
      if (i > 0 && !(typeof x === 'string' && typeof a.data[i - 1] === 'string')) s += ' ';
      s += t;
    });
    return block([s]);
  }
  // matrix or higher: last axis columns, leading axes as stacked planes
  const cols = a.shape[r - 1], rows = a.data.length / Math.max(1, cols);
  const allChar = a.data.every(x => typeof x === 'string');
  const planeRows = r >= 2 ? a.shape[r - 2] : 1;
  const lines = [];
  if (cols === 0) { for (let i = 0; i < rows; i++) lines.push(''); return block(lines); }
  if (allChar) {
    for (let i = 0; i < rows; i++) { if (i > 0 && i % planeRows === 0) for (let k = r - 2; k > 0; k--) if (i % (planeRows * a.shape.slice(k - 1, r - 2).reduce((p, n) => p * n, 1)) === 0) lines.push(''); lines.push(a.data.slice(i * cols, (i + 1) * cols).join('')); }
    return block(lines);
  }
  // columns: numbers aligned on the decimal point, characters left
  const cells = a.data.map(fmtScalar);
  const wInt = new Array(cols).fill(0), wFrac = new Array(cols).fill(0);
  cells.forEach((c, i) => {
    const j = i % cols, x = a.data[i];
    if (typeof x === 'number' && !c.includes('E')) { const [ip, fp] = c.split('.'); wInt[j] = Math.max(wInt[j], [...ip].length); if (fp !== undefined) wFrac[j] = Math.max(wFrac[j], fp.length + 1); }
    else wInt[j] = Math.max(wInt[j], [...c].length);
  });
  for (let i = 0; i < rows; i++) {
    if (i > 0 && i % planeRows === 0) lines.push('');
    const parts = [];
    for (let j = 0; j < cols; j++) {
      const c = cells[i * cols + j], x = a.data[i * cols + j];
      if (typeof x === 'number' && !c.includes('E')) { const [ip, fp] = c.split('.'); parts.push(padL(ip, wInt[j]) + padR(fp !== undefined ? '.' + fp : '', wFrac[j])); }
      else parts.push(typeof x === 'string' ? padR(c, wInt[j] + wFrac[j]) : padL(c, wInt[j] + wFrac[j]));
    }
    lines.push(parts.join(typeof a.data[i * cols] === 'string' && allCharRow(a, i, cols) ? '' : ' '));
  }
  return block(lines);
}
const allCharRow = (a, i, cols) => a.data.slice(i * cols, (i + 1) * cols).every(x => typeof x === 'string');

function nestedBlock(a) {
  const r = a.shape.length;
  const items = a.data.map(x => (x instanceof Arr ? fmtBlock(x) : block([fmtScalar(x)])));
  if (r === 1) {
    const h = Math.max(1, ...items.map(b => b.lines.length));
    const lines = [];
    for (let k = 0; k < h; k++) lines.push(items.map(b => ` ${padR(b.lines[k] || '', b.w)} `).join(''));
    return block(lines);
  }
  const cols = a.shape[r - 1], rows = a.data.length / Math.max(1, cols);
  const cw = new Array(cols).fill(0); items.forEach((b, i) => { cw[i % cols] = Math.max(cw[i % cols], b.w); });
  const lines = [];
  const planeRows = a.shape[r - 2];
  for (let i = 0; i < rows; i++) {
    if (i > 0 && i % planeRows === 0) lines.push('');
    const rowItems = items.slice(i * cols, (i + 1) * cols), h = Math.max(1, ...rowItems.map(b => b.lines.length));
    for (let k = 0; k < h; k++) lines.push(rowItems.map((b, j) => {
      const x = a.data[i * cols + j], t = b.lines[k] || '';
      return ' ' + (typeof x === 'number' ? padL(t, cw[j]) : padR(t, cw[j])) + ' ';
    }).join(''));
  }
  return block(lines);
}

/** Lines to print for an array (session display) */
export function format(a) {
  a = asArr(a);
  if (a.data.length === 0 && a.shape.length >= 1) {
    if (a.shape.length === 1) return [''];
    const rows = a.shape.slice(0, -1).reduce((p, n) => p * n, 1); return new Array(rows).fill('');
  }
  return fmtBlock(a).lines.map(l => l.replace(/\s+$/, (m) => (a.data.some(x => x instanceof Arr) ? m : '')));
}
/** ⍕ as a character array */
export function formatArr(a) {
  a = asArr(a);
  if (a.shape.length <= 1 && a.data.every(x => typeof x === 'string')) return new Arr([a.data.length], a.data.slice());
  const lines = fmtBlock(a).lines;
  if (a.shape.length <= 1 && lines.length === 1) return str(lines[0]);
  const w = Math.max(0, ...lines.map(l => [...l].length));
  return new Arr([lines.length, w], lines.flatMap(l => [...padR(l, w)]));
}
/** Dyadic ⍕: width and decimals (pairs per column, or decimals alone) */
export function formatDyadic(a, w) {
  const spec = intVec(a, '⍕'); w = asArr(w);
  if (w.data.some(x => typeof x !== 'number')) domain('⍕ needs numbers');
  const cols = w.shape.length ? w.shape[w.shape.length - 1] : 1, rows = w.data.length / Math.max(1, cols);
  const pairs = spec.length === 1 ? new Array(cols).fill([0, spec[0]]) : spec.length === 2 ? new Array(cols).fill([spec[0], spec[1]]) : Array.from({ length: cols }, (_, j) => [spec[2 * j], spec[2 * j + 1]]);
  const cells = w.data.map((x, i) => { const [wd, dc] = pairs[i % cols]; let t = dc >= 0 ? x.toFixed(dc) : x.toExponential(-dc - 1).replace('e', 'E').replace('+', ''); t = t.replace(/-/g, '¯'); return { t, wd }; });
  const widths = new Array(cols).fill(0);
  cells.forEach((c, i) => { const j = i % cols; widths[j] = c.wd || Math.max(widths[j], c.t.length + 1); });
  const lines = [];
  for (let r = 0; r < rows; r++) lines.push(cells.slice(r * cols, (r + 1) * cols).map((c, j) => (c.t.length > widths[j] ? '*'.repeat(widths[j]) : padL(c.t, widths[j]))).join(''));
  if (w.shape.length <= 1) return str(lines[0] || '');
  const W = Math.max(...lines.map(l => l.length));
  return new Arr([lines.length, W], lines.flatMap(l => [...padR(l, W)]));
}
void toInt;
