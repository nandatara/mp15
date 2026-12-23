# Solutions: Statistics and Numerical Verification

:::solution of=bootstrap
**Method.**
:::steps
1. Draw $n = 50$ indices with replacement, `randi(n, n, 1)`, and compute the median of the resample; repeat $B$ times.
2. The spread of the $B$ medians estimates the sampling variability of the median.
3. The percentile interval is the 2.5th and 97.5th percentiles of the bootstrap medians, `prctile(meds, [2.5 97.5])`.
:::

**The problem set's program.**

```matlab-file s3_p21_bootstrap.m
%% Set 3, Problem 21: Bootstrap 95%% CI for Median
clear; clc; rng(3); x = exprnd(2, 50, 1); B = 2000;
meds = arrayfun(@(b) median(x(randi(length(x), length(x), 1))), 1:B);
ci = prctile(meds, [2.5, 97.5]);
fprintf('Median=%.3f, 95%% CI=[%.3f, %.3f]\n', median(x), ci(1), ci(2));
```

```matlab
s3_p21_bootstrap
```

**Check.** The true median of the exponential distribution with mean 2 is $2\ln 2 = 1.386$, inside the interval. The asymptotic standard error of a sample median, $1/(2f(m)\sqrt n) = 0.28$, gives an interval almost twice as wide, and a simulation of many samples of 50 confirms that 0.28 is right:

```matlab
m = 2*log(2)
fm = 0.5*exp(-m/2); se = 1/(2*fm*sqrt(50)); m + [-1.96 1.96]*se
rng(11); M = zeros(2000, 1); for r = 1:2000, M(r) = median(exprnd(2, 50, 1)); end, std(M)
```

**Discussion.** The bootstrap replaces a formula for the standard error, which for the median involves the unknown density at the median, by resampling the data. But it can only see the sample it has: this sample happens to have ten values packed between 1.22 and 1.69, around its median, so its resampled medians vary little (standard deviation 0.18 instead of 0.28), and its interval is too narrow. For the median, a statistic that depends on a few central values, the bootstrap is known to be erratic at small $n$; for smooth statistics such as the mean it is much more reliable. The percentile interval is simple but can be biased for skewed statistics; the BCa interval corrects for bias and skewness. Calculator+'s `prctile` uses MATLAB's definition: sorted values at the percentages $100(i - \frac12)/n$, with linear interpolation between them.
:::

:::solution of=boxmuller
**Method.**
:::steps
1. In polar coordinates two independent standard normals have $R^2 = -2\ln U_1$ exponentially distributed and the angle $\Theta = 2\pi U_2$ uniform.
2. So $Z_1 = R\cos\Theta$ and $Z_2 = R\sin\Theta$ are independent standard normals; the program uses only $Z_1$.
3. The sample mean should be within about $1/\sqrt N = 0.003$ of 0, and the standard deviation within about $0.002$ of 1.
:::

**The problem set's program.**

```matlab-file s3_p22_box_muller.m
%% Set 3, Problem 22: Box-Muller Transform
clear; clc; rng(5); N = 1e5; U1 = rand(N,1); U2 = rand(N,1);
Z = sqrt(-2*log(U1)) .* cos(2*pi*U2);
fprintf('Mean=%.4f, Std=%.4f\n', mean(Z), std(Z));
```

```matlab
s3_p22_box_muller
```

**Check.** A histogram against the normal density, and the fourth moment, which should be 3:

```matlab
rng(5); U1 = rand(1e5, 1); U2 = rand(1e5, 1); Z = sqrt(-2*log(U1)).*cos(2*pi*U2);
mean(Z.^4)
histogram(Z, 60, 'Normalization', 'pdf'), hold on
z = linspace(-4, 4, 200); plot(z, exp(-z.^2/2)/sqrt(2*pi), 'r', 'LineWidth', 1.5), hold off
```

**Discussion.** Box–Muller is exact and simple, but it needs a logarithm, a square root and a cosine per pair. Marsaglia's polar method avoids the cosine by rejection, and the ziggurat algorithm (used by MATLAB's `randn`) is faster still. A detail: if $U_1$ can be exactly 0, $\ln U_1 = -\infty$; generators that return values in the open interval $(0, 1)$, as `rand` does, avoid this.
:::

:::solution of=metropolis
**Method.**
:::steps
1. Propose $x' = x + 1.5Z$; accept with probability $\min(1, p(x')/p(x))$, otherwise stay at $x$. The normalizing constant of $p$ cancels.
2. The chain has $p$ as its stationary distribution (detailed balance).
3. Discard the first 1000 samples as burn-in and average the rest.
:::

**The problem set's program.**

```matlab-file s3_p23_mcmc.m
%% Set 3, Problem 23: Metropolis-Hastings MCMC
clear; clc; rng(1);
p = @(x) 0.5*exp(-0.5*(x+2)^2) + 0.5*exp(-0.5*(x-2)^2);
N = 10000; s = zeros(N,1); x = 0;
for k = 2:N
    xp = x + 1.5*randn; if rand < p(xp)/p(x), x = xp; end; s(k) = x;
end
fprintf('Sample mean=%.3f, std=%.3f\n', mean(s(1000:end)), std(s(1000:end)));
```

```matlab
s3_p23_mcmc
```

**Check.** The target is an equal mixture of $N(-2, 1)$ and $N(2, 1)$: mean 0, variance $1 + 4 = 5$. The acceptance rate, and a histogram against the density:

```matlab
sqrt(5)
rng(1); p = @(x) 0.5*exp(-0.5*(x+2)^2) + 0.5*exp(-0.5*(x-2)^2); N = 10000; s = zeros(N, 1); x = 0; acc = 0;
for k = 2:N, xp = x + 1.5*randn; if rand < p(xp)/p(x), x = xp; acc = acc + 1; end, s(k) = x; end
acc/N
histogram(s(1000:end), 50, 'Normalization', 'pdf'), hold on
z = linspace(-6, 6, 300); plot(z, (exp(-(z+2).^2/2) + exp(-(z-2).^2/2))/(2*sqrt(2*pi)), 'r', 'LineWidth', 1.5), hold off
```

**Discussion.** The samples are correlated, so the effective sample size is much smaller than 9000: the chain must cross the low-density region near 0 to move between the modes, and each crossing takes many steps. That is why the mean is off by about 0.1, several times more than independent samples would give. Steps that are too small cross rarely; steps that are too large are mostly rejected. For well-separated modes, tempering or other moves between modes are needed. The method's great virtue is that it needs $p$ only up to a constant, which is what Bayesian statistics supplies.
:::

:::solution of=fzerobench
**Method.**
:::steps
1. `fzero` with a bracket $[a, b]$, $f(a)f(b) < 0$, uses Brent's (Dekker's) method: inverse quadratic interpolation or the secant step when they behave, bisection when they do not.
2. The bracket is kept at every step, so convergence is guaranteed, and near a simple root the interpolation steps converge superlinearly.
3. Ask for the fourth output, `[x, fval, exitflag, output]`, to get `output.funcCount`.
:::

**The problem set's program.**

```matlab-file s3_p24_fzero_bench.m
%% Set 3, Problem 24: fzero Benchmark
clear; clc;
f = @(x) x.^3 - 2*x - 5;
[r, fval, ~, out] = fzero(f, [2, 3]);
fprintf('Root=%.12f, f=%.2e, funcCount=%d\n', r, fval, out.funcCount);
```

```matlab
s3_p24_fzero_bench
```

**Check.** This is the equation Wallis solved by Newton's method in 1685, the classic test of root finders. Newton's method from 2 for comparison:

```matlab
format long; x = 2; for k = 1:5, x = x - (x^3 - 2*x - 5)/(3*x^2 - 2); disp(x), end
format short
```

**Discussion.** The 'pathological high curvature' of the statement is mild: the root $2.0945514815\dots$ is simple and well separated, and both methods converge in a handful of steps; Brent needs 8 function values including the two endpoints, Newton 4 steps but also 4 derivatives. MATLAB's own count may differ by a value or two, since its implementation differs in detail. Truly hard cases for root finders are multiple roots, where convergence becomes linear, and functions that are flat over most of the bracket.
:::

:::solution of=complexstep
**Method.**
:::steps
1. For real-analytic $f$, $f(x + ih) = f(x) + ihf'(x) - \tfrac12h^2f''(x) - \tfrac16ih^3f'''(x) + \dots$, so $\mathrm{Im}\,f(x + ih)/h = f'(x) + O(h^2)$.
2. There is no subtraction, hence no cancellation: $h$ can be as small as $10^{-20}$, and the result is accurate to full precision.
3. The forward difference $(f(x + h) - f(x))/h$ has truncation error $O(h)$ and rounding error $O(\varepsilon/h)$, best at $h \approx \sqrt\varepsilon$, with about 8 correct digits.
:::

**The problem set's program.**

```matlab-file s3_p25_complex_step.m
%% Set 3, Problem 25: Complex-Step Derivative
clear; clc;
f = @(x) exp(x) ./ (sin(x).^3 + cos(x).^3); x = 1.5; h = 1e-20;
d_cs = imag(f(x + 1i*h)) / h;
d_fd = (f(x + 1e-8) - f(x)) / 1e-8;
fprintf('Complex-step: %.15f\nForward diff: %.15f\n', d_cs, d_fd);
```

```matlab
s3_p25_complex_step
```

**Check.** The exact derivative is $f' = e^x(D - D')/D^2$ with $D = \sin^3x + \cos^3x$ and $D' = 3\sin x\cos x(\sin x - \cos x)$:

```matlab
format long; x = 1.5; s = sin(x); c = cos(x); D = s^3 + c^3; Dp = 3*s*c*(s - c);
exp(x)*(D - Dp)/D^2
f = @(x) exp(x)./(sin(x).^3 + cos(x).^3);
h = 10.^-(1:16); e = abs((f(x + h) - f(x))./h - exp(x)*(D - Dp)/D^2); format short
loglog(h, e, 'o-'), grid on, xlabel('h'), ylabel('forward-difference error')
```

**Discussion.** The complex step agrees with the exact derivative to all 16 digits; the forward difference with $h = 10^{-8}$ has about 8. The method needs $f$ to be implemented with complex arithmetic and to be analytic, so no `abs`, `max` or comparisons on the perturbed variable. It is the 'test function' this problem is named after (Squire and Trapp), and was popularized in aerospace design by Martins et al. Automatic differentiation generalizes the idea. (Writing this solution again relied on the complex arithmetic added to Calculator+ for the previous set.)
:::
