# Solutions: Stiff, Chaotic and Nonlinear ODEs

:::solution of=vanderpol
**Method.**
:::steps
1. Write the equation as a first-order system $y_1' = y_2$, $y_2' = \mu(1 - y_1^2)y_2 - y_1$.
2. On the slow parts of the cycle the Jacobian has an eigenvalue near $-\mu(y_1^2 - 1)$, of size up to $1500$, while the solution changes on a time scale of $\mu$: the problem is stiff.
3. `ode15s` (a variable-order BDF/NDF method) takes steps limited only by accuracy; `ode45` is limited by stability to $h \lesssim 3/1500$.
:::

**The problem set's program.**

```matlab-file s4_p08_vanderpol_stiff.m
%% Set 4, Problem 8: Stiff Van der Pol Oscillator
clear; clc; mu = 500;
f = @(t,y) [y(2); mu*(1-y(1)^2)*y(2) - y(1)];
s1 = ode15s(f, [0, 1000], [2; 0]);
fprintf('ode15s steps: %d\n', length(s1.x));
```

```matlab
s4_p08_vanderpol_stiff
```

**Check.** The program runs only `ode15s`. Over a shorter interval, both solvers:

```matlab
mu = 500; f = @(t,y) [y(2); mu*(1 - y(1)^2)*y(2) - y(1)];
s1 = ode15s(f, [0 100], [2; 0]); s2 = ode45(f, [0 100], [2; 0]);
[s1.stats.nsteps, s2.stats.nsteps]
```

**Discussion.** On $[0, 100]$, `ode45` takes over a thousand times as many steps as `ode15s`, and the ratio grows with $\mu$; over $[0, 1000]$ it would need about $4\times10^5$. The `ode15s` step count, 466, depends on the tolerances and on details of the implementation, so MATLAB's count will differ somewhat. The period of the relaxation oscillation is about $(3 - 2\ln 2)\mu \approx 807$, so the interval holds about one and a quarter cycles, with two fast jumps where even `ode15s` must take small steps.
:::

:::solution of=lorenz
**Method.**
:::steps
1. Integrate both initial conditions with `ode45`, `RelTol` $10^{-10}$, `AbsTol` $10^{-12}$, so that the integration error stays below the initial difference.
2. Compare the two solutions at the same times (`deval` gives them on a common grid).
3. On the attractor, small differences grow on average like $e^{\lambda t}$ with the largest Lyapunov exponent $\lambda \approx 0.906$.
:::

**The problem set's program.**

```matlab-file s4_p09_lorenz.m
%% Set 4, Problem 9: Lorenz Sensitivity
clear; clc;
f = @(t,y) [10*(y(2)-y(1)); y(1)*(28-y(3))-y(2); y(1)*y(2)-(8/3)*y(3)];
opt = odeset('RelTol',1e-10,'AbsTol',1e-12);
[~,Y1] = ode45(f, [0 20], [1;1;1], opt);
[~,Y2] = ode45(f, [0 20], [1+1e-8;1;1], opt);
fprintf('Final divergence: %.4f\n', norm(Y1(end,:)-Y2(end,:)));
```

```matlab
s4_p09_lorenz
```

**Check.** The program prints 0.0000, which seems to contradict the point of the problem: at $t = 20$ the separation is still only $10^{-5}$, below what `%.4f` shows. The growth is uneven: the trajectory first spirals near one fixed point, where differences hardly grow, and only later visits both wings. Over a longer interval:

```matlab
f = @(t,y) [10*(y(2)-y(1)); y(1)*(28-y(3))-y(2); y(1)*y(2)-(8/3)*y(3)]; opt = odeset('RelTol', 1e-10, 'AbsTol', 1e-12);
s1 = ode45(f, [0 40], [1; 1; 1], opt); s2 = ode45(f, [0 40], [1+1e-8; 1; 1], opt);
tt = linspace(0, 40, 400); d = vecnorm(deval(s1, tt) - deval(s2, tt));
fprintf('separation at t = 20: %.1e,  t = 30: %.1e,  t = 35: %.1e\n', d(tt >= 20 & tt < 20.1), d(find(tt >= 30, 1)), d(find(tt >= 35, 1)))
semilogy(tt, d), grid on, xlabel('t'), ylabel('separation')
```

An independent fixed-step Runge–Kutta computation agrees: the separation is $9\times10^{-6}$ at $t = 20$ and reaches order 1 near $t = 32$.

**Discussion.** The separation grows by eight orders of magnitude in about 30 time units, an average rate somewhat below $\lambda = 0.906$ because of the slow start. After that, the two solutions are unrelated, although both stay on the same attractor. The same holds for any numerical solution: beyond $t \approx 30$ the computed trajectory depends on the tolerance and the arithmetic, and only statistical properties of the attractor are reliable. The 'shadowing' theorems say that a computed trajectory nonetheless stays close to some true trajectory with slightly different initial values.
:::

:::solution of=lotka
**Method.**
:::steps
1. Differentiate $H$ along solutions: $H' = (\delta - \gamma/x)x' + (\beta - \alpha/y)y' = 0$, so $H$ is constant and every orbit is closed.
2. Integrate with `RelTol` $10^{-9}$ and evaluate $H$ on the output.
3. The drift in $H$ measures the global integration error.
:::

**The problem set's program.**

```matlab-file s4_p10_lotka_volterra.m
%% Set 4, Problem 10: Lotka-Volterra First Integral
clear; clc; a=1; b=0.1; g=1.5; d=0.075;
f = @(t,y) [a*y(1)-b*y(1)*y(2); d*y(1)*y(2)-g*y(2)];
[~,Y] = ode45(f, [0 30], [10;5], odeset('RelTol',1e-9));
H = d*Y(:,1) - g*log(Y(:,1)) + b*Y(:,2) - a*log(Y(:,2));
fprintf('Max drift in H: %.3e\n', max(abs(H - H(1))));
```

```matlab
s4_p10_lotka_volterra
```

**Check.** The default `AbsTol` of $10^{-6}$ limits the accuracy when a population becomes small. With `AbsTol` set as well, and the drift over a longer time:

```matlab
f = @(t,y) [y(1) - 0.1*y(1)*y(2); 0.075*y(1)*y(2) - 1.5*y(2)]; H = @(Y) 0.075*Y(:,1) - 1.5*log(Y(:,1)) + 0.1*Y(:,2) - log(Y(:,2));
[~, Y] = ode45(f, [0 30], [10; 5], odeset('RelTol', 1e-9, 'AbsTol', 1e-12)); h = H(Y); max(abs(h - h(1)))
[~, Y] = ode45(f, [0 300], [10; 5], odeset('RelTol', 1e-6)); h = H(Y); max(abs(h - h(1)))
```

**Discussion.** A general-purpose solver does not conserve $H$ exactly; its error in $H$ grows roughly linearly with time, and with it the orbit slowly spirals in or out. For long integrations of conservative systems, *geometric integrators* that preserve the structure do better: Lotka–Volterra becomes a Hamiltonian system in the variables $\ln x, \ln y$, and a symplectic method then keeps $H$ within a bounded error for all time, as the Verlet method does for orbits ({{problem:verlet}}).
:::

:::solution of=adaptiverk
**Method.**
:::steps
1. `ode45` is the Dormand–Prince pair: a 5th-order and a 4th-order formula that share six stages; their difference estimates the local error.
2. A step is accepted if the estimate is below $\max(\mathrm{RelTol}\,|y|, \mathrm{AbsTol})$, and the next step is scaled by $(\mathrm{tol}/\mathrm{err})^{1/5}$ with a safety factor.
3. The solution starts with a fast transient ($e^{-10t}$) and settles into a slow forced oscillation, so the steps should start small and grow.
:::

**The problem set's program.**

```matlab-file s4_p11_adaptive_rk.m
%% Set 4, Problem 11: Adaptive Step Size (Bogacki-Shampine concept)
clear; clc;
opt = odeset('RelTol',1e-6,'AbsTol',1e-9);
[t, y] = ode45(@(t,y) -10*y + sin(t), [0, 5], 1, opt);
fprintf('Accepted steps: %d, min dt: %.3e, max dt: %.3e\n', length(t), min(diff(t)), max(diff(t)));
```

```matlab
s4_p11_adaptive_rk
```

**Check.** The program's 'accepted steps' counts the output points, not the steps: by default `ode45` returns four points per step (`Refine` = 4), interpolated within the step, and the differences of `t` are quarters of steps. The solver's own statistics:

```matlab
sol = ode45(@(t,y) -10*y + sin(t), [0 5], 1, odeset('RelTol', 1e-6, 'AbsTol', 1e-9)); sol.stats
h = diff(sol.x); [min(h) max(h)]
semilogy(sol.x(2:end), h, '.-'), grid on, xlabel('t'), ylabel('step size')
```

**Discussion.** So the solver took about 110 steps, with sizes from about $5\times10^{-3}$ in the transient to about $0.07$ later. The same `Refine` behaviour exists in MATLAB, so the same misreading would occur there. This problem is mildly stiff: the stability region of `ode45` reaches about $-3.3$ on the real axis, so steps above $0.33$ would be unstable, but here accuracy keeps them below that anyway. The order-5 pair with 'first same as last' (FSAL) costs six function evaluations per step.
:::

:::solution of=shooting
**Method.**
:::steps
1. Solve $u_1'' = u_1 + x$ with $u_1(0) = 0$, $u_1'(0) = 0$, and the homogeneous $u_2'' = u_2$ with $u_2(0) = 0$, $u_2'(0) = 1$.
2. Every solution with $y(0) = 0$ is $y = u_1 + su_2$, with initial slope $s$.
3. Choose $s = (1 - u_1(1))/u_2(1)$ to meet the right-hand boundary condition.
:::

**The problem set's program.**

```matlab-file s4_p12_linear_shooting.m
%% Set 4, Problem 12: Linear Shooting Method
clear; clc;
[~,U1] = ode45(@(x,y) [y(2); y(1)+x], [0 1], [0;0]);
[~,U2] = ode45(@(x,y) [y(2); y(1)],   [0 1], [0;1]);
s = (1 - U1(end,1)) / U2(end,1);
fprintf('Required initial slope y''(0) = %.8f\n', s);
```

```matlab
s4_p12_linear_shooting
```

**Check.** The exact solution is $y = A\sinh x - x$ with $A = 2/\sinh 1$, so $y'(0) = A - 1$:

```matlab
format long; 2/sinh(1) - 1
format short
```

**Discussion.** For linear problems shooting needs no iteration: superposition gives the answer in two solves; for nonlinear problems the slope is found by a root finder (the secant or Newton method). The program's agreement is limited by the default `ode45` tolerances (`RelTol` $10^{-3}$), giving about six digits here. Shooting becomes unstable when the solutions of the initial value problem grow fast, as for $y'' = 100y$, where $u_2(1) \approx e^{10}/20$; multiple shooting, or a global method like finite differences or collocation (`bvp4c`), avoids that.
:::

<!-- phase 11o problems -->

:::solution of=robertson
**Method.**
:::steps
1. The species $y_2$ reacts on a time scale of $10^{-4}$ or faster while $y_1$ and $y_3$ change on a scale of 10–100: the eigenvalues of the Jacobian differ by many orders of magnitude.
2. Give `AbsTol` per component: $y_2$ is of order $10^{-5}$, so it needs an absolute tolerance far below the others.
3. The sum of the right-hand sides is zero, so $y_1 + y_2 + y_3$ must stay equal to 1.
:::

**Program.**

```matlab-file robertson_kinetics.m
%% Robertson's stiff chemical kinetics
f = @(t,y) [-0.04*y(1) + 1e4*y(2)*y(3);
             0.04*y(1) - 1e4*y(2)*y(3) - 3e7*y(2)^2;
             3e7*y(2)^2];
o = odeset('RelTol', 1e-4, 'AbsTol', [1e-6 1e-10 1e-6]);
[t, y] = ode15s(f, [0 40], [1; 0; 0], o);
fprintf('ode15s: %d steps,  y(40) = [%.6f %.4e %.6f]\n', numel(t)-1, y(end,:));
fprintf('mass conservation: |sum(y)-1| <= %.1e\n', max(abs(sum(y,2) - 1)));
[t2, y2] = ode45(f, [0 0.5], [1; 0; 0], o);
fprintf('ode45 needs %d steps for t in [0, 0.5] alone\n', numel(t2)-1);
J = @(y) [-0.04, 1e4*y(3), 1e4*y(2); 0.04, -1e4*y(3)-6e7*y(2), -1e4*y(2); 0, 6e7*y(2), 0];
fprintf('Jacobian eigenvalues at t = 40: %s\n', mat2str(sort(eig(J(y(end,:)')))', 4));
```

```matlab
robertson_kinetics
```

**Check.** At $t = 40$ the Jacobian has eigenvalues near $-3400$, $-0.02$ and $0$ (the conservation law): a stiffness ratio of $10^5$. An explicit method must keep $h|\lambda| \lesssim 3$, i.e. $h \lesssim 10^{-3}$, long after the fast transient is over, which is why `ode45` needs more than a thousand steps for the first half-second alone.

**Discussion.** Robertson's problem is the standard test for stiff solvers; it is usually run to $t = 10^{11}$, where $y_2$ has almost vanished and an implicit method takes steps of $10^{10}$. Implicit methods conserve linear invariants exactly (up to the solution of their nonlinear equations), which explains the rounding-level conservation. Compare van der Pol ({{problem:vanderpol}}), whose stiffness comes and goes along the orbit.
:::
