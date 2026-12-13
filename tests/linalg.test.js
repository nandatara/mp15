// Phase 4b tests: the Linear algebra pad. Matrices are keyed as on the 15C: DIM, MATRIX 1, USER, STO A …
// Results go to C, D, E (RESULT = C). References: NumPy (16 digits) and exact closed forms (45 digits).
import test from 'node:test';
// Each test has a 2-minute limit, so a slow test fails with its name instead of hanging the run.
import assert from 'node:assert/strict';
import { S, resetAll } from '../js/core/state.js';
import { keys } from '../js/core/dispatch.js';
import { fullStr, D } from '../js/core/precision.js';

const L = { timeout: 120000 };
const KEY = { A: 'sqrt', B: 'exp', C: 'tenx', D: 'yx', E: 'inv' };
const num = n => String(n).replace('-', '').split('').map(c => (c === '.' ? 'dot' : c)).join(' ') + (String(n).startsWith('-') ? ' chs' : '');
const run = seq => keys(seq.replace(/@(\w+)/g, (_, id) => 'p:la.' + id).replace(/#(-?[\d.]+)/g, (_, n) => num(n)));
/** Key a matrix into letter X: DIM, MATRIX 1, USER on, STO element by element, USER off. Fractions as "1/3". */
function setMat(letter, rows) {
  const k = KEY[letter];
  run(`#${rows.length} enter #${rows[0].length} f sin ${k} f chs 1 f rcl`);
  for (const r of rows) for (const v of r) {
    const [p, q] = String(v).split('/');
    run(q ? `#${p} enter #${q} div sto ${k}` : `#${p} sto ${k}`);
  }
  run('f rcl');
}
const rcl = letter => `rcl chs ${KEY[letter]}`;
const vals = name => S.M[name].v.map(v => Number(fullStr(v)));
const near = (got, want, tol = 1e-12) => assert.ok(Math.abs(Number(fullStr(got)) - want) <= tol * Math.max(1, Math.abs(want)), `${fullStr(got)} ≠ ${want}`);
const nearAll = (name, want, tol = 1e-12) => { const g = vals(name); assert.equal(g.length, want.length); want.forEach((w, i) => assert.ok(Math.abs(g[i] - w) <= tol * Math.max(1, Math.abs(w)), `${name}[${i}] = ${g[i]} ≠ ${w}`)); };
const tiny = (v, lim = '1e-44') => assert.ok(new D(fullStr(v)).abs().lt(lim), `${fullStr(v)} not < ${lim}`);

const A3 = [[4, 1, 2], [1, 5, 3], [2, 3, 6]];                  // symmetric positive definite, det 70
const B3 = [[1], [2], [3]];                                     // solution (0, 1/7, 3/7)
const G3 = [[1, 2, 3], [4, 5, 6], [7, 8, 10]];                  // general, real eigenvalues
const fresh = () => { resetAll(); setMat('A', A3); setMat('B', B3); };

test('linear equations: Gauss PP/CP, Gauss–Jordan, refinement, SOR, CG', L, () => {
  for (const k of ['gpp', 'gcp', 'gj']) {
    fresh(); run(`${rcl('A')} ${rcl('B')} @${k}`);
    assert.equal(S.error, null, k); nearAll('C', [0, 1 / 7, 3 / 7]); near(S.y, 70);
  }
  fresh(); run(`${rcl('A')} ${rcl('B')} @refine`); nearAll('C', [0, 1 / 7, 3 / 7]); assert.ok(Number(fullStr(S.y)) <= 6);
  fresh(); run(`${rcl('A')} ${rcl('B')} #1.2 @sor`); nearAll('C', [0, 1 / 7, 3 / 7], 1e-10);
  fresh(); run(`${rcl('A')} ${rcl('B')} @cg`); nearAll('C', [0, 1 / 7, 3 / 7], 1e-10);
});

test('factorizations: Crout, LU, Cholesky, LDLᵀ, QR (Householder, Givens, CGS, MGS)', L, () => {
  fresh(); run(`${rcl('A')} @crout`); tiny(S.y);
  fresh(); run(`${rcl('A')} @lu`); near(S.y, 70); assert.equal(S.M.E.r, 3);       // L in C, U in D, p in E
  fresh(); run(`${rcl('A')} @chol`); nearAll('C', [2, 0, 0, 0.5, 2.179449471770337, 0, 1, 1.1470786693528088, 1.9194297398747862]);
  fresh(); run(`${rcl('A')} @ldl`); near(S.y, 70); nearAll('D', [4, 4.75, 70 / 19]);
  resetAll(); setMat('A', G3);
  for (const k of ['qrh', 'qrg', 'cgs', 'mgs']) {
    run(`${rcl('A')} @${k}`); assert.equal(S.error, null, k); tiny(S.y);           // ‖QᵀQ − I‖
    const R = S.M.D, d = [0, 1, 2].map(i => Math.abs(Number(fullStr(R.v[i * R.c + i]))));
    [8.124038404635959, 0.9045340337332926, 0.40824829046386224].forEach((w, i) => assert.ok(Math.abs(d[i] - w) < 1e-12, k));
  }
});

test('modified Gram–Schmidt keeps orthogonality better than classical (8×8 Hilbert)', L, () => {
  resetAll(); setMat('A', Array.from({ length: 8 }, (_, i) => Array.from({ length: 8 }, (_, j) => `1/${i + j + 1}`)));
  run(`${rcl('A')} @cgs`); const cgs = new D(fullStr(S.y));
  run(`${rcl('A')} @mgs`); const mgs = new D(fullStr(S.y));
  assert.ok(mgs.times(100).lt(cgs), `MGS ${fullStr(mgs)} vs CGS ${fullStr(cgs)}`);
});

test('reductions: Hessenberg and tridiagonal (Householder, Givens)', L, () => {
  resetAll(); setMat('A', G3); run(`${rcl('A')} @hess`); tiny(S.y); assert.equal(fullStr(S.M.C.v[6]), '0');   // H[2][0] = 0
  fresh(); run(`${rcl('A')} @trih`); tiny(S.y);
  fresh(); run(`${rcl('A')} @trig`); near(S.y, 1);
  const T = S.M.C.v, tr = T[0].plus(T[4]).plus(T[8]);                         // similarity keeps the trace
  near(tr, 15);
});

test('eigenvalues: Jacobi, Sturm, LR, basic QR, Francis QR, implicit QL, inverse iteration', L, () => {
  const sym = [9.418832675970037, 3.3867701566075477, 2.1943971674224088];
  for (const k of ['jac', 'sturm', 'ql']) { fresh(); run(`${rcl('A')} @${k}`); assert.equal(S.error, null, k); nearAll('C', sym); }
  for (const k of ['lr', 'qrb', 'qrf']) { fresh(); run(`${rcl('A')} @${k}`); assert.equal(S.error, null, k); nearAll('C', sym.flatMap(v => [v, 0])); }
  const gen = [16.707493316124747, 0, 0.1982468633970094, 0, -0.9057401795217577, 0];
  for (const k of ['lr', 'qrb', 'qrf']) { resetAll(); setMat('A', G3); run(`${rcl('A')} @${k}`); assert.equal(S.error, null, k); nearAll('C', gen, 1e-11); }
  resetAll(); setMat('A', [[0, -1, 0], [1, 0, 0], [0, 0, 2]]);                // eigenvalues 2, ±i
  for (const k of ['qrb', 'qrf']) { run(`${rcl('A')} @${k}`); assert.equal(S.error, null, k); nearAll('C', [2, 0, 0, 1, 0, -1]); }
  resetAll(); setMat('A', G3); run(`${rcl('A')} #0.5 @invit`); near(S.x, 0.1982468633970094, 1e-11);
});

test('SVD, rank and 2-norm', L, () => {
  resetAll(); setMat('A', [[1, 2], [3, 4], [5, 6]]);
  run(`${rcl('A')} @svd`); nearAll('C', [9.525518091565107, 0.5143005806586443]); near(S.y, 9.525518091565107 / 0.5143005806586443, 1e-11);
  run(`${rcl('A')} @norm2`); near(S.x, 9.525518091565107);
  resetAll(); setMat('A', [[1, 2], [2, 4]]); run(`${rcl('A')} @rank`); assert.equal(fullStr(S.x), '1');
});

/* ---------- full precision (50 digits) ---------- */
test('45-digit checks against exact results', L, () => {
  // det of the 4×4 Hilbert matrix is exactly 1/6048000
  resetAll(); setMat('A', Array.from({ length: 4 }, (_, i) => Array.from({ length: 4 }, (_, j) => `1/${i + j + 1}`)));
  setMat('B', [[1], [0], [0], [0]]);
  run(`${rcl('A')} ${rcl('B')} @gpp`); tiny(new D(fullStr(S.y)).times(6048000).minus(1));
  // refinement from a 16-digit LU reaches the full-precision solution
  run(`${rcl('A')} ${rcl('B')} @gpp`); const x1 = S.M.C.v.map(String);
  run(`${rcl('A')} ${rcl('B')} @refine`); const x2 = S.M.C.v.map(String);
  x1.forEach((v, i) => tiny(new D(v).minus(x2[i]).div(new D(v)), '1e-45'));
  // eigenvalues of tridiag(−1, 2, −1), n = 5, are 2 − 2cos(kπ/6): 2±√3, 3, 2, 1
  resetAll(); setMat('A', [[2, -1, 0, 0, 0], [-1, 2, -1, 0, 0], [0, -1, 2, -1, 0], [0, 0, -1, 2, -1], [0, 0, 0, -1, 2]]);
  const r3 = new D(3).sqrt(), exact = [new D(2).plus(r3), new D(3), new D(2), new D(1), new D(2).minus(r3)];
  for (const k of ['ql', 'jac', 'sturm']) { run(`${rcl('A')} @${k}`); S.M.C.v.forEach((v, i) => tiny(v.minus(exact[i]))); }
  run(`${rcl('A')} @qrf`); exact.forEach((e, i) => { tiny(S.M.C.v[2 * i].minus(e)); tiny(S.M.C.v[2 * i + 1]); });
  // singular values of [[1,2],[3,4]]: σ₁² + σ₂² = 30 and σ₁σ₂ = |det| = 2
  resetAll(); setMat('A', [[1, 2], [3, 4]]); run(`${rcl('A')} @svd`);
  const [s1, s2] = S.M.C.v; tiny(s1.times(s1).plus(s2.times(s2)).minus(30)); tiny(s1.times(s2).minus(2));
  // Householder QR of the Hilbert-type matrix: Q orthogonal to working precision
  resetAll(); setMat('A', G3); run(`${rcl('A')} @qrh`); tiny(S.y, '1e-45');
});
