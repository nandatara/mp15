// Forms the engine once had wrong, found by comparing every verb table and 850 nouns with a second source (the
// ashtadhyayi.com tables kept with the Interactive Bhagavad Gita, raw-data/grammar). One row per rule that was corrected.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Interp } from '../js/apl/interp.js';
import { loadScript } from '../js/apl/workspace.js';
import { sys } from '../js/apl/fn.js';
sys.IO = 0; sys.PP = 10;
const I = new Interp();
for (const f of ['Varna', 'Rules', 'Sandhi', 'Hal', 'Subanta', 'Dhatu', 'Tinanta']) loadScript(I, '', readFileSync(new URL(`../apl/sanskrit/${f}.apln`, import.meta.url), 'utf8'));
const cell = e => I.session(`⎕←⍕{⊃¨⍵}${e}`).join('').trim().split(/\s+/).join('/');

test('verbs corrected against the second source', () => {
  // root, lakāra, pada, puruṣa, vacana, forms, sūtra
  for (const [r, l, p, pu, n, want, id] of [
    ['1.1077', 'luN', 'P', 2, 0, 'asTAm', '2.4.77'], ['3.11', 'luN', 'P', 2, 0, 'aDAm', '2.4.77'],
    ['6.93', 'liw', 'P', 0, 0, 'cukowa', '1.2.1'], ['6.93', 'liw', 'P', 1, 0, 'cukuwiTa', '1.2.1'],
    ['1.1043', 'liw', 'P', 0, 1, 'juguhatuH', '6.4.89'], ['1.743', 'lfN', 'P', 0, 2, 'atakzizyan/atakzyan', '8.2.23'],
    ['2.41', 'lfw', 'A', 0, 0, 'ezyate', '7.3.84'], ['2.41', 'luN', 'A', 0, 0, 'agIzwa/Ezwa', '2.4.50'],
    ['2.71', 'viDiliN', 'A', 0, 0, 'dIDIta', '7.4.53'], ['7.10', 'laN', 'P', 1, 0, 'akfRaH/akfRat/akfRad', '8.2.75'],
    ['3.25', 'liw', 'P', 1, 0, 'jeniTa', '6.4.121'], ['3.25', 'low', 'P', 2, 0, 'jajanAni', '6.4.98'],
    ['4.77', 'liw', 'P', 0, 1, 'rarADatuH', '6.4.123'], ['6.12', 'luw', 'P', 0, 0, 'vraScitA/vrazwA', '8.2.29'],
    ['6.24', 'law', 'P', 0, 0, 'ujJati', '8.2.30'], ['1.233', 'law', 'P', 0, 0, 'mlecCati', '8.2.30'],
    ['6.99', 'ASIrliN', 'P', 0, 1, 'CuryAstAm', '8.2.79'], ['7.8', 'ASIrliN', 'A', 0, 0, 'CardizIzwa/CftsIzwa', '7.2.57'],
    ['10.275', 'luN', 'P', 0, 2, 'acucyavan/acicyavan', '7.4.81'], ['10.386', 'law', 'P', 0, 0, 'mArjayati/mArjati', '7.2.114'],
    ['10.61', 'luw', 'P', 0, 0, 'picCayitA', '6.1.73'], ['10.464', 'law', 'P', 0, 0, 'vaRwayati', '7.1.58'],
    ['2.34', 'liw', 'P', 2, 0, 'UrRunAva/UrRunava', '7.1.91'], ['1.234', 'liw', 'P', 0, 1, 'lalacCatuH', '6.4.120'],
  ]) assert.equal(cell(`Tinanta.Cell (Tinanta.Index '${r}') '${l}' '${p}' ${pu} ${n}`), want, `${r} ${l} ${id}`);
});
test('nouns corrected against the second source', () => {
  for (const [s, g, c, n, want, id] of [
    ['nf', 'PUMS', 0, 2, 'naraH', '6.4.11'], ['gir', 'STRI', 0, 0, 'gIH', '8.2.76'], ['pur', 'STRI', 2, 1, 'pUrByAm', '8.2.76'],
    ['garIyas', 'PUMS', 0, 0, 'garIyAn', '6.4.10'], ['garIyas', 'PUMS', 1, 0, 'garIyAMsam', '7.1.70'], ['upAnah', 'STRI', 2, 1, 'upAnadByAm', '8.2.34'],
    ['BU', 'STRI', 0, 2, 'BuvaH', '6.4.77'], ['grAmaRI', 'PUMS', 1, 0, 'grAmaRyam', '6.4.82'], ['grAmaRI', 'PUMS', 6, 0, 'grAmaRyAm', '7.3.116'],
    ['idam', 'PUMS', 1, 0, 'imam/enam', '2.4.34'], ['ambA', 'STRI', 7, 0, 'amba', '7.3.107'], ['triMSat', 'STRI', 1, 0, 'triMSatam', '7.1.70'],
    ['tAdfS', 'PUMS', 2, 1, 'tAdfgByAm', '8.2.62'], ['eka', 'PUMS', 0, 2, 'eke', '7.1.17'],
  ]) assert.equal(cell(`Subanta.Cell '${s}' '${g}' ${c} ${n}`), want, `${s} ${id}`);
});
