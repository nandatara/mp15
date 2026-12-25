# Floating-Point Arithmetic and Error

A computer stores about sixteen significant digits, and every operation rounds. These problems show where
that matters: when a problem is ill-conditioned, when a formula subtracts nearly equal numbers, when a
recurrence amplifies its errors, and when a long sum lets them pile up.

:::problem id=wilkinson grade=3 title="Wilkinson's polynomial" source="Wilkinson 1959"
Construct $W(x) = \prod_{k=1}^{20} (x - k)$ in expanded (monomial) form. Perturb the coefficient of $x^{19}$
by $-2^{-23}$ and compute the new roots. Plot them in the complex plane and compute the condition numbers
$\kappa_i = \|\mathbf{a}\|_2\, |\alpha_i|^{19} / |W'(\alpha_i)|$ of the roots $\alpha_i = i$.
:::

:::problem id=heron grade=2 title="Cancellation in Heron's formula" source="Kahan 1986"
A needle-like triangle has sides $a = 10^8$, $b = 10^8 + 10^{-7}$ and $c = 2\times 10^{-7}$. Compute its area
with Heron's formula $\sqrt{s(s-a)(s-b)(s-c)}$, $s = (a+b+c)/2$, with Kahan's rearrangement, and in 50-digit
arithmetic, and explain the differences.
:::

:::problem id=miller grade=3 title="Miller's backward recurrence" source="J. C. P. Miller 1952"
Compute $J_n(1)$ for $n = 0, \dots, 20$ by the forward recurrence $J_{n+1}(x) = \frac{2n}{x}J_n(x) - J_{n-1}(x)$
and by Miller's backward recurrence normalized with $J_0(x) + 2\sum_{k\ge1} J_{2k}(x) = 1$. Compare both
with `besselj` and explain.
:::

:::problem id=kahansum grade=2 title="Compensated summation" source="Kahan 1965"
Sum the harmonic series $\sum_{k=1}^{N} 1/k$ for $N = 10^5$ in single precision forwards, backwards, and with
Kahan's compensated summation, and compare the errors against the sum in double precision.
:::

<!-- phase 11o problems -->

:::problem id=horner grade=1 title="Evaluating a polynomial near a multiple root" source="Kahan; Higham 2002, §5.1"
Plot $(x-1)^8$ for $0.99 \le x \le 1.01$ twice: from the factored form and from the expanded coefficients by Horner's rule (`polyval`). Explain the difference with the condition number of polynomial evaluation.
:::
