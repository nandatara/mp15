# Solutions: Linear Programming, Regression and Estimation

:::solution of=linprog
**Method.**
:::steps
1. `linprog` minimizes, so pass $\mathbf c = (-3, -5)$ and negate the optimal value.
2. The constraints are $A\mathbf x \le \mathbf b$ with lower bounds $\mathbf 0$.
3. An optimum of a linear program, when it exists, is attained at a vertex of the feasible polygon; the simplex method moves from vertex to vertex, improving the objective.
:::

**The problem set's program.**

```matlab-file s3_p16_linprog.m
%% Set 3, Problem 16: Linear Programming
clear; clc;
c = [-3; -5]; A = [1 0; 0 2; 3 2]; b = [4; 12; 18]; lb = [0; 0];
[x, fval] = linprog(c, A, b, [], [], lb, [], optimoptions('linprog','Display','off'));
fprintf('Optimal x = [%.2f, %.2f], max obj = %.2f\n', x, -fval);
```

```matlab
s3_p16_linprog
```

**Check.** List the vertices and their objective values:

```matlab
V = [0 0; 4 0; 4 3; 2 6; 0 6];
[V, V*[3; 5]]
[x, fv, flag] = linprog([-3; -5], [1 0; 0 2; 3 2], [4; 12; 18], [], [], [0; 0])
```

**Discussion.** This is the Wyndor Glass example from Hillier and Lieberman. The optimum is at the vertex $(2, 6)$, where the second and third constraints are active, with value 36. Calculator+'s `linprog` is a dense two-phase simplex method with Bland's anti-cycling rule, adequate for small problems; MATLAB's defaults to a dual simplex method with presolve, and offers an interior-point method for large sparse problems. Without `'Display','off'` both print 'Optimal solution found.'
:::

:::solution of=ridge
**Method.**
:::steps
1. Least squares: `X\y`.
2. Ridge: add $\lambda I$ to the normal equations, which shrinks the coefficients and makes the system well conditioned.
3. Compare both with the true coefficients $(2, 3)$.
:::

**The problem set's program.**

```matlab-file s3_p17_ridge.m
%% Set 3, Problem 17: Ridge Regression
clear; clc; rng(2);
x1 = randn(50,1); x2 = x1 + 1e-3*randn(50,1); X = [x1, x2]; y = 2*x1 + 3*x2 + 0.1*randn(50,1);
b_ols = X \ y; b_ridge = (X'*X + 0.1*eye(2)) \ (X'*y);
fprintf('OLS: [%.3f, %.3f] | Ridge: [%.3f, %.3f]\n', b_ols, b_ridge);
```

```matlab
s3_p17_ridge
```

**Check.** The two columns are nearly equal, so only the sum $\beta_1 + \beta_2$ is determined by the data:

```matlab
rng(2); x1 = randn(50, 1); x2 = x1 + 1e-3*randn(50, 1); X = [x1 x2]; y = 2*x1 + 3*x2 + 0.1*randn(50, 1);
cond(X)
b = X\y; br = (X'*X + 0.1*eye(2))\(X'*y); [sum(b), sum(br)]
```

**Discussion.** Least squares gets the sum right (about 5) but splits it wildly, here $(-1.9, 6.9)$, because the difference $\beta_2 - \beta_1$ is multiplied by the tiny difference of the columns, $10^{-3}$, and the noise of 0.1 swamps it. Ridge regression damps the poorly determined direction and returns the minimum-norm split $(2.5, 2.5)$: biased, but with far smaller variance. The penalty $\lambda$ is chosen by cross-validation or an L-curve ({{problem:tikhonov}}, the same method under another name). The lasso, with an $\ell_1$ penalty, would instead pick one of the two variables.
:::

:::solution of=logistic
**Method.**
:::steps
1. The log-likelihood $\ell(\mathbf w) = \sum y_i\log p_i + (1 - y_i)\log(1 - p_i)$ has gradient $X^{\mathsf T}(\mathbf y - \mathbf p)$ and Hessian $-X^{\mathsf T}WX$, $W = \mathrm{diag}(p_i(1 - p_i))$.
2. Newton's step $\mathbf w \gets \mathbf w - (X^{\mathsf T}WX)^{-1}X^{\mathsf T}(\mathbf p - \mathbf y)$ is a weighted least-squares solve, hence the name.
3. The log-likelihood is concave, so Newton's method converges quadratically from $\mathbf w = 0$, unless the classes are separable.
:::

**The problem set's program.**

```matlab-file s3_p18_logistic_irls.m
%% Set 3, Problem 18: Logistic Regression IRLS
clear; clc; rng(4);
x = linspace(-3, 3, 60)'; X = [ones(size(x)), x]; y = double(x + 0.5*randn(size(x)) > 0);
w = [0; 0];
for k = 1:10
    p = 1 ./ (1 + exp(-X*w)); W = diag(p.*(1-p));
    w = w - (X'*W*X) \ (X'*(p - y));
end
fprintf('Weights: [%.4f, %.4f]\n', w);
```

```matlab
s3_p18_logistic_irls
```

**Check.** The intercept comes out as exactly zero. That is not a bug: the $x_i$ are symmetric about 0 and exactly half of the labels are 1, and then $w_0 = 0$ satisfies the first likelihood equation $\sum(p_i - y_i) = 0$ for every $w_1$, because $p(-x) = 1 - p(x)$:

```matlab
rng(4); x = linspace(-3, 3, 60)'; y = double(x + 0.5*randn(size(x)) > 0); sum(y)
X = [ones(60, 1) x]; w = [0; 0];
for k = 1:9, p = 1./(1 + exp(-X*w)); g = X'*(p - y); w = w - (X'*diag(p.*(1-p))*X)\g; fprintf('%d: |gradient| = %.1e\n', k, norm(g)), end
```

**Discussion.** Far from the solution Newton's method makes steady progress; once close, the convergence is quadratic, and the gradient reaches rounding level after about nine steps (the program does ten). The slope $w_1 = 2.69$ is consistent with the data model: labels are $1$ when $x + 0.5Z > 0$, a probit model with slope $1/0.5 = 2$, and the logistic curve needs a slope about 1.7 times the probit slope, about 3.4, to match it; with 60 points the estimate is rough. If the classes were perfectly separable, the likelihood would increase without bound as $\|\mathbf w\| \to \infty$ and Newton's method would diverge; regularization fixes that.
:::

:::solution of=kmeans
**Method.**
:::steps
1. Assignment: `pdist2(X, C)` gives all point-to-centre distances; the minimum in each row gives the label.
2. Update: each centre becomes the mean of the points assigned to it.
3. Each step does not increase the within-cluster sum of squares, so the iteration stops at a local minimum after finitely many steps.
:::

**The problem set's program.**

```matlab-file s3_p19_kmeans.m
%% Set 3, Problem 19: K-Means Clustering
clear; clc; rng(9);
X = [randn(50,2); randn(50,2)+5; randn(50,2)+[0 6]]; K = 3; C = X(1:K, :);
for it = 1:15
    [~, lbl] = min(pdist2(X, C), [], 2);
    for k = 1:K, C(k,:) = mean(X(lbl==k, :), 1); end
end
disp('Cluster centers:'); disp(C);
```

```matlab
s3_p19_kmeans
```

**Check.** The program's centres are not the three blob centres $(0,0)$, $(5,5)$ and $(0,6)$: all three starting centres are points of the first blob, and the iteration has settled in a poor local minimum, with two centres sharing the first blob and one centre between the other two. Restarting from one point of each blob, and comparing the sums of squares:

```matlab
rng(9); X = [randn(50,2); randn(50,2) + 5; randn(50,2) + [0 6]];
sse = @(C) sum(min(pdist2(X, C).^2, [], 2));
C1 = X(1:3, :); C2 = X([1 51 101], :);
for it = 1:15
  [~, l1] = min(pdist2(X, C1), [], 2); [~, l2] = min(pdist2(X, C2), [], 2);
  for k = 1:3, C1(k,:) = mean(X(l1==k, :), 1); C2(k,:) = mean(X(l2==k, :), 1); end
end
C2
[sse(C1), sse(C2)]
scatter(X(:,1), X(:,2)), hold on, plot(C1(:,1), C1(:,2), 'rx', C2(:,1), C2(:,2), 'ks', 'MarkerSize', 12), hold off
legend('data', 'start X(1:3,:)', 'one start per blob'), axis equal
```

**Discussion.** Lloyd's algorithm is fast and simple, but it finds only a local minimum, and its result depends on the starting centres. The standard remedies are several random restarts, keeping the best sum of squares, and the $k$-means++ initialization (Arthur and Vassilvitskii 2007), which picks each new centre with probability proportional to its squared distance from the centres already chosen; MATLAB's `kmeans` uses $k$-means++ by default. The random numbers differ between Calculator+ and MATLAB, but this starting choice fails in both.
:::

:::solution of=kalman
**Method.**
:::steps
1. Predict: $\hat x^- = \hat x + 1$, $P^- = P + Q$.
2. Update with the gain $K = P^-/(P^- + R)$: $\hat x = \hat x^- + K(z - \hat x^-)$, $P = (1 - K)P^-$.
3. The gain weighs the prediction against the measurement by their variances.
:::

**The problem set's program.**

```matlab-file s3_p20_kalman_1d.m
%% Set 3, Problem 20: 1D Kalman Filter
clear; clc; rng(1);
N = 50; x_true = (1:N)'; z = x_true + 2*randn(N,1);
x = 0; P = 10; Q = 0.1; R = 4; est = zeros(N,1);
for k = 1:N
    x = x + 1; P = P + Q; K = P / (P + R);
    x = x + K*(z(k) - x); P = (1 - K)*P; est(k) = x;
end
fprintf('Meas RMSE: %.3f, Kalman RMSE: %.3f\n', rms(z-x_true), rms(est-x_true));
```

```matlab
s3_p20_kalman_1d
```

**Check.** The variance $P$ and the gain converge to the steady state given by the Riccati equation $P = (P + Q)R/(P + Q + R)$:

```matlab
Q = 0.1; R = 4; Pm = (Q + sqrt(Q^2 + 4*Q*R))/2; K = Pm/(Pm + R); Pinf = (1 - K)*Pm;
[K, sqrt(Pinf)]
```

**Discussion.** In steady state the filter is an exponential moving average with weight $K = 0.15$, and its predicted standard deviation $\sqrt{P_\infty} = 0.76$ matches the measured RMS error of about 0.73, a reduction by a factor of 2.7 from the raw measurements. Here the model is exactly right (the true motion has no process noise at all), so a smaller $Q$ would do even better; with a wrong model, a small $Q$ makes the filter trust its prediction too much and lag behind. The same recursion in matrix form, with a state of position and velocity, is the workhorse of navigation and tracking.
:::
