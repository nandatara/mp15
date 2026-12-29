# Calculator+ — TODO for next time

Status on 28 December 2026: phases 1–14 done; the app is served from https://sc.gtnmtn.org/. The Sanskrit tab and the Sanskrit Dictionary are linked both ways (11k); the Dictionary tab searches the Sanskrit Dictionary and Lexicon (English ↔ French, German, Spanish, Russian) (11l); the गीता tab reads the Bhagavad Gītā with every word analysed (11m, 11n). The MATLAB Handbook is complete: a seven-section primer and four problem sets plus 22 added problems (128 graded problems with solutions), 327 pages, in the Handbooks tab and as a PDF. The two MP-15 handbooks are rebuilt and current, with full bookmarks, and the Handbooks tab reads them with a table of contents, page box and text search.
The Sanskrit tab now has declension, conjugation in all ten lakāras, the Dhātupāṭha browser, and the Aṣṭādhyāyī with page images and commentaries.

## Waiting for your input
- [ ] Your further input on the Sanskrit tab and on Calculator+ as a whole.
- [x] **The name.** Settled (23 December): you are happy with the name as it is.
- [x] **Dhātupāṭha data.** All 2,212 lexical roots entered (28 December); `Dhatu.apln` is built from the JSON alone (`make-dhatu.py --full`).
- [ ] **Karma review.** 794 roots carry a draft label made from the meanings. Check the 7 undecided and 86 low-confidence rows in `karma-review.csv`, apply them with `apply_review.py`, then rebuild `Dhatu.apln`, the verb forms and the Gita data once more.
- [ ] Fill in the SK serials (all 0 now).
- [ ] Check that the "Explore Commentaries" link over the page images sits on the words on several pages.

## MATLAB tab (phase 11)
- [ ] Run your Chapra 5th-edition M-files against the book's worked examples; report anything that fails or prints differently.
- [x] 11b: editor line numbers and error jump; `%%` sections; `subplot`, `figure(n)`, `stem/bar/stairs`; Save PNG and session; `digits(n)`; the APL bridge.
- [x] 11c: sparse helpers, `pcg`/`ichol`, full `svd`, `odeset`, `ode23`, `ode23s`/`ode15s`, `fft`/`ifft`, `butter`/`filter`/`filtfilt`, `smoothdata`, `surf`/`mesh`/`contour`/`imagesc`/`quiver`, data, image and WAV files; ten worked problems in `examples/matlab`.
- [ ] Next, as your files need them: true sparse storage (beyond ~5000 unknowns), a true BDF/NDF `ode15s` (it is a Rosenbrock method now), colour images (3-D arrays), lighting on surfaces. (Done since: complex `\`, `inv`, `eig`; `gmres`/`bicgstab`; `fft2`.)
- [x] MATLAB Handbook (11d): design (build, PDF, Handbooks tab, primer sections 1–2, six first problems).
- [x] Batch 1 (11e): 25 problems in seven subjects, graded, solved and tested (107 pages). Engine: balanced `roots`/`eig`, true single precision, `besselj`, `ellipke`, `eigs`, `numgrid`/`delsq`, `dde23`, `qr(A,0)`, `expm`, `null`/`orth`, `vecnorm`, `isequal`, `rng`, `sech` and relatives; fixed `1./x` and `x([1 end])`.
- [x] Batch 1 programs (11f): the problem set's 25 `.m` files in `docs/handbooks/matlab/problemset`, each shown and run in its solution with a note (131 pages). Engine: clamped `spline`, single-precision `lu`, `vpa('…')`, `lines`, `xline`/`yline`, `legend` from DisplayName; fixed options after a line spec in `plot`.
- [x] Batch 2 (11g): "Linear Algebra & Krylov Methods", 25 problems in Sections 9–13 with solutions built on the set's `s2_p*.m` programs (`docs/handbooks/matlab/problemset2`), 179 pages. Engine: `gmres`, `bicgstab`, `sprandn`, SVD-based `pinv`; fixed `tril`/`triu`, the `'all'` option; complex `eig` (Hessenberg + shifted QR), and complex `diag`, `det`, `trace`, `sort`, `prod`, `cumsum`/`cumprod`, `dot`, `inv`, `\`.
- [x] 11o: fixes found by running a 110-problem numerical analysis course: `[L,U,p] = lu(A,'vector')`; `find(x,k,'last')`; `linprog` uses Dantzig's rule with a Bland fallback (it cycled on a degenerate minimax LP); `integral` uses quadgk's endpoint transform (1/√ singularities at the ends now converge); complex `qr`, column-pivoted `[Q,R,E] = qr(A)` and `qr(A,0)` with a permutation vector; generalized `eig(A,B)`; `odeset('Events',…)` for `ode45`/`ode23` with `[t,y,te,ye,ie]`; `trapz`/`cumtrapz` along a dimension and with a scalar spacing; complex `polyval`, `mat2str`, `tril`/`triu`.
- [x] 11o: 22 problems added to the MATLAB Handbook (from the 110-problem numerical analysis course), each with a worked solution checked by `build.mjs`: Horner near a multiple root; CSTR steady states; Aitken/Steffensen; Newton at a double root; Durand–Kerner; two-link arm; periodic spline; Chebyshev economization; Nyström (Fredholm); Volterra; HP-15C-style integration; Robertson; Adams–Bashforth–Moulton; RK order conditions; creep rupture with an ODE event; spring–mass chain `eig(K,M)`; tapered column buckling; Sturm bisection; eigenvalue sensitivity (Jordan block); Hessenberg + shifted QR; KKT Newton; Gibbs and sigma factors. 128 problems, 327 pages.
- [x] 11o: the Handbooks tab's contents list no longer jumps: a clicked entry stays under the pointer when chapters expand or collapse, and in the PDF handbooks the list does not reshape while the pointer is over it (only the highlight moves; it catches up when the pointer leaves).
- [x] 11p: **APL Idioms** handbook in the Handbooks tab — 420 idioms in 14 categories in the spirit of APLcart (`docs/handbooks/apl/idioms.txt`, built and checked by `build.mjs`), searchable by words or glyphs, each with its example run and a *Try in the APL tab* button. APL engine: monadic `≠` (unique mask), dyadic `?` (deal), `f⍤g` atop, `f⌺s` stencil (odd sizes, movement 1).
- [ ] APL engine: evaluate strictly right to left within a statement (now parenthesised expressions and names to the left are evaluated first, so `(…V…)/V←⍳I` fails); `⍣¯1` inverses; even stencil sizes and movements; complex numbers.
- [x] Phase 13: complex `svd`, eigenvectors, pivoted `qr`, `lu`, `chol`, `hess`/`schur`, `sqrtm`/`logm`/`A^p`, and `norm`, `cond`, `rank`, `pinv`, `null`, `orth`, `kron`, `roots`, `sinh` … on complex input (about 60 functions used the real part without saying so); `spline`/`pchip` pp-form, `ppval`, `mkpp`, `unmkpp`.
- [x] Phase 14: complex matrices in the multiprecision Linear algebra tab: 17 keys (QR three ways, Schur, eigenvalues and eigenvectors, Hermitian Jacobi, SVD, rank, solve and least squares, LU, Cholesky, determinant), complex display in the matrix panel, the Fourier and random complex matrices in the Library.
- [ ] Complex values with `digits(n)` in the MATLAB tab (still an error there; the methods in `js/linalg/complex.js` could serve it).
- [ ] `svd`/`cond` of large real matrices is slow (order 900: about 90 s, one-sided Jacobi); reduce to bidiagonal form first.
- [x] Batch 3 (11h): "Optimization & Stochastic Methods", 25 problems in Sections 14–18 with solutions built on the set's `s3_p*.m` programs (`docs/handbooks/matlab/problemset3`), 225 pages. Engine: new `optim.js` with `linprog` (two-phase simplex), `optimoptions`, `dct`/`idct`, `rms`, `pdist2`, `exprnd`, `prctile`/`quantile`; `histogram`; `conv` 'same'/'valid'; `fzero` and `fminsearch` exitflag/output; `plot(x, Y)` plots the rows of Y when they match x.
- [x] Batch 4 (11i): "ODEs, PDEs, FEM & Spectral Methods", 25 problems in Sections 19–23 with solutions built on the set's `s4_p*.m` programs (`docs/handbooks/matlab/problemset4`); the handbook now has 106 problems, 271 pages. Engine: `fft2`/`ifft2`.
- [x] Primer sections 3–7 (11j): plotting, scripts and functions, decisions and loops, numerical methods, Calculator+ extras. Engine: `xor`; `integral` adaptive on infinite intervals (was a fixed 400-point rule, 4e-6 error); `vpa` recognizes p/q, π, e and √n and shows its own digits; a new plot with hold off resets the axes (title, labels, grid, log scales) as in MATLAB; `sprand` follows `rng`. `render-figures.py` redraws a figure whenever its data changes (figures are numbered in book order).
- [x] MP-15 handbooks (11j): rebuilt on the current engine (all 125 examples verified, text unchanged), a PDF bookmark for every problem; the Handbooks tab's PDF viewer has a three-level contents tree that follows the page, page numbers, a page box and text search.
- [x] Phase 12: **SPICE tab** — PSpice netlists run by a simulator written for Calculator+ (`js/spice`), Probe-style plots, import of Probe text/CSV/CSDF/.OUT data with the difference shown, `spice`/`spicetrace`/`spiceread` in MATLAB. 14 example circuits, tests in `tests/spice.test.js`.
- [ ] SPICE, as your circuits need them: compare with real PSpice runs and your own `.lib` files; `LAPLACE` sources; `.MC`/`.WCASE`/`.SENS`; MOSFET level 3; lossy lines; a SPICE handbook in the HP-15C style.
- [ ] `.gitignore` ends with `*.m`, so the test programs in `tests/matlab/` are not on GitHub (22 tests fail in a fresh clone). Adding the line `!tests/matlab/*.m` after it fixes that.
- [ ] Multiprecision: more functions in decimal (`polyval`, `norm`, `roots` …); elementary functions on the decimal path with complex results.
- [x] Dhātupāṭha: the full JSON (2,212 roots) — `Dhatu.apln` built from the JSON alone.

## Sanskrit engine
- [x] **Correctness (28 December).** Conjugation and declension checked against 5,100 forms from the Siddhāntakaumudī and Kāśikā (Vidyut's test data): verbs 69% → 99.9%, nouns 85% → 98%. `Tinanta.apln` rewritten; new test `sanskrit-sourced.test.js`.
- [ ] Look over the 24 roots whose seṭ/aniṭ class disagrees with the printed accents (`ITFIX` in `Tinanta.apln`), and correct them in the JSON if you agree.
- [ ] Passive and impersonal (karmaṇi, bhāve): yak, ciṇ, and the karma labels.
- [x] **Second comparison (28 December).** Every verb table (232,000 cells) and 853 nouns against the ashtadhyayi.com tables: about 35 corrections, 3,700 missing tables added; `sanskrit-corrections.test.js`.
- [ ] Nouns: neuter adjectives in -i/-u with the masculine option (7.1.74), añc stems, compounds in -duh, -vāh, -div.
- [ ] The few forms still open are listed at the end of `apl/sanskrit/README.md`.
- [ ] leṭ for the athematic gaṇas; the sip of 3.1.34 (*bhaviṣati*).
- [ ] Upasargas, with ṇatva and ṣatva (*praṇayati, niṣīdati*).
- [ ] Derived roots: ṇic causative, san desiderative, yaṅ intensive (sanādyantā dhātavaḥ 3.1.32).
- [ ] asmad/yuṣmad by derivation (their forms, now with the enclitics *mā, me, naḥ, vaḥ* …, are still a table).
- [ ] Compounds (samāsa, 2.1.3–2.2.38), useful for the Hitopadeśa samāsa project.
- [ ] Kṛdanta and taddhita forms, step by step (later).

## Sanskrit tab
- [ ] Sandhi pad: type two words and see the joined form with its derivation. This was in the original 10f plan and is not built yet.
- [ ] Aṣṭādhyāyī view:
  - For each sūtra, list the engine rules that apply it and example forms that use it.
  - Possibly padaccheda and meaning as text, if that data is available.
- [ ] Check the layout on a phone.
- [ ] Once the full sūtra texts are in derivations, decide whether `js/sanskrit/sutras.js` (short IAST names) is still needed.

## Calculator+ in general
- [ ] Offline use: put `decimal.mjs` in `vendor/` and point the import map at it.
- [ ] Review the other tabs after the Sanskrit work (no regressions are known; the tests pass).

## How a delivery ends
Unzip over `C:\Users\taran\Documents\Projects\mp15`, run `npm test`, then `git add -A`, `git commit -m "…"` and `git push`.
