// Phase 6b tests: the Number theory pad (exact integer arithmetic on the stack).
import test from 'node:test';
// Each test has a 2-minute limit, so a slow test fails with its name instead of hanging the run.
import assert from 'node:assert/strict';
import { S, resetAll } from '../js/core/state.js';
import { keys } from '../js/core/dispatch.js';
import { fullStr, D } from '../js/core/precision.js';

const L = { timeout: 120000 };
const num = n => String(n).replace('-', '').split('').map(c => (c === '.' ? 'dot' : c)).join(' ') + (String(n).startsWith('-') ? ' chs' : '');
const run = seq => keys(seq.replace(/@(\w+)/g, (_, id) => 'p:nt.' + id).replace(/#(-?[\d.]+)/g, (_, n) => num(n)));
const X = () => fullStr(S.x), Y = () => fullStr(S.y), Z = () => fullStr(S.z);
const one = (seq, want) => { resetAll(); run(seq); assert.equal(S.error, null, seq); assert.equal(X(), String(want), seq); };

test('extended Euclid, primality, next/previous prime, π(x), pₙ', L, () => {
  resetAll(); run('#240 enter #46 @eg'); assert.deepEqual([X(), Y(), Z()], ['2', '-9', '47']);    // 240·(−9) + 46·47 = 2
  one('#2305843009213693951 @pr', 1);                                   // 2⁶¹ − 1
  one('#561 @pr', 0);                                                   // Carmichael number
  one('#618970019642690137449562111 @pr', 1);                           // 2⁸⁹ − 1, probable prime above 3.3·10²⁴
  one('#1000000000000 @np', '1000000000039');
  one('#100 @pp', 97);
  one('#1000000 @pi', 78498);
  one('#10000 @pn', 104729);
});

test('factorization: trial division and Pollard–Brent ρ', L, () => {
  resetAll(); run('#600851475143 @fa');
  assert.equal(Y(), '4');                                              // four distinct primes (Project Euler 3); X = matrix
  assert.deepEqual(S.M.C.v.map(fullStr), ['71', '1', '839', '1', '1471', '1', '6857', '1']);
  resetAll(); run('#18446744073709551617 @fa');                         // F₆ = 2⁶⁴ + 1 (Landry 1880)
  assert.deepEqual(S.M.C.v.map(fullStr), ['274177', '1', '67280421310721', '1']);
  resetAll(); run('#998244359987710471 @fa');                           // product of two 10-digit primes
  assert.deepEqual(S.M.C.v.map(fullStr), ['998244353', '1', '1000000007', '1']);
  resetAll(); run('#360 @fa'); assert.deepEqual(S.M.C.v.map(fullStr), ['2', '3', '3', '2', '5', '1']); assert.equal(Y(), '3');
  resetAll(); run('#28 @dv'); assert.deepEqual(S.M.C.v.map(fullStr), ['1', '2', '4', '7', '14', '28']);
});

test('arithmetic functions', L, () => {
  one('#36 @phi', 12); one('#28 @sig', 56); one('#360 @tau', 24); one('#30 @mu', -1); one('#12 @mu', 0); one('#561 @lam', 80); one('#360 @om', 3);
});

test('modular arithmetic', L, () => {
  one('#3 enter #11 @inv', 4);
  one('#2 enter #1000000000000000000 enter #1000000007 @pm', '719476260');
  resetAll(); S.M.A = { r: 3, c: 2, v: [2, 3, 3, 5, 2, 7].map(v => new D(v)) };        // Sun Zi: x ≡ 2 (3), 3 (5), 2 (7)
  run('rcl chs sqrt @crt'); assert.deepEqual([X(), Y()], ['23', '105']);
  one('#1001 enter #9907 @jac', -1);
  one('#2 enter #7 @ord', 3);
  one('#23 @prt', 5);
  one('#10 enter #13 @sq', 6);
  one('#2 enter #9 enter #11 @dl', 6);
  resetAll(); run('#2 enter #4 @inv'); assert.equal(S.error, 0);       // no inverse: gcd ≠ 1
});

test('sequences, continued fractions, Pell', L, () => {
  one('#100 @fib', '354224848179261915075');
  one('#100 @part', 190569292);
  resetAll(); run('g eex #5 @cf');                                      // π = [3; 7, 15, 1, 292]
  assert.deepEqual(S.M.C.v.filter((_, i) => i % 3 === 0).map(fullStr), ['3', '7', '15', '1', '292']);
  assert.deepEqual([fullStr(S.M.C.v[3 * 3 + 1]), fullStr(S.M.C.v[3 * 3 + 2])], ['355', '113']);
  resetAll(); run('g eex #1000 @br'); assert.deepEqual([X(), Y()], ['355', '113']);
  resetAll(); run('#61 @pell'); assert.deepEqual([X(), Y()], ['1766319049', '226153980']);   // Fermat's challenge
  resetAll(); run('#2 @pell'); assert.deepEqual([X(), Y()], ['3', '2']);
  resetAll(); run('#2 dot 5 @phi'); assert.equal(S.error, 0);           // integers only
});
