# Finite Elements and Spectral Collocation

:::problem id=fem1d grade=1 title="Linear finite elements in one dimension" source="Courant 1943"
Solve $-u'' = 1$ on $[0,1]$, $u(0) = u(1) = 0$, with 20 interior nodes and piecewise linear 'hat' functions, and compare with $u = \tfrac12x(1-x)$.
:::

:::problem id=chebdiff grade=2 title="The Chebyshev differentiation matrix" source="Trefethen 2000"
Construct the Chebyshev spectral differentiation matrix $D_N$ on the points $x_j = \cos(j\pi/N)$, $N = 24$, and test it on $u = e^x\sin 5x$.
:::

:::problem id=chebbvp grade=2 title="A spectral boundary value problem solver" source="Trefethen 2000"
Solve $u'' = e^{4x}$ on $[-1,1]$, $u(\pm1) = 0$, by Chebyshev collocation with $N = 16$, and compare with the exact solution $u = (e^{4x} - x\sinh 4 - \cosh 4)/16$.
:::
