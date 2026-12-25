# Stiff, Chaotic and Nonlinear ODEs

:::problem id=vanderpol grade=3 title="The stiff van der Pol oscillator" source="van der Pol 1926"
Integrate the van der Pol equation $y'' - \mu(1 - y^2)y' + y = 0$ with $\mu = 500$, $y(0) = 2$, $y'(0) = 0$, over $[0, 1000]$ with `ode15s`, and compare its step count with that of `ode45`.
:::

:::problem id=lorenz grade=3 title="Sensitive dependence in the Lorenz system" source="Lorenz 1963"
Integrate the Lorenz system $x' = 10(y - x)$, $y' = x(28 - z) - y$, $z' = xy - \tfrac83z$ from $(1,1,1)$ and from $(1 + 10^{-8}, 1, 1)$ with tight tolerances, and measure how far apart the solutions drift.
:::

:::problem id=lotka grade=2 title="The Lotka–Volterra first integral" source="Lotka 1925; Volterra 1926"
Integrate the predator–prey system $x' = x - 0.1xy$, $y' = 0.075xy - 1.5y$ from $(10, 5)$ over $[0, 30]$ with `ode45`, and check how well the first integral $H = \delta x - \gamma\ln x + \beta y - \alpha\ln y$ is conserved.
:::

:::problem id=adaptiverk grade=2 title="Error control in an embedded Runge–Kutta pair" source="Dormand and Prince 1980"
Solve $y' = -10y + \sin t$, $y(0) = 1$, on $[0, 5]$ with `ode45` at `RelTol` $10^{-6}$, `AbsTol` $10^{-9}$, and examine the steps it takes.
:::

:::problem id=shooting grade=2 title="The linear shooting method" source="Keller 1968"
Solve $y'' = y + x$ on $[0,1]$, $y(0) = 0$, $y(1) = 1$, by combining two initial value solutions.
:::

<!-- phase 11o problems -->

:::problem id=robertson grade=3 title="Robertson's stiff chemical kinetics" source="Robertson 1966"
Solve the Robertson system $y_1' = -0.04y_1 + 10^4y_2y_3$, $y_2' = 0.04y_1 - 10^4y_2y_3 - 3\cdot10^7y_2^2$, $y_3' = 3\cdot10^7y_2^2$, $y(0) = (1, 0, 0)$, on $[0, 40]$ with `ode15s`, check that $y_1 + y_2 + y_3 = 1$ is conserved, and compare with `ode45` on $[0, 0.5]$.
:::
