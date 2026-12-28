// Dense matrix helpers for the linear-algebra tab. Matrices are arrays of rows of Decimals.
// All work runs at the working precision plus guard digits; results are rounded when stored.
import { D, E, done, getP } from '../core/precision.js';
import { S, MATS } from '../core/state.js';
import { MatRef, isMat } from '../core/matref.js';
import { M } from '../functions/matrix.js';

export const Z = () => new D(0);
export const ONE = () => new D(1);
/** Stored matrix behind a descriptor, as rows. */
export function rows(ref) {
  if (!isMat(ref)) throw E(1);
  const m = M(ref);
  return Array.from({ length: m.r }, (_, i) => m.v.slice(i * m.c, (i + 1) * m.c));
}
export const zeros = (r, c) => Array.from({ length: r }, () => Array.from({ length: c }, Z));
export function eye(n) { const a = zeros(n, n); for (let i = 0; i < n; i++) a[i][i] = ONE(); return a; }
export const copy = a => a.map(r => r.slice());
export const T = a => a[0].map((_, j) => a.map(r => r[j]));
export const mul = (a, b) => a.map(r => b[0].map((_, j) => r.reduce((s, x, k) => s.plus(x.times(b[k][j])), Z())));
export const sub = (a, b) => a.map((r, i) => r.map((x, j) => x.minus(b[i][j])));
export const frob = a => a.reduce((s, r) => r.reduce((t, x) => t.plus(x.times(x)), s), Z()).sqrt();
/** ‖QᵀQ − I‖_F: how far Q is from orthogonal. */
export const orthErr = q => frob(sub(mul(T(q), q), eye(q[0].length)));
export const column = v => v.map(x => [x]);
export function square(a) { if (a.length !== a[0].length) throw E(11); return a.length; }
export function symmetric(a) {
  const n = square(a), big = a.flat().reduce((s, x) => D.max(s, x.abs()), Z());
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++)
    if (a[i][j].minus(a[j][i]).abs().gt(big.times(new D(10).pow(-(getP() - 5))))) throw E(1);
  return n;
}
/** Working-precision unit roundoff (for deflation tests) and the result tolerance. */
export const epsW = () => new D(10).pow(-(D.precision - 2));
export const tolP = () => new D(10).pow(-(getP() - 2));
export const sign = (a, b) => (b.isNeg() ? a.abs().neg() : a.abs());
export const hyp = (a, b) => D.hypot(a, b);

/** Store results (rows; `cx` marks a partitioned complex matrix) in consecutive matrices from RESULT (C, D, E, A, …); returns their descriptors. */
export function store(...mats) {
  const start = MATS.indexOf(S.result);
  return mats.map((a, k) => {
    const name = MATS[(start + k) % MATS.length];
    S.M[name] = { r: a.length, c: a[0].length, v: a.flat().map(done), cx: !!a.cx };
    return new MatRef(name);
  });
}
/** Eigenvalues as an n×2 matrix [re, im], sorted by real part then imaginary part, largest first. */
export function eigTable(pairs) {
  const scale = pairs.reduce((s, [re, im]) => D.max(s, re.abs(), im.abs()), new D(1)), close = scale.times(new D(10).pow(-(getP() - 5)));
  // real parts equal to working precision (a conjugate pair) count as equal, so +im comes before −im
  pairs.sort((p, q) => (p[0].minus(q[0]).abs().lte(close) ? 0 : q[0].cmp(p[0])) || q[1].cmp(p[1]));
  return pairs.map(([re, im]) => [re, im]);
}
/** Eigenvalues of the 2×2 block [[a, b], [c, d]] as [re, im] pairs. */
export function eig2(a, b, c, d) {
  const p = a.plus(d).div(2), q = a.minus(d).div(2), disc = q.times(q).plus(b.times(c));
  if (disc.gte(0)) { const r = disc.sqrt(); return [[p.plus(r), Z()], [p.minus(r), Z()]]; }
  const r = disc.neg().sqrt(); return [[p, r], [p, r.neg()]];
}
