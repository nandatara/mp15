# The Sanskrit engine

Layer 1 (Phase 10c): sounds and vowel sandhi. Layer 2 (Phase 10d): declension.

Four Dyalog namespace scripts. They run in MP-15's APL tab and, unchanged, in Dyalog APL 20.

| File | Namespace | What it holds |
|---|---|---|
| `Varna.apln` | `#.Varna` | the 47 sounds and their features; pratyāhāras; savarṇa, guṇa, vṛddhi, antaratama; Devanagari and IAST |
| `Rules.apln` | `#.Rules` | `RULES`: sūtras 6.1.77–6.1.130 as a table, one row per rule |
| `Sandhi.apln` | `#.Sandhi` | the engine that applies the rules, with derivations |
| `Subanta.apln` | `#.Subanta` | declension: the sup affixes, the saṃjñās, `SUPRULES` (7.1, 7.3, 6.4, 6.1.68–69, 8.2.7) and the tripādī |

Load them in this order: Varna, then Rules, then Sandhi, then Subanta.

## Loading

**In MP-15:** open the APL tab and type `)load sanskrit`.

**In Dyalog:**

```apl
      dir←'C:\Users\taran\Documents\Projects\mp15\apl\sanskrit\'
      {2 ⎕FIX 'file://',dir,⍵,'.apln'}¨'Varna' 'Rules' 'Sandhi' 'Subanta'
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
5. **The tripādī**: 8.2.24 rāt sasya; 8.2.39 with 8.4.56 (so *rāmāt* and *rāmād*); 8.2.66 with 8.3.15 for the visarga; 8.3.59 ṣatva; 8.4.1–2 ṇatva.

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
