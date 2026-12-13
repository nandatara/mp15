# js/library — the Library tab (Phase 7b)

No DOM here; the tab's page code is `js/ui/library-ui.js`.

| File | Contents |
|---|---|
| `matrices.js` | 19 test matrices with a note on why each is classic (Higham's Test Matrix Toolbox, Gregory & Karney, Wilkinson). `loadMatrix(id, n, 'A')` builds one at the working precision; Hilbert's inverse and Pascal are exact integers, magic squares use the Siamese (odd), complement (doubly even) and Strachey (singly even) constructions. |
| `constants.js` | Mathematical constants computed at P digits (π, e, γ, φ, Catalan's G by Ramanujan's series, ζ(3) by Apéry's series, Gauss's constant and the lemniscate constant by the AGM, Ω, the Dottie and plastic numbers by Newton's method, Γ(¼), e^π) and the CODATA 2018 physical constants: exact where the SI defines them (c, h, e, k, N_A and the derived ħ, R, F, σ), with standard uncertainties otherwise. |
| `catalogue.js` | Worked examples: section, title, optional setup (a program, a library matrix, or data), keystrokes, and the expected first digits of X or Y. `keyTokens` turns key ids into the key-cap text (`f SOLVE A`, `[J ν(x)]`). **The test suite runs every example**, so each one in the tab, and each one in the handbooks, is checked to work. |
| `items.js` | "My items": snapshots of program memory, a matrix, the Σ+ data, the registers, X, or an expression, stored as exact decimal strings in the browser and exportable to a JSON file. |
