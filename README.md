# MP-15

A multiprecision RPN calculator in the spirit of the HP-15C. It has the familiar keyboard with gold **f** and blue **g** shifts, plus a third **h** layer for new functions.
Every operation runs in decimal arithmetic at a working precision you choose, from 12 to 1000 significant digits.

**Live:** https://sc.gtnmtn.org/

## Run it locally

The page uses JavaScript modules, which browsers won't load from `file://`. Serve the folder instead:

```sh
cd mp15
python3 -m http.server 8000      # or: npm run serve
```

Then open <http://localhost:8000>.

## Programming in brief

`g P/R` enters program mode. For example, here is f(x) = x² − 2 under label A:

```
g P/R   f LBL √x   g x²   2   −   g RTN   g P/R
1 ENTER 2   f SOLVE √x        →  1.41421356237309504880168872420969807856967187537694…
```

`∫ᵧˣ` works the same way: put the lower limit in Y and the upper limit in X, then press `f ∫ᵧˣ` and a label.
SOLVE uses secant steps followed by the Illinois method, and ∫ uses tanh–sinh quadrature. Both work to the full working precision.

## Complex numbers and matrices in brief

```
3 ENTER 4  f I          → 3 + 4i   (C annunciator; f (i) shows the imaginary part)
g CF 8                  → leave complex mode
h AUTO C                → toggle: √−1, ln −1 … give complex results instead of Error 0
2 ENTER 2  f DIM A      → A is 2×2;  f MATRIX 1, f USER, then STO A repeatedly fills it
RCL MATRIX B  RCL MATRIX A  ÷   → solves A·X = B; the result goes to C (f RESULT changes this)
```

On the Linear algebra tab, `RE,IM→Z` joins a real and an imaginary part, and the keys that begin with Z
(`Z QR HH`, `Z SCHUR`, `Z EIG`, `Z SVD`, `Z SOLVE` …) work on the complex matrix at the full precision.

## Statistics keypad in brief

Arguments come from the stack, with the last one in X:

```
1.96  Φ(x)                    → 0.9750021048517795658634157309591628099775…
10 ENTER 0.975  t⁻¹           → 2.228138851986273…   (ν in Y, p in X)
5 ENTER 10 ENTER 0.95  F⁻¹    → 3.325834530413011…   (d₁, d₂, p)
Σ+ some data, then 95 t CI    → upper in X, lower in Y
BEST, a b, ŷ, x̂, r            → curve fits (LIN, EXP, LOG, PWR) on the Σ+ points
```

## Finance keypad in brief

```
360 n   0.5 i   200000 PV   0 FV   PMT   → −1199.101050305504789182922487368951830074…
i                                       → 0.5   (pressed straight after a TVM key, it solves)
−1000 CF₀  300 CFj  400 CFj  500 CFj  IRR   → 8.896339469334993531776567968686894276…
4.75 i  6.75 PMT  4.282004 ENTER 6.042018  PRICE   → 120.38 (accrued 2.69), as in the 12C manual
```

## Numerical analysis keypad in brief

Keys that work on a function take a program label, like SOLVE:

```
g P/R  f LBL √x  g x²  2  −  g RTN  g P/R      ← f(x) = x² − 2 at label A
1  NEWTON √x                                  → 1.41421356237309504880… (iterations in Y)
0 ENTER 1  ROMBERG eˣ                         → ∫₀¹ f at label B (error estimate in Y)
0 ENTER 1 ENTER 1  ODE yˣ                     → y(1) for y′ = f(x, y) at label D (x in Y, y in X)
```

## Run the tests

You need Node 20 or later.

```sh
npm install      # fetches decimal.js, used only by the tests
npm test
```

## Project layout

```
mp15/
├── index.html                 the page (GitHub Pages serves this)
├── .nojekyll                  tells Pages to serve files as-is
├── css/
│   ├── base.css               page, header, panel
│   └── calculator.css         body, LCD, keys
├── js/
│   ├── main.js                entry point
│   ├── keys.js                keyboard layout and labels
│   ├── ops.js                 key → function table (extend this)
│   ├── core/                  precision, state, stack, executor, dispatcher
│   ├── functions/             elementary, trig, integer, statistics, complex, matrix,
│   │   │                      distributions, regression, finance
│   │   └── special/           A&S functions: gamma, erf, incomplete, expint, bessel,
│   │                          elliptic, orthopoly, zeta, hypergeometric, constants,
│   │                          complex-special (complex Γ, ψ, erf, ζ, Bessel)
│   ├── pad/                   extension keypad: index.js (tabs), stats.js, finance.js, special.js,
│   │                          numerics.js, linalg.js
│   ├── ui/                    DOM: app.js, display.js
│   ├── programming/           assembler, runner, SOLVE, ∫ (phase 1b)
│   ├── finance/               phase 2
│   ├── numerics/              roots, calculus (quadrature, derivatives, ODEs), fitting & linear algebra
│   ├── linalg/                linear-algebra tab: solve, qr (factorizations, reductions), eigen, svd,
│   │                          complex (QR, Schur, eigenvalues, SVD of complex matrices)
│   └── symbolic/              phase 5
├── tests/                     node --test, keystroke-driven
└── docs/architecture.md       how the pieces fit, and how to add a function
```

## Roadmap

| Phase | Scope |
|---|---|
| 1 ✅ | 15C keyboard, RPN, scientific, statistics, registers, display modes, multiprecision core |
| 1b ✅ | Keystroke programming, SOLVE, ∫ᵧˣ |
| 1c ✅ | Complex mode, matrices |
| 2a ✅ | Extension keypad; statistics: distributions, inference, curve fits |
| 2b ✅ | Finance: TVM, NPV, IRR, amortization, depreciation, bonds, dates |
| 3a ✅ | Special functions (real arguments): Γ, ψ, B, incomplete Γ/B, E₁, Ei, Si, Ci, erfc, Fresnel, Bessel J/Y/I/K, spherical, Airy, elliptic K/E, AGM, orthogonal polynomials, ζ, Bernoulli/Euler numbers, ₂F₁, ₁F₁ |
| 3b ✅ | Complex arguments: Γ, ln Γ (principal branch), ψ, erf, erfc, ζ, Bessel J, Y, I, K |
| 4b ✅ | Linear algebra, classical and modern: Gauss PP/CP, Gauss–Jordan, Crout, Doolittle, Cholesky, LDLᵀ, iterative refinement, SOR, CG; QR by Householder, Givens, CGS, MGS; Hessenberg and tridiagonal reduction; classical Jacobi, Sturm bisection, LR, basic QR, Francis QR, implicit QL, inverse iteration; Golub–Reinsch SVD |
| 4c ✅ | Root finding from the classic texts (Roots tab): regula falsi, Illinois, Pegasus, Anderson–Björck, Ridders, Dekker, Brent; Newton, secant, Steffensen, Halley, Müller (complex); polynomials by Laguerre, Bairstow, Durand–Kerner and the companion matrix; Newton and Broyden for systems. Each reports iterations and function evaluations. |
| 4 ✅ | Numerical analysis: bisection, Newton, secant, fixed point; trapezoid, Simpson, Romberg, Gauss–Legendre; Richardson derivatives; Euler, RK4, Bulirsch–Stoer ODE; Newton interpolation, cubic spline, least squares; condition number, Jacobi, Gauss–Seidel, symmetric eigenvalues, power method |
| 5a-1 ✅ | Symbolic tab: expression parser, canonical simplification (exact radicals, exact values such as sin(π/6), Γ(5/2), ζ(2n)), expand, collect, LaTeX/KaTeX display, evaluation at P digits, and compiling an expression to a program label for SOLVE, ∫ and the Roots tab |
| 5a-2 ✅ | Differentiation (any order, chain/product/power rules, A&S rules for Γ, ψ, erf, Ei, Si, Ci, Bessel, elliptic and orthogonal polynomials), substitution, Taylor series about any point; orthogonal polynomials of integer degree expand to explicit polynomials |
| 5a-3 ✅ | Factoring over ℚ (square-free decomposition, rational roots, high-precision root grouping verified by exact division; homogeneous two-variable polynomials), CANCEL, partial fractions, exact SOLVE (quadratic, Cardano with the trigonometric form for three real roots, Ferrari; numeric roots for degree ≥ 5), linear systems with exact fractions, the imaginary unit i |
| 5b ✅ | Integration: rational functions (partial fractions → ln, arctan, reduction), a basic table, linear and u-substitution, trig reduction formulas, eᵃˣ·sin bx, quadratic radicals, integration by parts, erf/Si/Ci/Ei/li, Weierstrass t = tan(x/2); each answer cites its Gradshteyn–Ryzhik section and is checked by differentiation; definite integrals checked against tanh–sinh quadrature |
| 6a ✅ | Interpolation tab: forward-difference and divided-difference tables; Newton forward/backward, Gauss forward/backward, Stirling and Bessel formulas truncated at any degree, with their derivatives; Neville; interpolating-polynomial coefficients; Hermite (osculating) interpolation from a matrix of x, f, f′, f″, … |
| 6b ✅ | Number theory tab (exact integers): extended Euclid, Miller–Rabin, next/previous prime, π(x), pₙ, factorization (trial division + Pollard–Brent ρ), divisors, φ, σ, τ, μ, λ, ω, modular inverse and power, CRT, Jacobi symbol, order, primitive root, square roots mod p, discrete log, Fibonacci, partitions, continued fractions, best rational approximation, Pell's equation |
| 7a ✅ | Graph tab: y = f(x) from expressions or program labels, parametric and polar curves, Σ+ data with interpolating, spline or least-squares curves, Taylor polynomials over the function, Newton iterates with tangents, trapezoid/Simpson/Gauss rules shaded with their error; pan, zoom, hover readout, click for P-digit values, log \|y\| scale, equal axes, table view, PNG export |
| 7b ✅ | Library tab: 19 classic test matrices (Hilbert and its exact inverse, Pascal, Vandermonde, Wilkinson W±, Frank, Kahan, Lehmer, Moler, Clement, KMS, Rosser, magic squares, …) loaded into A–E; mathematical constants to P digits and CODATA 2018 physical constants; a catalogue of worked examples with exact keystrokes (every one run by the test suite); named saving of programs, matrices, data, registers, values and expressions, with export and import |
| 8a ✅ | Owner's Handbook (XeLaTeX, `docs/handbooks/`): 22 sections and 4 appendices; every keystroke table generated by running the examples on the engine (`npm run handbooks`) |
| 8b ✅ | Problem-Solving Handbook: 47 worked problems in 10 sections (errors and roots, interpolation and quadrature, ODEs, linear algebra, special functions, calculus, statistics and finance, number theory, orthogonal series, electrodynamics), drawn from A&S, G&R, Burden–Faires, Atkinson, Isaacson–Keller, Conte–de Boor, Dahlquist–Björck and Jackson |
| 9a ✅ | Series tab: Fourier (full, cosine, sine), Legendre, Chebyshev, Hermite, Laguerre and Fourier–Bessel expansions of any program, partial sums Σ(x), Σₙ(x); Bessel zeros jν,k, j′ν,k and Pₗᵐ(x) on Special functions; exact FOURIER and LEGENDRE on the Symbolic tab; handbook sections on series and on Jackson’s electrodynamics |
| 10a ✅ | APL tab: a Dyalog-compatible APL interpreter (`js/apl/`): nested arrays, the primitive functions and operators (¨ ⍨ / \ ∘ . ⍣ ⍤ ⍥ @ ⌸), dfns with guards and error guards, traditional functions with :If/:For/:While/:Repeat/:Select/:Trap and labels, namespaces with dot syntax, ⎕IO ⎕NS ⎕NL ⎕NC ⎕EX ⎕SIGNAL ⎕JSON ⎕R ⎕S ⎕UCS ⎕C; session with language bar and backtick keyboard |
| 10b ✅ | APL workspaces: Dyalog 20 array notation (`( ⋄ )`, `[ ⋄ ]`, `(name: value)`), `ref.(expr)` and member access over arrays of refs; Load workspace folder (functions .aplf/.aplo, arrays .apla), kept in the browser and restored on the next visit |
| 10c ✅ | Sanskrit engine, layer 1 (`apl/sanskrit/`, Dyalog namespace scripts): the varṇa layer (sound features, pratyāhāras computed from the Māheśvara sūtras, savarṇa, guṇa, vṛddhi, antaratama) and vowel sandhi 6.1.77–6.1.130 as a table of rules run by one engine (apavāda, 1.4.2, optional rules, prohibitions), with derivations; `)load sanskrit` in the APL tab |
| 10d ✅ | Sanskrit engine, layer 2 (`Subanta.apln`): declension by the sūtras. The sup affixes (4.1.2), the saṃjñās of the stem (ghi, nadī, āp, sarvanāma, pūrvādi), 7.1 substitutions, 7.3/6.4 aṅga operations, sandhi through layer 1 and the tripādī, with a derivation for every form and the optional forms (1.4.6, 1.1.33–34, 7.1.16, 8.4.56). a/i/u/ṛ stems in all genders, ā/ī/ū feminines, sakhi, pati, the sarvādi pronouns, asmad, yuṣmad |
| 10d′ ✅ | Sanskrit engine, layer 3 (`Hal.apln`): consonant and visarga sandhi, the tripādī 8.2–8.4 (with 6.1.73–76, 6.1.109–114, 6.1.132) as one ordered table, inside words and between words, with derivations. Consonant-stem declension in `Subanta`: pada and bha (1.4.17–18), an/in/mat/vat/at/as/is/us/vas stems, plain consonant stems, pathin, puṃs, anaḍuh, div, ap |
| 10d″ ✅ | Declension, completed: the tyadādi pronouns (tad, etad, yad, kim, idam, adas: 7.2.102–113, 8.2.80–81), numerals (eka … daśan, aṣṭan, ṣaṣ), go/rai/nau, iyaṅ/uvaṅ stems (śrī, bhū, strī), śvan/yuvan/maghavan, ahan, ṛ-neuters (7.1.74), ā-roots (viśvapā), the optional substitutes of 6.1.63 and 7.2.101; 1.1.63 na lumatāṅgasya |
| 10e ✅ | Sanskrit engine, layer 4 (`Tinanta.apln`, `Dhatu.apln`): conjugation by the sūtras. Eight lakāras (laṭ laṅ loṭ vidhiliṅ for gaṇas 1 4 6 10; lṛṭ lṛṅ luṭ āśīrliṅ for every root), both padas, with derivations; the 1,110 roots of the earlier workspace's Dhātupāṭha, and roots written out by hand |
| 10e′ ✅ | Conjugation, completed: all ten lakāras. liṭ with reduplication (6.1.8–11, 7.4.59–73) and the periphrastic ām with kṛ/bhū/as (3.1.35–40); the seven kinds of luṅ (sic, iṭ-sic, sak-sic, ksa, aṅ, caṅ, luk); Vedic leṭ (3.4.94–97, marked chandas); the athematic gaṇas 2, 3, 5, 7, 8 and 9 in laṭ, laṅ, loṭ and vidhiliṅ. `tools/make-dhatu.py` rebuilds `Dhatu.apln` from your exported Dhātupāṭha arrays |
| 10f ✅ | The **संस्कृतम्** tab (`js/ui/sanskrit-ui.js`, `css/sanskrit.css`), in the design of the śabdarūpāṇi prototype: declension of any stem, conjugation of any root in the ten lakāras, and the Dhātupāṭha browser (search, filters by gaṇa, pada and iṭ, statistics, a Conjugate button on each root). Click a form for its derivation, sūtra by sūtra with the sūtra's text. The engine runs in the browser; `apl/sanskrit/Web.apln` answers the tab in JSON (`⎕JSON`). The root browser shows the accented upadeśa, both accents, karma and notes from the page's `dhatu-699-full.json`, merged into `Dhatu.apln` by `tools/make-dhatu.py --json` |
| 10f′ ✅ | **अष्टाध्यायी** in the Sanskrit tab, from the Aṣṭādhyāyī Explorer's data (`data/ashtadhyayi/`): the 3,983 sūtras in Devanagari and IAST, search by number, Devanagari, SLP1 or IAST (with or without diacritics), adhyāya/pāda/sūtra selectors, the themes and adhikāras index, the adhikāras a sūtra falls in, a link to its commentaries (archive.gtnmtn.org), and the Explorer's page image for it (from ashtadhyayi.gtnmtn.org, the GitHub Pages site of nandatara/ashtadhyayi-web), with page-by-page stepping. Every sūtra in a derivation shows its full text and opens here. `Ashtadhyayi.apln` (`tools/make-ashtadhyayi.py`) gives `Ashtadhyayi.Sutra` and `Ashtadhyayi.Find` in the APL tab |
| 11a ✅ | **MATLAB tab** (`js/matlab/`, `js/ui/matlab-ui.js`): a MATLAB subset in IEEE double, for running the M-files of numerical-methods books such as Chapra's. Scripts and function files with subfunctions, `nargin`/`nargout`, `varargin`/`varargout`; anonymous functions and handles; cells and structs; `if/for/while/switch/try`; indexing with `end`, growth and deletion; MATLAB's display (`format short/long`, `loose/compact`) and `fprintf/sprintf/disp/num2str`; `input` waits in the command window. Built-ins include `\ inv det lu chol qr eig norm cond`, `polyfit polyval roots conv interp1 spline`, `fzero fminbnd integral ode45`, and `plot/fplot/semilogy` with `title xlabel ylabel legend grid hold axis`. Load .m files from disk (kept in the browser), edit them, run them by name |
| 11b ✅ | MATLAB tab, round 2. **Editor**: line numbers; an error opens its file with the line marked; `%%` sections run one at a time (Ctrl+Enter). **Figures**: `subplot` (with spans), `figure(n)` and several figures as tabs, `stem`, `bar`, `stairs`, `close`, `clf`, `cla`; **Save PNG** and `saveas`/`print`; **Save session** downloads the command window. **Multiprecision**: `digits(n)` runs the same programs in n-digit decimal arithmetic on the calculator's Decimal (`+ − .* ./ .^ * \ inv det`, ranges, `sqrt exp log sin … abs floor round`, `sum prod mean max min sort`, `fprintf` to any number of digits; other functions work in double), `vpa`, `digits(0)` back to IEEE. **APL bridge**: `apl('+/⍳10')` and `apl('name', value)` in MATLAB; `⎕MATLAB 'x'` and `'x' ⎕MATLAB value` in APL |
| 11c ✅ | MATLAB tab, round 3, for engineering problems (`examples/matlab/p01…p10`). **Linear algebra**: `sparse`, `spdiags`, `speye`, `full`, `nnz`, `gallery('poisson')`, a band solver behind `\`, `pcg` with `ichol`, the full `[U,S,V] = svd` (one-sided Jacobi), `magic`, `hilb` and other test matrices; indexed assignment in place (copy on write), so filling large matrices in loops is fast. **ODEs**: `odeset` (RelTol, AbsTol, MaxStep, Stats, Jacobian), `ode45` with MATLAB's step control and dense output, `ode23`, the stiff solvers `ode23s`/`ode15s` (Rosenbrock), `sol = ode45(…)` with `deval`. **Signals**: `fft`/`ifft` (any length), `fftshift`, `hann`/`hamming`, `filter`, `filtfilt`, `butter` (low, high, band-pass, stop), `freqz`. **Data**: `smoothdata`, `movmean`, `gradient`, `vander`, `meshgrid`, `unique`, `normcdf`/`norminv`/accurate `erf`, `fminsearch`; `integral` fixed for oscillating integrands. **Graphics**: `surf`, `mesh`, `plot3`, `contour`, `contourf`, `imagesc`, `imshow`, `pcolor`, `spy`, `quiver`, `colormap`, `colorbar`, `view`, `shading`, `axis equal/ij`, `drawnow` animation, TeX in labels. **Files**: "Load files…" also takes data (`readmatrix`, `load`), images (`imread`) and WAV sound (`audioread`, `sound`) |
| 11k ✅ | **The Sanskrit Dictionary, both ways.** The Sanskrit tab shows each stem's and root's meaning from the Sanskrit Dictionary (skd.gtnmtn.org/v2), read from its data on GitHub (`js/sanskrit/kosha.js`), with a link to all its dictionaries; every form in a derivation opens in the dictionary, which analyses it back to its stem or root. Links into Calculator+ (`#skt/decl/rAma/PUMS/rAmeRa`, `#skt/conj/1.1137/liw/P/jagAma`) open the Sanskrit tab at that table with the form's derivation shown; the dictionary uses them, and it runs this engine itself (loaded from this site) to draw its own declension and conjugation tables |
| 11l ✅ | **Dictionary tab** (`js/ui/dict-ui.js`, `js/lexicon/lex.js`, `css/dict.css`): one search box for the Sanskrit Dictionary (39 dictionaries; Devanagari, IAST or SLP1; the first entries of Apte, Monier-Williams, Macdonell, Cappeller; links to the declension and, for a root, the conjugation in the Sanskrit tab) and for Lexicon (lex.gtnmtn.org: French, German, Spanish, Russian ↔ English from Wiktionary, with examples, pronunciation, inflection tables, and inflected forms found: *allions* → *aller*, *шёл* → *идти*). Both read their data from GitHub in small pieces. Links: `#dict/fr/aller`, `#dict/en-de/house`, `#dict/sa/rAma` |
| 11m ✅ | **Bhagavad Gītā link**: the Dictionary tab shows where a Sanskrit word occurs in the Gītā (`data/gita/concordance.json`, from the Interactive Bhagavad Gita's word analysis), each verse opening that verse's Grammar Lab in the Gita app (`#2.47/grammar`); the Gita's Grammar Lab in turn opens declension and conjugation tables here and checks its analyses with this engine |
| 11n ✅ | **गीता tab** (`js/ui/gita-ui.js`, `css/gita.css`, `data/gita/`): the Bhagavad Gītā verse by verse (Devanagari, IAST, word by word), padaccheda and anvaya in IAST or Devanagari, and every word analysed (meaning in the verse; noun, pronoun, compound, verb or indeclinable; stem or root with gloss; case or lakāra), ✓ where this engine derives the form. A word opens its declension or conjugation with the derivation in the Sanskrit tab and its entries in the Dictionary tab; the Dictionary tab's Gītā occurrences open here. Links: `#gita/2/47`, `#gita/2/47/karmaṇi`. Recitation, translations and commentaries stay in the Gita app (gita.gtnmtn.org), linked from each verse; the data comes from its `tools/export_calc.py` |
| 12 ✅ | **SPICE tab** (`js/spice/`, `js/ui/spice-ui.js`, `css/spice.css`): runs PSpice netlists in the page. R, C, L, K, sources with all the usual waveforms, controlled and behavioural sources, diodes, bipolar transistors (Gummel–Poon), MOSFETs (level 1), JFETs, switches, lossless lines, subcircuits and libraries; `.OP .DC .AC .TRAN .TF .NOISE .FOUR .STEP .TEMP`; plots with Probe expressions and two cursors. Reads traces exported from PSpice and draws them over its own results. `spice`, `spicetrace` and `spiceread` in the MATLAB tab. |
| 13 ✅ | **Complex linear algebra in the MATLAB tab** (`js/matlab/clinalg.js`, `complex.js`): complex `svd`, eigenvectors of complex and real nonsymmetric matrices (with left eigenvectors), column-pivoted `qr`, `lu`, `chol`, `hess`, `schur`; `sqrtm`, `logm`, `A^p`, `a^A`; `norm`, `cond`, `rank`, `pinv`, `null`, `orth`; hyperbolic, inverse and polynomial functions of complex numbers. Functions that cannot take complex input say so. `spline`/`pchip` pp-form with `ppval`, `mkpp`, `unmkpp`. |
| 14 ✅ | **Complex matrices at any precision** on the Linear algebra tab (`js/linalg/complex.js`): QR by Householder, Givens and Gram–Schmidt, Hessenberg and Schur forms, eigenvalues with eigenvectors, Hermitian Jacobi, the Businger–Golub SVD, rank, solve and least squares, LU, Cholesky, determinant. The matrix panel shows complex matrices as a + bi. |
| 15 ✅ | **Sanskrit engine checked and corrected** against 5,100 forms of the Siddhāntakaumudī and Kāśikā (from Vidyut's test data, `tests/data/sanskrit-forms.json`): verbs 69% → 99.9%, nouns 85% → 98%; `Tinanta.apln` rewritten, with every optional rule explored. |
| 16 ✅ | **Whole tables compared.** Every verb table and 853 nouns against a second source; 3,700 missing tables added; the गीता tab gives each word's reading in its verse from the Digital Corpus of Sanskrit (Oliver Hellwig, CC BY 4.0), derived by the engine where it covers the form. |

## Credits

The arithmetic uses [decimal.js](https://github.com/MikeMcl/decimal.js) (MIT), loaded from jsDelivr through the import map in `index.html`.
The display font is [DSEG](https://github.com/keshikan/DSEG) (OFL).
The word readings of the गीता tab follow the [Digital Corpus of Sanskrit](https://github.com/OliverHellwig/sanskrit) (Oliver Hellwig, CC BY 4.0).
The keyboard layout follows the HP-15C. This project is not affiliated with HP.
