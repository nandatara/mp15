# Solutions: Differentiation and Quadrature

:::solution of=romberg
**Method.**
:::steps
1. The trapezoid rule with $2^j$ panels, $T_{j,0}$, has an error expansion in even powers of $h$.
2. Richardson extrapolation removes them one at a time: $T_{j,k} = T_{j,k-1} + \dfrac{T_{j,k-1} - T_{j-1,k-1}}{4^k - 1}$.
3. Stop when two successive diagonal entries agree to $10^{-14}$; compare with `ellipke(k^2)` (which takes $m = k^2$).
:::

```matlab-file rombergK.m
function [K, T] = rombergK(k, jmax)
% ROMBERGK  K(k) = int_0^(pi/2) dt/sqrt(1 - k^2 sin^2 t) by Romberg extrapolation.
f = @(t) 1./sqrt(1 - k^2*sin(t).^2);
a = 0; b = pi/2; T = zeros(jmax);
T(1, 1) = (b - a)/2*(f(a) + f(b));
for j = 2:jmax
  h = (b - a)/2^(j - 1);
  T(j, 1) = T(j - 1, 1)/2 + h*sum(f(a + h*(1:2:2^(j - 1))));
  for m = 2:j, T(j, m) = T(j, m - 1) + (T(j, m - 1) - T(j - 1, m - 1))/(4^(m - 1) - 1); end
  if abs(T(j, j) - T(j - 1, j - 1)) < 1e-14*abs(T(j, j)), T = T(1:j, 1:j); break, end
end
K = T(end, end);
end
```

```matlab
fprintf('theta0   Romberg K          ellipke            rows   period / small-angle period\n')
for th0 = [10 60 120 170 179]
  k = sin(th0*pi/360); [K, T] = rombergK(k, 20);
  fprintf('%5d   %.15f  %.15f  %3d   %.6f\n', th0, K, ellipke(k^2), size(T, 1), 2*K/pi)
end
```

**Discussion.** For moderate amplitudes Romberg reaches full precision in a handful of rows. In fact the plain
trapezoid rule is already converging geometrically here, because the integrand is smooth and periodic (it
extends to an even function of period $\pi$), and the trapezoid rule is spectrally accurate for such
integrands; extrapolation adds little. Near $\theta_0 = 180°$, $k \to 1$ and the integrand develops a
logarithmic peak at $\pi/2$; convergence slows and more rows are needed. The last column shows the period
lengthening: at $170°$ the pendulum takes 2.4 times as long as the small-angle formula predicts, and at
$179°$ almost four times.

**The problem set's program.** It prints the whole Romberg table for $\theta_0 = 90°$ with six rows; the error, $1.3\times10^{-9}$, would reach rounding level with two or three more rows.

```matlab-file p16_romberg_pendulum.m
%% Problem 16: Romberg Integration for the Large-Amplitude Pendulum
clear; clc;

theta0 = pi / 2; % 90-degree release angle
k = sin(theta0 / 2);
f = @(th) 1 ./ sqrt(1 - k^2 * sin(th).^2);
a = 0; b = pi / 2;
M = 6;
R = zeros(M, M);

h = b - a;
R(1, 1) = 0.5 * h * (f(a) + f(b));
for m = 2:M
    h = h / 2;
    x_new = a + h : 2*h : b - h;
    R(m, 1) = 0.5 * R(m-1, 1) + h * sum(f(x_new));
    for j = 2:m
        R(m, j) = (4^(j-1) * R(m, j-1) - R(m-1, j-1)) / (4^(j-1) - 1);
    end
end

disp('Romberg Table:');
disp(R);
fprintf('MATLAB ellipke(k^2) = %.15f\n', ellipke(k^2));
fprintf('Romberg error       = %.3e\n', abs(R(M, M) - ellipke(k^2)));
```

```matlab
p16_romberg_pendulum
```
:::

:::solution of=golubwelsch
**Method.**
:::steps
1. The Legendre polynomials satisfy a three-term recurrence; its coefficients form the Jacobi matrix $J$, symmetric tridiagonal with zero diagonal and off-diagonal entries $\beta_k = k/\sqrt{4k^2 - 1}$.
2. The nodes are the eigenvalues of $J$, and the weights are $w_i = 2v_{1i}^2$, where $v_{1i}$ is the first component of the normalized $i$-th eigenvector (2 is the integral of the weight function 1 over $[-1, 1]$).
3. Test: an $n$-point rule integrates polynomials of degree $2n - 1$ exactly; and it converges fast for smooth functions.
:::

```matlab-file gausslegendre.m
function [x, w] = gausslegendre(n)
% GAUSSLEGENDRE  nodes and weights of n-point Gauss-Legendre quadrature (Golub-Welsch).
k = 1:n-1; beta = k./sqrt(4*k.^2 - 1);
J = diag(beta, 1) + diag(beta, -1);
[V, D] = eig(J);
[x, i] = sort(diag(D)); w = 2*V(1, i)'.^2;
end
```

```matlab
[x, w] = gausslegendre(5); [x w]
sum(w)
for d = [8 9 10 11]
  fprintf('degree %2d: rule %.15f  exact %.15f\n', d, w'*x.^d, (1 + (-1)^d)/(d + 1))
end
for n = [2 4 6 8 10]
  [x, w] = gausslegendre(n); fprintf('n = %2d: error for e^x %.2e\n', n, abs(w'*exp(x) - (exp(1) - exp(-1))))
end
```

**Discussion.** The 5-point rule integrates degrees up to 9 exactly and fails first at degree 10, as the
theory says. For $e^x$ the error falls faster than geometrically: the error constant contains
$1/(2n)!$. Golub and Welsch's idea turned the computation of Gaussian rules from root-finding on
polynomials, which is delicate for large $n$, into a symmetric tridiagonal eigenproblem, which is perfectly
conditioned; it works for any weight function whose three-term recurrence is known.

**The problem set's program.** It tests the 12-point rule on the oscillatory integrand $e^x\cos 10x$; the reference from `integral` agrees with the exact value $\big[e^x(\cos 10x + 10\sin 10x)/101\big]_{-1}^{1}$, so the error of $7\times10^{-8}$ is the rule's own: oscillatory integrands need more points.

```matlab-file p17_golub_welsch.m
%% Problem 17: Golub-Welsch Gauss-Legendre Quadrature
clear; clc;

n = 12;
k = 1:n-1;
beta = k ./ sqrt(4*k.^2 - 1);
J = diag(beta, 1) + diag(beta, -1);

[V, D] = eig(J);
[x, idx] = sort(diag(D));
w = 2 * (V(1, idx)'.^2);

% Test on oscillatory integral: int_{-1}^1 exp(x)*cos(10*x) dx
f = @(t) exp(t) .* cos(10 * t);
I_gl = sum(w .* f(x));
I_ref = integral(f, -1, 1, 'AbsTol', 1e-14, 'RelTol', 1e-14);

fprintf('Gauss-Legendre (n=%d): %.15f\n', n, I_gl);
fprintf('Reference integral   : %.15f\n', I_ref);
fprintf('Absolute Error       : %.3e\n', abs(I_gl - I_ref));
```

```matlab
p17_golub_welsch
```
:::

:::solution of=tanhsinh
**Method.**
:::steps
1. Substitute $x = \frac12\big(1 + \tanh(\frac\pi2\sinh t)\big)$, which maps $t \in (-\infty, \infty)$ onto $(0, 1)$ with derivative $\frac\pi2\cosh t\;\mathrm{sech}^2(\frac\pi2\sinh t)\cdot\frac12$.
2. Compute $x$ and $1 - x$ as $1/(1 + e^{\mp\pi\sinh t})$, so that neither suffers cancellation near the ends; then the weight is $\pi\cosh t\; x(1 - x)$.
3. Apply the trapezoid rule in $t$ with step $h$ over $|t| \le 4$, where the weights have fallen below $10^{-40}$; halve $h$ and watch the error.
:::

```matlab
f = @(x) log(x)./sqrt(x);
for h = [1 1/2 1/4 1/8 1/16]
  t = -4:h:4;
  x = 1./(1 + exp(-pi*sinh(t)));  y = 1./(1 + exp(pi*sinh(t)));     % x and 1 - x
  w = pi*cosh(t).*x.*y;
  ok = x > 0;
  I = h*sum(f(x(ok)).*w(ok));
  fprintf('h = %-7.4f  %3d points  I = %.15f  error %.1e\n', h, nnz(ok), I, abs(I + 4))
end
```

**Check.** `integral`, with its default relative tolerance of $10^{-6}$, gives about six digits:

```matlab
integral(f, 0, 1) + 4
```

**Discussion.** The double-exponential substitution makes the transformed integrand decay like
$\exp(-c\,e^{|t|})$ at both ends, so the endpoint singularity disappears and the trapezoid rule converges
roughly as $\exp(-c/h)$: each halving of $h$ about doubles the number of correct digits. With 65 points the
integral is correct to full precision, though $\ln x/\sqrt x$ is unbounded at 0. The care in
step 2 matters: computing $1 - x$ by subtraction would turn the nodes near $x = 1$ into exactly 1, and those
near 0 underflow gracefully only because $x$ is computed directly.

**The problem set's program.** It computes the nodes as $x = \tfrac12(1 + \tanh u)$. For negative $u$ this subtracts nearly equal numbers, so the small nodes near $x = 0$, where $\ln x/\sqrt x$ is singular, carry large relative errors, and its error stalls near $10^{-6}$ however many points are used. Computing $x = 1/(1 + e^{-2u})$ instead, as in step 2 above, removes the problem.

```matlab-file p18_tanh_sinh.m
%% Problem 18: Tanh-Sinh (Double Exponential) Quadrature
clear; clc;

f = @(x) log(x) ./ sqrt(x);
I_exact = -4;

T = 3.2;
for N = [10, 20, 40, 80]
    t = linspace(-T, T, 2*N + 1);
    h = t(2) - t(1);
    u = (pi/2) * sinh(t);
    x = 0.5 * (1 + tanh(u));
    dx = 0.5 * (pi/2) * cosh(t) ./ (cosh(u).^2);
    % Guard endpoints
    mask = (x > 0) & (x < 1);
    I_ts = h * sum(f(x(mask)) .* dx(mask));
    fprintf('N = %2d: I = %.15f, err = %.3e\n', N, I_ts, abs(I_ts - I_exact));
end
```

```matlab
p18_tanh_sinh
```
:::
