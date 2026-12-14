// Phase 10d′ tests: consonant and visarga sandhi (apl/sanskrit/Hal.apln), textbook examples in SLP1.
// Each case: left word, right word, every form expected (sorted). Optional rules give several forms.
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
  for (const f of ['Varna', 'Rules', 'Sandhi', 'Hal']) failed.push(...loadScript(I, '', readFileSync(new URL(`../apl/sanskrit/${f}.apln`, import.meta.url), 'utf8')));
  assert.deepEqual(failed, []);
  return I;
}
const forms = (I, l, r) => {
  const out = I.session(`⎕←⍕(⊂'|'),¨'${l}' Hal.Forms '${r}'`).join(' ');
  return out.split('|').slice(1).map(x => x.trim().replace(/\s+/g, ' ')).sort();
};

test('visarga sandhi', () => {
  const I = workspace();
  const cases = [
    ['rAmaH', 'gacCati', ['rAmo gacCati']],                 // 8.2.66, 6.1.114 haśi ca
    ['rAmaH', 'atra', ["rAmo 'tra"]],                        // 6.1.113, 6.1.109
    ['rAmaH', 'iha', ['rAma iha', 'rAmay iha']],             // 8.3.17, 8.3.19 lopaḥ śākalyasya
    ['rAmAH', 'gacCanti', ['rAmA gacCanti']],               // 8.3.17, 8.3.22 hali sarveṣām
    ['Bos', 'gacCa', ['Bo gacCa']],                          // bho (8.3.17), 8.3.22
    ['hariH', 'gacCati', ['harir gacCati']],                 // ru stays r
    ['hariH', 'ramate', ['harI ramate']],                    // 8.3.14 ro ri, 6.3.111
    ['punar', 'ramate', ['punA ramate']],
    ['punar', 'atra', ['punar atra']],
    ['rAmaH', 'calati', ['rAmaS calati']],                   // 8.3.15, 8.3.34, 8.4.40
    ['rAmaH', 'wIkate', ['rAmaz wIkate']],                   // 8.4.41
    ['rAmaH', 'SarIram', ['rAmaH SarIram', 'rAmaS SarIram']], // 8.3.36 vā śari
    ['saH', 'gacCati', ['sa gacCati']],                      // 6.1.132 etattadoḥ sulopo…
  ];
  for (const [l, r, want] of cases) assert.deepEqual(forms(I, l, r), want.sort(), `${l} + ${r}`);
});

test('consonant sandhi between words', () => {
  const I = workspace();
  const cases = [
    ['tat', 'ca', ['tac ca']],                               // 8.2.39, 8.4.40, 8.4.55
    ['tat', 'Siva', ['tac Civa', 'tac Siva']],               // 8.4.63 śaś cho 'ṭi
    ['tat', 'lInam', ['tal lInam']],                         // 8.4.60 tor li
    ['vAc', 'atra', ['vAg atra']],                           // 8.2.30, 8.2.39
    ['vAc', 'hariH', ['vAg GariH', 'vAg hariH']],            // 8.4.62 jhayo ho 'nyatarasyām
    ['etat', 'murAriH', ['etad murAriH', 'etan murAriH']],   // 8.4.45
    ['jagat', 'ISaH', ['jagad ISaH']],
    ['tasmin', 'ca', ['tasmiMS ca']],                        // 8.3.7 naś chavy apraśān
    ['san', 'acyutaH', ['san nacyutaH']],                    // 8.3.32 ṅamo hrasvād aci ṅamuṇ nityam
    ['rAmam', 'vande', ['rAmaM vande']],                     // 8.3.23 mo 'nusvāraḥ
    ['tvam', 'karozi', ['tvaM karozi', 'tvaN karozi']],      // 8.4.59 vā padāntasya
    ['iha', 'CAyA', ['ihac CAyA']],                          // 6.1.73 che ca
    ['lakzmI', 'CAyA', ['lakzmI CAyA', 'lakzmIc CAyA']],     // 6.1.76 padāntād vā
    ['deva', 'indra', ['devendra']],                         // vowels go to #.Sandhi
  ];
  for (const [l, r, want] of cases) assert.deepEqual(forms(I, l, r), want.sort(), `${l} + ${r}`);
});

test('a word at a pause', () => {
  const I = workspace();
  const one = (w, t = '') => I.session(`⎕←⍕(⊂'|'),¨Hal.Forms ${t ? `(⊂'${t}')` : ''} #.Sandhi.W '${w}'`).join(' ').split('|').slice(1).map(x => x.trim()).sort();
  assert.deepEqual(one('vAc'), ['vAg', 'vAk']);                // 8.2.30, 8.2.39, 8.4.56
  assert.deepEqual(one('viS'), ['viq', 'viw']);                // 8.2.36
  assert.deepEqual(one('lih'), ['liq', 'liw']);                // 8.2.31 ho ḍhaḥ
  assert.deepEqual(one('diS', 'KVIN'), ['dig', 'dik']);        // 8.2.62
  assert.deepEqual(one('duh', 'DHATU'), ['Dug', 'Duk']);       // 8.2.32, 8.2.37
  const show = I.session("Hal.Show (⊂'DHATU') #.Sandhi.W 'duh'");
  assert.deepEqual(show.slice(1, 5).map(l => l.trim().split(/\s+/)[0]), ['8.2.32', '8.2.37', '8.2.39', '8.4.56']);
});
