// Classic test matrices of numerical linear algebra (Higham, "The Test Matrix Toolbox"; Gregory &
// Karney, "A Collection of Matrices for Testing Computational Algorithms"; Wilkinson, "The Algebraic
// Eigenvalue Problem"). Each builder returns rows of Decimals at the working precision.
import { D, E, done } from '../core/precision.js';
import { S, MATS } from '../core/state.js';

const d = v => new D(v);
const grid = (n, m, f) => Array.from({ length: n }, (_, i) => Array.from({ length: m }, (_, j) => d(f(i + 1, j + 1))));
/** Complex matrix in partitioned form: f(j, k), 0-based, gives [re, im]. */
const cgrid = (n, f) => { const z = Array.from({ length: n }, (_, j) => Array.from({ length: n }, (_, k) => f(j, k))); return [0, 1].flatMap(p => z.map(r => r.map(x => x[p]))); };
const binom = (n, k) => { let r = 1n; for (let i = 1n; i <= BigInt(k); i++) r = r * (BigInt(n) - i + 1n) / i; return r; };

/** Magic square of order n (n ≥ 3): Siamese method (odd), LUX/strachey for singly even, complement rule for doubly even. */
function magic(n) {
  const M = Array.from({ length: n }, () => Array(n).fill(0));
  const odd = (k, A, off = 0) => { let i = 0, j = (k - 1) / 2; for (let v = 1; v <= k * k; v++) { A[i][j] = v + off; const ni = (i - 1 + k) % k, nj = (j + 1) % k; if (A[ni][nj]) i = (i + 1) % k; else { i = ni; j = nj; } } };
  if (n % 2 === 1) { odd(n, M); return M; }
  if (n % 4 === 0) {
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const v = i * n + j + 1, keep = ((i % 4 === 0 || i % 4 === 3) && (j % 4 === 0 || j % 4 === 3)) || ((i % 4 === 1 || i % 4 === 2) && (j % 4 === 1 || j % 4 === 2));
      M[i][j] = keep ? n * n + 1 - v : v;
    }
    return M;
  }
  const h = n / 2, A = Array.from({ length: h }, () => Array(h).fill(0)); odd(h, A); const q = h * h, k = (n - 2) / 4;   // Strachey
  for (let i = 0; i < h; i++) for (let j = 0; j < h; j++) { M[i][j] = A[i][j]; M[i + h][j + h] = A[i][j] + q; M[i][j + h] = A[i][j] + 2 * q; M[i + h][j] = A[i][j] + 3 * q; }
  for (let i = 0; i < h; i++) {
    const cols = []; for (let j = 0; j < k; j++) cols.push(j); for (let j = n - k + 1; j < n; j++) cols.push(j);
    if (i === Math.floor(h / 2)) { cols[0] = k; } // shift the middle row
    for (const j of cols) [M[i][j], M[i + h][j]] = [M[i + h][j], M[i][j]];
  }
  return M;
}

/** Coefficients of (x−1)(x−2)…(x−n), lowest power first, as exact integers. */
function wilkCoeffs(n) {
  let c = [1n];
  for (let k = 1n; k <= BigInt(n); k++) { const nc = Array(c.length + 1).fill(0n); c.forEach((v, i) => { nc[i + 1] += v; nc[i] -= k * v; }); c = nc; }
  return c;
}

/** id → { name, about, n: [min, max, default] or null (fixed size), build(n, p) } */
export const MATRICES = {
  hilbert: { name: 'Hilbert', about: 'hᵢⱼ = 1/(i+j−1): the classic ill-conditioned matrix (κ₂ ≈ e³·⁵ⁿ)', n: [1, 30, 6], build: n => grid(n, n, (i, j) => d(1).div(i + j - 1)) },
  invhilbert: { name: 'Inverse Hilbert', about: 'exact integer inverse of the Hilbert matrix', n: [1, 20, 4], build: n => grid(n, n, (i, j) => {
    const s = (i + j) % 2 ? -1n : 1n;
    return (s * BigInt(i + j - 1) * binom(n + i - 1, n - j) * binom(n + j - 1, n - i) * binom(i + j - 2, i - 1) ** 2n).toString();
  }) },
  pascal: { name: 'Pascal', about: 'C(i+j−2, j−1): symmetric positive definite, det = 1, eigenvalues in reciprocal pairs', n: [1, 30, 5], build: n => grid(n, n, (i, j) => binom(i + j - 2, j - 1).toString()) },
  vander: { name: 'Vandermonde', about: 'vᵢⱼ = xᵢ^(j−1) with xᵢ = i: polynomial interpolation, badly conditioned', n: [1, 20, 5], build: n => grid(n, n, (i, j) => (BigInt(i) ** BigInt(j - 1)).toString()) },
  wilkp: { name: 'Wilkinson W⁺', about: 'tridiagonal, diagonal |i − m|, off-diagonal 1 (n odd): pairs of very close eigenvalues; W₂₁⁺ is the famous one', n: [3, 41, 21], build: n => { const m = (n + 1) / 2; return grid(n, n, (i, j) => (i === j ? Math.abs(i - m) : Math.abs(i - j) === 1 ? 1 : 0)); } },
  wpoly: { name: 'Wilkinson polynomial', about: 'coefficients of (x−1)(x−2)…(x−n), lowest power first: an (n+1)×1 column for COMPANION on the Roots tab', n: [1, 30, 20], build: n => wilkCoeffs(n).map(v => [d(v.toString())]) },
  wpolyp: { name: 'Wilkinson polynomial, perturbed', about: 'the same with −2⁻²³ added to the coefficient of xⁿ⁻¹ (Wilkinson 1963): watch the roots leave the real axis', n: [2, 30, 20], build: n => wilkCoeffs(n).map((v, i) => [i === n - 1 ? d(v.toString()).minus(d(2).pow(-23)) : d(v.toString())]) },
  wilkm: { name: 'Wilkinson W⁻', about: 'diagonal i − m (n odd): eigenvalues symmetric about 0', n: [3, 41, 21], build: n => { const m = (n + 1) / 2; return grid(n, n, (i, j) => (i === j ? i - m : Math.abs(i - j) === 1 ? 1 : 0)); } },
  frank: { name: 'Frank', about: 'upper Hessenberg, det = 1, small eigenvalues very ill-conditioned', n: [1, 30, 8], build: n => grid(n, n, (i, j) => (j >= i - 1 ? n + 1 - Math.max(i, j) : 0)) },
  kahan: { name: 'Kahan', about: 'upper triangular, θ = 1.2: QR with column pivoting fails to reveal its rank', n: [2, 30, 6], build: n => {
    const s = D.sin(d('1.2')), c = D.cos(d('1.2'));
    return Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => (j < i ? d(0) : s.pow(i).times(j === i ? 1 : c.neg()))));
  } },
  lehmer: { name: 'Lehmer', about: 'min(i,j)/max(i,j): symmetric positive definite, tridiagonal inverse', n: [1, 30, 6], build: n => grid(n, n, (i, j) => d(Math.min(i, j)).div(Math.max(i, j))) },
  moler: { name: 'Moler', about: 'LLᵀ with L unit lower triangular, lᵢⱼ = −1: one tiny eigenvalue', n: [1, 30, 6], build: n => grid(n, n, (i, j) => (i === j ? i : Math.min(i, j) - 2)) },
  clement: { name: 'Clement', about: 'symmetric tridiagonal, zero diagonal, off-diagonal √(i(n−i)); eigenvalues exactly ±(n−1), ±(n−3), …', n: [2, 30, 6], build: n => grid(n, n, (i, j) => (Math.abs(i - j) === 1 ? d(Math.min(i, j) * (n - Math.min(i, j))).sqrt() : 0)) },
  kms: { name: 'Kac–Murdock–Szegő', about: 'ρ^|i−j| with ρ = 1/2: Toeplitz, symmetric positive definite', n: [1, 30, 6], build: n => grid(n, n, (i, j) => d('0.5').pow(Math.abs(i - j))) },
  minij: { name: 'min(i, j)', about: 'symmetric positive definite; inverse is the second-difference matrix', n: [1, 30, 6], build: n => grid(n, n, (i, j) => Math.min(i, j)) },
  tridiag: { name: 'Second difference', about: 'tridiag(−1, 2, −1): the discrete Laplacian, eigenvalues 2 − 2cos(kπ/(n+1))', n: [1, 40, 6], build: n => grid(n, n, (i, j) => (i === j ? 2 : Math.abs(i - j) === 1 ? -1 : 0)) },
  magic: { name: 'Magic square', about: 'rows, columns and diagonals all sum to n(n²+1)/2; singular for even n', n: [3, 20, 4], build: n => magic(n).map(r => r.map(d)) },
  rosser: { name: 'Rosser', about: '8×8 symmetric eigenvalue test: a double eigenvalue 1000, a nearly equal pair, a zero and a tiny one', n: null, build: () => [
    [611, 196, -192, 407, -8, -52, -49, 29], [196, 899, 113, -192, -71, -43, -8, -44], [-192, 113, 899, 196, 61, 49, 8, 52], [407, -192, 196, 611, 8, 44, 59, -23],
    [-8, -71, 61, 8, 411, -599, 208, 208], [-52, -43, 49, 44, -599, 411, 208, 208], [-49, -8, 8, 59, 208, 208, 99, -911], [29, -44, 52, -23, 208, 208, -911, 99]].map(r => r.map(d)) },
  identity: { name: 'Identity', about: 'I', n: [1, 40, 4], build: n => grid(n, n, (i, j) => (i === j ? 1 : 0)) },
  ones: { name: 'All ones', about: 'rank 1', n: [1, 40, 4], build: n => grid(n, n, () => 1) },
  fourier: { name: 'Fourier (complex)', about: 'fⱼₖ = e^(−2πi(j−1)(k−1)/n)/√n, stored as Zᴾ (2n×n): unitary, eigenvalues only ±1 and ±i', n: [1, 20, 5], cx: true, build: n => cgrid(n, (j, k) => {
    const p = (j * k) % n, t = D.acos(-1).times(-2 * p).div(n), r = d(n).sqrt(), q = 4 * p / n;
    const [c, s] = Number.isInteger(q) ? [[1, 0], [0, -1], [-1, 0], [0, 1]][q].map(d) : [D.cos(t), D.sin(t)];     // quarter turns are exact
    return [c.div(r), s.div(r)];
  }) },
  crandom: { name: 'Random (complex)', about: 'real and imaginary parts uniform in [0, 1), stored as Zᴾ (2n×n)', n: [1, 20, 4], cx: true, build: n => cgrid(n, () => [d(Math.random().toFixed(15)), d(Math.random().toFixed(15))]) },
  random: { name: 'Random', about: 'entries uniform in [0, 1) (Math.random), for experiments', n: [1, 40, 5], build: n => grid(n, n, () => Math.random().toFixed(15)) },
};

/** Build a library matrix and store it in matrix `name` (A–E). Returns its size. */
export function loadMatrix(id, n, name) {
  const M = MATRICES[id]; if (!M || !MATS.includes(name)) throw E(11);
  if (M.n) { if (!Number.isInteger(n) || n < M.n[0] || n > M.n[1]) throw E(11); if ((id === 'wilkp' || id === 'wilkm') && n % 2 === 0) throw E(11); }
  const rows = M.build(n);
  S.M[name] = { r: rows.length, c: rows[0].length, v: rows.flat().map(v => done(new D(v))), cx: !!M.cx };
  return [rows.length, rows[0].length];
}
