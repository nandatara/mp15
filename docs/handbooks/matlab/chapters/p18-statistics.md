# Statistics and Numerical Verification

:::problem id=bootstrap grade=2 title="Bootstrap confidence intervals" source="Efron 1979"
Estimate a 95% confidence interval for the median of 50 samples from an exponential distribution with mean 2, from $B = 2000$ bootstrap resamples.
:::

:::problem id=boxmuller grade=1 title="The Box–Muller transform" source="Box and Muller 1958"
Generate $10^5$ standard normal numbers from pairs of uniform numbers by $Z = \sqrt{-2\ln U_1}\cos 2\pi U_2$, and check their mean and standard deviation.
:::

:::problem id=metropolis grade=3 title="Metropolis–Hastings sampling" source="Metropolis et al. 1953; Hastings 1970"
Sample from the bimodal density $p(x) \propto e^{-(x+2)^2/2} + e^{-(x-2)^2/2}$ by a random-walk Metropolis sampler with proposal step $1.5Z$, and compare the sample mean and standard deviation with the exact values.
:::

:::problem id=fzerobench grade=2 title="Brent's method in fzero" source="Brent 1973"
Find the root of $x^3 - 2x - 5$ in $[2, 3]$ with `fzero` and report the number of function evaluations from its `output` structure.
:::

:::problem id=complexstep grade=2 title="The complex-step derivative" source="Squire and Trapp 1998"
Differentiate $f(x) = e^x/(\sin^3x + \cos^3x)$ at $x = 1.5$ by the complex step $f'(x) \approx \mathrm{Im}\,f(x + ih)/h$ with $h = 10^{-20}$, and compare with a forward difference.
:::
