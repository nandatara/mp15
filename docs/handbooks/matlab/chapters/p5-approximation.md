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
