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

<!-- phase 11o problems -->

:::solution of=nystrom
**Method.**
:::steps
1. With nodes $s_j$ and weights $w_j$, require $y_i - \sum_j K(s_i, s_j)\,w_j\,y_j = f(s_i)$: a linear system $(I - KW)\mathbf y = \mathbf f$.
2. The error of the solution is of the order of the quadrature error: $O(h^2)$ for the midpoint rule, and spectrally small for Gauss.
3. The Gauss nodes and weights come from the Golub–Welsch eigenvalue problem ({{problem:golubwelsch}}), mapped to $[0, 1]$.
:::

**Program.**

```matlab-file nystrom_fredholm.m
%% A Fredholm equation of the second kind by Nystrom's method
% y(t) - int_0^1 t*s*y(s) ds = f(t), with f chosen so that y = exp(t)
f = @(t) exp(t) - t;                      % since int_0^1 s*exp(s) ds = 1
for N = [4 8 16]
    [s, w] = deal(((1:N)' - 0.5)/N, ones(N,1)/N);   % midpoint rule
    K = s*s';                                % K(t_i, s_j) = t_i s_j
    y = (eye(N) - K.*w') \ f(s);             % collocate at the nodes
    fprintf('midpoint N=%2d  max error %.3e\n', N, max(abs(y - exp(s))));
end
for N = [2 3 4]                              % Gauss-Legendre nodes on [0,1]
    b = 0.5./sqrt(1 - (2*(1:N-1)).^(-2)); [V, D] = eig(diag(b,1) + diag(b,-1));
    s = (diag(D) + 1)/2; w = V(1,:)'.^2;
    y = (eye(N) - (s*s').*w') \ f(s);
    fprintf('Gauss    N=%2d  max error %.3e\n', N, max(abs(y - exp(s))));
end
```

```matlab
nystrom_fredholm
```

**Check.** The midpoint errors fall by 4 per doubling of $N$; Gauss with 4 points is already at $10^{-8}$. Nyström's method also gives the solution between the nodes, by using the equation itself as the interpolation formula, $y(t) = f(t) + \sum_j K(t, s_j)w_jy_j$:

```matlab
N = 4; b = 0.5./sqrt(1 - (2*(1:N-1)).^(-2)); [V, D] = eig(diag(b,1) + diag(b,-1));
s = (diag(D) + 1)/2; w = V(1,:)'.^2; f = @(t) exp(t) - t;
y = (eye(N) - (s*s').*w') \ f(s); t = 0.3; abs(f(t) + t*s'*(w.*y) - exp(t))
```

**Discussion.** Integral equations of the second kind are well posed — the operator $I - K$ is a compact perturbation of the identity — so a good quadrature rule gives a good solution, with the accuracy of the rule. Equations of the *first* kind, $\int K y = f$, are ill-posed: their discretizations have rapidly decaying singular values and need regularization ({{problem:tikhonov}}).
:::

:::solution of=volterra
**Method.**
:::steps
1. At $t_i$ the integral over $[0, t_i]$ uses only the values $y_0, \dots, y_i$: the trapezoidal rule gives $y_i = 1 + h\big(\tfrac12y_0 + y_1 + \dots + y_{i-1} + \tfrac12y_i\big)$.
2. The unknown $y_i$ appears only with weight $h/2$, so each step solves a scalar equation: the system is lower triangular.
3. The error should be $O(h^2)$.
:::

**Program.**

```matlab-file volterra_trapezoid.m
%% A Volterra equation of the second kind: marching with the trapezoidal rule
% y(t) = 1 + int_0^t y(s) ds, whose solution is exp(t)
for N = [10 20 40 80]
    h = 1/N; y = zeros(N+1,1); y(1) = 1;
    for i = 2:N+1
        S = h*(y(1)/2 + sum(y(2:i-1)));      % the known part of the trapezoidal sum
        y(i) = (1 + S) / (1 - h/2);          % the new value appears with weight h/2
    end
    fprintf('N=%3d   error at t=1: %.3e\n', N, abs(y(end) - exp(1)));
end
```

```matlab
volterra_trapezoid
```

**Check.** The errors fall by 4 per doubling. For this kernel the method is equivalent to the trapezoidal rule for $y' = y$ — differentiate the equation — so the step factor is $(1 + h/2)/(1 - h/2)$:

```matlab
h = 0.1; ((1 + h/2)/(1 - h/2))^10 - exp(1)
```

**Discussion.** Volterra equations are the integral form of initial-value problems, with memory: the kernel $K(t, s)$ weighs the whole past. The lower-triangular structure makes every quadrature rule into a marching scheme, and the work grows like $N^2$ because each step sums over all earlier values (unless the kernel has special structure, such as a convolution).
:::

:::solution of=hpintegrate
**Method.**
:::steps
1. $dx/du = \frac{3(b-a)}4(1 - u^2)$ vanishes at both ends, so the transformed integrand $f(x(u))\,x'(u)$ is better behaved near the endpoints: here $f \sim x^{-1/2}$ and $x \sim (1+u)^2$, so the singularity disappears.
2. The midpoint rule never evaluates the endpoints, where $f$ may be infinite.
3. Compare the errors for $n = 8, 32, 128, 512$.
:::

**Program.**

```matlab-file hp15c_integrate.m
%% Integrating like the HP-15C: substitute, then never sample an endpoint
f = @(x) 1./sqrt(x);                         % integrable singularity at x = 0; exact integral 2
a = 0; b = 1;
x = @(u) (a+b)/2 + (b-a)/4*u.*(3 - u.^2);    % maps [-1,1] onto [a,b] with dx/du = 0 at the ends
dx = @(u) 3*(b-a)/4*(1 - u.^2);
g = @(u) f(x(u)).*dx(u);
for n = [8 32 128 512]
    u = -1 + (2*(1:n) - 1)/n;                 % midpoints: the endpoints are never used
    Iu = 2/n*sum(g(u));
    xm = a + (b-a)*((1:n) - 0.5)/n;           % plain midpoint rule in x, for comparison
    Ix = (b-a)/n*sum(f(xm));
    fprintf('n=%4d   substituted %.10f (err %.1e)   plain %.10f (err %.1e)\n', n, Iu, abs(Iu-2), Ix, abs(Ix-2));
end
```

```matlab
hp15c_integrate
```

**Check.** With the substitution the error falls by 16 per factor of 4 in $n$ — second order, as for a smooth integrand — while the plain midpoint rule converges only like $n^{-1/2}$, the size of the neglected piece near the singularity. Calculator+'s `integral` uses the same substitution (as MATLAB's `quadgk` does):

```matlab
integral(@(x) 1./sqrt(x), 0, 1) - 2
```

**Discussion.** Kahan's design for the HP-34C (*Handheld calculator evaluates integrals*, HP Journal, August 1980) had to work on a machine with almost no memory and users who would integrate anything. The substitution makes $dx/du$ vanish quadratically at both ends, which tames integrable endpoint singularities, and the sampling points never include an endpoint, so $\int_0^1 \ln x\,dx$ or $\int_0^1 \sin x/x\,dx$ cause no division by zero. The calculator combined it with Romberg-style extrapolation on nonuniformly spaced samples; the same idea, pushed to a double-exponential substitution, gives tanh-sinh quadrature ({{problem:tanhsinh}}).
:::
