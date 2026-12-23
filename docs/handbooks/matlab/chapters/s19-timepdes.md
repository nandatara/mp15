# Solutions: Time-Dependent PDEs

:::solution of=cranknicolson
**Method.**
:::steps
1. Discretize in space with the second difference $D_2/h^2$; the method of lines gives $\mathbf u' = (1/h^2)D_2\mathbf u$.
2. Apply the trapezoidal rule in time: $(I - \tfrac r2D_2)\mathbf u^{n+1} = (I + \tfrac r2D_2)\mathbf u^n$ with $r = \Delta t/h^2$.
3. Each step solves a tridiagonal system; here $r = 16.8$, far beyond the explicit limit $\tfrac12$, and the scheme stays stable.
:::

**The problem set's program.**

```matlab-file s4_p01_crank_nicolson.m
%% Set 4, Problem 1: Crank-Nicolson 1D Heat Equation
clear; clc;
N = 40; h = 1/(N+1); x = (1:N)'*h; dt = 0.01; r = dt/h^2;
e = ones(N,1); D2 = spdiags([e, -2*e, e], -1:1, N, N);
A = speye(N) - 0.5*r*D2; B = speye(N) + 0.5*r*D2; u = sin(pi*x);
for k = 1:20, u = A \ (B*u); end
fprintf('Max err vs exact: %.3e\n', max(abs(u - exp(-pi^2*0.2)*sin(pi*x))));
```

```matlab
s4_p01_crank_nicolson
```

**Check.** The error is $O(\Delta t^2 + h^2)$. Halving each in turn, and both:

```matlab
Ns = [40 40 81 81]; dts = [0.01 0.005 0.01 0.005];
for run = 1:4
  N = Ns(run); dt = dts(run); h = 1/(N+1); x = (1:N)'*h; r = dt/h^2;
  e = ones(N,1); D2 = spdiags([e -2*e e], -1:1, N, N); A = speye(N) - 0.5*r*D2; B = speye(N) + 0.5*r*D2; u = sin(pi*x);
  for k = 1:round(0.2/dt), u = A\(B*u); end
  fprintf('N = %d, dt = %.3f: error %.2e\n', N, dt, max(abs(u - exp(-pi^2*0.2)*sin(pi*x))))
end
```

**Discussion.** Refining the grid alone makes the error *larger*, and halving $\Delta t$ alone barely helps. The two error terms have opposite signs and partly cancel. The discrete decay rate $\frac4{h^2}\sin^2\frac{\pi h}2 \approx \pi^2 - \pi^4h^2/12$ is too small, so the spatial error is positive, about $+\tfrac{t}{12}\pi^4h^2e^{-\pi^2t} = 1.3\times10^{-4}$. The Crank–Nicolson factor $\frac{1 - z/2}{1 + z/2} \approx e^{-z}(1 - z^3/12)$ decays too fast, so the time error is negative, about $-2.2\times10^{-4}$. Only refining both reduces the error reliably. Such cancellation is common, and it is why a convergence study must refine all the discretization parameters together. Crank–Nicolson is second order and unconditionally stable, but only A-stable, not L-stable: its amplification factor tends to $-1$ for the stiffest modes, so sharp initial data (a step) produce slowly decaying oscillations when $r$ is large ({{problem:trapezoid}}). A few backward Euler steps at the start ('Rannacher smoothing') cure that.
:::

:::solution of=laxwendroff
**Method.**
:::steps
1. Expand $u(t + \Delta t) = u + \Delta t\,u_t + \tfrac12\Delta t^2u_{tt}$ and replace $u_t = -cu_x$, $u_{tt} = c^2u_{xx}$ by centred differences.
2. This gives $u_j^{n+1} = u_j - \tfrac\nu2(u_{j+1} - u_{j-1}) + \tfrac{\nu^2}2(u_{j+1} - 2u_j + u_{j-1})$; `circshift` provides the periodic neighbours.
3. The scheme is second order and stable for $|\nu| \le 1$.
:::

**The problem set's program.**

```matlab-file s4_p02_lax_wendroff.m
%% Set 4, Problem 2: Lax-Wendroff 1D Advection
clear; clc;
N = 100; dx = 1/N; x = (0:N-1)'*dx; nu = 0.8; u = exp(-100*(x-0.5).^2);
for k = 1:50
    u = u - 0.5*nu*(circshift(u,-1)-circshift(u,1)) + 0.5*nu^2*(circshift(u,-1)-2*u+circshift(u,1));
end
fprintf('Peak amplitude after 50 steps: %.4f\n', max(u));
```

```matlab
s4_p02_lax_wendroff
```

**Check.** After 50 steps the pulse has moved $50\cdot0.8 = 40$ cells. Compare with the exact shifted pulse, and with first-order upwind:

```matlab
N = 100; dx = 1/N; x = (0:N-1)'*dx; nu = 0.8; u0 = exp(-100*(x - 0.5).^2); u = u0; w = u0;
for k = 1:50
  u = u - 0.5*nu*(circshift(u,-1) - circshift(u,1)) + 0.5*nu^2*(circshift(u,-1) - 2*u + circshift(u,1));
  w = w - nu*(w - circshift(w,1));
end
ex = exp(-100*(mod(x - 0.4, 1) - 0.5).^2);
[max(abs(u - ex)), max(abs(w - ex)), max(w)]
plot(x, ex, 'k', x, u, 'b--', x, w, 'r:'), legend('exact', 'Lax-Wendroff', 'upwind'), xlabel('x')
```

**Discussion.** Lax–Wendroff keeps the peak (0.998) but its error is *dispersive*: short waves travel too slowly, leaving small wiggles behind the pulse. Upwind is monotone but *diffusive*: it flattens the peak to 0.93, and its error is eight times larger. Godunov's theorem says no linear scheme can be both monotone and better than first order; high-resolution schemes (flux limiters, as in {{problem:burgers}}) switch between the two locally.
:::

:::solution of=leapfrog
**Method.**
:::steps
1. Centred differences in both $t$ and $x$: $u^{n+1} = 2u^n - u^{n-1} + \nu^2(u_{j+1}^n - 2u_j^n + u_{j-1}^n)$.
2. The scheme needs two starting levels. With zero initial velocity the second-order start is $u^1 = u^0 + \tfrac12\nu^2D_2u^0$ (a Taylor step).
3. It is stable for $\nu \le 1$ (the CFL condition) and non-dissipative.
:::

**The problem set's program.**

```matlab-file s4_p03_wave_leapfrog.m
%% Set 4, Problem 3: 1D Wave Equation (Leapfrog)
clear; clc;
N = 50; h = 1/(N+1); x = (1:N)'*h; nu = 0.9;
u0 = sin(pi*x); u1 = u0; % zero initial velocity
for k = 1:40
    u2 = 2*u1 - u0 + nu^2*( [u1(2:end);0] - 2*u1 + [0;u1(1:end-1)] );
    u0 = u1; u1 = u2;
end
fprintf('Midpoint displacement: %.4f\n', u1(round(N/2)));
```

```matlab
s4_p03_wave_leapfrog
```

**Check.** The exact solution is $\sin\pi x\cos\pi t$ with $t = 40\nu h$. The program starts with $u^1 = u^0$, which is only first-order accurate, and its midpoint value is off by 0.02; the Taylor start fixes that:

```matlab
N = 50; h = 1/(N+1); x = (1:N)'*h; nu = 0.9; t = 40*nu*h;
exact = sin(pi*x(25))*cos(pi*t)
u0 = sin(pi*x); u1 = u0 + 0.5*nu^2*([u0(2:end);0] - 2*u0 + [0;u0(1:end-1)]);
for k = 2:40, u2 = 2*u1 - u0 + nu^2*([u1(2:end);0] - 2*u1 + [0;u1(1:end-1)]); u0 = u1; u1 = u2; end
u1(25)
```

**Discussion.** With the start fixed, the remaining error is a tiny phase error from the scheme's dispersion: the discrete frequency is $\omega = \frac{2}{\nu h}\arcsin(\nu\sin\frac{\pi h}2)$ instead of $\pi$. At $\nu = 1$ the scheme is exact for this equation (the 'magic time step'), since it then reproduces d'Alembert's solution on the grid. The start-up step is a classic trap: a first-order start in an otherwise second-order method spoils the accuracy for the whole run.
:::

:::solution of=adi
**Method.**
:::steps
1. A Crank–Nicolson step in 2-D needs a solve with $I - \tfrac r2(D_x + D_y)$, which is not tridiagonal.
2. ADI splits it into two half steps, implicit in $x$ and explicit in $y$, then the reverse; each needs only tridiagonal solves along lines.
3. With $U$ stored as a matrix, a solve along all columns is `A\U`, and along all rows `(A\U')'`. The program applies both factors $(I - \tfrac r2D)^{-1}(I + \tfrac r2D)$ in each direction, a variant that is equivalent for this separable problem.
:::

**The problem set's program.**

```matlab-file s4_p04_adi_2d.m
%% Set 4, Problem 4: Peaceman-Rachford ADI Sketch
clear; clc;
N = 20; h = 1/(N+1); r = 0.01/h^2; e = ones(N,1); D = spdiags([e,-2*e,e],-1:1,N,N);
A = speye(N) - 0.5*r*D; B = speye(N) + 0.5*r*D;
[x,y] = meshgrid((1:N)*h); U = sin(pi*x).*sin(pi*y);
for k = 1:10, Uh = A \ (U*B'); U = (A \ (B*Uh'))'; end
fprintf('Max temp: %.5f\n', max(U(:)));
```

```matlab
s4_p04_adi_2d
```

**Check.** The exact solution decays like $e^{-2\pi^2t}$; on the grid its maximum is at the nodes nearest the centre:

```matlab
N = 20; h = 1/(N+1); exp(-2*pi^2*0.1)*sin(10*pi*h)^2
```

**Discussion.** ADI costs $O(N^2)$ per step, like an explicit method, yet it is unconditionally stable and second-order accurate, like Crank–Nicolson; here $r = 4.4$. It works because the 2-D operator is a sum of commuting 1-D operators ({{problem:kronlap}}); for variable coefficients or irregular domains the splitting error grows, and Krylov or multigrid solvers take over.
:::
