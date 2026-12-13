// Orthogonal factorizations and reductions: QR by Householder, Givens, classical and modified
// Gram–Schmidt; reduction to Hessenberg form; reduction of a symmetric matrix to tridiagonal form
// by Householder (Wilkinson–Reinsch tred2) or by Givens rotations (Givens' 1954 method).
import { D, E } from '../core/precision.js';
import { Z, ONE, zeros, eye, copy, square, symmetric, sign, hyp } from './base.js';

/** Householder reflector for x: returns unit v with (I − 2vvᵀ)x = ∓‖x‖e₁, or null if x is already zero. */
function reflector(x) {
  const norm = x.reduce((s, t) => s.plus(t.times(t)), Z()).sqrt();
  if (norm.isZero()) return null;
  const v = x.slice(); v[0] = v[0].plus(sign(norm, x[0]));
  const vn = v.reduce((s, t) => s.plus(t.times(t)), Z()).sqrt();
  return v.map(t => t.div(vn));
}
/** Apply H = I − 2vvᵀ, acting on rows k.. of a from the left (cols c0..), or on columns k.. from the right. */
function applyLeft(a, v, k, c0 = 0) {
  for (let j = c0; j < a[0].length; j++) {
    let s = Z(); for (let i = 0; i < v.length; i++) s = s.plus(v[i].times(a[k + i][j]));
    s = s.times(2); for (let i = 0; i < v.length; i++) a[k + i][j] = a[k + i][j].minus(s.times(v[i]));
  }
}
function applyRight(a, v, k) {
  for (const row of a) {
    let s = Z(); for (let i = 0; i < v.length; i++) s = s.plus(row[k + i].times(v[i]));
    s = s.times(2); for (let i = 0; i < v.length; i++) row[k + i] = row[k + i].minus(s.times(v[i]));
  }
}

/** Householder QR: A = Q·R with Q m×m orthogonal. Returns [Q, R]. */
export function householderQR(A) {
  const m = A.length, n = A[0].length, R = copy(A), Q = eye(m);
  for (let k = 0; k < Math.min(m - 1, n); k++) {
    const v = reflector(R.slice(k).map(r => r[k])); if (!v) continue;
    applyLeft(R, v, k, k); applyRight(Q, v, k);
    for (let i = k + 1; i < m; i++) R[i][k] = Z();
  }
  return [Q, R];
}
/** Givens QR: plane rotations zero R below the diagonal, bottom up. Returns [Q, R]. */
export function givensQR(A) {
  const m = A.length, n = A[0].length, R = copy(A), Q = eye(m);
  for (let j = 0; j < n; j++) for (let i = m - 1; i > j; i--) {
    const a = R[i - 1][j], b = R[i][j]; if (b.isZero()) continue;
    const r = hyp(a, b), c = a.div(r), s = b.div(r);
    for (let k = 0; k < n; k++) { const x = R[i - 1][k], y = R[i][k]; R[i - 1][k] = c.times(x).plus(s.times(y)); R[i][k] = c.times(y).minus(s.times(x)); }
    for (let k = 0; k < m; k++) { const x = Q[k][i - 1], y = Q[k][i]; Q[k][i - 1] = c.times(x).plus(s.times(y)); Q[k][i] = c.times(y).minus(s.times(x)); }
    R[i][j] = Z();
  }
  return [Q, R];
}
/** Gram–Schmidt QR (thin: Q m×n, R n×n). Classical projects the original column, modified the updated one. */
function gramSchmidt(A, modified) {
  const m = A.length, n = A[0].length; if (m < n) throw E(11);
  const Q = zeros(m, n), R = zeros(n, n);
  for (let j = 0; j < n; j++) {
    let v = A.map(r => r[j]);
    for (let i = 0; i < j; i++) {
      const src = modified ? v : A.map(r => r[j]);
      let s = Z(); for (let k = 0; k < m; k++) s = s.plus(Q[k][i].times(src[k]));
      R[i][j] = s; v = v.map((x, k) => x.minus(s.times(Q[k][i])));
    }
    const nv = v.reduce((s, x) => s.plus(x.times(x)), Z()).sqrt();
    if (nv.isZero()) throw E(0);                                   // columns linearly dependent
    R[j][j] = nv; for (let k = 0; k < m; k++) Q[k][j] = v[k].div(nv);
  }
  return [Q, R];
}
export const cgsQR = A => gramSchmidt(A, false);
export const mgsQR = A => gramSchmidt(A, true);

/** Householder reduction to upper Hessenberg form: A = Q·H·Qᵀ. Returns [H, Q]. */
export function hessenberg(A) {
  const n = square(A), H = copy(A), Q = eye(n);
  for (let k = 0; k < n - 2; k++) {
    const v = reflector(H.slice(k + 1).map(r => r[k])); if (!v) continue;
    applyLeft(H, v, k + 1); applyRight(H, v, k + 1); applyRight(Q, v, k + 1);
    for (let i = k + 2; i < n; i++) H[i][k] = Z();
  }
  return [H, Q];
}
/** Symmetric A → tridiagonal T = Qᵀ·A·Q by Householder reflections (as in tred2). Returns [T, Q]. */
export function tridiagHouseholder(A) {
  symmetric(A);
  const [H, Q] = hessenberg(A), n = H.length;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (Math.abs(i - j) > 1) H[i][j] = Z();
  for (let i = 0; i + 1 < n; i++) H[i][i + 1] = H[i + 1][i];                       // exact symmetry
  return [H, Q];
}
/** Givens' method: symmetric A → tridiagonal by plane rotations in planes (k+1, i). Returns [T, rotations]. */
export function tridiagGivens(A) {
  const n = symmetric(A), a = copy(A); let count = 0;
  for (let k = 0; k < n - 2; k++) for (let i = k + 2; i < n; i++) {
    const x = a[k + 1][k], y = a[i][k]; if (y.isZero()) continue;
    const r = hyp(x, y), c = x.div(r), s = y.div(r), p = k + 1; count++;
    for (let j = 0; j < n; j++) { const u = a[p][j], w = a[i][j]; a[p][j] = c.times(u).plus(s.times(w)); a[i][j] = c.times(w).minus(s.times(u)); }
    for (let j = 0; j < n; j++) { const u = a[j][p], w = a[j][i]; a[j][p] = c.times(u).plus(s.times(w)); a[j][i] = c.times(w).minus(s.times(u)); }
    a[i][k] = a[k][i] = Z();
  }
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (Math.abs(i - j) > 1) a[i][j] = Z();
  return [a, count];
}
