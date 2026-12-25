# Solutions: Floating-Point Arithmetic and Error

:::solution of=wilkinson
**Method.**
:::steps
1. `poly(1:20)` gives the 21 coefficients of $W$, highest power first; the coefficient of $x^{19}$ is `a(2)` $= -210$.
2. Subtract $2^{-23} \approx 1.2\times10^{-7}$ from it and find the roots of the new polynomial with `roots`, which computes the eigenvalues of the companion matrix.
3. For the condition numbers, compute $W'(k)$ exactly: $W'(k) = \prod_{j\ne k}(k-j) = (-1)^{20-k}(k-1)!\,(20-k)!$. Evaluating `polyval(polyder(a), k)` instead would suffer the very cancellation being studied.
:::

```matlab
a = poly(1:20);
a(2)
b = a;  b(2) = b(2) - 2^-23;
r = roots(b);
r(abs(imag(r)) > 1e-6)
```

Ten of the roots have become five complex pairs. The largest imaginary part is $2.81$, for a perturbation of
$10^{-7}$ in one coefficient of size 210.

```matlab
k = (1:20)';
dW = (-1).^(20 - k) .* factorial(k - 1) .* factorial(20 - k);
kappa = norm(a) * k.^19 ./ abs(dW);
[kmax, imax] = max(kappa)
plot(real(r), imag(r), 'o', 1:20, zeros(1, 20), 'k.'), grid on
xlabel('real part'), ylabel('imaginary part'), title('roots of the perturbed polynomial')
```

**Check.** The linear estimate of the shift of root $\alpha$ caused by a change $\delta$ in the coefficient of
$x^{19}$ is $\delta\,\alpha^{19}/W'(\alpha)$:

```matlab
shift = 2^-23 * k.^19 ./ abs(dW);
[k(10:16) shift(10:16)]
```

Shifts predicted to be larger than the spacing between the roots (1) cannot be small changes of a real root:
neighbouring roots collide and leave the real axis as complex pairs, which is what `roots` found for roots
10 to 19.

**Discussion.** The roots of $W$ are well separated, yet they are wildly sensitive to its coefficients: the
condition number reaches $5\times10^{28}$ at $\alpha = 16$. Wilkinson found this by accident in 1959 and
later called it the most traumatic experience of his career as a numerical analyst. The moral is about
*representation*: the monomial coefficients of a polynomial are a terrible way to specify its roots. Note also
that `poly(1:20)` itself is not exact (its coefficients reach $10^{19} > 2^{53}$), so even `roots(poly(1:20))`
is accurate only to about $10^{-3}$.

**The problem set's program.** It evaluates $W'(k)$ with `polyval(polyder(a), k)`, which suffers the cancellation discussed above; the condition numbers it prints still agree with the exact factorial formula to two or three digits, enough for their purpose. The figure shows the exact and the perturbed roots together.

```matlab-file p01_wilkinson_polynomial.m
%% Problem 1: Wilkinson's Polynomial & Root Sensitivity
clear; clc; close all;

n = 20;
a = poly(1:n);                 % Exact coefficients of prod_{k=1}^{20} (x - k)
r_exact = 1:n;

% Perturb the x^19 coefficient (index 2 in MATLAB) by -2^(-23)
a_pert = a;
a_pert(2) = a_pert(2) - 2^(-23);
r_pert = roots(a_pert);

% Compute theoretical condition numbers kappa_i = ||a||_2 * |alpha_i|^19 / |W'(alpha_i)|
dW = polyder(a);
norm_a = norm(a, 2);
kappa = zeros(1, n);
for i = 1:n
    alpha = r_exact(i);
    kappa(i) = norm_a * abs(alpha)^(n-1) / abs(polyval(dW, alpha));
end

% Plot roots in the Argand plane
figure('Name', 'Wilkinson Polynomial Roots');
plot(real(r_exact), imag(r_exact), 'bo', 'MarkerSize', 7, 'LineWidth', 1.5); hold on;
plot(real(r_pert), imag(r_pert), 'rx', 'MarkerSize', 8, 'LineWidth', 1.5);
grid on; xlabel('Re(z)'); ylabel('Im(z)');
title('Wilkinson Polynomial: Exact vs. Perturbed Roots (\delta a_{19} = -2^{-23})');
legend('Exact roots (1..20)', 'Perturbed roots', 'Location', 'Best');

fprintf('Root\tCondition Number (kappa_i)\n');
for i = 1:n
    fprintf('%2d\t%.3e\n', i, kappa(i));
end
```

```matlab
p01_wilkinson_polynomial
```
:::

:::solution of=heron
**Method.**
:::steps
1. Evaluate Heron's formula directly in double precision.
2. Kahan's version: sort the sides so that $a \ge b \ge c$; the area is a quarter of the square root of the product of $a+(b+c)$, $c-(a-b)$, $c+(a-b)$ and $a+(b-c)$, with the parentheses exactly as written.
3. For a reference, run the same formula with `digits(50)`: Calculator+ then computes in 50-digit decimal arithmetic.
:::

```matlab
a = 1e8; b = 1e8 + 1e-7; c = 2e-7;
s = (a + b + c)/2;
heron = sqrt(s*(s - a)*(s - b)*(s - c))
x = sort([a b c], 'descend'); A = x(1); B = x(2); C = x(3);
kahan = sqrt((A + (B + C))*(C - (A - B))*(C + (A - B))*(A + (B - C)))/4
```

Now 50 digits, with the sides exactly as written in decimal:

```matlab
digits(50)
a = 1e8; b = 1e8 + 1e-7; c = 2e-7;
s = (a + b + c)/2;
exact = sqrt(s*(s - a)*(s - b)*(s - c))
digits(0)
```

**Check.** Kahan's value differs from the 50-digit one by 1.5%, and Heron's by 14%. Kahan's formula is not at
fault: the double nearest $10^8 + 10^{-7}$ is $10^8 + 7\times2^{-26}$, because the spacing of the doubles near
$10^8$ is $2^{-26} \approx 1.5\times10^{-8}$. The stored $b - a$ is therefore $1.043\times10^{-7}$, not
$10^{-7}$:

```matlab
b = 1e8 + 1e-7;
b - 1e8
7*2^-26
```

The area of the triangle whose sides are the stored doubles, computed in 50 digits, is Kahan's value:

```matlab
digits(50)
a = 1e8; b = 1e8 + 7*2^-26; c = 2e-7;
s = (a + b + c)/2;
stored = sqrt(s*(s - a)*(s - b)*(s - c))
digits(0)
```

So Kahan's formula gives the right answer for the data it was given; the data had already lost 4% of
$b - a$ when it was typed in. Heron's formula is wrong even for that data.

**Discussion.** In $s - a$ and $s - b$ Heron's formula subtracts numbers of size $10^8$ that agree to about
fifteen digits; the rounding error of $s$ (about $10^{-8}$) is as large as the differences, and the area
comes out with no correct digits. Kahan's arrangement never subtracts two rounded quantities: $a - b$ is
exact when $a$ and $b$ are within a factor of two (Sterbenz's lemma), and every other operation has a small
relative error. Raising the precision cures the symptom; rearranging the formula cures the disease.

**The problem set's program.** Its reference uses `vpa`, which in MATLAB needs the Symbolic Math Toolbox; Calculator+'s `vpa` computes in 32-digit decimal arithmetic, and `vpa('1e-7')` reads the number exactly as written. Its reference is therefore the area for the sides as written, and the 1.5% it reports for Kahan's formula is the representation error of $b$, explained above.

```matlab-file p02_kahan_heron.m
%% Problem 2: Catastrophic Cancellation in Heron's Formula
clear; clc;

a = 1e8;
b = 1e8 + 1e-7;
c = 2e-7;

% Standard Heron's formula
s = (a + b + c) / 2;
A_std = sqrt(max(0, s * (s - a) * (s - b) * (s - c)));

% Kahan's stabilized Heron's formula (sorted: s1 >= s2 >= s3)
sides = sort([a, b, c], 'descend');
x = sides(1); y = sides(2); z = sides(3);
A_kahan = 0.25 * sqrt((x + (y + z)) * (z - (x - y)) * (z + (x - y)) * (x + (y - z)));

fprintf('Standard Heron Area : %.15e\n', A_std);
fprintf('Kahan Heron Area    : %.15e\n', A_kahan);
if exist('vpa', 'file')
    av = vpa(1e8); bv = vpa(1e8) + vpa('1e-7'); cv = vpa('2e-7');
    sv = (av + bv + cv) / 2;
    A_ref = double(sqrt(sv * (sv - av) * (sv - bv) * (sv - cv)));
    fprintf('VPA Reference Area  : %.15e\n', A_ref);
    fprintf('Rel. Error (Std)    : %.3e\n', abs(A_std - A_ref)/A_ref);
    fprintf('Rel. Error (Kahan)  : %.3e\n', abs(A_kahan - A_ref)/A_ref);
end
```

```matlab
p02_kahan_heron
```
:::

:::solution of=miller
**Method.**
:::steps
1. Forward: start from $J_0(1)$ and $J_1(1)$ (from `besselj`) and apply the recurrence upwards.
2. Backward (Miller): start well above the last wanted order, at $N = 40$, with $\tilde J_{N+1} = 0$ and $\tilde J_N = 10^{-30}$, and apply the recurrence downwards, $\tilde J_{n-1} = \frac{2n}{x}\tilde J_n - \tilde J_{n+1}$.
3. The $\tilde J_n$ are proportional to the true values; divide by $\tilde J_0 + 2\sum_k \tilde J_{2k}$, which should be 1.
4. Compare relative errors with `besselj`.
:::

```matlab-file millerj.m
function J = millerj(x, nmax, N)
% MILLERJ  J_0(x) ... J_nmax(x) by Miller's backward recurrence from order N.
t = zeros(1, N + 2);  t(N + 1) = 1e-30;          % t(n+1) holds the unnormalized J_n
for n = N:-1:1
  t(n) = 2*n/x * t(n + 1) - t(n + 2);
end
J = t(1:nmax + 1) / (t(1) + 2*sum(t(3:2:end)));
end
```

```matlab
x = 1; n = 0:20;
ref = besselj(n, x);
f = zeros(1, 21); f(1) = besselj(0, x); f(2) = besselj(1, x);
for k = 2:20, f(k + 1) = 2*(k - 1)/x * f(k) - f(k - 1); end
m = millerj(x, 20, 40);
ef = abs(f - ref)./ref;  em = abs(m - ref)./ref;
[n(1:4:end)' ef(1:4:end)' em(1:4:end)']
semilogy(n, ef + 1e-17, 'o-', n, em + 1e-17, 's-'), grid on
legend('forward', 'Miller'), xlabel('n'), ylabel('relative error')
```

**Discussion.** The recurrence has two solutions, $J_n(x)$, which decreases like $(x/2)^n/n!$, and $Y_n(x)$,
which increases like $n!\,(2/x)^n$. Going forwards, the rounding error in the starting values contains a
little of $Y_n$, and it grows until it swamps $J_n$: by $n = 20$ the forward values have no correct digit.
Going backwards the roles are reversed: $J_n$ is now the growing solution and any error in the arbitrary
start dies away, so the computed values become proportional to $J_n$ to full precision. The normalization
fixes the constant. The rule: run a recurrence in the direction in which the wanted solution is dominant.

**The problem set's program.** The same method, starting Miller's recurrence at $N = 45$ with seed 1, and plotting absolute rather than relative errors.

```matlab-file p03_bessel_miller.m
%% Problem 3: Instability of Forward Recurrence & Miller's Algorithm
clear; clc; close all;

x = 1;
n_max = 20;
N_start = 45;

% Exact MATLAB values
J_exact = besselj(0:n_max, x);

% Forward recursion (unstable)
J_fwd = zeros(1, n_max + 1);
J_fwd(1) = besselj(0, x);
J_fwd(2) = besselj(1, x);
for n = 1:n_max-1
    J_fwd(n+2) = (2*n/x)*J_fwd(n+1) - J_fwd(n);
end

% Miller's backward recursion (stable)
J_back = zeros(1, N_start + 2);
J_back(N_start + 1) = 1;  % arbitrary seed
for n = N_start:-1:1
    J_back(n) = (2*n/x)*J_back(n+1) - J_back(n+2);
end
% Normalize using J_0(x) + 2 * sum_{k>=1} J_{2k}(x) = 1
norm_sum = J_back(1) + 2 * sum(J_back(3:2:N_start+1));
J_miller = J_back(1:n_max+1) / norm_sum;

figure('Name', 'Bessel Function Recurrence Error');
semilogy(0:n_max, abs(J_fwd - J_exact) + eps, 'r-o', 'LineWidth', 1.5); hold on;
semilogy(0:n_max, abs(J_miller - J_exact) + eps, 'b-s', 'LineWidth', 1.5);
grid on; xlabel('Order n'); ylabel('Absolute Error');
title('Forward Recurrence vs. Miller''s Backward Algorithm at x = 1');
legend('Forward Recurrence', 'Miller''s Algorithm', 'Location', 'Best');
```

```matlab
p03_bessel_miller
```
:::

:::solution of=kahansum
**Method.**
:::steps
1. Make the terms `single(1/k)`: each is the correctly rounded single-precision value.
2. Forward: add them in order $k = 1, 2, \dots$; backward: from $k = N$ down.
3. Kahan: keep a correction `c` holding the low-order part lost in each addition and subtract it from the next term.
4. The reference is the sum of the same single-precision terms in double precision.
:::

```matlab
N = 1e5; terms = single(1 ./ (1:N));
ref = sum(double(terms));
sf = single(0); for k = 1:N, sf = sf + terms(k); end
sb = single(0); for k = N:-1:1, sb = sb + terms(k); end
s = single(0); c = single(0);
for k = 1:N
  y = terms(k) - c;  t = s + y;  c = (t - s) - y;  s = t;
end
fprintf('forward %.3e   backward %.3e   Kahan %.3e   (unit roundoff %.1e)\n', abs(double([sf sb s]) - ref), eps('single')/2)
```

**Discussion.** Forward summation adds small terms to a large total: once the sum is about 10, a term of
$10^{-5}$ keeps only a few of its 24 bits, and for $k$ beyond about $2\times10^6$ it would vanish entirely, so
the forward sum of the harmonic series stalls near 15.4 in single precision. The error bound grows like $Nu$.
Summing backwards adds terms of similar size first and is much better. Kahan's method recovers the lost
low-order bits at the cost of four operations per term and makes the error about $2u$, independent of $N$:
the correction `c = (t - s) - y` is exactly what the rounding of `s + y` discarded.

**The problem set's program.** It sums $10^6$ terms and computes each term in single precision, `single(1)/single(i)`. Three loops of a million steps take about twenty seconds in the MATLAB tab.

```matlab-file p04_kahan_summation.m
%% Problem 4: Summation Algorithms & Kahan Compensation
clear; clc;

N = 1e6;
k = 1:N;
s_double = sum(1 ./ double(k));

% Single precision forward
s_fwd = single(0);
for i = 1:N
    s_fwd = s_fwd + single(1)/single(i);
end

% Single precision backward (smallest to largest)
s_bwd = single(0);
for i = N:-1:1
    s_bwd = s_bwd + single(1)/single(i);
end

% Single precision Kahan summation
s_kahan = single(0);
c = single(0);
for i = 1:N
    y = single(1)/single(i) - c;
    t = s_kahan + y;
    c = (t - s_kahan) - y;
    s_kahan = t;
end

fprintf('Double reference : %.10f\n', s_double);
fprintf('Single forward   : %.10f (err = %.3e)\n', s_fwd, abs(double(s_fwd)-s_double));
fprintf('Single backward  : %.10f (err = %.3e)\n', s_bwd, abs(double(s_bwd)-s_double));
fprintf('Single Kahan     : %.10f (err = %.3e)\n', s_kahan, abs(double(s_kahan)-s_double));
```

```matlab
p04_kahan_summation
```
:::

<!-- phase 11o problems -->

:::solution of=horner
**Method.**
:::steps
1. `poly(ones(1,8))` gives the expanded coefficients $1, -8, 28, \dots, 1$; `polyval` evaluates them by Horner's rule.
2. The factored form $(x-1)^8$ is computed with one subtraction and is accurate to a few ulps.
3. The condition number of evaluating $p(x) = \sum c_kx^k$ is $\kappa = \sum|c_k||x|^k\,/\,|p(x)|$; Horner's rule makes errors of about $u\sum|c_k||x|^k$.
:::

**Program.**

```matlab-file horner_near_root.m
%% Evaluating (x-1)^8 near x = 1
x = linspace(0.99, 1.01, 401);
c = poly(ones(1,8));                 % coefficients of the expanded (x-1)^8
pe = polyval(c, x);                  % Horner on the expanded form
pf = (x - 1).^8;                     % the factored form
fprintf('largest |p(x)| (factored): %.2e\n', max(abs(pf)));
fprintf('largest error of Horner  : %.2e\n', max(abs(pe - pf)));
cond = polyval(abs(c), abs(x)) ./ abs(pf);
fprintf('condition number at x = 1.001: %.2e\n', cond(find(x >= 1.001, 1)));
plot(x, pe, x, pf); legend('Horner, expanded', 'factored'); title('(x-1)^8 near x = 1');
```

```matlab
horner_near_root
```

**Check.** The noise stays below the error bound $u\sum|c_k||x|^k = u(1+|x|)^8 \approx 2.2\times10^{-16}\cdot 2^8$:

```matlab
eps*2^8
```

**Discussion.** Near $x = 1$ the function is about $10^{-16}$ while the terms of the expanded sum are of order 1–70, so their rounding errors (about $10^{-14}$) are a hundred times larger than the value itself: the plot of the Horner values is pure noise around zero. Nothing is wrong with Horner's rule — it is backward stable — but the problem "evaluate this polynomial from its coefficients" has condition number $2.6\times10^{26}$ at $x = 1.001$. The cure is a better representation (here the factored form), not a better algorithm. Compare Wilkinson's polynomial ({{problem:wilkinson}}), where the same ill-conditioning shows up in the roots.
:::
