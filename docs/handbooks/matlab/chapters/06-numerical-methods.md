# Numerical Methods

MATLAB's real strength is its library of numerical methods, each a single function call. This section is a
tour of the ones you will use most: polynomials, roots and minima, interpolation, integration, differential
equations, linear algebra and Fourier analysis. The problems in Parts II and III use them all, and explain how
they work.

## Polynomials

A polynomial is stored as the row vector of its coefficients, highest power first: $p(x) = x^3 - 6x^2 + 11x -
6$ is `[1 -6 11 -6]`. `polyval` evaluates it, `roots` finds its zeros (as the eigenvalues of the companion
matrix), and `poly` goes back from roots to coefficients. `conv` multiplies two polynomials.

```matlab
p = [1 -6 11 -6];
polyval(p, 4)
roots(p)
poly([1 2 3])
conv([1 1], [1 -1])
```

`polyfit(x, y, n)` fits a polynomial of degree $n$ to data by least squares:

```matlab
x = 0:5; y = [2.1 2.9 5.2 9.8 17.1 26.2];
p = polyfit(x, y, 2)
xx = linspace(0, 5); plot(x, y, 'o', xx, polyval(p, xx)), grid on, legend('data', 'quadratic fit')
```

## Roots and minima

`fzero(f, x0)` finds a zero of a function of one variable near `x0`, or inside an interval `[a b]` where $f$
changes sign; it combines bisection, the secant method and inverse quadratic interpolation (Brent's method).
`fminbnd(f, a, b)` finds a minimum on an interval, and `fminsearch(f, x0)` a minimum of a function of several
variables by the Nelder–Mead simplex method.

```matlab
f = @(x) cos(x) - x;
r = fzero(f, [0 1])
xm = fminbnd(@(x) x.^2 - 4*x + 5*sin(x), 0, 4)
banana = @(v) (1 - v(1))^2 + 100*(v(2) - v(1)^2)^2;
fminsearch(banana, [-1.2 1])
```

Options are set with `optimset`, for example `optimset('TolX', 1e-12)`, passed as the last argument.

## Interpolation

`interp1(x, y, xi)` interpolates tabulated data: linearly by default, or with `'spline'` (a cubic spline) or
`'pchip'` (a shape-preserving cubic, which does not overshoot). `spline(x, y, xi)` is the cubic spline directly.

```matlab
x = 0:5; y = [0 0 1 1 0 0];
xi = linspace(0, 5, 201);
plot(x, y, 'ko', xi, interp1(x, y, xi), xi, spline(x, y, xi), xi, pchip(x, y, xi)), grid on
legend('data', 'linear', 'spline', 'pchip')
```

The spline is smooth but overshoots the data; `pchip` keeps the shape of the data, at the price of a less
smooth curve.

## Integration

`trapz(x, y)` applies the trapezoidal rule to tabulated data. `integral(f, a, b)` integrates a function
adaptively to about 10 significant digits; the limits may be infinite.

```matlab
x = linspace(0, pi, 101);
trapz(x, sin(x))
integral(@(x) sin(x), 0, pi)
integral(@(x) 1./(1 + x.^2), -Inf, Inf) - pi
```

The function passed to `integral` must accept a vector of points and return a vector of values: use `.*`,
`./` and `.^`.

## Differential equations

`ode45(f, tspan, y0)` solves the initial value problem $y' = f(t, y)$, $y(t_0) = y_0$ with an adaptive
Runge–Kutta method. A higher-order equation is first written as a system. The pendulum $\theta'' = -\sin\theta$
becomes $y_1 = \theta$, $y_2 = \theta'$:

```matlab
f = @(t, y) [y(2); -sin(y(1))];
[t, y] = ode45(f, [0 10], [2.5; 0]);
plot(t, y(:, 1)), grid on, xlabel('t'), ylabel('\theta'), title('A large-amplitude pendulum')
numel(t)
```

Accuracy is set with `odeset('RelTol', 1e-8, 'AbsTol', 1e-10)`. For *stiff* problems, which have very
different time scales, `ode45` is forced to take tiny steps; `ode15s` and `ode23s` are designed for them:

```matlab
f = @(t, y) [-0.04*y(1) + 1e4*y(2)*y(3); 0.04*y(1) - 1e4*y(2)*y(3) - 3e7*y(2)^2; 3e7*y(2)^2];
sol = ode15s(f, [0 40], [1; 0; 0]);
sol.stats.nsteps
deval(sol, 40)'
```

This is Robertson's chemical reaction, a classic stiff test. The problem section on ODEs compares the
solvers in detail.

## Linear algebra

Beyond `A\b` (Section 2), the main factorizations are `lu`, `chol` (Cholesky, for symmetric positive definite
matrices), `qr`, `eig` (eigenvalues and eigenvectors) and `svd` (singular values), with `norm`, `cond` and `rank`
to measure matrices.

```matlab
A = [4 1 0; 1 4 1; 0 1 4];
[L, U, P] = lu(A);
norm(P*A - L*U)
eig(A)'
R = chol(A); norm(R'*R - A)
cond(hilb(8))
```

Large problems from differential equations give *sparse* matrices, mostly zeros. `spdiags`, `speye` and
`delsq` build them, `\` solves them, and `pcg` (conjugate gradients) or `gmres` solve them iteratively.

```matlab
A = delsq(numgrid('S', 32)); n = size(A, 1)
b = ones(n, 1);
x = A\b;
[x2, flag, relres, iter] = pcg(A, b, 1e-10, 500);
[norm(x - x2)/norm(x), iter]
```

## Fourier analysis

`fft(x)` computes the discrete Fourier transform. For a signal sampled at rate $F_s$, the magnitudes of the
first half of the result show its frequency content:

```matlab
Fs = 100; t = (0:255)/Fs;
x = sin(2*pi*12*t) + 0.5*sin(2*pi*30*t);
X = abs(fft(x))/numel(x)*2;
f = (0:127)*Fs/256;
plot(f, X(1:128)), grid on, xlabel('frequency (Hz)'), ylabel('amplitude')
```

The peaks are at 12 and 30 Hz, slightly spread because 256 samples do not hold a whole number of periods of
either wave (*leakage*); a window such as `hann` reduces it.

## Summary

- Polynomials: `polyval`, `roots`, `poly`, `conv`, `polyfit`.
- Equations and optimization: `fzero`, `fminbnd`, `fminsearch`; options with `optimset`.
- Data: `interp1`, `spline`, `pchip`, `trapz`; functions: `integral`.
- ODEs: `ode45` for ordinary problems, `ode15s` for stiff ones; `odeset` for tolerances.
- Linear algebra: `\`, `lu`, `chol`, `qr`, `eig`, `svd`, `cond`; sparse matrices with `delsq`, `pcg`.
- `fft` for frequency content.
