# Unconstrained and Constrained Optimization

The third set of problems turns to optimization, approximation, and stochastic methods: minimizing functions with and without derivatives, approximating and transforming data, Monte Carlo methods and stochastic processes, linear programming and statistical estimation. As in the second set, each solution runs and discusses the problem set's own program.

:::problem id=golden grade=1 title="Golden-section search" source="Kiefer 1953"
Minimize $f(x) = (x-2)^2 + \tfrac12\sin 3x$ on $[0, 4]$ by golden-section search, keeping the bracket ratio $\phi = (\sqrt5 - 1)/2$.
:::

:::problem id=steepest grade=2 title="Steepest descent and zig-zagging" source="Cauchy 1847"
Minimize $f(\mathbf x) = \tfrac12\mathbf x^{\mathsf T}A\mathbf x - \mathbf b^{\mathsf T}\mathbf x$ with $A = \mathrm{diag}(1, 20)$ by steepest descent with exact line search from $(10, 1)$, and observe the zig-zag path.
:::

:::problem id=bfgs grade=3 title="BFGS on the Rosenbrock function" source="Broyden, Fletcher, Goldfarb, Shanno 1970"
Minimize Rosenbrock's banana function $f(x,y) = (1-x)^2 + 100(y - x^2)^2$ from $(-1.2, 1)$ with the BFGS quasi-Newton method and a backtracking Armijo line search.
:::

:::problem id=projgrad grade=2 title="Projected gradient descent on a box" source="Goldstein 1964"
Minimize $\tfrac12\mathbf x^{\mathsf T}A\mathbf x - \mathbf b^{\mathsf T}\mathbf x$, $A = \begin{pmatrix}4&1\\1&3\end{pmatrix}$, $\mathbf b = (10, 2)$, subject to $0 \le x_i \le 2$, by projected gradient descent.
:::

:::problem id=neldermead grade=2 title="Nelder–Mead on a non-smooth function" source="Nelder and Mead 1965"
Use the derivative-free `fminsearch` to minimize $f(\mathbf x) = |x_1 - 1.5| + 2|x_2 + 0.7| + 0.1(x_1^2 + x_2^2)$.
:::

<!-- phase 11o problems -->

:::problem id=kkt grade=3 title="Equality constraints: Newton's method on the KKT system" source="Karush 1939, Kuhn and Tucker 1951"
Minimize $x_1^2 + x_2^2 + x_3^2$ subject to $x_1 + 2x_2 + 3x_3 = 6$ and $x_1^2 + x_3^2 = 1$ by Newton's method on the first-order conditions of the Lagrangian $\mathcal L = f - \boldsymbol\lambda^{\mathsf T}\mathbf c$, and verify the second-order condition on the tangent space.
:::
