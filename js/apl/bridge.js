// The bridge between the APL and MATLAB tabs: one APL interpreter for the page, the MATLAB interpreter
// registered by its tab, and conversions between APL arrays and MATLAB values.
import { Interp } from './interp.js';
import { Arr, asArr, isArr, AplError } from './array.js';
import { Mat, Cell, MError } from '../matlab/value.js';

let apl = null, matlab = null;
/** the page's APL interpreter (the APL tab uses this one too) */
export function aplInterp() { if (!apl) apl = new Interp(); return apl; }
export function registerMatlab(get) { matlab = get; }
export const matlabInterp = () => (matlab ? matlab() : null);

/** APL array → MATLAB value: numbers and characters of rank ≤ 2; nested arrays become cells */
export function toMatlab(a) {
  a = asArr(a);
  const rank = a.shape.length;
  if (rank > 2) throw new MError('apl: only arrays of rank 0, 1 or 2 can come to MATLAB.');
  const r = rank === 2 ? a.shape[0] : 1, c = rank === 0 ? 1 : rank === 1 ? a.shape[0] : a.shape[1];
  const items = a.data;
  if (items.some(x => isArr(x) || (typeof x !== 'number' && typeof x !== 'string'))) {
    const C = new Cell(r, c); items.forEach((x, k) => { const i = Math.floor(k / c), j = k % c; C.d[i + j * r] = toMatlab(isArr(x) ? x : new Arr([], [x])); }); return C;
  }
  const chars = items.length > 0 && items.every(x => typeof x === 'string');
  if (!chars && items.some(x => typeof x !== 'number')) throw new MError('apl: mixed characters and numbers cannot come to MATLAB as one array.');
  const M = new Mat(rank === 1 && !items.length ? 1 : r, c);
  items.forEach((x, k) => { const i = Math.floor(k / c), j = k % c; M.re[i + j * r] = chars ? x.codePointAt(0) : x; });
  M.char = chars; return M;
}
/** MATLAB value → APL array: a 1×n or 1×1 value becomes a vector or a scalar */
export function toApl(v) {
  if (v.type === 'cell') { const items = []; for (let i = 0; i < v.r; i++) for (let j = 0; j < v.c; j++) items.push(toApl(v.d[i + j * v.r])); return new Arr(v.r === 1 ? [v.c] : [v.r, v.c], items.map(x => (x.shape.length === 0 ? x.data[0] : x))); }
  if (v.type !== 'num') throw new AplError(11, 'DOMAIN ERROR: only numbers, characters and cells can come from MATLAB');
  if (v.im) throw new AplError(11, 'DOMAIN ERROR: complex values cannot come from MATLAB yet');
  const items = []; for (let i = 0; i < v.r; i++) for (let j = 0; j < v.c; j++) { const x = v.re[i + j * v.r]; items.push(v.char ? String.fromCharCode(x) : x); }
  if (v.r === 1 && v.c === 1 && !v.char) return new Arr([], items);
  return new Arr(v.r === 1 ? [v.c] : [v.r, v.c], items);
}
