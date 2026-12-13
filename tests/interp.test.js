// Phase 6a tests: difference tables, classical interpolation formulas and their derivatives,
// Neville, interpolating-polynomial coefficients, Hermite interpolation.
import test from 'node:test';
// Each test has a 2-minute limit, so a slow test fails with its name instead of hanging the run.
import assert from 'node:assert/strict';
import { S, resetAll } from '../js/core/state.js';
import { keys } from '../js/core/dispatch.js';
import { fullStr, D } from '../js/core/precision.js';

const L = { timeout: 120000 };
const num = n => String(n).replace('-', '').split('').map(c => (c === '.' ? 'dot' : c)).join(' ') + (String(n).startsWith('-') ? ' chs' : '');
const run = seq => keys(seq.replace(/@(\w+)/g, (_, id) => 'p:ip.' + id).replace(/#(-?[\d.]+)/g, (_, n) => num(n)));
const close = (a, b, tol = '1e-45') => assert.ok(new D(fullStr(a)).minus(b).abs().lte(tol), `${fullStr(a)} vs ${b}`);
const f4 = x => x ** 4 - 3 * x + 2;                         // test polynomial; degree 4
function polyData() { resetAll(); for (let x = 1; x <= 7; x++) run(`#${f4(x)} enter #${x} sig`); }
const exact = x => new D(x).pow(4).minus(new D(x).times(3)).plus(2);
const exactD = x => new D(x).pow(3).times(4).minus(3);

test('classical formulas reproduce a quartic exactly, and report the degree used', L, () => {
  // Newton forward/backward work anywhere; the central formulas need points on both sides of x
  for (const [k, xs] of [['nf', ['3.4', '1.25', '6.8']], ['nb', ['3.4', '1.25', '6.8']], ['gf', ['3.4', '4.5']], ['gb', ['3.4', '4.5']], ['st', ['3.4', '4.5']], ['be', ['3.4', '4.5']]]) {
    for (const x of xs) {
      polyData(); run(`#${x} enter #-1 @${k}`);
      assert.equal(S.error, null, `${k} at ${x}`);
      close(S.x, exact(x));
      assert.ok(Number(fullStr(S.y)) >= 4, `${k} degree ${fullStr(S.y)}`);
    }
  }
  polyData(); run('#1.25 enter #-1 @st'); assert.equal(fullStr(S.y), '0');   // at the end of the table Stirling has no room: degree 0
});

test('truncation: degree 1 is linear interpolation, and the error falls with k', L, () => {
  polyData(); run('#1.5 enter #1 @nf'); close(S.x, (f4(1) + f4(2)) / 2); assert.equal(fullStr(S.y), '1');
  const errs = [1, 2, 3].map(k => { polyData(); run(`#3.4 enter #${k} @st`); return new D(fullStr(S.x)).minus(exact('3.4')).abs(); });
  assert.ok(errs[0].gt(errs[1]) || errs[1].gt(errs[2]), errs.map(String).join(' '));
});

test('derivatives from the difference formulas', L, () => {
  for (const k of ['df', 'db', 'ds', 'dbe']) {
    polyData(); run(`#3.4 enter #-1 @${k}`);
    assert.equal(S.error, null, k);
    close(S.x, exactD('3.4'), '1e-44');
  }
});

test('difference and divided-difference tables', L, () => {
  polyData(); run('@dt');
  const m = S.M.C;                                            // rows x, y, Δ, Δ², Δ³, Δ⁴, Δ⁵, Δ⁶
  assert.equal(m.r, 7); assert.equal(m.c, 8);
  assert.equal(fullStr(m.v[0 * 8 + 5]), '24'); assert.equal(fullStr(m.v[1 * 8 + 5]), '24'); assert.equal(fullStr(m.v[0 * 8 + 6]), '0');
  resetAll(); for (const x of [0, 1, 3, 4]) run(`#${x ** 3} enter #${x} sig`);   // unequal spacing, y = x³
  run('@dd');
  assert.equal(fullStr(S.M.C.v[4]), '1');                     // f[x₀,x₁,x₂,x₃] = leading coefficient
  run('#2 enter #1 @nf'); assert.equal(S.error, 2);           // forward differences need equal spacing
});

test('Neville and polynomial coefficients', L, () => {
  polyData(); run('#2.7 @nv'); close(S.x, exact('2.7')); assert.ok(new D(fullStr(S.y)).lt('1e-40'));
  polyData(); run('@pc');
  assert.deepEqual(S.M.C.v.map(v => Number(fullStr(v))), [2, -3, 0, 0, 1, 0, 0]);
  assert.equal(fullStr(S.y), '6');
});

test('Hermite interpolation', L, () => {
  resetAll();
  S.M.A = { r: 2, c: 4, v: [0, 0, 0, 0, 1, 1, 5, 20].map(v => new D(v)) };   // x⁵: f, f′, f″ at 0 and 1 → exactly x⁵
  run('rcl chs sqrt @hc');
  assert.deepEqual(S.M.C.v.map(v => Number(fullStr(v))), [0, 0, 0, 0, 0, 1]);
  resetAll();
  const xs = ['0', '0.5', '1'];
  S.M.A = { r: 3, c: 3, v: xs.flatMap(x => [new D(x), D.sin(new D(x)), D.cos(new D(x))]) };   // sin with its derivative at 3 nodes
  run('rcl chs sqrt #0.3 @h');
  assert.ok(new D(fullStr(S.x)).minus(D.sin(new D('0.3'))).abs().lt('3e-6'));          // bound: f⁽⁶⁾/6!·Π(x − xᵢ)² ≈ 2.5e-6
  assert.ok(new D(fullStr(S.y)).minus(D.cos(new D('0.3'))).abs().lt('1e-5'));
  run('rcl chs sqrt #0.5 @h'); close(S.x, D.sin(new D('0.5')), '1e-45'); close(S.y, D.cos(new D('0.5')), '1e-44');
  run('rcl chs sqrt @ht'); assert.equal(S.M.C.r, 6);         // each node appears twice
});
