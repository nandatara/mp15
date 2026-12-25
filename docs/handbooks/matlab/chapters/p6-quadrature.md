# Differentiation and Quadrature

:::problem id=romberg grade=2 title="Romberg integration and the pendulum" source=""
The period of a pendulum of length $L$ swinging to angle $\theta_0$ is $T = 4\sqrt{L/g}\,K(k)$,
$k = \sin(\theta_0/2)$, where $K(k) = \int_0^{\pi/2} d\theta / \sqrt{1 - k^2 \sin^2\theta}$. Evaluate $K$
by Romberg integration for several amplitudes and compare with `ellipke`.
:::

:::problem id=golubwelsch grade=3 title="Gauss–Legendre quadrature by Golub–Welsch" source="Golub and Welsch 1969"
Compute the nodes and weights of $n$-point Gauss–Legendre quadrature from the eigenvalues and eigenvectors of
the symmetric tridiagonal Jacobi matrix, and test them.
:::

:::problem id=tanhsinh grade=3 title="Tanh-sinh quadrature" source="Takahasi and Mori 1974"
Evaluate the singular integral $\int_0^1 \dfrac{\ln x}{\sqrt{x}}\,dx = -4$ with the double-exponential
tanh-sinh substitution.
:::

<!-- phase 11o problems -->

:::problem id=nystrom grade=3 title="A Fredholm integral equation by Nyström's method" source="Nyström 1930"
Solve $y(t) - \int_0^1 ts\,y(s)\,ds = e^t - t$, whose solution is $y = e^t$, by replacing the integral with a quadrature rule and collocating at its nodes: first with the midpoint rule ($N = 4, 8, 16$), then with Gauss–Legendre ($N = 2, 3, 4$).
:::

:::problem id=volterra grade=2 title="A Volterra integral equation by the trapezoidal rule" source="Volterra 1896"
Solve $y(t) = 1 + \int_0^t y(s)\,ds$ on $[0, 1]$ (solution $e^t$) by marching with the trapezoidal rule, for $N = 10, 20, 40, 80$ steps.
:::

:::problem id=hpintegrate grade=3 title="Integrating like the HP-15C" source="Kahan 1980"
The HP-34C and HP-15C integrate $\int_a^b f$ after the substitution $x = \frac{a+b}2 + \frac{b-a}4\,u(3 - u^2)$, $-1 \le u \le 1$, sampling only at interior points. Apply the substitution with the midpoint rule to $\int_0^1 x^{-1/2}\,dx = 2$ and compare with the plain midpoint rule.
:::
