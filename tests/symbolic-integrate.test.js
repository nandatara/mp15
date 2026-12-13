// Phase 5b tests: symbolic integration (each antiderivative is also verified inside integrate() by
// differentiating it and comparing with the integrand at several points).
import test from 'node:test';
// Each test has a 2-minute limit, so a slow test fails with its name instead of hanging the run.
import assert from 'node:assert/strict';
import { resetAll } from '../js/core/state.js';
import { D } from '../js/core/precision.js';
import { parse } from '../js/symbolic/parse.js';
import { simplify } from '../js/symbolic/simplify.js';
import { toText } from '../js/symbolic/print.js';
import { evaluate } from '../js/symbolic/evaluate.js';
import { integrate, definite } from '../js/symbolic/integrate.js';

const L = { timeout: 120000 };
const I = s => toText(integrate(parse(s), 'x').F);

test('table forms, rational functions and substitutions', L, () => {
  resetAll();
  const cases = {
    'x^3': 'x^4/4', '1/x': 'ln(abs(x))', 'sqrt(x)': '2*x^(3/2)/3', 'exp(x)': 'e^x', '2^x': '2^x/ln(2)', 'tan(x)': '-ln(abs(cos(x)))',
    'ln(x)': 'x*ln(x) - x', 'atan(x)': 'x*atan(x) - ln(x^2 + 1)/2', 'asin(x)': 'x*asin(x) + sqrt(1 - x^2)',
    'cos(3x+1)': 'sin(3*x + 1)/3', 'exp(2x+1)': 'e^(2*x + 1)/2', '1/(3x-2)': 'ln(abs(3*x - 2))/3',
    '1/(1+x^2)': 'atan(x)', '1/(x^2+1)^2': 'atan(x)/2 + x/(2*(x^2 + 1))', 'x/(x^2+1)': 'ln(x^2 + 1)/2',
    '(x+1)/(x^2+x+1)': 'sqrt(3)*atan(sqrt(3)*(2*x + 1)/3)/3 + ln(x^2 + x + 1)/2',
    '1/(x^2-2)': 'sqrt(2)*ln(abs((x - sqrt(2))/(x + sqrt(2))))/4',
    'x*exp(x^2)': 'e^(x^2)/2', 'ln(x)/x': 'ln(x)^2/2', 'cos(x)/(1+sin(x)^2)': 'atan(sin(x))', 'sin(sqrt(x))/sqrt(x)': '-2*cos(sqrt(x))',
  };
  for (const [f, F] of Object.entries(cases)) assert.equal(I(f), F, `∫ ${f}`);
});

test('trigonometric powers, parts, radicals, special functions, Weierstrass', L, () => {
  resetAll();
  const cases = {
    'sin(x)^2': 'x/2 - cos(x)*sin(x)/2', 'sin(x)^2*cos(x)^3': 'sin(x)^3/3 - sin(x)^5/5', 'tan(x)^3': 'tan(x)^2/2 + ln(abs(cos(x)))',
    'exp(x)*sin(x)': '(sin(x) - cos(x))*e^x/2', 'exp(2x)*cos(3x)': '(2*cos(3*x) + 3*sin(3*x))*e^(2*x)/13',
    'x*exp(x)': 'e^x*x - e^x', 'x^2*sin(x)': '2*cos(x) + 2*x*sin(x) - x^2*cos(x)', 'x*ln(x)': 'x^2*ln(x)/2 - x^2/4',
    'ln(x)^2': 'x*ln(x)^2 - 2*x*ln(x) + 2*x', 'x*cosh(x)': 'x*sinh(x) - cosh(x)',
    'sqrt(1-x^2)': 'sqrt(1 - x^2)*x/2 + asin(x)/2', '1/sqrt(x^2+1)': 'asinh(x)', '1/(x^2+4)^(3/2)': 'x/(4*sqrt(x^2 + 4))',
    'exp(-x^2)': 'sqrt(pi)*erf(x)/2', 'exp(-x^2+2x)': 'e*sqrt(pi)*erf(x - 1)/2',
    'sin(x)/x': 'si(x)', 'cos(2x)/x': 'ci(2*x)', 'exp(x)/x': 'ei(x)', '1/ln(x)': 'ei(ln(x))',
    '1/(2+cos(x))': '2*sqrt(3)*atan(sqrt(3)*tan(x/2)/3)/3',
  };
  for (const [f, F] of Object.entries(cases)) assert.equal(I(f), F, `∫ ${f}`);
  // these need more than the methods here: a clear refusal, not a wrong answer
  for (const f of ['x^x', 'exp(x^2)', 'sin(x)/(x^2+1)']) assert.throws(() => integrate(parse(f), 'x'), e => e.sym, f);
});

test('many more integrands survive the derivative check', L, () => {
  resetAll();
  const list = ['x^5 - 3x^2 + 7', '(2x+1)^5', '1/x^2', '(2x+3)/((x-1)^2*(x^2+1))', 'x^2/(x^3+1)', 'cos(x)^4', 'sin(x)^3', 'sin(x)^2*cos(x)^2',
    '1/cos(x)^2', 'sqrt(x^2+1)', 'x/sqrt(x^2+4)', '1/sqrt(x^2+2x+5)', 'sin(x)*cos(x)', 'exp(x)/(1+exp(x))', 'x^3*exp(-x)', 'x^2*atan(x)',
    '1/(1+sin(x)+cos(x))', 'x*sin(2x+1)', 'sinh(3x)', 'x^2*exp(3x)', '(x^2+1)/(x^4-1)', '1/(x*(x+1)^2)', 'x/(x^2-5x+6)', '1/cos(2x)^2'];
  for (const f of list) assert.doesNotThrow(() => integrate(parse(f), 'x'), f);
});

test('definite integrals: exact values agree with tanh–sinh quadrature', L, () => {
  resetAll();
  const V = s => evaluate(simplify(parse(s)));
  const cases = [
    ['exp(-x^2)', '0', '1', 'sqrt(pi)*erf(1)/2'], ['1/(1+x^2)', '0', '1', 'pi/4'], ['x*sin(x)', '0', 'pi', 'pi'],
    ['1/x', '1', 'e', '1'], ['sqrt(1-x^2)', '-1', '1', 'pi/2'], ['x^2*exp(-x)', '0', '1', '2 - 5/e'],
    ['ln(x)', '0', '1', null],                                              // F(0) is not defined: quadrature alone
  ];
  for (const [f, a, b, want] of cases) {
    const r = definite(parse(f), 'x', parse(a), parse(b));
    if (want) {
      assert.ok(r.agree, `${f} on [${a}, ${b}]`);
      assert.ok(r.value.minus(V(want)).abs().lt('1e-45'), `${f}: ${r.value} vs ${want}`);
    } else assert.ok(r.quad.plus(1).abs().lt('1e-40'), `∫₀¹ ln x = −1, got ${r.quad}`);
  }
  // divergent: F(1) − F(−1) = −2 would be wrong, so no exact value is given
  const bad = definite(parse('1/x^2'), 'x', parse('-1'), parse('1'));
  assert.equal(bad.agree, false); assert.equal(bad.exact, null);
});
