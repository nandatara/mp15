// Phase 5a-3 tests: factoring over ℚ, cancel, partial fractions, exact solving, linear systems, i.
import test from 'node:test';
// Each test has a 2-minute limit, so a slow test fails with its name instead of hanging the run.
import assert from 'node:assert/strict';
import { resetAll } from '../js/core/state.js';
import { D } from '../js/core/precision.js';
import * as Cx from '../js/functions/complex.js';
import { parse } from '../js/symbolic/parse.js';
import { simplify, expand } from '../js/symbolic/simplify.js';
import { toText, toTeX } from '../js/symbolic/print.js';
import { key } from '../js/symbolic/expr.js';
import { factor, cancel, apart } from '../js/symbolic/poly.js';
import { solve, solveLinear, evalC } from '../js/symbolic/solve.js';

const L = { timeout: 120000 };
const P = s => parse(s);
const same = (a, b) => assert.equal(key(expand(a)), key(expand(b)), `${toText(a)} ≠ ${toText(b)}`);

test('factoring over the rationals', L, () => {
  resetAll();
  const cases = {
    'x^2 - 1': '(x - 1)*(x + 1)', 'x^3 - 6x^2 + 11x - 6': '(x - 1)*(x - 2)*(x - 3)', '2x^2 + 3x + 1': '(x + 1)*(2*x + 1)',
    'x^4 + 4': '(x^2 - 2*x + 2)*(x^2 + 2*x + 2)', 'x^4 + x^2 + 1': '(x^2 - x + 1)*(x^2 + x + 1)',
    'x^5 - x^4 - x + 1': '(x - 1)^2*(x + 1)*(x^2 + 1)', 'x^8 - 1': '(x - 1)*(x + 1)*(x^2 + 1)*(x^4 + 1)',
    'x^12 - 1': '(x - 1)*(x + 1)*(x^2 - x + 1)*(x^2 + 1)*(x^2 + x + 1)*(x^4 - x^2 + 1)',
    'x^2 - y^2': '(x - y)*(x + y)', 'x^3 + y^3': '(x + y)*(x^2 - x*y + y^2)', '6x^2 - 5x*y + y^2': '(2*x - y)*(3*x - y)',
    'x^2/2 - 1/8': '(2*x - 1)*(2*x + 1)/8', '(x^2-1)/(x^2+2x+1)': '(x - 1)/(x + 1)',
  };
  for (const [a, b] of Object.entries(cases)) assert.equal(toText(factor(P(a))), b, a);
  // random products of small factors: the factorization must multiply back and find every factor
  let seed = 3; const rnd = n => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed % n; };
  const pool = ['x - 2', '2*x + 3', 'x^2 + 1', 'x^2 - 3', 'x^2 + x + 1', '3*x^2 - x + 5', 'x^3 - 2', 'x^4 + x + 1', 'x - 1'];
  for (let k = 0; k < 12; k++) {
    const fs = Array.from({ length: 2 + rnd(3) }, () => pool[rnd(pool.length)]);
    const prod = P(fs.map(f => `(${f})`).join('*')), f = factor(expand(prod));
    same(f, prod);
    const one = g => (g.k === 'pow' ? Number(g.e.q.n) : g.k === 'num' ? 0 : 1);
    const count = f.k === 'mul' ? f.a.reduce((s, g) => s + one(g), 0) : one(f);
    assert.equal(count, fs.length, `${fs.join(' · ')} → ${toText(f)}`);
  }
});

test('cancel and partial fractions', L, () => {
  resetAll();
  assert.equal(toText(cancel(P('(x^2-1)/(x+1)'))), 'x - 1');
  assert.equal(toText(cancel(P('1/x + 1/(x+1)'))), '(2*x + 1)/(x^2 + x)');
  const cases = {
    '1/(x^2-1)': '1/(2*(x - 1)) - 1/(2*(x + 1))',
    '(x^3+1)/(x^2-3x+2)': 'x + 3 - 2/(x - 1) + 9/(x - 2)',
    '1/(x*(x+1)^2)': '1/x - 1/(x + 1)^2 - 1/(x + 1)',
    '1/(x^3+1)': '1/(3*(x + 1)) - (x - 2)/(3*(x^2 - x + 1))',
    '(2x+3)/((x-1)^2*(x^2+1))': '5/(2*(x - 1)^2) - 3/(2*(x - 1)) + (3*x - 2)/(2*(x^2 + 1))',
  };
  for (const [a, b] of Object.entries(cases)) {
    const r = apart(P(a));
    assert.equal(toText(r), b, a);
    assert.equal(key(cancel(r)), key(cancel(P(a))), `apart ${a} recombines`);
  }
});

test('exact roots, checked by substitution at 50 digits', L, () => {
  resetAll();
  const check = (poly, n) => {
    const r = solve(P(poly));
    const count = r.roots.reduce((s, o) => s + o.mult, 0);
    assert.equal(count, n, `${poly}: ${count} roots`);
    const p = simplify(P(poly));
    for (const o of r.roots) {
      const z = o.root ? evalC(o.root) : o.value;
      const val = evalPolyAt(p, z);
      assert.ok(Cx.abs(val).lt('1e-40'), `${poly} at ${o.root ? toText(o.root) : z.re}: |p| = ${Cx.abs(val)}`);
    }
    return r;
  };
  const evalPolyAt = (p, z) => {
    const go = y => {
      if (y.k === 'sym') return z;
      if (y.k === 'num') return Cx.C(y.q.toDecimal(D));
      if (y.k === 'add') return y.a.reduce((s, t) => Cx.add(s, go(t)), Cx.C(0));
      if (y.k === 'mul') return y.a.reduce((s, t) => Cx.mul(s, go(t)), Cx.C(1));
      if (y.k === 'pow') { let r = Cx.C(1); for (let k = 0n; k < y.e.q.n; k++) r = Cx.mul(r, go(y.b)); return r; }
    };
    return go(expand(p));
  };
  assert.deepEqual(solve(P('x^2 - 2')).roots.map(o => toText(o.root)), ['sqrt(2)', '-sqrt(2)']);
  assert.deepEqual(solve(P('x^2 + 1')).roots.map(o => toText(o.root)), ['i', '-i']);
  check('x^2 + x + 1', 2); check('x^3 - 2', 3);
  const casus = check('x^3 - 3x + 1', 3);                              // three real roots: trigonometric form
  assert.deepEqual(casus.roots.map(o => toText(o.root)), ['2*cos(2*pi/9)', '2*cos(4*pi/9)', '2*cos(10*pi/9)']);
  check('x^3 - 2x - 5', 3);                                           // Cardano
  check('x^4 - 5x^2 + 6', 4); check('x^4 + x + 1', 4); check('x^4 - 2x^3 + x - 3', 4); check('x^4 + 1', 4);   // Ferrari, biquadratic
  check('3x^4 - 7x^3 + 2x - 11', 4);
  const r = check('(x-1)^2*(x+2)', 3); assert.equal(r.roots[0].mult, 2);
  check('x^5 - x - 1', 5);                                            // no formula: numeric at P digits
  assert.deepEqual(solve(P('1/x - 2')).roots.map(o => toText(o.root)), ['1/2']);
});

test('linear systems with exact fractions', L, () => {
  resetAll();
  const S = eqs => { const r = solveLinear(eqs.map(P)); return r.none ? 'none' : r.sol.map(([v, e]) => `${v} = ${toText(e)}`).join(', '); };
  assert.equal(S(['x + y - 3', 'x - y - 1']), 'x = 2, y = 1');
  assert.equal(S(['2x + y - z - 8', '-3x - y + 2z + 11', '-2x + y + 2z + 3']), 'x = 2, y = 3, z = -1');
  assert.equal(S(['x/3 + y/7 - 1', 'x - y']), 'x = 21/10, y = 21/10');
  assert.equal(S(['x + y + z - 1', 'x - y - 3']), 'x = 2 - z/2, y = -z/2 - 1');
  assert.equal(S(['x + y - 1', 'x + y - 2']), 'none');
  assert.throws(() => solveLinear([P('x*y - 1')]), e => e.sym);
});

test('the imaginary unit', L, () => {
  resetAll();
  const T = s => toText(simplify(P(s)));
  assert.equal(T('i^2'), '-1'); assert.equal(T('i^7'), '-i'); assert.equal(T('sqrt(-4)'), '2*i'); assert.equal(T('sqrt(-12)'), '2*sqrt(3)*i');
  assert.equal(toText(expand(P('(1+i)^2'))), '2*i');
  assert.equal(toText(expand(P('(2+3i)*(2-3i)'))), '13');
  assert.equal(toTeX(simplify(P('sqrt(-3)'))), '\\sqrt{3}\\,i');
});
