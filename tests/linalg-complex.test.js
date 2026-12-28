// Phase 14 tests: complex matrices on the Linear algebra pad, in the 15C's partitioned form Zᴾ (real part above
// imaginary part). Checked against exact results and through residuals, at 50 and 120 digits.
import test from 'node:test';
import assert from 'node:assert/strict';
import { S, resetAll, setPrecision } from '../js/core/state.js';
import { keys } from '../js/core/dispatch.js';
import { fullStr, D } from '../js/core/precision.js';
import { loadMatrix } from '../js/library/matrices.js';
import { capture, restore } from '../js/library/items.js';

const L = { timeout: 120000 }, KEY = { A: 'sqrt', B: 'exp', C: 'tenx', D: 'yx', E: 'inv' };
const run = seq => keys(seq.replace(/@(\w+)/g, (_, id) => 'p:la.' + id).replace(/\$([A-E])/g, (_, n) => 'rcl chs ' + KEY[n]));
/** Store a complex matrix (rows of [re, im] or numbers) in partitioned form. */
function put(name, z) {
  const cells = z.map(r => r.map(x => (Array.isArray(x) ? x : [x, 0])));
  S.M[name] = { r: 2 * z.length, c: z[0].length, cx: true, v: [0, 1].flatMap(k => cells.flat().map(x => new D(x[k]))) };
}
const ok = what => assert.equal(S.error, null, what);
const tiny = (v, lim = '1e-45', what = '') => assert.ok(new D(v).abs().lt(lim), `${what} ${fullStr(new D(v))} not < ${lim}`);
const near = (name, want, lim = '1e-45') => { assert.equal(S.M[name].v.length, want.length); want.forEach((w, i) => tiny(S.M[name].v[i].minus(w), lim, `${name}[${i}]`)); };
/** Two stored matrices agree element by element. */
const same = (a, b, lim) => a.v.forEach((v, i) => tiny(v.minus(b.v[i]), lim));

const Z2 = [[[1, 1], 1], [0, [1, -1]]];                                 // AᴴA has eigenvalues 4 and 1, so σ = 2, 1
const G = [[[1, 2], [3, -1], [0, 1]], [[2, 0], [-1, 4], [5, 5]], [[0, -3], [2, 2], [1, 0]]];
const T43 = [[[1, 2], [3, -1], [0, 1]], [[2, 0], [-1, 4], [5, 5]], [[0, -3], [2, 2], [1, 0]], [[1, 1], [0, 2], [-2, 1]]];

test('RE,IM→Z, Z→RE,IM, Zᴴ and Z × Z', L, () => {
  resetAll();
  S.M.A = { r: 2, c: 2, v: [1, 1, 0, 1].map(x => new D(x)) }; S.M.B = { r: 2, c: 2, v: [1, 0, 0, -1].map(x => new D(x)) };
  run('$A $B @zjoin'); ok(); near('C', [1, 1, 0, 1, 1, 0, 0, -1]); assert.equal(S.M.C.cx, true);
  run('f eex sqrt $C @zh'); near('A', [1, 0, 1, 1, -1, 0, 0, 1]);        // RESULT A: Zᴴ
  run('f eex yx $A $C @zmul'); near('D', [2, 1, 1, 3, 0, -1, 1, 0]);     // AᴴA = [2, 1−i; 1+i, 3]
  run('f eex sqrt $D @zsplit'); near('A', [2, 1, 1, 3]); near('B', [0, -1, 1, 0]);
  run('$A 0 @zjoin'); near('A', [2, 1, 1, 3, 0, 0, 0, 0]);               // a number for the imaginary part
  S.M.A = { r: 3, c: 1, v: [1, 2, 3].map(x => new D(x)) }; run('$A @zh'); assert.equal(S.error, 11);
});

test('complex QR: Householder, Givens and Gram–Schmidt give the same R, with a positive diagonal', L, () => {
  let R0 = null;
  for (const k of ['zqrh', 'zqrg', 'zmgs']) {
    resetAll(); put('A', G); run(`$A @${k}`); ok(k); tiny(S.y, '1e-45', k);
    const R = S.M.D; [0, 4, 8].forEach(i => { assert.ok(R.v[i].gt(0), k); assert.ok(R.v[9 + i].isZero(), k); }); assert.ok(R.v[3].isZero() && R.v[12].isZero());
    if (R0) same(R, R0, '1e-45'); else R0 = R;
    run('f eex inv $C $D @zmul'); same(S.M.E, S.M.A, '1e-45');           // Q·R = A
  }
  resetAll(); put('A', T43); run('$A @zqrh'); assert.equal(S.M.C.c, 4); run('$A @zmgs'); assert.equal(S.M.C.c, 3); tiny(S.y);
});

test('complex solve, least squares, determinant, LU and Cholesky', L, () => {
  resetAll(); put('A', G); put('B', [[[4, 2]], [[6, 9]], [[3, -1]]]);    // x = (1, 1, 1)
  run('$A $B @zsolve'); ok(); near('C', [1, 1, 1, 0, 0, 0]); tiny(S.y);
  put('A', T43); put('B', [[1], [0], [[0, 1]], [2]]); run('$A $B @zsolve'); ok();     // least squares: Aᴴ(Ax − b) = 0
  run('f eex yx $A $C @zmul f eex yx $D $B sub'); const r = S.M.D;
  run('f eex inv $A @zh f eex tenx $E $D @zmul'); S.M.C.v.forEach(v => tiny(v)); assert.ok(r.v.some(v => v.abs().gt('0.1')));
  resetAll(); put('A', Z2); run('$A @zdet'); tiny(S.x.minus(2)); tiny(S.y);                 // (1+i)(1−i) = 2
  put('A', [[[1, 1], 2], [[0, 3], [4, -1]]]); run('$A @zdet'); tiny(S.x.minus(5)); tiny(S.y.plus(3));   // 5 − 3i
  put('A', [[1, [0, 1]], [[0, 1], -1]]); run('$A @zdet'); tiny(S.x); tiny(S.y);             // singular
  put('A', G); run('$A @zlu'); ok(); tiny(S.y); assert.equal(S.M.E.r, 3);
  put('A', [[2, [1, -1]], [[1, 1], 3]]); run('$A @zchol'); ok(); tiny(S.y.minus(4)); tiny(S.M.C.v[0].minus(new D(2).sqrt()));
  put('A', Z2); run('$A @zchol'); assert.equal(S.error, 1);                                  // not Hermitian
});

test('Hessenberg, Schur and eigenvalues', L, () => {
  resetAll(); put('A', G); run('$A @zhess'); ok(); tiny(S.y); assert.ok(S.M.C.v[6].isZero() && S.M.C.v[15].isZero());
  run('$A @zschur'); ok(); tiny(S.y); [3, 6, 7, 12, 15, 16].forEach(i => assert.ok(S.M.C.v[i].isZero()));
  put('A', [[0, -1], [1, 0]]); run('$A @zeig'); near('C', [0, 1, 0, -1]);
  loadMatrix('fourier', 5, 'A'); run('$A @zeig'); ok(); near('C', [1, 0, 1, 0, 0, 1, 0, -1, -1, 0]);   // 1, 1, i, −i, −1
  put('A', G); run('$A @zeig'); ok();
  const l = S.M.C.v, lam = [0, 1, 2].map(i => [i, l]);                                            // A·V = V·Λ
  put('B', lam.map(([i]) => [0, 1, 2].map(j => (i === j ? [l[2 * i], l[2 * i + 1]] : 0))));
  run('f eex inv $D $B @zmul f eex tenx $A $D @zmul'); same(S.M.C, S.M.E, '1e-44');
  put('A', [[[1, 2], 1, 0], [0, [1, 2], 1], [0, 0, [1, 2]]]); run('$A @zeig'); ok(); near('C', [1, 2, 1, 2, 1, 2]);     // Jordan block
});

test('Hermitian Jacobi: real eigenvalues, unitary V', L, () => {
  resetAll(); put('A', [[2, [1, -1]], [[1, 1], 3]]); run('$A @zherm'); ok(); near('C', [4, 1]);
  run('f eex inv $D @zh f eex tenx $E $D @zmul'); near('C', [1, 0, 0, 1, 0, 0, 0, 0]);
  put('A', G); run('$A @zherm'); assert.equal(S.error, 1);
});

test('complex SVD and rank', L, () => {
  resetAll(); put('A', Z2); run('$A @zsvd'); ok(); near('C', [2, 1]); tiny(S.y.minus(2));
  for (const [z, k] of [[T43, 3], [T43[0].map((_, j) => T43.map(r => r[j])), 3]]) {               // tall and wide
    put('A', z); run('f eex tenx $A @zsvd'); ok(); assert.equal(S.M.C.r, k);
    const w = S.M.C.v; put('B', w.map((s, i) => w.map((_, j) => (i === j ? [s, 0] : 0)))); const V = S.M.E;
    run('f eex tenx $D $B @zmul'); S.M.D = V; run('f eex inv $D @zh f eex yx $C $E @zmul'); same(S.M.D, S.M.A, '1e-44');      // U·Σ·Vᴴ = A
  }
  put('A', [[1, [0, 1]], [[0, 1], -1]]); run('$A @zrank'); assert.equal(fullStr(S.x), '1');
  loadMatrix('fourier', 6, 'A'); run('f eex tenx $A @zsvd'); near('C', [1, 1, 1, 1, 1, 1]);
});

test('120 digits, and the 15C route by MATRIX 2 gives the same solution', L, () => {
  resetAll(); setPrecision(120); put('A', Z2); run('$A @zsvd'); near('C', [2, 1], '1e-115'); run('$A @zqrh'); tiny(S.y, '1e-115');
  resetAll(); put('A', G); put('B', [[[1, 1]], [2], [[0, 3]]]); run('$A $B @zsolve'); const x = S.M.C;
  run('f eex yx $B $A f chs 2 div'); same(S.M.D, x, '1e-45'); assert.equal(S.M.D.cx, true);
});

test('complex matrices keep their mark when saved, and the keys restore the stack on failure', L, () => {
  resetAll(); put('A', G); restore({ kind: 'A', body: JSON.parse(JSON.stringify(capture('A'))) }, 'B'); assert.equal(S.M.B.cx, true);
  run('$A sto chs exp'); assert.equal(S.M.B.cx, true);
  run('5 @zsvd'); assert.equal(S.error, 1); run('bsp'); assert.equal(fullStr(S.x), '5');
});
