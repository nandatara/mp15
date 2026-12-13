// Linear equations A·x = b: direct methods (Gauss with partial or complete pivoting, Gauss–Jordan,
// Crout, Doolittle, Cholesky, LDLᵀ), iterative refinement, and the SOR and conjugate-gradient iterations.
import { D, E, getP } from '../core/precision.js';
import { Z, ONE, zeros, eye, copy, square, symmetric, tolP } from './base.js';

const swap = (a, i, j) => { const t = a[i]; a[i] = a[j]; a[j] = t; };
function backSub(U, y) {                         // U upper triangular, y n×m
  const n = U.length, m = y[0].length, x = zeros(n, m);
  for (let c = 0; c < m; c++) for (let i = n - 1; i >= 0; i--) {
    let s = y[i][c]; for (let k = i + 1; k < n; k++) s = s.minus(U[i][k].times(x[k][c]));
    if (U[i][i].isZero()) throw E(0);
    x[i][c] = s.div(U[i][i]);
  }
  return x;
}
function fwdSub(L, b, unit) {                    // L lower triangular, b n×m
  const n = L.length, m = b[0].length, y = zeros(n, m);
  for (let c = 0; c < m; c++) for (let i = 0; i < n; i++) {
    let s = b[i][c]; for (let k = 0; k < i; k++) s = s.minus(L[i][k].times(y[k][c]));
    y[i][c] = unit ? s : s.div(L[i][i]);
  }
  return y;
}
const checkB = (A, b) => { if (b.length !== A.length) throw E(11); };

/** Gaussian elimination with partial pivoting. Returns [x, det]. */
export function gaussPP(A, b) {
  const n = square(A); checkB(A, b);
  const a = copy(A), y = copy(b); let det = ONE();
  for (let k = 0; k < n; k++) {
    let p = k; for (let i = k + 1; i < n; i++) if (a[i][k].abs().gt(a[p][k].abs())) p = i;
    if (a[p][k].isZero()) throw E(0);
    if (p !== k) { swap(a, p, k); swap(y, p, k); det = det.neg(); }
    det = det.times(a[k][k]);
    for (let i = k + 1; i < n; i++) {
      const l = a[i][k].div(a[k][k]);
      for (let j = k; j < n; j++) a[i][j] = a[i][j].minus(l.times(a[k][j]));
      for (let c = 0; c < y[0].length; c++) y[i][c] = y[i][c].minus(l.times(y[k][c]));
    }
  }
  return [backSub(a, y), det];
}
/** Gaussian elimination with complete (row and column) pivoting. Returns [x, det]. */
export function gaussCP(A, b) {
  const n = square(A); checkB(A, b);
  const a = copy(A), y = copy(b), q = [...Array(n).keys()]; let det = ONE();
  for (let k = 0; k < n; k++) {
    let pi = k, pj = k;
    for (let i = k; i < n; i++) for (let j = k; j < n; j++) if (a[i][j].abs().gt(a[pi][pj].abs())) { pi = i; pj = j; }
    if (a[pi][pj].isZero()) throw E(0);
    if (pi !== k) { swap(a, pi, k); swap(y, pi, k); det = det.neg(); }
    if (pj !== k) { for (const r of a) { const t = r[pj]; r[pj] = r[k]; r[k] = t; } [q[pj], q[k]] = [q[k], q[pj]]; det = det.neg(); }
    det = det.times(a[k][k]);
    for (let i = k + 1; i < n; i++) {
      const l = a[i][k].div(a[k][k]);
      for (let j = k; j < n; j++) a[i][j] = a[i][j].minus(l.times(a[k][j]));
      for (let c = 0; c < y[0].length; c++) y[i][c] = y[i][c].minus(l.times(y[k][c]));
    }
  }
  const z = backSub(a, y), x = zeros(n, y[0].length);
  for (let i = 0; i < n; i++) x[q[i]] = z[i];
  return [x, det];
}
/** Gauss–Jordan elimination (partial pivoting) to the identity. Returns [x, det]. */
export function gaussJordan(A, b) {
  const n = square(A); checkB(A, b);
  const a = copy(A), y = copy(b), m = y[0].length; let det = ONE();
  for (let k = 0; k < n; k++) {
    let p = k; for (let i = k + 1; i < n; i++) if (a[i][k].abs().gt(a[p][k].abs())) p = i;
    if (a[p][k].isZero()) throw E(0);
    if (p !== k) { swap(a, p, k); swap(y, p, k); det = det.neg(); }
    const piv = a[k][k]; det = det.times(piv);
    for (let j = 0; j < n; j++) a[k][j] = a[k][j].div(piv);
    for (let c = 0; c < m; c++) y[k][c] = y[k][c].div(piv);
    for (let i = 0; i < n; i++) if (i !== k && !a[i][k].isZero()) {
      const l = a[i][k];
      for (let j = 0; j < n; j++) a[i][j] = a[i][j].minus(l.times(a[k][j]));
      for (let c = 0; c < m; c++) y[i][c] = y[i][c].minus(l.times(y[k][c]));
    }
  }
  return [y, det];
}
/** Crout: A = L·U with U unit upper triangular, no pivoting. Returns [L, U]. */
export function crout(A) {
  const n = square(A), L = zeros(n, n), U = eye(n);
  for (let j = 0; j < n; j++) {
    for (let i = j; i < n; i++) { let s = A[i][j]; for (let k = 0; k < j; k++) s = s.minus(L[i][k].times(U[k][j])); L[i][j] = s; }
    if (L[j][j].isZero()) throw E(0);
    for (let i = j + 1; i < n; i++) { let s = A[j][i]; for (let k = 0; k < j; k++) s = s.minus(L[j][k].times(U[k][i])); U[j][i] = s.div(L[j][j]); }
  }
  return [L, U];
}
/** Doolittle with partial pivoting: P·A = L·U, L unit lower. Returns [L, U, p (1-based rows), det]. */
export function doolittle(A) {
  const n = square(A), a = copy(A), p = [...Array(n).keys()]; let det = ONE();
  for (let k = 0; k < n; k++) {
    let m = k; for (let i = k + 1; i < n; i++) if (a[i][k].abs().gt(a[m][k].abs())) m = i;
    if (a[m][k].isZero()) throw E(0);
    if (m !== k) { swap(a, m, k); [p[m], p[k]] = [p[k], p[m]]; det = det.neg(); }
    det = det.times(a[k][k]);
    for (let i = k + 1; i < n; i++) {
      a[i][k] = a[i][k].div(a[k][k]);
      for (let j = k + 1; j < n; j++) a[i][j] = a[i][j].minus(a[i][k].times(a[k][j]));
    }
  }
  const L = eye(n), U = zeros(n, n);
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { if (j < i) L[i][j] = a[i][j]; else U[i][j] = a[i][j]; }
  return [L, U, p.map(i => [new D(i + 1)]), det];
}
/** Cholesky: A = L·Lᵀ for symmetric positive definite A. Returns [L, det]. */
export function cholesky(A) {
  const n = symmetric(A), L = zeros(n, n); let det = ONE();
  for (let j = 0; j < n; j++) {
    let s = A[j][j]; for (let k = 0; k < j; k++) s = s.minus(L[j][k].times(L[j][k]));
    if (s.lte(0)) throw E(0);                                     // not positive definite
    L[j][j] = s.sqrt(); det = det.times(s);
    for (let i = j + 1; i < n; i++) { let t = A[i][j]; for (let k = 0; k < j; k++) t = t.minus(L[i][k].times(L[j][k])); L[i][j] = t.div(L[j][j]); }
  }
  return [L, det];
}
/** A = L·D·Lᵀ for symmetric A (L unit lower). Returns [L, d (column), det]. */
export function ldlt(A) {
  const n = symmetric(A), L = eye(n), d = []; let det = ONE();
  for (let j = 0; j < n; j++) {
    let s = A[j][j]; for (let k = 0; k < j; k++) s = s.minus(L[j][k].times(L[j][k]).times(d[k]));
    if (s.isZero()) throw E(0);
    d.push(s); det = det.times(s);
    for (let i = j + 1; i < n; i++) { let t = A[i][j]; for (let k = 0; k < j; k++) t = t.minus(L[i][k].times(L[j][k]).times(d[k])); L[i][j] = t.div(s); }
  }
  return [L, d.map(x => [x]), det];
}
/** Iterative refinement: factor and solve in 16-digit arithmetic, compute residuals at full precision,
 *  and correct until the solution is good to full precision. Returns [x, refinement steps]. */
export function refine(A, b) {
  const n = square(A); checkB(A, b);
  const full = D.precision, low = 16, setP = p => D.set({ precision: p });
  const round = m => m.map(r => r.map(x => x.toSD(low)));
  let L, U, p;
  setP(low); try { [L, U, p] = doolittle(round(A)); } finally { setP(full); }
  const solveLow = r => { setP(low); try { const pr = p.map(([k]) => r[k.toNumber() - 1]); return backSub(U, fwdSub(L, round(pr), true)); } finally { setP(full); } };
  let x = solveLow(b);
  const tol = tolP();
  for (let it = 1; it <= 100; it++) {
    const r = b.map((row, i) => row.map((bi, c) => A[i].reduce((s, aij, j) => s.minus(aij.times(x[j][c])), bi)));
    const dx = solveLow(r);
    x = x.map((row, i) => row.map((xi, c) => xi.plus(dx[i][c])));
    const dn = dx.flat().reduce((s, v) => D.max(s, v.abs()), Z()), xn = x.flat().reduce((s, v) => D.max(s, v.abs()), Z());
    if (dn.lte(tol.times(D.max(1, xn)))) return [x, it];
  }
  throw E(0);                                                      // refinement diverged: A too ill-conditioned for 16 digits
}
/** Successive over-relaxation (ω = 1 is Gauss–Seidel). Returns [x, iterations]. */
export function sor(A, b, w) {
  const n = square(A); checkB(A, b); if (b[0].length !== 1) throw E(11);
  if (w.lte(0) || w.gte(2)) throw E(0);
  for (let i = 0; i < n; i++) if (A[i][i].isZero()) throw E(0);
  const x = Array.from({ length: n }, Z), tol = tolP();
  for (let k = 1; k <= 100000; k++) {
    let dmax = Z(), xmax = Z();
    for (let i = 0; i < n; i++) {
      let s = b[i][0]; for (let j = 0; j < n; j++) if (j !== i) s = s.minus(A[i][j].times(x[j]));
      const nx = x[i].plus(w.times(s.div(A[i][i]).minus(x[i])));
      dmax = D.max(dmax, nx.minus(x[i]).abs()); x[i] = nx; xmax = D.max(xmax, nx.abs());
    }
    if (dmax.gt('1e100')) throw E(0);
    if (dmax.lte(tol.times(D.max(1, xmax)))) return [x.map(v => [v]), k];
  }
  throw E(0);
}
/** Conjugate gradients for symmetric positive definite A. Returns [x, iterations]. */
export function cg(A, b) {
  const n = symmetric(A); checkB(A, b); if (b[0].length !== 1) throw E(11);
  const mv = v => A.map(r => r.reduce((s, a, j) => s.plus(a.times(v[j])), Z()));
  const dot = (u, v) => u.reduce((s, x, i) => s.plus(x.times(v[i])), Z());
  let x = Array.from({ length: n }, Z), r = b.map(row => row[0]), p = r.slice(), rr = dot(r, r);
  const stop = tolP().times(dot(r, r).sqrt()).times(1e-2);
  for (let k = 1; k <= 20 * n + 100; k++) {
    const Ap = mv(p), pAp = dot(p, Ap); if (pAp.lte(0)) throw E(0);
    const alpha = rr.div(pAp);
    x = x.map((xi, i) => xi.plus(alpha.times(p[i])));
    r = r.map((ri, i) => ri.minus(alpha.times(Ap[i])));
    const rr2 = dot(r, r);
    if (rr2.sqrt().lte(stop)) return [x.map(v => [v]), k];
    p = r.map((ri, i) => ri.plus(rr2.div(rr).times(p[i]))); rr = rr2;
  }
  throw E(0);
}
