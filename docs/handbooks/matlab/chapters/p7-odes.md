# Ordinary Differential Equations

:::problem id=verlet grade=3 title="Symplectic integration of a Kepler orbit" source="Verlet 1967"
Compare the energy conservation of classical RK4 and of the symplectic velocity Verlet method on a Kepler
orbit of eccentricity $e = 0.6$.
:::

:::problem id=bratu grade=3 title="Bratu's problem" source="Bratu 1914"
Solve $y'' + \lambda e^y = 0$, $y(0) = y(1) = 0$, for $\lambda = 2$ by centred finite differences and
Newton's method, and compare with the exact solution.
:::

:::problem id=bdf grade=3 title="Stability regions of the BDF methods" source="Gear 1971"
Plot the boundaries of the regions of absolute stability of the backward differentiation formulas BDF1 to
BDF6 in the complex $z$-plane by the boundary locus method.
:::

:::problem id=mackeyglass grade=4 title="The Mackey–Glass equation" source="Mackey and Glass 1977"
Solve the delay differential equation $\dfrac{dx}{dt} = \dfrac{\beta\, x(t-\tau)}{1+x(t-\tau)^{n}} - \gamma x(t)$
with $\beta = 0.2$, $\gamma = 0.1$, $n = 10$ and $\tau = 17$ using `dde23`, and plot the delay phase portrait
$x(t-\tau)$ against $x(t)$.
:::
