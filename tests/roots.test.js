// Phase 4c tests: the Roots pad. Scalar test function: Wallis's x³ − 2x − 5 (root 2.0945514815…),
// computed independently to 60 digits. "@brent sqrt" = BRENT, then label A (the √x key).
import test from 'node:test';
// Each test has a 2-minute limit, so a slow test fails with its name instead of hanging the run.
import assert from 'node:assert/strict';
import { S, resetAll, isCx } from '../js/core/state.js';
import { keys } from '../js/core/dispatch.js';
import { fullStr, D } from '../js/core/precision.js';

const L = { timeout: 120000 };
const KEY = { A: 'sqrt', B: 'exp', C: 'tenx' };
const num = n => String(n).replace('-', '').split('').map(c => (c === '.' ? 'dot' : c)).join(' ') + (String(n).startsWith('-') ? ' chs' : '');
const run = seq => keys(seq.replace(/@(\w+)/g, (_, id) => 'p:rt.' + id).replace(/#(-?[\d.]+)/g, (_, n) => num(n)));
function setMat(letter, rows) {
  const k = KEY[letter];
  run(`#${rows.length} enter #${rows[0].length} f sin ${k} f chs 1 f rcl`);
  for (const r of rows) for (const v of r) run(`#${v} sto ${k}`);
  run('f rcl');
}
const WALLIS = '2.0945514815423265914823865405793029638573061056282391803041';
// A: f(x) = x³ − 2x − 5    (x³ by x² × x: g x² then LSTx ×)
const PROG_A = 'g rs f sst sqrt enter enter g sqrt mul xy #2 mul sub #5 sub g gsb g rs';
const digits = (v, want, n = 46) => assert.equal(fullStr(v).slice(0, n), want.slice(0, n), `${fullStr(v)}`);
const roots = name => { const m = S.M[name]; return Array.from({ length: m.r }, (_, i) => [Number(fullStr(m.v[2 * i])), Number(fullStr(m.v[2 * i + 1]))]); };
const nearRoots = (name, want, tol = 1e-12) => {
  const got = roots(name); assert.equal(got.length, want.length);
  want.forEach(([re, im], i) => assert.ok(Math.hypot(got[i][0] - re, got[i][1] - im) <= tol * Math.max(1, Math.hypot(re, im)), `${name}[${i}] = ${got[i]} ≠ ${re}, ${im}`));
};

test('bracketing methods find Wallis\'s root to full precision', L, () => {
  const counts = {};
  for (const k of ['ill', 'peg', 'ab', 'rid', 'dek', 'brent', 'rf']) {
    resetAll(); run(PROG_A); run(`#2 enter #3 @${k} sqrt`);
    assert.equal(S.error, null, k);
    digits(S.x, WALLIS); counts[k] = Number(fullStr(S.z));
  }
  assert.ok(counts.brent < counts.ill && counts.ill < counts.rf, JSON.stringify(counts));   // Brent beats Illinois beats plain regula falsi
  resetAll(); run(PROG_A); run('#3 enter #4 @brent sqrt'); assert.equal(S.error, 8);        // no sign change
});

test('open methods: Newton, secant, Steffensen, Halley, Müller', L, () => {
  for (const [k, args] of [['newt', '#2'], ['sec', '#2 enter #3'], ['stef', '#2'], ['hal', '#2'], ['mul', '#1 enter #2 enter #3']]) {
    resetAll(); run(PROG_A); run(`${args} @${k} sqrt`);
    assert.equal(S.error, null, k); digits(S.x, WALLIS);
  }
});

test('Müller finds a complex root in complex mode', L, () => {
  resetAll(); run('g rs f sst sqrt g sqrt #1 add g gsb g rs');                              // f(z) = z² + 1
  run('g 4 8 #0.5 enter #1 enter #2 @mul sqrt');
  assert.equal(isCx(), true); assert.equal(S.error, null);
  assert.ok(new D(fullStr(S.x)).abs().lt('1e-45')); digits(new D(fullStr(S.xi)).abs(), '1', 1);
});

test('polynomial roots: Laguerre, Bairstow, Durand–Kerner, companion matrix', L, () => {
  const exact4 = [[4, 0], [3, 0], [2, 0], [1, 0]];                                            // (x−1)(x−2)(x−3)(x−4)
  const cubic = [[2.0945514815423265, 0], [-1.0472757407711633, 1.135939889088928], [-1.0472757407711633, -1.135939889088928]];
  for (const k of ['lag', 'bair', 'dk', 'comp']) {
    resetAll(); setMat('A', [[24], [-50], [35], [-10], [1]]); run(`rcl chs sqrt @${k}`);
    assert.equal(S.error, null, k); nearRoots('C', exact4);
    resetAll(); setMat('A', [[-5], [-2], [0], [1]]); run(`rcl chs sqrt @${k}`);
    assert.equal(S.error, null, k); nearRoots('C', cubic);
    resetAll(); setMat('A', [[1], [0], [1]]); run(`rcl chs sqrt @${k}`); nearRoots('C', [[0, 1], [0, -1]]);
  }
});

test('systems: Newton and Broyden on x² + y² = 4, xy = 1', L, () => {
  // A: f₁ = R.1² + R.2² − 4    B: f₂ = R.1·R.2 − 1
  const progs = 'g rs f sst sqrt rcl dot 1 g sqrt rcl dot 2 g sqrt add #4 sub g gsb f sst exp rcl dot 1 rcl dot 2 mul #1 sub g gsb g rs';
  for (const k of ['nsys', 'broy']) {
    resetAll(); run(progs); setMat('B', [[2], [0.5]]); run(`rcl chs exp @${k} sqrt`);
    assert.equal(S.error, null, k);
    digits(S.M.C.v[0], '1.93185165257813657349948639945779473526780967801680');
    digits(S.M.C.v[1], '0.51763809020504152469779767524809665669813780263986');
  }
});

/* ---------- full precision (50 digits) ---------- */
test('polynomial roots exact to 45 digits', L, () => {
  for (const k of ['lag', 'bair', 'dk', 'comp']) {
    resetAll(); setMat('A', [[24], [-50], [35], [-10], [1]]); run(`rcl chs sqrt @${k}`);
    S.M.C.v.forEach((v, i) => { const want = i % 2 ? 0 : 4 - i / 2; assert.ok(v.minus(want).abs().lt('1e-44'), `${k}: ${fullStr(v)} vs ${want}`); });
    resetAll(); setMat('A', [[-5], [-2], [0], [1]]); run(`rcl chs sqrt @${k}`);
    digits(S.M.C.v[0], WALLIS, 45);
  }
});
