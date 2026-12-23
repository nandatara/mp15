# Linear Systems, Least Squares and Eigenvalues

:::problem id=hilbert grade=3 title="The Hilbert matrix and iterative refinement" source="Wilkinson, Moler"
For $H = $ `hilb(n)` and $\mathbf{b} = H\mathbf{1}$, solve $H\mathbf{x} = \mathbf{b}$ in single precision, then
apply mixed-precision iterative refinement (residuals in double) to recover the lost digits. For which $n$
does refinement work, and why?
:::

:::problem id=leastsq grade=3 title="Least squares: normal equations, QR and SVD" source="Golub 1965"
Solve a nearly rank-deficient least-squares problem $\min_{\mathbf{x}} \|A\mathbf{x} - \mathbf{b}\|_2$ by the
normal equations, by Householder QR and by the SVD, and show the $\kappa(A)^2$ penalty of the normal
equations.
:::

:::problem id=tikhonov grade=4 title="Tikhonov regularization and the L-curve" source="Tikhonov 1963, Hansen 1992"
Discretize the Fredholm integral equation of the first kind of gravity surveying,
$\int_0^1 \dfrac{d}{(d^2 + (s-t)^2)^{3/2}} f(t)\,dt = g(s)$, add noise to $g$, and recover $f$ by Tikhonov
regularization $\min \|A\mathbf{f}-\mathbf{g}\|_2^2 + \lambda^2 \|\mathbf{f}\|_2^2$. Plot the L-curve and
choose $\lambda$.
:::

:::problem id=pagerank grade=3 title="PageRank by the power method" source="Brin and Page 1998"
Compute the PageRank vector of a small directed graph by a matrix-free power method with damping factor
$p = 0.85$, and check that the error falls by the factor $|\lambda_2| \le p$ at each step.
:::
