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

<!-- phase 11o problems -->

:::problem id=abm grade=2 title="The Adams–Bashforth–Moulton predictor–corrector" source="Bashforth and Adams 1883, Moulton 1926"
Solve $y' = -2ty$, $y(0) = 1$ on $[0, 2]$ with the fourth-order Adams–Bashforth predictor and Adams–Moulton corrector (PECE mode), starting with three RK4 steps, for $h = 0.1, 0.05, 0.025$.
:::

:::problem id=rkorder grade=4 title="Order conditions of Runge–Kutta methods" source="Butcher 1963"
Classical RK4 has stages $k_1, \dots, k_4$ with $k_4 = f(t+h, y + hk_3)$. Change only the fourth stage to $k_4 = f\big(t+h,\ y + h(0.1k_2 + 0.9k_3)\big)$, keeping the weights $(\frac16, \frac13, \frac13, \frac16)$. Measure the order of both methods on $y' = y\cos t$, $y(0) = 1$, and explain the result with the order conditions.
:::

:::problem id=creep grade=3 title="Creep rupture under rising load: quadrature, root finding and an event" source="Norton 1929, Robinson 1952"
A component creeps at the rate $\dot\varepsilon = A\sigma^n e^{-Q/RT}$ with $A = 10^{-6}$, $n = 5$, $Q = 200$ kJ/mol, while the stress $\sigma = 100 + 20t$ MPa and temperature $T = 900 + 10t$ K rise ($t$ in hours). It fails when the creep strain reaches $0.02$. Find the time to rupture twice: with `integral` and `fzero`, and with `ode45` stopped by an event.
:::
