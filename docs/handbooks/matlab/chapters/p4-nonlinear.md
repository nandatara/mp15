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

<!-- phase 11o problems -->

:::problem id=cstr grade=3 title="Steady states of an exothermic reactor" source="van Heerden 1953; Aris 1965"
A continuous stirred-tank reactor with a first-order exothermic reaction has, in dimensionless form, the steady-state condition
$$g(\theta) = \theta + \kappa(\theta - \theta_c) - B\,x_A(\theta) = 0,\qquad x_A(\theta) = \frac{\mathrm{Da}\,e^{\theta/(1+\theta/\gamma)}}{1 + \mathrm{Da}\,e^{\theta/(1+\theta/\gamma)}},$$
heat removed minus heat generated. With $B = 8$, $\gamma = 20$, $\mathrm{Da} = 0.072$, $\kappa = 0.3$, $\theta_c = 0$, find all steady states and decide which are stable.
:::

:::problem id=aitken grade=2 title="Aitken's extrapolation and Steffensen's method" source="Aitken 1926, Steffensen 1933"
Iterate $x_{k+1} = \cos x_k$ from $x_0 = 1$. Accelerate the linearly convergent sequence with Aitken's $\Delta^2$ process, then turn it into Steffensen's method and observe quadratic convergence.
:::

:::problem id=modnewton grade=2 title="Newton's method at a double root" source="Schröder 1870"
Apply Newton's method to $f(x) = x^3 - 3x + 2 = (x-1)^2(x+2)$ from $x_0 = 2$, and compare with the modified iteration $x_{k+1} = x_k - m f(x_k)/f'(x_k)$ for the multiplicity $m = 2$.
:::

:::problem id=durandkerner grade=2 title="All roots at once: the Durand–Kerner iteration" source="Weierstrass 1891, Durand 1960, Kerner 1966"
Find all five roots of $p(x) = x^5 - 4.5x^4 + 8x^3 - 6x^2 + 0.5x + 1.5$ simultaneously by the Durand–Kerner (Weierstrass) iteration, starting from the powers of $0.4 + 0.9i$, and compare with `roots`.
:::

:::problem id=twolink grade=2 title="Inverse kinematics of a two-link arm" source="Craig 2005"
A planar arm has links of length $L_1 = 1$ and $L_2 = 0.7$ and joint angles $q_1, q_2$; its tip is at $(L_1\cos q_1 + L_2\cos(q_1+q_2),\ L_1\sin q_1 + L_2\sin(q_1+q_2))$. Find the joint angles that put the tip at $(1.2, 0.8)$ by Newton's method, from two different starting configurations.
:::
