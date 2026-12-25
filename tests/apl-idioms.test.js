// Phase 11o: the APL Idioms handbook. Every idiom is re-run on the interpreter and must still give the output
// stored by docs/handbooks/apl/build.mjs (random and clock-dependent idioms only have to run). Also the
// primitives added for it: monadic ≠, dyadic ?, f⍤g (atop) and f⌺s (stencil).
import test from 'node:test';
import assert from 'node:assert/strict';
import { Interp } from '../js/apl/interp.js';
import { sys } from '../js/apl/fn.js';
import IDI from '../js/manuals/apl-idioms.js';

const fresh = () => { sys.IO = 1; sys.PP = 10; sys.CT = 1e-14; return new Interp(); };
const run = (I, src) => I.session(src).join('\n');

test('apl idioms: every idiom gives its stored result', () => {
  assert.ok(IDI.idioms.length >= 400);
  for (const x of IDI.idioms) {
    const I = fresh(); if (x.x) run(I, x.x);
    const out = run(I, x.s);
    if (/\?|⎕TS/.test(x.s + x.x)) assert.doesNotMatch(out, /ERROR/, x.s);
    else assert.equal(out, x.r, x.s);
  }
});

test('apl idioms: unique mask, deal, atop, stencil', () => {
  const I = fresh();
  assert.equal(run(I, '≠3 1 3 2 1'), '1 1 0 1 0');
  assert.equal(run(I, "≠2 2⍴'abab'"), '1 0');
  assert.equal(run(I, '≢∪6?6'), '6');
  assert.equal(run(I, '∧/(6?49)∊⍳49'), '1');
  assert.match(run(I, '3?2'), /DOMAIN ERROR/);
  assert.equal(run(I, '(≢⍤∪)1 2 2 3'), '3');
  assert.equal(run(I, '1 2(-⍤×)3 4'), '¯3 ¯8');
  assert.equal(run(I, '{+/,⍵}⌺3 3⊢3 3⍴⍳9'), '12 21 16\n27 45 33\n24 39 28');
  assert.equal(run(I, '{⍺}⌺3⊢⍳4'), ' 1\n 0\n 0\n¯1');
  assert.match(run(I, '{⍵}⌺2⊢⍳4'), /NONCE ERROR/);
});
