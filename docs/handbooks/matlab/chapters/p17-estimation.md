# Linear Programming, Regression and Estimation

:::problem id=linprog grade=2 title="Linear programming" source="Dantzig 1947"
Maximize $3x_1 + 5x_2$ subject to $x_1 \le 4$, $2x_2 \le 12$, $3x_1 + 2x_2 \le 18$, $x \ge 0$, with `linprog`.
:::

:::problem id=ridge grade=2 title="Ridge regression" source="Hoerl and Kennard 1970"
Fit $y = \beta_1x_1 + \beta_2x_2$ when $x_2 = x_1 + 10^{-3}\varepsilon$ is nearly collinear with $x_1$, by ordinary least squares and by ridge regression $(X^{\mathsf T}X + \lambda I)\boldsymbol\beta = X^{\mathsf T}\mathbf y$ with $\lambda = 0.1$.
:::

:::problem id=logistic grade=3 title="Logistic regression by iteratively reweighted least squares" source="Nelder and Wedderburn 1972"
Fit $P(y = 1\mid x) = 1/(1 + e^{-(w_0 + w_1x)})$ to 60 labelled points by Newton's method written as iteratively reweighted least squares (IRLS).
:::

:::problem id=kmeans grade=2 title="k-means clustering" source="Lloyd 1957"
Cluster 150 points drawn from three Gaussian blobs into $K = 3$ groups by alternating between assigning points to the nearest centre and moving each centre to the mean of its points, starting from the first three points.
:::

:::problem id=kalman grade=3 title="A one-dimensional Kalman filter" source="Kalman 1960"
Track an object moving one unit per step from position measurements with noise of standard deviation 2, using a scalar Kalman filter with process noise variance $Q = 0.1$ and measurement variance $R = 4$.
:::
