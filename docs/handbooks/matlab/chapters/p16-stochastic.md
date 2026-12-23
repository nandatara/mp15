# Stochastic and Monte Carlo Methods

:::problem id=mcpi grade=1 title="Monte Carlo estimate of π" source="Metropolis and Ulam 1949"
Estimate $\pi$ as 4 times the fraction of random points in the unit square that fall inside the quarter circle, for $N = 10^3, \dots, 10^6$, and check the $O(N^{-1/2})$ error.
:::

:::problem id=antithetic grade=2 title="Antithetic variates" source="Hammersley and Morton 1956"
Estimate $\int_0^1 e^x\,dx$ by plain Monte Carlo and by antithetic variates, averaging $e^U$ and $e^{1-U}$, and compare the variances.
:::

:::problem id=vdcorput grade=2 title="Quasi-Monte Carlo with the van der Corput sequence" source="van der Corput 1935"
Integrate $e^x$ on $[0,1]$ with $N = 1024$ points of the base-2 van der Corput sequence, obtained by reflecting the binary digits of $k$ about the binary point, and compare with pseudo-random points.
:::

:::problem id=eulermaruyama grade=3 title="Euler–Maruyama for geometric Brownian motion" source="Maruyama 1955"
Simulate $dS = \mu S\,dt + \sigma S\,dW$ with $S_0 = 100$, $\mu = 0.08$, $\sigma = 0.2$ by the Euler–Maruyama method with 200 steps on $[0, 1]$ for 5000 paths, and compare the sample mean of $S(1)$ with the exact $\mathbb E[S(T)] = S_0e^{\mu T}$.
:::

:::problem id=markov grade=1 title="The stationary distribution of a Markov chain" source="Markov 1906"
Find the stationary distribution $\boldsymbol\pi$, with $\boldsymbol\pi P = \boldsymbol\pi$ and $\sum\pi_i = 1$, of the chain with transition matrix $P = \begin{pmatrix}0.7&0.2&0.1\\0.3&0.4&0.3\\0.2&0.3&0.5\end{pmatrix}$, by iteration and as a left eigenvector.
:::
