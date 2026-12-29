// The declension and conjugation engines against forms from outside this project: the test data of vidyut-prakriya
// (tests/data/sanskrit-forms.json says where it comes from), most of it from the Siddhāntakaumudī and the Kāśikā.
// The other Sanskrit tests were typed in while the engine was written; these were not.
// By default every sixth cell is run. FULL=1 runs all of them (npm run test:sanskrit; about two minutes).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Interp } from '../js/apl/interp.js';
import { loadScript } from '../js/apl/workspace.js';
import { sys } from '../js/apl/fn.js';

const read = f => readFileSync(new URL(f, import.meta.url), 'utf8');
const DATA = JSON.parse(read('./data/sanskrit-forms.json')), step = process.env.FULL ? 1 : 6;
function workspace() {
  sys.IO = 0; sys.PP = 10;
  const I = new Interp(), failed = [];
  for (const f of ['Varna', 'Rules', 'Sandhi', 'Hal', 'Subanta', 'Dhatu', 'Tinanta']) failed.push(...loadScript(I, '', read(`../apl/sanskrit/${f}.apln`)));
  assert.deepEqual(failed, []);
  return I;
}
// one spelling for what 8.4.56 (a final stop) and 8.4.59 (m before a stop) leave open
const pause = { d: 't', g: 'k', q: 'w', b: 'p' };
const norm = w => w.replace(/[dgqb]$/, c => pause[c]).replace(/M(?=[cC])/, 'Y').replace(/M(?=[bB])/, 'm');
const flat = x => (Array.isArray(x) ? x.flatMap(flat) : [x]);
const forms = (I, e) => new Set(flat(JSON.parse(I.session(`⎕←⎕JSON {⊃¨⍵}${e}`).join(''))).filter(Boolean).map(norm));
function check(rows, call) {
  const I = workspace(), wrong = [];
  for (let i = 0; i < rows.length; i += step) {
    const want = rows[i].at(-2).split('/').map(norm), got = forms(I, call(rows[i]));
    if (!want.every(w => got.has(w))) wrong.push(`${rows[i].slice(0, -2).join(' ')}: want ${want.join('/')}, got ${[...got].join('/')} (${rows[i].at(-1)})`);
  }
  assert.deepEqual(wrong, []);
}
test('conjugation agrees with the Kaumudī and Kāśikā forms in Vidyut', { timeout: 1200000 }, () =>
  check(DATA.verbs, ([ref, l, p, pu, n]) => `Tinanta.Cell (Tinanta.Index '${ref}') '${l}' '${p}' ${pu} ${n}`));
test('declension agrees with the Kaumudī and Kāśikā forms in Vidyut', { timeout: 1200000 }, () =>
  check(DATA.nouns, ([s, g, c, n]) => `Subanta.Cell '${s}' '${g}' ${c} ${n}`));
