# Solutions: Linear Systems, Least Squares and Eigenvalues

:::solution of=hilbert
**Method.**
:::steps
1. Solve once in single precision: `single(H)\single(b)` factors and solves with every operation rounded to single.
2. Refine: compute the residual $\mathbf r = \mathbf b - H\mathbf x$ in **double**, solve $H\mathbf d = \mathbf r$ in single, update $\mathbf x \gets \mathbf x + \mathbf d$ in double, and repeat.
3. Stop when the correction is negligible, or when it is no longer clearly smaller than the one before.
4. Do this for $n = 3, \dots, 8$ and compare with $\kappa(H)$ and with the unit roundoff of single precision, $u_s = 2^{-24} \approx 6\times10^{-8}$.
:::

```matlab-file refine.m
function [x, x0, its] = refine(A, b, maxit)
% REFINE  solve A*x = b in single precision, then refine with residuals in double.
As = single(A);
x0 = double(As\single(b));  x = x0;  dprev = Inf;
for its = 1:maxit
  r = b - A*x;                          % the residual, in double
  d = double(As\single(r));             % the correction, in single
  x = x + d;
  if norm(d, inf) <= eps*norm(x, inf) || norm(d, inf) > 0.9*dprev, break, end   % done, or no longer converging
  dprev = norm(d, inf);
end
end
```

```matlab
fprintf('  n      cond(H)    single error   refined error  steps\n')
for n = 3:8
  H = hilb(n); b = H*ones(n, 1);
  [x, x0, its] = refine(H, b, 30);
  fprintf('%3d %12.2e %14.2e %14.2e %5d\n', n, cond(H), norm(x0 - 1, inf), norm(x - 1, inf), its)
end
```

**Discussion.** Single precision alone loses about $\log_{10}\kappa(H)$ of its seven digits: for $n = 6$ only
one is left, and at $n = 8$ ($\kappa \approx 1.5\times10^{10} \gg 1/u_s$) none. Each refinement step
multiplies the error by roughly $\kappa(H)\,u_s$ (the classical bound; in practice the factor is often
smaller, because Gaussian elimination is backward stable), and the final accuracy is set by the residual,
which is computed in double. Up to $n = 5$ a few steps give an answer accurate to about $\kappa(H)\,\varepsilon$,
the best double precision can do. At $n = 6$ and 7 refinement still converges, more slowly; at $n = 8$ the
single-precision factorization carries no information about $H^{-1}$ and refinement fails. This is how
modern hardware solves systems quickly: factor in low precision, refine in high.

**The problem set's program.** It factors once with `[L, U, P] = lu(single(H))` and reuses the factors, as practical codes do, but it keeps $\mathbf x$ in *single* precision: this is refinement in fixed precision, which can at best make the solution accurate to single precision, whereas the version above stores $\mathbf x$ in double and reaches double accuracy. With $n = 7$ ($\kappa\,u_s \approx 28$) it still converges, slowly, by a factor of about $0.73$ per step.

```matlab-file p05_hilbert_refinement.m
%% Problem 5: Hilbert Matrix & Mixed-Precision Iterative Refinement
clear; clc;

n = 7;
H_dbl = hilb(n);
x_exact = ones(n, 1);
b_dbl = H_dbl * x_exact;

% Factor in single precision
H_sgl = single(H_dbl);
b_sgl = single(b_dbl);
[L, U, P] = lu(H_sgl);

x = U \ (L \ (P * b_sgl));
fprintf('Iter\tRel. Error\n');
fprintf('%2d\t%.3e\n', 0, norm(double(x) - x_exact) / norm(x_exact));

for iter = 1:6
    r_dbl = b_dbl - H_dbl * double(x);   % High-precision residual
    r_sgl = single(r_dbl);
    d_sgl = U \ (L \ (P * r_sgl));       % Solve correction in working precision
    x = single(double(x) + double(d_sgl));
    fprintf('%2d\t%.3e\n', iter, norm(double(x) - x_exact) / norm(x_exact));
end
```

```matlab
p05_hilbert_refinement
```
:::

:::solution of=leastsq
**Method.**
:::steps
1. Make a nearly rank-deficient problem: fit a polynomial of degree 11 in the monomials $1, t, \dots, t^{11}$ at 30 points in $[0, 1]$. The columns are nearly dependent and $\kappa(A) \approx 10^8$.
2. Take $\mathbf b = A\mathbf x_*$ with $\mathbf x_* = (1, \dots, 1)$, so the exact solution is known.
3. Normal equations: `(A'*A)\(A'*b)`. QR: `[Q, R] = qr(A, 0)`, then `R\(Q'*b)`. SVD: `[U, S, V] = svd(A, 'econ')`, then `V*((U'*b)./diag(S))`.
:::

```matlab
t = linspace(0, 1, 30)';
A = t.^(0:11);
xs = ones(12, 1); b = A*xs;
kA = cond(A)
xn = (A'*A)\(A'*b);
[Q, R] = qr(A, 0); xq = R\(Q'*b);
[U, S, V] = svd(A, 'econ'); xv = V*((U'*b)./diag(S));
fprintf('normal equations %.1e   QR %.1e   SVD %.1e\n', norm(xn - xs)/norm(xs), norm(xq - xs)/norm(xs), norm(xv - xs)/norm(xs))
fprintf('kappa*eps = %.1e   kappa^2*eps = %.1e\n', kA*eps, kA^2*eps)
```

**Discussion.** Forming $A^{\mathsf T}A$ squares the condition number: $\kappa(A^{\mathsf T}A) = \kappa(A)^2
\approx 10^{16}$, so the normal equations can lose all sixteen digits, while QR and the SVD work with $A$ itself
and lose only about $\log_{10}\kappa(A)$. Here the residual of the exact solution is zero, which is the most
favourable case for the normal equations; with a nonzero residual QR's error also contains a
$\kappa(A)^2\|\mathbf r\|$ term, but multiplied by the small residual. The SVD costs most but also shows *why*
the problem is hard (the small singular values) and allows truncation.

**The problem set's program.** It solves the normal equations by Cholesky factorization, `chol(A'*A)`, on a degree-9 fit at 50 points ($\kappa(A) \approx 3.6\times10^6$): the normal equations lose about ten digits, QR and the SVD about six, as predicted.

```matlab-file p06_ls_qr_svd.m
%% Problem 6: Normal Equations vs. QR vs. SVD
clear; clc;

m = 50; n = 10;
t = linspace(0, 1, m)';
A = zeros(m, n);
for j = 1:n
    A(:, j) = t.^(j-1);
end
x_true = ones(n, 1);
b = A * x_true;

fprintf('cond(A)   = %.3e\n', cond(A));
fprintf('cond(A''A) = %.3e\n', cond(A'*A));

% Normal Equations
R_chol = chol(A'*A);
x_norm = R_chol \ (R_chol' \ (A'*b));

% QR Factorization
[Q, R] = qr(A, 0);
x_qr = R \ (Q' * b);

% SVD
[U, S, V] = svd(A, 'econ');
x_svd = V * (diag(1./diag(S)) * (U' * b));

fprintf('Rel. err (Normal Eq): %.3e\n', norm(x_norm - x_true)/norm(x_true));
fprintf('Rel. err (QR)       : %.3e\n', norm(x_qr   - x_true)/norm(x_true));
fprintf('Rel. err (SVD)      : %.3e\n', norm(x_svd  - x_true)/norm(x_true));
```

```matlab
p06_ls_qr_svd
```
:::

:::solution of=tikhonov
**Method.**
:::steps
1. Discretize with the midpoint rule on $n = 64$ points: $A_{ij} = h\, d/(d^2 + (s_i - t_j)^2)^{3/2}$, $h = 1/n$, depth $d = 0.25$.
2. Take a known $f(t) = \sin\pi t + \tfrac12\sin 2\pi t$, compute $\mathbf g = A\mathbf f$, and add Gaussian noise of relative size $10^{-3}$ (`rng(1)` makes it repeatable).
3. With the SVD $A = U\Sigma V^{\mathsf T}$, the Tikhonov solution is $\mathbf f_\lambda = \sum_i \frac{\sigma_i}{\sigma_i^2 + \lambda^2}(\mathbf u_i^{\mathsf T}\mathbf g)\,\mathbf v_i$.
4. For $\lambda$ from $10^{-6}$ to $1$, record the residual norm $\|A\mathbf f_\lambda - \mathbf g\|$ and the solution norm $\|\mathbf f_\lambda\|$, and plot one against the other on log scales: the L-curve.
5. Pick $\lambda$ at the corner, the point of greatest curvature.
:::

```matlab
n = 64; h = 1/n; d = 0.25;
s = ((1:n)' - 0.5)*h; t = s';
A = h*d ./ (d^2 + (s - t).^2).^1.5;
ftrue = sin(pi*s) + 0.5*sin(2*pi*s);
rng(1); g0 = A*ftrue; g = g0 + 1e-3*norm(g0)/sqrt(n)*randn(n, 1);
[U, S, V] = svd(A); sig = diag(S); beta = U'*g;
fprintf('cond(A) = %.1e\n', sig(1)/sig(end))
naive = norm(A\g - ftrue)/norm(ftrue)
lams = logspace(-6, 0, 61); rho = zeros(size(lams)); eta = rho; err = rho;
for k = 1:numel(lams)
  fl = V*(sig./(sig.^2 + lams(k)^2).*beta);
  rho(k) = norm(A*fl - g); eta(k) = norm(fl); err(k) = norm(fl - ftrue)/norm(ftrue);
end
lr = log(rho); le = log(eta); dr = gradient(lr); de = gradient(le);
curv = (dr.*gradient(de) - de.*gradient(dr)) ./ (dr.^2 + de.^2).^1.5;
[~, kc] = max(curv); [emin, kb] = min(err);
fprintf('corner: lambda = %.2e, error %.3f;  best possible: lambda = %.2e, error %.3f\n', lams(kc), err(kc), lams(kb), emin)
loglog(rho, eta, '.-', rho(kc), eta(kc), 'o'), grid on
xlabel('||A f - g||'), ylabel('||f||'), title('the L-curve')
```

**Discussion.** The kernel is smooth, so $A$ is wickedly ill-conditioned and the plain solution `A\g` is
dominated by amplified noise: the components of the noise along the singular vectors of small $\sigma_i$ are
divided by those tiny $\sigma_i$. The filter factor $\sigma_i^2/(\sigma_i^2+\lambda^2)$ keeps the components
with $\sigma_i \gg \lambda$ and damps those with $\sigma_i \ll \lambda$. Small $\lambda$ fits the noise (the
vertical arm of the L), large $\lambda$ smooths away the signal (the horizontal arm); the corner balances the
two. Here it chooses $\lambda \approx 8\times10^{-3}$ and a 6% error; the best $\lambda$, which in practice you
cannot know because it needs the true $f$, is about eight times larger and gives 2%. The L-curve tends to
under-smooth a little, but it needs nothing beyond the data and lands within an order of magnitude of the
optimum, which is all a regularization parameter usually needs.

**The problem set's program.** It uses a Gaussian blurring kernel (a deconvolution problem) instead of the gravity kernel, and plots the L-curve without choosing $\lambda$; its corner can be located with the curvature computation above.

```matlab-file p07_tikhonov_lcurve.m
%% Problem 7: Tikhonov Regularization & the L-Curve
clear; clc; close all;

n = 60;
t = linspace(0, 1, n)';
h = t(2) - t(1);
sigma_psf = 0.08;
A = h * exp(-(t - t').^2 / (2 * sigma_psf^2));
f_true = exp(-((t - 0.35)/0.07).^2) + 0.5*exp(-((t - 0.7)/0.1).^2);

rng(42);
g_noisy = A * f_true + 1e-3 * randn(n, 1);

[U, S, V] = svd(A);
s = diag(S);
utg = U' * g_noisy;

lambdas = logspace(-6, 0, 50);
res_norm = zeros(size(lambdas));
sol_norm = zeros(size(lambdas));

for k = 1:length(lambdas)
    lam = lambdas(k);
    f_lam = V * ((s ./ (s.^2 + lam^2)) .* utg);
    res_norm(k) = norm(A * f_lam - g_noisy);
    sol_norm(k) = norm(f_lam);
end

figure('Name', 'L-Curve');
loglog(res_norm, sol_norm, 'b-o', 'LineWidth', 1.5);
grid on; xlabel('||A f_\lambda - g||_2'); ylabel('||f_\lambda||_2');
title('Tikhonov Regularization L-Curve');
```

```matlab
p07_tikhonov_lcurve
```
:::

:::solution of=pagerank
**Method.**
:::steps
1. Describe the graph by its links: page $j$ links to the pages in `L{j}`. Page 8 has no outgoing links (a *dangling* page).
2. Each step of the power method moves the probability of every page equally along its links, spreads the probability of dangling pages over all pages, and mixes in teleportation: $\mathbf x \gets p\,(S\mathbf x + \tfrac{d}{n}\mathbf e) + \tfrac{1-p}{n}\mathbf e$, where $d$ is the total probability on dangling pages. No $n\times n$ matrix is formed.
3. Iterate until the change is below $10^{-12}$ and record the errors.
4. Check the rate against $|\lambda_2|$ of the Google matrix, formed (for this small graph only) and handed to `eig`.
:::

```matlab
L = {[2 3], [4], [1 4 5], [5 6], [6 7], [7], [5 8], []};
n = numel(L); p = 0.85;
x = ones(n, 1)/n; hist = x;
for it = 1:200
  y = zeros(n, 1); dang = 0;
  for j = 1:n
    if isempty(L{j}), dang = dang + x(j); else, y(L{j}) = y(L{j}) + x(j)/numel(L{j}); end
  end
  xn = p*(y + dang/n) + (1 - p)/n;
  hist(:, end+1) = xn;
  if norm(xn - x, 1) < 1e-12, x = xn; break, end
  x = xn;
end
it
pagerank = x'
e = vecnorm(hist - x, 1);
ratios = e(6:10)./e(5:9)
rate = (e(30)/e(10))^(1/20)
```

The Google matrix, to check $|\lambda_2|$:

```matlab
S = zeros(n);
for j = 1:n, if isempty(L{j}), S(:, j) = 1/n; else, S(L{j}, j) = 1/numel(L{j}); end, end
G = p*S + (1 - p)/n;
lam = sort(abs(eig(G)), 'descend'); lam(1:3)'
```

**Discussion.** The Google matrix is column-stochastic with all entries positive, so by Perron–Frobenius its
largest eigenvalue is 1, simple, with a positive eigenvector, the PageRank. Every other eigenvalue satisfies
$|\lambda| \le p$, so the error shrinks at least by $0.85$ per step whatever the graph: about 85 steps per
six digits. For this graph $|\lambda_2| = 0.524$ and convergence is faster. Because $\lambda_2$ is one of a
complex pair the error does not shrink by the same factor at every step (the individual ratios wander), but
its average rate over twenty steps is $|\lambda_2|$, as the computation shows. Page 7, which three pages
link to, ranks highest. Page 8 links nowhere and is linked only from page 7, yet it ranks fourth: a link
from an important page is worth more than several from minor ones.

**The problem set's program.** It builds a random graph of 1000 pages with `sprand` and plots the size of the steps against $0.85^k$: the actual convergence is faster than the bound, because $|\lambda_2| < p$ for a random graph.

```matlab-file p08_pagerank_power.m
%% Problem 8: PageRank via Matrix-Free Power Method
clear; clc; close all;

rng(1);
n = 1000;
G = sprand(n, n, 0.01) > 0;
G = G - diag(diag(G));
out_deg = sum(G, 1);
dangling = (out_deg == 0);

% Build sparse column-stochastic P
[i, j] = find(G);
vals = 1 ./ out_deg(j);
P = sparse(i, j, vals, n, n);

p = 0.85;
x = ones(n, 1) / n;
tol = 1e-10;
errs = [];

for k = 1:100
    x_new = p * (P * x) + p * sum(x(dangling))/n + (1 - p)/n;
    err = norm(x_new - x, 1);
    errs(end+1) = err; %#ok<SAGROW>
    x = x_new;
    if err < tol, break; end
end

figure('Name', 'PageRank Convergence');
semilogy(1:length(errs), errs, 'b-o', 'LineWidth', 1.5); hold on;
semilogy(1:length(errs), errs(1)*p.^(0:length(errs)-1), 'r--', 'LineWidth', 1.5);
grid on; xlabel('Iteration k'); ylabel('||x_k - x_{k-1}||_1');
title('Matrix-Free PageRank Power Iteration');
legend('Actual residual', 'Theoretical O(p^k), p=0.85');
```

```matlab
p08_pagerank_power
```
:::
