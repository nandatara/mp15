# Solutions: Ordinary Differential Equations

:::solution of=verlet
**Method.**
:::steps
1. Use units with $GM = 1$ and semi-major axis 1, so the period is $2\pi$ and the energy $E = \frac12|\mathbf v|^2 - 1/|\mathbf r|$ is $-\frac12$.
2. Start at perihelion: $\mathbf r = (1 - e, 0)$, $\mathbf v = (0, \sqrt{(1+e)/(1-e)})$.
3. Velocity Verlet: $\mathbf v_{1/2} = \mathbf v + \frac h2\mathbf a(\mathbf r)$, $\mathbf r \gets \mathbf r + h\mathbf v_{1/2}$, $\mathbf v \gets \mathbf v_{1/2} + \frac h2\mathbf a(\mathbf r)$; one force evaluation per step.
4. RK4 on $(\mathbf r, \mathbf v)$ with the same step costs four. Integrate 50 orbits with 400 steps per orbit and record the largest energy error in each orbit.
:::

```matlab
e = 0.6; acc = @(r) -r/norm(r)^3;
h = 2*pi/400; nper = 50; nstep = 400;
E = @(r, v) 0.5*(v*v') - 1/norm(r);
r = [1 - e, 0]; v = [0, sqrt((1 + e)/(1 - e))]; a = acc(r); dV = zeros(1, nper);
for p = 1:nper
  for s = 1:nstep
    vh = v + h/2*a; r = r + h*vh; a = acc(r); v = vh + h/2*a;
    dV(p) = max(dV(p), abs(E(r, v) + 0.5));
  end
end
f = @(y) [y(3:4), acc(y(1:2))];
y = [1 - e, 0, 0, sqrt((1 + e)/(1 - e))]; dR = zeros(1, nper);
for p = 1:nper
  for s = 1:nstep
    k1 = f(y); k2 = f(y + h/2*k1); k3 = f(y + h/2*k2); k4 = f(y + h*k3);
    y = y + h/6*(k1 + 2*k2 + 2*k3 + k4);
    dR(p) = max(dR(p), abs(E(y(1:2), y(3:4)) + 0.5));
  end
end
fprintf('largest energy error in orbit   1      10      50\n')
fprintf('velocity Verlet           %.2e %.2e %.2e\n', dV([1 10 50]))
fprintf('RK4                       %.2e %.2e %.2e\n', dR([1 10 50]))
semilogy(1:nper, dV, 'o-', 1:nper, dR, 's-'), grid on
legend('velocity Verlet', 'RK4'), xlabel('orbits'), ylabel('|E + 1/2|')
```

**Discussion.** RK4 is far more accurate per step (fourth order against second), and over 50 orbits its energy
error is still much the smaller. But it is a *drift*: RK4 is slightly dissipative, and its error grows in
proportion to the number of orbits, as the printed values show. Velocity Verlet is *symplectic*: it exactly
conserves a modified energy close to the true one, so its energy error oscillates within each orbit (it is
largest near perihelion, where the motion is fastest) but its size does not grow, however long the run. Extrapolating, RK4 with this
step falls behind after several thousand orbits, and with larger steps much sooner. For the long
integrations of celestial mechanics and molecular dynamics, an error that stays bounded matters more than a
small error per step; and Verlet costs one force evaluation per step to RK4's four.

**The problem set's program.** It takes $h = 0.05$, about 126 steps per orbit, for 2000 steps (16 orbits), and plots $E(t) - E(0)$. With this larger step both effects are plain to see: RK4's energy drifts steadily downwards, while Verlet's error stays in a fixed band, jumping at each perihelion passage, where the step is too coarse for the fast motion, and returning after it.

```matlab-file p19_symplectic_kepler.m
%% Problem 19: Symplectic Velocity Verlet vs. RK4 (Kepler Problem)
clear; clc; close all;

e = 0.6;
q0 = [1 - e; 0];
p0 = [0; sqrt((1 + e)/(1 - e))];
h = 0.05;
steps = 2000;

accel = @(q) -q / (norm(q)^3);
energy = @(q, p) 0.5*dot(p, p) - 1/norm(q);

% Velocity Verlet
qv = q0; pv = p0;
Ev = zeros(1, steps);
for k = 1:steps
    p_half = pv + 0.5 * h * accel(qv);
    qv = qv + h * p_half;
    pv = p_half + 0.5 * h * accel(qv);
    Ev(k) = energy(qv, pv);
end

% Classical RK4
Er = zeros(1, steps);
rhs = @(y) [y(3:4); accel(y(1:2))];
y = [q0; p0];
for k = 1:steps
    k1 = rhs(y);
    k2 = rhs(y + 0.5*h*k1);
    k3 = rhs(y + 0.5*h*k2);
    k4 = rhs(y + h*k3);
    y = y + (h/6)*(k1 + 2*k2 + 2*k3 + k4);
    Er(k) = energy(y(1:2), y(3:4));
end

figure('Name', 'Kepler Energy Drift');
plot((1:steps)*h, Ev - Ev(1), 'b-', 'LineWidth', 1.2); hold on;
plot((1:steps)*h, Er - Er(1), 'r-', 'LineWidth', 1.2);
grid on; xlabel('Time t'); ylabel('Energy Error E(t) - E(0)');
legend('Velocity Verlet (Symplectic)', 'Classical RK4');
title('Long-Term Energy Error in Kepler Orbit (e = 0.6)');
```

```matlab
p19_symplectic_kepler
```
:::

:::solution of=bratu
**Method.**
:::steps
1. On $N = 99$ interior points, $h = 1/(N+1)$, the equations are $F_i(\mathbf y) = \frac{y_{i-1} - 2y_i + y_{i+1}}{h^2} + \lambda e^{y_i} = 0$ with $y_0 = y_{N+1} = 0$.
2. The Jacobian is $D_2 + \lambda\,\mathrm{diag}(e^{\mathbf y})$, with $D_2$ the tridiagonal second-difference matrix: sparse, so each Newton step is an $O(N)$ solve.
3. Newton from $\mathbf y = 0$ converges to the lower of the two solutions that exist for $\lambda < \lambda_c \approx 3.51$.
4. The exact solution is $y(x) = -2\ln\!\big[\cosh\big((x - \tfrac12)\tfrac\theta2\big)/\cosh\tfrac\theta4\big]$, where $\theta = \sqrt{2\lambda}\cosh(\theta/4)$; solve this for $\theta$ with `fzero`.
:::

```matlab
lambda = 2; N = 99; h = 1/(N + 1); x = (1:N)'*h;
e = ones(N, 1); D2 = spdiags([e -2*e e], -1:1, N, N)/h^2;
y = zeros(N, 1);
for k = 1:10
  F = D2*y + lambda*exp(y);
  J = D2 + spdiags(lambda*exp(y), 0, N, N);
  dy = -J\F; y = y + dy;
  fprintf('Newton %d: ||F|| = %.2e   ||dy|| = %.2e\n', k, norm(F, inf), norm(dy, inf))
  if norm(dy, inf) < 1e-13, break, end
end
theta = fzero(@(t) t - sqrt(2*lambda)*cosh(t/4), 1);
yex = -2*log(cosh((x - 0.5)*theta/2)/cosh(theta/4));
fprintf('max y = %.8f (exact %.8f),  max error %.2e\n', max(y), max(yex), max(abs(y - yex)))
```

**Check.** Centred differences are second order: with $N = 49$ the error should be about four times larger.

```matlab
N = 49; h = 1/(N + 1); x = (1:N)'*h; e = ones(N, 1); D2 = spdiags([e -2*e e], -1:1, N, N)/h^2; y = zeros(N, 1);
for k = 1:10, dy = -(D2 + spdiags(lambda*exp(y), 0, N, N))\(D2*y + lambda*exp(y)); y = y + dy; end
max(abs(y - (-2*log(cosh((x - 0.5)*theta/2)/cosh(theta/4)))))
```

**Discussion.** Newton's method converges quadratically: the correction squares at each step, and four or
five steps reach rounding level. The discretization error, $O(h^2)$, is the real limit. Bratu's problem is a
standard test because of its fold: the two solution branches meet at $\lambda_c = 3.5138$, where the
Jacobian becomes singular and Newton's method from zero fails; beyond it there is no solution. Following the
upper branch needs continuation in a parameter other than $\lambda$, such as $\max y$.

**The problem set's program.** It finds *both* solutions: Newton from $0.5\sin\pi x$ converges to the lower branch ($\max y \approx 0.33$) and from $3.5\sin\pi x$ to the upper one ($\max y \approx 2.89$).

```matlab-file p20_bratu_bvp.m
%% Problem 20: Bratu's Nonlinear BVP via Finite Differences & Newton
clear; clc; close all;

N = 50;
h = 1 / (N + 1);
x = linspace(h, 1 - h, N)';
lambda = 2.0;
D2 = (diag(-2*ones(N,1)) + diag(ones(N-1,1), 1) + diag(ones(N-1,1), -1)) / h^2;

solve_bratu = @(y0) newton_bratu(y0, D2, lambda);
y_low  = solve_bratu(0.5 * sin(pi * x));
y_high = solve_bratu(3.5 * sin(pi * x));

figure('Name', 'Bratu BVP Solutions');
plot([0; x; 1], [0; y_low; 0], 'b-', 'LineWidth', 1.8); hold on;
plot([0; x; 1], [0; y_high; 0], 'r--', 'LineWidth', 1.8);
grid on; xlabel('x'); ylabel('y(x)');
title('Bratu''s Equation (\lambda = 2.0): Lower and Upper Branches');
legend('Lower Branch', 'Upper Branch');

function y = newton_bratu(y, D2, lambda)
    for k = 1:25
        F = D2 * y + lambda * exp(y);
        if norm(F) < 1e-11, break; end
        J = D2 + diag(lambda * exp(y));
        y = y - J \ F;
    end
end
```

```matlab
p20_bratu_bvp
```
:::

:::solution of=bdf
**Method.**
:::steps
1. BDF$k$ applied to $y' = \lambda y$ has the characteristic equation $\sum_{j=1}^{k}\frac1j\,(1 - \zeta^{-1})^j = z$, $z = h\lambda$.
2. On the boundary of the stability region a root $\zeta$ has modulus 1: put $\zeta = e^{i\theta}$ and trace $z(\theta) = \sum_{j=1}^{k}\frac1j(1 - e^{-i\theta})^j$ for $\theta \in [0, 2\pi]$.
3. The methods are stable *outside* these curves.
:::

```matlab
th = linspace(0, 2*pi, 600); w = 1 - exp(-1i*th);
hold on
for k = 1:6
  z = zeros(size(th)); for j = 1:k, z = z + w.^j/j; end
  plot(real(z), imag(z))
end
hold off, axis equal, grid on
legend('BDF1', 'BDF2', 'BDF3', 'BDF4', 'BDF5', 'BDF6'), xlabel('Re z'), ylabel('Im z')
```

The angle $\alpha$ of $A(\alpha)$-stability, the widest wedge about the negative real axis inside the region:

```matlab
for k = 1:6
  z = zeros(size(th)); for j = 1:k, z = z + w.^j/j; end
  left = real(z) < 0;
  zl = z(left); ang = abs(atan(imag(zl)./real(zl)));
  if any(left), alpha = min(ang)*180/pi; else, alpha = 90; end
  fprintf('BDF%d: alpha = %5.1f degrees\n', k, alpha)
end
```

**Discussion.** BDF1 (backward Euler) and BDF2 are A-stable: their boundary curves lie in the right
half-plane, so the whole left half-plane is stable. From BDF3 on, the curves bulge into the left half-plane
near the imaginary axis and the methods are only $A(\alpha)$-stable, with $\alpha$ falling to about $18°$
for BDF6; BDF7 is not zero-stable at all. This is why stiff solvers such as `ode15s` use BDF orders up to 5,
and drop the order when eigenvalues lie near the imaginary axis (oscillatory stiff problems).

**The problem set's program.** The same boundary locus, drawn with MATLAB's default line colours `lines(6)`, the axes marked with `xline` and `yline`, and the view limited to $[-5, 15]\times[-10, 10]$.

```matlab-file p21_bdf_stability.m
%% Problem 21: Boundary Locus Stability Regions for BDF1-BDF6
clear; clc; close all;

th = linspace(0, 2*pi, 1000);
zeta = exp(1i * th);

figure('Name', 'BDF Stability Regions'); hold on;
colors = lines(6);
for k = 1:6
    z = zeros(size(zeta));
    for j = 1:k
        z = z + (1/j) * (1 - 1./zeta).^j;
    end
    plot(real(z), imag(z), 'Color', colors(k,:), 'LineWidth', 1.5, ...
         'DisplayName', sprintf('BDF%d', k));
end
grid on; axis equal; xlim([-5, 15]); ylim([-10, 10]);
xline(0, 'k--'); yline(0, 'k--');
xlabel('Re(z)'); ylabel('Im(z)');
title('BDF1–BDF6 Stability Boundaries (Stable Region is Exterior)');
legend('Location', 'Best');
```

```matlab
p21_bdf_stability
```
:::

:::solution of=mackeyglass
**Method.**
:::steps
1. `dde23(ddefun, lags, history, tspan)` integrates $x'(t) = f(t, x(t), Z)$ where `Z(:, j)` is $x(t - \tau_j)$; here one lag, $\tau = 17$.
2. Take the constant history $x(t) = 0.5$ for $t \le 0$ and integrate to $t = 600$.
3. Evaluate the solution on a fine grid with `deval`, also at $t - 17$, and plot $x(t - 17)$ against $x(t)$ after the transient.
:::

```matlab
beta = 0.2; gamma = 0.1; n = 10; tau = 17;
mg = @(t, x, Z) beta*Z/(1 + Z^n) - gamma*x;
sol = dde23(mg, tau, 0.5, [0 600]);
sol.stats.nsteps
t = 200:0.5:600;
x = deval(sol, t); xd = deval(sol, t - tau);
fprintf('x ranges over [%.3f, %.3f] after the transient\n', min(x), max(x))
subplot(2, 1, 1), plot(t, x), xlabel('t'), ylabel('x(t)')
subplot(2, 1, 2), plot(x, xd), xlabel('x(t)'), ylabel('x(t - 17)'), title('delay phase portrait')
```

**Discussion.** Mackey and Glass proposed the equation in 1977 as a model of the production of white blood
cells, with $\tau$ the maturation delay. A delay makes the phase space infinite-dimensional (the state is the
whole history over the last $\tau$), and for $\tau = 17$ the solution is chaotic: it never repeats, and the
delay portrait fills a strange attractor of fractal dimension about 2.1. For $\tau$ below about 4.5 it settles
to the equilibrium $x = 1$; as $\tau$ grows it passes through periodic oscillations and period doublings into
chaos. A solver for delay equations must remember its past: `dde23` keeps the whole solution and
interpolates in it, and limits its step so that $x(t - \tau)$ is always already known.

**The problem set's program.** The same equation with the history $x = 1.2$, integrated to $t = 500$, plotting the delay portrait only.

```matlab-file p22_mackey_glass_dde.m
%% Problem 22: Mackey-Glass Delay Differential Equation
clear; clc; close all;

beta = 0.2; gamma = 0.1; n = 10; tau = 17;
dde_rhs = @(t, y, Z) beta * Z(1) / (1 + Z(1)^n) - gamma * y;
history = @(t) 1.2;

sol = dde23(dde_rhs, tau, history, [0, 500]);
t = linspace(tau, 500, 3000);
xt = deval(sol, t);
xt_delay = deval(sol, t - tau);

figure('Name', 'Mackey-Glass Attractor');
plot(xt, xt_delay, 'b-', 'LineWidth', 0.8);
grid on; xlabel('x(t)'); ylabel('x(t - \tau)');
title('Mackey-Glass Time-Delay Phase Portrait (\tau = 17)');
```

```matlab
p22_mackey_glass_dde
```
:::
