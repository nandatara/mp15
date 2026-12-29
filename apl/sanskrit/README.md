# The Sanskrit engine

Layer 1 (Phase 10c): sounds and vowel sandhi. Layer 2 (Phase 10d): declension. Layer 3 (Phase 10d′): consonant and visarga sandhi, and consonant stems.

Seven Dyalog namespace scripts. They run in MP-15's APL tab and, unchanged, in Dyalog APL 20.

| File | Namespace | What it holds |
|---|---|---|
| `Varna.apln` | `#.Varna` | the 47 sounds and their features; pratyāhāras; savarṇa, guṇa, vṛddhi, antaratama; Devanagari and IAST |
| `Rules.apln` | `#.Rules` | `RULES`: sūtras 6.1.77–6.1.130 as a table, one row per rule |
| `Sandhi.apln` | `#.Sandhi` | the engine that applies the rules, with derivations |
| `Hal.apln` | `#.Hal` | consonant and visarga sandhi: the tripādī (8.2–8.4) as `HALRULES`, inside words and between words |
| `Dhatu.apln` | `#.Dhatu` | the Dhātupāṭha: all 2,212 lexical roots with upadeśa, gaṇa, pada, seṭ/aniṭ, meaning, accents and karma (karma partly a draft) |
| `Tinanta.apln` | `#.Tinanta` | conjugation: the tiṅ affixes, the lakāras, the vikaraṇas, the aṅga |
| `Subanta.apln` | `#.Subanta` | declension: the sup affixes, the saṃjñās, `SUPRULES` (7.1, 7.3, 6.4, 6.1.68–69, 8.2.7) and the tripādī |

Load them in this order: Varna, Rules, Sandhi, Hal, Subanta, Dhatu, Tinanta.

## Loading

**In MP-15:** open the APL tab and type `)load sanskrit`.

**In Dyalog:**

```apl
      dir←'C:\Users\taran\Documents\Projects\mp15\apl\sanskrit\'
      {2 ⎕FIX 'file://',dir,⍵,'.apln'}¨'Varna' 'Rules' 'Sandhi' 'Hal' 'Subanta' 'Dhatu' 'Tinanta'
```

Both systems should print the same thing. Where they differ, the bug is in MP-15's interpreter.

## Trying it

Words are written in SLP1: `a A i I u U f F x X e E o O`, `k K g G N`, `c C j J Y`, `w W q Q R`, `t T d D n`, `p P b B m`, `y r l v S z s h M H`. An apostrophe `'` stands for the avagraha.

```apl
      'deva' Sandhi.Show 'indra'
→ devendra   देवेन्द्र   devendra
     6.1.87   devendra

      ((⊂'RU')Sandhi.W 'Siva') Sandhi.Show 'arcyaH'
→ Sivo'rcyaH   शिवोऽर्च्यः   śivo'rcyaḥ
     6.1.113 (1.4.2)   SivauarcyaH
     6.1.87   SivoarcyaH
     6.1.109 (1.4.2)   Sivo'rcyaH

      (('PADANTA' 'GO')Sandhi.W 'go') Sandhi.Forms Sandhi.W 'agram'
 gavAgram  goagram  go'gram

      Varna.PratList 'iR'              ⍝ iṇ with the second ṇ (the default): i u ṛ ḷ e o ai au h y v r l
iufxeoEOhyvrl
      0 Varna.PratList 'iR'            ⍝ with the first ṇ (a i u ṇ)
iu
      (Varna.Prat 'jaS')/Varna.SYM
gjqdb
      Varna.Guna¨'iuf'
 e  o  ar
```

A word is a `(form tags)` pair. You build one with `tags Sandhi.W form`.
- Tags say what the grammar knows about the word: `PADANTA`, `UPASARGA`, `DHATU`, `PRAGRHYA`, `RU`, `GO`, or the vibhakti and ending, such as `AM DVITIYA` or `NGAS`.
- `L Sandhi.Join R` returns every derivation.
- `L Sandhi.Forms R` returns the distinct results.
- `L Sandhi.Show R` prints them, each with its sūtras.

## How the rules work

Each row of `RULES` is a namespace with these fields:

| Field | Meaning |
|---|---|
| `id` | the sūtra, e.g. `'6.1.101'` |
| `left`, `right` | the last sound of the left word and the first sound of the right word. Each is a pratyāhāra (`'ak'`), an explicit list (`'=eo'`), or `''` for any sound |
| `ltags`, `rtags` | tags the word must carry. Separate groups with spaces; `|` marks alternatives and `!` means "not" |
| `test` | an extra condition, such as `savarna` or `khyatya` |
| `kind` | `'vidhi'` (an operation) or `'na'` (a prohibition) |
| `op` | the operation: `yan ayadi guna vrddhi dirgha purvarupa pararupa avagraha …` |
| `opt` | 1 if the rule is optional (vibhāṣā, anyatarasyām, śākalyasya) |
| `blocks` | the ids this rule overrides as an apavāda |

`JoinX` resolves the rules in this order:
1. A prohibition (`na`) switches off the rules it names. An optional prohibition gives both outcomes.
2. Among the rules that remain, an apavāda wins over its utsarga: `cand∧~cand∨.∧BLOCKS`.
3. If two rules still conflict, the later one in the Aṣṭādhyāyī wins (1.4.2 vipratiṣedhe paraṃ kāryam). The derivation marks this with `(1.4.2)`.
4. An optional rule produces its own result, and also the result with that rule switched off.
5. An operation may return a new pair to be run through the rules again (avaṅ, ru → u). That is how 6.1.113 and 6.1.87 chain.

Pratyāhāras are computed from the fourteen Māheśvara sūtras, following 1.1.71 ādir antyena sahetā. They are never typed in by hand, and by 1.1.69 they include the long vowels. Savarṇa (1.1.9–10) is computed from place and effort, adding the vārttika that makes ṛ and ḷ savarṇa. Guṇa and vṛddhi take the nearest sound (1.1.50) and add r or l after ṛ or ḷ (1.1.51).

To add a sūtra, add a row. If it needs a new operation, add a case to `Op` in `Sandhi.apln`. Then add a textbook example to `tests/sanskrit.test.js`.

## Checked against the earlier workspace

I ran every pair of the earlier workspace's test words through both engines: 5,477 cases, using `SurfaceResultsW` with the 47-sound `SandhiCore.SYM`. The results:

- In 4,762 cases (87%) the two engines give the same forms.
- Every one of the other 715 cases has an explanation, and none is left unexplained:

| Cases | Difference | Which is right |
|---|---|---|
| 386 | The right word begins with a consonant. The old engine still produces vowel-sandhi forms. | new |
| 118 | A test word tagged `GO` that doesn't end in *o*. The go rules (6.1.122–124) can't apply. | new |
| 107 | ṛ/ḷ + ṛ/ḷ: savarṇa by the vārttika, so dīrgha rather than yaṇ | new |
| 32 | The old engine stops with a rule conflict (6.1.95 vs 6.1.101; 6.1.108). 1.4.2 resolves it. | new |
| 24 | 6.1.127 also applies before e, o, ai and au, because they aren't savarṇa with i or u | new |
| 16 | After 6.1.105 blocks 6.1.102, a savarṇa pair takes 6.1.101 | new |
| 13 | 6.1.129 makes sandhi obligatory before iti, so 6.1.130 offers no option | new |
| 13 | 6.1.126: the old engine drops the word before the nasalized ā | new |
| 2 | 6.1.93 auto 'mśasoḥ: *o* + am/śas → ā (*gām*) | new |
| 2 | After avaṅ, the new pair goes through the rules again (6.1.101, 6.1.128) | new |
| 2 | ḷ after ak, pada-final: whether 6.1.128 ṛty akaḥ covers ḷ | open question |

The old workspace has two problems that the export showed:
- The root `SYM` and `ENC` are an older 36-sound version. `SandhiCore` has the full 47.
- The root `N`, which should be 128, is a namespace.

# Layer 2: declension (Subanta)

```apl
      Subanta.Show 'saKi' 'PUMS'
 Nom  सखा     सखायौ      सखायः
 Acc  सखायम्  सखायौ      सखीन्
 …
      'Nom' 'sg' Subanta.Prakriya 'saKi' 'PUMS'
→ saKA   सखा
     4.1.2   saKi + su → s
     7.1.93   saKan + s
     6.4.8   saKAn + s
     6.1.68   saKAn
     8.2.7   saKA
      P←Subanta.Paradigm 'mati' 'STRI'      ⍝ 8×3, each cell a list of SLP1 forms
      (⊂3 0)⊃P                               ⍝ dative singular
 mataye  matyE
```

The genders are `'PUMS'`, `'STRI'` and `'NAPUMSAKA'`. `Prakriya` takes a case (`'Nom' 'Acc' 'Ins' 'Dat' 'Abl' 'Gen' 'Loc' 'Voc'`) and a number (`'sg' 'du' 'pl'`).

## How a form is made

1. **4.1.2** svaujasamauṭ… gives the affix for the case and number. Its it-letters are already removed (1.3.2–8), but its name is kept as a tag (`JAS`, `NGE` and so on). The vocative uses the prathamā affixes, with `SAMBUDDHI` on the singular (2.3.49). Su, au, jas, am and auṭ are sarvanāmasthāna outside the neuter (1.1.43).
2. **The saṃjñās of the stem** (`Samjna`):
   - āp for the feminine ā, and ṅīp
   - nadī (1.4.3)
   - ghi (1.4.7 śeṣo ghy asakhi, 1.4.8 patiḥ samāsa eva)
   - sarvanāma (1.1.27), plus the pūrvādi of 1.1.34 and 7.1.16, and the ḍatarādi of 7.1.25
   - agent nouns in tṛc (6.4.11)

   An i/u feminine is nadī only optionally before a ṅit affix (1.4.6), so both derivations are run.
3. **`SUPRULES`**, applied in order. Each row is a sūtra that either replaces the affix (7.1.9–25, 7.1.52–54, 7.3.116–120) or changes the aṅga (7.3.102–114, 6.4.3, 6.4.8, 6.4.11, 7.1.72–73, 7.1.92–94, 7.2.115). An apavāda names the rules it blocks, and an optional row keeps both results. 6.1.68–69 and 8.2.7 close the list.
4. **Sandhi.** The aṅga and affix are joined by layer 1. That is where 6.1.102–112 do their work: pūrvasavarṇa, *śaso naḥ*, *ami pūrvaḥ*, *ṅasiṅasoś ca*, *ṛta ut*, *khyatyāt parasya*.
5. **The tripādī**, by `#.Hal` (layer 3). The aṅga is a pada before a consonant affix that is not sarvanāmasthāna (1.4.17), and bha before a vowel or y (1.4.18).

asmad and yuṣmad are a table, with the sūtras for each form (7.2.86–98, 7.1.27–33). A step-by-step derivation of them is left for later.

## Checked against the earlier workspace

I declined 82 stems with both engines, 1,968 cells in all. These were every class your `Declension` supports: a, i, u in all genders; ā, ī, ū feminines; pitṛ, mātṛ, kartṛ; all 18 sarvādi pronouns in each gender; asmad and yuṣmad. The old engine gives one form per cell.

| Cells | Result |
|---|---|
| 1,830 | identical |
| 114 | the old form, plus the optional forms the sūtras allow: 64 ×  *-āt/-ād* (8.4.56), 18 × *pūrve/pūrvāḥ* (1.1.33–34), 16 × *pūrvasmin/pūrve* (7.1.16), 12 × *mataye/matyai* (1.4.6), 4 × neuter vocative *vāre/vāri* |
| 17 | sakhi and pati. The old engine declines them like hari; the new one follows 7.1.92–93 and 1.4.8 (*sakhā, sakhāyau, sakhyuḥ; patyā, patyuḥ*). |
| 1 | *gaurīṇām*: the old engine misses ṇatva (8.4.2) after *r ī* |
| 6 | vocatives of asmad and yuṣmad: the old engine returns rāma's vocative; these words have none |

Your engine has no code for bhrātṛ, dātṛ or duhitṛ; the new one declines them (6.4.11 decides *dātāram* vs *bhrātaram*).

# Layer 3: consonant and visarga sandhi (Hal)

```apl
      'rAmaH' Hal.Show 'atra'
→ rAmo 'tra   रामो ऽत्र   rāmo 'tra
     8.2.66   rAmar atra
     6.1.113   rAmo atra
     6.1.109   rAmo 'tra
      'tat' Hal.Forms 'Siva'
 tac Civa  tac Siva
      Hal.Show (⊂'DHATU') Sandhi.W 'duh'          ⍝ one word at a pause
→ Duk   धुक्   dhuk
     8.2.32   duG
     8.2.37   DuG
     8.2.39   Dug
     8.4.56   Duk
 …
```

Write the words in their pausal forms. A final H is read as s (ru) and a final M as m; write r-final words with r (*punar*, *antar*). A pair of vowels goes to the vowel engine of layer 1. Tags on a word (`DHATU`, `KVIN`, `VASU`) switch on the sūtras that need them (8.2.32, 8.2.37, 8.2.62, 8.2.72).

**Why a sequence.** 8.2.1 pūrvatrāsiddham means each rule of the tripādī sees only the result of the earlier ones. So `HALRULES` is applied once, top to bottom, in the order of the Aṣṭādhyāyī. There is no conflict resolution as in layer 1: a later rule simply cannot undo or anticipate an earlier one.

**What the engine sees.** The engine works on a whole string of sounds, with a boundary after each sound: none, morpheme, pada inside a word (1.4.17), word, or the end (avasāna). It also flags the sounds that belong to an affix, because 8.3.59 needs that. The words that come in are finished, so a rule acts only at a boundary or on a sound next to one.

**The rules.**
- 6.1.73–76 che ca and tuk; 6.1.113–114 and 6.1.109 for ru after a; 6.1.132 *sa gacchati*.
- 8.2.23–24 saṃyogānta-lopa; 8.2.30–32, 8.2.36–37 (coḥ kuḥ, ho ḍhaḥ, dāder dhātor ghaḥ, vraśca…, bhaṣ); 8.2.39 jaśtva; 8.2.62 kvin; 8.2.66 ru; 8.2.72 vasu and anaḍuh.
- 8.3.7 naś chavy apraśān; 8.3.14 ro ri with 6.3.111; 8.3.15 visarga; 8.3.17–22 (bho…, y and its loss); 8.3.23–24 anusvāra; 8.3.32 ṅamuṭ; 8.3.34–36 visarga before khar and śar; 8.3.58–59 ṣatva.
- 8.4.1–2 ṇatva; 8.4.40–44 ścutva and ṣṭutva; 8.4.45 anunāsika; 8.4.53, 8.4.55, 8.4.56 jaś and car; 8.4.58–59 parasavarṇa; 8.4.60 tor li; 8.4.62 jhayo ho; 8.4.63 śaś cho 'ṭi.

Not yet covered: jihvāmūlīya and upadhmānīya (8.3.37), the nasal l of 8.4.60 after n, and the rarer options of 8.2.33.

## Consonant stems

```apl
      Subanta.Show 'rAjan' 'PUMS'          ⍝ rājā rājānau … rājñaḥ … rājñi / rājani
      Subanta.Show 'Bavat' 'PUMS'          ⍝ the pronoun: bhavān
      Subanta.Show 'Bavat' 'PUMS' 'SATR'   ⍝ the participle: bhavan
```

| Class | Examples | Sūtras |
|---|---|---|
| an | rājan, ātman, nāman | 6.4.8, 6.4.134 allopo 'naḥ, 6.4.136 vibhāṣā ṅiśyoḥ, 6.4.137 na saṃyogād vamantāt, 8.2.7–8 |
| in | balin | 6.4.12 inhan… śau, 6.4.13 sau ca |
| mat/vat (atu) | bhagavat, bhavat | 7.1.70 ugidacāṃ…, 6.4.14 atvasantasya cādhātoḥ, 8.2.23 |
| śatṛ | gacchat | 7.1.70, 7.1.81 śapśyanor nityam, 7.1.78 nābhyastāc chatuḥ |
| as, is, us | manas, candramas, haviṣ, dhanuṣ | 7.1.72, 6.4.10, 6.4.14, 8.3.24, 8.3.58–59 |
| vasu | vidvas | 6.4.131 vasoḥ samprasāraṇam, 8.2.72 |
| plain | marut, vāc, diś, sraj, duh, jagat | 8.2.30, 8.2.32, 8.2.36–37, 8.2.39, 8.2.62 |
| irregular | pathin, puṃs, anaḍuh, mahat, div, ap | 7.1.85–87, 6.4.144; 7.1.89; 7.1.82, 7.1.98–99; 6.4.10; 7.1.84, 6.1.131; 7.4.48, 6.4.11 |

The stem's form decides most of the class. A third item adds tags where the form is ambiguous: `'SATR'` for a participle in *-vat/-mat*, `'ABHYASTA'` for *dadat*, `'DHATU'` for a root used as a stem.

**Checking.** Your workspace has no consonant-sandhi pipeline: `VisargaSandhi` holds separate rules, and `VyanjanaSandhi` only what the vowel stems need. So layer 3 is checked against the textbook examples in `tests/hal.test.js`, and the consonant paradigms against the standard tables in `tests/subanta.test.js`. The 1,968-cell comparison with your `Declension` is unchanged after moving the tripādī into `Hal`.

## Completing declension (10d″)

```apl
      Subanta.Show 'adas' 'PUMS'           ⍝ asau amū amī … amuṣmai … amīṣām
      Subanta.Show 'catur' 'STRI'          ⍝ catasraḥ … catasṛṇām
      Subanta.Show 'pAda' 'PUMS'           ⍝ with the optional pad- forms of 6.1.63
```

| Group | Stems | Sūtras |
|---|---|---|
| tyadādi | tad, tyad, etad, yad, eka, dvi | 7.2.102 tyadādīnām aḥ with 6.1.97, 4.1.4 for the feminine, 7.2.106 tadoḥ saḥ sāv anantyayoḥ (*saḥ, sā, eṣaḥ*) |
| kim | kim | 7.2.103 kimaḥ kaḥ |
| idam | idam | 7.2.108–113 (*ayam, iyam, imau, anena, ābhyām, asmai, asyai*), 7.1.11 nedamadasor akoḥ (*ebhiḥ*) |
| adas | adas | 7.2.107 (*asau*), 8.2.80 adaso 'ser dād u do maḥ, 8.2.81 eta īd bahuvacane, 8.2.3 (*amunā*) |
| numerals | tri/tisṛ, catur/catasṛ, pañcan…daśan, aṣṭan, ṣaṣ | 7.2.99–100, 7.1.53, 7.1.98, 7.1.55, 6.4.4, 6.4.7, 7.1.21–22, 7.2.84, 8.3.16 roḥ supi, 8.4.45 (with the vārttika for affixes), 8.4.42 anām |
| o, ai, au | go, rai, nau | 7.1.90 goto ṇit, 6.1.93, 7.2.85 rāyo hali |
| iyaṅ/uvaṅ | śrī, dhī, bhī, hrī, bhū, bhrū, strī | 6.4.77, 6.4.79–80, 1.4.4–6 |
| an-stems with samprasāraṇa | śvan, yuvan, maghavan | 6.4.133 |
| ahan | ahan | 8.2.68 |
| ṛ-neuters | kartṛ (n.) | 7.1.73–74 |
| ā-roots | viśvapā, gopā | 6.4.140 āto dhātoḥ |
| optional stems | pāda, danta, nāsikā, māsa, hṛdaya, niśā, asṛj, yūṣa, yakṛt, śakṛt, udaka, āsya; jarā | 6.1.63, 7.2.101 |

**1.1.63 na lumatāṅgasya.** After a luk, the aṅga operations of 6.4 and 7.x no longer see the lost affix. This gives *pañca* rather than *pañcā*, and keeps the neuter *-at*, *-as* stems short. The one exception is the vārttika that makes the neuter vocative guṇa optional (*vāre / vāri*).

**Number.** eka is declined in the singular, dvi in the dual, and the rest of the numerals and ap in the plural. Pronouns have no vocative.

**Checked against the earlier workspace.** Your stored *tad* tables (`DTadM`, `DTadF`, `DTadN`) agree with the new engine except in three places. The new engine has *teṣām* and *teṣu* (8.3.59) for *tesām* and *tesu*, and gives *tat/tad* (8.4.56) for the neuter *tad*. The 1,968-cell comparison is unchanged.

Still to do: asmad and yuṣmad as a derivation rather than a table, the enclitics *me, te, naḥ, vaḥ* (8.1.20–22), and compounds.

# Layer 4: conjugation (Tinanta)

```apl
      Tinanta.Show 'BU' 'law'                   ⍝ bhavati bhavataḥ bhavanti / bhavasi … / bhavāmi …
      Tinanta.Show 'eD' 'ASIrliN'               ⍝ edhiṣīṣṭa … edhiṣīḍhvam / edhiṣīdhvam …
      Tinanta.Show '1.1151' 'law' 'A'           ⍝ by reference, in the ātmanepada: pacate
      Tinanta.Show ('nI' 1 'U' 'A') 'law'       ⍝ a root not in the Dhātupāṭha: (root gaṇa pada iṭ)
      Tinanta.Show '3.1' 'law'                  ⍝ juhoti juhutaḥ juhvati …
      Tinanta.Show 'gam' 'liw'                  ⍝ jagāma jagmatuḥ jagmuḥ / jagantha, jagamitha …
      Tinanta.Show 'dfS' 'luN'                  ⍝ adarśat / adrākṣīt … (aṅ and sic)
      Tinanta.Show 'eD' 'liw'                   ⍝ edhāñcakre / edhāmbabhūva / edhāmāsa …
      'law' 'P' 0 0 Tinanta.Prakriya 'gam'
→ gacCati   गच्छति
     3.4.78   gam + tip → ti
     3.1.68   gam + a + ti
     7.3.77   gaC + a + ti
     6.1.73   gatC + a + ti
     8.4.40   gacCati
```

The lakāras are `law liw luw lfw lew low laN viDiliN ASIrliN luN lfN`. leṭ is Vedic (chandas) and is made for the thematic gaṇas only. Rows of a paradigm are prathama, madhyama, uttama; columns eka, dvi, bahu. The pada comes from the Dhātupāṭha (a ubhayapadī root shows the parasmaipada unless you ask for `'A'`; curādi roots take the ātmanepada too by 1.3.74).

## How a form is made

1. **The tiṅ** by 3.4.78, for puruṣa and vacana (1.4.101–102).
2. **The lakāra's changes to it.** ṭit lakāras: 3.4.79 ṭer e, 3.4.80. ṅit lakāras: 3.4.99–101. loṭ: 3.4.85–93 (*er uḥ, ser hy apic ca, mer niḥ, āmetaḥ, savābhyāṃ vāmau, āḍ uttamasya, eta ai*). liṅ: 3.4.102–108 (*yāsuṭ, sīyuṭ, suṭ, jher jus, jhasya ran, iṭo 't*). luṭ: 2.4.85 ḍā rau ras.
3. **What stands between root and tiṅ.** śap, śyan, śa (3.1.68, 69, 77), ṇic for curādi (3.1.25); sya and tās (3.1.33); āṭ for the uttama of loṭ (3.4.92); iṭ by 7.2.35, with 7.2.10 (aniṭ roots from the Dhātupāṭha), 7.2.58 (*gamiṣyati*), 7.2.70 (*smariṣyati*) and veṭ roots giving both forms.
4. **The aṅga.**
   - Before śit affixes: 7.3.77–78 (*gacchati, yacchati, icchati, pibati, jighrati, tiṣṭhati, paśyati, sīdati, dhāvati*), 7.3.75–76 (*krāmati*).
   - Guṇa: 7.3.84, 7.3.86. Curādi: 7.2.115–116.
   - Divādi: 7.3.71 (*syati*), 7.3.74 (*śāmyati*), 8.2.77 (*dīvyati*).
   - Tudādi: 6.1.16 (*pṛcchati, vidhyati, bhṛjjati*), 7.1.59 (*muñcati*), 7.1.100 (*kirati*), 7.4.28 with 6.4.77 (*mriyate*).
   - 7.1.58 idito num (*skundate*), 6.1.45 (*śāsyati*), 6.1.58 (*drakṣyati*), 6.4.89 (*gūhati*).
   - Āśīrliṅ: 6.1.15 (*udyāt*), 6.4.67 (*stheyāt*), 7.4.25 (*jīyāt*), 7.4.28–29 (*smaryāt*), 6.4.51 (*coryāt*).
5. **The ending after an a-aṅga.** 7.1.3 jho 'ntaḥ, 7.2.79–80 (*bhavet*), 7.2.81 āto ṅitaḥ (*bhavete*), 7.3.101 ato dīrgho yañi (*bhavāmi*), 6.4.105 ato heḥ (*bhava*), 7.1.35 tātaṅ (*bhavatāt*), 6.1.66 lopo vyor vali; luṭ 6.4.143, 7.4.50–52.
6. **aṭ** (6.4.71) or **āṭ** (6.4.72, *aidhata*).
7. **The athematic gaṇas** (laṭ, laṅ, loṭ, vidhiliṅ).
   - Vikaraṇa: luk of śap (2.4.72), ślu with reduplication (2.4.75, 6.1.10), śnu, śnam, u, śnā (3.1.73, 78, 79, 81).
   - pit endings take guṇa; the others are ṅit (1.2.4). 6.4.111 śnasor allopaḥ (*staḥ, rundhaḥ*), 6.4.112–113 (*dadati, krīṇītaḥ*), 6.4.110 and 6.4.108–109 (*kurutaḥ, kurvaḥ, kuryāt*), 6.4.87, 6.4.77, 6.4.107 (*sunvaḥ*), 6.4.81 (*yanti*), 6.4.37, 6.4.98, 7.3.54 (*hataḥ, ghnanti*), 7.3.93 (*bravīti*), 7.2.76 (*roditi, svapiti*), 7.4.21 and 7.1.6 (*śete, śerate*), 7.3.79 (*jānāti*), 6.1.16 (*gṛhṇāti*), 6.4.24, 7.3.80, 8.2.38 (*dhattaḥ*), 7.4.77 (*iyarti*).
   - Endings: 7.1.4 (*juhvati*), 3.4.109 and 7.3.83 (*ajuhavuḥ*), 6.4.101 (*juhudhi*), 6.4.106 (*sunu*), 3.1.83 with 6.4.105 (*gṛhāṇa*), 6.4.36 (*jahi*), 6.4.119 (*edhi, dehi, dhehi*), 6.1.68 (*abhinat*), 7.3.96 and 7.3.98–100 (*āsīt, arodīt/arodat, ādat*), 7.4.50 (*asi*), 6.1.90 āṭaś ca (*ait, āyan*).
8. **liṭ.** 3.4.81–82 endings; reduplication 6.1.8, 6.1.10–11, 7.4.59–62, 7.4.66, 7.4.70, 7.4.73, 8.4.54, 6.1.17, 6.4.78 (*iyāya, īyatuḥ*). iṭ by 7.2.13 with 7.2.61–66 for thal; root changes 7.2.115–116, 7.1.91, 7.1.34, 6.4.64, 6.4.88, 6.4.98, 6.4.120–121, 7.4.10–11, 6.4.82. ām for curādi and heavy vowel-initial roots (3.1.35–36) with kṛ, bhū or as (3.1.40, 2.4.81, 1.3.63).
9. **luṅ.** Each root gets the kinds the sūtras allow, so some show two sets of forms: luk (2.4.77), aṅ (3.1.52, 55, 57; 7.4.16, 19, 20), ksa (3.1.45), caṅ for curādi (3.1.48, 7.4.1, 7.4.79, 7.4.93–94), sak-sic (7.2.73), iṭ-sic and sic (3.1.44) with 7.2.1–7 vṛddhi, 7.3.96 īṭ, 8.2.26–28, 8.3.78–79.
10. **leṭ** (chandas): 3.4.94 aṭ/āṭ, 3.4.97 itaś ca lopaḥ, 3.4.95 āta ai, 3.4.96 vaito 'nyatra. The sip of 3.1.34 is not made.
11. **Joining.** The pieces are joined by layer 1 (6.1.78, 6.1.87, 6.1.97 ato guṇe …). Then comes the tripādī of layer 3, which gained 8.2.25–26, 8.2.29, 8.2.37 before s, 8.2.40–41, 8.3.13, 8.3.78–79 for these forms (*bhūyāt, ghokṣyati, goḍhā, labdhā, drakṣyati, bhrakṣyati, edhiṣīḍhvam*).

## Coverage and checks

Your Dhātupāṭha has all 2,212 lexical roots: 1,138 bhvādi, 161 divādi, 174 tudādi, 492 curādi, and 247 in the athematic gaṇas.
Karma (`Dhatu.KARMA`): S 1,524, A 659, D 22, ? 7. The labels for 794 roots are a draft made from the meanings (28 Dec 2026), awaiting review.
The 1,110 roots of the earlier workspace keep their order, so `Find` still returns the same first match for them; the rest follow in Dhātupāṭha order.
Rebuild it from the JSON with `python tools/make-dhatu.py --full dhatu-2212-full.json`.
- Every root conjugates in all ten lakāras (leṭ: the thematic gaṇas only).
- A sweep over every root, every lakāra and both padas runs without error.
- `tests/tinanta.test.js` checks 100 paradigms, along with key derivations. They were typed in while the engine was written, so they guard against accidents but prove nothing by themselves.
- `tests/sanskrit-sourced.test.js` is the outside check: see **Checked against the Kaumudī and the Kāśikā** at the end.

### Rebuilding the Dhātupāṭha

When you finish class 1 or correct the numbering, export the arrays from your workspace (`Root Upadesha Gana Pada ItClass Ref Artha`, one `.apla` file each) into a folder and run

```
python tools/make-dhatu.py <folder>
```

It writes `apl/sanskrit/Dhatu.apln`, converting the Devanagari upadeśa to SLP1 (with `~` for the anunāsika it).

Your browser page's `dhatu-699-full.json` adds what the arrays don't have: the upadeśa with its accents, the root's accent, the accent of the it, karma and notes. Give it as a second argument, or add it to the `Dhatu.apln` that is already there:

```
python tools/make-dhatu.py <folder> data\dhatu-699-full.json
python tools/make-dhatu.py --json data\dhatu-699-full.json
```

The entries are matched by reference. The JSON's 699 roots all agree with the arrays in root, gaṇa, pada and iṭ class; the other 411 roots (curādi) are left blank in the new arrays `UPADEVA RSVARA TSVARA KARMA NOTE`.

Still to come:
- Smaller rules: 6.4.116–118 (*jahāti/jahīhi*), 8.2.75 (*aruṇaḥ*), 6.1.59 (*atrāpsīt*), the gaṇa-2 specials vid, mṛj, śās, cakṣ, jāgṛ.
- 6.4.47 (*bharkṣyati*), 7.2.42–44, and the other optional iṭ rules.
- Upasargas with ṇatva and ṣatva.
- Many common bhvādi roots (*nī, ji, yaj, labh, sev, kram*) are not in the data. Write them out as `(root gaṇa pada iṭ)`.


# The Sanskrit tab (Web.apln)

The **संस्कृतम्** tab of the calculator loads these scripts into an interpreter of its own and asks `Web.apln` for everything it shows. Each function returns JSON text, so a Dyalog web server (Jarvis, HTMLRenderer) can call the same functions:

```apl
      Web.Decl 'rAma' 'PUMS'          ⍝ ["राम", 8×3 cells]; a cell is a list of forms
      Web.Conj '3.1' 'laN' ''         ⍝ [[ref root upadeśa gaṇa pada pada-shown artha], 3×3 cells]
      Web.Dhatus ⍬                    ⍝ the Dhātupāṭha as columns
      Web.Sutras ⍬                    ⍝ the sūtra texts in the rule tables
```

A form is `[slp1, devanagari, steps]`, and a step is `[sūtra, text in IAST]`. The tab adds the sūtra texts for conjugation from `js/sanskrit/sutras.js`.

# The Aṣṭādhyāyī (Ashtadhyayi.apln)

The sūtra texts come from the Aṣṭādhyāyī Explorer's `search_index.json`, kept in `data/ashtadhyayi/` with its `themes.json` and `adhikaras.json`. `python tools/make-ashtadhyayi.py` rebuilds the namespace from it.

```apl
      Ashtadhyayi.Sutra '6.1.87'      ⍝ आद्गुणः
      Ashtadhyayi.Find 'गुण'          ⍝ 1.1.2 1.1.3 2.1.30 … the sūtras that contain गुण
```

In the Sanskrit tab, the अष्टाध्यायी view uses the same data, and every sūtra cited in a derivation links to it.

# Checked against the Kaumudī and the Kāśikā

Until 28 December 2026 the engines had only been checked against tables typed in by their author. "Every root conjugates without errors" meant only that nothing crashed. `tests/data/sanskrit-forms.json` now holds 5,100 forms from the test data of [vidyut-prakriya](https://github.com/ambuda-org/vidyut) (MIT licence), an independent Pāṇinian engine; most are the examples of the Siddhāntakaumudī and the Kāśikā, with the test each one comes from.

| | Cells | Agreed before | Agree now |
|---|---|---|---|
| Verbs (kartari) | 4,168 | 69% | 99.9% |
| Nouns | 1,007 | 85% | 98% |

A quarter of the roots were set aside and not looked at while the rules were corrected. On those the first score was 97.7% (68% before), which is the fairer estimate for roots and tenses the sources do not mention. The examples in the commentaries lean towards the exceptions.

`npm test` runs every sixth cell; `npm run test:sanskrit` runs them all (about two minutes).

## The second comparison: whole tables

Later the same day every verb table was compared with a second source, the ashtadhyayi.com tables that the Interactive Bhagavad Gita keeps in `raw-data/grammar`: 2,212 roots, all ten lakāras, about 232,000 cells. 96.6% agree, and 2,123 roots have no difference at all. This found errors the commentaries' examples had not reached, now corrected and kept in `tests/sanskrit-corrections.test.js`: *asthām, adhām* (not *astham*), *cukuṭitha* and the other kuṭādi (1.2.1), *mlecchati, ujjhati* (8.2.30), *vraṣṭā* (8.2.29), *juguhatuḥ* (6.4.89), *atakṣyan* (8.2.23), *jajanāni, jenitha* (gaṇa 3), *mārjati* (7.2.114), *picchayitā* (6.1.73), *eṣyate* of √i 2.41, and others. Tables that the grammar allows but the data's pada hid are now made too: *corayate* (1.3.74), *adyutat* (1.3.91), *vartsyati* (1.3.92), *mamāra* (1.3.61), *bhuṅkte* (1.3.66), *jānīte* (1.3.76).

What still differs is mostly not a question of rules: 15 roots are read differently in the two lists (*riṅkh, rikh*), 36 differ only in further optional forms, mostly whether ṇic is optional (the group from 10.279, *taḍati* beside *tāḍayati*), and for some kathādi roots the second source has a homonym (*kālayati* for *kalayati*). Truly open: *tṛhati, tṛṃhati* 6.77; *vyuṣ* and *pluṣ* of gaṇa 4 (aṅ or sic); *āṭiṭṭat, āṭṭiṭat* 10.37; *śṛdh* 1.1014.

853 nouns (two for each ending and gender, and all short words) were compared the same way: 94% of the cells agree. Corrected: *naraḥ*; *gīḥ, pūrbhyām* (8.2.76); *garīyān* and all īyasun stems; *upānadbhyām*; monosyllables in ī and ū (*bhuvaḥ*); *grāmaṇyam*; *triṃśatam*; the plural of *eka*; and *enam, enat* (2.4.34). Still missing: neuter adjectives in -i and -u declined as masculines (*mṛdave* beside *mṛdune*, 7.1.74), the añc stems, compounds in *-duh, -vāh, -div*, and compounds of asmad, yuṣmad, sakhi and strī.

**Still open** (`openVerbs` and `openNouns` in the file): *avyan* beside *aviyan*, *saṃsti*; feminines with ḍāp or optional ṅīṣ (*dāme, bahvyai*), *svāmpi*, and *kḷp* of the curādi written *kfp* in the data.

**Not covered at all:** the passive and impersonal (yak, ciṇ), causative, desiderative and intensive as roots of their own, upasargas with their ṇatva and ṣatva, kṛt and taddhita, compounds, and accents. leṭ is made only for the gaṇas in -a.

**Seṭ and aniṭ.** For 24 roots the class in the data does not agree with the accent of the upadeśa in the printed Dhātupāṭha (e.g. *śiṣ, viṣ, ghas, tu* are aniṭ; *stambh* and the other sautra roots seṭ). The list is `ITFIX` in `Tinanta.apln`; the data itself is unchanged.

**How `Tinanta` is organised now.** Lists the sūtras name, optional rules, substituted roots, shared operations on the aṅga, endings, then one function for each group of lakāras. An optional rule is asked about where it applies (`Opt'7.2.44'`), and `Cell` runs the derivation again for each combination of answers, so every optional form comes out with its own derivation.
