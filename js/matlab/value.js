// MATLAB values: 2-D double matrices (real or complex, maybe char or logical), cell arrays,
// function handles and scalar structs. Column-major storage, as in MATLAB.

export class MError extends Error {
  constructor(msg, id = '') { super(msg); this.identifier = id; }
}

export class Mat {
  constructor(r, c, re, im = null) { this.type = 'num'; this.r = r; this.c = c; this.re = re || new Float64Array(r * c); this.im = im; this.char = false; this.logical = false; }
  get n() { return this.r * this.c; }
}
export const num = x => { const m = new Mat(1, 1); m.re[0] = x; return m; };
export const cplx = (a, b) => { const m = new Mat(1, 1); m.re[0] = a; if (b) { m.im = new Float64Array([b]); } return m; };
export const bool = x => { const m = num(x ? 1 : 0); m.logical = true; return m; };
export const empty = () => new Mat(0, 0);
export function str(s) {
  const m = new Mat(s.length ? 1 : 0, s.length);
  for (let i = 0; i < s.length; i++) m.re[i] = s.charCodeAt(i);
  m.char = true; return m;
}
export function fromRows(rows) {                 // [[...],[...]] of numbers
  const r = rows.length, c = r ? rows[0].length : 0, m = new Mat(r, c);
  for (let i = 0; i < r; i++) for (let j = 0; j < c; j++) m.re[i + j * r] = rows[i][j];
  return m;
}
export function rowVec(a) { const m = new Mat(a.length ? 1 : 1, a.length); m.re.set(a); if (!a.length) { m.r = 1; } return m; }
export function colVec(a) { const m = new Mat(a.length, 1); m.re.set(a); return m; }

export class Cell { constructor(r, c, d) { this.type = 'cell'; this.r = r; this.c = c; this.d = d || Array.from({ length: r * c }, () => empty()); } get n() { return this.r * this.c; } }
export class Handle { constructor(o) { this.type = 'fh'; Object.assign(this, o); } }
export class Struct { constructor(f) { this.type = 'struct'; this.f = f || new Map(); this.r = 1; this.c = 1; } get n() { return 1; } }

export const isNum = v => v && v.type === 'num';
export const isStr = v => isNum(v) && v.char;
export const toStr = v => { if (!isNum(v)) throw new MError('Expected a character array.'); let s = ''; for (let i = 0; i < v.r; i++) for (let j = 0; j < v.c; j++) s += String.fromCharCode(v.re[i + j * v.r]); return s; };
export const rowsOfStr = v => { const out = []; for (let i = 0; i < v.r; i++) { let s = ''; for (let j = 0; j < v.c; j++) s += String.fromCharCode(v.re[i + j * v.r]); out.push(s); } return out; };
export function scalar(v, what = 'value') {
  if (!isNum(v) || v.n < 1) throw new MError(`Expected a numeric ${what}.`);
  return v.re[0];
}
export function truth(v) {                        // if/while: all elements nonzero, and not empty
  if (v.type !== 'num') throw new MError('Conversion to logical from ' + v.type + ' is not possible.');
  if (!v.n) return false;
  for (let k = 0; k < v.n; k++) { if (v.re[k] === 0 && !(v.im && v.im[k] !== 0)) return false; if (Number.isNaN(v.re[k])) throw new MError("NaN's cannot be converted to logicals."); }
  return true;
}
export function copyMat(m) { const o = new Mat(m.r, m.c, m.re.slice(), m.im ? m.im.slice() : null); o.char = m.char; o.logical = m.logical; o.single = m.single; if (m.mp) o.mp = m.mp.slice(); return o; }
export function dropIm(m) { if (m.im && m.im.every(x => x === 0)) m.im = null; return m; }
export const className = v => v.type === 'cell' ? 'cell' : v.type === 'fh' ? 'function_handle' : v.type === 'struct' ? 'struct' : v.char ? 'char' : v.logical ? 'logical' : v.single ? 'single' : 'double';

/* ---------------- display, as MATLAB's format short / long, loose / compact ---------------- */
export const fmt = { long: false, compact: false };
let mpText = null;                                   // set by mp.js: the text of a decimal value
export const setMpText = f => { mpText = f; };

const isInt = x => Number.isFinite(x) && Math.floor(x) === x;
function special(x) { return Number.isNaN(x) ? 'NaN' : x > 0 ? 'Inf' : '-Inf'; }
function fixed(x, d) { return Number.isFinite(x) ? x.toFixed(d) : special(x); }
function expo(x, d) {
  if (!Number.isFinite(x)) return special(x);
  const [m, e] = x.toExponential(d).split('e');
  const n = +e; return `${m}e${n < 0 ? '-' : '+'}${String(Math.abs(n)).padStart(2, '0')}`;
}
/** text of one real number as MATLAB shows a scalar */
export function scalarText(x) {
  const d = fmt.long ? 15 : 4, a = Math.abs(x);
  if (isInt(x) && a < 1e10) return String(x);
  if (!Number.isFinite(x)) return special(x);
  if (a >= 1e-3 && a < (fmt.long ? 10 : 1000)) return fixed(x, d);
  return expo(x, d);
}
function cplxText(re, im) {
  const d = fmt.long ? 15 : 4;
  const allInt = isInt(re) && isInt(im);
  const f = x => allInt ? String(Math.abs(x)) : (Math.abs(x) >= 1e-3 && Math.abs(x) < 1e5) || x === 0 ? fixed(Math.abs(x), d) : expo(Math.abs(x), d);
  return `${re < 0 ? '-' : ''}${f(re)} ${im < 0 || Object.is(im, -0) ? '-' : '+'} ${f(im)}i`;
}

/** the lines that display the value (no name) */
export function displayLines(v) {
  if (v.type === 'cell') return cellLines(v);
  if (v.type === 'fh') return ['    ' + handleText(v)];
  if (v.type === 'struct') { const w = Math.max(0, ...[...v.f.keys()].map(k => k.length)); return [...v.f].map(([k, x]) => `    ${k.padStart(w)}: ${inline(x)}`); }
  if (!v.n) return [v.char ? `    ''` : '     []'];
  if (v.char) return rowsOfStr(v).map(s => `    '${s}'`);
  if (v.im) return complexLines(v);
  if (v.mp && mpText) return mpLines(v);
  return realLines(v);
}
function inline(x) {
  if (x.type === 'num') { if (x.char) return `'${toStr(x)}'`; if (x.n === 1 && x.mp && mpText) return mpText(x.mp[0], x.mpd); if (x.n === 1) return x.im ? cplxText(x.re[0], x.im[0]) : scalarText(x.re[0]); return `[${x.r}×${x.c} ${className(x)}]`; }
  if (x.type === 'fh') return handleText(x);
  if (x.type === 'cell') return `{${x.r}×${x.c} cell}`;
  return '[1×1 struct]';
}
function cellLines(v) {
  if (!v.n) return ['    {}'];
  const cells = []; for (let i = 0; i < v.r; i++) { const row = []; for (let j = 0; j < v.c; j++) { const x = v.d[i + j * v.r]; row.push(x.type === 'num' && !x.char && x.n > 1 ? `[${x.r}×${x.c} double]` : inline(x)); } cells.push(row); }
  const w = []; for (let j = 0; j < v.c; j++) w[j] = Math.max(...cells.map(r => r[j].length));
  return cells.map(r => '    {' + r.map((s, j) => s.padEnd(w[j])).join('    ') + '}');
}
export function handleText(h) { return h.name ? '@' + h.name : `@(${h.params.join(',')})${h.src}`; }

function realLines(v) {
  const xs = Array.from(v.re), fin = xs.filter(Number.isFinite);
  const lines = [];
  const allInt = fin.every(isInt);
  const maxa = fin.length ? Math.max(...fin.map(Math.abs)) : 0;
  const d = fmt.long ? 15 : 4;
  if (v.n === 1) return ['   ' + (v.logical ? String(xs[0]) : scalarText(xs[0]))];
  let cells, scaleLine = null;
  if (v.logical || (allInt && maxa < 1e10)) cells = xs.map(x => Number.isFinite(x) ? String(x) : special(x));
  else if (maxa < 1000 && maxa >= 1e-3) cells = xs.map(x => (x === 0 ? '0' : fixed(x, d)));
  else if (maxa >= 1e5 * 1000 || maxa < 1e-3 && maxa > 0 && Math.min(...fin.filter(x => x).map(Math.abs)) < 1e-12) cells = xs.map(x => expo(x, d));
  else {
    const p = Math.floor(Math.log10(maxa)), s = 10 ** p;
    scaleLine = `   1.0e${p < 0 ? '-' : '+'}${String(Math.abs(p)).padStart(2, '0')} *`;
    cells = xs.map(x => (x === 0 ? '0' : fixed(x / s, d)));
  }
  const w = Math.max(...cells.map(c => c.length)) + (v.logical ? 2 : (allInt && !scaleLine ? 3 : 3));
  const width = Math.max(w, v.logical ? 3 : allInt ? 6 : 10);
  if (scaleLine) lines.push(scaleLine, '');
  // wrap columns like MATLAB when wide
  const per = Math.max(1, Math.floor(78 / width));
  for (let c0 = 0; c0 < v.c; c0 += per) {
    const c1 = Math.min(v.c, c0 + per);
    if (v.c > per) lines.push(`  Columns ${c0 + 1}${c1 - c0 > 1 ? (c1 === c0 + 2 ? ' and ' : ' through ') + c1 : ''}`, '');
    for (let i = 0; i < v.r; i++) { let s = ''; for (let j = c0; j < c1; j++) s += cells[i + j * v.r].padStart(width); lines.push(s); }
    if (c1 < v.c) lines.push('');
  }
  return lines;
}
function mpLines(v) {
  const cells = v.mp.map(d => mpText(d, v.mpd));
  if (v.n === 1) return ['   ' + cells[0]];
  const w = Math.max(...cells.map(c => c.length)) + 3, lines = [];
  for (let i = 0; i < v.r; i++) { let s = ''; for (let j = 0; j < v.c; j++) s += cells[i + j * v.r].padStart(w); lines.push(s); }
  return lines;
}
function complexLines(v) {
  const cells = []; for (let k = 0; k < v.n; k++) cells.push(cplxText(v.re[k], v.im[k]));
  if (v.n === 1) return ['   ' + cells[0]];
  const w = Math.max(...cells.map(c => c.length)) + 3;
  const lines = [];
  for (let i = 0; i < v.r; i++) { let s = ''; for (let j = 0; j < v.c; j++) s += cells[i + j * v.r].padStart(w); lines.push(s); }
  return lines;
}
/** "name =" block as MATLAB prints it */
export function displayNamed(name, v) {
  const L = displayLines(v);
  if (v.type === 'num' && !v.n) return fmt.compact ? `${name} =\n${L.join('\n')}\n` : `${name} =\n\n${L.join('\n')}\n\n`;
  if (v.type === 'struct') return fmt.compact ? `${name} = struct with fields:\n${L.join('\n')}\n` : `${name} = \n  struct with fields:\n\n${L.join('\n')}\n\n`;
  return fmt.compact ? `${name} =\n${L.join('\n')}\n` : `${name} =\n\n${L.join('\n')}\n\n`;
}
