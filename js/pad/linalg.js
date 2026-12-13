// The Linear algebra pad: classical and modern methods side by side, for comparison.
// Matrices come from the stack as descriptors (RCL MATRIX A …). Matrix results go to consecutive matrices
// starting at RESULT (C, D, E, A, B), the first descriptor lands in X, and Y holds a scalar worth comparing.
import { D, E, done, zero } from '../core/precision.js';
import { S } from '../core/state.js';
import { finalize } from '../core/stack.js';
import { isMat } from '../core/matref.js';
import { rows, store, column, orthErr, frob, sub, mul, T } from '../linalg/base.js';
import * as Sv from '../linalg/solve.js';
import * as Qr from '../linalg/qr.js';
import * as Eg from '../linalg/eigen.js';
import { svd } from '../linalg/svd.js';

/** Take k stack arguments (…, Y, X); a stack snapshot is restored if the method fails. */
function run(k, body) {
  return () => {
    finalize();
    const snap = [S.x, S.y, S.z, S.t], args = snap.slice(0, k).reverse();
    const out = body(...args);                                   // [X, Y?] — descriptors or numbers
    const rest = snap.slice(k), st = [...out.map(v => (isMat(v) ? v : done(v))), ...rest];
    while (st.length < 4) st.push(st[st.length - 1]);
    S.last = snap[0]; S.lasti = zero();
    [S.x, S.y, S.z, S.t] = st.slice(0, 4); S.xi = S.yi = S.zi = S.ti = zero(); S.lift = true;
  };
}
const mat = v => rows(v);
const num = v => { if (isMat(v)) throw E(1); return v; };
/** A, b → x: solve, store x, report a scalar. */
const solver = f => run(2, (A, b) => { const [x, info] = f(mat(A), mat(b)); return [store(x)[0], info]; });

export const LINALG = {
  id: 'la', code: 55, title: 'Linear algebra',
  groups: [
    { name: 'Linear equations: A, b → x (RESULT)', keys: [
      { id: 'gpp', label: 'GAUSS PP', hint: 'partial pivoting → x, det', op: solver(Sv.gaussPP) },
      { id: 'gcp', label: 'GAUSS CP', hint: 'complete pivoting → x, det', op: solver(Sv.gaussCP) },
      { id: 'gj', label: 'G-JORDAN', hint: 'Gauss–Jordan → x, det', op: solver(Sv.gaussJordan) },
      { id: 'refine', label: 'REFINE', hint: '16-digit LU + refinement → x, steps', op: solver(Sv.refine) },
      { id: 'sor', label: 'SOR', hint: 'A, b, ω → x, iterations', op: run(3, (A, b, w) => { const [x, it] = Sv.sor(mat(A), mat(b), num(w)); return [store(x)[0], it]; }) },
      { id: 'cg', label: 'CG', hint: 'SPD: conjugate gradients → x, iter.', op: solver(Sv.cg) },
    ] },
    { name: 'Factorizations: A → factors (RESULT, next…)', keys: [
      { id: 'crout', label: 'CROUT', hint: 'A = LU, U unit → L, U', op: run(1, A => { const [L, U] = Sv.crout(mat(A)); const [d] = store(L, U); return [d, frob(sub(mul(L, U), mat(A)))]; }) },
      { id: 'lu', label: 'LU PP', hint: 'PA = LU → L, U, p; det', op: run(1, A => { const [L, U, p, det] = Sv.doolittle(mat(A)); return [store(L, U, p)[0], det]; }) },
      { id: 'chol', label: 'CHOL', hint: 'SPD: A = LLᵀ → L; det', op: run(1, A => { const [L, det] = Sv.cholesky(mat(A)); return [store(L)[0], det]; }) },
      { id: 'ldl', label: 'LDLᵀ', hint: 'A = LDLᵀ → L, d; det', op: run(1, A => { const [L, d, det] = Sv.ldlt(mat(A)); return [store(L, d)[0], det]; }) },
      { id: 'qrh', label: 'QR HH', hint: 'Householder → Q, R; ‖QᵀQ−I‖', op: run(1, A => { const [Q, R] = Qr.householderQR(mat(A)); return [store(Q, R)[0], orthErr(Q)]; }) },
      { id: 'qrg', label: 'QR GIV', hint: 'Givens → Q, R; ‖QᵀQ−I‖', op: run(1, A => { const [Q, R] = Qr.givensQR(mat(A)); return [store(Q, R)[0], orthErr(Q)]; }) },
      { id: 'cgs', label: 'CGS', hint: 'classical Gram–Schmidt → Q, R; ‖QᵀQ−I‖', op: run(1, A => { const [Q, R] = Qr.cgsQR(mat(A)); return [store(Q, R)[0], orthErr(Q)]; }) },
      { id: 'mgs', label: 'MGS', hint: 'modified Gram–Schmidt → Q, R; ‖QᵀQ−I‖', op: run(1, A => { const [Q, R] = Qr.mgsQR(mat(A)); return [store(Q, R)[0], orthErr(Q)]; }) },
    ] },
    { name: 'Reductions: A → form, Q', keys: [
      { id: 'hess', label: 'HESS', hint: 'A = QHQᵀ → H, Q; ‖A − QHQᵀ‖', op: run(1, A => { const a = mat(A), [H, Q] = Qr.hessenberg(a); return [store(H, Q)[0], frob(sub(mul(mul(Q, H), T(Q)), a))]; }) },
      { id: 'trih', label: 'TRI HH', hint: 'symmetric → T, Q (Householder); ‖A − QTQᵀ‖', op: run(1, A => { const a = mat(A), [Tm, Q] = Qr.tridiagHouseholder(a); return [store(Tm, Q)[0], frob(sub(mul(mul(Q, Tm), T(Q)), a))]; }) },
      { id: 'trig', label: 'TRI GIV', hint: 'symmetric → T (Givens); rotations', op: run(1, A => { const [Tm, n] = Qr.tridiagGivens(mat(A)); return [store(Tm)[0], n]; }) },
    ] },
    { name: 'Eigenvalues (symmetric: λ, V; general: n×2 table re, im)', keys: [
      { id: 'jac', label: 'JACOBI', hint: 'classical, symmetric → λ, V; rotations', op: run(1, A => { const [l, V, n] = Eg.jacobiClassical(mat(A)); return [store(l, V)[0], n]; }) },
      { id: 'sturm', label: 'STURM', hint: 'bisection, symmetric → λ; steps', op: run(1, A => { const [l, n] = Eg.sturmBisection(mat(A)); return [store(l)[0], n]; }) },
      { id: 'lr', label: 'LR', hint: 'Rutishauser → λ table; iterations', op: run(1, A => { const [l, n] = Eg.lrAlgorithm(mat(A)); return [store(l)[0], n]; }) },
      { id: 'qrb', label: 'QR BASIC', hint: 'unshifted QR → λ table; iterations', op: run(1, A => { const [l, n] = Eg.qrBasic(mat(A)); return [store(l)[0], n]; }) },
      { id: 'qrf', label: 'QR FRANCIS', hint: 'double-shift → λ table; iterations', op: run(1, A => { const [l, n] = Eg.francisQR(mat(A)); return [store(l)[0], n]; }) },
      { id: 'ql', label: 'QL IMPL', hint: 'implicit QL, symmetric → λ, V; iter.', op: run(1, A => { const [l, V, n] = Eg.implicitQL(mat(A)); return [store(l, V)[0], n]; }) },
      { id: 'invit', label: 'INV ITER', hint: 'A, σ → λ nearest σ, x (RESULT); iter.', op: run(2, (A, sg) => { const [l, x, n] = Eg.inverseIteration(mat(A), num(sg)); store(x); return [l, n]; }) },
    ] },
    { name: 'Singular values', keys: [
      { id: 'svd', label: 'SVD', hint: 'Golub–Reinsch → σ, U, V; cond₂', op: run(1, A => { const { U, w, V } = svd(mat(A)); const last = w[w.length - 1]; return [store(column(w), U, V)[0], last.isZero() ? new D('1e999999') : w[0].div(last)]; }) },
      { id: 'rank', label: 'RANK', hint: 'A → numerical rank, σ_min', op: run(1, A => { const a = mat(A), { w } = svd(a), tol = w[0].times(Math.max(a.length, a[0].length)).times(new D(10).pow(-(D.precision - 14))); return [w.filter(x => x.gt(tol)).length, w[w.length - 1]]; }) },
      { id: 'norm2', label: '‖A‖₂', hint: 'A → largest σ, smallest σ', op: run(1, A => { const { w } = svd(mat(A)); return [w[0], w[w.length - 1]]; }) },
    ] },
  ],
};
