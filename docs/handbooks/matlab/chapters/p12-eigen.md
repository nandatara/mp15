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
