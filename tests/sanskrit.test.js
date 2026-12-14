// Phase 10c tests: the Sanskrit workspace (apl/sanskrit): the varṇa layer and vowel sandhi 6.1.77–6.1.130.
// Each case is a textbook example; the expected forms are SLP1 (' marks the avagraha of 6.1.109).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Interp } from '../js/apl/interp.js';
import { loadScript } from '../js/apl/workspace.js';
import { sys } from '../js/apl/fn.js';

function workspace() {
  sys.IO = 0; sys.PP = 10;
  const I = new Interp(); I.debug = true;
  const failed = [];
  for (const f of ['Varna', 'Rules', 'Sandhi']) failed.push(...loadScript(I, '', readFileSync(new URL(`../apl/sanskrit/${f}.apln`, import.meta.url), 'utf8')));
  assert.deepEqual(failed, []);
  return I;
}
const q = tags => (tags.length ? '(' + tags.map(t => `(⊂'${t}')`).join(',') + ')' : '⍬');
const forms = (I, l, r, lt = [], rt = []) => I.session(`(${q(lt)} Sandhi.W '${l}') Sandhi.Forms ${q(rt)} Sandhi.W '${r}'`).join(' ').trim().split(/\s+/).sort();

test('varṇa: pratyāhāras read from the Māheśvara sūtras', () => {
  const I = workspace();
  const p = n => I.session(`(Varna.Prat '${n}')/Varna.SYM`)[0];
  assert.equal(p('ac'), 'aAiIuUfFxXeEoO');
  assert.equal(p('ik'), 'iIuUfFxX');
  assert.equal(p('eN'), 'eo');
  assert.equal(p('yaR'), 'yrlv');
  assert.equal(p('jaS'), 'gjqdb');
  assert.equal(p('haS'), 'gGNjJYqQRdDnbBmyrlvh');
  assert.equal(p('Kar'), 'kKcCwWtTpPSzs');
  assert.equal(I.session("Varna.PratList 'iR'")[0], 'iufxeoEOhyvrl');     // the second ṇ
});

test('varṇa: savarṇa, guṇa, vṛddhi, yaṇ and transliteration', () => {
  const I = workspace();
  assert.equal(I.session("'i' Varna.Savarna 'I'")[0], '1');
  assert.equal(I.session("'i' Varna.Savarna 'S'")[0], '0');           // 1.1.10 nājjhalau
  assert.equal(I.session("'k' Varna.Savarna 'N'")[0], '1');
  assert.equal(I.session("'e' Varna.Savarna 'E'")[0], '0');
  assert.equal(I.session("'f' Varna.Savarna 'x'")[0], '1');           // vārttika
  assert.equal(I.session("Varna.Guna¨'aiIufx'")[0].trim().split(/\s+/).join(' '), 'a e e o ar al');   // 1.1.51
  assert.equal(I.session("Varna.Vrddhi¨'aiuf'")[0].trim().split(/\s+/).join(' '), 'A E O Ar');
  assert.equal(I.session("Varna.Yan¨'iIuUfx'")[0], 'yyvvrl');
  assert.equal(I.session("Varna.Ayadi¨'eoEO'")[0].trim().split(/\s+/).join(' '), 'ay av Ay Av');
  assert.equal(I.session("Varna.Deva 'kfzRaH'")[0], 'कृष्णः');
  assert.equal(I.session("Varna.IAST 'kfzRaH'")[0], 'kṛṣṇaḥ');
  assert.equal(I.session("Varna.Deva 'hare''tra'")[0], 'हरेऽत्र');
});

test('vowel sandhi: the classic examples', () => {
  const I = workspace();
  const cases = [
    ['deva', 'indra', [], [], 'devendra'],            // 6.1.87 ād guṇaḥ
    ['kfzRa', 'fdDiH', [], [], 'kfzRardDiH'],          // 6.1.87 with 1.1.51 uraṇ raparaḥ
    ['iti', 'api', [], [], 'ityapi'],                 // 6.1.77 iko yaṇ aci
    ['ne', 'ana', [], [], 'nayana'],                  // 6.1.78 eco 'yavāyāvaḥ
    ['te', 'iha', [], [], 'tayiha'],
    ['vizRo', 'iha', [], [], 'vizRaviha'],
    ['mahA', 'ozaDi', [], [], 'mahOzaDi'],            // 6.1.88 vṛddhir eci
    ['gaNgA', 'udakam', [], [], 'gaNgodakam'],
    ['hari', 'iha', [], [], 'harIha'],                // 6.1.101 akaḥ savarṇe dīrghaḥ
    ['guru', 'uvAca', [], [], 'gurUvAca'],
    ['pitf', 'fRam', [], [], 'pitFRam'],
    ['nadI', 'arTam', [], [], 'nadyarTam'],
    ['hare', 'atra', ['PADANTA'], [], "hare'tra"],     // 6.1.109 eṅaḥ padāntād ati
    ['pra', 'eti', ['UPASARGA'], ['IN'], 'prEti'],      // 6.1.89 etyedhatyūṭhsu
    ['upa', 'fcCati', ['UPASARGA'], ['DHATU'], 'upArcCati'],   // 6.1.91 upasargād ṛti dhātau
    ['upa', 'ozati', ['UPASARGA'], ['DHATU'], 'upozati'],       // 6.1.94 eṅi pararūpam
    ['go', 'am', [], ['AM'], 'gAm'],                     // 6.1.93 auto 'mśasoḥ
    ['rAma', 'am', [], ['AM', 'DVITIYA'], 'rAmam'],      // 6.1.107 ami pūrvaḥ
    ['hari', 'am', [], ['AM', 'DVITIYA'], 'harim'],
    ['rAma', 'as', ['PUMS'], ['SHAS', 'DVITIYA'], 'rAmAn'],     // 6.1.103 tasmāc chaso naḥ puṃsi
    ['vfkza', 'O', [], ['PRATHAMA'], 'vfkzO'],            // 6.1.104 nādici, then 6.1.88
    ['nadI', 'as', [], ['JAS', 'PRATHAMA'], 'nadyas'],    // 6.1.105 dīrghāj jasi ca, then 6.1.77
    ['saKi', 'as', [], ['NGAS'], 'saKyus'],               // 6.1.112 khyatyāt parasya
    ['pati', 'as', [], ['NGASI'], 'patyus'],
    ['pitf', 'as', [], ['NGAS'], 'piturs'],               // 6.1.111 ṛta ut
    ['Siva', 'arcyaH', ['RU'], [], "Sivo'rcyaH"],         // 6.1.113 ato ror aplutād aplute
    ['Siva', 'vandyaH', ['RU'], [], 'SivovandyaH'],       // 6.1.114 haśi ca
    ['go', 'indra', ['PADANTA', 'GO'], ['INDRA'], 'gavendra'],   // 6.1.124 indre ca
    ['kumArI', 'atra', ['PRAGRHYA'], [], 'kumArIatra'],   // 6.1.125 plutapragṛhyā aci nityam
    ['paTat', 'iti', ['AVYAKTA_ANUKARANA'], ['ITI'], 'paTiti'],        // 6.1.98
    ['paTat', 'paTat', ['AVYAKTA_ANUKARANA'], ['AMREDITA', 'DAC'], 'paTapaTat'],   // 6.1.100
  ];
  for (const [l, r, lt, rt, want] of cases) assert.deepEqual(forms(I, l, r, lt, rt), [want], `${l} + ${r}`);
});

test('vowel sandhi: optional rules give every form', () => {
  const I = workspace();
  assert.deepEqual(forms(I, 'daDi', 'atra', ['PADANTA']), ['daDiatra', 'daDyatra']);               // 6.1.127 śākalyasya
  assert.deepEqual(forms(I, 'brahma', 'fziH', ['PADANTA']), ['brahmafziH', 'brahmarziH']);         // 6.1.128 ṛty akaḥ
  assert.deepEqual(forms(I, 'go', 'agram', ['PADANTA', 'GO']), ['gavAgram', "go'gram", 'goagram']);   // 6.1.122, 6.1.123 with 1.4.2
  assert.deepEqual(forms(I, 'paTat', 'iti', ['AVYAKTA_ANUKARANA', 'AMREDITA'], ['ITI']), ['paTatiti', 'paTeti']);   // 6.1.99
});

test('vowel sandhi: derivations name each sūtra', () => {
  const I = workspace();
  const show = I.session("((⊂'RU')Sandhi.W 'Siva') Sandhi.Show 'arcyaH'");
  assert.match(show[0], /Sivo'rcyaH +शिवोऽर्च्यः +śivo'rcyaḥ/);
  assert.deepEqual(show.slice(1).map(l => l.trim().split(/\s+/)[0]), ['6.1.113', '6.1.87', '6.1.109']);
  const s2 = I.session("'saKi' Sandhi.Show (⊂'NGAS')Sandhi.W 'as'");
  assert.deepEqual(s2.slice(1).map(l => l.trim().split(/\s+/)[0]), ['6.1.112', '6.1.77']);
});
