# Solutions: Direct Factorizations and Pivoting

:::solution of=cholesky
**Method.**
:::steps
1. Column by column: $l_{jj} = \sqrt{a_{jj} - \sum_{k<j} l_{jk}^2}$, then $l_{ij} = \big(a_{ij} - \sum_{k<j} l_{ik}l_{jk}\big)/l_{jj}$ for $i > j$.
2. Solve $L\mathbf y = \mathbf b$ by forward substitution and $L^{\mathsf T}\mathbf x = \mathbf y$ by back substitution: `x = L'\(L\b)`.
3. The test matrix $M^{\mathsf T}M + I$ is symmetric positive definite for any $M$, so every square root is of a positive number.
:::

**The problem set's program.**

```matlab-file s2_p01_cholesky.m
%% Set 2, Problem 1: Cholesky Factorization
clear; clc;
n = 6; M = randn(n); A = M'*M + eye(n); b = ones(n,1);
L = zeros(n);
for j = 1:n
    L(j,j) = sqrt(A(j,j) - sum(L(j,1:j-1).^2));
    for i = j+1:n
        L(i,j) = (A(i,j) - L(i,1:j-1)*L(j,1:j-1)') / L(j,j);
    end
end
x = L' \ (L \ b);
fprintf('Residual: %.3e\n', norm(A*x - b));
```

```matlab
s2_p01_cholesky
```

**Check.** Compare with the built-in `chol`, which returns the upper factor $R = L^{\mathsf T}$, and try a matrix that is not positive definite:

```matlab error
R = chol(A); norm(L' - R)
chol([1 2; 2 1])
```

**Discussion.** Cholesky's method needs half the work of LU ($n^3/3$ flops) and no pivoting: positive definiteness alone guarantees that the pivots are positive and that the elements of $L$ are bounded, $|l_{ij}| \le \sqrt{a_{ii}}$. That is why it is stable without row exchanges. It is also the cheapest test for positive definiteness: the algorithm fails, by meeting the square root of a negative number, exactly when $A$ is not positive definite. The program draws a new random $M$ each run, so its residual differs from run to run.
:::

:::solution of=thomas
**Method.**
:::steps
1. Forward sweep: for $i = 2, \dots, n$, eliminate the subdiagonal with $w = a_{i-1}/b_{i-1}$: $b_i \gets b_i - wc_{i-1}$, $d_i \gets d_i - wd_{i-1}$.
2. Back substitution: $x_n = d_n/b_n$, then $x_i = (d_i - c_ix_{i+1})/b_i$.
3. That is Gaussian elimination without pivoting restricted to the three diagonals: $8n$ operations instead of $\frac23n^3$.
:::

**The problem set's program.**

```matlab-file s2_p02_thomas.m
%% Set 2, Problem 2: Thomas Algorithm
clear; clc;
n = 1000; a = -ones(n-1,1); b = 2*ones(n,1); c = -ones(n-1,1); d = ones(n,1);
for i = 2:n
    w = a(i-1) / b(i-1);
    b(i) = b(i) - w * c(i-1);
    d(i) = d(i) - w * d(i-1);
end
x = zeros(n,1); x(n) = d(n) / b(n);
for i = n-1:-1:1
    x(i) = (d(i) - c(i)*x(i+1)) / b(i);
end
fprintf('Midpoint value: %.6f\n', x(round(n/2)));
```

```matlab
s2_p02_thomas
```

**Check.** The system is $-x_{i-1} + 2x_i - x_{i+1} = 1$ with $x_0 = x_{n+1} = 0$, whose exact solution is $x_i = i(n + 1 - i)/2$; at $i = 500$ that is $500\cdot501/2 = 125250$, as printed. The same answer by `\` on the sparse matrix:

```matlab
n = 1000; e = ones(n, 1); T = spdiags([-e 2*e -e], -1:1, n, n);
y = T\ones(n, 1); y(500)
```

**Discussion.** The Thomas algorithm needs no pivoting when the matrix is diagonally dominant or symmetric positive definite, as here: the modified diagonal entries stay positive (they are $b_i = (i+1)/i$). It is the workhorse of implicit finite-difference schemes, cubic splines and line relaxation. The solution grows like $n^2$ because the right side was not scaled by $h^2$; with $h = 1/(n+1)$ it would approximate $u(x) = x(1-x)/2$.
:::

:::solution of=growth
**Method.**
:::steps
1. Take 1 on the diagonal, $-1$ below it, and 1 in the last column.
2. Partial pivoting makes no row exchanges (every candidate pivot has modulus 1), and each elimination step doubles the entries of the last column: $u_{in} = 2^{i-1}$.
3. Compute $\rho = \max|u_{ij}|/\max|a_{ij}|$ from `[~, U, ~] = lu(A)`.
:::

**The problem set's program.**

```matlab-file s2_p03_wilkinson_growth.m
%% Set 2, Problem 3: Wilkinson Partial Pivoting Growth Factor
clear; clc;
n = 30;
A = eye(n) - tril(ones(n), -1);
A(:, end) = 1;
[~, U, ~] = lu(A);
growth = max(abs(U(:))) / max(abs(A(:)));
fprintf('Observed growth factor: %.3e (2^(n-1) = %.3e)\n', growth, 2^(n-1));
```

```matlab
s2_p03_wilkinson_growth
```

**Check.** The bound for partial pivoting is $\rho \le 2^{n-1}$, attained here. Random matrices are very different:

```matlab
rng(1); for n = [30 100 300], A = randn(n); [~, U] = lu(A); fprintf('n = %3d: growth %.1f\n', n, max(abs(U(:)))/max(abs(A(:)))), end
```

**Discussion.** Wilkinson's backward error analysis showed that Gaussian elimination computes the exact solution of $(A + E)\mathbf x = \mathbf b$ with $\|E\| \lesssim n\rho\,\varepsilon\|A\|$. The growth factor is therefore the only thing that can make partial pivoting unstable, and this matrix shows it can be catastrophic: $\rho = 5\times10^8$ costs nine digits. Yet in practice, on random and real matrices, growth stays small (of order $n^{2/3}$ for random matrices), which is why partial pivoting is used everywhere. Why bad cases are so rare is still not fully explained.
:::

:::solution of=sherman
**Method.**
:::steps
1. With $A^{-1}$ available through its $LU$ factors, solve $A\mathbf y = \mathbf b$ and $A\mathbf z = \mathbf u$: two triangular solves each, $O(n^2)$.
2. The Sherman–Morrison formula gives $\mathbf x = \mathbf y - \dfrac{\mathbf v^{\mathsf T}\mathbf y}{1 + \mathbf v^{\mathsf T}\mathbf z}\,\mathbf z$.
3. Check against a fresh solve of $(A + \mathbf u\mathbf v^{\mathsf T})\mathbf x = \mathbf b$, which costs $O(n^3)$.
:::

**The problem set's program.**

```matlab-file s2_p04_sherman_morrison.m
%% Set 2, Problem 4: Sherman-Morrison Formula
clear; clc;
n = 50; A = randn(n) + 5*eye(n); u = randn(n,1); v = randn(n,1); b = randn(n,1);
[L, U, P] = lu(A);
y = U \ (L \ (P * b));
z = U \ (L \ (P * u));
x = y - (v' * y) / (1 + v' * z) * z;
fprintf('Error vs direct solve: %.3e\n', norm(x - (A + u*v')\b));
```

```matlab
s2_p04_sherman_morrison
```

**Check.** The formula fails when $1 + \mathbf v^{\mathsf T}A^{-1}\mathbf u = 0$, which is exactly when $A + \mathbf u\mathbf v^{\mathsf T}$ is singular:

```matlab
A = [2 0; 0 3]; u = [1; 0]; v = [-2; 0];
1 + v'*(A\u)
det(A + u*v')
```

**Discussion.** Rank-one updates appear whenever a model changes a little: one element of a structure, one constraint in the simplex method, one observation in recursive least squares. Updating the solution costs $O(n^2)$ instead of refactoring at $O(n^3)$; the Woodbury formula does the same for rank $k$. The formula is numerically safe when the denominator $1 + \mathbf v^{\mathsf T}\mathbf z$ is not small; when it is, the updated matrix is nearly singular and no method can do well.
:::
