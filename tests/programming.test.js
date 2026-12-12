// Phase 1b tests: program entry and editing, flow control, loops, SOLVE and ∫.
// Programs are keyed in exactly as on the calculator. "g rs" is P/R, "f sst" is LBL, "g gsb" is RTN.
import test from 'node:test';
// Each test has a 2-minute limit, so a slow test fails with its name instead of hanging the run.
import assert from 'node:assert/strict';
import { S, resetAll } from '../js/core/state.js';
import { keys } from '../js/core/dispatch.js';
import { fullStr } from '../js/core/precision.js';
import { lcdText } from '../js/ui/display.js';
import { mnemonic } from '../js/programming/codes.js';

const X = () => fullStr(S.x);
const near = (got, want, tol = 1e-9) => assert.ok(Math.abs(Number(got) - want) <= tol * Math.max(1, Math.abs(want)), `${got} ≠ ${want}`);

// f(x) = x² − 2
const PROG_A = 'g rs  f sst sqrt  g sqrt 2 sub  g gsb  g rs';
// f(x) = 4 / (1 + x²)
const PROG_B = 'g rs  f sst exp  g sqrt 1 add 4 xy div  g gsb  g rs';
// sum of 1..10 using ISG with control number 1.010 in R0, total in R1
const PROG_C = 'g rs  f sst tenx  0 sto 1  1 dot 0 1 0 sto 0  f sst 1  rcl 0 g sto  sto add 1  f 6 0  gto 1  rcl 1  g gsb  g rs';
// max(x, y): x≤y? then swap
const PROG_D = 'g rs  f sst yx  g div  xy  g gsb  g rs';

test('program entry: lines, key codes and mnemonics', { timeout: 120000 }, () => {
  resetAll(); keys('g rs f sst sqrt');
  assert.equal(S.prgm, true);
  assert.equal(S.prog.length, 1);
  assert.equal(lcdText(), ' 001-42,21,11');
  keys('sto add dot 3');
  assert.equal(mnemonic(S.prog[1]), 'STO + .3');
  keys('bsp');                                   // ← deletes the current line
  assert.equal(S.prog.length, 1);
  keys('g rs');
  assert.equal(S.prgm, false);
});

test('GSB / RTN, tests and A–E keys', { timeout: 120000 }, () => {
  resetAll(); keys(PROG_D);
  keys('3 enter 7 f yx'); near(X(), 7);
  keys('9 enter 2 f yx'); near(X(), 9);
  assert.equal(S.pc, 0);                         // top-level RTN returns to line 000
});

test('loops with ISG', { timeout: 120000 }, () => {
  resetAll(); keys(PROG_C);
  keys('f tenx'); near(X(), 55);
});

test('USER mode runs A–E unshifted', { timeout: 120000 }, () => {
  resetAll(); keys(PROG_D);
  keys('f rcl 5 enter 8 yx'); near(X(), 8);
  keys('f rcl');
  assert.equal(S.user, false);
});

test('missing label is Error 4', { timeout: 120000 }, () => {
  resetAll(); keys('gsb 7');
  assert.equal(S.error, 4);
});

test('SOLVE finds √2 to full precision', { timeout: 120000 }, () => {
  resetAll(); keys(PROG_A);
  keys('1 enter 2 f div sqrt');
  near(X(), Math.SQRT2);
  assert.equal(X().slice(0, 45), '1.4142135623730950488016887242096980785696718'.slice(0, 45));
});

test('∫ of 4/(1+x²) over [0, 1] is π', { timeout: 120000 }, () => {
  resetAll(); keys(PROG_B);
  keys('0 enter 1 f mul exp');
  near(X(), Math.PI);
  assert.equal(X().slice(0, 40), '3.14159265358979323846264338327950288419');
  near(fullStr(S.z), 1); near(fullStr(S.t), 0);  // limits kept in Z and T
});

test('program steps are saved with the machine state', { timeout: 120000 }, () => {
  resetAll(); keys(PROG_D);
  assert.equal(S.prog.length, 4);
  assert.deepEqual(S.prog.map(mnemonic), ['LBL D', 'x≤y', 'x⇄y', 'RTN']);
});
