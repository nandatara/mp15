# numerics/ — phase 4

- `roots.js`: bisection, Newton (numerical derivative), secant, fixed-point iteration
- `calculus.js`: trapezoid, Simpson, Romberg, Gauss–Legendre; Richardson-extrapolated f′, f″;
  Euler, RK4 and Bulirsch–Stoer (full-precision) ODE solvers
- `fitting.js`: Newton interpolation, natural cubic spline, least-squares polynomials, polynomial
  evaluation; condition number, Jacobi, Gauss–Seidel, symmetric eigenvalues (Jacobi rotations), power method

Functions are user programs, called through `callFn(label, x)` or `callFn(label, x, y)`.
