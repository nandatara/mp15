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
:::
