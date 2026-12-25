// Primitive functions of MP-15 APL, following Dyalog APL (⎕ML 1). Numbers are IEEE doubles.
import {
  Arr, err, domain, lengthErr, rankErr, indexErr, asArr, asItem, enclose, disclose, isChar, isNum, isNS,
  prod, sameShape, depth, prototype, typeProto, emptyLike, reshape, ravel, cells, majorCells, assemble,
  match, scalarEq, toInt, scalarNum, scalarInt, intVec, scalar, vec, isSimpleScalar, zilde,
} from './array.js';
import { Fn, sys, rand } from './fn.js';

const ct = () => sys.CT;
const IO = () => sys.IO;

/* ================= scalar functions ================= */
const numArg = (x, name) => { if (typeof x !== 'number') domain(`${name} needs numbers`); return x; };

/** Apply a monadic scalar function through nesting */
export function pervade1(f) {
  const rec = x => {
    if (!(x instanceof Arr)) return f(x);
    const r = new Arr(x.shape.slice(), x.data.map(rec));
    if (x.data.length === 0) r.proto = rec(prototype(x));
    return r;
  };
  return w => asArr(rec(w.shape.length === 0 && !(w.data[0] instanceof Arr) ? w.data[0] : w));
}
/** Apply a dyadic scalar function with scalar (singleton) extension, through nesting */
export function pervade2(f) {
  const rec = (x, y) => {
    const xa = x instanceof Arr, ya = y instanceof Arr;
    if (!xa && !ya) return f(x, y);
    const X = asArr(x), Y = asArr(y);
    if (!xa || (X.shape.length === 0)) { const xi = xa ? X.data[0] : x; if (xa && X.data[0] instanceof Arr) { /* enclosed scalar */ }
      return mapArr(Y, v => rec(xi, v)); }
    if (!ya || (Y.shape.length === 0)) { const yi = ya ? Y.data[0] : y; return mapArr(X, v => rec(v, yi)); }
    if (sameShape(X.shape, Y.shape)) { const d = X.data.map((v, i) => rec(v, Y.data[i])); return new Arr(X.shape.slice(), d); }
    if (X.data.length === 1 && Y.data.length !== 1) return mapArr(Y, v => rec(X.data[0], v));
    if (Y.data.length === 1 && X.data.length !== 1) return mapArr(X, v => rec(v, Y.data[0]));
    if (X.data.length === 1 && Y.data.length === 1) { const s = X.shape.length >= Y.shape.length ? X.shape : Y.shape; return new Arr(s.slice(), [rec(X.data[0], Y.data[0])]); }
    if (X.shape.length !== Y.shape.length) rankErr();
    lengthErr();
  };
  return (a, w) => {
    const x = a.shape.length === 0 && !(a.data[0] instanceof Arr) ? a.data[0] : a;
    const y = w.shape.length === 0 && !(w.data[0] instanceof Arr) ? w.data[0] : w;
    return asArr(rec(x, y));
  };
}
const mapArr = (A, g) => { const r = new Arr(A.shape.slice(), A.data.map(g)); if (A.data.length === 0) r.proto = g(prototype(A)); return r; };

const tolFloor = x => { const r = Math.floor(x); return (r + 1 - x) <= ct() * Math.max(1, Math.abs(x)) ? r + 1 : r; };
const tolCeil = x => -tolFloor(-x);
const isBool = x => x === 0 || x === 1;
const bool = x => { if (!isBool(x)) domain('expected 0 or 1'); return x; };
function gcd(a, b) { a = Math.abs(a); b = Math.abs(b); while (b > ct() * Math.max(1, a)) { [a, b] = [b, a - b * Math.floor(a / b)]; } return a; }
function lcm(a, b) { if (a === 0 || b === 0) return 0; return a * b / gcd(a, b); }
function gammaFn(x) {                       // Lanczos approximation, plenty for doubles
  if (x < 0.5) return Math.PI / (Math.sin(Math.PI * x) * gammaFn(1 - x));
  x -= 1; const g = 7, c = [0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7];
  let a = c[0]; const t = x + g + 0.5; for (let i = 1; i < 9; i++) a += c[i] / (x + i);
  return Math.sqrt(2 * Math.PI) * Math.pow(t, x + 0.5) * Math.exp(-t) * a;
}
function factorial(x) {
  if (Number.isInteger(x)) { if (x < 0) domain('factorial of a negative integer'); let r = 1; for (let i = 2; i <= x; i++) r *= i; return r; }
  return gammaFn(x + 1);
}
function binom(a, w) {
  if (Number.isInteger(a) && Number.isInteger(w) && w >= 0) { if (a < 0 || a > w) return 0; let r = 1; for (let i = 1; i <= a; i++) r = r * (w - a + i) / i; return Math.round(r); }
  return factorial(w) / (factorial(a) * factorial(w - a));
}
function circle(a, x) {
  switch (a) {
    case 0: return Math.sqrt(1 - x * x); case 1: return Math.sin(x); case 2: return Math.cos(x); case 3: return Math.tan(x);
    case 4: return Math.sqrt(1 + x * x); case 5: return Math.sinh(x); case 6: return Math.cosh(x); case 7: return Math.tanh(x);
    case -1: return Math.asin(x); case -2: return Math.acos(x); case -3: return Math.atan(x);
    case -4: return x === -1 ? 0 : (x + 1) * Math.sqrt((x - 1) / (x + 1));
    case -5: return Math.asinh(x); case -6: return Math.acosh(x); case -7: return Math.atanh(x);
    case 9: return x; case 10: return Math.abs(x); case 11: return 0; case 12: return 0;
  }
  domain('circle function code');
}
const finite = (v, what) => { if (Number.isNaN(v)) domain(what); return v; };

const S1 = {
  '+': x => numArg(x, '+'),
  '−': x => -numArg(x, '−'),
  '×': x => Math.sign(numArg(x, '×')),
  '÷': x => { numArg(x, '÷'); if (x === 0) domain('divide by zero'); return 1 / x; },
  '*': x => Math.exp(numArg(x, '*')),
  '⍟': x => { numArg(x, '⍟'); if (x <= 0) domain('logarithm of a non-positive number'); return Math.log(x); },
  '|': x => Math.abs(numArg(x, '|')),
  '⌈': x => tolCeil(numArg(x, '⌈')),
  '⌊': x => tolFloor(numArg(x, '⌊')),
  '!': x => factorial(numArg(x, '!')),
  '○': x => Math.PI * numArg(x, '○'),
  '~': x => 1 - bool(x),
  '?': x => { const n = toInt(numArg(x, '?')); if (n < 0) domain(); return n === 0 ? rand() : Math.floor(rand() * n) + IO(); },
};
const S2 = {
  '+': (a, w) => numArg(a, '+') + numArg(w, '+'),
  '−': (a, w) => numArg(a, '−') - numArg(w, '−'),
  '×': (a, w) => numArg(a, '×') * numArg(w, '×'),
  '÷': (a, w) => { numArg(a, '÷'); numArg(w, '÷'); if (w === 0) { if (a === 0) return 1; domain('divide by zero'); } return a / w; },
  '*': (a, w) => { numArg(a, '*'); numArg(w, '*'); const r = Math.pow(a, w); if (Number.isNaN(r)) domain('power of a negative number'); return r; },
  '⍟': (a, w) => { numArg(a, '⍟'); numArg(w, '⍟'); if (a <= 0 || w <= 0) domain(); return Math.log(w) / Math.log(a); },
  '|': (a, w) => { numArg(a, '|'); numArg(w, '|'); if (a === 0) return w; const q = w / a; const f = tolFloor(q); const r = w - a * f; return Math.abs(r) <= ct() * Math.abs(w) ? 0 : r; },
  '⌈': (a, w) => Math.max(numArg(a, '⌈'), numArg(w, '⌈')),
  '⌊': (a, w) => Math.min(numArg(a, '⌊'), numArg(w, '⌊')),
  '!': (a, w) => binom(numArg(a, '!'), numArg(w, '!')),
  '○': (a, w) => finite(circle(toInt(numArg(a, '○')), numArg(w, '○')), 'circle function'),
  '∧': (a, w) => { numArg(a, '∧'); numArg(w, '∧'); return isBool(a) && isBool(w) ? a & w : lcm(a, w); },
  '∨': (a, w) => { numArg(a, '∨'); numArg(w, '∨'); return isBool(a) && isBool(w) ? a | w : gcd(a, w); },
  '⍲': (a, w) => 1 - (bool(a) & bool(w)),
  '⍱': (a, w) => 1 - (bool(a) | bool(w)),
  '<': (a, w) => +(numArg(a, '<') < numArg(w, '<') && !scalarEq(a, w, ct())),
  '≤': (a, w) => +(numArg(a, '≤') <= numArg(w, '≤') || scalarEq(a, w, ct())),
  '=': (a, w) => +eqItem(a, w),
  '≥': (a, w) => +(numArg(a, '≥') >= numArg(w, '≥') || scalarEq(a, w, ct())),
  '>': (a, w) => +(numArg(a, '>') > numArg(w, '>') && !scalarEq(a, w, ct())),
  '≠': (a, w) => +!eqItem(a, w),
};
const eqItem = (a, w) => (isNS(a) || isNS(w) ? a === w : scalarEq(a, w, ct()));

/* ================= helpers ================= */
const nestedOf = (shape, items) => new Arr(shape, items.map(x => asItem(asArr(x))));
const vecOf = items => nestedOf([items.length], items);
const toVec = a => { a = asArr(a); return a.shape.length === 0 ? new Arr([1], a.data.slice()) : a; };
const axisArg = (fnAxis, rank, dflt) => {
  if (fnAxis === undefined || fnAxis === null) return dflt;
  const k = scalarNum(fnAxis) - IO();
  return k;
};
/** Move axis k of array a to the end: returns { a2, perm } */
function moveAxisLast(a, k) {
  const r = a.shape.length; if (k === r - 1) return a;
  const perm = []; for (let i = 0; i < r; i++) if (i !== k) perm.push(i); perm.push(k);
  return transposeBy(a, perm);
}
function moveLastTo(a, k) {
  const r = a.shape.length; if (k === r - 1) return a;
  const perm = []; for (let i = 0; i < r - 1; i++) perm.push(i); perm.splice(k, 0, r - 1);
  // result axis j comes from input axis perm⁻¹ … build inverse
  const inv = new Array(r); perm.forEach((p, j) => { inv[p] = j; });
  return transposeBy(a, perm);
}
/** General transpose: result axis i is input axis perm[i] (a permutation) */
function transposeBy(a, perm) {
  const r = a.shape.length, shape = perm.map(p => a.shape[p]), n = a.data.length, d = new Array(n);
  const strides = new Array(r); let s = 1; for (let i = r - 1; i >= 0; i--) { strides[i] = s; s *= a.shape[i]; }
  const idx = new Array(r).fill(0);
  for (let o = 0; o < n; o++) {
    let src = 0; for (let i = 0; i < r; i++) src += idx[i] * strides[perm[i]];
    d[o] = a.data[src];
    for (let i = r - 1; i >= 0; i--) { if (++idx[i] < shape[i]) break; idx[i] = 0; }
  }
  const out = new Arr(shape, d); if (!n) out.proto = prototype(a); return out;
}

/* ================= total array ordering (for ⍋ ⍒) ================= */
export function cmp(x, y) {
  const xa = x instanceof Arr, ya = y instanceof Arr;
  if (!xa && !ya) {
    if (typeof x === 'number' && typeof y === 'number') return x < y ? -1 : x > y ? 1 : 0;
    if (typeof x === 'string' && typeof y === 'string') { const a = x.codePointAt(0), b = y.codePointAt(0); return a < b ? -1 : a > b ? 1 : 0; }
    if (typeof x === 'number') return -1; if (typeof y === 'number') return 1;
    return 0;
  }
  const X = asArr(x), Y = asArr(y);
  const n = Math.min(X.data.length, Y.data.length);
  for (let i = 0; i < n; i++) { const c = cmp(X.data[i], Y.data[i]); if (c) return c; }
  if (X.data.length !== Y.data.length) return X.data.length < Y.data.length ? -1 : 1;
  return X.shape.length - Y.shape.length;
}
function grade(w, down) {
  w = asArr(w); if (w.shape.length === 0) rankErr();
  const cs = majorCells(w), idx = cs.map((_, i) => i);
  idx.sort((i, j) => { const c = cmp(cs[i], cs[j]); return (down ? -c : c) || i - j; });
  return new Arr([idx.length], idx.map(i => i + IO()));
}

/* ================= structural functions ================= */
function shape(w) { return new Arr([w.shape.length], w.shape.slice()); }
function reshapeFn(a, w) {
  const s = intVec(a, '⍴'); if (s.some(n => n < 0)) domain('negative shape');
  return reshape(s, w);
}
function catenate(a, w, ax) {
  const ra = a.shape.length, rw = w.shape.length, r = Math.max(ra, rw, 1);
  let k = ax === undefined ? r - 1 : ax;
  if (!Number.isInteger(k)) return laminate(a, w, k);
  if (ra === 0 && rw === 0) return new Arr([2], [a.data[0], w.data[0]]);
  // extend scalars / lower-rank arguments
  const target = (ra >= rw ? a : w).shape.slice();
  const fit = (x, other) => {
    if (x.shape.length === other.shape.length) return x;
    if (x.shape.length === 0) { const s = other.shape.slice(); s[k] = 1; return reshape(s, x); }
    if (x.shape.length === other.shape.length - 1) { const s = x.shape.slice(); s.splice(k, 0, 1); return new Arr(s, x.data); }
    rankErr();
  };
  if (k < 0 || k >= r) err(4, 'AXIS ERROR');
  const A = ra >= rw ? a : fit(a, w), W = rw >= ra ? w : fit(w, a);
  if (A.shape.length !== W.shape.length) rankErr();
  for (let i = 0; i < A.shape.length; i++) if (i !== k && A.shape[i] !== W.shape[i]) lengthErr();
  const A2 = moveAxisLast(A, k), W2 = moveAxisLast(W, k);
  const na = A2.shape[A2.shape.length - 1], nw = W2.shape[W2.shape.length - 1], rows = prod(A2.shape.slice(0, -1));
  const d = [];
  for (let i = 0; i < rows; i++) { for (let j = 0; j < na; j++) d.push(A2.data[i * na + j]); for (let j = 0; j < nw; j++) d.push(W2.data[i * nw + j]); }
  const s = A2.shape.slice(); s[s.length - 1] = na + nw;
  let out = new Arr(s, d);
  if (!d.length) out.proto = prototype(A.data.length ? A : W);
  out = moveLastTo(out, k);
  void target;
  return out;
}
function laminate(a, w, x) {
  const k = Math.ceil(x);
  const r = Math.max(a.shape.length, w.shape.length);
  const s = (a.shape.length >= w.shape.length ? a : w).shape.slice();
  const A = a.shape.length === 0 ? reshape(s, a) : a, W = w.shape.length === 0 ? reshape(s, w) : w;
  if (!sameShape(A.shape, W.shape)) lengthErr();
  const ns = A.shape.slice(); ns.splice(k, 0, 1);
  return catenate(new Arr(ns, A.data), new Arr(ns.slice(), W.data), k);
  void r;
}
function reverse(w, k) { w = asArr(w); if (w.shape.length === 0) return w; if (k === undefined) k = w.shape.length - 1; return rotate(scalar(-1), w, k, true); }
function rotate(a, w, k, rev) {
  w = asArr(w); if (w.shape.length === 0) return w;
  const W = moveAxisLast(w, k), n = W.shape[W.shape.length - 1], rows = prod(W.shape.slice(0, -1));
  const amt = rev ? null : asArr(a).data.map(x => toInt(x, '⌽'));
  if (amt && amt.length !== 1 && amt.length !== rows) lengthErr();
  const d = new Array(W.data.length);
  for (let i = 0; i < rows; i++) {
    const s = rev ? 0 : amt[amt.length === 1 ? 0 : i];
    for (let j = 0; j < n; j++) d[i * n + j] = rev ? W.data[i * n + (n - 1 - j)] : W.data[i * n + (((j + s) % n) + n) % n];
  }
  return moveLastTo(new Arr(W.shape.slice(), d), k);
}
function transpose(w) { w = asArr(w); const r = w.shape.length; const p = []; for (let i = r - 1; i >= 0; i--) p.push(i); return transposeBy(w, p); }
function dyadicTranspose(a, w) {
  const ax = intVec(a, '⍉').map(i => i - IO()); w = asArr(w);
  if (ax.length !== w.shape.length) lengthErr();
  const rr = Math.max(-1, ...ax) + 1, shape = new Array(rr).fill(Infinity);
  ax.forEach((t, i) => { shape[t] = Math.min(shape[t], w.shape[i]); });
  const n = prod(shape), d = new Array(n), idx = new Array(rr).fill(0);
  const strides = new Array(w.shape.length); let s = 1; for (let i = w.shape.length - 1; i >= 0; i--) { strides[i] = s; s *= w.shape[i]; }
  for (let o = 0; o < n; o++) {
    let src = 0; ax.forEach((t, i) => { src += idx[t] * strides[i]; });
    d[o] = w.data[src];
    for (let i = rr - 1; i >= 0; i--) { if (++idx[i] < shape[i]) break; idx[i] = 0; }
  }
  return new Arr(shape, d);
}
function mix(w) {
  w = asArr(w);
  if (w.data.length === 0) return w;
  const items = w.data.map(asArr), r = Math.max(...items.map(x => x.shape.length));
  const shp = new Array(r).fill(0);
  for (const x of items) { const s = new Array(r - x.shape.length).fill(1).concat(x.shape); s.forEach((v, i) => { shp[i] = Math.max(shp[i], v); }); }
  const out = [];
  for (const x of items) {
    const s = new Array(r - x.shape.length).fill(1).concat(x.shape);
    const y = new Arr(s, x.data); y.proto = prototype(x);
    const t = take(shp, y);
    for (const v of t.data) out.push(v);
  }
  return new Arr(w.shape.concat(shp), out);
}
function split(w, k) {
  w = asArr(w); if (w.shape.length === 0) return w;
  if (k === undefined) k = w.shape.length - 1;
  const W = moveAxisLast(w, k), n = W.shape[W.shape.length - 1], rows = prod(W.shape.slice(0, -1)), out = [];
  for (let i = 0; i < rows; i++) out.push(new Arr([n], W.data.slice(i * n, (i + 1) * n)));
  return nestedOf(W.shape.slice(0, -1), out);
}
function take(counts, w, axes) {
  w = asArr(w);
  let c = Array.isArray(counts) ? counts : intVec(counts, '↑');
  if (w.shape.length === 0) w = new Arr(new Array(axes ? Math.max(...axes) + 1 : c.length).fill(1), w.data);
  const r = w.shape.length;
  const full = w.shape.slice();
  if (axes) axes.forEach((ax, i) => { full[ax] = c[i]; }); else { if (c.length > r) rankErr(); c.forEach((v, i) => { full[i] = v; }); }
  const shp = full.map(Math.abs), n = prod(shp), d = new Array(n), fill = prototype(w), idx = new Array(r).fill(0);
  const off = full.map((v, i) => (v < 0 ? w.shape[i] + v : 0));
  const strides = new Array(r); let s = 1; for (let i = r - 1; i >= 0; i--) { strides[i] = s; s *= w.shape[i]; }
  for (let o = 0; o < n; o++) {
    let src = 0, ok = true;
    for (let i = 0; i < r; i++) { const j = idx[i] + off[i]; if (j < 0 || j >= w.shape[i]) { ok = false; break; } src += j * strides[i]; }
    d[o] = ok ? w.data[src] : (fill instanceof Arr ? fill : fill);
    for (let i = r - 1; i >= 0; i--) { if (++idx[i] < shp[i]) break; idx[i] = 0; }
  }
  const out = new Arr(shp, d); if (!n) out.proto = fill; return out;
}
function drop(counts, w, axes) {
  w = asArr(w);
  let c = intVec(counts, '↓');
  if (w.shape.length === 0) w = new Arr(new Array(axes ? Math.max(...axes) + 1 : c.length).fill(1), w.data);
  const r = w.shape.length, t = w.shape.slice();
  const apply = (ax, v) => { t[ax] = v >= 0 ? -Math.max(0, w.shape[ax] - v) : Math.max(0, w.shape[ax] + v); };
  if (axes) axes.forEach((ax, i) => apply(ax, c[i])); else { if (c.length > r) rankErr(); c.forEach((v, i) => apply(i, v)); }
  // a negative take of the remaining length from the far end
  const tc = t.map((v, i) => (Object.is(v, -0) ? 0 : v));
  return take(tc, w);
}
function first(w) { w = asArr(w); return disclose(w); }
function pick(a, w) {
  let x = asArr(w);
  const path = asArr(a);
  const steps = path.shape.length === 0 ? [path.data[0]] : path.data;
  for (const st of steps) {
    const s = asArr(st);
    if (x.shape.length === 0 && s.data.length === 0) { x = asArr(x.data[0]); continue; }
    const idx = s.data.map(v => toInt(v, '⊃') - IO());
    if (idx.length !== x.shape.length) rankErr();
    let off = 0, m = 1; for (let i = x.shape.length - 1; i >= 0; i--) { if (idx[i] < 0 || idx[i] >= x.shape[i]) indexErr(); off += idx[i] * m; m *= x.shape[i]; }
    x = asArr(x.data[off]);
  }
  return x;
}
function enlist(w) { const out = []; const rec = x => { if (x instanceof Arr) x.data.forEach(rec); else out.push(x); }; rec(asArr(w)); return new Arr([out.length], out); }
function member(a, w) { const W = asArr(w).data; return new Arr(a.shape.slice(), a.data.map(x => +W.some(y => match(x, y, ct())))); }
function iota(w) {
  const n = intVec(w, '⍳');
  if (asArr(w).shape.length === 0) { const k = n[0]; if (k < 0) domain(); const d = new Array(k); for (let i = 0; i < k; i++) d[i] = i + IO(); return new Arr([k], d); }
  const shp = n, tot = prod(shp), d = [], idx = new Array(shp.length).fill(0);
  for (let o = 0; o < tot; o++) { d.push(new Arr([shp.length], idx.map(v => v + IO()))); for (let i = shp.length - 1; i >= 0; i--) { if (++idx[i] < shp[i]) break; idx[i] = 0; } }
  return new Arr(shp.slice(), d);
}
function indexOf(a, w) {
  a = asArr(a); w = asArr(w);
  if (a.shape.length === 0) rankErr();
  const cs = majorCells(a), k = a.shape.length - 1;
  const wc = k === 0 ? { frame: w.shape, cells: w.data.map(asArr) } : cells(w, k);
  const n = cs.length;
  // fast path: simple vectors of scalars
  if (k === 0 && a.data.every(x => !(x instanceof Arr))) {
    const map = new Map(); a.data.forEach((x, i) => { const key = typeof x + ':' + (isNS(x) ? x.id : x); if (!map.has(key)) map.set(key, i); });
    const look = x => {
      if (!(x instanceof Arr)) { const key = typeof x + ':' + (isNS(x) ? x.id : x); if (map.has(key)) return map.get(key) + IO(); if (typeof x === 'number') { const j = a.data.findIndex(y => scalarEq(y, x, ct())); if (j >= 0) return j + IO(); } }
      else if (isSimpleScalar(x)) return look(x.data[0]);
      return n + IO();
    };
    return new Arr(w.shape.slice(), w.data.map(look));
  }
  if (k === 0) {   // a vector: compare items with items
    const res = w.data.map(c => { const j = a.data.findIndex(x => match(x, c, ct())); return (j < 0 ? n : j) + IO(); });
    return new Arr(w.shape.slice(), res);
  }
  const res = wc.cells.map(c => { const j = cs.findIndex(x => match(x, c, ct())); return (j < 0 ? n : j) + IO(); });
  return new Arr(wc.frame.slice(), res);
}
function where(w) {
  w = asArr(w); const out = [];
  if (w.shape.length <= 1) { w.data.forEach((v, i) => { const c = toInt(v, '⍸'); if (c < 0) domain(); for (let j = 0; j < c; j++) out.push(i + IO()); }); return new Arr([out.length], out); }
  const idx = new Array(w.shape.length).fill(0);
  for (const v of w.data) { const c = toInt(v, '⍸'); for (let j = 0; j < c; j++) out.push(new Arr([idx.length], idx.map(x => x + IO()))); for (let i = idx.length - 1; i >= 0; i--) { if (++idx[i] < w.shape[i]) break; idx[i] = 0; } }
  return new Arr([out.length], out);
}
function intervalIndex(a, w) {
  a = asArr(a); const cs = majorCells(a);
  const k = a.shape.length - 1, wc = k === 0 ? { frame: w.shape, cells: asArr(w).data } : cells(w, k);
  const res = wc.cells.map(c => { let lo = 0, hi = cs.length; while (lo < hi) { const m = (lo + hi) >> 1; if (cmp(cs[m], c) <= 0) lo = m + 1; else hi = m; } return lo - 1 + IO(); });
  return new Arr(wc.frame.slice(), res);
}
function squad(a, w) {
  w = asArr(w); a = asArr(a);
  const idx = a.shape.length === 0 ? [a.data[0]] : a.data;
  if (idx.length > w.shape.length) rankErr();
  const sel = idx.map(i => (i instanceof Arr ? i : asArr(i)));
  return indexArray(w, sel.concat(new Array(w.shape.length - sel.length).fill(null)));
}
/** w[i;j;…] with null for an elided axis. Each index is an Arr of indices (⎕IO-based). */
export function indexArray(w, idx) {
  w = asArr(w);
  if (idx.length !== w.shape.length) rankErr();
  const lists = idx.map((ix, k) => (ix === null ? null : ix.data.map(v => { const j = toInt(v, 'index') - IO(); if (j < 0 || j >= w.shape[k]) indexErr(); return j; })));
  const shp = []; idx.forEach((ix, k) => { if (ix === null) shp.push(w.shape[k]); else shp.push(...ix.shape); });
  const ranges = lists.map((l, k) => l || Array.from({ length: w.shape[k] }, (_, i) => i));
  const strides = new Array(w.shape.length); let s = 1; for (let i = w.shape.length - 1; i >= 0; i--) { strides[i] = s; s *= w.shape[i]; }
  const d = [], pos = new Array(ranges.length).fill(0), tot = ranges.reduce((p, r) => p * r.length, 1);
  for (let o = 0; o < tot; o++) {
    let src = 0; for (let i = 0; i < ranges.length; i++) src += ranges[i][pos[i]] * strides[i];
    d.push(w.data[src]);
    for (let i = ranges.length - 1; i >= 0; i--) { if (++pos[i] < ranges[i].length) break; pos[i] = 0; }
  }
  const out = new Arr(shp, d); if (!d.length) out.proto = prototype(w); return out;
}
/** Indexed assignment: returns a new array with w[idx] ← v */
export function indexAssign(w, idx, v) {
  w = asArr(w); v = asArr(v);
  if (idx.length !== w.shape.length) rankErr();
  const ranges = idx.map((ix, k) => (ix === null ? Array.from({ length: w.shape[k] }, (_, i) => i) : ix.data.map(x => { const j = toInt(x, 'index') - IO(); if (j < 0 || j >= w.shape[k]) indexErr(); return j; })));
  const tot = ranges.reduce((p, r) => p * r.length, 1);
  if (v.data.length !== 1 && v.data.length !== tot) lengthErr();
  const strides = new Array(w.shape.length); let s = 1; for (let i = w.shape.length - 1; i >= 0; i--) { strides[i] = s; s *= w.shape[i]; }
  const d = w.data.slice(), pos = new Array(ranges.length).fill(0);
  for (let o = 0; o < tot; o++) {
    let dst = 0; for (let i = 0; i < ranges.length; i++) dst += ranges[i][pos[i]] * strides[i];
    d[dst] = v.data.length === 1 ? v.data[0] : v.data[o];
    for (let i = ranges.length - 1; i >= 0; i--) { if (++pos[i] < ranges[i].length) break; pos[i] = 0; }
  }
  return new Arr(w.shape.slice(), d);
}
function partitionedEnclose(a, w, k) {
  w = asArr(w); if (w.shape.length === 0) rankErr();
  if (k === undefined) k = w.shape.length - 1;
  const n = w.shape[k], c = asArr(a).data.map(x => toInt(x, '⊂'));
  const counts = c.length === 1 ? new Array(n).fill(c[0]) : c;
  if (counts.length !== n && counts.length !== n + 1) lengthErr();
  const W = moveAxisLast(w, k), rows = prod(W.shape.slice(0, -1));
  const starts = []; counts.forEach((cnt, i) => { for (let j = 0; j < cnt; j++) starts.push(i); });
  const parts = starts.map((st, j) => [st, j + 1 < starts.length ? starts[j + 1] : n]);
  const out = parts.map(([s0, e0]) => {
    const len = Math.max(0, e0 - s0), d = [];
    for (let i = 0; i < rows; i++) for (let j = s0; j < s0 + len; j++) d.push(W.data[i * n + j]);
    const sh = W.shape.slice(); sh[sh.length - 1] = len;
    return moveLastTo(new Arr(sh, d), k);
  });
  return vecOf(out);
}
function partition(a, w) {
  w = asArr(w); const n = w.shape.length ? w.shape[w.shape.length - 1] : 1;
  const c = asArr(a).data.map(x => toInt(x, '⊆')), counts = c.length === 1 ? new Array(n).fill(c[0]) : c;
  if (counts.length !== n) lengthErr();
  const W = toVec(w), out = []; let cur = null, prev = 0;
  for (let i = 0; i < n; i++) {
    if (counts[i] === 0) { cur = null; prev = 0; continue; }
    if (!cur || counts[i] > prev) { cur = []; out.push(cur); }
    cur.push(W.data[i]); prev = counts[i];
  }
  return vecOf(out.map(p => new Arr([p.length], p)));
}
function nest(w) { w = asArr(w); return depth(w) <= 1 && !(w.shape.length === 0) ? enclose(w) : (w.data.some(x => x instanceof Arr) ? w : enclose(w)); }
function unique(w) {
  w = asArr(w); if (w.shape.length === 0) return new Arr([1], w.data.slice());
  const cs = majorCells(w), keep = [];
  cs.forEach((c, i) => { if (!keep.some(j => match(cs[j], c, ct()))) keep.push(i); });
  if (w.shape.length === 1) return new Arr([keep.length], keep.map(i => w.data[i]));
  return assemble([keep.length], keep.map(i => cs[i]));
}
function without(a, w) {
  a = toVec(a); const W = asArr(w);
  if (a.shape.length === 1) { const ws = W.shape.length ? majorCells(W).map(asItem) : [W.data[0]]; return new Arr([0], []).constructor === Arr ? (() => { const d = a.data.filter(x => !ws.some(y => match(x, y, ct()))); const r = new Arr([d.length], d); if (!d.length) r.proto = prototype(a); return r; })() : null; }
  const cs = majorCells(a), ws = majorCells(W), keep = cs.filter(c => !ws.some(y => match(c, y, ct())));
  return assemble([keep.length], keep);
}
function intersect(a, w) { a = toVec(a); const W = asArr(w).data; const d = a.data.filter(x => W.some(y => match(x, y, ct()))); return new Arr([d.length], d); }
function union(a, w) { a = toVec(a); w = toVec(w); const extra = w.data.filter(x => !a.data.some(y => match(x, y, ct()))); return new Arr([a.data.length + extra.length], a.data.concat(extra)); }
function find(a, w) {
  a = asArr(a); w = asArr(w);
  const r = w.shape.length;
  if (r === 0) return scalar(+match(a, w, ct()));
  let A = a; if (A.shape.length < r) A = new Arr(new Array(r - A.shape.length).fill(1).concat(A.shape), A.data);
  if (A.shape.length > r) return reshape(w.shape, scalar(0));
  const out = new Array(w.data.length).fill(0), idx = new Array(r).fill(0);
  const ws = new Array(r); let s = 1; for (let i = r - 1; i >= 0; i--) { ws[i] = s; s *= w.shape[i]; }
  const as = new Array(r); s = 1; for (let i = r - 1; i >= 0; i--) { as[i] = s; s *= A.shape[i]; }
  for (let o = 0; o < w.data.length; o++) {
    let ok = true;
    for (let i = 0; i < r; i++) if (idx[i] + A.shape[i] > w.shape[i]) { ok = false; break; }
    if (ok) {
      const p = new Array(r).fill(0);
      for (let q = 0; q < A.data.length && ok; q++) {
        let src = 0; for (let i = 0; i < r; i++) src += (idx[i] + p[i]) * ws[i];
        if (!match(w.data[src], A.data[q], ct())) ok = false;
        for (let i = r - 1; i >= 0; i--) { if (++p[i] < A.shape[i]) break; p[i] = 0; }
      }
      if (A.data.length === 0) ok = true;
    }
    out[o] = +ok;
    for (let i = r - 1; i >= 0; i--) { if (++idx[i] < w.shape[i]) break; idx[i] = 0; }
  }
  return new Arr(w.shape.slice(), out);
}
function decode(a, w) {
  a = asArr(a); w = asArr(w);
  const W = w.shape.length === 0 ? new Arr([1], w.data) : w;
  const n = W.shape[0], rest = W.shape.slice(1), cols = prod(rest);
  const A = a.shape.length === 0 ? new Arr([n], new Array(n).fill(a.data[0])) : a;
  if (A.shape[A.shape.length - 1] !== n && A.data.length !== 1 && n !== 1) lengthErr();
  const radix = A.shape.length <= 1 ? [A.data.length === 1 ? new Array(n).fill(A.data[0]) : A.data] : null;
  if (!radix) domain('higher-rank ⊥');
  const rd = radix[0], out = [];
  for (let c = 0; c < cols; c++) { let v = 0; for (let i = 0; i < Math.max(n, rd.length); i++) { const digit = W.data[(n === 1 ? 0 : i) * cols + c]; v = v * numArg(rd[i % rd.length], '⊥') + numArg(digit, '⊥'); } out.push(v); }
  return new Arr(rest, out);
}
function encode(a, w) {
  a = toVec(a); w = asArr(w);
  const rd = a.data.map(x => numArg(x, '⊤')), out = [], n = rd.length;
  const ws = w.data.map(x => numArg(x, '⊤'));
  const res = new Array(n * ws.length);
  ws.forEach((v, c) => {
    let x = v;
    for (let i = n - 1; i >= 0; i--) { const r = rd[i]; if (r === 0) { res[i * ws.length + c] = x; x = 0; } else { const m = S2['|'](r, x); res[i * ws.length + c] = m; x = (x - m) / r; } }
  });
  void out;
  return new Arr([n].concat(w.shape), res);
}
function solveLS(A, B) {           // least squares by Householder QR (doubles)
  const m = A.length, n = A[0].length, k = B[0].length;
  const R = A.map(r => r.slice()), Y = B.map(r => r.slice());
  for (let j = 0; j < n; j++) {
    let norm = 0; for (let i = j; i < m; i++) norm += R[i][j] * R[i][j]; norm = Math.sqrt(norm);
    if (norm === 0) domain('singular matrix');
    const s = R[j][j] > 0 ? -norm : norm, u0 = R[j][j] - s;
    const v = [u0]; for (let i = j + 1; i < m; i++) v.push(R[i][j]);
    const vv = v.reduce((p, x) => p + x * x, 0);
    if (vv === 0) continue;
    for (let c = j; c < n; c++) { let d = 0; for (let i = j; i < m; i++) d += v[i - j] * R[i][c]; d = 2 * d / vv; for (let i = j; i < m; i++) R[i][c] -= d * v[i - j]; }
    for (let c = 0; c < k; c++) { let d = 0; for (let i = j; i < m; i++) d += v[i - j] * Y[i][c]; d = 2 * d / vv; for (let i = j; i < m; i++) Y[i][c] -= d * v[i - j]; }
  }
  const X = Array.from({ length: n }, () => new Array(k).fill(0));
  for (let c = 0; c < k; c++) for (let i = n - 1; i >= 0; i--) { let s = Y[i][c]; for (let j = i + 1; j < n; j++) s -= R[i][j] * X[j][c]; if (Math.abs(R[i][i]) < 1e-14 * Math.abs(R[0][0])) domain('singular matrix'); X[i][c] = s / R[i][i]; }
  return X;
}
const toMat = a => { a = asArr(a); if (a.shape.length === 0) return [[numArg(a.data[0], '⌹')]]; if (a.shape.length === 1) return a.data.map(x => [numArg(x, '⌹')]); if (a.shape.length !== 2) rankErr(); const [r, c] = a.shape; return Array.from({ length: r }, (_, i) => a.data.slice(i * c, (i + 1) * c).map(x => numArg(x, '⌹'))); };
function domino(a, w) {
  if (a === undefined) {
    const W = toMat(w); const m = W.length, I = Array.from({ length: m }, (_, i) => Array.from({ length: m }, (_, j) => +(i === j)));
    const X = solveLS(W, I), n = X.length;
    if (asArr(w).shape.length <= 1) return new Arr(asArr(w).shape.slice(), X.map(r => r[0]).slice(0, asArr(w).data.length));
    return new Arr([n, m], X.flat());
  }
  const A = asArr(a), W = asArr(w), X = solveLS(toMat(W), toMat(A));
  if (A.shape.length <= 1) return new Arr([X.length], X.map(r => r[0]));
  return new Arr([X.length, X[0].length], X.flat());
}
function replicate(a, w, k) {
  w = asArr(w); if (w.shape.length === 0) w = new Arr([1], w.data);
  if (k === undefined) k = w.shape.length - 1;
  const W = moveAxisLast(w, k), n = W.shape[W.shape.length - 1], rows = prod(W.shape.slice(0, -1));
  let c = asArr(a).data.map(x => toInt(x, '/'));
  if (c.length === 1) c = new Array(n).fill(c[0]);
  let src = W; let m = n;
  if (n === 1 && c.length > 1) { const d = []; for (let i = 0; i < rows; i++) for (let j = 0; j < c.length; j++) d.push(W.data[i]); const sh = W.shape.slice(); sh[sh.length - 1] = c.length; src = new Arr(sh, d); m = c.length; }
  if (c.length !== m) lengthErr();
  const total = c.reduce((p, x) => p + Math.abs(x), 0), d = [], fill = prototype(w);
  for (let i = 0; i < rows; i++) c.forEach((cnt, j) => { for (let t = 0; t < Math.abs(cnt); t++) d.push(cnt > 0 ? src.data[i * m + j] : fill); });
  const sh = W.shape.slice(); sh[sh.length - 1] = total;
  const out = new Arr(sh, d); if (!d.length) out.proto = fill;
  return moveLastTo(out, k);
}
function expand(a, w, k) {
  w = asArr(w); if (w.shape.length === 0) w = new Arr([1], w.data);
  if (k === undefined) k = w.shape.length - 1;
  const W = moveAxisLast(w, k), n = W.shape[W.shape.length - 1], rows = prod(W.shape.slice(0, -1));
  const c = asArr(a).data.map(x => toInt(x, '\\')), pos = c.filter(x => x > 0).length;
  if (pos !== n && !(n === 1)) lengthErr();
  const fill = prototype(w), d = [];
  const total = c.reduce((p, x) => p + (x === 0 ? 1 : Math.abs(x)), 0);
  for (let i = 0; i < rows; i++) { let j = 0; for (const cnt of c) { if (cnt > 0) { for (let t = 0; t < cnt; t++) d.push(W.data[i * n + (n === 1 ? 0 : j)]); j++; } else for (let t = 0; t < Math.max(1, -cnt); t++) d.push(fill); } }
  const sh = W.shape.slice(); sh[sh.length - 1] = total;
  return moveLastTo(new Arr(sh, d), k);
}
function tally(w) { w = asArr(w); return scalar(w.shape.length ? w.shape[0] : 1); }
function depthFn(w) {
  const rec = x => { if (!(x instanceof Arr)) return 0; if (x.shape.length === 0 && !(x.data[0] instanceof Arr)) return 0; if (!x.data.length) return 1; const ds = x.data.map(rec); const mx = Math.max(...ds.map(Math.abs)); const uneven = ds.some(v => Math.abs(v) !== mx) || ds.some(v => v < 0); return (mx + 1) * (uneven ? -1 : 1); };
  return scalar(rec(w));
}
function table(w) { w = asArr(w); if (w.shape.length === 0) return new Arr([1, 1], w.data.slice()); const n = w.shape[0]; return new Arr([n, prod(w.shape.slice(1))], w.data.slice()); }

/* ================= the function table ================= */
let formatHook = null, executeHook = null;
export const setHooks = (fmt, exe) => { formatHook = fmt; executeHook = exe; };

const scalarFns = {};
for (const c of '+−×÷*⍟|⌈⌊!○~?') scalarFns[c] = pervade1(S1[c]);
const scalarDy = {};
for (const c of Object.keys(S2)) scalarDy[c] = pervade2(S2[c]);

const ax = (f) => f;   // marker for functions that take an axis
export const PRIMS = {};
const def = (c, m, d, opts) => { PRIMS[c] = new Fn(c, m, d, Object.assign({ prim: c }, opts)); };
for (const c of '+−×÷*⍟|⌈⌊!○?') def(c, scalarFns[c], scalarDy[c] || null, { scalar: true });
for (const c of '∧∨⍲⍱<≤=≥>≠') def(c, null, scalarDy[c], { scalar: true });
def('~', scalarFns['~'], (a, w) => without(a, w));
def('⍴', shape, reshapeFn);
def(',', w => ravel(w), (a, w) => catenate(asArr(a), asArr(w)), { axisFn: k => new Fn(',', w => { w = asArr(w); const kk = k; if (!Number.isInteger(kk)) { const s = w.shape.slice(); s.splice(Math.ceil(kk), 0, 1); return new Arr(s, w.data.slice()); } const s = w.shape.slice(); const n = s.splice(kk, 1); return n; }, (a, w) => catenate(asArr(a), asArr(w), k)) });
def('⍪', table, (a, w) => catenate(asArr(a), asArr(w), 0), { axisFn: k => new Fn('⍪', table, (a, w) => catenate(asArr(a), asArr(w), k)) });
def('⌽', w => reverse(w), (a, w) => rotate(a, w, asArr(w).shape.length - 1), { axisFn: k => new Fn('⌽', w => reverse(w, k), (a, w) => rotate(a, w, k)) });
def('⊖', w => reverse(w, 0), (a, w) => rotate(a, w, 0), { axisFn: k => new Fn('⊖', w => reverse(w, k), (a, w) => rotate(a, w, k)) });
def('⍉', transpose, dyadicTranspose);
PRIMS['?'] = new Fn('?', scalarFns['?'], (a, w) => {   // deal: X distinct random integers from ⍳Y
  const x = toInt(scalarNum(a), '?'), y = toInt(scalarNum(w), '?'); if (x < 0 || y < 0 || x > y) domain();
  const p = Array.from({ length: y }, (_, i) => i + IO());
  for (let i = 0; i < x; i++) { const j = i + Math.floor(rand() * (y - i)); const t = p[i]; p[i] = p[j]; p[j] = t; }
  return new Arr([x], p.slice(0, x));
}, { prim: '?' });
PRIMS['≠'] = new Fn('≠', w => {   // unique mask: 1 for the first occurrence of each major cell
  w = asArr(w); if (w.shape.length === 0) return new Arr([1], [1]);
  const cs = majorCells(w), seen = []; return new Arr([cs.length], cs.map(c => (seen.some(x => match(x, c, ct())) ? 0 : (seen.push(c), 1))));
}, scalarDy['≠'], { prim: '≠', scalar: true });
def('↑', mix, (a, w) => take(a, w), { axisFn: k => new Fn('↑', mix, (a, w) => take(intVec(a), w, toVec(asArr(k)).data.map(x => x))) });
def('↓', w => split(w), (a, w) => drop(a, w), { axisFn: k => new Fn('↓', w => split(w, k), (a, w) => drop(a, w, [k])) });
def('⊂', w => enclose(asArr(w)), partitionedEnclose, { axisFn: k => new Fn('⊂', w => encloseAxis(w, k), (a, w) => partitionedEnclose(a, w, k)) });
def('⊆', nest, partition);
def('⊃', first, pick);
def('∊', enlist, (a, w) => member(asArr(a), w));
def('⍳', iota, indexOf);
def('⍸', where, intervalIndex);
def('⌷', w => w, squad);
def('⊣', w => w, a => a);
def('⊢', w => w, (a, w) => w);
def('≡', depthFn, (a, w) => scalar(+match(a, w, ct())));
def('≢', tally, (a, w) => scalar(+!match(a, w, ct())));
def('⍋', w => grade(w, false), null);
def('⍒', w => grade(w, true), null);
def('∪', unique, union);
def('∩', null, intersect);
def('⍷', null, find);
def('⊥', null, decode);
def('⊤', null, encode);
def('⌹', w => domino(undefined, w), (a, w) => domino(a, w));
def('⍕', w => formatHook(w, null), (a, w) => formatHook(w, a));
def('⍎', w => executeHook(w), null);
void ax;

function encloseAxis(w, k) {
  w = asArr(w); const axes = toVec(asArr(k)).data.map(x => x);
  const keep = []; for (let i = 0; i < w.shape.length; i++) if (!axes.includes(i)) keep.push(i);
  const perm = keep.concat(axes), T = transposeBy(w, perm);
  const fr = keep.map(i => w.shape[i]), cs = axes.map(i => w.shape[i]), cn = prod(cs), out = [];
  for (let i = 0; i < prod(fr); i++) out.push(new Arr(cs.slice(), T.data.slice(i * cn, (i + 1) * cn)));
  return nestedOf(fr, out);
}

/* ================= identities for reduction of empty arrays ================= */
const IDENT = { '+': 0, '−': 0, '×': 1, '÷': 1, '|': 0, '⌈': -Number.MAX_VALUE, '⌊': Number.MAX_VALUE, '*': 1, '!': 1, '∧': 1, '∨': 0, '<': 0, '≤': 1, '=': 1, '≥': 1, '>': 0, '≠': 0, '⍱': 0, '⍲': 1 };

/* ================= operators ================= */
const fnOf = v => v;   // operand values are { k: 'F', f } or { k: 'A', v }

function reduceAlong(f, w, k, nwise) {
  w = asArr(w);
  if (w.shape.length === 0) return w;
  if (k === undefined) k = w.shape.length - 1;
  const W = moveAxisLast(w, k), n = W.shape[W.shape.length - 1], rows = prod(W.shape.slice(0, -1)), out = [];
  if (nwise !== undefined) {
    const m = nwise, len = n - Math.abs(m) + 1; if (len < 0) lengthErr();
    for (let i = 0; i < rows; i++) for (let j = 0; j < len; j++) {
      const seg = W.data.slice(i * n + j, i * n + j + Math.abs(m)); if (m < 0) seg.reverse();
      let acc = asArr(seg[seg.length - 1]); for (let t = seg.length - 2; t >= 0; t--) acc = f.dyad(asArr(seg[t]), acc);
      out.push(enclose(acc));
    }
    const sh = W.shape.slice(); sh[sh.length - 1] = len;
    return moveLastTo(new Arr(sh, out.map(asItem)), k);
  }
  for (let i = 0; i < rows; i++) {
    if (n === 0) { if (f.prim && f.prim in IDENT) { out.push(IDENT[f.prim]); continue; } if (f.prim === ',') { out.push(new Arr([0], [])); continue; } domain('no identity for this reduction'); }
    let acc = asArr(W.data[i * n + n - 1]);
    if (f.scalar && W.data.slice(i * n, i * n + n).every(x => !(x instanceof Arr))) {
      // fast path: scalar primitive on simple items
      let a = W.data[i * n + n - 1]; const g = S2[f.prim];
      for (let j = n - 2; j >= 0; j--) a = g(W.data[i * n + j], a);
      out.push(a); continue;
    }
    for (let j = n - 2; j >= 0; j--) acc = f.dyad(asArr(W.data[i * n + j]), acc);
    out.push(asItem(acc));
  }
  const sh = W.shape.slice(0, -1);
  return new Arr(sh, out);
}
function scanAlong(f, w, k) {
  w = asArr(w); if (w.shape.length === 0) return w;
  if (k === undefined) k = w.shape.length - 1;
  const W = moveAxisLast(w, k), n = W.shape[W.shape.length - 1], rows = prod(W.shape.slice(0, -1)), d = [];
  const assoc = f.prim && '+×⌈⌊∧∨'.includes(f.prim);
  for (let i = 0; i < rows; i++) {
    if (assoc) { let acc = asArr(W.data[i * n]); d.push(asItem(acc)); for (let j = 1; j < n; j++) { acc = f.dyad(acc, asArr(W.data[i * n + j])); d.push(asItem(acc)); } continue; }
    for (let j = 0; j < n; j++) { let acc = asArr(W.data[i * n + j]); for (let t = j - 1; t >= 0; t--) acc = f.dyad(asArr(W.data[i * n + t]), acc); d.push(asItem(acc)); }
  }
  return moveLastTo(new Arr(W.shape.slice(), d), k);
}
function each(f) {
  return new Fn(`${f.name}¨`,
    w => { w = asArr(w); const r = new Arr(w.shape.slice(), w.data.map(x => asItem(f.monad(asArr(x))))); return r; },
    (a, w) => {
      a = asArr(a); w = asArr(w);
      let A = a, W = w;
      if (a.data.length === 1 && w.data.length !== 1) A = reshape(w.shape, a);
      else if (w.data.length === 1 && a.data.length !== 1) W = reshape(a.shape, w);
      else if (!sameShape(a.shape, w.shape)) { if (a.data.length === 1 && w.data.length === 1) { W = new Arr(a.shape.length >= w.shape.length ? a.shape : w.shape, w.data); A = new Arr(W.shape, a.data); } else (a.shape.length !== w.shape.length ? rankErr() : lengthErr()); }
      return new Arr(W.shape.slice(), W.data.map((x, i) => asItem(f.dyad(asArr(A.data[i]), asArr(x)))));
    });
}
function outer(g) {
  return new Fn(`∘.${g.name}`, null, (a, w) => {
    a = asArr(a); w = asArr(w);
    if (g.scalar && a.data.every(x => !(x instanceof Arr)) && w.data.every(x => !(x instanceof Arr))) {
      const h = S2[g.prim], d = []; for (const x of a.data) for (const y of w.data) d.push(h(x, y));
      return new Arr(a.shape.concat(w.shape), d);
    }
    const d = []; for (const x of a.data) for (const y of w.data) d.push(asItem(g.dyad(asArr(x), asArr(y))));
    return new Arr(a.shape.concat(w.shape), d);
  });
}
function inner(f, g) {
  return new Fn(`${f.name}.${g.name}`, null, (a, w) => {
    a = asArr(a); w = asArr(w);
    if (a.shape.length === 0) a = new Arr([w.shape.length ? w.shape[0] : 1], new Array(w.shape.length ? w.shape[0] : 1).fill(a.data[0]));
    if (w.shape.length === 0) w = new Arr([a.shape[a.shape.length - 1]], new Array(a.shape[a.shape.length - 1]).fill(w.data[0]));
    const n = a.shape[a.shape.length - 1], m = w.shape[0];
    if (n !== m && n !== 1 && m !== 1) lengthErr();
    const L = Math.max(n, m), ar = prod(a.shape.slice(0, -1)), wc = prod(w.shape.slice(1)), d = [];
    const fast = f.scalar && g.scalar && a.data.every(x => !(x instanceof Arr)) && w.data.every(x => !(x instanceof Arr));
    const F2 = fast ? S2[f.prim] : null, G2 = fast ? S2[g.prim] : null;
    for (let i = 0; i < ar; i++) for (let j = 0; j < wc; j++) {
      if (fast) {
        if (L === 0) { d.push(IDENT[f.prim] ?? 0); continue; }
        let acc = G2(a.data[i * n + (n === 1 ? 0 : L - 1)], w.data[(m === 1 ? 0 : L - 1) * wc + j]);
        for (let t = L - 2; t >= 0; t--) acc = F2(G2(a.data[i * n + (n === 1 ? 0 : t)], w.data[(m === 1 ? 0 : t) * wc + j]), acc);
        d.push(acc); continue;
      }
      const row = new Arr([L], Array.from({ length: L }, (_, t) => a.data[i * n + (n === 1 ? 0 : t)]));
      const col = new Arr([L], Array.from({ length: L }, (_, t) => w.data[(m === 1 ? 0 : t) * wc + j]));
      const prodv = g.dyad(row, col);
      { const rv = reduceAlong(f, prodv); d.push(rv.shape.length === 0 ? rv.data[0] : asItem(rv)); }
    }
    return new Arr(a.shape.slice(0, -1).concat(w.shape.slice(1)), d);
  });
}
/** f⍤g with a function on the right: atop, f (g ⍵) and f (⍺ g ⍵) */
function atop(f, g) { return new Fn(`${f.name}⍤${g.name}`, w => f.monad(g.monad(w)), (a, w) => f.monad(g.dyad(a, w))); }
/** f⌺s, the stencil: ⍺ f ⍵ for every neighbourhood ⍵ of size s (odd sizes; a second row of s gives movements of 1),
 *  padded with the prototype; ⍺ is the number of fill cells per axis, positive before and negative after. */
function stencil(f, sv) {
  const S = asArr(sv); let size, step;
  if (S.shape.length === 2) { size = S.data.slice(0, S.shape[1]).map(x => toInt(x, '⌺')); step = S.data.slice(S.shape[1]).map(x => toInt(x, '⌺')); }
  else { size = toVec(S).data.map(x => toInt(x, '⌺')); step = size.map(() => 1); }
  if (size.some(x => x < 1 || x % 2 === 0) || step.some(x => x !== 1)) err(16, 'NONCE ERROR: ⌺ supports odd neighbourhood sizes with movement 1');
  return new Fn(`${f.name}⌺`, w => {
    w = asArr(w); const k = size.length; if (k > w.shape.length) rankErr();
    const frame = w.shape.slice(0, k), rest = w.shape.slice(k), restN = prod(rest), fill = prototype(w);
    const strides = []; let st = restN; for (let i = w.shape.length - 1, j = k - 1; j >= 0; i--, j--) { strides[j] = st; st *= w.shape[j]; }
    const results = [], pos = new Array(k).fill(0), nfr = prod(frame), win = prod(size);
    for (let o = 0; o < nfr; o++) {
      const d = new Array(win * restN), off = new Array(k).fill(0), pad = pos.map((p, i) => { const h = (size[i] - 1) / 2, lo = p - h, hi = p + h - (frame[i] - 1); return lo < 0 ? -lo : hi > 0 ? -hi : 0; });
      for (let q = 0; q < win; q++) {
        let src = 0, inside = true;
        for (let i = 0; i < k; i++) { const x = pos[i] - (size[i] - 1) / 2 + off[i]; if (x < 0 || x >= frame[i]) { inside = false; break; } src += x * strides[i]; }
        for (let t = 0; t < restN; t++) d[q * restN + t] = inside ? w.data[src + t] : fill;
        for (let i = k - 1; i >= 0; i--) { if (++off[i] < size[i]) break; off[i] = 0; }
      }
      results.push(f.dyad(new Arr([k], pad), new Arr(size.concat(rest), d)));
      for (let i = k - 1; i >= 0; i--) { if (++pos[i] < frame[i]) break; pos[i] = 0; }
    }
    const m = mixResults(results); return new Arr(frame.concat(m.shape.slice(1)), m.data);
  }, null);
}
function rankOp(f, kv) {
  const k = intVec(kv, '⍤');
  const [km, kl, kr] = k.length === 1 ? [k[0], k[0], k[0]] : k.length === 2 ? [k[1], k[0], k[1]] : k;
  const eff = (kk, r) => (kk < 0 ? Math.max(0, r + kk) : Math.min(kk, r));
  const glue = (frame, results) => {
    const rs = results.map(asArr), r = Math.max(0, ...rs.map(x => x.shape.length));
    const shp = new Array(r).fill(0);
    for (const x of rs) { const s = new Array(r - x.shape.length).fill(1).concat(x.shape); s.forEach((v, i) => { shp[i] = Math.max(shp[i], v); }); }
    const d = [];
    for (const x of rs) { const y = new Arr(new Array(r - x.shape.length).fill(1).concat(x.shape), x.data); y.proto = prototype(x); for (const v of take(shp, y).data) d.push(v); }
    return new Arr(frame.concat(shp), d);
  };
  return new Fn(`${f.name}⍤`,
    w => { w = asArr(w); const c = cells(w, eff(km, w.shape.length)); return glue(c.frame, c.cells.map(x => f.monad(x))); },
    (a, w) => {
      a = asArr(a); w = asArr(w);
      const ca = cells(a, eff(kl, a.shape.length)), cw = cells(w, eff(kr, w.shape.length));
      let frame, pairs;
      if (sameShape(ca.frame, cw.frame)) { frame = ca.frame; pairs = ca.cells.map((x, i) => [x, cw.cells[i]]); }
      else if (ca.frame.length === 0) { frame = cw.frame; pairs = cw.cells.map(x => [ca.cells[0], x]); }
      else if (cw.frame.length === 0) { frame = ca.frame; pairs = ca.cells.map(x => [x, cw.cells[0]]); }
      else {  // prefix agreement
        const [sh, lo] = ca.frame.length < cw.frame.length ? [ca, cw] : [cw, ca];
        if (!sh.frame.every((v, i) => v === lo.frame[i])) lengthErr();
        const rep = prod(lo.frame.slice(sh.frame.length)); frame = lo.frame;
        pairs = lo.cells.map((x, i) => (sh === ca ? [ca.cells[Math.floor(i / rep)], x] : [x, cw.cells[Math.floor(i / rep)]]));
      }
      return glue(frame, pairs.map(([x, y]) => f.dyad(x, y)));
    });
}
function powerOp(f, g) {
  return new Fn(`${f.name}⍣`,
    w => run(undefined, w), (a, w) => run(a, w));
  function run(a, w) {
    if (g.k === 'A') {
      const n = scalarInt(g.v, '⍣'); if (n < 0) domain('inverse functions are not supported');
      let x = w; for (let i = 0; i < n; i++) x = f.f.call(a, x); return x;
    }
    let x = w;
    for (let i = 0; i < 1e6; i++) { const y = f.f.call(a, x); const stop = g.f.dyad(y, x); x = y; if (asArr(stop).data[0] === 1) return x; }
    err(10, 'LIMIT ERROR: ⍣ did not converge');
  }
}
function atOp(fv, iv) {
  const apply = w => {
    w = asArr(w);
    let mask;          // boolean over major cells / items
    if (iv.k === 'F') {
      const b = asArr(iv.f.monad(w));
      if (!sameShape(b.shape, w.shape)) lengthErr();
      const pos = []; b.data.forEach((v, i) => { if (v === 1) pos.push(i); else if (v !== 0) domain(); });
      const sel = new Arr([pos.length], pos.map(i => w.data[i]));
      const nv = fv.k === 'F' ? asArr(fv.f.monad(sel)) : asArr(fv.v);
      if (nv.data.length !== 1 && nv.data.length !== pos.length) lengthErr();
      const d = w.data.slice(); pos.forEach((p, j) => { d[p] = nv.data.length === 1 ? nv.data[0] : nv.data[j]; });
      return new Arr(w.shape.slice(), d);
    }
    const idx = asArr(iv.v);
    if (w.shape.length <= 1 || idx.data.every(x => !(x instanceof Arr))) {
      // indices into the first axis (major cells)
      const ii = idx.data.map(x => toInt(x, '@') - IO());
      if (w.shape.length === 0) indexErr();
      const cs = majorCells(w);
      ii.forEach(i => { if (i < 0 || i >= cs.length) indexErr(); });
      const sel = assemble([ii.length], ii.map(i => cs[i]));
      const fixedSel = w.shape.length === 1 ? new Arr(idx.shape.length ? [ii.length] : [], ii.map(i => w.data[i])) : sel;
      let nv = fv.k === 'F' ? asArr(fv.f.monad(fixedSel)) : asArr(fv.v);
      const cellN = prod(w.shape.slice(1));
      const d = w.data.slice();
      if (nv.data.length === 1 && ii.length * cellN !== 1) nv = reshape([ii.length * cellN], nv);
      if (nv.data.length !== ii.length * cellN) lengthErr();
      ii.forEach((i, j) => { for (let t = 0; t < cellN; t++) d[i * cellN + t] = nv.data[j * cellN + t]; });
      return new Arr(w.shape.slice(), d);
    }
    // choose indexing: items are index vectors
    const strides = []; let s = 1; for (let i = w.shape.length - 1; i >= 0; i--) { strides[i] = s; s *= w.shape[i]; }
    const pos = idx.data.map(v => asArr(v).data.reduce((p, x, i) => p + (toInt(x) - IO()) * strides[i], 0));
    const sel = new Arr([pos.length], pos.map(p => w.data[p]));
    const nv = fv.k === 'F' ? asArr(fv.f.monad(sel)) : asArr(fv.v);
    const d = w.data.slice(); pos.forEach((p, j) => { d[p] = nv.data.length === 1 ? nv.data[0] : nv.data[j]; });
    return new Arr(w.shape.slice(), d);
    void mask;
  };
  return new Fn('@', apply, (a, w) => { if (fv.k !== 'F') domain(); const g = new Fn('', x => fv.f.dyad(a, x), null); return atOp({ k: 'F', f: g }, iv).monad(w); });
}
function keyOp(f) {
  const group = w => { w = asArr(w); const cs = w.shape.length ? majorCells(w) : [w]; const keys = [], idx = []; cs.forEach((c, i) => { const j = keys.findIndex(k => match(k, c, ct())); if (j < 0) { keys.push(c); idx.push([i]); } else idx[j].push(i); }); return { keys, idx }; };
  return new Fn(`${f.name}⌸`,
    w => { const { keys, idx } = group(w); return mixResults(keys.map((k, j) => f.dyad(k, new Arr([idx[j].length], idx[j].map(i => i + IO()))))); },
    (a, w) => { const { keys, idx } = group(a); const W = asArr(w); const wc = majorCells(W); return mixResults(keys.map((k, j) => f.dyad(k, assemble([idx[j].length], idx[j].map(i => wc[i]))))); });
}
const mixResults = rs => mix(new Arr([rs.length], rs.map(x => asItem(asArr(x)))));
function jot(lv, rv) {
  if (lv.k === 'A' && rv.k === 'F') return new Fn(`∘`, w => rv.f.dyad(lv.v, w), null);
  if (lv.k === 'F' && rv.k === 'A') return new Fn(`∘`, w => lv.f.dyad(w, rv.v), null);
  if (lv.k === 'F' && rv.k === 'F') return new Fn(`${lv.f.name}∘${rv.f.name}`, w => lv.f.monad(rv.f.monad(w)), (a, w) => lv.f.dyad(a, rv.f.monad(w)));
  domain();
}
function over(lv, rv) { return new Fn('⍥', w => lv.f.monad(rv.f.monad(w)), (a, w) => lv.f.dyad(rv.f.monad(a), rv.f.monad(w))); }
function commute(v) {
  if (v.k === 'A') return new Fn('⍨', () => v.v, () => v.v);
  return new Fn(`${v.f.name}⍨`, w => v.f.dyad(w, w), (a, w) => v.f.dyad(w, a));
}
function reduceOp(v, firstAxis, axis) {
  if (v.k === 'A') return new Fn('/', null, (a, w) => replicate(v.v, w, axis !== undefined ? axis : firstAxis ? 0 : undefined));
  const f = v.f;
  return new Fn(`${f.name}/`,
    w => reduceAlong(f, w, axis !== undefined ? axis : firstAxis ? 0 : undefined),
    (a, w) => reduceAlong(f, w, axis !== undefined ? axis : firstAxis ? 0 : undefined, scalarInt(a, '/')));
}
function scanOp(v, firstAxis, axis) {
  if (v.k === 'A') return new Fn('\\', null, (a, w) => expand(v.v, w, axis !== undefined ? axis : firstAxis ? 0 : undefined));
  return new Fn(`${v.f.name}\\`, w => scanAlong(v.f, w, axis !== undefined ? axis : firstAxis ? 0 : undefined), null);
}

export const OPS1 = {
  '¨': v => { if (v.k !== 'F') domain(); return each(v.f); },
  '⍨': v => commute(v),
  '/': (v, axis) => reduceOp(v, false, axis),
  '⌿': (v, axis) => reduceOp(v, true, axis),
  '\\': (v, axis) => scanOp(v, false, axis),
  '⍀': (v, axis) => scanOp(v, true, axis),
  '⌸': v => keyOp(v.f),
  '&': v => v.f,
};
export const OPS2 = {
  '∘': (l, r) => jot(l, r),
  '.': (l, r) => (l.k === 'jot' ? outer(r.f) : inner(l.f, r.f)),
  '⍣': (l, r) => powerOp(l, r),
  '⍤': (l, r) => (r.k === 'F' ? atop(l.f, r.f) : rankOp(l.f, r.v)),
  '⍥': (l, r) => over(l, r),
  '@': (l, r) => atOp(l, r),
  '⍠': (l) => l.f,
  '⌺': (l, r) => stencil(l.f, r.v),
};
void fnOf; void zilde; void vec; void typeProto; void emptyLike; void isChar; void isNum;
export { mix, split, take, drop, enlist, reshapeFn, catenate, transposeBy, majorCells, replicate, expand };
