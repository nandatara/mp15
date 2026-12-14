# The Sanskrit engine — layer 1: sounds and vowel sandhi (Phase 10c)

Three Dyalog namespace scripts. They run in MP-15's APL tab and, unchanged, in Dyalog APL 20.

| File | Namespace | What it holds |
|---|---|---|
| `Varna.apln` | `#.Varna` | the 47 sounds and their features; pratyāhāras; savarṇa, guṇa, vṛddhi, antaratama; Devanagari and IAST |
| `Rules.apln` | `#.Rules` | `RULES`: sūtras 6.1.77–6.1.130 as a table, one row per rule |
| `Sandhi.apln` | `#.Sandhi` | the engine that applies the rules, with derivations |

Load them in this order: Varna, then Rules, then Sandhi.

## Loading

**In MP-15:** open the APL tab and type `)load sanskrit`.

**In Dyalog:**

```apl
      dir←'C:\Users\taran\Documents\Projects\mp15\apl\sanskrit\'
      {2 ⎕FIX 'file://',dir,⍵,'.apln'}¨'Varna' 'Rules' 'Sandhi'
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
