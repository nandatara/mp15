# Eigenvalue and SVD Algorithms

:::problem id=inverseit grade=2 title="Shifted inverse iteration" source="Wielandt 1944"
Find the eigenvalue of a matrix closest to the shift $\mu = 3.1$ by shifted inverse iteration.
:::

:::problem id=rqi grade=3 title="Rayleigh quotient iteration" source="Rayleigh 1877, Ostrowski 1958"
Converge cubically to an eigenpair of a symmetric matrix with Rayleigh quotient iteration.
:::

:::problem id=qralg grade=2 title="The unshifted QR algorithm" source="Francis 1961, Kublanovskaya 1961"
Compute the eigenvalues of a symmetric matrix by repeated QR factorizations $A_k = Q_kR_k$,
$A_{k+1} = R_kQ_k$.
:::

:::problem id=arnoldi grade=3 title="Arnoldi iteration and Ritz values" source="Arnoldi 1951"
Run $m = 15$ steps of the Arnoldi iteration on a $200\times200$ sparse matrix and compare the Ritz values
with the extreme eigenvalues.
:::

:::problem id=lanczos grade=3 title="Lanczos tridiagonalization" source="Lanczos 1950"
Build the symmetric tridiagonal matrix $T_m$ by the three-term Lanczos recurrence and extract the extreme
eigenvalues.
:::

:::problem id=pinv grade=2 title="The pseudoinverse and the minimum-norm solution" source="Moore 1920, Penrose 1955"
Compute the Moore–Penrose pseudoinverse $A^+$ of a rank-deficient matrix from its truncated SVD.
:::

:::problem id=gershgorin grade=2 title="Gershgorin's discs" source="Gershgorin 1931"
Plot the Gershgorin discs of a complex matrix together with its eigenvalues.
:::

<!-- phase 11o problems -->

:::problem id=springmass grade=2 title="Natural frequencies of a spring–mass chain" source="Rayleigh 1877"
Four masses $m = (2, 1, 1, 0.5)$ kg are joined in a chain by springs $k = (100, 80, 60, 40)$ N/m, the first spring fixed to a wall. Find the natural frequencies from the generalized eigenproblem $K\mathbf v = \omega^2M\mathbf v$ with `eig(K,M)`, check the $M$-orthogonality of the modes, and solve the problem again as an ordinary symmetric one by the Cholesky factor of $M$.
:::

:::problem id=buckling grade=3 title="The buckling load of a tapered column" source="Euler 1744"
A pinned–pinned column of length $L$ has bending stiffness $EI(x) = EI_m(1 + 0.5x/L)$. Its buckling load satisfies $EI(x)\,y'' + Py = 0$, $y(0) = y(L) = 0$. With $s = x/L$ and $\lambda = PL^2/EI_m$, compute the two lowest $\lambda$ by finite differences on $N = 20, 40, 80$ intervals and compare with the uniform column ($\lambda = \pi^2$).
:::

:::problem id=sturm grade=3 title="Eigenvalues of a tridiagonal matrix by Sturm sequences" source="Givens 1954, Wilkinson 1962"
For the symmetric tridiagonal matrix with $2$ on the diagonal and $-1$ beside it ($n = 20$), find $\lambda_3$ by bisection on the eigenvalue count, and count the eigenvalues in $[1, 2)$ without computing any.
:::

:::problem id=jordan grade=3 title="Eigenvalue sensitivity: a symmetric matrix and a Jordan block" source="Weyl 1912, Lidskii 1966"
Perturb a random symmetric $8\times8$ matrix by a random $E$ with $\|E\|_2 = 10^{-10}$ and compare the eigenvalue changes with Weyl's bound. Then perturb the $8\times8$ Jordan block with eigenvalue 2 by $10^{-10}$ in its bottom-left corner and compare with $\varepsilon^{1/8}$.
:::

:::problem id=shiftedqr grade=3 title="Hessenberg reduction and the shifted QR algorithm" source="Francis 1961"
Reduce $A = \mathrm{randn}(8) + \mathrm{diag}(1{:}8)$ (with `rng(4)`) to upper Hessenberg form by Householder reflections, then compute all its eigenvalues by the QR algorithm with Wilkinson shifts and deflation. Compare with `eig`.
:::
