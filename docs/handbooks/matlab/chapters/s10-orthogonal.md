# Solutions: Orthogonalization and Least Squares

:::solution of=householder
**Method.**
:::steps
1. For column $k$, take $\mathbf x$ = the part of the column on and below the diagonal, and $\mathbf v = \mathbf x + \mathrm{sign}(x_1)\|\mathbf x\|\mathbf e_1$ (the sign avoids cancellation).
2. Apply $H = I - 2\mathbf v\mathbf v^{\mathsf T}$ (with $\mathbf v$ normalized) to the remaining columns: it maps $\mathbf x$ to $\mp\|\mathbf x\|\mathbf e_1$ and zeros the rest.
3. Accumulate $Q = H_1H_2\cdots H_n$ by applying each reflection from the right.
:::

**The problem set's program.**

```matlab-file s2_p05_householder_qr.m
%% Set 2, Problem 5: Householder QR
clear; clc;
A = randn(10, 6); [m, n] = size(A); R = A; Q = eye(m);
for k = 1:n
    x = R(k:m, k);
    s = sign(x(1)); if s == 0, s = 1; end
    v = x; v(1) = v(1) + s * norm(x);
    v = v / norm(v);
    R(k:m, k:n) = R(k:m, k:n) - 2 * v * (v' * R(k:m, k:n));
    Q(:, k:m) = Q(:, k:m) - 2 * (Q(:, k:m) * v) * v';
end
fprintf('||QR-A|| = %.3e, ||Q''Q-I|| = %.3e\n', norm(Q*R-A), norm(Q'*Q-eye(m)));
```

```matlab
s2_p05_householder_qr
```

**Check.** The built-in `qr` gives the same factors up to the signs of the columns of $Q$ and rows of $R$:

```matlab
rng(1); A = randn(10, 6); [Q, R] = qr(A, 0);
norm(abs(R) - abs(triu(R)))
norm(Q'*Q - eye(6))
```

**Discussion.** Householder QR is backward stable and produces a $Q$ that is orthogonal to working precision whatever the condition of $A$: here $\|Q^{\mathsf T}Q - I\| \approx 10^{-15}$. That is its advantage over Gram–Schmidt ({{problem:gramschmidt}}). Applying each reflection as a rank-one update, $R \gets R - 2\mathbf v(\mathbf v^{\mathsf T}R)$, costs $O(mn)$, never forming the $m\times m$ matrix $H$. The sign choice in step 1 matters: with the other sign, $x_1 - \|\mathbf x\|$ cancels when $\mathbf x$ is nearly a multiple of $\mathbf e_1$.
:::

:::solution of=gramschmidt
**Method.**
:::steps
1. The Läuchli matrix $\begin{pmatrix}1&1&1\\ \epsilon&0&0\\ 0&\epsilon&0\\ 0&0&\epsilon\end{pmatrix}$ with $\epsilon = 10^{-7}$ has nearly parallel columns: $\kappa(A) \approx \sqrt3/\epsilon$.
2. Classical Gram–Schmidt (CGS) subtracts from column $j$ its projections on the earlier $\mathbf q_i$, all computed from the *original* column.
3. Modified Gram–Schmidt (MGS) normalizes column $j$ and at once removes its component from all later columns, so each projection is computed from the already-reduced vector.
4. Compare $\|Q^{\mathsf T}Q - I\|$.
:::

**The problem set's program.**

```matlab-file s2_p06_cgs_vs_mgs.m
%% Set 2, Problem 6: CGS vs. MGS on Lauchli Matrix
clear; clc;
e = 1e-7; A = [1 1 1; e 0 0; 0 e 0; 0 0 e]; [m, n] = size(A);
Qc = zeros(m,n); Qm = A;
for j = 1:n
    v = A(:,j);
    for i = 1:j-1, v = v - (Qc(:,i)'*A(:,j))*Qc(:,i); end
    Qc(:,j) = v / norm(v);
end
for j = 1:n
    Qm(:,j) = Qm(:,j) / norm(Qm(:,j));
    for k = j+1:n, Qm(:,k) = Qm(:,k) - (Qm(:,j)'*Qm(:,k))*Qm(:,j); end
end
fprintf('CGS ortho err: %.3e\nMGS ortho err: %.3e\n', norm(Qc'*Qc-eye(n)), norm(Qm'*Qm-eye(n)));
```

```matlab
s2_p06_cgs_vs_mgs
```

**Check.** The condition number, and $\varepsilon\,\kappa(A)$ and $\varepsilon\,\kappa(A)^2$:

```matlab
e = 1e-7; A = [1 1 1; e 0 0; 0 e 0; 0 0 e];
k = cond(A)
[eps*k, eps*k^2]
```

**Discussion.** In exact arithmetic the two methods are identical. In floating point, CGS loses orthogonality in proportion to $\varepsilon\,\kappa(A)^2$, here about $10^{-2}$, while MGS loses it only in proportion to $\varepsilon\,\kappa(A)$, about $10^{-9}$ (Björck 1967). The small values $1 + \epsilon^2$ round to 1, so the first column's normalization forgets $\epsilon^2$, and CGS then projects the original columns against vectors that are no longer orthogonal. When orthogonality matters, use Householder QR, or MGS applied twice ('reorthogonalization'), which is how Krylov methods keep their bases orthogonal.
:::

:::solution of=givens
**Method.**
:::steps
1. An upper Hessenberg matrix has only one nonzero below the diagonal in each column.
2. For $j = 1, \dots, n-1$, choose $c = a/r$, $s = b/r$ with $a = r_{jj}$, $b = r_{j+1,j}$, $r = \sqrt{a^2 + b^2}$ (`hypot` avoids overflow); the rotation $\begin{pmatrix}c&s\\-s&c\end{pmatrix}$ applied to rows $j, j+1$ zeros $r_{j+1,j}$.
3. Only two rows change per rotation: the whole QR factorization costs $O(n^2)$, not $O(n^3)$.
:::

**The problem set's program.**

```matlab-file s2_p07_givens_qr.m
%% Set 2, Problem 7: Givens QR on Upper Hessenberg Matrix
clear; clc;
n = 8; H = triu(randn(n), -1); R = H;
for j = 1:n-1
    a = R(j,j); b = R(j+1,j); r = hypot(a, b);
    c = a/r; s = b/r;
    R([j, j+1], j:n) = [c, s; -s, c] * R([j, j+1], j:n);
end
fprintf('Max subdiagonal entry: %.3e\n', max(abs(tril(R, -1)), [], 'all'));
```

```matlab
s2_p07_givens_qr
```

**Check.** The diagonal of the result agrees with `qr` in absolute value:

```matlab
rng(2); n = 8; H = triu(randn(n), -1); R = H;
for j = 1:n-1
  r = hypot(R(j,j), R(j+1,j)); G = [R(j,j) R(j+1,j); -R(j+1,j) R(j,j)]/r;
  R([j j+1], j:n) = G*R([j j+1], j:n);
end
[~, R2] = qr(H); norm(abs(diag(R)) - abs(diag(R2)))
```

**Discussion.** Givens rotations zero one element at a time, which makes them the right tool when only a few elements must go: Hessenberg and tridiagonal matrices in the QR eigenvalue algorithm, and the small least-squares problem inside GMRES ({{problem:gmres}}), where one new rotation per step updates the factorization. The printed maximum subdiagonal entry is exactly zero because the rotation sets $-sa + cb = (-ba + ab)/r$, which rounds to zero.
:::

:::solution of=tls
**Method.**
:::steps
1. Ordinary least squares assumes only $\mathbf b$ is noisy and minimizes the vertical distances.
2. Total least squares allows errors in $A$ too and finds the smallest perturbation $[\Delta A \mid \Delta\mathbf b]$ that makes the system consistent.
3. Its solution comes from the right singular vector $\mathbf v$ of $[A \mid \mathbf b]$ belonging to the smallest singular value: $\mathbf x = -\mathbf v_{1:n}/v_{n+1}$.
:::

**The problem set's program.**

```matlab-file s2_p08_total_ls.m
%% Set 2, Problem 8: Total Least Squares via SVD
clear; clc; rng(3);
x = linspace(0, 10, 40)'; y = 2*x + 1;
A = [x + 0.2*randn(size(x)), ones(size(x))]; b = y + 0.2*randn(size(y));
[~, ~, V] = svd([A, b], 0);
x_tls = -V(1:2, 3) / V(3, 3);
x_ols = A \ b;
fprintf('OLS: [%.3f, %.3f], TLS: [%.3f, %.3f]\n', x_ols, x_tls);
```

```matlab
s2_p08_total_ls
```

**Check.** With noise in $x$, the OLS slope is biased towards zero (*attenuation*). A larger experiment shows it. Here the data are centred first, which removes the exact column of ones, and TLS is applied to $[x \mid y]$ alone:

```matlab
rng(5); x = linspace(0, 10, 400)'; y = 2*x + 1;
xn = x + 1.5*randn(size(x)); b = y + 1.5*randn(size(y));
xo = [xn ones(size(x))]\b;
xc = xn - mean(xn); bc = b - mean(b); [~, ~, V] = svd([xc bc], 0);
fprintf('OLS slope %.3f   TLS slope %.3f   (true 2)\n', xo(1), -V(1,2)/V(2,2))
```

**Discussion.** TLS treats all columns symmetrically. Here the column of ones is exact, so a careful treatment keeps it unperturbed (*mixed* LS–TLS); centring the data, as in the check, does exactly that. Plain TLS perturbs the column of ones as well, which explains its slightly worse intercept in the program's run. On the larger noisy experiment it fails outright, with slope 0.25, because changing the column of ones is the cheapest way to make the system consistent. TLS is the right model when the noise in all variables is of similar size; when it is not, scale the columns first. It is less stable than OLS when the smallest singular values of $[A \mid \mathbf b]$ are close together.
:::
