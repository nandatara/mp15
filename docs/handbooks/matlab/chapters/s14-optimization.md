# Solutions: Unconstrained and Constrained Optimization

:::solution of=golden
**Method.**
:::steps
1. Keep two interior points $x_1 = b - \phi(b-a)$ and $x_2 = a + \phi(b-a)$.
2. If $f(x_1) < f(x_2)$ the minimum lies in $[a, x_2]$, otherwise in $[x_1, b]$. Because $\phi^2 = 1 - \phi$, one of the old points is an interior point of the new bracket, so each step costs one function value.
3. After $k$ steps the bracket has length $\phi^k(b-a)$: 40 steps give $4\cdot0.618^{40} \approx 2\times10^{-8}$.
:::

**The problem set's program.**

```matlab-file s3_p01_golden_section.m
%% Set 3, Problem 1: Golden-Section Search
clear; clc;
f = @(x) (x - 2).^2 + 0.5*sin(3*x);
a = 0; b = 4; phi = (sqrt(5)-1)/2;
x1 = b - phi*(b-a); x2 = a + phi*(b-a); f1 = f(x1); f2 = f(x2);
for k = 1:40
    if f1 < f2, b = x2; x2 = x1; f2 = f1; x1 = b - phi*(b-a); f1 = f(x1);
    else, a = x1; x1 = x2; f1 = f2; x2 = a + phi*(b-a); f2 = f(x2); end
end
fprintf('Min at x = %.8f, f(x) = %.8f\n', (a+b)/2, f((a+b)/2));
```

```matlab
s3_p01_golden_section
```

**Check.** The function is not convex ($f'' = 2 - 4.5\sin 3x$ changes sign), so first confirm that it has only one local minimum in $[0, 4]$; then compare with `fminbnd`:

```matlab
f = @(x) (x - 2).^2 + 0.5*sin(3*x); x = linspace(0, 4, 4001); y = f(x);
i = find(y(2:end-1) < y(1:end-2) & y(2:end-1) < y(3:end)) + 1; x(i)
format long; fminbnd(f, 0, 4)
format short
```

**Discussion.** Golden-section search needs only function values and the assumption of a single minimum in the bracket (*unimodality*), which is weaker than convexity: this $f$ is unimodal on $[0,4]$ although it is not convex. Its convergence is linear with ratio $0.618$, slower than parabolic interpolation, but guaranteed. Brent's method, behind `fminbnd`, combines the two. Do not ask for more than about $\sqrt\varepsilon \approx 10^{-8}$ relative accuracy in $x$: near a minimum $f$ changes quadratically, so smaller changes in $x$ are lost in the rounding of $f$.
:::

:::solution of=steepest
**Method.**
:::steps
1. The negative gradient $-\mathbf g = \mathbf b - A\mathbf x$ is the direction of steepest descent.
2. For a quadratic the exact line search has a closed form: $\alpha = \mathbf g^{\mathsf T}\mathbf g / \mathbf g^{\mathsf T}A\mathbf g$.
3. Successive gradients are orthogonal, so the path turns through a right angle at every step.
:::

**The problem set's program.**

```matlab-file s3_p02_steepest_descent.m
%% Set 3, Problem 2: Steepest Descent
clear; clc;
A = diag([1, 20]); b = [0; 0]; x = [10; 1];
for k = 1:100
    g = A*x - b; if norm(g) < 1e-8, break; end
    alpha = (g'*g) / (g'*A*g); x = x - alpha*g;
end
fprintf('Converged in %d iters, ||x|| = %.3e\n', k, norm(x));
```

```matlab
s3_p02_steepest_descent
```

**Check.** The program stops at its limit of 100 iterations, before reaching its tolerance $\|\mathbf g\| < 10^{-8}$; its message says 'converged' either way. With more iterations, and with a plot of the path:

```matlab
A = diag([1 20]); x = [10; 1]; P = x;
for k = 1:400, g = A*x; if norm(g) < 1e-8, break; end, x = x - (g'*g)/(g'*A*g)*g; P(:, end+1) = x; end
k
[X, Y] = meshgrid(linspace(-1, 11, 120), linspace(-1.5, 1.5, 80));
contour(X, Y, 0.5*(X.^2 + 20*Y.^2), 20), hold on
plot(P(1, 1:12), P(2, 1:12), 'r-o'), hold off, xlabel('x_1'), ylabel('x_2'), title('Steepest descent zig-zag')
```

**Discussion.** Kantorovich's bound says the error in $f$ shrinks at least by $\big(\frac{\kappa - 1}{\kappa + 1}\big)^2$ per step; here $\kappa = 20$ gives $0.82$, and the error in $\mathbf x$ by $19/21 \approx 0.905$. That needs 142 steps for the gradient to fall below $10^{-8}$. The starting point $(10, 1)$ makes the bound nearly sharp, since the path then alternates between two directions. Conjugate gradients ({{problem:cg}}) solve the same problem in 2 steps, and Newton's method in 1: steepest descent is the slowest sensible method, which is why it survives mainly in its stochastic form for problems with huge numbers of variables.
:::

:::solution of=bfgs
**Method.**
:::steps
1. Keep an approximation $H_k$ to the *inverse* Hessian; the search direction is $\mathbf p = -H_k\nabla f$.
2. Backtrack $\alpha = 1, \tfrac12, \tfrac14, \dots$ until the Armijo condition $f(\mathbf x + \alpha\mathbf p) \le f(\mathbf x) + 10^{-4}\alpha\nabla f^{\mathsf T}\mathbf p$ holds.
3. With $\mathbf s = \alpha\mathbf p$, $\mathbf y = \nabla f_{new} - \nabla f$ and $\rho = 1/\mathbf y^{\mathsf T}\mathbf s$, update $H \gets (I - \rho\mathbf s\mathbf y^{\mathsf T})H(I - \rho\mathbf y\mathbf s^{\mathsf T}) + \rho\mathbf s\mathbf s^{\mathsf T}$, the rank-two update that satisfies the secant equation $H\mathbf y = \mathbf s$.
:::

**The problem set's program.**

```matlab-file s3_p03_bfgs_rosenbrock.m
%% Set 3, Problem 3: BFGS on Rosenbrock
clear; clc;
f = @(x) (1-x(1))^2 + 100*(x(2)-x(1)^2)^2;
g = @(x) [-2*(1-x(1)) - 400*x(1)*(x(2)-x(1)^2); 200*(x(2)-x(1)^2)];
x = [-1.2; 1]; H = eye(2);
for k = 1:100
    gk = g(x); if norm(gk) < 1e-8, break; end
    p = -H*gk; alpha = 1;
    while f(x + alpha*p) > f(x) + 1e-4*alpha*(gk'*p), alpha = 0.5*alpha; end
    s = alpha*p; x_new = x + s; y = g(x_new) - gk;
    rho = 1/(y'*s); I = eye(2);
    H = (I - rho*s*y')*H*(I - rho*y*s') + rho*(s*s'); x = x_new;
end
fprintf('BFGS (%d iters): x = [%.6f, %.6f]\n', k, x);
```

```matlab
s3_p03_bfgs_rosenbrock
```

**Check.** Compare with Nelder–Mead, which needs no gradient, and count the function values:

```matlab
f = @(x) (1-x(1))^2 + 100*(x(2)-x(1)^2)^2;
[x, fv, flag, out] = fminsearch(f, [-1.2 1], optimset('TolX', 1e-8, 'TolFun', 1e-12)); x, out.funcCount
```

**Discussion.** Rosenbrock's function has its minimum at $(1, 1)$ at the bottom of a long curved valley; steepest descent takes thousands of steps to follow it. BFGS builds up curvature information from gradient differences alone and converges superlinearly near the solution: 36 iterations here. The update keeps $H$ positive definite as long as $\mathbf y^{\mathsf T}\mathbf s > 0$, which a Wolfe line search guarantees; plain Armijo backtracking does not, but it suffices on this problem. For many variables, L-BFGS stores only the last few pairs $(\mathbf s, \mathbf y)$ instead of the $n\times n$ matrix $H$.
:::

:::solution of=projgrad
**Method.**
:::steps
1. Take an ordinary gradient step $\mathbf x - \alpha(A\mathbf x - \mathbf b)$.
2. Project back onto the box: `min(max(x, l), u)`, which clips each component.
3. With a fixed step $\alpha < 2/\lambda_{\max}(A)$ the iteration converges for a convex quadratic.
:::

**The problem set's program.**

```matlab-file s3_p04_projected_gd.m
%% Set 3, Problem 4: Box-Constrained Projected Gradient Descent
clear; clc;
A = [4 1; 1 3]; b = [10; 2]; l = [0; 0]; u = [2; 2]; x = [0; 0]; alpha = 0.15;
for k = 1:100
    x = min(max(x - alpha*(A*x - b), l), u);
end
fprintf('Optimal feasible x: [%.6f, %.6f]\n', x);
```

```matlab
s3_p04_projected_gd
```

**Check.** Check the Karush–Kuhn–Tucker conditions at $\mathbf x = (2, 0)$: at an upper bound the gradient must be $\le 0$, at a lower bound $\ge 0$, at an interior component $= 0$:

```matlab
A = [4 1; 1 3]; b = [10; 2]; x = [2; 0];
g = A*x - b
A\b
```

**Discussion.** The unconstrained minimizer $(2.545, -0.182)$ lies outside the box. At the solution the first component sits at its upper bound with gradient $-2$ (the function would like to increase $x_1$ further), and the second is at its lower bound with gradient exactly 0, a degenerate case where the constraint touches but does not push. Projection is cheap for boxes, balls and simplices, which makes projected gradient methods popular for large problems with simple constraints; for general constraints one turns to active-set, interior-point or augmented Lagrangian methods (`fmincon`).
:::

:::solution of=neldermead
**Method.**
:::steps
1. Nelder–Mead keeps a simplex of $n+1$ points and replaces the worst by reflecting it through the centroid of the others, expanding, contracting or shrinking as the function values dictate.
2. It uses only comparisons of function values, so kinks do not bother it.
3. Stop when both the simplex and the spread of its function values are below the tolerances (`TolX`, `TolFun`, default $10^{-4}$).
:::

**The problem set's program.**

```matlab-file s3_p05_nelder_mead.m
%% Set 3, Problem 5: Nelder-Mead on Non-Smooth Objective
clear; clc;
f = @(x) abs(x(1) - 1.5) + 2*abs(x(2) + 0.7) + 0.1*(x(1)^2 + x(2)^2);
[x_opt, fval] = fminsearch(f, [0, 0]);
fprintf('Opt: [%.6f, %.6f], f = %.6f\n', x_opt, fval);
```

```matlab
s3_p05_nelder_mead
```

**Check.** The exact minimizer sits at the kink: the slopes of the quadratic, $0.2x_1 = 0.3$ and $0.2|x_2| = 0.14$, are smaller than those of the absolute values (1 and 2), so the minimum is at $(1.5, -0.7)$ with $f = 0.1(2.25 + 0.49)$:

```matlab
0.1*(1.5^2 + 0.7^2)
f = @(x) abs(x(1) - 1.5) + 2*abs(x(2) + 0.7) + 0.1*(x(1)^2 + x(2)^2);
[x, fv] = fminsearch(f, [0 0], optimset('TolX', 1e-10, 'TolFun', 1e-10))
```

**Discussion.** The answer agrees with the exact one to about $2\times10^{-5}$, consistent with the default tolerances; tighter tolerances give more digits. Gradient-based methods have trouble at such kinks, where the gradient jumps. Nelder–Mead is robust and simple, but it has no convergence theory in general (McKinnon found a smooth convex function on which it stalls), and it becomes slow beyond about ten variables.
:::

<!-- phase 11o problems -->

:::solution of=kkt
**Method.**
:::steps
1. At a minimum $\nabla f = J_c^{\mathsf T}\boldsymbol\lambda$ and $\mathbf c = \mathbf 0$: five equations in $\mathbf x$ and $\boldsymbol\lambda$.
2. Newton's step solves $\begin{pmatrix}\nabla^2_{xx}\mathcal L & -J_c^{\mathsf T}\\ J_c & 0\end{pmatrix}\begin{pmatrix}\Delta\mathbf x\\ \Delta\boldsymbol\lambda\end{pmatrix} = -\begin{pmatrix}\nabla f - J_c^{\mathsf T}\boldsymbol\lambda\\ \mathbf c\end{pmatrix}$, with $\nabla^2_{xx}\mathcal L = 2I - 2\lambda_2\,\mathrm{diag}(1,0,1)$.
3. A minimum needs $Z^{\mathsf T}\nabla^2_{xx}\mathcal L\,Z > 0$, where the columns of $Z$ (`null(Jc)`) span the tangent space of the constraints.
:::

**Program.**

```matlab-file kkt_newton.m
%% Equality-constrained minimization by Newton's method on the KKT system
% minimize x1^2 + x2^2 + x3^2  subject to  x1 + 2 x2 + 3 x3 = 6  and  x1^2 + x3^2 = 1
c  = @(x) [x(1) + 2*x(2) + 3*x(3) - 6; x(1)^2 + x(3)^2 - 1];
Jc = @(x) [1 2 3; 2*x(1) 0 2*x(3)];
z = [1; 1; 1; 0; 0];                             % x and the multipliers lambda
for k = 1:20
    x = z(1:3); lam = z(4:5);
    F = [2*x - Jc(x)'*lam; c(x)];                % gradient of the Lagrangian f - lambda'*c, and c
    H = 2*eye(3) - 2*lam(2)*diag([1 0 1]);       % Hessian of the Lagrangian
    dz = -[H, -Jc(x)'; Jc(x), zeros(2)] \ F;
    z = z + dz;
    if norm(dz) < 1e-13, break; end
end
x = z(1:3); lam = z(4:5); Z = null(Jc(x));       % tangent directions of the constraints
fprintf('%d Newton steps: x = %s, lambda = %s\n', k, mat2str(x', 6), mat2str(lam', 6));
fprintf('f = %.6f   |c| = %.1e   projected Hessian %.4f\n', x'*x, norm(c(x)), Z'*(2*eye(3) - 2*lam(2)*diag([1 0 1]))*Z);
```

```matlab
kkt_newton
```

**Check.** Newton converges in 7 steps; the projected Hessian is positive, so the point is a strict local minimum. The constraints define a closed curve (an ellipse in space), and a second start finds the other critical point on it — a constrained *maximum*, recognized by its negative projected Hessian:

```matlab
c = @(x) [x(1)+2*x(2)+3*x(3)-6; x(1)^2+x(3)^2-1]; Jc = @(x) [1 2 3; 2*x(1) 0 2*x(3)];
z = [-1; 1; -1; 0; 0]; for k = 1:30, x = z(1:3); l = z(4:5); z = z - [2*eye(3)-2*l(2)*diag([1 0 1]), -Jc(x)'; Jc(x), zeros(2)] \ [2*x - Jc(x)'*l; c(x)]; end
x = z(1:3); l = z(4:5); Z = null(Jc(x)); [x' x'*x Z'*(2*eye(3) - 2*l(2)*diag([1 0 1]))*Z]
```

**Discussion.** Newton's method on the KKT system is the core of sequential quadratic programming (SQP), MATLAB's `fmincon` 'sqp' algorithm: each step is the solution of a quadratic program with linearized constraints. It finds critical points of the Lagrangian, not necessarily minima — the second-order check is what tells them apart. The KKT matrix is symmetric indefinite (after negating one block row), which is why $LDL^{\mathsf T}$ with $2\times2$ pivots, not Cholesky, is the factorization of choice for large problems.
:::
