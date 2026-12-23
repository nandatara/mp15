# Time-Dependent PDEs

The fourth and last set of problems is about differential equations: time-dependent and elliptic PDEs, finite elements and spectral collocation, stiff, chaotic and conservative ODEs, and the stability analysis that ties them together. As before, each solution runs and discusses the problem set's own program.

:::problem id=cranknicolson grade=2 title="Crank–Nicolson for the heat equation" source="Crank and Nicolson 1947"
Solve $u_t = u_{xx}$ on $[0,1]$ with $u(0,t) = u(1,t) = 0$ and $u(x,0) = \sin\pi x$ by the Crank–Nicolson scheme with 40 interior points and $\Delta t = 0.01$ up to $t = 0.2$, and compare with the exact solution $e^{-\pi^2t}\sin\pi x$.
:::

:::problem id=laxwendroff grade=2 title="Lax–Wendroff for advection" source="Lax and Wendroff 1960"
Advect a Gaussian pulse $u_t + cu_x = 0$ on a periodic grid of 100 points with Courant number $\nu = c\Delta t/\Delta x = 0.8$ for 50 steps by the Lax–Wendroff scheme, and measure the peak.
:::

:::problem id=leapfrog grade=2 title="Leapfrog for the wave equation" source="Courant, Friedrichs and Lewy 1928"
Simulate a vibrating string $u_{tt} = c^2u_{xx}$, $u = 0$ at both ends, $u(x,0) = \sin\pi x$, $u_t(x,0) = 0$, by the centred leapfrog scheme with 50 interior points and Courant number $\nu = 0.9$ for 40 steps.
:::

:::problem id=adi grade=3 title="The ADI method for the 2-D heat equation" source="Peaceman and Rachford 1955"
Solve $u_t = u_{xx} + u_{yy}$ on the unit square with zero boundary values and $u = \sin\pi x\sin\pi y$ at $t = 0$ by the Peaceman–Rachford alternating direction implicit method with $20\times20$ interior points and $\Delta t = 0.01$, to $t = 0.1$.
:::
