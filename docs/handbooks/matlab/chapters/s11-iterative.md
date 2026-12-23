# Solutions: Stationary and Krylov Iterative Solvers

:::solution of=sor
**Method.**
:::steps
1. Split $A = D - L - U$. Jacobi: $\mathbf x \gets D^{-1}(\mathbf b + (L+U)\mathbf x)$. Gauss–Seidel uses each new component at once. SOR over-relaxes the Gauss–Seidel step by a factor $\omega$.
2. For the 1-D Laplacian the spectral radius of Jacobi is $\rho_J = \cos\frac{\pi}{n+1}$, that of Gauss–Seidel is $\rho_J^2$, and the optimal $\omega = 2/(1 + \sqrt{1 - \rho_J^2})$ gives $\rho_{SOR} = \omega - 1$.
3. The program computes these quantities; the check below runs the three iterations and plots their residuals.
:::

**The problem set's program.**

```matlab-file s2_p09_sor_compare.m
%% Set 2, Problem 9: Jacobi, Gauss-Seidel, SOR
clear; clc;
n = 40; A = diag(2*ones(n,1)) - diag(ones(n-1,1),1) - diag(ones(n-1,1),-1);
b = ones(n,1); D = diag(diag(A)); L = -tril(A,-1); U = -triu(A,1);
rhoJ = max(abs(eig(D \ (L+U))));
w_opt = 2 / (1 + sqrt(1 - rhoJ^2));
fprintf('rho(Jacobi)=%.5f, rho(GS)=%.5f, w_opt=%.5f\n', rhoJ, rhoJ^2, w_opt);
```

```matlab
s2_p09_sor_compare
```

**Check.** The convergence histories:

```matlab
n = 40; A = diag(2*ones(n,1)) - diag(ones(n-1,1),1) - diag(ones(n-1,1),-1); b = ones(n,1);
rhoJ = cos(pi/(n+1)); w = 2/(1 + sqrt(1 - rhoJ^2)); its = 1500; R = zeros(its, 3);
xj = zeros(n,1); xg = xj; xs = xj;
for k = 1:its
  xj = (b + [xj(2:end); 0] + [0; xj(1:end-1)])/2;
  for i = 1:n, l = 0; r = 0; if i > 1, l = xg(i-1); end, if i < n, r = xg(i+1); end, xg(i) = (b(i) + l + r)/2; end
  for i = 1:n, l = 0; r = 0; if i > 1, l = xs(i-1); end, if i < n, r = xs(i+1); end, xs(i) = (1-w)*xs(i) + w*(b(i) + l + r)/2; end
  R(k, :) = [norm(b - A*xj), norm(b - A*xg), norm(b - A*xs)];
end
fprintf('residual after %d steps: Jacobi %.1e   Gauss-Seidel %.1e   SOR %.1e;  rho(SOR) = %.4f\n', its, R(end,:), w - 1)
semilogy(1:its, R), grid on, legend('Jacobi', 'Gauss-Seidel', 'SOR'), xlabel('iteration'), ylabel('residual')
```

**Discussion.** With $\rho_J = 0.997$, Jacobi needs about $\ln 10/(1-\rho_J) \approx 790$ iterations per digit, Gauss–Seidel half as many, while optimal SOR with $\rho = 0.858$ needs about 15: Young's theory turns $O(n^2)$ iterations into $O(n)$. These stationary methods are now mostly used as *smoothers* in multigrid, where their fast damping of the high-frequency error components matters more than their slow overall convergence.
:::

:::solution of=cg
**Method.**
:::steps
1. Start with $\mathbf x = 0$, $\mathbf r = \mathbf p = \mathbf b$.
2. Each step: $\alpha = \mathbf r^{\mathsf T}\mathbf r/\mathbf p^{\mathsf T}A\mathbf p$; $\mathbf x \gets \mathbf x + \alpha\mathbf p$; $\mathbf r \gets \mathbf r - \alpha A\mathbf p$; $\mathbf p \gets \mathbf r + \beta\mathbf p$ with $\beta = \mathbf r_{new}^{\mathsf T}\mathbf r_{new}/\mathbf r^{\mathsf T}\mathbf r$.
3. One product $A\mathbf p$ per step; stop when $\|\mathbf r\| < 10^{-10}$.
:::

**The problem set's program.**

```matlab-file s2_p10_conjugate_gradient.m
%% Set 2, Problem 10: Conjugate Gradient
clear; clc;
n = 100; A = spdiags([-ones(n,1), 4*ones(n,1), -ones(n,1)], -1:1, n, n);
b = ones(n,1); x = zeros(n,1); r = b - A*x; p = r; rsold = r'*r;
for k = 1:200
    Ap = A*p; alpha = rsold / (p'*Ap);
    x = x + alpha*p; r = r - alpha*Ap; rsnew = r'*r;
    if sqrt(rsnew) < 1e-10, break; end
    p = r + (rsnew/rsold)*p; rsold = rsnew;
end
fprintf('CG converged in %d iters, ||r|| = %.3e\n', k, sqrt(rsnew));
```

```matlab
s2_p10_conjugate_gradient
```

**Check.** The bound $\|\mathbf e_k\|_A \le 2\big(\frac{\sqrt\kappa - 1}{\sqrt\kappa + 1}\big)^k\|\mathbf e_0\|_A$ predicts the number of steps. The eigenvalues of this matrix are $4 - 2\cos(j\pi/101)$, in $(2, 6)$:

```matlab
kappa = (4 + 2*cos(pi/101))/(4 - 2*cos(pi/101))
rate = (sqrt(kappa) - 1)/(sqrt(kappa) + 1)
log(1e-11)/log(rate)
```

**Discussion.** CG minimizes the $A$-norm of the error over the Krylov space $\mathcal K_k$ spanned by $\mathbf b, A\mathbf b, \dots, A^{k-1}\mathbf b$, with short recurrences and no stored basis. Here $\kappa < 3$ and the bound predicts about 19 steps for eleven digits, exactly what the program takes. For the Poisson matrix $\kappa$ grows like $h^{-2}$ and CG needs $O(h^{-1})$ steps: hence preconditioning ({{problem:pcgichol}}). In exact arithmetic CG terminates in at most $n$ steps; in floating point it is better viewed as an iterative method.
:::

:::solution of=pcgichol
**Method.**
:::steps
1. `delsq(numgrid('S', 32))` is the 5-point Laplacian on a $30\times30$ interior grid: 900 unknowns, $\kappa \approx 400$.
2. `ichol(A)` computes $L$ with the sparsity pattern of $A$ such that $LL^{\mathsf T} \approx A$ (incomplete Cholesky with no fill-in).
3. `pcg(A, b, tol, maxit, L, L')` applies the preconditioner $M = LL^{\mathsf T}$ by two triangular solves per iteration.
:::

**The problem set's program.**

```matlab-file s2_p11_pcg_ichol.m
%% Set 2, Problem 11: PCG with Incomplete Cholesky
clear; clc;
A = delsq(numgrid('S', 32)); b = ones(size(A,1), 1);
[~, ~, ~, iter_no] = pcg(A, b, 1e-8, 500);
L = ichol(A);
[~, ~, ~, iter_ic] = pcg(A, b, 1e-8, 500, L, L');
fprintf('Iters without precond: %d, with ichol: %d\n', iter_no, iter_ic);
```

```matlab
s2_p11_pcg_ichol
```

**Check.** The preconditioned matrix has a much smaller spread of eigenvalues:

```matlab
A = delsq(numgrid('S', 32)); L = ichol(A);
cond(full(A))
M = L\full(A)/L'; cond(M)
```

**Discussion.** Each preconditioned iteration costs about twice as much (two triangular solves), but the number of iterations halves; for the Poisson matrix IC(0) improves the condition number by a constant factor, not its $h^{-2}$ growth, so the iteration count still grows like $1/h$. Modified incomplete Cholesky (with `'michol'`) or multigrid preconditioners do better: multigrid makes the count independent of $h$.
:::

:::solution of=gmres
**Method.**
:::steps
1. The matrix $\mathrm{tridiag}(-1.2, 2.5, -0.8)$ is nonsymmetric (advection makes the off-diagonals unequal) and its symmetric part is positive definite.
2. GMRES builds an orthonormal Krylov basis by the Arnoldi process and picks the iterate minimizing $\|\mathbf b - A\mathbf x\|$; the small least-squares problem is updated by Givens rotations.
3. Restarted GMRES($m$) throws the basis away after $m$ steps, to bound the storage and work, and starts again from the current iterate.
:::

**The problem set's program.**

```matlab-file s2_p12_gmres_restart.m
%% Set 2, Problem 12: Restarted GMRES
clear; clc;
n = 80; A = spdiags([-1.2*ones(n,1), 2.5*ones(n,1), -0.8*ones(n,1)], -1:1, n, n);
b = ones(n,1);
[~, ~, rel1, it1] = gmres(A, b, 10, 1e-9, 50);
[~, ~, rel2, it2] = gmres(A, b, 30, 1e-9, 50);
fprintf('GMRES(10): rel=%.2e (%d outer, %d inner)\n', rel1, it1(1), it1(2));
fprintf('GMRES(30): rel=%.2e (%d outer, %d inner)\n', rel2, it2(1), it2(2));
```

```matlab
s2_p12_gmres_restart
```

**Check.** The eigenvalues are real, because the product of the off-diagonals is positive: they are $2.5 + 2\sqrt{0.96}\cos\frac{j\pi}{n+1}$, all in $(0.54, 4.46)$:

```matlab
n = 80; A = spdiags([-1.2*ones(n,1), 2.5*ones(n,1), -0.8*ones(n,1)], -1:1, n, n);
e = eig(full(A)); [min(real(e)) max(real(e)) max(abs(imag(e)))]
```

**Discussion.** Here both restart lengths converge in 8 inner steps: the spectrum is an interval well away from the origin, so a degree-8 polynomial is small on it and restarting never interrupts. The reported iteration counts are `[outer inner]`, MATLAB's convention: GMRES(10) needed one restart. For harder problems restarting can stall the convergence badly, since information is lost at each restart; the price of not restarting is storing $k$ vectors and $O(k^2n)$ work.
:::

:::solution of=bicgstab
**Method.**
:::steps
1. BiCGSTAB combines the bi-conjugate gradient recurrence (short, like CG, but with a second 'shadow' Krylov space) with a one-step minimal-residual smoothing; it needs two products with $A$ and no $A^{\mathsf T}$ per iteration.
2. MATLAB counts half iterations, so `iter` can be fractional.
3. Run it on the program's matrix and look at why it fails.
:::

**The problem set's program.**

```matlab-file s2_p13_bicgstab.m
%% Set 2, Problem 13: BiCGSTAB
clear; clc;
n = 100; A = spdiags([-ones(n,1), 1.5*ones(n,1), -0.5*ones(n,1)], -1:1, n, n) - 0.5*speye(n);
b = randn(n,1);
[x, flag, relres, iter] = bicgstab(A, b, 1e-8, 300);
fprintf('flag=%d, iter=%.1f, relres=%.3e\n', flag, iter, relres);
```

```matlab
s2_p13_bicgstab
```

**Check.** The program reports `flag = 4` (breakdown) and returns its best iterate, which is hardly better than the starting guess. The right-hand side is random, so the reported numbers change from run to run, but the breakdown does not. The reason is the matrix, not the method:

```matlab
n = 100; A = spdiags([-ones(n,1), 1.5*ones(n,1), -0.5*ones(n,1)], -1:1, n, n) - 0.5*speye(n);
cond(full(A))
e = eig(full(A)); [min(e) max(e)]
```

Shifting the diagonal makes the matrix nonsingular and BiCGSTAB then converges:

```matlab
B = A + 0.8*speye(n); rng(1); b = randn(n, 1);
[x, flag, relres, iter] = bicgstab(B, b, 1e-8, 300);
flag, relres, iter
```

**Discussion.** The matrix is $\mathrm{tridiag}(-1, 1, -0.5)$. Its eigenvalues, $1 + \sqrt2\cos\frac{j\pi}{101}$, are real and straddle zero. The one nearest zero is about $0.009$, which on its own would suggest a condition number of a few hundred, yet the condition number is about $10^{16}$. The determinant satisfies $d_n = d_{n-1} - \tfrac12d_{n-2}$, so $|d_n| \sim 0.707^n \approx 10^{-15}$: the matrix is extremely *non-normal*, and its eigenvalues say little about its conditioning. No iterative method can solve this system meaningfully. When the problem is well posed but indefinite (eigenvalues on both sides of zero), BiCGSTAB's minimal-residual factor $1 - \omega\lambda$ cannot be small for both signs of $\lambda$, and it often stagnates; GMRES, or BiCGSTAB($\ell$), is then the safer choice.
:::
