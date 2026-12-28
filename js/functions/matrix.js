// Matrices A–E: storage helpers, arithmetic and linear algebra, all at the working precision.
// A matrix is { r, c, v } with v in row-major order. Results of stack operations go to the
// RESULT matrix (S.result), and a descriptor for it is returned, as on the 15C.
// Errors: 1 = improper matrix operation, 3 = index out of range, 11 = dimensions don't fit.
import { D, E, zero, done } from '../core/precision.js';
import { S, MATS } from '../core/state.js';
import { MatRef, isMat } from '../core/matref.js';

export const MAXDIM = 99;
const one = () => new D(1);

/** The stored matrix behind a descriptor; a 0×0 matrix can't be used (Error 11). */
export function M(ref) { const m = S.M[ref.mat]; if (!m.r || !m.c) throw E(11); return m; }

/** DIM: resize, keeping existing elements in row-major order and padding with zeros. */
export function dim(name, r, c) {
  if (!Number.isInteger(r) || !Number.isInteger(c) || r < 0 || c < 0 || r > MAXDIM || c > MAXDIM) throw E(11);
  const old = S.M[name].v;
  S.M[name] = { r, c, v: Array.from({ length: r * c }, (_, i) => old[i] || zero()) };
}
export const zeroAll = () => { for (const n of MATS) S.M[n] = { r: 0, c: 0, v: [] }; };

/** Write a result into the RESULT matrix (cx: it is a partitioned complex matrix, shown as such) and return its descriptor. */
export function out(r, c, v, cx = false) { S.M[S.result] = { r, c, v: v.map(done), cx: !!cx }; return new MatRef(S.result); }

/** Element access with 1-based row and column. */
export function index(m, row, col) {
  const i = row.trunc().toNumber(), j = col.trunc().toNumber();
  if (!(i >= 1 && i <= m.r && j >= 1 && j <= m.c)) throw E(3);
  return (i - 1) * m.c + (j - 1);
}

/* ---- arithmetic used by the stack operations ---- */
function elementwise(y, x, f) {
  if (isMat(y) && isMat(x)) {
    const A = M(y), B = M(x);
    if (A.r !== B.r || A.c !== B.c) throw E(11);
    return out(A.r, A.c, A.v.map((a, i) => f(a, B.v[i])), A.cx && B.cx);
  }
  if (isMat(y)) { const A = M(y); return out(A.r, A.c, A.v.map(a => f(a, x)), A.cx); }
  const B = M(x); return out(B.r, B.c, B.v.map(b => f(y, b)), B.cx);
}
function product(A, B) {
  if (A.c !== B.r) throw E(11);
  const v = [];
  for (let i = 0; i < A.r; i++) for (let j = 0; j < B.c; j++) {
    let s = zero();
    for (let k = 0; k < A.c; k++) s = s.plus(A.v[i * A.c + k].times(B.v[k * B.c + j]));
    v.push(s);
  }
  return { r: A.r, c: B.c, v };
}
const transpose = A => ({ r: A.c, c: A.r, v: Array.from({ length: A.r * A.c }, (_, k) => A.v[(k % A.r) * A.c + Math.floor(k / A.r)]) });

/** LU decomposition with partial pivoting. Returns null if the matrix is singular. */
function lu(A) {
  if (A.r !== A.c) throw E(11);
  const n = A.r, a = A.v.slice(), piv = [...Array(n).keys()];
  let sign = 1;
  for (let k = 0; k < n; k++) {
    let p = k;
    for (let i = k + 1; i < n; i++) if (a[i * n + k].abs().gt(a[p * n + k].abs())) p = i;
    if (a[p * n + k].isZero()) return null;
    if (p !== k) {
      for (let j = 0; j < n; j++) [a[k * n + j], a[p * n + j]] = [a[p * n + j], a[k * n + j]];
      [piv[k], piv[p]] = [piv[p], piv[k]]; sign = -sign;
    }
    for (let i = k + 1; i < n; i++) {
      const l = a[i * n + k].div(a[k * n + k]); a[i * n + k] = l;
      for (let j = k + 1; j < n; j++) a[i * n + j] = a[i * n + j].minus(l.times(a[k * n + j]));
    }
  }
  return { n, a, piv, sign };
}
/** Solve A·X = B (B is n×m). Singular A is Error 0. */
export function solveLU(A, B) {
  const f = lu(A); if (!f) throw E(0);
  const { n, a, piv } = f; if (B.r !== n) throw E(11);
  const m = B.c, x = [];
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) x[i * m + j] = B.v[piv[i] * m + j];
  for (let j = 0; j < m; j++) {
    for (let i = 1; i < n; i++) { let s = x[i * m + j]; for (let k = 0; k < i; k++) s = s.minus(a[i * n + k].times(x[k * m + j])); x[i * m + j] = s; }
    for (let i = n - 1; i >= 0; i--) {
      let s = x[i * m + j]; for (let k = i + 1; k < n; k++) s = s.minus(a[i * n + k].times(x[k * m + j]));
      x[i * m + j] = s.div(a[i * n + i]);
    }
  }
  return { r: n, c: m, v: x };
}
export const identity = n => ({ r: n, c: n, v: Array.from({ length: n * n }, (_, k) => (k % (n + 1) === 0 ? one() : zero())) });

export const add = (y, x) => elementwise(y, x, (a, b) => a.plus(b));
export const sub = (y, x) => elementwise(y, x, (a, b) => a.minus(b));
export function mul(y, x) {
  if (isMat(y) && isMat(x)) { const P = product(M(y), M(x)); return out(P.r, P.c, P.v, M(x).cx); }
  return elementwise(y, x, (a, b) => a.times(b));
}
/** Y ÷ X: with X a matrix this is X⁻¹·Y (solves X·R = Y); a scalar Y gives Y·X⁻¹. */
export function div(y, x) {
  if (isMat(x)) {
    const X = M(x);
    if (isMat(y)) { const R = solveLU(X, M(y)); return out(R.r, R.c, R.v, M(y).cx); }
    const R = solveLU(X, identity(X.r)); return out(R.r, R.c, R.v.map(v => v.times(y)));
  }
  return elementwise(y, x, (a, b) => { if (b.isZero()) throw E(0); return a.div(b); });
}
export function inverse(x) { const X = M(x), R = solveLU(X, identity(X.r)); return out(R.r, R.c, R.v); }
/** CHS negates the matrix in place. */
export function negate(x) { const X = M(x); X.v = X.v.map(v => v.neg()); return x; }

/* ---- MATRIX n ---- */
export function det(x) { const f = lu(M(x)); if (!f) return zero(); let d = new D(f.sign); for (let i = 0; i < f.n; i++) d = d.times(f.a[i * f.n + i]); return d; }
export function transposeInPlace(x) { const T = transpose(M(x)); S.M[x.mat] = { r: T.r, c: T.c, v: T.v }; return x; }
export function tProduct(y, x) { const P = product(transpose(M(y)), M(x)); return out(P.r, P.c, P.v); }        // Yᵀ·X
export function residual(y, x) {                                                                                  // RESULT − Y·X
  const P = product(M(y), M(x)), R = S.M[S.result];
  if (R.r !== P.r || R.c !== P.c) throw E(11);
  return out(P.r, P.c, R.v.map((v, i) => v.minus(P.v[i])));
}
export function rowNorm(x) {
  const X = M(x); let best = zero();
  for (let i = 0; i < X.r; i++) { let s = zero(); for (let j = 0; j < X.c; j++) s = s.plus(X.v[i * X.c + j].abs()); if (s.gt(best)) best = s; }
  return best;
}
export function frobenius(x) { return M(x).v.reduce((s, v) => s.plus(v.times(v)), zero()).sqrt(); }

/** Complex matrices, as on the 15C. Zᴾ is the real part stacked above the imaginary part (2m×n),
 *  and Z̃ is [[X, −Y], [Y, X]] (2m×2n). MATRIX 2: Zᴾ → Z̃.  MATRIX 3: Z̃ → Zᴾ. */
export function partitionedToTilde(x) {
  const Z = M(x); if (Z.r % 2) throw E(11);
  const m = Z.r / 2, n = Z.c, v = [];
  for (let i = 0; i < 2 * m; i++) for (let j = 0; j < 2 * n; j++) {
    const top = i < m, left = j < n, ii = i % m, jj = j % n;
    const re = Z.v[ii * n + jj], im = Z.v[(m + ii) * n + jj];
    v.push(top ? (left ? re : im.neg()) : (left ? im : re));
  }
  S.M[x.mat] = { r: 2 * m, c: 2 * n, v }; return x;
}
export function tildeToPartitioned(x) {
  const Z = M(x); if (Z.r % 2 || Z.c % 2) throw E(11);
  const m = Z.r / 2, n = Z.c / 2, v = [];
  for (let i = 0; i < 2 * m; i++) for (let j = 0; j < n; j++) v.push(Z.v[i * 2 * n + j]);
  S.M[x.mat] = { r: 2 * m, c: n, v, cx: true }; return x;
}
