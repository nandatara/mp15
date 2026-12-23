# Partial Differential Equations

:::problem id=burgers grade=4 title="Burgers' equation by the method of lines" source="Burgers 1948"
Solve the periodic viscous Burgers equation $u_t + u u_x = \nu u_{xx}$ with central and with upwind
differences for $u u_x$, integrating in time with `ode15s`, and compare.
:::

:::problem id=lshape grade=4 title="Eigenvalues of the Laplacian on an L-shaped domain" source="Fox, Henrici and Moler 1967"
Compute the lowest eigenvalues of $-\nabla^2 u = \lambda u$ with Dirichlet conditions on the L-shaped domain
using `numgrid`, `delsq` and `eigs`, and draw the first eigenfunction.
:::

:::problem id=kdv grade=4 title="Solitons of the KdV equation" source="Korteweg and de Vries 1895, Zabusky and Kruskal 1965"
Solve the Korteweg–de Vries equation $u_t + 6uu_x + u_{xxx} = 0$ on a periodic domain with FFT derivatives
and an integrating factor with RK4, and follow two solitons through a collision.
:::
