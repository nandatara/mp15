// Phase 1c tests: complex mode and matrices, keyed in as on the calculator.
// f tan = f I, f sub = Re⇄Im, g 4 8 = SF 8, g 5 8 = CF 8, f sin = DIM, f chs = MATRIX, f eex = RESULT,
// f rcl = USER; after STO/RCL, √x … 1/x mean A … E and CHS means MATRIX.
import test from 'node:test';
// Each test has a 2-minute limit, so a slow test fails with its name instead of hanging the run.
import assert from 'node:assert/strict';
import { S, resetAll, isCx } from '../js/core/state.js';
import { keys } from '../js/core/dispatch.js';
import { fullStr } from '../js/core/precision.js';
import { lcdText } from '../js/ui/display.js';

const near = (got, want, tol = 1e-9) => assert.ok(Math.abs(Number(fullStr(got)) - want) <= tol * Math.max(1, Math.abs(want)), `${fullStr(got)} ≠ ${want}`);
const vals = name => S.M[name].v.map(v => Number(fullStr(v)));

/* ---------- complex ---------- */

test('f I builds a complex number; ABS is its modulus', { timeout: 120000 }, () => {
  resetAll(); keys('3 enter 4 f tan');
  assert.equal(isCx(), true);
  near(S.x, 3); near(S.xi, 4);
  keys('g chs'); near(S.x, 5); near(S.xi, 0);
});

test('complex arithmetic keeps the imaginary stack', { timeout: 120000 }, () => {
  resetAll(); keys('1 enter 2 f tan 3 enter 4 f tan mul');     // (1+2i)(3+4i) = −5+10i
  near(S.x, -5); near(S.xi, 10);
  keys('1 enter 1 f tan div');                                 // ÷ (1+i) = 2.5+7.5i
  near(S.x, 2.5); near(S.xi, 7.5);
});

test('square root and logarithm of negative numbers', { timeout: 120000 }, () => {
  resetAll(); keys('g 4 8 1 chs sqrt'); near(S.x, 0); near(S.xi, 1);       // √−1 = i
  resetAll(); keys('g 4 8 1 chs g exp'); near(S.x, 0); near(S.xi, Math.PI); // ln −1 = iπ
});

test("Euler's identity: e^(iπ) = −1", () => {
  resetAll(); keys('g 4 8 g eex f sub exp');
  near(S.x, -1); assert.ok(Math.abs(Number(fullStr(S.xi))) < 1e-9);
});

test('complex trig and inverse trig', { timeout: 120000 }, () => {
  resetAll(); keys('1 enter 1 f tan sin');                     // sin(1+i)
  near(S.x, 1.2984575814159773); near(S.xi, 0.6349639147847361);
  keys('g sin'); near(S.x, 1); near(S.xi, 1);                  // asin undoes it
});

test('Re⇄Im, (i) and leaving complex mode', { timeout: 120000 }, () => {
  resetAll(); keys('5 enter 7 f tan f sub'); near(S.x, 7); near(S.xi, 5);
  keys('g 5 8'); assert.equal(isCx(), false); near(S.xi, 0);
});

test('Gaussian integer powers are exact', { timeout: 120000 }, () => {
  resetAll(); keys('1 enter 1 f tan 8 yx');                     // (1+i)⁸ = 16
  assert.equal(fullStr(S.x), '16'); assert.equal(fullStr(S.xi), '0');
});

/* ---------- matrices ---------- */

const MAKE_AB = [
  '2 enter 2 f sin sqrt',               // DIM A 2×2
  '2 enter 1 f sin exp',                // DIM B 2×1
  'f chs 1 f rcl',                      // MATRIX 1, USER on
  '2 sto sqrt 1 sto sqrt 1 sto sqrt 3 sto sqrt',   // A = [[2,1],[1,3]]
  '3 sto exp 5 sto exp',                // B = [3; 5]
  'f rcl',                              // USER off
].join(' ');

test('DIM, USER-mode entry and descriptors', { timeout: 120000 }, () => {
  resetAll(); keys(MAKE_AB);
  assert.deepEqual(vals('A'), [2, 1, 1, 3]);
  assert.deepEqual(vals('B'), [3, 5]);
  keys('rcl chs sqrt');
  assert.equal(lcdText().trimEnd(), ' A    2  2');
  keys('rcl sin exp'); near(S.y, 2); near(S.x, 1);              // RCL DIM B
});

test('÷ solves a linear system: A·X = B', { timeout: 120000 }, () => {
  resetAll(); keys(MAKE_AB);
  keys('rcl chs exp rcl chs sqrt div');                        // B ENTER A ÷  →  A⁻¹B in C
  assert.equal(S.x.mat, 'C');
  const v = vals('C'); near(S.M.C.v[0], 0.8); near(S.M.C.v[1], 1.4); assert.equal(v.length, 2);
});

test('inverse, determinant, norms, transpose', { timeout: 120000 }, () => {
  resetAll(); keys(MAKE_AB);
  keys('rcl chs sqrt f chs 9'); near(S.x, 5);                   // det A
  keys('rcl chs sqrt inv');
  [0.6, -0.2, -0.2, 0.4].forEach((w, i) => near(S.M.C.v[i], w));
  keys('rcl chs sqrt f chs 8'); near(S.x, Math.sqrt(15));       // Frobenius norm
  keys('rcl chs sqrt f chs 7'); near(S.x, 4);                   // row norm
  keys('rcl chs exp f chs 4'); assert.equal(S.M.B.r, 1); assert.equal(S.M.B.c, 2);
});

test('scalar × matrix, RESULT, and dimension errors', { timeout: 120000 }, () => {
  resetAll(); keys(MAKE_AB);
  keys('f eex tenx 3 rcl chs sqrt mul');                       // RESULT C (10ˣ key = C), then 3 × A
  assert.equal(S.x.mat, 'C'); assert.deepEqual(vals('C'), [6, 3, 3, 9]);
  keys('rcl chs sqrt rcl chs exp add');                        // 2×2 + 2×1
  assert.equal(S.error, 11);
});

test('STO g / RCL g address an element by row and column', { timeout: 120000 }, () => {
  resetAll(); keys(MAKE_AB);
  keys('9 enter 2 enter 1 sto g sqrt');                        // A(2,1) = 9
  assert.deepEqual(vals('A'), [2, 1, 9, 3]);
  keys('1 enter 2 rcl g sqrt'); near(S.x, 1);                   // A(1,2)
});

/* ---------- full precision (50 digits) ---------- */
import { D } from '../js/core/precision.js';

test('i^i = e^(−π/2) to 30 digits', { timeout: 120000 }, () => {
  resetAll(); keys('g 4 8 1 f sub enter yx');                  // X = i, ENTER, yˣ
  assert.equal(fullStr(S.x).slice(0, 30), '0.2078795763507619085469556198');
  assert.equal(fullStr(S.xi), '0');
});

test('det of the 3×3 Hilbert matrix is exactly 1/2160 to 45 digits', { timeout: 120000 }, () => {
  resetAll();
  keys('3 enter 3 f sin sqrt f chs 1 f rcl');
  // USER mode swaps the top row, so 1/x is f 1/x here (plain 1/x would be E)
  keys('1 sto sqrt 2 f inv sto sqrt 3 f inv sto sqrt 2 f inv sto sqrt 3 f inv sto sqrt 4 f inv sto sqrt 3 f inv sto sqrt 4 f inv sto sqrt 5 f inv sto sqrt');
  keys('f rcl rcl chs sqrt f chs 9 2 1 6 0 mul');
  assert.ok(new D(fullStr(S.x)).minus(1).abs().lt('1e-45'), fullStr(S.x));
});

test('AUTO C: complex results instead of Error 0', { timeout: 120000 }, () => {
  resetAll(); keys('1 chs sqrt'); assert.equal(S.error, 0);              // off by default (15C behaviour)
  resetAll(); keys('h 9 1 chs sqrt');                                     // on
  assert.equal(isCx(), true); near(S.x, 0); near(S.xi, 1);
  keys('g 5 8 2 g sin'); assert.equal(isCx(), true); near(S.x, Math.PI / 2);   // asin 2 (radians)
  keys('g 5 8 1 enter 0 div'); assert.equal(S.error, 0); assert.equal(isCx(), false);   // 1/0 stays an error
  keys('bsp 4 sqrt'); near(S.x, 2); assert.equal(isCx(), false);           // real results stay real
});

test('odd roots of real numbers stay real, even in complex mode', { timeout: 120000 }, () => {
  resetAll(); keys('8 chs h sqrt'); near(S.x, -2);                        // real mode
  resetAll(); keys('g 4 8 8 chs h sqrt'); near(S.x, -2); near(S.xi, 0);  // complex mode: ∛−8 = −2
  keys('3 2 chs enter 5 h yx'); near(S.x, -2); near(S.xi, 0);            // 5th root of −32
  keys('4 chs enter 2 h yx'); near(S.x, 0); near(S.xi, 2);               // even root: principal, 2i
});

test('turning AUTO C off also leaves complex mode', { timeout: 120000 }, () => {
  resetAll(); keys('h 9 1 chs sqrt'); assert.equal(isCx(), true);
  keys('h 9'); assert.equal(isCx(), false); assert.equal(S.autoCx, false); near(S.xi, 0);
});
