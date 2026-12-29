// Phase 10d tests: subanta (apl/sanskrit/Subanta.apln). Each row is a full paradigm in SLP1, typed in while the engine was
// written (the outside check is sanskrit-sourced.test.js):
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
  for (const f of ['Varna', 'Rules', 'Sandhi', 'Hal', 'Subanta']) failed.push(...loadScript(I, '', readFileSync(new URL(`../apl/sanskrit/${f}.apln`, import.meta.url), 'utf8')));
  assert.deepEqual(failed, []);
  return I;
}
const paradigm = (I, s, g) => I.session(`⎕←⍕(⊂'|'),¨,{0=≢⍵:⊂'-' ⋄ ⊃{⍺,'/',⍵}/⍵}¨Subanta.Paradigm '${s}' '${g}'`).join(' ').split('|').slice(1).map(x => x.trim());

const PARADIGMS = [
    ['rAjan', 'PUMS', 'rAjA rAjAnO rAjAnaH | rAjAnam rAjAnO rAjYaH | rAjYA rAjaByAm rAjaBiH | rAjYe rAjaByAm rAjaByaH | rAjYaH rAjaByAm rAjaByaH | rAjYaH rAjYoH rAjYAm | rAjYi/rAjani rAjYoH rAjasu | rAjan rAjAnO rAjAnaH'],
    ['Atman', 'PUMS', 'AtmA AtmAnO AtmAnaH | AtmAnam AtmAnO AtmanaH | AtmanA AtmaByAm AtmaBiH | Atmane AtmaByAm AtmaByaH | AtmanaH AtmaByAm AtmaByaH | AtmanaH AtmanoH AtmanAm | Atmani AtmanoH Atmasu | Atman AtmAnO AtmAnaH'],
    ['nAman', 'NAPUMSAKA', 'nAma nAmnI/nAmanI nAmAni | nAma nAmnI/nAmanI nAmAni | nAmnA nAmaByAm nAmaBiH | nAmne nAmaByAm nAmaByaH | nAmnaH nAmaByAm nAmaByaH | nAmnaH nAmnoH nAmnAm | nAmni/nAmani nAmnoH nAmasu | nAma/nAman nAmnI/nAmanI nAmAni'],
    ['balin', 'PUMS', 'balI balinO balinaH | balinam balinO balinaH | balinA baliByAm baliBiH | baline baliByAm baliByaH | balinaH baliByAm baliByaH | balinaH balinoH balinAm | balini balinoH balizu | balin balinO balinaH'],
    ['Bagavat', 'PUMS', 'BagavAn BagavantO BagavantaH | Bagavantam BagavantO BagavataH | BagavatA BagavadByAm BagavadBiH | Bagavate BagavadByAm BagavadByaH | BagavataH BagavadByAm BagavadByaH | BagavataH BagavatoH BagavatAm | Bagavati BagavatoH Bagavatsu | Bagavan BagavantO BagavantaH'],
    ['Bagavat', 'NAPUMSAKA', 'Bagavat/Bagavad BagavatI Bagavanti | Bagavat/Bagavad BagavatI Bagavanti | BagavatA BagavadByAm BagavadBiH | Bagavate BagavadByAm BagavadByaH | BagavataH BagavadByAm BagavadByaH | BagavataH BagavatoH BagavatAm | Bagavati BagavatoH Bagavatsu | Bagavat/Bagavad BagavatI Bagavanti'],
    ['gacCat', 'PUMS', 'gacCan gacCantO gacCantaH | gacCantam gacCantO gacCataH | gacCatA gacCadByAm gacCadBiH | gacCate gacCadByAm gacCadByaH | gacCataH gacCadByAm gacCadByaH | gacCataH gacCatoH gacCatAm | gacCati gacCatoH gacCatsu | gacCan gacCantO gacCantaH'],
    ['marut', 'PUMS', 'marut/marud marutO marutaH | marutam marutO marutaH | marutA marudByAm marudBiH | marute marudByAm marudByaH | marutaH marudByAm marudByaH | marutaH marutoH marutAm | maruti marutoH marutsu | marut/marud marutO marutaH'],
    ['vAc', 'STRI', 'vAk/vAg vAcO vAcaH | vAcam vAcO vAcaH | vAcA vAgByAm vAgBiH | vAce vAgByAm vAgByaH | vAcaH vAgByAm vAgByaH | vAcaH vAcoH vAcAm | vAci vAcoH vAkzu | vAk/vAg vAcO vAcaH'],
    ['diS', 'STRI', 'dik/dig diSO diSaH | diSam diSO diSaH | diSA digByAm digBiH | diSe digByAm digByaH | diSaH digByAm digByaH | diSaH diSoH diSAm | diSi diSoH dikzu | dik/dig diSO diSaH'],
    ['manas', 'NAPUMSAKA', 'manaH manasI manAMsi | manaH manasI manAMsi | manasA manoByAm manoBiH | manase manoByAm manoByaH | manasaH manoByAm manoByaH | manasaH manasoH manasAm | manasi manasoH manassu/manaHsu | manaH manasI manAMsi'],
    ['candramas', 'PUMS', 'candramAH candramasO candramasaH | candramasam candramasO candramasaH | candramasA candramoByAm candramoBiH | candramase candramoByAm candramoByaH | candramasaH candramoByAm candramoByaH | candramasaH candramasoH candramasAm | candramasi candramasoH candramassu/candramaHsu | candramaH candramasO candramasaH'],
    ['havis', 'NAPUMSAKA', 'haviH havizI havIMzi | haviH havizI havIMzi | havizA havirByAm havirBiH | havize havirByAm havirByaH | havizaH havirByAm havirByaH | havizaH havizoH havizAm | havizi havizoH havizzu/haviHzu | haviH havizI havIMzi'],
    ['vidvas', 'PUMS', 'vidvAn vidvAMsO vidvAMsaH | vidvAMsam vidvAMsO viduzaH | viduzA vidvadByAm vidvadBiH | viduze vidvadByAm vidvadByaH | viduzaH vidvadByAm vidvadByaH | viduzaH viduzoH viduzAm | viduzi viduzoH vidvatsu | vidvan vidvAMsO vidvAMsaH'],
    ['paTin', 'PUMS', 'panTAH panTAnO panTAnaH | panTAnam panTAnO paTaH | paTA paTiByAm paTiBiH | paTe paTiByAm paTiByaH | paTaH paTiByAm paTiByaH | paTaH paToH paTAm | paTi paToH paTizu | panTAH panTAnO panTAnaH'],
    ['pums', 'PUMS', 'pumAn pumAMsO pumAMsaH | pumAMsam pumAMsO puMsaH | puMsA pumByAm/puMByAm pumBiH/puMBiH | puMse pumByAm/puMByAm pumByaH/puMByaH | puMsaH pumByAm/puMByAm pumByaH/puMByaH | puMsaH puMsoH puMsAm | puMsi puMsoH puMsu | puman pumAMsO pumAMsaH'],
    ['anaquh', 'PUMS', 'anaqvAn anaqvAhO anaqvAhaH | anaqvAham anaqvAhO anaquhaH | anaquhA anaqudByAm anaqudBiH | anaquhe anaqudByAm anaqudByaH | anaquhaH anaqudByAm anaqudByaH | anaquhaH anaquhoH anaquhAm | anaquhi anaquhoH anaqutsu | anaqvan anaqvAhO anaqvAhaH'],
    ['div', 'STRI', 'dyOH divO divaH | divam divO divaH | divA dyuByAm dyuBiH | dive dyuByAm dyuByaH | divaH dyuByAm dyuByaH | divaH divoH divAm | divi divoH dyuzu | dyOH divO divaH'],
    ['ap', 'STRI', '- - ApaH | - - apaH | - - adBiH | - - adByaH | - - adByaH | - - apAm | - - apsu | - - ApaH'],
    ['mahat', 'PUMS', 'mahAn mahAntO mahAntaH | mahAntam mahAntO mahataH | mahatA mahadByAm mahadBiH | mahate mahadByAm mahadByaH | mahataH mahadByAm mahadByaH | mahataH mahatoH mahatAm | mahati mahatoH mahatsu | mahan mahAntO mahAntaH'],
    ['duh', 'STRI', 'Duk/Dug duhO duhaH | duham duhO duhaH | duhA DugByAm DugBiH | duhe DugByAm DugByaH | duhaH DugByAm DugByaH | duhaH duhoH duhAm | duhi duhoH Dukzu | Duk/Dug duhO duhaH'],
    // pronouns, numerals and the rest (10d″)
    ['tad', 'PUMS', 'saH tO te | tam tO tAn | tena tAByAm tEH | tasmE tAByAm teByaH | tasmAt/tasmAd tAByAm teByaH | tasya tayoH tezAm | tasmin tayoH tezu | - - -'],
    ['tad', 'STRI', 'sA te tAH | tAm te tAH | tayA tAByAm tABiH | tasyE tAByAm tAByaH | tasyAH tAByAm tAByaH | tasyAH tayoH tAsAm | tasyAm tayoH tAsu | - - -'],
    ['tad', 'NAPUMSAKA', 'tat/tad te tAni | tat/tad te tAni | tena tAByAm tEH | tasmE tAByAm teByaH | tasmAt/tasmAd tAByAm teByaH | tasya tayoH tezAm | tasmin tayoH tezu | - - -'],
    ['etad', 'PUMS', 'ezaH etO ete | etam/enam etO/enO etAn/enAn | etena/enena etAByAm etEH | etasmE etAByAm eteByaH | etasmAt/etasmAd etAByAm eteByaH | etasya etayoH/enayoH etezAm | etasmin etayoH/enayoH etezu | - - -'],
    ['kim', 'PUMS', 'kaH kO ke | kam kO kAn | kena kAByAm kEH | kasmE kAByAm keByaH | kasmAt/kasmAd kAByAm keByaH | kasya kayoH kezAm | kasmin kayoH kezu | - - -'],
    ['idam', 'PUMS', 'ayam imO ime | imam/enam imO/enO imAn/enAn | anena/enena AByAm eBiH | asmE AByAm eByaH | asmAt/asmAd AByAm eByaH | asya anayoH/enayoH ezAm | asmin anayoH/enayoH ezu | - - -'],
    ['idam', 'STRI', 'iyam ime imAH | imAm/enAm ime/ene imAH/enAH | anayA/enayA AByAm ABiH | asyE AByAm AByaH | asyAH AByAm AByaH | asyAH anayoH/enayoH AsAm | asyAm anayoH/enayoH Asu | - - -'],
    ['adas', 'PUMS', 'asO amU amI | amum amU amUn | amunA amUByAm amIBiH | amuzmE amUByAm amIByaH | amuzmAt/amuzmAd amUByAm amIByaH | amuzya amuyoH amIzAm | amuzmin amuyoH amIzu | - - -'],
    ['adas', 'STRI', 'asO amU amUH | amUm amU amUH | amuyA amUByAm amUBiH | amuzyE amUByAm amUByaH | amuzyAH amUByAm amUByaH | amuzyAH amuyoH amUzAm | amuzyAm amuyoH amUzu | - - -'],
    ['eka', 'PUMS', 'ekaH ekO eke | ekam ekO ekAn | ekena ekAByAm ekEH | ekasmE ekAByAm ekeByaH | ekasmAt/ekasmAd ekAByAm ekeByaH | ekasya ekayoH ekezAm | ekasmin ekayoH ekezu | - - -'],
    ['dvi', 'STRI', '- dve - | - dve - | - dvAByAm - | - dvAByAm - | - dvAByAm - | - dvayoH - | - dvayoH - | - - -'],
    ['tri', 'PUMS', '- - trayaH | - - trIn | - - triBiH | - - triByaH | - - triByaH | - - trayARAm | - - trizu | - - trayaH'],
    ['tri', 'STRI', '- - tisraH | - - tisraH | - - tisfBiH | - - tisfByaH | - - tisfByaH | - - tisfRAm | - - tisfzu | - - tisraH'],
    ['catur', 'PUMS', '- - catvAraH | - - caturaH | - - caturBiH | - - caturByaH | - - caturByaH | - - caturRAm | - - caturzu | - - catvAraH'],
    ['catur', 'STRI', '- - catasraH | - - catasraH | - - catasfBiH | - - catasfByaH | - - catasfByaH | - - catasfRAm | - - catasfzu | - - catasraH'],
    ['catur', 'NAPUMSAKA', '- - catvAri | - - catvAri | - - caturBiH | - - caturByaH | - - caturByaH | - - caturRAm | - - caturzu | - - catvAri'],
    ['paYcan', 'PUMS', '- - paYca | - - paYca | - - paYcaBiH | - - paYcaByaH | - - paYcaByaH | - - paYcAnAm | - - paYcasu | - - paYca'],
    ['azwan', 'PUMS', '- - azwO/azwa | - - azwO/azwa | - - azwABiH/azwaBiH | - - azwAByaH/azwaByaH | - - azwAByaH/azwaByaH | - - azwAnAm | - - azwAsu/azwasu | - - azwO/azwa'],
    ['zaz', 'PUMS', '- - zaw/zaq | - - zaw/zaq | - - zaqBiH | - - zaqByaH | - - zaqByaH | - - zaRRAm | - - zawtsu/zawsu | - - zaw/zaq'],
    ['go', 'PUMS', 'gOH gAvO gAvaH | gAm gAvO gAH | gavA goByAm goBiH | gave goByAm goByaH | goH goByAm goByaH | goH gavoH gavAm | gavi gavoH gozu | gOH gAvO gAvaH'],
    ['rE', 'PUMS', 'rAH rAyO rAyaH | rAyam rAyO rAyaH | rAyA rAByAm rABiH | rAye rAByAm rAByaH | rAyaH rAByAm rAByaH | rAyaH rAyoH rAyAm | rAyi rAyoH rAsu | rAH rAyO rAyaH'],
    ['SrI', 'STRI', 'SrIH SriyO SriyaH | Sriyam SriyO SriyaH | SriyA SrIByAm SrIBiH | Sriye/SriyE SrIByAm SrIByaH | SriyaH/SriyAH SrIByAm SrIByaH | SriyaH/SriyAH SriyoH SriyAm/SrIRAm | Sriyi/SriyAm SriyoH SrIzu | SrIH SriyO SriyaH'],
    ['strI', 'STRI', 'strI striyO striyaH | striyam/strIm striyO striyaH/strIH | striyA strIByAm strIBiH | striyE strIByAm strIByaH | striyAH strIByAm strIByaH | striyAH striyoH strIRAm | striyAm striyoH strIzu | stri striyO striyaH'],
    ['Svan', 'PUMS', 'SvA SvAnO SvAnaH | SvAnam SvAnO SunaH | SunA SvaByAm SvaBiH | Sune SvaByAm SvaByaH | SunaH SvaByAm SvaByaH | SunaH SunoH SunAm | Suni SunoH Svasu | Svan SvAnO SvAnaH'],
    ['yuvan', 'PUMS', 'yuvA yuvAnO yuvAnaH | yuvAnam yuvAnO yUnaH | yUnA yuvaByAm yuvaBiH | yUne yuvaByAm yuvaByaH | yUnaH yuvaByAm yuvaByaH | yUnaH yUnoH yUnAm | yUni yUnoH yuvasu | yuvan yuvAnO yuvAnaH'],
    ['maGavan', 'PUMS', 'maGavA/maGavAn maGavAnO/maGavantO maGavAnaH/maGavantaH | maGavAnam/maGavantam maGavAnO/maGavantO maGonaH/maGavataH | maGonA/maGavatA maGavaByAm/maGavadByAm maGavaBiH/maGavadBiH | maGone/maGavate maGavaByAm/maGavadByAm maGavaByaH/maGavadByaH | maGonaH/maGavataH maGavaByAm/maGavadByAm maGavaByaH/maGavadByaH | maGonaH/maGavataH maGonoH/maGavatoH maGonAm/maGavatAm | maGoni/maGavati maGonoH/maGavatoH maGavasu/maGavatsu | maGavan maGavAnO/maGavantO maGavAnaH/maGavantaH'],
    ['ahan', 'NAPUMSAKA', 'ahaH ahnI/ahanI ahAni | ahaH ahnI/ahanI ahAni | ahnA ahoByAm ahoBiH | ahne ahoByAm ahoByaH | ahnaH ahoByAm ahoByaH | ahnaH ahnoH ahnAm | ahni/ahani ahnoH ahassu/ahaHsu | ahaH ahnI/ahanI ahAni'],
    ['kartf', 'NAPUMSAKA', 'kartf kartfRI kartFRi | kartf kartfRI kartFRi | kartrA/kartfRA kartfByAm kartfBiH | kartre/kartfRe kartfByAm kartfByaH | kartuH/kartfRaH kartfByAm kartfByaH | kartuH/kartfRaH kartroH/kartfRoH kartFRAm | kartari/kartfRi kartroH/kartfRoH kartfzu | kartaH/kartf kartfRI kartFRi'],
    ['viSvapA', 'PUMS', 'viSvapAH viSvapO viSvapAH | viSvapAm viSvapO viSvapaH | viSvapA viSvapAByAm viSvapABiH | viSvape viSvapAByAm viSvapAByaH | viSvapaH viSvapAByAm viSvapAByaH | viSvapaH viSvapoH viSvapAm | viSvapi viSvapoH viSvapAsu | viSvapAH viSvapO viSvapAH'],
    ['pAda', 'PUMS', 'pAdaH pAdO pAdAH | pAdam pAdO pAdAn/padaH | pAdena/padA pAdAByAm/padByAm pAdEH/padBiH | pAdAya/pade pAdAByAm/padByAm pAdeByaH/padByaH | pAdAt/pAdAd/padaH pAdAByAm/padByAm pAdeByaH/padByaH | pAdasya/padaH pAdayoH/padoH pAdAnAm/padAm | pAde/padi pAdayoH/padoH pAdezu/patsu | pAda pAdO pAdAH'],
    ['jarA', 'STRI', 'jarA jare/jarasO jarAH/jarasaH | jarAm/jarasam jare/jarasO jarAH/jarasaH | jarayA/jarasA jarAByAm jarABiH | jarAyE/jarase jarAByAm jarAByaH | jarAyAH/jarasaH jarAByAm jarAByaH | jarAyAH/jarasaH jarayoH/jarasoH jarARAm/jarasAm | jarAyAm/jarasi jarayoH/jarasoH jarAsu | jare jare/jarasO jarAH/jarasaH'],
    // vowel stems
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
    ['asmad', 'PUMS', 'aham AvAm vayam | mAm/mA AvAm/nO asmAn/naH | mayA AvAByAm asmABiH | mahyam/me AvAByAm/nO asmaByam/naH | mat/mad AvAByAm asmat/asmad | mama/me AvayoH/nO asmAkam/naH | mayi AvayoH asmAsu | - - -'],
    ['yuzmad', 'PUMS', 'tvam yuvAm yUyam | tvAm/tvA yuvAm/vAm yuzmAn/vaH | tvayA yuvAByAm yuzmABiH | tuByam/te yuvAByAm/vAm yuzmaByam/vaH | tvat/tvad yuvAByAm yuzmat/yuzmad | tava/te yuvayoH/vAm yuzmAkam/vaH | tvayi yuvayoH yuzmAsu | - - -'],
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
  assert.deepEqual(tags('lakzmI', 'STRI'), ['STRI', 'NADI']);
  assert.deepEqual(tags('mati', 'STRI'), ['STRI', 'GHI']);
  assert.deepEqual(tags('sarvA', 'STRI'), ['STRI', 'AP', 'SARVANAMA']);
  assert.deepEqual(tags('pUrva', 'PUMS'), ['PUMS', 'SARVANAMA', 'PURVADI', 'JASOPT']);
  assert.deepEqual(tags('kartf', 'PUMS'), ['PUMS', 'TRC']);
  assert.deepEqual(tags('pitf', 'PUMS'), ['PUMS']);
  assert.deepEqual(tags('Bagavat', 'PUMS'), ['PUMS', 'ATU', 'UGIT']);
  assert.deepEqual(I.session("Subanta.Samjna 'Bavat' 'PUMS' 'SATR'").join(' ').trim().split(/\s+/), ['PUMS', 'SATR', 'SAP', 'UGIT']);
  assert.deepEqual(tags('vidvas', 'PUMS'), ['PUMS', 'VASU', 'UGIT']);
  assert.deepEqual(tags('rAjan', 'PUMS'), ['PUMS', 'AN']);
});

test('subanta: derivations name each sūtra', () => {
  const I = workspace();
  const ids = (c, n, s, g) => I.session(`'${c}' '${n}' Subanta.Prakriya '${s}' '${g}'`).slice(1).map(l => l.trim().split(/\s{2,}/)[0].replace(' (1.4.2)', ''));
  assert.deepEqual(ids('Nom', 'sg', 'saKi', 'PUMS'), ['4.1.2', '7.1.93', '6.4.8', '6.1.68', '8.2.7']);
  assert.deepEqual(ids('Nom', 'du', 'saKi', 'PUMS'), ['4.1.2', '7.1.92', '7.2.115', '6.1.78']);
  assert.deepEqual(ids('Ins', 'sg', 'rAma', 'PUMS'), ['4.1.2', '7.1.12', '6.1.87', '8.4.2']);
  assert.deepEqual(ids('Gen', 'pl', 'sarva', 'PUMS'), ['4.1.2', '7.1.52', '7.3.103', '8.3.59']);
  assert.deepEqual(ids('Dat', 'sg', 'mAlA', 'STRI'), ['4.1.2', '7.3.113', '6.1.88']);
  assert.deepEqual(ids('Abl', 'sg', 'pitf', 'PUMS'), ['4.1.2', '6.1.111', '8.2.24', '8.3.15']);
  assert.deepEqual(ids('Gen', 'sg', 'rAjan', 'PUMS'), ['4.1.2', '6.4.134', '8.2.66', '8.3.15', '8.4.40']);
  assert.deepEqual(ids('Nom', 'sg', 'Bagavat', 'PUMS'), ['4.1.2', '7.1.70', '6.4.14', '6.1.68', '8.2.23']);
  assert.deepEqual(ids('Nom', 'pl', 'manas', 'NAPUMSAKA'), ['4.1.2', '7.1.20', '7.1.72', '6.4.10', '8.3.24']);
  assert.deepEqual(ids('Ins', 'du', 'duh', 'STRI'), ['4.1.2', '8.2.32', '8.2.37', '8.2.39']);
  assert.deepEqual(ids('Dat', 'sg', 'idam', 'STRI'), ['4.1.2', '7.2.102', '6.1.97', '4.1.4', '7.3.114', '6.1.88', '7.2.113']);
  assert.deepEqual(ids('Gen', 'pl', 'adas', 'PUMS'), ['4.1.2', '7.2.102', '6.1.97', '7.1.52', '7.3.103', '8.2.81', '8.3.59']);
  assert.deepEqual(ids('Nom', 'sg', 'tad', 'PUMS'), ['4.1.2', '7.2.102', '6.1.97', '7.2.106', '8.2.66', '8.3.15']);
  assert.deepEqual(ids('Gen', 'pl', 'zaz', 'PUMS'), ['4.1.2', '7.1.55', '8.2.39', '8.4.41', '8.4.45']);
  const sk = I.session("'Nom' 'sg' Subanta.Prakriya 'saKi' 'PUMS'");
  assert.match(sk[0], /saKA +सखा/);
});
