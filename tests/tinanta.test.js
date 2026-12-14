// Phase 10e tests: conjugation (apl/sanskrit/Tinanta.apln). Each row is a textbook paradigm in SLP1:
// prathama | madhyama | uttama, each eka dvi bahu; optional forms joined by /.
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
  for (const f of ['Varna', 'Rules', 'Sandhi', 'Hal', 'Subanta', 'Dhatu', 'Tinanta']) failed.push(...loadScript(I, '', readFileSync(new URL(`../apl/sanskrit/${f}.apln`, import.meta.url), 'utf8')));
  assert.deepEqual(failed, []);
  return I;
}
const paradigm = (I, r, l, p) => I.session(`⎕←⍕(⊂'|'),¨,{0=≢⍵:⊂'-' ⋄ ⊃{⍺,'/',⍵}/⍵}¨Tinanta.Paradigm ${r.startsWith('(') ? r : `'${r}'`} '${l}'${p ? ` '${p}'` : ''}`).join(' ').split('|').slice(1).map(x => x.trim());

const PARADIGMS = [
    ["4.78", 'law', '', 'viDyati viDyataH viDyanti | viDyasi viDyaTaH viDyaTa | viDyAmi viDyAvaH viDyAmaH'],
    ["4.40", 'lfw', '', 'SAsyati SAsyataH SAsyanti | SAsyasi SAsyaTaH SAsyaTa | SAsyAmi SAsyAvaH SAsyAmaH'],
    ["4.40", 'luw', '', 'SAtA SAtArO SAtAraH | SAtAsi SAtAsTaH SAtAsTa | SAtAsmi SAtAsvaH SAtAsmaH'],
    ["6.4", 'law', '', 'Bfjjati BfjjataH Bfjjanti | Bfjjasi BfjjaTaH BfjjaTa | BfjjAmi BfjjAvaH BfjjAmaH'],
    ["6.4", 'lfw', '', 'Brakzyati BrakzyataH Brakzyanti | Brakzyasi BrakzyaTaH BrakzyaTa | BrakzyAmi BrakzyAvaH BrakzyAmaH'],
    ["6.4", 'luw', '', 'BrazwA BrazwArO BrazwAraH | BrazwAsi BrazwAsTaH BrazwAsTa | BrazwAsmi BrazwAsvaH BrazwAsmaH'],
    ["6.14", 'law', '', 'uYCati uYCataH uYCanti | uYCasi uYCaTaH uYCaTa | uYCAmi uYCAvaH uYCAmaH'],
    ["10.185", 'law', '', 'piRqayati piRqayataH piRqayanti | piRqayasi piRqayaTaH piRqayaTa | piRqayAmi piRqayAvaH piRqayAmaH'],
    ["10.400", 'law', '', 'pAtayati pAtayataH pAtayanti | pAtayasi pAtayaTaH pAtayaTa | pAtayAmi pAtayAvaH pAtayAmaH'],
    ["1.9", 'law', '', 'skundate skundete skundante | skundase skundeTe skundaDve | skunde skundAvahe skundAmahe'],
    ["BU", 'law', '', 'Bavati BavataH Bavanti | Bavasi BavaTaH BavaTa | BavAmi BavAvaH BavAmaH'],
    ["BU", 'laN', '', 'aBavat/aBavad aBavatAm aBavan | aBavaH aBavatam aBavata | aBavam aBavAva aBavAma'],
    ["BU", 'low', '', 'Bavatu/BavatAt/BavatAd BavatAm Bavantu | Bava/BavatAt/BavatAd Bavatam Bavata | BavAni BavAva BavAma'],
    ["BU", 'viDiliN', '', 'Bavet/Baved BavetAm BaveyuH | BaveH Bavetam Baveta | Baveyam Baveva Bavema'],
    ["BU", 'lfw', '', 'Bavizyati BavizyataH Bavizyanti | Bavizyasi BavizyaTaH BavizyaTa | BavizyAmi BavizyAvaH BavizyAmaH'],
    ["BU", 'lfN', '', 'aBavizyat/aBavizyad aBavizyatAm aBavizyan | aBavizyaH aBavizyatam aBavizyata | aBavizyam aBavizyAva aBavizyAma'],
    ["BU", 'luw', '', 'BavitA BavitArO BavitAraH | BavitAsi BavitAsTaH BavitAsTa | BavitAsmi BavitAsvaH BavitAsmaH'],
    ["BU", 'ASIrliN', '', 'BUyAt/BUyAd BUyAstAm BUyAsuH | BUyAH BUyAstam BUyAsta | BUyAsam BUyAsva BUyAsma'],
    ["eD", 'law', '', 'eDate eDete eDante | eDase eDeTe eDaDve | eDe eDAvahe eDAmahe'],
    ["eD", 'laN', '', 'EData EDetAm EDanta | EDaTAH EDeTAm EDaDvam | EDe EDAvahi EDAmahi'],
    ["eD", 'low', '', 'eDatAm eDetAm eDantAm | eDasva eDeTAm eDaDvam | eDE eDAvahE eDAmahE'],
    ["eD", 'viDiliN', '', 'eDeta eDeyAtAm eDeran | eDeTAH eDeyATAm eDeDvam | eDeya eDevahi eDemahi'],
    ["eD", 'lfw', '', 'eDizyate eDizyete eDizyante | eDizyase eDizyeTe eDizyaDve | eDizye eDizyAvahe eDizyAmahe'],
    ["eD", 'luw', '', 'eDitA eDitArO eDitAraH | eDitAse eDitAsATe eDitADve | eDitAhe eDitAsvahe eDitAsmahe'],
    ["eD", 'ASIrliN', '', 'eDizIzwa eDizIyAstAm eDizIran | eDizIzWAH eDizIyAsTAm eDizIDvam/eDizIQvam | eDizIya eDizIvahi eDizImahi'],
    ["gam", 'law', '', 'gacCati gacCataH gacCanti | gacCasi gacCaTaH gacCaTa | gacCAmi gacCAvaH gacCAmaH'],
    ["gam", 'lfw', '', 'gamizyati gamizyataH gamizyanti | gamizyasi gamizyaTaH gamizyaTa | gamizyAmi gamizyAvaH gamizyAmaH'],
    ["gam", 'luw', '', 'gantA gantArO gantAraH | gantAsi gantAsTaH gantAsTa | gantAsmi gantAsvaH gantAsmaH'],
    ["sTA", 'law', '', 'tizWati tizWataH tizWanti | tizWasi tizWaTaH tizWaTa | tizWAmi tizWAvaH tizWAmaH'],
    ["sTA", 'ASIrliN', '', 'sTeyAt/sTeyAd sTeyAstAm sTeyAsuH | sTeyAH sTeyAstam sTeyAsta | sTeyAsam sTeyAsva sTeyAsma'],
    ["pA", 'law', '', 'pibati pibataH pibanti | pibasi pibaTaH pibaTa | pibAmi pibAvaH pibAmaH'],
    ["dfS", 'law', '', 'paSyati paSyataH paSyanti | paSyasi paSyaTaH paSyaTa | paSyAmi paSyAvaH paSyAmaH'],
    ["dfS", 'lfw', '', 'drakzyati drakzyataH drakzyanti | drakzyasi drakzyaTaH drakzyaTa | drakzyAmi drakzyAvaH drakzyAmaH'],
    ["dfS", 'luw', '', 'drazwA drazwArO drazwAraH | drazwAsi drazwAsTaH drazwAsTa | drazwAsmi drazwAsvaH drazwAsmaH'],
    ["sad", 'law', '', 'sIdati sIdataH sIdanti | sIdasi sIdaTaH sIdaTa | sIdAmi sIdAvaH sIdAmaH'],
    ["sad", 'lfw', '', 'satsyati satsyataH satsyanti | satsyasi satsyaTaH satsyaTa | satsyAmi satsyAvaH satsyAmaH'],
    ["pac", 'law', 'A', 'pacate pacete pacante | pacase paceTe pacaDve | pace pacAvahe pacAmahe'],
    ["pac", 'lfw', '', 'pakzyati pakzyataH pakzyanti | pakzyasi pakzyaTaH pakzyaTa | pakzyAmi pakzyAvaH pakzyAmaH'],
    ["pac", 'ASIrliN', 'A', 'pakzIzwa pakzIyAstAm pakzIran | pakzIzWAH pakzIyAsTAm pakzIDvam | pakzIya pakzIvahi pakzImahi'],
    ["smf", 'lfw', '', 'smarizyati smarizyataH smarizyanti | smarizyasi smarizyaTaH smarizyaTa | smarizyAmi smarizyAvaH smarizyAmaH'],
    ["smf", 'ASIrliN', '', 'smaryAt/smaryAd smaryAstAm smaryAsuH | smaryAH smaryAstam smaryAsta | smaryAsam smaryAsva smaryAsma'],
    ["vad", 'ASIrliN', '', 'udyAt/udyAd udyAstAm udyAsuH | udyAH udyAstam udyAsta | udyAsam udyAsva udyAsma'],
    ["div", 'law', '', 'dIvyati dIvyataH dIvyanti | dIvyasi dIvyaTaH dIvyaTa | dIvyAmi dIvyAvaH dIvyAmaH'],
    ["div", 'lfw', '', 'devizyati devizyataH devizyanti | devizyasi devizyaTaH devizyaTa | devizyAmi devizyAvaH devizyAmaH'],
    ["Sam", 'law', '', 'SAmyati SAmyataH SAmyanti | SAmyasi SAmyaTaH SAmyaTa | SAmyAmi SAmyAvaH SAmyAmaH'],
    ["so", 'law', '', 'syati syataH syanti | syasi syaTaH syaTa | syAmi syAvaH syAmaH'],
    ["tud", 'law', '', 'tudati tudataH tudanti | tudasi tudaTaH tudaTa | tudAmi tudAvaH tudAmaH'],
    ["tud", 'lfw', '', 'totsyati totsyataH totsyanti | totsyasi totsyaTaH totsyaTa | totsyAmi totsyAvaH totsyAmaH'],
    ["tud", 'ASIrliN', 'A', 'tutsIzwa tutsIyAstAm tutsIran | tutsIzWAH tutsIyAsTAm tutsIDvam | tutsIya tutsIvahi tutsImahi'],
    ["6.78", 'law', '', 'icCati icCataH icCanti | icCasi icCaTaH icCaTa | icCAmi icCAvaH icCAmaH'],
    ["muc", 'law', '', 'muYcati muYcataH muYcanti | muYcasi muYcaTaH muYcaTa | muYcAmi muYcAvaH muYcAmaH'],
    ["praC", 'law', '', 'pfcCati pfcCataH pfcCanti | pfcCasi pfcCaTaH pfcCaTa | pfcCAmi pfcCAvaH pfcCAmaH'],
    ["mf", 'law', 'A', 'mriyate mriyete mriyante | mriyase mriyeTe mriyaDve | mriye mriyAvahe mriyAmahe'],
    ["kF", 'law', '', 'kirati kirataH kiranti | kirasi kiraTaH kiraTa | kirAmi kirAvaH kirAmaH'],
    ["cur", 'law', '', 'corayati corayataH corayanti | corayasi corayaTaH corayaTa | corayAmi corayAvaH corayAmaH'],
    ["cur", 'lfw', '', 'corayizyati corayizyataH corayizyanti | corayizyasi corayizyaTaH corayizyaTa | corayizyAmi corayizyAvaH corayizyAmaH'],
    ["cur", 'ASIrliN', '', 'coryAt/coryAd coryAstAm coryAsuH | coryAH coryAstam coryAsta | coryAsam coryAsva coryAsma'],
    ["('nI' 1 'U' 'A')", 'law', '', 'nayati nayataH nayanti | nayasi nayaTaH nayaTa | nayAmi nayAvaH nayAmaH'],
    ["('ji' 1 'P' 'A')", 'ASIrliN', '', 'jIyAt/jIyAd jIyAstAm jIyAsuH | jIyAH jIyAstam jIyAsta | jIyAsam jIyAsva jIyAsma'],
    ["('laB' 1 'A' 'A')", 'luw', '', 'labDA labDArO labDAraH | labDAse labDAsATe labDADve | labDAhe labDAsvahe labDAsmahe'],
    ["('kram' 1 'P' 'S')", 'law', '', 'krAmati krAmataH krAmanti | krAmasi krAmaTaH krAmaTa | krAmAmi krAmAvaH krAmAmaH'],
    ["('guh' 1 'U' 'V')", 'luw', '', 'goQA/gUhitA goQArO/gUhitArO goQAraH/gUhitAraH | goQAsi/gUhitAsi goQAsTaH/gUhitAsTaH goQAsTa/gUhitAsTa | goQAsmi/gUhitAsmi goQAsvaH/gUhitAsvaH goQAsmaH/gUhitAsmaH'],
];

test('tiṅanta: textbook paradigms', () => {
  const I = workspace();
  for (const [r, l, p, want] of PARADIGMS) {
    const w = want.split(' | ').flatMap(x => x.split(' '));
    const got = paradigm(I, r, l, p);
    ['prathama', 'madhyama', 'uttama'].forEach((pu, i) => assert.deepEqual(got.slice(3 * i, 3 * i + 3), w.slice(3 * i, 3 * i + 3), `${r} ${l} ${p} ${pu}`));
  }
});

test('tiṅanta: derivations name each sūtra', () => {
  const I = workspace();
  const ids = (l, p, pu, n, r) => I.session(`'${l}' '${p}' ${pu} ${n} Tinanta.Prakriya ${r.startsWith('(') ? r : `'${r}'`}`).slice(1).map(x => x.trim().split(/\s{2,}/)[0].replace(' (1.4.2)', '')).filter(x => !x.startsWith('→'));
  assert.deepEqual(ids('law', 'P', 0, 0, 'BU'), ['3.4.78', '3.1.68', '7.3.84', '6.1.78']);
  assert.deepEqual(ids('law', 'P', 0, 0, 'gam'), ['3.4.78', '3.1.68', '7.3.77', '6.1.73', '8.4.40']);
  assert.deepEqual(ids('law', 'P', 0, 2, 'BU'), ['3.4.78', '3.1.68', '7.3.84', '7.1.3', '6.1.78', '6.1.97', '8.3.24', '8.4.58']);
  assert.deepEqual(ids('viDiliN', 'P', 0, 0, 'BU').slice(0, 8), ['3.4.78', '3.4.100', '3.4.107', '3.4.103', '3.1.68', '7.3.84', '7.2.79', '7.2.80']);
  assert.deepEqual(ids('lfw', 'P', 0, 0, 'dfS'), ['3.4.78', '3.1.33', '6.1.58', '8.2.36', '8.2.41', '8.3.59']);
  assert.deepEqual(ids('luw', 'P', 0, 0, 'BU'), ['3.4.78', '2.4.85', '3.1.33', '7.2.35', '7.3.84', '6.4.143', '6.1.78']);
});
