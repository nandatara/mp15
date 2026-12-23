# Applications of Matrix Factorizations

:::problem id=pca grade=2 title="Principal component analysis" source="Pearson 1901, Hotelling 1933"
Reduce the dimension of correlated three-dimensional data by the SVD of the centred data matrix.
:::

:::problem id=lowrank grade=2 title="Low-rank approximation" source="Eckart and Young 1936"
Measure the relative Frobenius error $\|A - A_k\|_F/\|A\|_F$ of the rank-$k$ SVD approximations of a test
matrix.
:::

:::problem id=expmtaylor grade=3 title="The matrix exponential by scaling and squaring" source="Moler and Van Loan 1978"
Approximate $e^A$ by scaling and squaring with a truncated Taylor series and compare with `expm`.
:::

:::problem id=polar grade=3 title="The polar decomposition by Newton's method" source="Higham 1986"
Compute the orthogonal polar factor $U$ of an invertible $A = UP$ by Newton's iteration
$X_{k+1} = \tfrac12(X_k + X_k^{-\mathsf T})$.
:::

:::problem id=kronlap grade=1 title="The 2-D Laplacian as a Kronecker sum" source=""
Assemble the two-dimensional Dirichlet Laplacian as $L_{2D} = I \otimes L_{1D} + L_{1D} \otimes I$.
:::
