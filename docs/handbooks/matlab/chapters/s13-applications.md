# Solutions: Applications of Matrix Factorizations

:::solution of=pca
**Method.**
:::steps
1. Centre the data: subtract the mean of each column.
2. The SVD $X_c = U\Sigma V^{\mathsf T}$ gives the principal directions (columns of $V$) and the variances along them, $\sigma_i^2/(N-1)$.
3. The explained variance ratio of component $i$ is $\sigma_i^2/\sum_j\sigma_j^2$.
:::

**The problem set's program.**

```matlab-file s2_p21_pca_svd.m
%% Set 2, Problem 21: PCA via SVD
clear; clc; rng(1);
X = randn(200, 3) * [3 1 0; 0 1 0.1; 0 0 0.2];
Xc = X - mean(X, 1);
[~, S, V] = svd(Xc, 'econ');
var_exp = diag(S).^2 / sum(diag(S).^2);
fprintf('Explained variance ratios: %.4f, %.4f, %.4f\n', var_exp);
```

```matlab
s2_p21_pca_svd
```

**Check.** The directions and the data projected on the first two:

```matlab
rng(1); X = randn(200, 3)*[3 1 0; 0 1 0.1; 0 0 0.2]; Xc = X - mean(X, 1);
[~, S, V] = svd(Xc, 'econ'); V
Z = Xc*V(:, 1:2);
plot(Z(:,1), Z(:,2), '.'), axis equal, grid on, xlabel('PC 1'), ylabel('PC 2')
```

**Discussion.** The data are built from three independent normals stretched by factors of about 3, 1 and 0.2, so the first component carries over 90% of the variance and the third almost none: the data lie close to a plane. Working with the SVD of $X_c$ rather than the eigenvectors of the covariance matrix $X_c^{\mathsf T}X_c$ avoids squaring the condition number, the same lesson as least squares ({{problem:leastsq}}).
:::

:::solution of=lowrank
**Method.**
:::steps
1. By the Eckart–Young theorem the best rank-$k$ approximation in the Frobenius norm is the truncated SVD, with error $\big(\sum_{i>k}\sigma_i^2\big)^{1/2}$.
2. So the relative errors come from the singular values alone, `norm(s(k+1:end))/norm(s)`.
:::

**The problem set's program.**

```matlab-file s2_p22_low_rank.m
%% Set 2, Problem 22: Low-Rank Approximation Error
clear; clc;
[X, Y] = meshgrid(linspace(-2,2,100));
A = exp(-(X.^2 + Y.^2)) + 0.5*cos(2*X).*sin(2*Y);
s = svd(A); total = norm(s);
for k = [1, 3, 5, 10, 20]
    err = norm(s(k+1:end)) / total;
    fprintf('Rank %2d: rel Frobenius error = %.4e\n', k, err);
end
```

```matlab
s2_p22_low_rank
```

**Check.** The singular values show the rank:

```matlab
[X, Y] = meshgrid(linspace(-2, 2, 100));
A = exp(-(X.^2 + Y.^2)) + 0.5*cos(2*X).*sin(2*Y);
s = svd(A); s(1:4)'
```

**Discussion.** The error drops to rounding level at rank 2, not gradually: both terms are *separable*, $e^{-x^2}e^{-y^2}$ and $\cos 2x\,\sin 2y$, each a rank-one matrix on the grid, so $A$ has rank exactly 2. Smooth functions of two variables that are not separable have singular values that decay fast but not to zero; photographs decay much more slowly. Low-rank structure of this kind is what makes compression, fast solvers and tensor methods work.
:::

:::solution of=expmtaylor
**Method.**
:::steps
1. Choose $s$ so that $\|A/2^s\| \le \tfrac12$.
2. Sum the Taylor series of $e^{B}$, $B = A/2^s$, to 12 terms; with $\|B\| \le \tfrac12$ the truncation error is below $0.5^{13}/13! \approx 10^{-14}$.
3. Square $s$ times: $e^A = (e^{A/2^s})^{2^s}$.
:::

**The problem set's program.**

```matlab-file s2_p23_expm_scaling.m
%% Set 2, Problem 23: Matrix Exponential (Scaling & Squaring)
clear; clc;
A = [0 1 -1; -2 0 3; 1 -1 -2];
s = max(0, ceil(log2(norm(A, inf) * 2)));
B = A / 2^s; E = eye(size(A)); term = E;
for k = 1:12, term = term * B / k; E = E + term; end
for j = 1:s, E = E * E; end
fprintf('Error vs expm(A): %.3e\n', norm(E - expm(A)));
```

```matlab
s2_p23_expm_scaling
```

**Check.** The plain Taylor series without scaling loses accuracy for a matrix of large norm, because of cancellation:

```matlab
A = [-49 24; -64 31];
E = eye(2); T = E; for k = 1:60, T = T*A/k; E = E + T; end
norm(E - expm(A))/norm(expm(A))
```

**Discussion.** Moler and Van Loan's 'Nineteen dubious ways to compute the exponential of a matrix' (1978, revisited in 2003) found scaling and squaring the most reliable general method. `expm` uses Padé approximants instead of Taylor polynomials and chooses $s$ and the degree by a careful backward error analysis (Higham 2005). The check shows why scaling matters: for $A$ with eigenvalues $-1$ and $-17$, the Taylor terms grow to about $10^{7}$ before they decay, and their rounding errors cost seven digits of the small result.
:::

:::solution of=polar
**Method.**
:::steps
1. Every invertible $A$ factors as $A = UP$ with $U$ orthogonal and $P = (A^{\mathsf T}A)^{1/2}$ symmetric positive definite.
2. Newton's iteration $X_{k+1} = \tfrac12(X_k + X_k^{-\mathsf T})$ from $X_0 = A$ converges quadratically to $U$.
3. Then $P = U^{\mathsf T}A$.
:::

**The problem set's program.**

```matlab-file s2_p24_polar_decomp.m
%% Set 2, Problem 24: Polar Decomposition
clear; clc;
A = [2 1 0; 1 3 1; 0 1 2]; X = A;
for k = 1:15
    X = 0.5 * (X + inv(X)');
end
fprintf('||X''X - I|| = %.3e\n', norm(X'*X - eye(3)));
```

```matlab
s2_p24_polar_decomp
```

**Check.** The program's matrix is symmetric positive definite, and then the polar factor is $U = I$ (take $P = A$). A nonsymmetric matrix is a better test:

```matlab
A = [2 1 0; 1 3 1; 0 1 2]; X = A; for k = 1:15, X = 0.5*(X + inv(X)'); end
norm(X - eye(3))
A = [1 2 0; 0 1 1; 1 0 1]; X = A;
for k = 1:8, X = 0.5*(X + inv(X)'); fprintf('%d: %.2e\n', k, norm(X'*X - eye(3))), end
P = X'*A; norm(P - P')
```

**Discussion.** For a symmetric positive definite $A$ the iterates stay symmetric and converge to $I$; the printed $\|X^{\mathsf T}X - I\| \approx 10^{-35}$ is not a rounding error but the size of the off-diagonal entries of $X$, which shrink quadratically far below $\varepsilon$. In general $U$ is the orthogonal matrix nearest to $A$ (in any unitarily invariant norm), which makes the polar decomposition useful for orthogonalizing an approximately orthogonal matrix, in mechanics (rotation and stretch in continuum mechanics) and in computer graphics. Scaled versions of the Newton iteration converge in a handful of steps for any condition number.
:::

:::solution of=kronlap
**Method.**
:::steps
1. $L_{1D} = \mathrm{tridiag}(-1, 2, -1)$ is the second difference on $n$ points.
2. On an $n\times n$ grid ordered column by column, $I \otimes L_{1D}$ differences along the columns and $L_{1D} \otimes I$ along the rows; their sum is the 5-point Laplacian.
3. The number of nonzeros is $5n^2 - 4n$: five per row, less the missing neighbours on the boundary.
:::

**The problem set's program.**

```matlab-file s2_p25_kronecker_laplacian.m
%% Set 2, Problem 25: Kronecker Sum 2D Laplacian
clear; clc;
n = 30; e = ones(n,1);
L1 = spdiags([-e, 2*e, -e], -1:1, n, n);
L2 = kron(speye(n), L1) + kron(L1, speye(n));
fprintf('Size: %dx%d, nnz: %d\n', size(L2,1), size(L2,2), nnz(L2));
```

```matlab
s2_p25_kronecker_laplacian
```

**Check.** It equals `delsq(numgrid('S', n+2))`, and its eigenvalues are sums of those of $L_{1D}$:

```matlab
n = 30; e = ones(n,1); L1 = spdiags([-e 2*e -e], -1:1, n, n);
L2 = kron(speye(n), L1) + kron(L1, speye(n));
norm(full(L2 - delsq(numgrid('S', n + 2))), 1)
5*n^2 - 4*n
lam1 = 2*(2 - 2*cos(pi/(n+1))); [lam1, min(eigs(L2, 1, 'sm'))]
```

**Discussion.** The Kronecker sum makes the structure of the 2-D problem explicit: the eigenvectors of $L_{2D}$ are products of 1-D eigenvectors and its eigenvalues are sums $\lambda_i + \lambda_j$, which is the basis of fast Poisson solvers (diagonalize $L_{1D}$ by the discrete sine transform, solve, transform back: $O(n^2\log n)$). The same construction gives the 3-D Laplacian with three terms.
:::
