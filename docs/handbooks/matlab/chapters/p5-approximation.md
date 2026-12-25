# Approximation and Interpolation

:::problem id=chebyshev grade=3 title="Chebyshev points and barycentric interpolation" source="Runge 1901, Berrut and Trefethen 2004"
Interpolate Runge's function $f(x) = 1/(1+25x^2)$ on $[-1, 1]$ in equispaced points and in Chebyshev
extreme points, using the barycentric formula, for $n = 10, 20, 40$.
:::

:::problem id=clamped grade=3 title="The clamped cubic spline" source="de Boor"
Assemble and solve the tridiagonal system of the clamped cubic spline interpolating $\sin x$ on $[0, \pi]$,
and verify that its error is $O(h^4)$.
:::

:::problem id=remez grade=4 title="The Remez exchange algorithm" source="Remez 1934"
Compute the best uniform (minimax) approximation of degree 3 to $e^x$ on $[-1, 1]$ with the Remez exchange
algorithm.
:::

<!-- phase 11o problems -->

:::problem id=periodicspline grade=3 title="A periodic cubic spline" source="Ahlberg, Nilson and Walsh 1967"
A cam lifts its follower by $0, 0.5, 1.4, 2.6, 3.6, 4.2, 4.4, 4.2, 3.6, 2.6, 1.4, 0.5, 0$ mm at $\theta = 0°, 30°, \dots, 360°$. Fit a *periodic* cubic spline (value, slope and curvature continuous around the full turn) by solving the cyclic system for the second derivatives.
:::

:::problem id=chebecon grade=2 title="Chebyshev economization" source="Lanczos 1938"
Economize the degree-6 Taylor polynomial of $e^x$ on $[-1, 1]$: remove the $x^6$ term with $T_6$ to obtain a degree-5 polynomial, and compare its maximum error with that of the degree-5 Taylor polynomial.
:::
