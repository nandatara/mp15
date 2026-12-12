// Phase 2b tests: the Finance pad. "@pv" presses the pad key p:fin.pv.
// References: exact formulas evaluated to 60 digits, and the HP-12C manual's bond example.
import test from 'node:test';
// Each test has a 2-minute limit, so a slow test fails with its name instead of hanging the run.
import assert from 'node:assert/strict';
import { S, resetAll } from '../js/core/state.js';
import { keys } from '../js/core/dispatch.js';
import { fullStr } from '../js/core/precision.js';

const num = n => String(n).split('').map(c => (c === '.' ? 'dot' : c === '-' ? '' : c)).filter(Boolean).join(' ') + (String(n).startsWith('-') ? ' chs' : '');
const run = seq => keys(seq.replace(/@(\w+)/g, (_, id) => 'p:fin.' + id).replace(/#(-?[\d.]+)/g, (_, n) => num(n)));
const near = (got, want, tol = 1e-11) => { const g = Number(fullStr(got)); assert.ok(Math.abs(g - want) <= tol * Math.max(1, Math.abs(want)), `${fullStr(got)} ≠ ${want}`); };
const digits = (got, want, n = 40) => assert.equal(fullStr(got).slice(0, n), want.slice(0, n));

test('TVM: payment, then solve back for i and n', { timeout: 120000 }, () => {
  resetAll(); run('#360 @n #0.5 @i #200000 @pv #0 @fv @pmt');
  near(S.x, -1199.1010503055048);
  run('@i'); near(S.x, 0.5);                                   // straight after a TVM key: solves
  run('@n'); near(S.x, 360);
  run('@pv'); near(S.x, 200000);
});

test('TVM: future value, END and BEGIN', { timeout: 120000 }, () => {
  resetAll(); run('#10 @n #5 @i #-1000 @pv #0 @pmt @fv'); near(S.x, 1628.8946267774414);
  resetAll(); run('@beg #12 @n #1 @i #0 @pv #-100 @pmt @fv'); near(S.x, 1280.9328043328942);
  assert.equal(S.fin.begin, true);
});

test('12× and 12÷', { timeout: 120000 }, () => {
  resetAll(); run('#30 @x12 #6 @d12');
  near(S.fin.n, 360); near(S.fin.i, 0.5);
});

test('NPV and IRR, with Nj', { timeout: 120000 }, () => {
  resetAll(); run('#-1000 @cf0 #300 @cfj #400 @cfj #500 @cfj #10 @i @npv'); near(S.x, -21.036814425244177);
  run('@irr'); near(S.x, 8.896339469334994); near(S.fin.i, 8.896339469334994);
  resetAll(); run('#-1000 @cf0 #250 @cfj #5 @nj @irr'); near(S.x, 7.930826116052859);
});

test('AMORT rounds interest to the display, like the 12C', { timeout: 120000 }, () => {
  resetAll(); run('f 7 2 #100000 @pv #0.5 @i #-599.55 @pmt #0 @n #12 @amort');
  assert.equal(fullStr(S.x), '-5966.6'); assert.equal(fullStr(S.y), '-1228');
  assert.equal(fullStr(S.fin.pv), '98772'); near(S.fin.n, 12);
});

test('interest rate conversions', { timeout: 120000 }, () => {
  resetAll(); run('#12 enter #6 @n2e'); near(S.x, 6.167781186449957);
  run('#12 xy @e2n'); near(S.x, 6);
  resetAll(); run('#6 @c2e'); near(S.x, 6.183654654535962);
});

test('depreciation: SL, SOYD, DB', { timeout: 120000 }, () => {
  resetAll(); run('#10000 @pv #1000 @fv #5 @n #200 @i');
  run('#1 @sl'); near(S.x, 1800); near(S.y, 7200);
  run('#1 @soyd'); near(S.x, 3000); near(S.y, 6000);
  run('#3 @soyd'); near(S.x, 1800); near(S.y, 1800);
  run('#1 @db'); near(S.x, 4000); near(S.y, 5000);
});

test('dates: ΔDAYS and DATE', { timeout: 120000 }, () => {
  resetAll(); run('#6.031990 enter #12.252026 @ddays'); near(S.x, 13354); near(S.y, 13162);
  resetAll(); run('#12.112026 enter #100 @date'); assert.equal(fullStr(S.x), '3.212027');   // March 21, 2027
  resetAll(); run('@dmy #11.122026 enter #100 @date'); assert.equal(fullStr(S.x), '21.032027');
  resetAll(); run('#2.302026 enter #1 @date'); assert.equal(S.error, 8);                    // no February 30
});

test('bonds: the HP-12C manual example', { timeout: 120000 }, () => {
  resetAll(); run('#4.75 @i #6.75 @pmt #4.282004 enter #6.042018 @price');
  near(S.x, 120.37956484002256); near(S.y, 2.692622950819672);   // manual: 120.38, total 123.07
  resetAll(); run('#8.25 @i #6.75 @pmt #4.282004 enter #6.042018 @price');
  assert.equal(Number(fullStr(S.x)).toFixed(2), '87.62');
  resetAll(); run('#122.125 @pv #6.75 @pmt #4.282004 enter #6.042018 @ytm');
  assert.equal(Number(fullStr(S.x)).toFixed(2), '4.60');
});

/* ---------- full precision (50 digits) ---------- */
test('40-digit checks', { timeout: 120000 }, () => {
  resetAll(); run('#360 @n #0.5 @i #200000 @pv #0 @fv @pmt');
  digits(S.x, '-1199.10105030550478918292248736895183007408548499284289142931', 41);
  resetAll(); run('#-1000 @cf0 #300 @cfj #400 @cfj #500 @cfj #10 @i @npv');
  digits(S.x, '-21.036814425244177310293012772351615326821938392186326070624', 41);
  run('@irr'); digits(S.x, '8.89633946933499353177656796868689427608277910275986052638050');
});
