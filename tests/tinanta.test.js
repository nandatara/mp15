// Phase 10e/10e′ tests: conjugation (apl/sanskrit/Tinanta.apln). Each row is a full paradigm in SLP1, typed in while the engine was
// written and corrected against tests/data/sanskrit-forms.json (see sanskrit-sourced.test.js):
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
  for (const f of ['Varna', 'Rules', 'Sandhi', 'Hal', 'Subanta', 'Dhatu', 'Tinanta', 'Web', 'Ashtadhyayi']) failed.push(...loadScript(I, '', readFileSync(new URL(`../apl/sanskrit/${f}.apln`, import.meta.url), 'utf8')));
  assert.deepEqual(failed, []);
  return I;
}
const paradigm = (I, r, l, p) => I.session(`⎕←⍕(⊂'|'),¨,{0=≢⍵:⊂'-' ⋄ ⊃{⍺,'/',⍵}/⍵}¨Tinanta.Paradigm ${r.startsWith('(') ? r : `'${r}'`} '${l}'${p ? ` '${p}'` : ''}`).join(' ').split('|').slice(1).map(x => x.trim());

const PARADIGMS = [
    ["4.78", 'law', '', 'viDyati viDyataH viDyanti | viDyasi viDyaTaH viDyaTa | viDyAmi viDyAvaH viDyAmaH'],
    ["4.40", 'lfw', '', 'SAsyati SAsyataH SAsyanti | SAsyasi SAsyaTaH SAsyaTa | SAsyAmi SAsyAvaH SAsyAmaH'],
    ["4.40", 'luw', '', 'SAtA SAtArO SAtAraH | SAtAsi SAtAsTaH SAtAsTa | SAtAsmi SAtAsvaH SAtAsmaH'],
    ["6.4", 'law', '', 'Bfjjati BfjjataH Bfjjanti | Bfjjasi BfjjaTaH BfjjaTa | BfjjAmi BfjjAvaH BfjjAmaH'],
    ["6.4", 'lfw', '', 'Barkzyati/Brakzyati BarkzyataH/BrakzyataH Barkzyanti/Brakzyanti | Barkzyasi/Brakzyasi BarkzyaTaH/BrakzyaTaH BarkzyaTa/BrakzyaTa | BarkzyAmi/BrakzyAmi BarkzyAvaH/BrakzyAvaH BarkzyAmaH/BrakzyAmaH'],
    ["6.4", 'luw', '', 'BarzwA/BrazwA BarzwArO/BrazwArO BarzwAraH/BrazwAraH | BarzwAsi/BrazwAsi BarzwAsTaH/BrazwAsTaH BarzwAsTa/BrazwAsTa | BarzwAsmi/BrazwAsmi BarzwAsvaH/BrazwAsvaH BarzwAsmaH/BrazwAsmaH'],
    ["6.14", 'law', '', 'uYCati uYCataH uYCanti | uYCasi uYCaTaH uYCaTa | uYCAmi uYCAvaH uYCAmaH'],
    ["10.185", 'law', '', 'piRqayati/piRqati piRqayataH/piRqataH piRqayanti/piRqanti | piRqayasi/piRqasi piRqayaTaH/piRqaTaH piRqayaTa/piRqaTa | piRqayAmi/piRqAmi piRqayAvaH/piRqAvaH piRqayAmaH/piRqAmaH'],
    ["10.400", 'law', '', 'patayati/pAtayati/patati patayataH/pAtayataH/patataH patayanti/pAtayanti/patanti | patayasi/pAtayasi/patasi patayaTaH/pAtayaTaH/pataTaH patayaTa/pAtayaTa/pataTa | patayAmi/pAtayAmi/patAmi patayAvaH/pAtayAvaH/patAvaH patayAmaH/pAtayAmaH/patAmaH'],
    ["1.9", 'law', '', 'skundate skundete skundante | skundase skundeTe skundaDve | skunde skundAvahe skundAmahe'],
    ["BU", 'law', '', 'Bavati BavataH Bavanti | Bavasi BavaTaH BavaTa | BavAmi BavAvaH BavAmaH'],
    ["BU", 'laN', '', 'aBavat/aBavad aBavatAm aBavan | aBavaH aBavatam aBavata | aBavam aBavAva aBavAma'],
    ["BU", 'low', '', 'BavatAt/BavatAd/Bavatu BavatAm Bavantu | BavatAt/BavatAd/Bava Bavatam Bavata | BavAni BavAva BavAma'],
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
    ["eD", 'ASIrliN', '', 'eDizIzwa eDizIyAstAm eDizIran | eDizIzWAH eDizIyAsTAm eDizIDvam | eDizIya eDizIvahi eDizImahi'],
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
    ["('kram' 1 'P' 'S')", 'law', '', 'krAmyati/krAmati krAmyataH/krAmataH krAmyanti/krAmanti | krAmyasi/krAmasi krAmyaTaH/krAmaTaH krAmyaTa/krAmaTa | krAmyAmi/krAmAmi krAmyAvaH/krAmAvaH krAmyAmaH/krAmAmaH'],
    ["('guh' 1 'U' 'V')", 'luw', '', 'gUhitA/goQA gUhitArO/goQArO gUhitAraH/goQAraH | gUhitAsi/goQAsi gUhitAsTaH/goQAsTaH gUhitAsTa/goQAsTa | gUhitAsmi/goQAsmi gUhitAsvaH/goQAsvaH gUhitAsmaH/goQAsmaH'],
    // 10e′: the athematic gaṇas (2 3 5 7 8 9), liṭ, luṅ and Vedic leṭ
    ["2.60", 'law', '', 'asti staH santi | asi sTaH sTa | asmi svaH smaH'],
    ["2.60", 'laN', '', 'AsIt/AsId AstAm Asan | AsIH Astam Asta | Asam Asva Asma'],
    ["2.60", 'low', '', 'astu/stAt/stAd stAm santu | eDi/stAt/stAd stam sta | asAni asAva asAma'],
    ["2.60", 'viDiliN', '', 'syAt/syAd syAtAm syuH | syAH syAtam syAta | syAm syAva syAma'],
    ["2.40", 'law', '', 'eti itaH yanti | ezi iTaH iTa | emi ivaH imaH'],
    ["2.40", 'laN', '', 'Et/Ed EtAm Ayan | EH Etam Eta | Ayam Eva Ema'],
    ["2.1", 'law', '', 'atti attaH adanti | atsi atTaH atTa | admi advaH admaH'],
    ["2.2", 'law', '', 'hanti hataH Gnanti | haMsi haTaH haTa | hanmi hanvaH hanmaH'],
    ["2.2", 'low', '', 'hantu/hatAt/hatAd hatAm Gnantu | jahi/hatAt/hatAd hatam hata | hanAni hanAva hanAma'],
    ["2.4", 'law', '', 'dogDi dugDaH duhanti | Dokzi dugDaH dugDa | dohmi duhvaH duhmaH'],
    ["2.39", 'law', '', 'Aha/bravIti AhatuH/brUtaH AhuH/bruvanti | AtTa/bravIzi AhaTuH/brUTaH brUTa | bravImi brUvaH brUmaH'],
    ["2.62", 'laN', '', 'arodIt/arodId/arodat/arodad aruditAm arudan | arodIH/arodaH aruditam arudita | arodam arudiva arudima'],
    ["2.26", 'law', '', 'Sete SayAte Serate | Seze SayATe SeDve | Saye Sevahe Semahe'],
    ["3.1", 'law', '', 'juhoti juhutaH juhvati | juhozi juhuTaH juhuTa | juhomi juhuvaH juhumaH'],
    ["3.1", 'laN', '', 'ajuhot/ajuhod ajuhutAm ajuhavuH | ajuhoH ajuhutam ajuhuta | ajuhavam ajuhuva ajuhuma'],
    ["3.10", 'law', '', 'dadAti dattaH dadati | dadAsi datTaH datTa | dadAmi dadvaH dadmaH'],
    ["3.10", 'low', '', 'dadAtu/dattAt/dattAd dattAm dadatu | dehi/dattAt/dattAd dattam datta | dadAni dadAva dadAma'],
    ["3.11", 'law', '', 'daDAti DattaH daDati | daDAsi DatTaH DatTa | daDAmi daDvaH daDmaH'],
    ["3.17", 'law', '', 'iyarti iyftaH iyrati | iyarzi iyfTaH iyfTa | iyarmi iyfvaH iyfmaH'],
    ["5.1", 'law', '', 'sunoti sunutaH sunvanti | sunozi sunuTaH sunuTa | sunomi sunvaH/sunuvaH sunmaH/sunumaH'],
    ["5.16", 'law', '', 'Apnoti ApnutaH Apnuvanti | Apnozi ApnuTaH ApnuTa | Apnomi ApnuvaH ApnumaH'],
    ["7.1", 'law', '', 'ruRadDi runDaH/rundDaH runDanti | ruRatsi runDaH/rundDaH runDa/rundDa | ruRaDmi runDvaH runDmaH'],
    ["7.2", 'laN', '', 'aBinat/aBinad aBintAm/aBinttAm aBindan | aBinaH/aBinat/aBinad aBintam/aBinttam aBinta/aBintta | aBinadam aBindva aBindma'],
    ["7.7", 'law', '', 'yunakti yuNktaH yuYjanti | yunakzi yuNkTaH yuNkTa | yunajmi yuYjvaH yuYjmaH'],
    ["8.10", 'law', '', 'karoti kurutaH kurvanti | karozi kuruTaH kuruTa | karomi kurvaH kurmaH'],
    ["8.10", 'law', 'A', 'kurute kurvAte kurvate | kuruze kurvATe kuruDve | kurve kurvahe kurmahe'],
    ["8.10", 'viDiliN', '', 'kuryAt/kuryAd kuryAtAm kuryuH | kuryAH kuryAtam kuryAta | kuryAm kuryAva kuryAma'],
    ["9.1", 'law', '', 'krIRAti krIRItaH krIRanti | krIRAsi krIRITaH krIRITa | krIRAmi krIRIvaH krIRImaH'],
    ["9.43", 'law', '', 'jAnAti jAnItaH jAnanti | jAnAsi jAnITaH jAnITa | jAnAmi jAnIvaH jAnImaH'],
    ["9.71", 'low', '', 'gfhRAtu/gfhRItAt/gfhRItAd gfhRItAm gfhRantu | gfhARa/gfhRItAt/gfhRItAd gfhRItam gfhRIta | gfhRAni gfhRAva gfhRAma'],
    ["BU", 'liw', '', 'baBUva baBUvatuH baBUvuH | baBUviTa baBUvaTuH baBUva | baBUva baBUviva baBUvima'],
    ["gam", 'liw', '', 'jagAma jagmatuH jagmuH | jagamiTa/jaganTa jagmaTuH jagma | jagAma/jagama jagmiva jagmima'],
    ["2.40", 'liw', '', 'iyAya IyatuH IyuH | iyayiTa/iyeTa IyaTuH Iya | iyAya/iyaya Iyiva Iyima'],
    ["3.17", 'liw', '', 'Ara AratuH AruH | AriTa AraTuH Ara | Ara Ariva Arima'],
    ["BU", 'luN', '', 'aBUt/aBUd aBUtAm aBUvan | aBUH aBUtam aBUta | aBUvam aBUva aBUma'],
    ["gam", 'luN', '', 'agamat/agamad agamatAm agaman | agamaH agamatam agamata | agamam agamAva agamAma'],
    ["dfS", 'luN', '', 'adarSat/adarSad/adrAkzIt/adrAkzId adarSatAm/adrAzwAm adarSan/adrAkzuH | adarSaH/adrAkzIH adarSatam/adrAzwam adarSata/adrAzwa | adarSam/adrAkzam adarSAva/adrAkzva adarSAma/adrAkzma'],
    ["BU", 'lew', '', 'BavAt/BavAd/BavAti/Bavat/Bavad/Bavati BavAtaH/BavataH BavAn/BavAnti/Bavan/Bavanti | BavAH/BavAsi/BavaH/Bavasi BavATaH/BavaTaH BavATa/BavaTa | BavAm/BavAmi BavAvaH BavAmaH'],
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
  assert.deepEqual(ids('liw', 'P', 0, 0, 'BU'), ['3.4.78', '3.4.82', '6.1.8', '7.4.59', '7.4.73', '8.4.54', '6.4.88']);
  assert.deepEqual(ids('law', 'P', 0, 2, '3.1'), ['3.4.78', '2.4.75', '6.1.10', '7.4.62', '7.1.4', '6.4.87']);
});

test('sanskrit tab: the JSON bridge (Web.apln)', () => {
  const I = workspace();
  const json = e => JSON.parse(I.session(`⎕←${e}`).join(''));
  const [deva, P] = json("Web.Decl 'rAma' 'PUMS'");
  assert.equal(deva, 'राम');
  assert.equal(P.length, 8); assert.equal(P[0].length, 3);
  assert.deepEqual(P[0][0][0].slice(0, 2), ['rAmaH', 'रामः']);
  assert.deepEqual(P[0][0][0][2].map(s => s[0]), ['4.1.2', '8.2.66', '8.3.15']);
  const [info, C] = json("Web.Conj '3.1' 'law' ''");
  assert.deepEqual(info.slice(0, 2), ['3.1', 'hu']);
  assert.deepEqual(C[0].map(c => c[0][0]), ['juhoti', 'juhutaH', 'juhvati']);
  const D = json('Web.Dhatus ⍬');
  assert.equal(D.length, 13); assert.equal(D[0].length, 2212);
  const i = D[0].indexOf('1.1151');
  assert.deepEqual([D[8][i], D[9][i], D[10][i], D[11][i]], ['डुप॒चँ॑ष्', 'A', 'S', 'D']);
  const [ids, texts] = json('Web.Sutras ⍬');
  assert.equal(texts[ids.indexOf('6.1.87')], 'ād guṇaḥ');
});

test('sanskrit tab: the Aṣṭādhyāyī and transliteration', async () => {
  const I = workspace();
  assert.equal(I.session("Ashtadhyayi.Sutra '6.1.87'")[0].trim(), 'आद्गुणः');
  assert.equal(+I.session('≢Ashtadhyayi.ID')[0], 3983);
  const t = await import('../js/sanskrit/translit.js');
  assert.equal(t.devaToSlp('इको यणचि'), 'iko yaRaci');
  assert.equal(t.devaToIast('वृद्धिरादैच्'), 'vṛddhirādaic');
  assert.equal(t.devaToSlp('डुप॒चँ॑ष्'), 'qupaca~z');
  assert.equal(t.fold('iko yaṇaci'), 'iko yanaci');
});
