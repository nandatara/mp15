// Phase 7a tests: the plotting logic (no DOM): double-precision compilation, sampling, ticks, numerics overlays.
import test from 'node:test';
// Each test has a 2-minute limit, so a slow test fails with its name instead of hanging the run.
import assert from 'node:assert/strict';
import { S, resetAll } from '../js/core/state.js';
import { D } from '../js/core/precision.js';
import { parse } from '../js/symbolic/parse.js';
import { simplify } from '../js/symbolic/simplify.js';
import { evaluate } from '../js/symbolic/evaluate.js';
import * as P from '../js/plot/core.js';

const L = { timeout: 120000 };
const near = (a, b, tol = 1e-12) => assert.ok(Math.abs(a - b) <= tol * Math.max(1, Math.abs(b)), `${a} vs ${b}`);

test('compiled double functions agree with the exact evaluator', L, () => {
  resetAll();
  for (const s of ['sin(x)^2 + exp(-x/3)', 'sqrt(x^2 + 1)/(1 + x)', 'atan(x) - ln(x^2 + 1)', 'cbrt(x - 2)', 'x^(2/3)', 'erf(x) + gamma(x + 2)', 'besselj(0, x)']) {
    const e = simplify(parse(s)), f = P.compileJS(e);
    for (const x of [-1.7, 0.3, 2.9]) {
      let want; try { want = Number(evaluate(e, { x: new D(x) })); } catch (err) { want = NaN; }
      if (Number.isNaN(want)) assert.ok(Number.isNaN(f({ x })), s); else near(f({ x }), want, 1e-12);
    }
  }
  assert.equal(P.compileJS(simplify(parse('sin(x)'))).slow, false);
  assert.equal(P.compileJS(simplify(parse('gamma(x)'))).slow, true);
});

test('sampling breaks curves at poles; nice ticks; automatic range', L, () => {
  const segs = P.sampleFx(Math.tan, -3, 3, 600, { y0: -5, y1: 5 });
  assert.ok(segs.length >= 3, `tan on [−3, 3] has ${segs.length} pieces`);              // poles at ±π/2
  assert.equal(P.sampleFx(x => Math.sqrt(x), -1, 1, 100).length, 1);                    // undefined part skipped
  const t = P.ticks(0, 1, 5); assert.equal(t.length, 6); near(t[0], 0); near(t[3], 0.6); near(t[5], 1);
  assert.deepEqual(P.ticks(-6.5, 6.5, 8), [-6, -4, -2, 0, 2, 4, 6]);
  assert.equal(P.tickLabel(0.30000000000000004, 0.1), '0.3');
  const [lo, hi] = P.autoRange(P.sampleFx(Math.tan, -1.5, 1.5, 300));
  assert.ok(hi < 1000 && lo > -1000, `robust range ${lo}, ${hi}`);
});

test('numerics drawn on the graph', L, () => {
  const path = P.newtonPath(x => x ** 3 - 2 * x - 5, x => 3 * x * x - 2, 2, 10);
  near(path[path.length - 1].next, 2.0945514815423265, 1e-15);
  const { xs, ws } = P.gaussNodes(5);
  near(ws.reduce((s, w) => s + w, 0), 2, 1e-15);
  near(Math.max(...xs), 0.906179845938664, 1e-14);
  near(P.quadRule(Math.exp, 0, 1, 5, 'gauss').value, Math.E - 1, 1e-12);
  near(P.quadRule(x => x ** 3, 0, 2, 2, 'simpson').value, 4, 1e-14);                  // Simpson is exact for cubics
  near(P.quadRule(x => x, 0, 2, 3, 'trap').value, 2, 1e-14);
  const pts = [[0, 1], [1, 3], [2, 7], [3, 13]];                                       // y = x² + x + 1
  const c = P.lsq(pts, 2); near(c[0], 1); near(c[1], 1); near(c[2], 1);
  near(P.interpFn(pts)(1.5), 4.75); near(P.splineFn(pts)(1), 3);
  resetAll(); S.data = pts.map(([x, y]) => [new D(x), new D(y)]);
  assert.deepEqual(P.dataPoints(), pts);
});
