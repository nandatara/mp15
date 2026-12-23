# Solutions: Nonlinear Equations and Optimization

:::solution of=colebrook
**Method.**
:::steps
1. Write the equation in the unknown $x = 1/\sqrt f$: $x = -2\log_{10}\!\big(\tfrac{r}{3.7} + \tfrac{2.51}{\mathrm{Re}}\,x\big) = \phi(x)$, with $r = \varepsilon/D$. The right side is already a fixed-point iteration $x \gets \phi(x)$.
2. For Newton's method on $g(x) = x - \phi(x)$, the derivative is $g'(x) = 1 + \dfrac{2}{\ln 10}\,\dfrac{2.51/\mathrm{Re}}{r/3.7 + 2.51x/\mathrm{Re}}$.
3. Start both from $x_0 = 5$ (that is, $f = 0.04$) and print the iterates; $f = 1/x^2$ at the end.
:::

```matlab
r = 1e-4; Re = 1e5;
phi = @(x) -2*log10(r/3.7 + 2.51*x/Re);
dg  = @(x) 1 + 2/log(10)*(2.51/Re)/(r/3.7 + 2.51*x/Re);
x = 5; for k = 1:6, x = phi(x); fprintf('fixed point %d: %.15f\n', k, x), end
y = 5; for k = 1:4, y = y - (y - phi(y))/dg(y); fprintf('Newton      %d: %.15f\n', k, y), end
f = 1/y^2
```

**Check.** The explicit approximation of Swamee and Jain, $f = 0.25/\big[\log_{10}(r/3.7 + 5.74/\mathrm{Re}^{0.9})\big]^2$, is
good to about 1%:

```matlab
0.25/log10(r/3.7 + 5.74/Re^0.9)^2
```

**Discussion.** The fixed-point iteration converges because $|\phi'(x)| = \frac{2}{\ln 10}\frac{2.51x/\mathrm{Re}}{r/3.7 + 2.51x/\mathrm{Re}}\cdot\frac1x$,
which is small (about $0.11$ here): each step gains about one digit. Newton's method squares the error and
reaches full precision in three steps. Both are safe because $\phi$ is smooth and nearly flat; this is why
engineers could solve Colebrook's equation by hand, and why charts like Moody's diagram were drawn from it.

**The problem set's program.** The same two iterations from $u_0 = 7$, stopping when a step is below $10^{-12}$: 13 fixed-point iterations against 4 Newton steps.

```matlab-file p09_colebrook_white.m
%% Problem 9: Colebrook-White Friction Factor
clear; clc;

eps_D = 1e-4;
Re = 1e5;
a = eps_D / 3.7;
b = 2.51 / Re;

% Fixed-point iteration on u = 1/sqrt(f)
u_fp = 7;
for k = 1:20
    u_next = -2 * log10(a + b * u_fp);
    if abs(u_next - u_fp) < 1e-12, break; end
    u_fp = u_next;
end
fprintf('Fixed-point: f = %.10f in %d iters\n', 1/u_fp^2, k);

% Newton-Raphson on F(u) = u + 2*log10(a + b*u) = 0
u_nr = 7;
for k = 1:20
    F  = u_nr + 2 * log10(a + b * u_nr);
    dF = 1 + (2 * b) / (log(10) * (a + b * u_nr));
    du = -F / dF;
    u_nr = u_nr + du;
    if abs(du) < 1e-12, break; end
end
fprintf('Newton     : f = %.10f in %d iters\n', 1/u_nr^2, k);
```

```matlab
p09_colebrook_white
```
:::

:::solution of=broyden
**Method.**
:::steps
1. $\mathbf F(x, y) = \big(x^2 + y^2 - 4,\; e^x + y - 1\big)$, with Jacobian $J = \begin{pmatrix}2x & 2y\\ e^x & 1\end{pmatrix}$.
2. Newton: solve $J(\mathbf x_k)\,\mathbf s = -\mathbf F(\mathbf x_k)$ and set $\mathbf x_{k+1} = \mathbf x_k + \mathbf s$. One $\mathbf F$ and one $J$ per step.
3. Broyden: start with $B_0 = J(\mathbf x_0)$; after each step update $B \gets B + \dfrac{(\Delta\mathbf F - B\mathbf s)\,\mathbf s^{\mathsf T}}{\mathbf s^{\mathsf T}\mathbf s}$, the smallest change that makes $B\mathbf s = \Delta\mathbf F$. Only one $\mathbf F$ per step, no derivatives.
4. Start from $(1, -1.7)$ and record $\|\mathbf F\|$.
:::

```matlab
F = @(v) [v(1)^2 + v(2)^2 - 4; exp(v(1)) + v(2) - 1];
J = @(v) [2*v(1) 2*v(2); exp(v(1)) 1];
x = [1; -1.7]; Fx = F(x); nF = 1;
for k = 1:6
  x = x - J(x)\Fx; Fx = F(x); nF = nF + 1;
  fprintf('Newton  %d: ||F|| = %.2e\n', k, norm(Fx)); if norm(Fx) < 1e-14, break, end
end
x'
x = [1; -1.7]; Fx = F(x); B = J(x); nB = 1;
for k = 1:20
  s = -B\Fx; x = x + s; Fn = F(x); nB = nB + 1;
  B = B + ((Fn - Fx) - B*s)*s'/(s'*s); Fx = Fn;
  fprintf('Broyden %d: ||F|| = %.2e\n', k, norm(Fx)); if norm(Fx) < 1e-14, break, end
end
x'
```

**Discussion.** Newton's method converges quadratically: the exponent of $\|\mathbf F\|$ doubles each step.
Broyden's method converges superlinearly: faster than any linear rate, but not quadratically, so it takes
a few more steps. Each Broyden step costs one evaluation of $\mathbf F$ and no Jacobian; for large systems,
where a Jacobian costs $n$ evaluations by finite differences, it wins easily. The system has a second
solution, near $(-1.8, 0.8)$, which both methods find from a start close to it.

**The problem set's program.** It uses a system of three equations, adding $xy + z^2 = 2$ to the two above. Newton converges in 5 iterations and Broyden in 8, to the same solution.

```matlab-file p10_newton_broyden.m
%% Problem 10: Multivariate Newton vs. Broyden's Method
clear; clc;

F = @(x) [x(1)^2 + x(2)^2 - 4;
          exp(x(1)) + x(2) - 1;
          x(1)*x(2) + x(3)^2 - 2];
J = @(x) [2*x(1), 2*x(2), 0;
          exp(x(1)), 1, 0;
          x(2), x(1), 2*x(3)];

x0 = [1; -1.5; 1.5];

% Newton's Method
x = x0;
for k = 1:20
    fx = F(x);
    if norm(fx) < 1e-12, break; end
    x = x - J(x) \ fx;
end
fprintf('Newton  converged in %d iters: [%.6f, %.6f, %.6f]\n', k, x);

% Broyden's Method
x = x0;
B = J(x0);
fx = F(x);
for k = 1:40
    if norm(fx) < 1e-12, break; end
    s = -B \ fx;
    x_new = x + s;
    fx_new = F(x_new);
    y = fx_new - fx;
    B = B + ((y - B*s) * s') / (s' * s);
    x = x_new; fx = fx_new;
end
fprintf('Broyden converged in %d iters: [%.6f, %.6f, %.6f]\n', k, x);
```

```matlab
p10_newton_broyden
```
:::

:::solution of=qd
**Method.**
:::steps
1. With $p(x) = a_0x^n + a_1x^{n-1} + \dots + a_n$, start the table with $q_1 = -a_1/a_0$, $q_k = 0$ for $k > 1$, and $e_k = a_{k+1}/a_k$ for $k = 1, \dots, n-1$; $e_0 = e_n = 0$ always.
2. The rhombus rules give the next row: $q_k \gets q_k + e_k - e_{k-1}$, then $e_k \gets e_k\, q_{k+1}/q_k$ with the new $q$s.
3. Each column $q_k$ converges to the $k$-th largest root in magnitude, and $e_k \to 0$.
:::

```matlab-file qdroots.m
function [q, hist] = qdroots(a, iters)
% QDROOTS  the roots of the polynomial a (real, of distinct moduli) by the progressive QD algorithm.
a = a/a(1); n = numel(a) - 1;
q = zeros(1, n); q(1) = -a(2);
e = zeros(1, n + 1);                       % e(k+1) holds e_k; e_0 = e_n = 0
for k = 1:n-1, e(k + 1) = a(k + 2)/a(k + 1); end
hist = zeros(iters, n);
for m = 1:iters
  q = q + e(2:n+1) - e(1:n);
  for k = 1:n-1, e(k + 1) = e(k + 1)*q(k + 1)/q(k); end
  hist(m, :) = q;
end
end
```

```matlab
a = poly([0.5 2 5 12]);
[q, hist] = qdroots(a, 60);
q
hist([1 2 3 5 10 20], :)
err = abs(hist - [12 5 2 0.5]);
semilogy(1:60, err, '.-'), grid on, legend('q_1 \to 12', 'q_2 \to 5', 'q_3 \to 2', 'q_4 \to 0.5')
xlabel('row'), ylabel('error')
```

**Discussion.** The QD table needs no starting guesses and finds all the roots at once. Its convergence is
linear: the error in $q_k$ shrinks by $\max(|z_{k+1}/z_k|, |z_k/z_{k-1}|)$ per row, so the roots must have
distinct moduli, and roots of similar size converge slowly ($q_1$ and $q_2$ here at the rate $5/12$, $q_2$
and $q_3$ at $2/5$). It also requires the coefficients to be nonzero. Henrici's recommendation, still good
advice, is to use QD to get rough values of all the roots and then polish each with a few Newton steps.

**The problem set's program.** It applies the same rhombus rules to the cubic with roots 4, 2 and 1, keeping the whole table; 25 rows give six correct decimals.

```matlab-file p11_qd_algorithm.m
%% Problem 11: Henrici's Quotient-Difference (QD) Algorithm
clear; clc;

% Monic polynomial with real roots 4, 2, 1
r_true = [4, 2, 1];
a = poly(r_true);
n = length(a) - 1;
max_iter = 25;

q = zeros(max_iter, n);
e = zeros(max_iter, n + 1); % padded with e(:,1)=0 and e(:,n+1)=0

% Initial row from Laurent/Taylor expansion of 1/p(z)
q(1, 1) = -a(2) / a(1);
for j = 1:n-1
    e(1, j+1) = a(j+2) / a(j+1);
end

for k = 1:max_iter-1
    for j = 1:n
        q(k+1, j) = q(k, j) + e(k, j+1) - e(k, j);
    end
    for j = 1:n-1
        e(k+1, j+1) = e(k, j+1) * (q(k+1, j+1) / q(k+1, j));
    end
end

fprintf('Exact roots : %.6f  %.6f  %.6f\n', r_true);
fprintf('QD estimates: %.6f  %.6f  %.6f\n', q(end, :));
```

```matlab
p11_qd_algorithm
```
:::

:::solution of=levmar
**Method.**
:::steps
1. Generate data: $A_1 = 5$, $\lambda_1 = 1.2$, $A_2 = 2$, $\lambda_2 = 0.15$, at $t = 0, 0.5, \dots, 24$ h, with 2% multiplicative noise (`rng(4)`).
2. The residuals are $r_i(\boldsymbol\theta) = C(t_i;\boldsymbol\theta) - y_i$ with $\boldsymbol\theta = (A_1, \lambda_1, A_2, \lambda_2)$, and the Jacobian has columns $e^{-\lambda_1t}$, $-A_1te^{-\lambda_1t}$, $e^{-\lambda_2t}$, $-A_2te^{-\lambda_2t}$.
3. Each step solves $(J^{\mathsf T}J + \mu\,\mathrm{diag}(J^{\mathsf T}J))\,\boldsymbol\delta = -J^{\mathsf T}\mathbf r$. If the step lowers $\|\mathbf r\|$, accept it and divide $\mu$ by 10 (towards Gauss–Newton); if not, reject it and multiply $\mu$ by 10 (towards gradient descent).
4. Start from a rough guess $(3, 1, 1, 0.3)$.
:::

```matlab-file levmar.m
function [th, its] = levmar(model, jac, th, t, y)
% LEVMAR  minimize ||model(th, t) - y|| by the Levenberg-Marquardt method.
mu = 1e-2; r = model(th, t) - y;
for its = 1:200
  J = jac(th, t); A = J'*J; g = J'*r;
  d = -(A + mu*diag(diag(A)))\g;
  rn = model(th + d, t) - y;
  if norm(rn) < norm(r)
    th = th + d; r = rn; mu = mu/10;
    if norm(d) < 1e-12*norm(th), break, end
  else
    mu = mu*10;
  end
end
end
```

```matlab
model = @(p, t) p(1)*exp(-p(2)*t) + p(3)*exp(-p(4)*t);
jac = @(p, t) [exp(-p(2)*t), -p(1)*t.*exp(-p(2)*t), exp(-p(4)*t), -p(3)*t.*exp(-p(4)*t)];
t = (0:0.5:24)'; rng(4);
y = model([5; 1.2; 2; 0.15], t) .* (1 + 0.02*randn(size(t)));
[th, its] = levmar(model, jac, [3; 1; 1; 0.3], t, y);
its
th'
semilogy(t, y, 'o', t, model(th, t)), grid on
xlabel('t (h)'), ylabel('C(t)'), legend('data', 'fit')
```

**Discussion.** A sum of exponentials is a classic ill-conditioned fit: the two decay rates trade off against
each other, and Gauss–Newton steps from a poor start can overshoot into negative rates. The damping term
$\mu$ makes the method a trust-region compromise: far from the solution it takes short, safe
gradient-like steps; near it, $\mu \to 0$ and it converges like Gauss–Newton. The fitted parameters are
within a few percent of the true ones, which is as good as 2% noise allows. On a logarithmic scale the two
straight-line phases of the data, fast distribution and slow elimination, are plain to see.

**The problem set's program.** It damps with $\mu I$ (Levenberg's original form) rather than $\mu\,\mathrm{diag}(J^{\mathsf T}J)$ (Marquardt's scaling, used above), and adapts $\mu$ by factors of 3 and 5. Both converge here; Marquardt's form is insensitive to the scaling of the parameters.

```matlab-file p12_levenberg_marquardt.m
%% Problem 12: Levenberg-Marquardt for Pharmacokinetic Fitting
clear; clc; close all;

rng(7);
t = linspace(0, 10, 30)';
theta_true = [5.0; 1.2; 2.0; 0.2];
model = @(th, t) th(1)*exp(-th(2)*t) + th(3)*exp(-th(4)*t);
y = model(theta_true, t) + 0.05 * randn(size(t));

th = [4.0; 0.8; 1.5; 0.1];  % initial guess
mu = 1e-2;
for k = 1:50
    r = model(th, t) - y;
    J = [exp(-th(2)*t), -th(1)*t.*exp(-th(2)*t), ...
         exp(-th(4)*t), -th(3)*t.*exp(-th(4)*t)];
    step = -(J'*J + mu*eye(4)) \ (J'*r);
    th_new = th + step;
    r_new = model(th_new, t) - y;
    if norm(r_new) < norm(r)
        th = th_new;
        mu = max(mu / 3, 1e-10);
        if norm(step) < 1e-8, break; end
    else
        mu = mu * 5;
    end
end

fprintf('True: [%.3f, %.3f, %.3f, %.3f]\n', theta_true);
fprintf('Fit : [%.3f, %.3f, %.3f, %.3f] (%d iters)\n', th, k);
```

```matlab
p12_levenberg_marquardt
```
:::
