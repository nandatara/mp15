# numerics/ — phase 4

- `roots.js`: bisection, Newton (numerical derivative), secant, fixed-point iteration
- `calculus.js`: trapezoid, Simpson, Romberg, Gauss–Legendre; Richardson-extrapolated f′, f″;
  Euler, RK4 and Bulirsch–Stoer (full-precision) ODE solvers
- `fitting.js`: Newton interpolation, natural cubic spline, least-squares polynomials, polynomial
  evaluation; condition number, Jacobi, Gauss–Seidel, symmetric eigenvalues (Jacobi rotations), power method

Functions are user programs, called through `callFn(label, x)` or `callFn(label, x, y)`.

## Root finding (Phase 4c)

`rootfinding.js` holds the scalar methods and the systems; `polyroots.js` the polynomial methods. The Roots tab (`js/pad/roots.js`) wires them up.

| Group | Methods | Stack |
|---|---|---|
| Bracketing | regula falsi; Illinois, Pegasus, Anderson–Björck (repairs of the stale end); Ridders; Dekker; Brent (zeroin) | Y = a, X = b, then a label → X root, Y iterations, Z f-evaluations |
| Open | Newton (x₀), secant (x₀, x₁), Steffensen (x₀), Halley (x₀), Müller (x₀, x₁, x₂; complex points in complex mode) | same results |
| Polynomials | Laguerre, Bairstow, Durand–Kerner, companion matrix (Francis QR) | X = coefficient vector c₀…cₙ → all roots in RESULT as n×2 (re, im), Y iterations |
| Systems | Newton (finite-difference Jacobian), Broyden | X = n×1 initial guess, then the label of f₁; f₂… at the following labels; the method puts x₁…xₙ in R.1…R.n → solution in RESULT, Y iterations |

Newton and Halley take their derivatives by central differences (with a step well above the noise floor), so their evaluation counts include those calls.

Cost on Wallis's equation x³ − 2x − 5 = 0 at 50 digits (bracket [2, 3], or starting at 2):

| Method | Iterations | f-evaluations |
|---|---|---|
| Regula falsi | 116 | 118 |
| Illinois | 11 | 13 |
| Pegasus | 9 | 11 |
| Anderson–Björck | 9 | 11 |
| Ridders | 12 | 26 |
| Dekker | 8 | 10 |
| Brent | 8 | 10 |
| Newton | 7 | 21 |
| Secant | 10 | 11 |
| Steffensen | 10 | 20 |
| Halley | 5 | 13 |
| Müller (1, 2, 3) | 7 | 9 |
