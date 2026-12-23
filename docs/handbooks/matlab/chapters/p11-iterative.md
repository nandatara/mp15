# Stationary and Krylov Iterative Solvers

:::problem id=sor grade=3 title="Jacobi, Gauss–Seidel and SOR" source="Young 1950"
Compare the convergence of the Jacobi, Gauss–Seidel and optimal SOR iterations on the one-dimensional
discrete Laplacian.
:::

:::problem id=cg grade=2 title="The conjugate gradient method" source="Hestenes and Stiefel 1952"
Implement the unpreconditioned conjugate gradient method for a symmetric positive definite matrix and track
the residual.
:::

:::problem id=pcgichol grade=2 title="Preconditioned CG with incomplete Cholesky" source="Meijerink and van der Vorst 1977"
Solve a two-dimensional Poisson system with `pcg`, with and without incomplete Cholesky preconditioning
(`ichol`).
:::

:::problem id=gmres grade=3 title="Restarted GMRES" source="Saad and Schultz 1986"
Solve a nonsymmetric advection–diffusion system with restarted `gmres` and compare restart lengths.
:::

:::problem id=bicgstab grade=3 title="BiCGSTAB" source="van der Vorst 1992"
Solve a nonsymmetric indefinite system with `bicgstab` and monitor its convergence.
:::
