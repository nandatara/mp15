// Phase 5a-2 tests: differentiation, substitution, Taylor series, orthogonal polynomials.
import test from 'node:test';
// Each test has a 2-minute limit, so a slow test fails with its name instead of hanging the run.
import assert from 'node:assert/strict';
import { S, resetAll } from '../js/core/state.js';
import { keys } from '../js/core/dispatch.js';
import { fullStr, D } from '../js/core/precision.js';
import { parse } from '../js/symbolic/parse.js';
import { simplify } from '../js/symbolic/simplify.js';
import { toText } from '../js/symbolic/print.js';
import { evaluate } from '../js/symbolic/evaluate.js';
import { diff, subst, taylor } from '../js/symbolic/diff.js';
import { install } from '../js/symbolic/compile.js';

const L = { timeout: 120000 };
const P = s => parse(s);
const Dx = (s, n = 1) => toText(diff(P(s), 'x', n));
const Tx = (s, a, n) => toText(taylor(P(s), 'x', P(a), n));

test('derivatives by rule', L, () => {
  resetAll();
  const cases = [
    ['x^3', 1, '3*x^2'], ['x^2*sin(x)', 1, 'x^2*cos(x) + 2*x*sin(x)'], ['ln(x)', 1, '1/x'], ['x^x', 1, '(ln(x) + 1)*x^x'],
    ['atan(x)', 1, '1/(x^2 + 1)'], ['asin(x)', 1, '1/sqrt(1 - x^2)'], ['sin(x)', 2, '-sin(x)'], ['sin(x)', 4, 'sin(x)'],
    ['sqrt(1+x^2)', 1, 'x/sqrt(x^2 + 1)'], ['erf(x)', 1, '2*e^(-x^2)/sqrt(pi)'], ['besselj(0,x)', 1, '-besselj(1, x)'],
    ['x^n', 1, 'n*x^(n - 1)'], ['2^x', 1, '2^x*ln(2)'], ['gamma(x)', 1, 'gamma(x)*psi(x)'], ['1/(1+x)', 3, '-6/(x + 1)^4'],
    ['legendrep(2,x)', 1, '3*x'], ['abs(x)', 1, 'sign(x)'], ['log(x)', 1, '1/(x*ln(10))'], ['x^5', 6, '0'], ['tanh(x)', 1, '1/cosh(x)^2'],
  ];
  for (const [f, n, want] of cases) assert.equal(Dx(f, n), want, `d${n} ${f}`);
  assert.equal(toText(diff(P('a*t^2 + b*t'), 't')), '2*a*t + b');
  assert.throws(() => diff(P('besselj(x, 1)'), 'x'), e => e.sym);
});

test('derivatives agree with a five-point difference at 50 digits (random expressions)', L, () => {
  resetAll();
  let seed = 11; const rnd = n => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed % n; };
  const gen = d => {
    if (d === 0) return ['x', String(rnd(5) + 2), 'x'][rnd(3)];
    const a = gen(d - 1), b = gen(d - 1);
    return [`(${a})+(${b})`, `(${a})*(${b})`, `(${a})/((${b})^2+1)`, `sin(${a})`, `exp(-(${a})^2/4)`, `(${a})^3`, `sqrt((${a})^2+2)`, `atan(${a})`, `ln((${a})^2+1)`, `cosh(${a}/3)`][rnd(10)];
  };
  const x0 = new D('0.43'), h = new D('1e-12');
  for (let k = 0; k < 30; k++) {
    const f = simplify(P(gen(3))), df = diff(f, 'x');
    const F = t => evaluate(f, { x: x0.plus(h.times(t)) });
    const fd = F(-2).minus(F(-1).times(8)).plus(F(1).times(8)).minus(F(2)).div(h.times(12));   // error ~ h⁴f⁽⁵⁾
    const exact = evaluate(df, { x: x0 });
    assert.ok(fd.minus(exact).abs().lte(new D('1e-28').times(D.max(1, exact.abs()))), `${toText(f)}: ${fullStr(exact)} vs ${fullStr(fd)}`);
  }
});

test('Taylor series', L, () => {
  resetAll();
  assert.equal(Tx('exp(x)', '0', 5), '1 + x + x^2/2 + x^3/6 + x^4/24 + x^5/120');
  assert.equal(Tx('sin(x)', '0', 7), 'x - x^3/6 + x^5/120 - x^7/5040');
  assert.equal(Tx('tan(x)', '0', 7), 'x + x^3/3 + 2*x^5/15 + 17*x^7/315');
  assert.equal(Tx('ln(x)', '1', 3), 'x - 1 - (x - 1)^2/2 + (x - 1)^3/3');
  assert.equal(Tx('sqrt(1+x)', '0', 3), '1 + x/2 - x^2/8 + x^3/16');
  assert.equal(Tx('atan(x)', '0', 9), 'x - x^3/3 + x^5/5 - x^7/7 + x^9/9');
  assert.equal(Tx('besselj(0,x)', '0', 6), '1 - x^2/4 + x^4/64 - x^6/2304');          // A&S 9.1.10
  assert.equal(Tx('exp(sin(x))', '0', 6), '1 + x + x^2/2 - x^4/8 - x^5/15 - x^6/240');
  assert.throws(() => taylor(P('sin(x)/x'), 'x', P('0'), 4), e => e.sym);
  // the remainder is O(x^13): check numerically at x = 1/10
  const t = taylor(P('exp(sin(x))'), 'x', P('0'), 12), x = new D('0.1');
  assert.ok(evaluate(t, { x }).minus(evaluate(simplify(P('exp(sin(x))')), { x })).abs().lt('1e-13'));
});

test('substitution and orthogonal polynomials of integer degree', L, () => {
  resetAll();
  assert.equal(toText(subst(P('x^2 + y'), 'x', P('a + 1'))), '(a + 1)^2 + y');
  assert.equal(toText(subst(P('sin(x)'), 'x', P('pi/6'))), '1/2');
  assert.equal(toText(simplify(P('legendrep(5,x)'))), '63*x^5/8 - 35*x^3/4 + 15*x/8');
  assert.equal(toText(simplify(P('chebyshevt(6,x)'))), '32*x^6 - 48*x^4 + 18*x^2 - 1');
  assert.equal(toText(simplify(P('hermiteh(4,x)'))), '16*x^4 - 48*x^2 + 12');
  assert.equal(toText(simplify(P('laguerrel(3,x)'))), '1 - 3*x + 3*x^2/2 - x^3/6');
  assert.equal(toText(simplify(P('legendrep(3, 1/2)'))), '-7/16');
  assert.equal(toText(simplify(P('besselj(-3, x)'))), '-besselj(3, x)');
});

test('a derivative compiled to a program: Brent finds the maximum of x e^(−x)', L, () => {
  resetAll();
  install(diff(P('x*exp(-x)'), 'x'), 'A');                            // (1 − x) e^(−x) = 0 at x = 1
  keys('0 dot 5 enter 2 p:rt.brent sqrt');
  assert.equal(S.error, null);
  assert.ok(new D(fullStr(S.x)).minus(1).abs().lt('1e-45'), fullStr(S.x));
});
