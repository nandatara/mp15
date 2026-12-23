# Solutions: Stochastic and Monte Carlo Methods

:::solution of=mcpi
**Method.**
:::steps
1. Each point is inside with probability $p = \pi/4$, so the count is binomial and the estimate $4\hat p$ is unbiased.
2. Its standard deviation is $4\sqrt{p(1-p)/N} = 1.64/\sqrt N$.
3. So each extra digit costs 100 times as many points.
:::

**The problem set's program.**

```matlab-file s3_p11_mc_pi.m
%% Set 3, Problem 11: Monte Carlo Pi
clear; clc; rng(42);
for N = [1e3, 1e4, 1e5, 1e6]
    est = 4 * mean(rand(N,1).^2 + rand(N,1).^2 <= 1);
    fprintf('N = %7d: pi ~ %.6f, err = %.3e\n', N, est, abs(est - pi));
end
```

```matlab
s3_p11_mc_pi
```

**Check.** The errors in the program are single samples of a random quantity, so they fluctuate (the $N = 10^4$ error is larger than the $N = 10^3$ one). Averaging over repetitions shows the rate:

```matlab
rng(7); Ns = [1e2 1e3 1e4 1e5]; e = zeros(size(Ns));
for k = 1:4, est = zeros(50, 1); for r = 1:50, est(r) = 4*mean(sum(rand(Ns(k), 2).^2, 2) <= 1); end, e(k) = sqrt(mean((est - pi).^2)); end
[e; 1.64./sqrt(Ns)]
loglog(Ns, e, 'o-', Ns, 1.64./sqrt(Ns), '--'), grid on, legend('RMS error', '1.64/sqrt(N)'), xlabel('N')
```

**Discussion.** The $N^{-1/2}$ rate holds in any dimension, which is why Monte Carlo wins for high-dimensional integrals, where grid-based rules need exponentially many points; in one or two dimensions it loses badly to quadrature. The random numbers in Calculator+ come from its own generator, so `rng(42)` gives different digits from MATLAB, with the same statistics.
:::

:::solution of=antithetic
**Method.**
:::steps
1. Plain Monte Carlo averages $e^{U_i}$; its variance per sample is $\mathrm{Var}(e^U) = \frac{e^2 - 1}{2} - (e-1)^2 \approx 0.2420$.
2. Antithetic variates average $\frac12(e^{U} + e^{1-U})$: since $e^x$ is monotone, the two terms are negatively correlated and their errors partly cancel.
3. Compare the sample variances, allowing for the fact that each antithetic sample uses two function values.
:::

**The problem set's program.**

```matlab-file s3_p12_antithetic_mc.m
%% Set 3, Problem 12: Antithetic Variates
clear; clc; rng(0); N = 1e5; U = rand(N, 1);
std_est = mean(exp(U)); anti_est = mean(0.5*(exp(U) + exp(1 - U)));
fprintf('Exact: %.6f | Std var: %.4e | Anti var: %.4e\n', exp(1)-1, var(exp(U)), var(0.5*(exp(U)+exp(1-U))));
```

```matlab
s3_p12_antithetic_mc
```

**Check.** The exact variances:

```matlab
v1 = (exp(2) - 1)/2 - (exp(1) - 1)^2
v2 = (v1 + (3*exp(1) - exp(2) - 1)) / 2
v1/(2*v2)
```

**Discussion.** For the antithetic estimator $\mathrm{Var} = \tfrac12(\sigma^2 + \mathrm{Cov}(e^U, e^{1-U}))$, with $\mathrm{Cov} = e - (e-1)^2 = -0.2342$. The variance falls from 0.2420 to 0.0039, a factor of 62 per sample, or 31 per function value. Antithetic variates help whenever the integrand is monotone, and they are free; for a symmetric integrand, such as $\cos(\pi(x - \tfrac12))$, they help nothing or even hurt. Control variates and importance sampling are the other classical variance-reduction tools.
:::

:::solution of=vdcorput
**Method.**
:::steps
1. Write $k = \sum d_j2^j$; the $k$-th point is $\sum d_j2^{-j-1}$: $\tfrac12, \tfrac14, \tfrac34, \tfrac18, \dots$
2. The points fill $[0,1]$ evenly at every stage (low discrepancy); the Koksma–Hlawka inequality bounds the error by the variation of $f$ times the discrepancy, $O(\log N/N)$.
3. Average $e^{u_k}$.
:::

**The problem set's program.**

```matlab-file s3_p13_halton_qmc.m
%% Set 3, Problem 13: van der Corput Quasi-Monte Carlo
clear; clc; N = 1024; u = zeros(N,1);
for k = 1:N
    f = 0.5; n = k;
    while n > 0, u(k) = u(k) + f*mod(n,2); n = floor(n/2); f = f/2; end
end
fprintf('QMC int(exp(x),0,1): %.8f (err = %.3e)\n', mean(exp(u)), abs(mean(exp(u))-(exp(1)-1)));
```

```matlab
s3_p13_halton_qmc
```

**Check.** With $N = 2^{10}$ the points $k = 1, \dots, 1024$ are just $j/1024$ for $j = 1, \dots, 1023$ in a scrambled order, plus $1/2048$: the estimate is essentially a Riemann sum with error about $(f(1) - f(0))/2N = 8.4\times10^{-4}$, as printed. Shifting the points to the midpoints of the intervals, and the pseudo-random comparison:

```matlab
(exp(1) - 1)/2048
u = ((0:1023)' + 0.5)/1024; abs(mean(exp(u)) - (exp(1) - 1))
rng(3); abs(mean(exp(rand(1024, 1))) - (exp(1) - 1))
sqrt(0.2420/1024)
```

**Discussion.** In one dimension quasi-Monte Carlo is no better than the simplest quadrature rules, as the check shows: the midpoint rule is a thousand times more accurate. Its value appears in many dimensions, where Halton (one prime base per coordinate) and Sobol' sequences keep their near-$1/N$ error while grids are impossible, and where pseudo-random points give only $N^{-1/2}$, here an error of about $0.015$. Randomly shifted QMC combines the low discrepancy with a statistical error estimate.
:::

:::solution of=eulermaruyama
**Method.**
:::steps
1. Euler–Maruyama: $S_{k+1} = S_k(1 + \mu\Delta t + \sigma\sqrt{\Delta t}\,Z_k)$ with independent standard normal $Z_k$.
2. Vectorize over paths: one vector of 5000 values advanced 200 times.
3. Compare the sample mean with $100e^{0.08} = 108.329$, judging the difference against the standard error $s/\sqrt M$.
:::

**The problem set's program.**

```matlab-file s3_p14_euler_maruyama.m
%% Set 3, Problem 14: Euler-Maruyama for GBM
clear; clc; rng(7); S0 = 100; mu = 0.08; sig = 0.2; T = 1; N = 200; M = 5000;
dt = T/N; S = S0 * ones(M, 1);
for k = 1:N, S = S .* (1 + mu*dt + sig*sqrt(dt)*randn(M,1)); end
fprintf('Simulated E[S(T)]: %.3f, Exact: %.3f\n', mean(S), S0*exp(mu*T));
```

```matlab
s3_p14_euler_maruyama
```

**Check.** The method's bias in the mean is tiny: $\mathbb E[S_N] = S_0(1 + \mu\Delta t)^N$ exactly. The standard error of a 5000-path mean is much larger:

```matlab
100*(1 + 0.08/200)^200 - 100*exp(0.08)
sd = 100*exp(0.08)*sqrt(exp(0.04) - 1); sd/sqrt(5000)
```

**Discussion.** The printed difference of about 0.5 is about 1.5 standard errors: it is statistical noise, not discretization error, whose weak (mean) error is $O(\Delta t)$, here 0.002. Euler–Maruyama has weak order 1 but strong (pathwise) order only $\tfrac12$; Milstein's method adds the term $\tfrac12\sigma^2S((\Delta W)^2 - \Delta t)$ to get strong order 1. For geometric Brownian motion the exact solution $S_0\exp((\mu - \tfrac12\sigma^2)t + \sigma W_t)$ makes any time stepping unnecessary; the method matters for SDEs with no closed form. Multilevel Monte Carlo balances the two error sources optimally.
:::

:::solution of=markov
**Method.**
:::steps
1. Iterate $\boldsymbol\pi_{k+1} = \boldsymbol\pi_kP$ from any distribution: the power method on $P^{\mathsf T}$.
2. Or solve the linear system $(P^{\mathsf T} - I)\boldsymbol\pi^{\mathsf T} = 0$ together with $\sum\pi_i = 1$.
3. Or take the eigenvector of $P^{\mathsf T}$ for the eigenvalue 1 and scale it to sum 1.
:::

**The problem set's program.**

```matlab-file s3_p15_markov_stationary.m
%% Set 3, Problem 15: Markov Chain Stationary Distribution
clear; clc;
P = [0.7 0.2 0.1; 0.3 0.4 0.3; 0.2 0.3 0.5];
pi_vec = [1 0 0]; for k = 1:50, pi_vec = pi_vec * P; end
fprintf('Stationary dist: [%.6f, %.6f, %.6f]\n', pi_vec);
```

```matlab
s3_p15_markov_stationary
```

**Check.** The exact answer is $(21, 13, 12)/46$, and the convergence rate is the second eigenvalue:

```matlab
P = [0.7 0.2 0.1; 0.3 0.4 0.3; 0.2 0.3 0.5];
p = [P' - eye(3); ones(1, 3)]\[0; 0; 0; 1]; p'
46*p'
[V, D] = eig(P'); v = V(:, end); (v/sum(v))'
sort(abs(eig(P)), 'descend')'
```

**Discussion.** The iteration converges like $|\lambda_2|^k = 0.473^k$, so 50 steps reach full precision with room to spare. A chain with all transition probabilities positive is irreducible and aperiodic, and the Perron–Frobenius theorem guarantees a unique positive stationary distribution. The linear-system form, with one equation replaced by the normalization, is the most accurate; the power iteration is what one uses for huge sparse chains such as PageRank ({{problem:pagerank}}).
:::
