// Complex matrices at the working precision. In the calculator a complex m×n matrix is kept in the 15C's
// partitioned form Zᴾ, a real 2m×n matrix with the real part above the imaginary part (MATRIX 2 and 3 use
// the same form). Here it is unpacked to rows of { re, im } pairs, worked on, and packed again.
//
//  QR by Householder, Givens and Gram–Schmidt, all with a real non-negative diagonal in R, so the three
//  factorizations of a matrix agree; Hessenberg form; Schur form by single-shift QR with Wilkinson's shift
//  (EISPACK comqr); eigenvectors by back-substitution; classical Jacobi for Hermitian matrices; LU,
//  Cholesky, determinant, least squares; and the SVD of Businger and Golub (CACM Algorithm 358, 1969):
//  unitary reduction to a real bidiagonal form, then the same implicit QR as the real SVD.
import { D, E, getP } from '../core/precision.js';
import { Z, ONE, epsW, rows } from './base.js';
import { diagonalize, sortSVD } from './svd.js';

/* ---- arithmetic on { re, im } without copying ---- */
const c = (re, im) => ({ re, im });
const O = () => c(Z(), Z()), I1 = () => c(ONE(), Z());
const add = (a, b) => c(a.re.plus(b.re), a.im.plus(b.im));
const sub = (a, b) => c(a.re.minus(b.re), a.im.minus(b.im));
const mul = (a, b) => c(a.re.times(b.re).minus(a.im.times(b.im)), a.re.times(b.im).plus(a.im.times(b.re)));
/** conj(a)·b */
const cmul = (a, b) => c(a.re.times(b.re).plus(a.im.times(b.im)), a.re.times(b.im).minus(a.im.times(b.re)));
const scl = (a, r) => c(a.re.times(r), a.im.times(r));
const dvr = (a, r) => c(a.re.div(r), a.im.div(r));
const conj = a => c(a.re, a.im.neg());
const neg = a => c(a.re.neg(), a.im.neg());
const abs2 = a => a.re.times(a.re).plus(a.im.times(a.im));
const abs = a => (a.im.isZero() ? a.re.abs() : a.re.isZero() ? a.im.abs() : abs2(a).sqrt());
const abs1 = a => a.re.abs().plus(a.im.abs());
const isZ = a => a.re.isZero() && a.im.isZero();
const div = (a, b) => dvr(cmul(b, a), abs2(b));
function csqrt(a) {
  if (isZ(a)) return O();
  const t = abs(a).plus(a.re.abs()).div(2).sqrt(), u = a.im.div(t.times(2));
  return a.re.isNeg() ? c(u.abs(), a.im.isNeg() ? t.neg() : t) : c(t, u);
}
/** e^(i·arg a), and 1 for a = 0 */
const phase = a => { const r = abs(a); return r.isZero() ? I1() : dvr(a, r); };

/* ---- matrices ---- */
/** Unpack the partitioned matrix behind a descriptor; an odd number of rows is Error 11. */
export function unpack(ref) {
  const a = rows(ref), m = a.length / 2; if (a.length % 2) throw E(11);
  return Array.from({ length: m }, (_, i) => a[i].map((x, j) => c(x, a[m + i][j])));
}
/** Pack for storing; `cx` makes the matrix panel show it as complex numbers. */
export function pack(a) { const p = [...a.map(r => r.map(x => x.re)), ...a.map(r => r.map(x => x.im))]; p.cx = true; return p; }
export const join = (re, im) => { if (re.length !== im.length || re[0].length !== im[0].length) throw E(11); return re.map((r, i) => r.map((x, j) => c(x, im[i][j]))); };
export const re = a => a.map(r => r.map(x => x.re));
export const im = a => a.map(r => r.map(x => x.im));
const copy = a => a.map(r => r.slice());
const eye = n => Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => (i === j ? I1() : O())));
const zeros = (m, n) => Array.from({ length: m }, () => Array.from({ length: n }, O));
export const H = a => a[0].map((_, j) => a.map(r => conj(r[j])));
export function cmatmul(a, b) {
  if (a[0].length !== b.length) throw E(11);
  return a.map(r => b[0].map((_, j) => r.reduce((s, x, k) => add(s, mul(x, b[k][j])), O())));
}
export const msub = (a, b) => a.map((r, i) => r.map((x, j) => sub(x, b[i][j])));
export const frob = a => a.reduce((s, r) => r.reduce((t, x) => t.plus(abs2(x)), s), Z()).sqrt();
/** ‖QᴴQ − I‖_F: how far Q is from unitary. */
export const unitErr = q => frob(msub(cmatmul(H(q), q), eye(q[0].length)));
const square = a => { if (a.length !== a[0].length) throw E(11); return a.length; };

/* ---- QR ---- */
/** Unit v with (I − 2vvᴴ)x = −e^(iθ)‖x‖e₁, θ = arg x₁; null for x = 0. */
function reflector(x) {
  const norm = x.reduce((s, t) => s.plus(abs2(t)), Z()).sqrt(); if (norm.isZero()) return null;
  const v = x.slice(); v[0] = add(v[0], scl(phase(x[0]), norm));
  const vn = v.reduce((s, t) => s.plus(abs2(t)), Z()).sqrt();
  return v.map(t => dvr(t, vn));
}
function applyLeft(a, v, k, c0 = 0) {                       // rows k.. ← (I − 2vvᴴ)·rows
  for (let j = c0; j < a[0].length; j++) {
    let s = O(); for (let i = 0; i < v.length; i++) s = add(s, cmul(v[i], a[k + i][j]));
    s = scl(s, 2); for (let i = 0; i < v.length; i++) a[k + i][j] = sub(a[k + i][j], mul(v[i], s));
  }
}
function applyRight(a, v, k) {                              // columns k.. ← columns·(I − 2vvᴴ)
  for (const row of a) {
    let s = O(); for (let i = 0; i < v.length; i++) s = add(s, mul(row[k + i], v[i]));
    s = scl(s, 2); for (let i = 0; i < v.length; i++) row[k + i] = sub(row[k + i], mul(s, conj(v[i])));
  }
}
/** Make the diagonal of R real and non-negative, moving the phases into Q. */
function positiveDiagonal(Q, R) {
  for (let k = 0; k < Math.min(R.length, R[0].length); k++) {
    const p = phase(R[k][k]), d = abs(R[k][k]);
    if (!p.im.isZero() || p.re.isNeg()) { R[k] = R[k].map(x => cmul(p, x)); for (const r of Q) r[k] = mul(r[k], p); }
    R[k][k] = c(d, Z());
  }
  return [Q, R];
}
/** Householder QR: A = Q·R, Q unitary m×m. */
export function householderQR(A) {
  const m = A.length, n = A[0].length, R = copy(A), Q = eye(m);
  for (let k = 0; k < Math.min(m - 1, n); k++) {
    const v = reflector(R.slice(k).map(r => r[k])); if (!v) continue;
    applyLeft(R, v, k, k); applyRight(Q, v, k);
    for (let i = k + 1; i < m; i++) R[i][k] = O();
  }
  return positiveDiagonal(Q, R);
}
/** Rotation [cs, sn; −conj(sn), cs], cs real, that takes (a, b) to (r, 0). */
function rotation(a, b) {
  if (isZ(b)) return [ONE(), O()];
  if (isZ(a)) return [Z(), conj(phase(b))];
  const na = abs(a), r = abs2(a).plus(abs2(b)).sqrt();
  return [na.div(r), dvr(mul(dvr(a, na), conj(b)), r)];
}
function rotRows(a, p, q, cs, sn, c0, c1) {
  for (let k = c0; k < c1; k++) { const x = a[p][k], y = a[q][k]; a[p][k] = add(scl(x, cs), mul(sn, y)); a[q][k] = sub(scl(y, cs), cmul(sn, x)); }
}
function rotCols(a, p, q, cs, sn, r0, r1) {                 // columns·Gᴴ
  for (let k = r0; k < r1; k++) { const x = a[k][p], y = a[k][q]; a[k][p] = add(scl(x, cs), cmul(sn, y)); a[k][q] = sub(scl(y, cs), mul(sn, x)); }
}
/** Givens QR: rotations zero R below the diagonal, bottom up. */
export function givensQR(A) {
  const m = A.length, n = A[0].length, R = copy(A), Q = eye(m);
  for (let j = 0; j < Math.min(m - 1, n); j++) for (let i = m - 1; i > j; i--) {
    if (isZ(R[i][j])) continue;
    const [cs, sn] = rotation(R[i - 1][j], R[i][j]);
    rotRows(R, i - 1, i, cs, sn, j, n); rotCols(Q, i - 1, i, cs, sn, 0, m); R[i][j] = O();
  }
  return positiveDiagonal(Q, R);
}
/** Modified Gram–Schmidt: thin Q (m×n) and R (n×n); dependent columns are Error 0. */
export function mgsQR(A) {
  const m = A.length, n = A[0].length; if (m < n) throw E(11);
  const Q = copy(A), R = zeros(n, n);
  for (let j = 0; j < n; j++) {
    const nv = Q.reduce((s, r) => s.plus(abs2(r[j])), Z()).sqrt(); if (nv.isZero()) throw E(0);
    R[j][j] = c(nv, Z()); for (const r of Q) r[j] = dvr(r[j], nv);
    for (let k = j + 1; k < n; k++) {
      const s = Q.reduce((t, r) => add(t, cmul(r[j], r[k])), O());
      R[j][k] = s; for (const r of Q) r[k] = sub(r[k], mul(s, r[j]));
    }
  }
  return [Q, R];
}
/** A·X = B for square A, least squares for m > n, by Householder QR. Returns [X, ‖A·X − B‖]. */
export function qrSolve(A, B) {
  const m = A.length, n = A[0].length; if (m < n || B.length !== m) throw E(11);
  const [Q, R] = householderQR(A), Y = cmatmul(H(Q), B), X = zeros(n, B[0].length), big = R.reduce((s, r, i) => (i < n ? D.max(s, r[i].re) : s), Z());
  for (let i = 0; i < n; i++) if (R[i][i].re.lte(big.times(epsW()).times(n))) throw E(0);      // rank deficient
  for (let j = 0; j < B[0].length; j++) for (let i = n - 1; i >= 0; i--) {
    let s = Y[i][j]; for (let k = i + 1; k < n; k++) s = sub(s, mul(R[i][k], X[k][j]));
    X[i][j] = dvr(s, R[i][i].re);
  }
  return [X, frob(msub(cmatmul(A, X), B))];
}

/* ---- LU, determinant, Cholesky ---- */
/** P·A = L·U with partial pivoting. Returns [L, U, p (1-based rows), det]; a singular matrix has det 0. */
export function lu(A) {
  const n = square(A), a = copy(A), p = [...Array(n).keys()]; let det = I1();
  for (let k = 0; k < n; k++) {
    let m = k, best = abs2(a[k][k]); for (let i = k + 1; i < n; i++) { const t = abs2(a[i][k]); if (t.gt(best)) { best = t; m = i; } }
    if (best.isZero()) { det = O(); continue; }
    if (m !== k) { [a[m], a[k]] = [a[k], a[m]]; [p[m], p[k]] = [p[k], p[m]]; det = neg(det); }
    det = mul(det, a[k][k]);
    for (let i = k + 1; i < n; i++) { a[i][k] = div(a[i][k], a[k][k]); for (let j = k + 1; j < n; j++) a[i][j] = sub(a[i][j], mul(a[i][k], a[k][j])); }
  }
  const L = eye(n), U = zeros(n, n);
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (j < i) L[i][j] = a[i][j]; else U[i][j] = a[i][j];
  return [L, U, p.map(i => [new D(i + 1)]), det];
}
/** Order of A if it is Hermitian to the working precision, otherwise Error 1. */
function hermitian(A) {
  const n = square(A), big = A.flat().reduce((s, x) => D.max(s, abs1(x)), Z()), tol = big.times(new D(10).pow(-(getP() - 5)));
  for (let i = 0; i < n; i++) for (let j = i; j < n; j++) if (abs1(sub(A[i][j], conj(A[j][i]))).gt(tol)) throw E(1);
  return n;
}
/** A = L·Lᴴ for Hermitian positive definite A. Returns [L, det]. */
export function cholesky(A) {
  const n = hermitian(A), L = zeros(n, n); let det = ONE();
  for (let j = 0; j < n; j++) {
    let s = A[j][j].re; for (let k = 0; k < j; k++) s = s.minus(abs2(L[j][k]));
    if (s.lte(0)) throw E(0);
    det = det.times(s); const d = s.sqrt(); L[j][j] = c(d, Z());
    for (let i = j + 1; i < n; i++) { let t = A[i][j]; for (let k = 0; k < j; k++) t = sub(t, mul(L[i][k], conj(L[j][k]))); L[i][j] = dvr(t, d); }
  }
  return [L, det];
}

/* ---- eigenvalues ---- */
/** Householder reduction: A = Q·H·Qᴴ, H upper Hessenberg. Returns [H, Q]. */
export function hessenberg(A) {
  const n = square(A), h = copy(A), Q = eye(n);
  for (let k = 0; k < n - 2; k++) {
    if (h.slice(k + 2).every(r => isZ(r[k]))) continue;       // already reduced
    const v = reflector(h.slice(k + 1).map(r => r[k]));
    applyLeft(h, v, k + 1, k); applyRight(h, v, k + 1); applyRight(Q, v, k + 1);
    for (let i = k + 2; i < n; i++) h[i][k] = O();
  }
  return [h, Q];
}
/** Schur form A = Q·T·Qᴴ, T upper triangular, by single-shift QR. Returns [T, Q, iterations]. */
export function schur(A) {
  const n = square(A), [T, Q] = hessenberg(A), eps = epsW(), norm = frob(A);
  let hi = n - 1, its = 0, total = 0;
  // a defective eigenvalue converges only linearly, so the limit grows with the precision
  const limit = 200 + 8 * getP();
  while (hi > 0) {
    let l = hi;
    for (; l > 0; l--) {
      let s = abs1(T[l][l]).plus(abs1(T[l - 1][l - 1])); if (s.isZero()) s = norm;
      if (abs1(T[l][l - 1]).lte(eps.times(s))) { T[l][l - 1] = O(); break; }
    }
    if (l === hi) { hi--; its = 0; continue; }
    if (its++ > limit) throw E(0);
    total++;
    let sh;
    if (its === 10 || its === 20 || its % 100 === 0) sh = add(T[hi][hi], c(abs1(T[hi][hi - 1]), Z()));      // exceptional shift
    else {                                                   // Wilkinson: eigenvalue of the trailing 2×2 nearer to its corner
      const a = T[hi - 1][hi - 1], d = T[hi][hi], bc = mul(T[hi - 1][hi], T[hi][hi - 1]), h = scl(sub(a, d), '0.5');
      let r = csqrt(add(mul(h, h), bc)); if (h.re.times(r.re).plus(h.im.times(r.im)).isNeg()) r = neg(r);
      const den = add(h, r); sh = isZ(den) ? d : sub(d, div(bc, den));
    }
    for (let i = l; i <= hi; i++) T[i][i] = sub(T[i][i], sh);
    const rot = [];
    for (let k = l; k < hi; k++) { const g = rotation(T[k][k], T[k + 1][k]); rot.push(g); rotRows(T, k, k + 1, g[0], g[1], k, n); T[k + 1][k] = O(); }
    for (let k = l; k < hi; k++) { const g = rot[k - l]; rotCols(T, k, k + 1, g[0], g[1], 0, Math.min(k + 2, hi + 1)); rotCols(Q, k, k + 1, g[0], g[1], 0, n); }
    for (let i = l; i <= hi; i++) T[i][i] = add(T[i][i], sh);
  }
  return [T, Q, total];
}
/** Order for a list of complex numbers: real part, then imaginary part, largest first (as on the real keys). */
function eigOrder(v) {
  const big = v.reduce((s, x) => D.max(s, x.re.abs(), x.im.abs()), Z()), close = big.times(new D(10).pow(-(getP() - 5)));
  const idx = v.map((_, i) => i).sort((i, j) => v[j].re.cmp(v[i].re)), out = [];
  for (let i = 0; i < idx.length;) {                         // runs of equal real parts, ordered by imaginary part
    let j = i + 1; while (j < idx.length && v[idx[j - 1]].re.minus(v[idx[j]].re).lte(close)) j++;
    out.push(...idx.slice(i, j).sort((p, q) => v[q].im.cmp(v[p].im))); i = j;
  }
  return out;
}
/** Scale each column to unit 2-norm with its largest component real and positive. */
function normalizeColumns(V) {
  for (let j = 0; j < V[0].length; j++) {
    let big = V[0][j], b2 = abs2(big), s = Z();
    // a later component replaces the leader only if it is clearly larger, so ties do not depend on rounding
    for (const r of V) { const t = abs2(r[j]); s = s.plus(t); if (t.gt(b2.times('1.0000000001'))) { b2 = t; big = r[j]; } }
    if (b2.isZero()) continue;
    const f = dvr(conj(phase(big)), s.sqrt()); for (const r of V) r[j] = mul(r[j], f);
  }
  return V;
}
/** Eigenvalues and unit eigenvectors of a general matrix. Returns [λ (list), V, iterations]. */
export function eig(A) {
  const [T, Q, total] = schur(A), n = T.length, tiny = epsW().times(D.max(frob(A), new D('1e-999999'))), X = zeros(n, n);
  for (let k = 0; k < n; k++) {
    X[k][k] = I1();
    for (let i = k - 1; i >= 0; i--) {
      let s = O(); for (let j = i + 1; j <= k; j++) s = add(s, mul(T[i][j], X[j][k]));
      let d = sub(T[k][k], T[i][i]); if (abs1(d).lte(tiny)) d = c(tiny, Z());        // repeated eigenvalue
      X[i][k] = div(s, d);
    }
  }
  const lam = T.map((r, i) => r[i]), idx = eigOrder(lam), V = normalizeColumns(cmatmul(Q, X));
  return [idx.map(i => lam[i]), V.map(r => idx.map(i => r[i])), total];
}
/** Classical Jacobi for Hermitian A. Returns [λ (real, descending), V unitary, rotations]. */
export function jacobi(A) {
  const n = hermitian(A), a = copy(A), V = eye(n), stop = epsW().times(frob(A)); let count = 0;
  for (; count < 200 * n * n; count++) {
    let p = 0, q = 1, big = Z();
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) { const t = abs1(a[i][j]); if (t.gt(big)) { big = t; p = i; q = j; } }
    if (n < 2 || big.lte(stop)) break;
    const r = abs(a[p][q]), u = conj(dvr(a[p][q], r));       // u = e^(−iφ) makes the pivot real
    const th = a[q][q].re.minus(a[p][p].re).div(r.times(2)), t = new D(th.isNeg() ? -1 : 1).div(th.abs().plus(th.times(th).plus(1).sqrt()));
    const cs = ONE().div(t.times(t).plus(1).sqrt()), s = t.times(cs);
    const cols = m => { for (const row of m) { const x = row[p], y = mul(row[q], u); row[p] = sub(scl(x, cs), scl(y, s)); row[q] = add(scl(x, s), scl(y, cs)); } };
    cols(a); cols(V);
    for (let k = 0; k < n; k++) { const x = a[p][k], y = cmul(u, a[q][k]); a[p][k] = sub(scl(x, cs), scl(y, s)); a[q][k] = add(scl(x, s), scl(y, cs)); }
    a[p][q] = O(); a[q][p] = O();
  }
  const lam = a.map((r, i) => r[i].re), idx = lam.map((_, i) => i).sort((i, j) => lam[j].cmp(lam[i]));
  return [idx.map(i => lam[i]), normalizeColumns(V.map(r => idx.map(i => r[i]))), count];
}

/* ---- singular values ---- */
/** Thin SVD A = U·Σ·Vᴴ (Businger–Golub). Returns { U (m×k), w (k values, descending), V (n×k), iterations }, k = min(m, n). */
export function svd(A) {
  if (A.length < A[0].length) { const r = svd(H(A)); return { U: r.V, w: r.w, V: r.U, iterations: r.iterations }; }
  const m = A.length, n = A[0].length, a = copy(A), left = [], right = [];
  for (let k = 0; k < n; k++) {                              // Householder from the left, then from the right
    const v = k < m - 1 ? reflector(a.slice(k).map(r => r[k])) : null; left.push(v);
    if (v) { applyLeft(a, v, k, k); for (let i = k + 1; i < m; i++) a[i][k] = O(); }
    const u = k < n - 2 ? reflector(a[k].slice(k + 1).map(conj)) : null; right.push(u);
    if (u) { applyRight(a, u, k + 1); for (let j = k + 2; j < n; j++) a[k][j] = O(); }
  }
  // unit phases p, q with conj(pₖ)·bₖₖ·qₖ and conj(pₖ)·bₖ,ₖ₊₁·qₖ₊₁ real and non-negative
  const w = [], e = [Z()], p = [], q = [I1()];
  for (let k = 0; k < n; k++) {
    const d = mul(a[k][k], q[k]); p[k] = phase(d); w[k] = abs(d);
    if (k + 1 < n) { const f = cmul(p[k], a[k][k + 1]); q[k + 1] = conj(phase(f)); e[k + 1] = abs(f); }
  }
  const U = zeros(m, n), V = zeros(n, n);
  for (let k = 0; k < n; k++) { U[k][k] = p[k]; V[k][k] = q[k]; }
  for (let k = n - 1; k >= 0; k--) { if (right[k]) applyLeft(V, right[k], k + 1); if (left[k]) applyLeft(U, left[k], k); }
  // the rest is real: rotations of the columns act alike on the real and imaginary halves
  const u = pack(U), v = pack(V), iterations = diagonalize(w, e, u, v), s = sortSVD(w, u, v);
  const un = (x, h) => Array.from({ length: h }, (_, i) => x[i].map((t, j) => c(t, x[h + i][j])));
  return { U: un(s.U, m), w: s.w, V: un(s.V, n), iterations };
}
