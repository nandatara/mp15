// Phase 2a tests: the Statistics pad. Pad keys are pressed by id, e.g. 'p:stat.ncdf'.
// 16-digit references are from SciPy; the 40-digit ones are closed forms
// (t with ν = 2, χ² with k = 2, Poisson, F(2,2)) or an independent erf series.
import test from 'node:test';
// Each test has a 2-minute limit, so a slow test fails with its name instead of hanging the run.
import assert from 'node:assert/strict';
import { S, resetAll } from '../js/core/state.js';
import { keys } from '../js/core/dispatch.js';
import { fullStr } from '../js/core/precision.js';
import { lcdText } from '../js/ui/display.js';
import { mnemonic } from '../js/programming/codes.js';

const P = id => 'p:stat.' + id;
const run = seq => keys(seq.replace(/@(\w+)/g, (_, id) => P(id)));   // "@ncdf" = pad key
const near = (got, want, tol = 1e-12) => { const g = Number(fullStr(got)); assert.ok(Math.abs(g - want) <= tol * Math.max(1e-300, Math.abs(want)), `${fullStr(got)} ≠ ${want}`); };
const digits = (got, want, n = 40) => assert.equal(fullStr(got).slice(0, n), want.slice(0, n));
const DATA = '4 dot 1 sig 5 dot 2 sig 6 dot 3 sig 5 dot 8 sig 4 dot 9 sig 5 dot 5 sig';

test('normal distribution', { timeout: 120000 }, () => {
  resetAll(); run('1 dot 9 6 @ncdf'); near(S.x, 0.9750021048517795);
  resetAll(); run('1 0 @nup'); near(S.x, 7.61985302416047e-24, 1e-12);          // far tail, relative accuracy
  resetAll(); run('0 @npdf'); near(S.x, 0.3989422804014327);
  resetAll(); run('0 dot 9 7 5 @ninv'); near(S.x, 1.959963984540054);
  resetAll(); run('0 dot 0 2 5 @ninv'); near(S.x, -1.959963984540054);
});

test('Student t, χ² and F', { timeout: 120000 }, () => {
  resetAll(); run('1 0 enter 2 @tcdf'); near(S.x, 0.9633059826146299);
  resetAll(); run('1 0 enter 0 dot 9 7 5 @tinv'); near(S.x, 2.228138851986274);
  resetAll(); run('5 enter 1 @tpdf'); near(S.x, 0.2196797973509805);
  resetAll(); run('1 enter 3 dot 8 4 @ccdf'); near(S.x, 0.9499564787512949);
  resetAll(); run('1 enter 0 dot 9 5 @cinv'); near(S.x, 3.841458820694124);
  resetAll(); run('1 0 enter 0 dot 9 9 @cinv'); near(S.x, 23.209251158954356);
  resetAll(); run('3 enter 2 @cpdf'); near(S.x, 0.2075537487102974);
  resetAll(); run('5 enter 1 0 enter 3 @fcdf'); near(S.x, 0.9344424379061559);
  resetAll(); run('5 enter 1 0 enter 0 dot 9 5 @finv'); near(S.x, 3.3258345304130104);
  resetAll(); run('5 enter 1 0 enter 1 @fpdf'); near(S.x, 0.4954797834866395);
});

test('binomial and Poisson', { timeout: 120000 }, () => {
  resetAll(); run('1 0 enter 0 dot 3 enter 3 @bpmf'); near(S.x, 0.2668279319999998);
  resetAll(); run('1 0 enter 0 dot 3 enter 3 @bcdf'); near(S.x, 0.6496107184000002);
  resetAll(); run('1 0 enter 0 dot 5 enter 3 @bpmf'); assert.equal(fullStr(S.x), '0.1171875');   // 120/1024, exact
  resetAll(); run('3 enter 2 @ppmf'); near(S.x, 0.22404180765538775);
  resetAll(); run('3 enter 2 @pcdf'); near(S.x, 0.42319008112684364);
});

test('domain errors', { timeout: 120000 }, () => {
  resetAll(); run('1 dot 5 @ninv'); assert.equal(S.error, 0);
  resetAll(); run('0 enter 1 @tcdf'); assert.equal(S.error, 0);                  // ν must be > 0
});

test('t confidence interval and t test on Σ+ data', { timeout: 120000 }, () => {
  resetAll(); run(DATA);
  run('9 5 @tci'); near(S.x, 6.099226372265493); near(S.y, 4.5007736277345085);   // 95 or 0.95 both work
  run('5 @ttest'); near(S.x, 0.3789100594600165); near(S.y, 0.9649012813540175);
  run('@med'); near(S.x, 5.35);
  run('@psd'); near(S.x, 0.695221787153807);
});

test('curve fits: EXP data is found by BEST', { timeout: 120000 }, () => {
  resetAll();
  // y = 2·e^(x/2) at x = 1..5, computed on the calculator: x ENTER 2 ÷ eˣ 2 ×, then x Σ+
  for (let x = 1; x <= 5; x++) run(`${x} enter 2 div exp 2 mul ${x} sig`);
  run('@best'); assert.equal(S.fit, 'EXP');
  run('@ab'); near(S.x, 2, 1e-9); near(S.y, 0.5, 1e-9);
  run('@r'); near(S.x, 1, 1e-9);
  run('6 @yhat'); near(S.x, 2 * Math.exp(3), 1e-9);
  run('@lin'); assert.equal(S.fit, 'LIN');
});

test('pad keys are programmable', { timeout: 120000 }, () => {
  resetAll(); run('g rs f sst sqrt @ncdf g gsb g rs');
  assert.deepEqual(S.prog.map(mnemonic), ['LBL A', 'Φ(x)', 'RTN']);
  run('g rs g sst');                                      // BST to line 002 in program mode
  assert.equal(lcdText().trimEnd(), ' 002-  51,01');
  run('g rs 0 f sqrt'); near(S.x, 0.5);
});

/* ---------- full precision (50 digits) ---------- */
test('40-digit checks against closed forms', { timeout: 120000 }, () => {
  resetAll(); run('1 dot 9 6 @ncdf');            digits(S.x, '0.975002104851779565863415730959162809977500220938');
  resetAll(); run('0 dot 9 7 5 @ninv');          digits(S.x, '1.959963984540054235524594430520551527955550077869');
  resetAll(); run('2 enter 3 @tcdf');            digits(S.x, '0.952267016866645433970218100455093638717330256216');
  resetAll(); run('2 enter 0 dot 9 7 5 @tinv');  digits(S.x, '4.302652729749463852320943892621175008187644875325');
  resetAll(); run('2 enter 3 @ccdf');            digits(S.x, '0.776869839851570171066719529235987478657828370638');
  resetAll(); run('2 enter 0 dot 9 5 @cinv');    digits(S.x, '5.991464547107981986870447152285081551353203245978');
  resetAll(); run('3 enter 2 @pcdf');            digits(S.x, '0.423190081126843515324410533025525101369446533601');
  resetAll(); run('2 enter 2 enter 3 @fcdf');    digits(S.x, '0.75');
  resetAll(); run('2 enter 2 enter 0 dot 9 @finv'); assert.ok(Math.abs(Number(fullStr(S.x)) - 9) < 1e-40);
});
