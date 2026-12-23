# Direct Factorizations and Pivoting

The second set of problems is about linear algebra: direct and iterative methods for linear systems,
orthogonalization, eigenvalues, and the factorizations at the heart of scientific computing. Each problem
comes with the problem set's own program, which the solution runs and discusses.

:::problem id=cholesky grade=2 title="Cholesky factorization" source="Cholesky 1910"
Factor a symmetric positive definite matrix as $A = LL^{\mathsf T}$ by the Cholesky algorithm and solve
$A\mathbf x = \mathbf b$.
:::

:::problem id=thomas grade=2 title="The Thomas algorithm" source="Thomas 1949"
Solve the $O(n)$ tridiagonal system of a one-dimensional Poisson discretization with the Thomas algorithm.
:::

:::problem id=growth grade=2 title="The growth factor of partial pivoting" source="Wilkinson 1961"
Construct Wilkinson's worst case for Gaussian elimination with partial pivoting and measure the growth factor
$\rho = \max|U_{ij}| / \max|A_{ij}|$.
:::

:::problem id=sherman grade=2 title="The Sherman–Morrison formula" source="Sherman and Morrison 1950"
Given an $LU$ factorization of $A$, solve $(A + \mathbf u\mathbf v^{\mathsf T})\mathbf x = \mathbf b$ in
$O(n^2)$ operations.
:::
