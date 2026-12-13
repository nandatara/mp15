# js/symbolic — the symbolic engine (Phase 5)

No DOM here; the Symbolic tab's page code is `js/ui/symbolic-ui.js`.

| File | What it does |
|---|---|
| `rational.js` | Exact rationals on BigInt (`Q`), integer roots, perfect-power extraction, `SymError` |
| `expr.js` | Expression nodes (`num`, `sym`, `add`, `mul`, `pow`, `fn`), canonical keys and ordering |
| `functions.js` | The function table: arity, numeric value, keystrokes for programs, LaTeX, odd/even |
| `parse.js` | Text → tree. Implicit multiplication (`2x`, `(x+1)(x-1)`), `^` right-associative, `-x^2 = -(x^2)`, `%` = previous result, decimals exact |
| `simplify.js` | `simplify`, `expand`, `collect` |
| `print.js` | `toText` (parses back) and `toTeX` |
| `evaluate.js` | Numeric value at the working precision |
| `compile.js` | Expression → keystroke program at a label |

## Representation

Subtraction is `a + (−1)·b`, division is `a·b^(−1)`, `exp(x)` is `e^x`, `sqrt(x)` is `x^(1/2)`. `simplify` makes the form canonical: sums and products are flattened and sorted, numbers are combined exactly, like terms (2x + 3x) and like factors (x·x²) merge, and a number times a sum distributes (2(x+1) = 2x + 2). It never multiplies out sums; that is `expand`.

Exact values: radicals are reduced (√12 = 2√3, 2^(−1/2) = √2/2), odd roots of negatives are real ((−8)^(1/3) = −2), sin/cos/tan at multiples of π/6 and π/4, inverse trig at 0, ½, 1, Γ at integers and half-integers, ζ at even positive and non-positive integers (from exact Bernoulli numbers), log₁₀ of powers of 10, e^(ln x) = x, ln(e^x) = x, and odd/even symmetry (sin(−x) = −sin x).

## Compiling to a program

`install(expr, label)` writes `LBL label · [RAD] · [STO .0] · body · RTN` at the end of program memory, replacing a program the tab wrote at that label before (it won't overwrite one you keyed in). x is kept in R.0; x1 … x9 are read from R.1 … R.9, which is where the systems solvers on the Roots tab put the components. RAD is set when the expression uses trig, because the engine works in radians.

The body is postfix code. For each two-operand step the operand that needs more stack is evaluated first (Sethi–Ullman numbering), so most expressions fit the 4-level stack. When one doesn't, the right operand is parked in a scratch register (R9, R8, … R2) and recalled. The tests check 40 random expressions, and one that forces a spill, against direct evaluation to 40–45 digits.
