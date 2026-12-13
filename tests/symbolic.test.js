// Phase 5a-1 tests: the symbolic engine (parse, simplify, expand, collect, print, evaluate, compile).
import test from 'node:test';
// Each test has a 2-minute limit, so a slow test fails with its name instead of hanging the run.
import assert from 'node:assert/strict';
import { S, resetAll } from '../js/core/state.js';
import { keys } from '../js/core/dispatch.js';
import { fullStr, D } from '../js/core/precision.js';
import { parse } from '../js/symbolic/parse.js';
import { simplify, expand, collect } from '../js/symbolic/simplify.js';
import { toText, toTeX } from '../js/symbolic/print.js';
import { evaluate } from '../js/symbolic/evaluate.js';
import { install, programKeys } from '../js/symbolic/compile.js';
import { callFn } from '../js/programming/runner.js';

const L = { timeout: 120000 };
const T = s => toText(simplify(parse(s)));
const close = (a, b, tol = '1e-45') => assert.ok(new D(a).minus(b).abs().lte(new D(tol).times(D.max(1, new D(b).abs()))), `${fullStr(a)} vs ${b}`);

test('simplify: like terms, powers, exact radicals and values', L, () => {
  resetAll();
  const cases = {
    'x + x': '2*x', 'x*x^2': 'x^3', '2*3 + x - x': '6', 'x - (x+1)': '-1', '2(x+1)': '2*x + 2',
    'sqrt(8)': '2*sqrt(2)', '12^(1/2)': '2*sqrt(3)', '8^(1/3)': '2', '(-8)^(1/3)': '-2', '2^(-1/2)': 'sqrt(2)/2',
    'sqrt(2)*sqrt(2)': '2', '(x^2)^3': 'x^6', '(2x)^3': '8*x^3', 'x^(1/2)*x^(1/3)': 'x^(5/6)', 'x/x': '1',
    '1/2+1/3': '5/6', '0.25*x': 'x/4', 'a/b/c': 'a/(b*c)', '1/(x+1) + 1/(x+1)': '2/(x + 1)',
    'sin(pi/6)': '1/2', 'cos(5pi/4)': '-sqrt(2)/2', 'tan(pi/3)': 'sqrt(3)', 'sin(-x)': '-sin(x)', 'cos(-x)': 'cos(x)',
    'exp(ln(x))': 'x', 'exp(2*ln(x))': 'x^2', 'ln(e^3)': '3', 'e^x*e^(-x)': '1', 'log(1000)': '3', 'log(1/100)': '-2',
    'gamma(5)': '24', '3!': '6', 'gamma(1/2)': 'sqrt(pi)', 'gamma(5/2)': '3*sqrt(pi)/4',
    'zeta(2)': 'pi^2/6', 'zeta(4)': 'pi^4/90', 'zeta(-1)': '-1/12', 'zeta(0)': '-1/2', 'atan(1)': 'pi/4', 'asin(1/2)': 'pi/6',
    '2x+3y-x': 'x + 3*y', 'x^2*sin(x)/(1+x)': 'x^2*sin(x)/(x + 1)', '-x^2': '-x^2', 'x²·π': 'pi*x^2',
  };
  for (const [a, b] of Object.entries(cases)) assert.equal(T(a), b, a);
});

test('expand and collect', L, () => {
  const E = s => toText(expand(parse(s)));
  assert.equal(E('(x+1)^5'), 'x^5 + 5*x^4 + 10*x^3 + 10*x^2 + 5*x + 1');
  assert.equal(E('(a+b)*(a-b)'), 'a^2 - b^2');
  assert.equal(E('(x+y)^3'), 'x^3 + 3*x^2*y + 3*x*y^2 + y^3');
  assert.equal(E('(sqrt(2)+1)^2'), '2*sqrt(2) + 3');
  assert.equal(E('(x-1)^10 - (1-x)^10'), '0');
  const c30 = expand(parse('(x+1)^30'));                                   // binomial coefficients exactly
  assert.ok(toText(c30).includes('155117520*x^15'));
  assert.equal(toText(collect(parse('a*x + b*x + x^2 + a*x^2 + 3'), 'x')), '(a + 1)*x^2 + (a + b)*x + 3');
});

test('text round-trips, and LaTeX', L, () => {
  for (const s of ['x^2*sin(x)/(x + 1)', '-3*x^2/4 + sin(x)/2', 'e^(-x^2)', 'besselj(0, x)^2', 'sqrt(x^2 + 1)', 'x^(2/3) - cbrt(x)', '(a + b)^(-2)', '2^x*10^(-x)'])
    assert.equal(T(T(s)), T(s), s);
  const X = s => toTeX(simplify(parse(s)));
  assert.equal(X('x^2/(1+x)'), '\\frac{{x}^{2}}{x + 1}');
  assert.equal(X('sqrt(2)*x'), '\\sqrt{2}\\,x');
  assert.equal(X('besselj(0, x)'), 'J_{0}\\left(x\\right)');
  assert.equal(X('abs(x1)'), '\\left|x_{1}\\right|');
  assert.equal(X('-3/4'), '-\\frac{3}{4}');
});

test('parser errors are reported, not thrown as crashes', L, () => {
  for (const s of ['', 'x +', 'sin(x', 'foo[x]', 'sin(x, y)', '2 $ 3']) assert.throws(() => parse(s), e => e.sym, s);
});

test('compiled programs work with Brent and ∫', L, () => {
  resetAll();
  install(simplify(parse('x^3 - 2x - 5')), 'A');                     // Wallis's equation, typed instead of keyed
  keys('2 enter 3 p:rt.brent sqrt');
  assert.equal(S.error, null);
  assert.equal(fullStr(S.x).slice(0, 46), '2.09455148154232659148238654057930296385730610');
  resetAll();
  install(simplify(parse('exp(-x^2)')), 'B');                         // ∫₀¹ e^(−x²) dx = (√π/2) erf 1
  keys('0 enter 1 f mul exp');
  assert.equal(S.error, null);
  close(S.x, evaluate(simplify(parse('sqrt(pi)/2*erf(1)'))), '1e-30');
  install(simplify(parse('x^2 + 1')), 'B');                           // rewriting the same label replaces the program
  assert.equal(S.prog.filter(i => i.op === 'f:sst').length, 1);
});

test('compiled code agrees with the evaluator (random expressions, register spills)', L, () => {
  resetAll();
  let seed = 7; const rnd = n => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed % n; };
  const gen = d => {
    if (d === 0) return ['x', String(rnd(9) + 1), 'pi', 'x'][rnd(4)];
    const a = gen(d - 1), b = gen(d - 1);
    return [`(${a})+(${b})`, `(${a})*(${b})`, `(${a})-(${b})`, `(${a})/((${b})^2+1)`, `sin(${a})`, `exp(-(${a})^2)`, `(${a})^${rnd(3) + 2}`, `sqrt((${a})^2+3)`, `atan(${a})`][rnd(9)];
  };
  const x = new D('0.37');
  for (let k = 0; k < 40; k++) {
    const e = simplify(parse(gen(3 + rnd(2))));
    if (e.k === 'num') continue;
    install(e, 'C');
    close(callFn('C', x), evaluate(e, { x }), '1e-40');
  }
  // two four-level halves: needs a scratch register
  const deep = simplify(parse('((x+1)*(x+2) + (x+3)*(x+4)) * ((x+5)*(x+6) + (x+7)*(x+8))'));
  assert.ok(programKeys(deep, 'D').scratch.length > 0);
  install(deep, 'D');
  close(callFn('D', x), evaluate(deep, { x }), '1e-45');
  close(callFn('D', new D(1)), '2964', '1e-45');                       // (2·3 + 4·5)(6·7 + 8·9) = 26 · 114
});

test('evaluation at 50 digits', L, () => {
  resetAll();
  const V = s => evaluate(simplify(parse(s)));
  close(V('exp(pi*sqrt(163))'), '262537412640768743.99999999999925007259719818568887935385633733699086');
  close(V('sin(1)^2 + cos(1)^2'), 1);
  close(V('gamma(1/3)*gamma(2/3)'), V('2pi/sqrt(3)'));
  close(V('4*atan(1/5) - atan(1/239)'), V('pi/4'));                    // Machin
});
