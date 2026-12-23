# Solutions: Eigenvalue and SVD Algorithms

:::solution of=inverseit
**Method.**
:::steps
1. Build $A = Q\,\mathrm{diag}(1, 2, 3, 5, 8)\,Q^{\mathsf T}$ with a random orthogonal $Q$, so the eigenvalues are known.
2. Factor $A - \mu I$ once; each step solves $(A - \mu I)\mathbf w = \mathbf v$ and normalizes: the power method applied to $(A - \mu I)^{-1}$, whose dominant eigenvalue $1/(\lambda - \mu)$ belongs to the eigenvalue nearest $\mu$.
3. The Rayleigh quotient $\mathbf v^{\mathsf T}A\mathbf v$ estimates the eigenvalue.
:::

**The problem set's program.**

```matlab-file s2_p14_inverse_iteration.m
%% Set 2, Problem 14: Shifted Inverse Iteration
clear; clc;
A = diag([1, 2, 3, 5, 8]); Q = orth(randn(5)); A = Q*A*Q';
mu = 3.1; v = randn(5,1); v = v/norm(v);
[L, U, P] = lu(A - mu*eye(5));
for k = 1:10
    w = U \ (L \ (P*v)); v = w / norm(w);
    lam = v' * A * v;
end
fprintf('Closest eigenvalue to %.1f is %.12f\n', mu, lam);
```

```matlab
s2_p14_inverse_iteration
```

**Check.** The error shrinks by $|\lambda_3 - \mu|/|\lambda_2 - \mu| = 0.1/1.1 \approx 0.09$ per step; the eigenvalue estimate, which is quadratic in the vector error, gains about two digits per step:

```matlab
rng(4); A = diag([1 2 3 5 8]); Q = orth(randn(5)); A = Q*A*Q'; v = randn(5,1); v = v/norm(v);
for k = 1:5, v = (A - 3.1*eye(5))\v; v = v/norm(v); fprintf('%d: %.2e\n', k, abs(v'*A*v - 3)), end
```

**Discussion.** Inverse iteration finds any eigenvalue that a shift points to, and is the standard way to compute eigenvectors once the eigenvalues are known (then $\mu$ is accurate and one or two steps suffice). The nearly singular matrix $A - \mu I$ is not a problem: the error in solving with it lies almost entirely along the wanted eigenvector, which the normalization absorbs.
:::

:::solution of=rqi
**Method.**
:::steps
1. Rayleigh quotient iteration is inverse iteration whose shift is updated every step to the current Rayleigh quotient $\mu_k = \mathbf v_k^{\mathsf T}A\mathbf v_k$.
2. For symmetric matrices the convergence is cubic: the number of correct digits triples each step.
3. Start from $\mathbf v = (1, \dots, 1)/\sqrt5$ for $A = $ `hilb(5)`.
:::

**The problem set's program.**

```matlab-file s2_p15_rayleigh_quotient.m
%% Set 2, Problem 15: Rayleigh Quotient Iteration
clear; clc;
A = hilb(5); v = ones(5,1); v = v/norm(v);
for k = 1:6
    mu = v' * A * v;
    w = (A - mu*eye(5)) \ v; v = w / norm(w);
    fprintf('Iter %d: mu = %.15f\n', k, mu);
end
```

```matlab
s2_p15_rayleigh_quotient
```

**Check.** The limit is the largest eigenvalue of the Hilbert matrix, the one whose eigenvector is closest to the starting vector:

```matlab
format long; e = eig(hilb(5)); e(end)
format short
```

**Discussion.** The errors of the printed shifts are about $2.8\times10^{-1}$, $2.2\times10^{-2}$ and $5.7\times10^{-6}$, and then at rounding level from step 4: each is roughly the cube of the one before, which is cubic convergence. The warnings are expected and harmless: as $\mu_k$ converges, $A - \mu_kI$ becomes singular to working precision, and, as in inverse iteration, the huge solution points in the right direction. RQI converges to *some* eigenvalue, not necessarily the one nearest the starting shift, which is why practical codes use it only to polish.
:::

:::solution of=qralg
**Method.**
:::steps
1. Factor $A_k = Q_kR_k$ and multiply in reverse order: $A_{k+1} = R_kQ_k = Q_k^{\mathsf T}A_kQ_k$, a similarity transformation, so the eigenvalues are unchanged.
2. For a symmetric matrix with eigenvalues of distinct moduli, $A_k$ tends to a diagonal matrix with the eigenvalues in decreasing order of modulus.
3. The off-diagonal entry $(i+1, i)$ decays like $|\lambda_{i+1}/\lambda_i|^k$.
:::

**The problem set's program.**

```matlab-file s2_p16_qr_eigen.m
%% Set 2, Problem 16: Unshifted QR Eigenvalue Algorithm
clear; clc;
A = [4 1 -2 2; 1 2 0 1; -2 0 3 -2; 2 1 -2 -1];
Ak = A;
for k = 1:60
    [Q, R] = qr(Ak); Ak = R * Q;
end
fprintf('QR diag  : '); fprintf('%.6f ', sort(diag(Ak))); fprintf('\n');
fprintf('eig(A)   : '); fprintf('%.6f ', sort(eig(A))); fprintf('\n');
```

```matlab
s2_p16_qr_eigen
```

**Check.** After 60 steps two eigenvalues are still wrong in the third decimal. Their moduli are close:

```matlab
A = [4 1 -2 2; 1 2 0 1; -2 0 3 -2; 2 1 -2 -1]; e = eig(A); [~, i] = sort(abs(e), 'descend'); e = e(i)'
abs(e(3)/e(2))^60
```

**Discussion.** The eigenvalues $2.2685$ and $-2.1975$ differ in modulus by only 3%, so the entry between them shrinks by $0.969$ per step: after 60 steps it is still 15% of its size, as the check shows. The practical QR algorithm fixes this with *shifts*: factoring $A_k - \sigma_kI$ with $\sigma_k$ close to an eigenvalue (Wilkinson's shift) makes the convergence quadratic or cubic, and a preliminary reduction to tridiagonal or Hessenberg form makes each step $O(n)$ or $O(n^2)$ instead of $O(n^3)$. With both, `eig` takes about two steps per eigenvalue.
:::

:::solution of=arnoldi
**Method.**
:::steps
1. Arnoldi builds an orthonormal basis $Q_{m+1}$ of the Krylov space by Gram–Schmidt on $A\mathbf q_j$, with $AQ_m = Q_{m+1}\tilde H_m$, $\tilde H_m$ upper Hessenberg.
2. The eigenvalues of the square part $H_m$, the *Ritz values*, approximate eigenvalues of $A$, the outermost ones first.
3. Compare the largest Ritz value in modulus with the largest eigenvalue in modulus.
:::

**The problem set's program.**

```matlab-file s2_p17_arnoldi.m
%% Set 2, Problem 17: Arnoldi Iteration
clear; clc; rng(2);
n = 200; m = 15; A = sprandn(n, n, 0.05);
q = randn(n,1); Q = q/norm(q); H = zeros(m+1, m);
for j = 1:m
    v = A * Q(:,j);
    for i = 1:j, H(i,j) = Q(:,i)'*v; v = v - H(i,j)*Q(:,i); end
    H(j+1,j) = norm(v); Q(:,j+1) = v / H(j+1,j);
end
ritz = sort(abs(eig(H(1:m, 1:m))), 'descend');
exact = sort(abs(eig(full(A))), 'descend');
fprintf('Top Ritz: %.4f vs Exact: %.4f\n', ritz(1), exact(1));
```

```matlab
s2_p17_arnoldi
```

**Check.** The eigenvalues of a random sparse matrix fill a disc (Girko's circular law) of radius about $\sqrt{n\cdot0.05} \approx 3.2$, so no eigenvalue stands out:

```matlab
rng(2); A = sprandn(200, 200, 0.05); e = eig(full(A));
ea = sort(abs(e), 'descend'); ea(1:5)'
mean(abs(e) > 2.9)
```

**Discussion.** After 15 steps the largest Ritz value is still some way from the largest eigenvalue, because the eigenvalues near the edge of the disc are crowded: Arnoldi converges fast only to eigenvalues that are well separated from the rest of the spectrum. (Calculator+'s random numbers differ from MATLAB's, so the matrix and the numbers differ from a MATLAB run, but the behaviour is the same.) Implicitly restarted Arnoldi, the method of `eigs` for nonsymmetric matrices, keeps the basis small while filtering out the unwanted directions.
:::

:::solution of=lanczos
**Method.**
:::steps
1. For symmetric $A$ the Arnoldi Hessenberg matrix is tridiagonal, and Gram–Schmidt reduces to a three-term recurrence: $\beta_j\mathbf q_{j+1} = A\mathbf q_j - \alpha_j\mathbf q_j - \beta_{j-1}\mathbf q_{j-1}$.
2. The eigenvalues of $T_m = \mathrm{tridiag}(\beta, \alpha, \beta)$ approximate those of $A$, the extreme ones first.
3. Compare $\max\mathrm{eig}(T_{20})$ with the largest eigenvalue from `eigs`.
:::

**The problem set's program.**

```matlab-file s2_p18_lanczos.m
%% Set 2, Problem 18: Lanczos Tridiagonalization
clear; clc; rng(5);
n = 100; m = 20; A = delsq(numgrid('S', 12));
n = size(A,1); q = randn(n,1); q = q/norm(q); q_old = zeros(n,1);
alpha = zeros(m,1); beta = zeros(m,1);
for j = 1:m
    w = A*q - (j>1)*beta(max(j-1,1))*q_old;
    alpha(j) = q'*w; w = w - alpha(j)*q;
    beta(j) = norm(w); q_old = q; q = w / beta(j);
end
T = diag(alpha) + diag(beta(1:m-1),1) + diag(beta(1:m-1),-1);
fprintf('Largest Lanczos: %.6f vs Exact: %.6f\n', max(eig(T)), eigs(A,1,'largestabs'));
```

```matlab
s2_p18_lanczos
```

**Check.** For the $10\times10$ grid the largest eigenvalue is $4 + 4\cos(\pi/11)$:

```matlab
4 + 4*cos(pi/11)
```

**Discussion.** Twenty steps give the largest eigenvalue of this 100-by-100 matrix to seven digits, with only matrix–vector products and three vectors of storage. The price of the short recurrence is the loss of orthogonality among the $\mathbf q_j$ in floating point as Ritz values converge, which produces spurious copies ('ghosts') of converged eigenvalues if the iteration runs on; selective or full reorthogonalization (Parlett and Scott) prevents it.
:::

:::solution of=pinv
**Method.**
:::steps
1. With $A = U\Sigma V^{\mathsf T}$, keep the $r$ singular values above a tolerance: $A^+ = V_r\Sigma_r^{-1}U_r^{\mathsf T}$.
2. $\mathbf x = A^+\mathbf b$ is the least-squares solution of smallest norm.
3. Compare with the built-in `pinv`.
:::

**The problem set's program.**

```matlab-file s2_p19_pseudoinverse.m
%% Set 2, Problem 19: Moore-Penrose Pseudoinverse via SVD
clear; clc;
A = [1 2 3; 4 5 6; 7 8 9]; b = [1; 2; 3];
[U, S, V] = svd(A); s = diag(S); tol = 1e-10;
r = sum(s > tol);
Aplus = V(:,1:r) * diag(1./s(1:r)) * U(:,1:r)';
x = Aplus * b;
fprintf('||x - pinv(A)*b|| = %.3e\n', norm(x - pinv(A)*b));
```

```matlab
s2_p19_pseudoinverse
```

**Check.** The matrix $\begin{pmatrix}1&2&3\\4&5&6\\7&8&9\end{pmatrix}$ has rank 2; $A^+$ satisfies the four Penrose conditions, and $\mathbf x$ is orthogonal to the null space:

```matlab
A = [1 2 3; 4 5 6; 7 8 9]; P = pinv(A);
[norm(A*P*A - A), norm(P*A*P - P), norm((A*P)' - A*P), norm((P*A)' - P*A)]
x = P*[1; 2; 3]; null(A)'*x
A\[1; 2; 3]
```

**Discussion.** Writing this solution exposed a bug in Calculator+: its `pinv` used the normal equations $(A^{\mathsf T}A)^{-1}A^{\mathsf T}$, which fail precisely for rank-deficient matrices, where the pseudoinverse matters. It is now computed from the SVD like MATLAB's, and the program's two results agree. Note that `A\b` for a singular square matrix warns and gives *a* solution, not the minimum-norm one; the tolerance decides the numerical rank, and choosing it is the real problem in practice.
:::

:::solution of=gershgorin
**Method.**
:::steps
1. Each eigenvalue of $A$ lies in at least one disc centred at $a_{ii}$ with radius $r_i = \sum_{j\ne i}|a_{ij}|$.
2. A union of $k$ discs disjoint from the others contains exactly $k$ eigenvalues.
3. Draw the circles and the eigenvalues; complex entries are fine.
:::

**The problem set's program.**

```matlab-file s2_p20_gershgorin.m
%% Set 2, Problem 20: Gershgorin Discs
clear; clc; close all;
A = [5 0.5 0.2; 0.1 -2 0.4; 0.3 0.2 3+2i];
th = linspace(0, 2*pi, 200); figure; hold on;
for i = 1:size(A,1)
    r = sum(abs(A(i,:))) - abs(A(i,i));
    plot(real(A(i,i)) + r*cos(th), imag(A(i,i)) + r*sin(th), 'b-');
end
ev = eig(A); plot(real(ev), imag(ev), 'rx', 'MarkerSize', 10, 'LineWidth', 2);
axis equal; grid on; title('Gershgorin Discs and Eigenvalues');
```

```matlab
s2_p20_gershgorin
```

**Check.** The three discs are disjoint, so each holds one eigenvalue:

```matlab
A = [5 0.5 0.2; 0.1 -2 0.4; 0.3 0.2 3+2i];
eig(A)
sum(abs(A), 2) - abs(diag(A))
```

**Discussion.** Gershgorin's theorem costs nothing and often localizes eigenvalues well enough, for example to show a matrix is nonsingular (no disc contains 0) or that an iteration matrix has spectral radius below 1. Applying it to $A^{\mathsf T}$, or to $D^{-1}AD$ for a diagonal $D$ chosen to shrink one disc, sharpens it. The eigenvalues here are within about $0.03$ of the diagonal entries, much closer than the radii suggest. (Writing this check exposed gaps in Calculator+'s complex arithmetic. `eig`, `diag`, `det`, `trace`, `sort`, `prod`, `cumsum`, `dot`, `inv` and `\` used to ignore the imaginary parts or refuse complex input; they now handle it.)
:::
