// Engine tests. Run with:  npm install  then  npm test
// They drive the calculator through keystrokes, exactly as a user would, with no browser needed.
import test from 'node:test';
// Each test has a 2-minute limit, so a slow test fails with its name instead of hanging the run.
import assert from 'node:assert/strict';
import { S, resetAll } from '../js/core/state.js';
import { keys } from '../js/core/dispatch.js';
import { setPrecision } from '../js/core/state.js';
import { fullStr } from '../js/core/precision.js';
import { lcdText } from '../js/ui/display.js';

const X = () => fullStr(S.x);
const fresh = () => { resetAll(); };

test('RPN arithmetic and stack lift', { timeout: 120000 }, () => {
  fresh(); keys('2 enter 3 add'); assert.equal(X(), '5');
  fresh(); keys('1 2 dot 5 enter 4 mul'); assert.equal(X(), '50');
  fresh(); keys('3 enter enter mul'); assert.equal(X(), '9');           // ENTER disables lift
  fresh(); keys('5 enter 2 sub g enter'); assert.equal(X(), '2');       // LSTx
});

test('display formats like the 15C', { timeout: 120000 }, () => {
  fresh(); keys('2 enter 3 add'); assert.equal(lcdText().trimEnd(), ' 5.0000');
  fresh(); keys('f 7 2 1 enter 3 div'); assert.equal(lcdText().trimEnd(), ' 0.33');
  fresh(); keys('f 9 3 1 2 3 4 5 enter'); assert.equal(lcdText().trimEnd(), ' 12.35    03');
  fresh(); keys('1 chs sqrt'); assert.equal(lcdText().trimEnd(), '  Error 0');
});

test('trig is exact at special angles (DEG)', { timeout: 120000 }, () => {
  fresh(); keys('3 0 sin'); assert.equal(X(), '0.5');
  fresh(); keys('1 8 0 sin'); assert.equal(X(), '0');
  fresh(); keys('4 5 tan'); assert.equal(X(), '1');
});

test('multiprecision: π and √2 at 50 digits', { timeout: 120000 }, () => {
  fresh(); keys('g eex');
  assert.equal(X(), '3.1415926535897932384626433832795028841971693993751');
  fresh(); keys('2 sqrt');
  assert.equal(X(), '1.4142135623730950488016887242096980785696718753769');
});

test('precision can be raised to 100 digits', { timeout: 120000 }, () => {
  fresh(); setPrecision(100); keys('h eex');                          // the constant e
  assert.ok(X().startsWith('2.71828182845904523536028747135266249775724709369995957496696762772407663035'));
  assert.ok(X().length >= 95);
});

test('special functions', { timeout: 120000 }, () => {
  fresh(); keys('5 f 0'); assert.equal(X(), '120');                     // 5!
  fresh(); keys('2 5 f 0'); assert.equal(X(), '15511210043330985984000000');
  fresh(); keys('0 dot 5 h sin'); keys('g sqrt');                       // Γ(½)² = π
  assert.equal(X().slice(0, 40), '3.14159265358979323846264338327950288419');
  fresh(); keys('1 h tan'); assert.equal(X().slice(0, 22), '0.84270079294971486934'); // erf 1
});

test('registers and statistics', { timeout: 120000 }, () => {
  fresh(); keys('1 0 sto 3 g bsp rcl 3 rcl add 3'); assert.equal(X(), '20');
  fresh(); keys('f gsb 1 enter 2 sig 2 enter 4 sig 3 enter 6 sig');
  keys('f sig'); assert.equal(X(), '0');                                 // intercept
  keys('xy'); assert.equal(X(), '0.5');                                  // slope
  keys('g 0'); assert.equal(X(), '4');                                   // x̄
});
