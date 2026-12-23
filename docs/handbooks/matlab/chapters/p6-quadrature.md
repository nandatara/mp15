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
