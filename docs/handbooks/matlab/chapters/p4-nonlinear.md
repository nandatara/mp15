# Nonlinear Equations and Optimization

:::problem id=colebrook grade=2 title="The Colebrook–White equation" source="Colebrook 1939"
Solve $\dfrac{1}{\sqrt{f}} = -2\log_{10}\left(\dfrac{\varepsilon/D}{3.7} + \dfrac{2.51}{\mathrm{Re}\sqrt{f}}\right)$
for the friction factor $f$ of turbulent pipe flow, with $\varepsilon/D = 10^{-4}$ and $\mathrm{Re} = 10^5$, by
fixed-point iteration and by Newton's method.
:::

:::problem id=broyden grade=3 title="Newton's and Broyden's methods for systems" source="Broyden 1965"
Solve $x^2 + y^2 = 4$, $e^x + y = 1$ by Newton's method with the exact Jacobian and by Broyden's rank-one
quasi-Newton update, and compare the function evaluations and the convergence.
:::

:::problem id=qd grade=3 title="The quotient-difference algorithm" source="Rutishauser 1954, Henrici"
Implement the quotient-difference (QD) algorithm to approximate all the roots of
$p(x) = (x - 0.5)(x - 2)(x - 5)(x - 12)$ at once, without initial guesses, and explain its rate of
convergence.
:::

:::problem id=levmar grade=4 title="Levenberg–Marquardt" source="Levenberg 1944, Marquardt 1963"
Fit the two-compartment pharmacokinetic model $C(t) = A_1 e^{-\lambda_1 t} + A_2 e^{-\lambda_2 t}$ to noisy
concentration data with the Levenberg–Marquardt algorithm.
:::
