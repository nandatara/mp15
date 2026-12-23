# Fast Elliptic and Nonlinear PDEs

:::problem id=fftpoisson grade=3 title="A fast Poisson solver by the 2-D FFT" source="Hockney 1965"
Solve $-\nabla^2u = f$ on the periodic square $[0, 2\pi)^2$ with $f = 2\sin x\cos y$ by the 2-D FFT on a $64\times64$ grid, and compare with the exact solution $\sin x\cos y$.
:::

:::problem id=twogrid grade=2 title="Smoothing by weighted Jacobi" source="Brandt 1977"
Apply five sweeps of weighted Jacobi ($\omega = \tfrac23$) for the 1-D Laplacian, with zero right-hand side, to the smooth error $\sin\pi x$ and the oscillatory error $\sin 40\pi x$ on 63 interior points, and compare how much each is reduced.
:::

:::problem id=allencahn grade=3 title="Phase separation in the Allen–Cahn equation" source="Allen and Cahn 1979"
Simulate $u_t = \varepsilon^2u_{xx} + u - u^3$ on the periodic interval $[-1, 1)$ with $\varepsilon^2 = 0.01$ and $u(x, 0) = \tfrac12\sin\pi x$ with `ode15s`, to $t = 5$.
:::

:::problem id=grayscott grade=3 title="A Gray–Scott reaction–diffusion system" source="Gray and Scott 1984"
Integrate the 1-D Gray–Scott system $u_t = D_uu_{xx} - uv^2 + F(1 - u)$, $v_t = D_vv_{xx} + uv^2 - (F + k)v$ with $D_u = 2\times10^{-5}$, $D_v = 10^{-5}$, $F = 0.04$, $F + k = 0.1$ on a periodic grid of 40 points with `ode15s`.
:::
