// Phase 10d tests: subanta (apl/sanskrit/Subanta.apln). Each row is a textbook paradigm in SLP1:
// Nom | Acc | Ins | Dat | Abl | Gen | Loc | Voc, each sg du pl; optional forms joined by /.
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
  for (const f of ['Varna', 'Rules', 'Sandhi', 'Subanta']) failed.push(...loadScript(I, '', readFileSync(new URL(`../apl/sanskrit/${f}.apln`, import.meta.url), 'utf8')));
  assert.deepEqual(failed, []);
  return I;
}
const paradigm = (I, s, g) => I.session(`⎕←⍕(⊂'|'),¨,{0=≢⍵:⊂'-' ⋄ ⊃{⍺,'/',⍵}/⍵}¨Subanta.Paradigm '${s}' '${g}'`).join(' ').split('|').slice(1).map(x => x.trim());

const PARADIGMS = [
    ['rAma', 'PUMS', 'rAmaH rAmO rAmAH | rAmam rAmO rAmAn | rAmeRa rAmAByAm rAmEH | rAmAya rAmAByAm rAmeByaH | rAmAt/rAmAd rAmAByAm rAmeByaH | rAmasya rAmayoH rAmARAm | rAme rAmayoH rAmezu | rAma rAmO rAmAH'],
    ['Pala', 'NAPUMSAKA', 'Palam Pale PalAni | Palam Pale PalAni | Palena PalAByAm PalEH | PalAya PalAByAm PaleByaH | PalAt/PalAd PalAByAm PaleByaH | Palasya PalayoH PalAnAm | Pale PalayoH Palezu | Pala Pale PalAni'],
    ['mAlA', 'STRI', 'mAlA mAle mAlAH | mAlAm mAle mAlAH | mAlayA mAlAByAm mAlABiH | mAlAyE mAlAByAm mAlAByaH | mAlAyAH mAlAByAm mAlAByaH | mAlAyAH mAlayoH mAlAnAm | mAlAyAm mAlayoH mAlAsu | mAle mAle mAlAH'],
    ['hari', 'PUMS', 'hariH harI harayaH | harim harI harIn | hariRA hariByAm hariBiH | haraye hariByAm hariByaH | hareH hariByAm hariByaH | hareH haryoH harIRAm | harO haryoH harizu | hare harI harayaH'],
    ['guru', 'PUMS', 'guruH gurU guravaH | gurum gurU gurUn | guruRA guruByAm guruBiH | gurave guruByAm guruByaH | guroH guruByAm guruByaH | guroH gurvoH gurURAm | gurO gurvoH guruzu | guro gurU guravaH'],
    ['mati', 'STRI', 'matiH matI matayaH | matim matI matIH | matyA matiByAm matiBiH | mataye/matyE matiByAm matiByaH | mateH/matyAH matiByAm matiByaH | mateH/matyAH matyoH matInAm | matO/matyAm matyoH matizu | mate matI matayaH'],
    ['Denu', 'STRI', 'DenuH DenU DenavaH | Denum DenU DenUH | DenvA DenuByAm DenuBiH | Denave/DenvE DenuByAm DenuByaH | DenoH/DenvAH DenuByAm DenuByaH | DenoH/DenvAH DenvoH DenUnAm | DenO/DenvAm DenvoH Denuzu | Deno DenU DenavaH'],
    ['nadI', 'STRI', 'nadI nadyO nadyaH | nadIm nadyO nadIH | nadyA nadIByAm nadIBiH | nadyE nadIByAm nadIByaH | nadyAH nadIByAm nadIByaH | nadyAH nadyoH nadInAm | nadyAm nadyoH nadIzu | nadi nadyO nadyaH'],
    ['vaDU', 'STRI', 'vaDUH vaDvO vaDvaH | vaDUm vaDvO vaDUH | vaDvA vaDUByAm vaDUBiH | vaDvE vaDUByAm vaDUByaH | vaDvAH vaDUByAm vaDUByaH | vaDvAH vaDvoH vaDUnAm | vaDvAm vaDvoH vaDUzu | vaDu vaDvO vaDvaH'],
    ['vAri', 'NAPUMSAKA', 'vAri vAriRI vArIRi | vAri vAriRI vArIRi | vAriRA vAriByAm vAriBiH | vAriRe vAriByAm vAriByaH | vAriRaH vAriByAm vAriByaH | vAriRaH vAriRoH vArIRAm | vAriRi vAriRoH vArizu | vAre/vAri vAriRI vArIRi'],
    ['maDu', 'NAPUMSAKA', 'maDu maDunI maDUni | maDu maDunI maDUni | maDunA maDuByAm maDuBiH | maDune maDuByAm maDuByaH | maDunaH maDuByAm maDuByaH | maDunaH maDunoH maDUnAm | maDuni maDunoH maDuzu | maDo/maDu maDunI maDUni'],
    ['pitf', 'PUMS', 'pitA pitarO pitaraH | pitaram pitarO pitFn | pitrA pitfByAm pitfBiH | pitre pitfByAm pitfByaH | pituH pitfByAm pitfByaH | pituH pitroH pitFRAm | pitari pitroH pitfzu | pitaH pitarO pitaraH'],
    ['kartf', 'PUMS', 'kartA kartArO kartAraH | kartAram kartArO kartFn | kartrA kartfByAm kartfBiH | kartre kartfByAm kartfByaH | kartuH kartfByAm kartfByaH | kartuH kartroH kartFRAm | kartari kartroH kartfzu | kartaH kartArO kartAraH'],
    ['mAtf', 'STRI', 'mAtA mAtarO mAtaraH | mAtaram mAtarO mAtFH | mAtrA mAtfByAm mAtfBiH | mAtre mAtfByAm mAtfByaH | mAtuH mAtfByAm mAtfByaH | mAtuH mAtroH mAtFRAm | mAtari mAtroH mAtfzu | mAtaH mAtarO mAtaraH'],
    ['saKi', 'PUMS', 'saKA saKAyO saKAyaH | saKAyam saKAyO saKIn | saKyA saKiByAm saKiBiH | saKye saKiByAm saKiByaH | saKyuH saKiByAm saKiByaH | saKyuH saKyoH saKInAm | saKyO saKyoH saKizu | saKe saKAyO saKAyaH'],
    ['pati', 'PUMS', 'patiH patI patayaH | patim patI patIn | patyA patiByAm patiBiH | patye patiByAm patiByaH | patyuH patiByAm patiByaH | patyuH patyoH patInAm | patyO patyoH patizu | pate patI patayaH'],
    ['sarva', 'PUMS', 'sarvaH sarvO sarve | sarvam sarvO sarvAn | sarveRa sarvAByAm sarvEH | sarvasmE sarvAByAm sarveByaH | sarvasmAt/sarvasmAd sarvAByAm sarveByaH | sarvasya sarvayoH sarvezAm | sarvasmin sarvayoH sarvezu | sarva sarvO sarve'],
    ['sarvA', 'STRI', 'sarvA sarve sarvAH | sarvAm sarve sarvAH | sarvayA sarvAByAm sarvABiH | sarvasyE sarvAByAm sarvAByaH | sarvasyAH sarvAByAm sarvAByaH | sarvasyAH sarvayoH sarvAsAm | sarvasyAm sarvayoH sarvAsu | sarve sarve sarvAH'],
    ['pUrva', 'PUMS', 'pUrvaH pUrvO pUrve/pUrvAH | pUrvam pUrvO pUrvAn | pUrveRa pUrvAByAm pUrvEH | pUrvasmE pUrvAByAm pUrveByaH | pUrvasmAt/pUrvasmAd/pUrvAt/pUrvAd pUrvAByAm pUrveByaH | pUrvasya pUrvayoH pUrvezAm | pUrvasmin/pUrve pUrvayoH pUrvezu | pUrva pUrvO pUrve/pUrvAH'],
    ['anya', 'NAPUMSAKA', 'anyat/anyad anye anyAni | anyat/anyad anye anyAni | anyena anyAByAm anyEH | anyasmE anyAByAm anyeByaH | anyasmAt/anyasmAd anyAByAm anyeByaH | anyasya anyayoH anyezAm | anyasmin anyayoH anyezu | anyat/anyad anye anyAni'],
    ['asmad', 'PUMS', 'aham AvAm vayam | mAm AvAm asmAn | mayA AvAByAm asmABiH | mahyam AvAByAm asmaByam | mat/mad AvAByAm asmat/asmad | mama AvayoH asmAkam | mayi AvayoH asmAsu | - - -'],
    ['yuzmad', 'PUMS', 'tvam yuvAm yUyam | tvAm yuvAm yuzmAn | tvayA yuvAByAm yuzmABiH | tuByam yuvAByAm yuzmaByam | tvat/tvad yuvAByAm yuzmat/yuzmad | tava yuvayoH yuzmAkam | tvayi yuvayoH yuzmAsu | - - -'],
];

test('subanta: textbook paradigms', () => {
  const I = workspace();
  for (const [s, g, want] of PARADIGMS) {
    const w = want.split(' | ').flatMap(r => r.split(' '));
    const got = paradigm(I, s, g);
    ['Nom', 'Acc', 'Ins', 'Dat', 'Abl', 'Gen', 'Loc', 'Voc'].forEach((c, i) => assert.deepEqual(got.slice(3 * i, 3 * i + 3), w.slice(3 * i, 3 * i + 3), `${s} ${g} ${c}`));
  }
});

test('subanta: saṃjñās of the stem', () => {
  const I = workspace();
  const tags = (s, g) => I.session(`Subanta.Samjna '${s}' '${g}'`).join(' ').trim().split(/\s+/);
  assert.deepEqual(tags('hari', 'PUMS'), ['PUMS', 'GHI']);                       // 1.4.7
  assert.deepEqual(tags('saKi', 'PUMS'), ['PUMS', 'SAKHI']);                     // asakhi
  assert.deepEqual(tags('pati', 'PUMS'), ['PUMS']);                              // 1.4.8
  assert.deepEqual(tags('nadI', 'STRI'), ['STRI', 'NGIP', 'NADI']);              // 1.4.3
  assert.deepEqual(tags('lakSmI', 'STRI'), ['STRI', 'NADI']);
  assert.deepEqual(tags('mati', 'STRI'), ['STRI', 'GHI']);
  assert.deepEqual(tags('sarvA', 'STRI'), ['STRI', 'AP', 'SARVANAMA']);
  assert.deepEqual(tags('pUrva', 'PUMS'), ['PUMS', 'SARVANAMA', 'PURVADI', 'JASOPT']);
  assert.deepEqual(tags('kartf', 'PUMS'), ['PUMS', 'TRC']);
  assert.deepEqual(tags('pitf', 'PUMS'), ['PUMS']);
});

test('subanta: derivations name each sūtra', () => {
  const I = workspace();
  const ids = (c, n, s, g) => I.session(`'${c}' '${n}' Subanta.Prakriya '${s}' '${g}'`).slice(1).map(l => l.trim().split(/\s{2,}/)[0].replace(' (1.4.2)', ''));
  assert.deepEqual(ids('Nom', 'sg', 'saKi', 'PUMS'), ['4.1.2', '7.1.93', '6.4.8', '6.1.68', '8.2.7']);
  assert.deepEqual(ids('Nom', 'du', 'saKi', 'PUMS'), ['4.1.2', '7.1.92', '7.2.115', '6.1.78']);
  assert.deepEqual(ids('Ins', 'sg', 'rAma', 'PUMS'), ['4.1.2', '7.1.12', '6.1.87', '8.4.2']);
  assert.deepEqual(ids('Gen', 'pl', 'sarva', 'PUMS'), ['4.1.2', '7.1.52', '7.3.103', '8.3.59']);
  assert.deepEqual(ids('Dat', 'sg', 'mAlA', 'STRI'), ['4.1.2', '7.3.113', '6.1.88']);
  assert.deepEqual(ids('Abl', 'sg', 'pitf', 'PUMS'), ['4.1.2', '6.1.111', '8.2.24', '8.2.66 8.3.15']);
  const sk = I.session("'Nom' 'sg' Subanta.Prakriya 'saKi' 'PUMS'");
  assert.match(sk[0], /saKA +सखा/);
});
