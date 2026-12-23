# Solutions: Fast Elliptic and Nonlinear PDEs

:::solution of=fftpoisson
**Method.**
:::steps
1. In Fourier space $-\nabla^2$ is multiplication by $k_x^2 + k_y^2$, so $\hat u = \hat f/(k_x^2 + k_y^2)$.
2. The $(0,0)$ mode is undetermined (add any constant); set $\hat u_{00} = 0$, which requires $\hat f_{00} = 0$, a solvability condition.
3. Transform back with `ifft2`: $O(N^2\log N)$ work in all.
:::

**The problem set's program.**

```matlab-file s4_p13_fft_poisson.m
%% Set 4, Problem 13: 2D Fast Poisson Solver
clear; clc;
N = 64; L = 2*pi; x = (0:N-1)*L/N; [X,Y] = meshgrid(x);
f = 2*sin(X).*cos(Y); k = [0:N/2-1, 0, -N/2+1:-1]; [KX,KY] = meshgrid(k);
K2 = KX.^2 + KY.^2; K2(1,1) = 1;
uhat = fft2(f) ./ K2; uhat(1,1) = 0; u = real(ifft2(uhat));
fprintf('Max err vs exact sin(x)cos(y): %.3e\n', max(abs(u(:) - sin(X(:)).*cos(Y(:)))));
```

```matlab
s4_p13_fft_poisson
```

**Check.** The program prints NaN. The wavenumber vector sets the Nyquist mode $N/2$ to 0, as is usual for derivatives, but then $k_x^2 + k_y^2$ vanishes not only at $(0,0)$, which the program protects, but at three more points, and the division there is 0/0. MATLAB gives NaN too. Guarding all the zeros fixes it:

```matlab
N = 64; x = (0:N-1)*2*pi/N; [X, Y] = meshgrid(x); f = 2*sin(X).*cos(Y);
k = [0:N/2-1, 0, -N/2+1:-1]; [KX, KY] = meshgrid(k); K2 = KX.^2 + KY.^2;
nnz(K2 == 0)
K2(K2 == 0) = 1; uhat = fft2(f)./K2; uhat(1,1) = 0; u = real(ifft2(uhat));
max(abs(u(:) - sin(X(:)).*cos(Y(:))))
```

**Discussion.** With the fix the error is at rounding level, because $f$ is a single Fourier mode. For a general smooth periodic $f$ the method is spectrally accurate. For the Nyquist mode a better choice for the second derivative is $k = N/2$ itself (keep $k^2 = (N/2)^2$), which is what one should use for $\nabla^2$, while 0 is right for odd derivatives. For Dirichlet boundaries the same idea uses the sine transform ({{problem:dstpoisson}}). Calculator+'s `fft2` and `ifft2` were added for this problem.
:::

:::solution of=twogrid
**Method.**
:::steps
1. For $A\mathbf u = 0$ the iterate is the error itself; weighted Jacobi maps it by $I - \tfrac\omega2A$.
2. The Fourier mode $\sin k\pi x$ is an eigenvector, with factor $1 - 2\omega\sin^2\frac{k\pi h}2$.
3. With $\omega = \tfrac23$ every mode with $k \ge N/2$ is reduced by at least a factor 3 per sweep, while smooth modes are hardly touched.
:::

**The problem set's program.**

```matlab-file s4_p14_twogrid_smoother.m
%% Set 4, Problem 14: Weighted Jacobi High-Frequency Smoothing
clear; clc;
N = 63; h = 1/(N+1); x = (1:N)'*h; w = 2/3;
u_low = sin(pi*x); u_high = sin(40*pi*x);
for k = 1:5
    u_low  = (1-w)*u_low  + 0.5*w*([u_low(2:end);0]  + [0;u_low(1:end-1)]);
    u_high = (1-w)*u_high + 0.5*w*([u_high(2:end);0] + [0;u_high(1:end-1)]);
end
fprintf('Low freq norm: %.3f | High freq norm: %.3f\n', norm(u_low), norm(u_high));
```

```matlab
s4_p14_twogrid_smoother
```

**Check.** The factors for the two modes:

```matlab
h = 1/64; w = 2/3; g = @(k) 1 - 2*w*sin(k*pi*h/2).^2;
[g(1), g(40)]
[g(1)^5, g(40)^5]
k = 1:63; plot(k, abs(g(k))), grid on, xlabel('mode k'), ylabel('damping per sweep')
```

**Discussion.** Five sweeps multiply the high-frequency error by $0.078^5 \approx 3\times10^{-6}$ but the smooth error only by $0.996$: Jacobi is a poor solver but an excellent *smoother*. That is the idea of multigrid: smooth on the fine grid, then correct the remaining smooth error on a coarser grid, where it looks oscillatory again and is damped cheaply. Recursively, this solves the Poisson equation in $O(n)$ operations, with a convergence rate independent of $h$. The choice $\omega = \tfrac23$ minimizes the worst factor over the upper half of the modes.
:::

:::solution of=allencahn
**Method.**
:::steps
1. Method of lines: periodic second differences with `circshift` give a system of 80 ODEs.
2. The diffusion term makes it stiff (eigenvalues down to $-4\varepsilon^2/\Delta x^2 = -64$), so use `ode15s`.
3. The reaction term drives $u$ to the stable states $\pm1$; diffusion makes the transitions between them smooth layers of width about $\varepsilon\sqrt2$.
:::

**The problem set's program.**

```matlab-file s4_p15_allen_cahn.m
%% Set 4, Problem 15: 1D Allen-Cahn Equation
clear; clc;
N = 80; dx = 2/N; x = -1 + (0:N-1)'*dx; eps2 = 0.01;
rhs = @(t,u) eps2*(circshift(u,-1)-2*u+circshift(u,1))/dx^2 + u - u.^3;
[~,U] = ode15s(rhs, [0, 5], 0.5*sin(pi*x));
fprintf('Final range: [%.3f, %.3f]\n', min(U(end,:)), max(U(end,:)));
```

```matlab
s4_p15_allen_cahn
```

**Check.** The interface profile is $\tanh\big((x - x_0)/(\varepsilon\sqrt2)\big)$. Compare the final solution with it near the interface at $x = 0$:

```matlab
N = 80; dx = 2/N; x = -1 + (0:N-1)'*dx; e2 = 0.01;
rhs = @(t,u) e2*(circshift(u,-1) - 2*u + circshift(u,1))/dx^2 + u - u.^3;
[~, U] = ode15s(rhs, [0 5], 0.5*sin(pi*x)); u = U(end, :)';
max(abs(u(abs(x) < 0.5) - tanh(x(abs(x) < 0.5)/(0.1*sqrt(2)))))
xs = linspace(-0.5, 0.5, 101); plot(x, u, 'o-', xs, tanh(xs/(0.1*sqrt(2))), 'r--', 'LineWidth', 1.5), grid on, xlabel('x'), legend('u(x, 5)', 'tanh profile')
```

**Discussion.** The solution quickly separates into regions with $u \approx 1$ and $u \approx -1$, joined by two interfaces at $x = 0$ and $x = \pm1$, which match the tanh profile closely. The maximum is just below 1 because the two interfaces interact weakly. In one dimension the interfaces then move exponentially slowly ('metastability', Carr and Pego); in two dimensions they move by mean curvature. The equation is a gradient flow of the Ginzburg–Landau energy, which decreases monotonically.
:::

:::solution of=grayscott
**Method.**
:::steps
1. Stack $u$ and $v$ into one vector of 80 unknowns and write the right-hand side with periodic Laplacians.
2. The reaction $uv^2$ converts $u$ into $v$ autocatalytically; $u$ is fed at rate $F$, $v$ removed at rate $F + k$.
3. Integrate with `ode15s` and inspect the final state.
:::

**The problem set's program.**

```matlab-file s4_p16_gray_scott_1d.m
%% Set 4, Problem 16: 1D Coupled Reaction-Diffusion
clear; clc;
N = 40; dx = 1/N; lap = @(u) (circshift(u,-1)-2*u+circshift(u,1))/dx^2;
rhs = @(t,y) [2e-5*lap(y(1:N)) - y(1:N).*y(N+1:end).^2 + 0.04*(1-y(1:N));
              1e-5*lap(y(N+1:end)) + y(1:N).*y(N+1:end).^2 - 0.10*y(N+1:end)];
y0 = [ones(N,1); zeros(N,1)]; y0(round(N/2)) = 0.5;
[~,Y] = ode15s(rhs, [0 50], y0);
fprintf('Final min u = %.3f\n', min(Y(end,1:N)));
```

```matlab
s4_p16_gray_scott_1d
```

**Check.** The program starts with $v \equiv 0$ and a dip in $u$ at one point. But then $v \equiv 0$ is an exact solution, since every term in $v_t$ contains $v$; nothing can happen except that $u$ relaxes back to 1, which is why its minimum is 0.98. Seeding $v$ as well gives a localized pattern that persists; by $t = 500$ the initial spot has split into a pair of pulses:

```matlab
N = 40; dx = 1/N; lap = @(u) (circshift(u,-1) - 2*u + circshift(u,1))/dx^2;
rhs = @(t,y) [2e-5*lap(y(1:N)) - y(1:N).*y(N+1:end).^2 + 0.04*(1 - y(1:N)); 1e-5*lap(y(N+1:end)) + y(1:N).*y(N+1:end).^2 - 0.10*y(N+1:end)];
y0 = [ones(N,1); zeros(N,1)]; y0(18:23) = 0.5; y0(N+18:N+23) = 0.25;
[t, Y] = ode15s(rhs, [0 500], y0);
[min(Y(end, 1:N)), max(Y(end, N+1:end))]
x = (0:N-1)*dx; plot(x, Y(end, 1:N), x, Y(end, N+1:end)), legend('u', 'v'), xlabel('x'), title('t = 500')
```

**Discussion.** The uniform state $(u, v) = (1, 0)$ is stable to small perturbations, so a pattern needs a finite seed of $v$: the system is *excitable*. Depending on $F$ and $k$, Gray–Scott produces spots, stripes, self-replicating spots and travelling pulses, famously catalogued by Pearson (1993) in two dimensions. With only 40 points and diffusion coefficients this small, the spot here spans just a few grid cells, so the computation shows the mechanism (the splitting of a spot into two is typical of this parameter range) but is not resolved; a finer grid would be needed for accurate profiles.
:::
