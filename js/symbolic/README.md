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
| `diff.js` | `diff` (nth derivative), `subst`, `taylor` |
| `poly.js` | Polynomials over ℚ: division, GCD, square-free and complete factorization, `factor`, `cancel`, `apart` |
| `solve.js` | `solve` (roots in radicals), `solveLinear`, `evalC` (complex value) |

## Representation

Subtraction is `a + (−1)·b`, division is `a·b^(−1)`, `exp(x)` is `e^x`, `sqrt(x)` is `x^(1/2)`. `simplify` makes the form canonical: sums and products are flattened and sorted, numbers are combined exactly, like terms (2x + 3x) and like factors (x·x²) merge, and a number times a sum distributes (2(x+1) = 2x + 2). It never multiplies out sums; that is `expand`.

Exact values: radicals are reduced (√12 = 2√3, 2^(−1/2) = √2/2), odd roots of negatives are real ((−8)^(1/3) = −2), sin/cos/tan at multiples of π/6 and π/4, inverse trig at 0, ½, 1, Γ at integers and half-integers, ζ at even positive and non-positive integers (from exact Bernoulli numbers), log₁₀ of powers of 10, e^(ln x) = x, ln(e^x) = x, and odd/even symmetry (sin(−x) = −sin x).

## Compiling to a program

`install(expr, label)` writes `LBL label · [RAD] · [STO .0] · body · RTN` at the end of program memory, replacing a program the tab wrote at that label before (it won't overwrite one you keyed in). x is kept in R.0; x1 … x9 are read from R.1 … R.9, which is where the systems solvers on the Roots tab put the components. RAD is set when the expression uses trig, because the engine works in radians.

The body is postfix code. For each two-operand step the operand that needs more stack is evaluated first (Sethi–Ullman numbering), so most expressions fit the 4-level stack. When one doesn't, the right operand is parked in a scratch register (R9, R8, … R2) and recalled. The tests check 40 random expressions, and one that forces a spill, against direct evaluation to 40–45 digits.

## Derivatives and Taylor series (Phase 5a-2)

`diff(f, x, n)` applies the sum, product and general power rules ((bᵉ)' = bᵉ(e' ln b + e b'/b)) and the chain rule with a table of outer derivatives: the elementary functions, Γ' = Γψ, (ln Γ)' = ψ, erf, erfc, Ei, E₁, Si, Ci, the elliptic integrals K(m) and E(m), Bessel functions (A&S 9.1.27, 9.6.26: J′ₙ = (Jₙ₋₁ − Jₙ₊₁)/2 and so on) and the orthogonal polynomials (A&S 22.8), and ∂B(a,b)/∂a = B(a,b)(ψ(a) − ψ(a+b)). Each step is simplified, so repeated derivatives stay small. Derivatives with respect to a Bessel order or polynomial degree are refused.

`taylor(f, x, a, m)` takes exact derivatives, substitutes x = a, and divides by k!. If a derivative isn't defined at a (sin(x)/x at 0, for instance) it says so instead of guessing; removable singularities need limits, which come later.

Simplification also gained: Pₙ, Tₙ, Hₙ, Lₙ of integer degree n ≤ 60 become explicit polynomials (A&S 22.7 recurrences, exact rationals), Jₙ(0) and Iₙ(0), and J₋ₙ = (−1)ⁿJₙ, Y₋ₙ = (−1)ⁿYₙ, I₋ₙ = Iₙ, K₋ₙ = Kₙ for integer n. A sum that would print with a leading minus is printed lowest power first (1 − x², 1 − 3x + 3x²/2 − x³/6).

The tests check 30 random derivatives against a five-point difference at 50 digits, and A&S series such as J₀(x) = 1 − x²/4 + x⁴/64 − x⁶/2304.

## Factoring, partial fractions and solving (Phase 5a-3)

**Factoring over ℚ** (`poly.js`). A polynomial becomes a rational coefficient array. Its content comes out, then Yun's square-free decomposition separates repeated factors. Each square-free part loses its rational roots (rational root theorem). What remains has degree ≥ 4 and no linear factors; its complex roots are found with Laguerre's method at extra precision, grouped into real roots and conjugate pairs, and products of groups are tried in order of size. For a true factor g, lc(f)·Π(x − rᵢ) has integer coefficients, so each candidate is rounded and **checked by exact division**: precision only proposes factors, exact arithmetic decides. This is the numerical alternative to Berlekamp–Zassenhaus; it is fast for the sizes a calculator meets (up to about 20 root groups). Homogeneous polynomials in two variables (x² − y², 6x² − 5xy + y²) are factored by setting y = 1 and restoring the powers of y.

**CANCEL** puts a rational function over one denominator and divides out the GCD. **APART** divides off the polynomial part, factors the denominator into irreducible fᵢ^mᵢ, separates coprime pieces with the extended Euclidean algorithm (N/(AB) = (Nt mod A)/A + …), and expands each N/fᵐ in powers of f.

**SOLVE** (`solve.js`) factors first, so rational roots come out exactly and only irreducible factors need formulas: the quadratic formula; Cardano for a cubic with one real root, and the trigonometric form 2√(−p/3) cos(⅓ arccos(…) − 2πk/3) when all three roots are real (the *casus irreducibilis*, where Cardano would need complex cube roots); Ferrari for quartics, using a rational root of the resolvent cubic when there is one. By Abel–Ruffini there is no general formula from degree 5, so those factors get numeric roots at P digits, marked ≈. Every exact root is also evaluated (`evalC`) so its value is shown; the tests substitute each root back and require |p(r)| < 10⁻⁴⁰.

**Linear systems**: equations separated by `;`, solved by Gauss–Jordan elimination with exact fractions; free variables give a parametric solution, and inconsistent systems are reported.

**i**: `i` (or `I`) is √−1. i² = −1, √−12 = 2√3·i, and complex roots print with i. EVAL and programs stay real and refuse expressions containing i.
