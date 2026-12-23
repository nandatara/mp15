# Orthogonalization and Least Squares

:::problem id=householder grade=3 title="Householder QR" source="Householder 1958"
Compute $A = QR$ with Householder reflections $H = I - 2\mathbf v\mathbf v^{\mathsf T}/\mathbf v^{\mathsf T}\mathbf v$
and verify the orthogonality $\|Q^{\mathsf T}Q - I\|$.
:::

:::problem id=gramschmidt grade=3 title="Classical and modified Gram–Schmidt" source="Läuchli 1961, Björck 1967"
Compare the loss of orthogonality $\|Q^{\mathsf T}Q - I\|$ of classical and modified Gram–Schmidt on the
Läuchli matrix.
:::

:::problem id=givens grade=2 title="Givens rotations" source="Givens 1958"
Zero the subdiagonal entries of an upper Hessenberg matrix with plane rotations.
:::

:::problem id=tls grade=3 title="Total least squares" source="Golub and Van Loan 1980"
Fit a line when both $x$ and $y$ are noisy, by total least squares from the SVD of $[A \mid \mathbf b]$, and
compare with ordinary least squares.
:::
