// APL arrays for MP-15's APL (Dyalog semantics, ⎕ML 1).
// An array is { shape: number[], data: any[] } in row-major order. An item is a simple scalar
// (a JS number, a one-character string, or a namespace reference) or a nested array. A simple scalar
// is never stored enclosed: enclosing one gives back the scalar itself.

export class Arr {
  constructor(shape, data) { this.shape = shape; this.data = data; }
  get rank() { return this.shape.length; }
  get size() { return this.data.length; }
}

/* ---------- errors ---------- */
export const ERR = {
  1: 'WS FULL', 2: 'SYNTAX ERROR', 3: 'INDEX ERROR', 4: 'RANK ERROR', 5: 'LENGTH ERROR', 6: 'VALUE ERROR',
  7: 'FORMAT ERROR', 10: 'LIMIT ERROR', 11: 'DOMAIN ERROR', 16: 'NONCE ERROR', 1001: 'STOP',
};
export class AplError extends Error {
  constructor(en, msg) { super(msg || ERR[en] || `ERROR ${en}`); this.en = en; this.apl = true; }
}
export const err = (en, msg) => { throw new AplError(en, msg); };
export const domain = m => err(11, m ? `DOMAIN ERROR: ${m}` : undefined);
export const lengthErr = () => err(5);
export const rankErr = () => err(4);
export const indexErr = () => err(3);

/* ---------- namespaces (refs) ---------- */
let nsCount = 0;
export class NS {
  constructor(parent = null, name = null) { this.vars = new Map(); this.parent = parent; this.name = name; this.id = ++nsCount; this.sys = {}; }
  path() { if (!this.parent) return '#'; const p = this.parent.path(); return this.name ? `${p}.${this.name}` : `${p}.[Namespace]`; }
}
export const isNS = x => x instanceof NS;

/* ---------- constructors ---------- */
export const scalar = x => new Arr([], [x]);
export const vec = items => new Arr([items.length], items);
export const str = s => new Arr([[...s].length], [...s]);
export const num = n => new Arr([], [n]);
export const zilde = () => new Arr([0], []);
export const isArr = x => x instanceof Arr;
export const isChar = x => typeof x === 'string';
export const isNum = x => typeof x === 'number';

/** An item as an array (a simple scalar becomes a scalar array). */
export const asArr = x => (x instanceof Arr ? x : new Arr([], [x]));
/** An array as an item (a simple scalar array becomes the bare scalar). */
export const asItem = a => (a.shape.length === 0 && !(a.data[0] instanceof Arr) ? a.data[0] : a);
/** Enclose: ⊂ */
export const enclose = a => (a.shape.length === 0 && !(a.data[0] instanceof Arr) ? a : new Arr([], [a]));
/** First item of an array as an array: used by ⊃ and by scalar disclosure */
export const disclose = a => (a.data.length ? asArr(a.data[0]) : asArr(prototype(a)));

export const isSimpleScalar = a => a.shape.length === 0 && !(a.data[0] instanceof Arr);
export const isSimple = a => a.data.every(x => !(x instanceof Arr));
export const prod = s => s.reduce((p, n) => p * n, 1);
export const sameShape = (s, t) => s.length === t.length && s.every((v, i) => v === t[i]);

/** Depth ≡ (positive; uneven depth is reported as the maximum, sign ignored by callers that care) */
export function depth(a) {
  if (!(a instanceof Arr)) return 0;
  if (a.shape.length === 0 && !(a.data[0] instanceof Arr)) return 0;
  let d = 0; for (const x of a.data) d = Math.max(d, depth(x)); return d + 1;
}

/** The prototype (fill item) of an array: 0 for numbers, ' ' for characters, recursive for nested. */
export function prototype(a) {
  if (!(a instanceof Arr)) return isChar(a) ? ' ' : (isNS(a) ? null : 0);
  if (a.data.length === 0) return a.proto !== undefined ? a.proto : 0;
  return typeProto(a.data[0]);
}
export function typeProto(x) {
  if (x instanceof Arr) return new Arr(x.shape.slice(), x.data.map(typeProto));
  return isChar(x) ? ' ' : (isNS(x) ? null : 0);
}
export const emptyLike = (a, shape) => { const r = new Arr(shape, []); r.proto = prototype(a); return r; };

/* ---------- conversions ---------- */
export const toInt = (x, what) => {
  if (typeof x !== 'number' || !Number.isFinite(x)) domain(what);
  const r = Math.round(x); if (Math.abs(r - x) > 1e-10 * Math.max(1, Math.abs(x))) domain(what); return r;
};
/** A numeric scalar or one-item array as a JS number */
export function scalarNum(a, what) {
  a = asArr(a); if (a.data.length !== 1) (a.data.length ? lengthErr() : lengthErr());
  const x = a.data[0]; if (typeof x !== 'number') domain(what); return x;
}
export const scalarInt = (a, what) => toInt(scalarNum(a, what), what);
/** A vector (or scalar) of integers */
export const intVec = (a, what) => asArr(a).data.map(x => toInt(x, what));
/** A simple character vector as a JS string */
export function toStr(a) {
  a = asArr(a);
  if (a.shape.length > 1) domain('expected a character vector');
  return a.data.map(c => { if (typeof c !== 'string') domain('expected characters'); return c; }).join('');
}
export const isStrArr = a => a instanceof Arr && a.shape.length <= 1 && a.data.every(isChar);

/** Boolean test, as for guards */
export function truth(a) {
  a = asArr(a);
  if (a.data.length !== 1) lengthErr();
  const x = a.data[0];
  if (x === 1) return true; if (x === 0) return false;
  domain('expected 0 or 1');
}

/* ---------- reshaping ---------- */
export function reshape(shape, a) {
  a = asArr(a); const n = prod(shape);
  if (n === 0) return emptyLike(a, shape);
  if (a.data.length === 0) { const f = prototype(a); return new Arr(shape, new Array(n).fill(f)); }
  const d = new Array(n); for (let i = 0; i < n; i++) d[i] = a.data[i % a.data.length];
  return new Arr(shape, d);
}
export const ravel = a => { a = asArr(a); return new Arr([a.data.length], a.data.slice()); };

/** Cells of rank k: returns { frame, cells: Arr[] } */
export function cells(a, k) {
  a = asArr(a); k = Math.max(0, Math.min(k, a.shape.length));
  const frame = a.shape.slice(0, a.shape.length - k), cshape = a.shape.slice(a.shape.length - k), cn = prod(cshape), out = [];
  const nf = prod(frame);
  for (let i = 0; i < nf; i++) out.push(new Arr(cshape.slice(), a.data.slice(i * cn, (i + 1) * cn)));
  return { frame, cells: out };
}
/** Major cells (rank − 1) */
export const majorCells = a => cells(a, Math.max(0, asArr(a).shape.length - 1)).cells;
/** Assemble cells of equal shape back into an array with the given frame */
export function assemble(frame, cs) {
  if (!cs.length) return new Arr(frame.concat([]), []);
  const cshape = cs[0].shape, d = [];
  for (const c of cs) { if (!sameShape(c.shape, cshape)) rankErr(); for (const x of c.data) d.push(x); }
  return new Arr(frame.concat(cshape), d);
}

/* ---------- match ---------- */
export function match(a, b, ct = 1e-14) {
  if (!(a instanceof Arr) && !(b instanceof Arr)) return scalarEq(a, b, ct);
  a = asArr(a); b = asArr(b);
  if (!sameShape(a.shape, b.shape)) return false;
  if (a.data.length === 0) return typeMatch(prototype(a), prototype(b));
  for (let i = 0; i < a.data.length; i++) if (!match(a.data[i], b.data[i], ct)) return false;
  return true;
}
const typeMatch = (x, y) => (x instanceof Arr || y instanceof Arr) ? match(x, y) : typeof x === typeof y;
export function scalarEq(x, y, ct = 1e-14) {
  if (typeof x === 'number' && typeof y === 'number') {
    if (x === y) return true;
    return Math.abs(x - y) <= ct * Math.max(Math.abs(x), Math.abs(y));
  }
  return x === y;
}
