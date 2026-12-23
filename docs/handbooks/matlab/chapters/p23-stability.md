# Stability and Analysis

:::problem id=impliciteuler grade=1 title="A-stability of backward Euler" source="Dahlquist 1963"
Apply backward Euler with the large step $h = 0.1$ to $y' = -1000y$, $y(0) = 1$, and compare with forward Euler.
:::

:::problem id=trapezoid grade=2 title="Oscillations of the trapezoidal rule" source="Dahlquist 1963"
Apply the trapezoidal rule with $h = 0.1$ to $y' = -1000y$, $y(0) = 1$, and observe the sign-alternating, slowly decaying iterates.
:::

:::problem id=cfl grade=2 title="The stability limit of the explicit heat scheme" source="Courant, Friedrichs and Lewy 1928"
Run the explicit scheme $u_j^{n+1} = u_j^n + r(u_{j+1}^n - 2u_j^n + u_{j-1}^n)$ for the heat equation with $r = 0.48$ and $r = 0.52$, and compare.
:::

:::problem id=nls grade=3 title="The nonlinear Schrödinger equation by split-step Fourier" source="Hardin and Tappert 1973"
Propagate the soliton $\psi(x, 0) = \mathrm{sech}\,x$ of the cubic nonlinear Schrödinger equation $i\psi_t + \psi_{xx} + 2|\psi|^2\psi = 0$ on $[-10, 10)$ with 128 Fourier modes by Strang splitting with $\Delta t = 0.01$, and check conservation of the $L^2$ norm.
:::

:::problem id=blackscholes grade=3 title="The Black–Scholes equation by finite differences" source="Black and Scholes 1973"
Price a European call with strike 100, interest rate 5%, volatility 20% and one year to expiry by solving the Black–Scholes equation backward in time with implicit Euler on the grid $S = 2, 4, \dots, 198$ with 100 time steps, and compare with the Black–Scholes formula.
:::

:::problem id=duct grade=2 title="Poiseuille flow in a square duct" source="Boussinesq 1868"
Compute the steady laminar velocity $u(x, y)$ in a square duct by solving $-\nabla^2u = 1$ on the unit square with $u = 0$ on the walls, using `delsq(numgrid('S', 40))`, and find the centreline velocity.
:::

:::problem id=helmholtz grade=2 title="The Helmholtz equation" source="Helmholtz 1860"
Solve $-u'' - k^2u = \sin\pi x$ on $[0,1]$, $u(0) = u(1) = 0$, for $k = 10$ with second differences on 100 interior points, and compare with $u = \sin\pi x/(\pi^2 - k^2)$.
:::

:::problem id=dstpoisson grade=2 title="A Poisson solver in the eigenbasis" source="Buzbee, Golub and Nielson 1970"
Solve the 1-D Dirichlet problem $-u'' = \sin\pi x$ with 32 interior points by expanding in the eigenvectors of the discrete Laplacian, the discrete sine transform.
:::

:::problem id=richardson grade=2 title="The observed order of convergence" source="Richardson 1911"
Estimate the order of convergence $p$ of the central second difference for $f''(1)$, $f = e^x$, from the values at $h = 0.2, 0.1, 0.05$.
:::
