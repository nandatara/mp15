// Phase 7b tests: the Library — catalogue examples (all run), test matrices, constants, saved items.
import test from 'node:test';
// Each test has a 2-minute limit, so a slow test fails with its name instead of hanging the run.
import assert from 'node:assert/strict';
import { S, resetAll } from '../js/core/state.js';
import { keys } from '../js/core/dispatch.js';
import { fullStr, D } from '../js/core/precision.js';
import { CATALOGUE, keyText } from '../js/library/catalogue.js';
import { MATRICES, loadMatrix } from '../js/library/matrices.js';
import { MATH_CONSTANTS, PHYS_CONSTANTS, physValue } from '../js/library/constants.js';
import { capture, restore, validImport } from '../js/library/items.js';
import { det } from '../js/functions/matrix.js';
import { MatRef } from '../js/core/matref.js';

const L = { timeout: 120000 };

test('every catalogue example gives its stated result', L, () => {
  for (const c of CATALOGUE) {
    resetAll();
    if (c.setup?.keys) keys(c.setup.keys);
    if (c.setup?.matrix) loadMatrix(c.setup.matrix[0], c.setup.matrix[2], c.setup.matrix[1]);
    if (c.setup?.data) S.data = c.setup.data.map(([x, y]) => [new D(x), new D(y)]);
    keys(c.keys);
    assert.equal(S.error, null, c.title);
    const got = fullStr(c.in === 'y' ? S.y : S.x);
    assert.ok(got.startsWith(c.expect), `${c.title}: ${got}`);
  }
  assert.equal(keyText('1 0 g exp'), '10 g LN');
  assert.equal(keyText('0 dot 5 h sin'), '0.5 h Γ');
  assert.equal(keyText('0 enter 1 p:spec.bj'), '0 ENTER 1 [Jν(x)]');
  assert.equal(keyText('2 enter 3 f div sqrt'), '2 ENTER 3 f SOLVE A');
  assert.equal(keyText('2 enter 3 p:rt.brent sqrt'), '2 ENTER 3 [BRENT] A');
  assert.equal(keyText('1 eex 1 2'), '1 EEX 12');
  assert.equal(keyText('rcl chs sqrt f chs 9'), 'RCL MATRIX A f MATRIX 9');
  assert.equal(keyText('1 enter 1 rcl g tenx'), '1 ENTER 1 RCL g C');
  assert.equal(keyText('2 enter 2 f sin sqrt'), '2 ENTER 2 f DIM A');
});

test('test matrices', L, () => {
  resetAll();
  const dt = (id, n) => { loadMatrix(id, n, 'A'); return det(new MatRef('A')); };
  assert.ok(dt('hilbert', 3).minus(new D(1).div(2160)).abs().lt('1e-45'));
  assert.equal(fullStr(dt('pascal', 6)), '1');
  assert.equal(fullStr(dt('frank', 7)), '1');
  loadMatrix('invhilbert', 4, 'B'); assert.deepEqual(S.M.B.v.slice(0, 4).map(fullStr), ['16', '-120', '240', '-140']);
  for (const n of [3, 4, 5, 6, 8, 10]) {                                // magic squares, all three constructions
    loadMatrix('magic', n, 'A'); const v = S.M.A.v.map(Number), s = n * (n * n + 1) / 2;
    for (let i = 0; i < n; i++) { assert.equal(v.slice(i * n, i * n + n).reduce((a, b) => a + b), s, `row ${i} of magic ${n}`); assert.equal(v.filter((_, k) => k % n === i).reduce((a, b) => a + b), s, `column ${i} of magic ${n}`); }
    assert.equal(Array.from({ length: n }, (_, i) => v[i * n + i]).reduce((a, b) => a + b), s); assert.equal(Array.from({ length: n }, (_, i) => v[i * n + n - 1 - i]).reduce((a, b) => a + b), s);
    assert.equal(new Set(v).size, n * n);
  }
  loadMatrix('wilkp', 21, 'A'); assert.equal(S.M.A.r, 21); assert.equal(fullStr(S.M.A.v[0]), '10');
  loadMatrix('rosser', 0, 'A'); assert.equal(S.M.A.r, 8);
  assert.throws(() => loadMatrix('wilkp', 20, 'A'));                     // Wilkinson needs odd n
  for (const id of Object.keys(MATRICES)) { const M = MATRICES[id]; loadMatrix(id, M.n ? M.n[2] : 0, 'E'); assert.ok(S.M.E.r > 0, id); }
});

test('constants', L, () => {
  resetAll();
  const want = {
    catalan: '0.91596559417721901505460351493238411077414937428167', apery: '1.2020569031595942853997381615114499907649862923405',
    omega: '0.56714329040978387299996866221035554975381578718651', dottie: '0.73908513321516064165531208767387340401341175890076',
    gauss: '0.83462684167407318628142973279904680899399301349035', gamma: '0.57721566490153286060651209008240243104215933593992',
  };
  for (const [id, v] of Object.entries(want)) assert.ok(MATH_CONSTANTS[id].value().minus(v).abs().lt('1e-45'), id);
  assert.ok(MATH_CONSTANTS.plastic.value().pow(3).minus(MATH_CONSTANTS.plastic.value()).minus(1).abs().lt('1e-45'));
  assert.equal(fullStr(physValue(PHYS_CONSTANTS.R)), '8.31446261815324');
  assert.equal(fullStr(physValue(PHYS_CONSTANTS.F)), '96485.3321233100184');
  assert.ok(physValue(PHYS_CONSTANTS.sigma).div('5.670374419184429453970996731889230875840e-8').minus(1).abs().lt('1e-38'));
});

test('saved items round-trip exactly', L, () => {
  resetAll();
  keys('g rs f sst sqrt 2 mul g gsb g rs');                             // a program
  loadMatrix('hilbert', 3, 'A');
  for (const x of [1, 2, 3]) keys(`${x * x} enter ${x} sig`);
  keys('7 inv sto 5');
  const items = ['prog', 'A', 'data', 'regs', 'x'].map(kind => ({ name: kind, kind, body: JSON.parse(JSON.stringify(capture(kind))) }));
  items.push({ name: 'e', kind: 'expr', body: capture('expr', 'exp(-x^2)') });
  assert.ok(validImport(items));
  const before = { prog: S.prog.length, a: S.M.A.v.map(String), d: S.data.map(p => p.map(String)), r5: String(S.R[5]), x: String(S.x) };
  resetAll();
  for (const it of items) restore(it);
  restore(items[1], 'D');                                              // a matrix can go into another slot
  assert.equal(S.prog.length, before.prog); assert.deepEqual(S.M.A.v.map(String), before.a); assert.deepEqual(S.M.D.v.map(String), before.a);
  assert.deepEqual(S.data.map(p => p.map(String)), before.d); assert.equal(String(S.R[5]), before.r5);
  assert.equal(items[4].body.x, before.x);
  keys('3 sqrt'); assert.equal(fullStr(S.x).slice(0, 10), '1.73205080');   // program memory works after restoring
  assert.equal(validImport([{ name: 1 }]), false);
});

test('Wilkinson polynomial in the library', async () => {
  const { loadMatrix } = await import('../js/library/matrices.js');
  const { S } = await import('../js/core/state.js');
  assert.deepEqual(loadMatrix('wpoly', 20, 'B'), [21, 1]);
  const v = S.M.B.v.map(x => x.toString());
  assert.equal(v[0], '2432902008176640000'); assert.equal(v[19], '-210'); assert.equal(v[20], '1');
  loadMatrix('wpolyp', 20, 'A');
  assert.equal(S.M.A.v[19].toString(), '-210.00000011920928955078125');
});
