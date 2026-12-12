// Phase 4 tests: the Numerical analysis pad. "@newt sqrt" presses NEWTON, then label A (the √x key).
import test from 'node:test';
// Each test has a 2-minute limit, so a slow test fails with its name instead of hanging the run.
import assert from 'node:assert/strict';
import { S, resetAll } from '../js/core/state.js';
import { keys } from '../js/core/dispatch.js';
import { fullStr } from '../js/core/precision.js';
import { mnemonic } from '../js/programming/codes.js';

const num = n => String(n).replace('-', '').split('').map(c => (c === '.' ? 'dot' : c)).join(' ') + (String(n).startsWith('-') ? ' chs' : '');
const run = seq => keys(seq.replace(/@(\w+)/g, (_, id) => 'p:num.' + id).replace(/#(-?[\d.]+)/g, (_, n) => num(n)));
const near = (got, want, tol = 1e-9) => { const g = Number(fullStr(got)); assert.ok(Math.abs(g - want) <= tol * Math.max(1, Math.abs(want)), `${fullStr(got)} ≠ ${want}`); };
const digits = (got, want) => assert.equal(fullStr(got).slice(0, want.length), want);

// A: f(x) = x² − 2    B: f(x) = 4/(1+x²)    C: f(x) = eˣ    D: y′ = y    E: g(x) = cos x
const PROGS = [
  'g rs',
  'f sst sqrt g sqrt #2 sub g gsb',
  'f sst exp g sqrt #1 add #4 xy div g gsb',
  'f sst tenx exp g gsb',
  'f sst yx g gsb',
  'f sst inv cos g gsb',
  'g rs',
].join(' ');
const fresh = () => { resetAll(); run(PROGS); };

test('root finding', { timeout: 120000 }, () => {
  fresh(); run('#1 enter #2 @bis sqrt'); near(S.x, Math.SQRT2); assert.ok(Number(fullStr(S.y)) > 40);    // ~170 halvings at 50 digits
  fresh(); run('#1 @newt sqrt'); near(S.x, Math.SQRT2); assert.ok(Number(fullStr(S.y)) < 12);
  fresh(); run('#1 enter #2 @sec sqrt'); near(S.x, Math.SQRT2);
  fresh(); run('g 8 #0.7 @fix inv'); near(S.x, 0.7390851332151607);                                   // Dottie number (RAD)
  fresh(); run('#3 enter #4 @bis sqrt'); assert.equal(S.error, 8);                                      // no sign change
});

test('integration', { timeout: 120000 }, () => {
  fresh(); run('#0 enter #1 enter #100 @trap exp'); near(S.x, 3.141575986923129);
  fresh(); run('#0 enter #1 enter #10 @simp exp'); near(S.x, 3.141592613939215);
  fresh(); run('#0 enter #1 @romb exp'); near(S.x, Math.PI);
  fresh(); run('#0 enter #1 enter #20 @gauss exp'); near(S.x, Math.PI, 1e-12);
});

test('derivatives', { timeout: 120000 }, () => {
  fresh(); run('#1 @d1 tenx'); near(S.x, Math.E);
  fresh(); run('#1 @d2 tenx'); near(S.x, Math.E, 1e-7);
  fresh(); run('#3 @d1 sqrt'); near(S.x, 6);
});

test('ODEs: y′ = y from 0 to 1', { timeout: 120000 }, () => {
  fresh(); run('#0 enter #1 enter #1 enter #10 @euler yx'); near(S.x, 2.5937424601);
  fresh(); run('#0 enter #1 enter #1 enter #10 @rk4 yx'); near(S.x, 2.718279744135166);
  fresh(); run('#0 enter #1 enter #1 @ode yx'); near(S.x, Math.E);
});

test('interpolation and least squares', { timeout: 120000 }, () => {
  resetAll(); for (let x = 0; x <= 3; x++) run(`#${x ** 3} enter #${x} sig`);           // y = x³
  run('#1.5 @interp'); near(S.x, 3.375);
  run('#1.5 @spl'); near(S.x, 3.15);
  resetAll(); for (let x = 0; x <= 3; x++) run(`#${x * x + x + 1} enter #${x} sig`);     // y = x² + x + 1
  run('#1 @lsq'); assert.equal(S.x.mat, 'C'); near(S.y, 1);
  near(S.M.C.v[1], 4); assert.ok(Math.abs(Number(fullStr(S.M.C.v[0]))) < 1e-12);
  run('#2 @pval'); near(S.x, 8);                                                          // 0 + 4·2
});

test('linear algebra', { timeout: 120000 }, () => {
  resetAll();
  run('#2 enter #2 f sin sqrt #2 enter #1 f sin exp f chs 1 f rcl #4 sto sqrt #1 sto sqrt #2 sto sqrt #3 sto sqrt #1 sto exp #2 sto exp f rcl');
  run('rcl chs sqrt @cond'); near(S.x, 3);
  run('rcl chs sqrt rcl chs exp @jac'); near(S.M.C.v[0], 0.1); near(S.M.C.v[1], 0.6);
  run('rcl chs sqrt rcl chs exp @gs'); near(S.M.C.v[0], 0.1); near(S.M.C.v[1], 0.6);
  resetAll();
  run('#2 enter #2 f sin sqrt f chs 1 f rcl #2 sto sqrt #1 sto sqrt #1 sto sqrt #2 sto sqrt f rcl');   // [[2,1],[1,2]]
  run('rcl chs sqrt @eig'); near(S.M.C.v[0], 3); near(S.M.C.v[1], 1);
  run('rcl chs sqrt @pow'); near(S.x, 3); near(S.M.C.v[0], 1); near(S.M.C.v[1], 1);
});

test('label keys are programmable', { timeout: 120000 }, () => {
  fresh(); run('g rs g sst');                                       // program mode, back to the last line
  run('@newt sqrt');
  assert.equal(mnemonic(S.prog[S.pc - 1]), 'NEWTON A');
});

/* ---------- full precision (50 digits) ---------- */
test('40-digit checks', { timeout: 120000 }, () => {
  fresh(); run('#1 @newt sqrt'); digits(S.x, '1.414213562373095048801688724209698078569');
  fresh(); run('#0 enter #1 @romb exp'); digits(S.x, '3.141592653589793238462643383279502884197');
  fresh(); run('#0 enter #1 enter #1 @ode yx'); digits(S.x, '2.718281828459045235360287471352662497757');
  fresh(); run('#0 enter #1 enter #60 @gauss exp'); digits(S.x, '3.14159265358979323846264338327950288');
});
