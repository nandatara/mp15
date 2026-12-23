# Solutions: Stability and Analysis

:::solution of=impliciteuler
**Method.**
:::steps
1. Backward Euler: $y_{n+1} = y_n + h\lambda y_{n+1}$, so $y_{n+1} = y_n/(1 - h\lambda)$.
2. With $h\lambda = -100$ the factor is $1/101$: the solution decays, as it should, for any step size.
3. Forward Euler multiplies by $1 + h\lambda = -99$ per step.
:::

**The problem set's program.**

```matlab-file s4_p17_implicit_euler.m
%% Set 4, Problem 17: Implicit Euler A-Stability
clear; clc; h = 0.1; y = 1;
for k = 1:10, y = y / (1 + 1000*h); end
fprintf('y(1) = %.3e (exact: %.3e)\n', y, exp(-1000));
```

```matlab
s4_p17_implicit_euler
```

**Check.** The exact $e^{-1000} \approx 10^{-434}$ underflows to 0 in double precision, which is why the program prints 0 for it. Forward Euler with the same step explodes:

```matlab
y = 1; for k = 1:10, y = y*(1 - 1000*0.1); end, y
(1/101)^10
```

**Discussion.** A method is A-stable if it is stable for every $h\lambda$ in the left half-plane; backward Euler is, and more: its factor tends to 0 as $h\lambda \to -\infty$ (*L-stability*), so stiff components are damped at once. Dahlquist's second barrier says an A-stable linear multistep method has order at most 2. The decay by 101 per step is far slower than the true decay $e^{-100}$ per step, but for a stiff component that has already died out, only stability matters.
:::

:::solution of=trapezoid
**Method.**
:::steps
1. Trapezoidal rule: $y_{n+1} = y_n\dfrac{1 + h\lambda/2}{1 - h\lambda/2}$.
2. With $h\lambda = -100$ the factor is $-49/51 = -0.961$.
3. So $|y_n|$ decays only like $0.961^n$, and the sign alternates.
:::

**The problem set's program.**

```matlab-file s4_p18_trap_oscillations.m
%% Set 4, Problem 18: Trapezoidal Rule L-Stability Failure
clear; clc; h = 0.1; lam = -1000; y = 1;
for k = 1:5, y = y * (1 + 0.5*h*lam) / (1 - 0.5*h*lam); fprintf('Step %d: %+.4f\n', k, y); end
```

```matlab
s4_p18_trap_oscillations
```

**Check.** The amplification factor $R(z) = (1 + z/2)/(1 - z/2)$ tends to $-1$ as $z \to -\infty$:

```matlab
R = @(z) (1 + z/2)./(1 - z/2);
[R(-100), R(-1e4), -49/51]
log(0.01)/log(abs(R(-100)))
```

**Discussion.** The trapezoidal rule (Crank–Nicolson) is A-stable, so it never blows up, but not L-stable: stiff components are not damped, only flipped in sign, and it takes about 115 steps to reduce them by 100. In a heat equation with a discontinuous initial condition this appears as persistent oscillations near the jump ({{problem:cranknicolson}}). Remedies: start with a few backward Euler steps, use the L-stable TR-BDF2 method (MATLAB's `ode23tb`), or use BDF2.
:::

:::solution of=cfl
**Method.**
:::steps
1. Von Neumann analysis: the mode $\sin k\pi x$ is multiplied by $g = 1 - 4r\sin^2\frac{k\pi h}2$ per step.
2. Stability for all modes requires $|g| \le 1$, i.e. $r \le \tfrac12$.
3. For $r = 0.52$ only the highest grid modes have $|g| > 1$: at most $|1 - 4r| = 1.08$.
:::

**The problem set's program.**

```matlab-file s4_p19_cfl_heat.m
%% Set 4, Problem 19: Explicit Heat Equation CFL
clear; clc; N = 30; x = linspace(0,1,N)';
for r = [0.48, 0.52]
    u = sin(pi*x) + 0.01*sin(20*pi*x);
    for k = 1:50, u(2:end-1) = u(2:end-1) + r*(u(3:end)-2*u(2:end-1)+u(1:end-2)); end
    fprintf('r=%.2f -> max|u| = %.3e\n', r, max(abs(u)));
end
```

```matlab
s4_p19_cfl_heat
```

**Check.** The program shows no instability. Its initial data contain only the modes $k = 1$ and $k = 20$, both damped at $r = 0.52$; the unstable highest mode $k = 28$ starts at rounding level, about $10^{-16}$, and 50 steps multiply it by $1.074^{50} \approx 35$. Adding a perturbation of $10^{-6}$ in that mode and running 200 steps makes the difference plain:

```matlab
N = 30; x = linspace(0, 1, N)'; h = 1/(N-1); 1 - 4*0.52*sin(28*pi*h/2)^2
for r = [0.48 0.52]
  u = sin(pi*x) + 0.01*sin(20*pi*x); u(2:2:end-1) = u(2:2:end-1) + 1e-6; m = zeros(200, 1);
  for k = 1:200, u(2:end-1) = u(2:end-1) + r*(u(3:end) - 2*u(2:end-1) + u(1:end-2)); m(k) = max(abs(u)); end
  fprintf('r = %.2f: max|u| = %.3e\n', r, m(end)); semilogy(1:200, m), hold on
end
hold off, grid on, legend('r = 0.48', 'r = 0.52'), xlabel('step')
```

**Discussion.** Instability always starts in the highest frequencies, and from whatever is there, perhaps only rounding errors; with a smooth start it can take a long time to show, which makes such experiments misleading. The limit $\Delta t \le h^2/2$ is what makes explicit methods impractical for diffusion on fine grids (halving $h$ quarters the step), and what Crank–Nicolson and ADI remove.
:::

:::solution of=nls
**Method.**
:::steps
1. Split the equation into the linear part $i\psi_t = -\psi_{xx}$, solved exactly in Fourier space by $\hat\psi \gets e^{-ik^2\Delta t}\hat\psi$, and the nonlinear part $i\psi_t = -2|\psi|^2\psi$, solved exactly by $\psi \gets e^{2i|\psi|^2\tau}\psi$ (because $|\psi|$ is constant in it).
2. Strang splitting: a nonlinear half step ($\tau = \Delta t/2$), a full linear step, another nonlinear half step. Second order in $\Delta t$.
3. Every substep is unitary, so the discrete $L^2$ norm is conserved to rounding.
:::

**The problem set's program.**

```matlab-file s4_p20_nls_splitstep.m
%% Set 4, Problem 20: Split-Step Fourier NLS
clear; clc; N = 128; L = 20; x = (-N/2:N/2-1)'*L/N;
k = [0:N/2-1, 0, -N/2+1:-1]'*(2*pi/L); psi = sech(x); dt = 0.01;
n0 = norm(psi); E = exp(-1i*k.^2*dt);
for n = 1:50
    psi = psi .* exp(1i*abs(psi).^2*dt);
    psi = ifft(E .* fft(psi));
    psi = psi .* exp(1i*abs(psi).^2*dt);
end
fprintf('Norm drift: %.3e\n', abs(norm(psi) - n0));
```

```matlab
s4_p20_nls_splitstep
```

**Check.** The exact solution is $\psi = \mathrm{sech}\,x\,e^{it}$: the modulus should stay $\mathrm{sech}\,x$ and the phase advance by $t$:

```matlab
N = 128; L = 20; x = (-N/2:N/2-1)'*L/N; k = [0:N/2-1, 0, -N/2+1:-1]'*(2*pi/L); psi = sech(x); dt = 0.01; E = exp(-1i*k.^2*dt);
for n = 1:50, psi = psi.*exp(1i*abs(psi).^2*dt); psi = ifft(E.*fft(psi)); psi = psi.*exp(1i*abs(psi).^2*dt); end
max(abs(abs(psi) - sech(x)))
max(abs(psi - sech(x)*exp(1i*0.5)))
sech(10)
```

**Discussion.** Norm conservation is automatic for this method and so is not a strong test; the modulus and phase of the soliton are. They agree with the exact solution to $7\times10^{-5}$, an error that does not change when $\Delta t$ is halved: it comes from the periodic domain, which cuts off the soliton's tails at $x = \pm10$, where $\mathrm{sech}\,10 = 9\times10^{-5}$. On $[-20, 20)$ the time-stepping error shows instead, $6\times10^{-5}$ at $\Delta t = 0.01$, falling by a factor of 4 when $\Delta t$ is halved: second order, as Strang splitting promises. Split-step Fourier is the standard method for pulse propagation in optical fibres, and higher-order splittings (Yoshida) are easily composed from the same substeps. Setting the Nyquist wavenumber to 0, as the program does, is harmless here because the soliton has no energy at that frequency.
:::

:::solution of=blackscholes
**Method.**
:::steps
1. In time to expiry $\tau$ the equation is $V_\tau = \tfrac12\sigma^2S^2V_{SS} + rSV_S - rV$, with $V = \max(S - K, 0)$ at $\tau = 0$.
2. Central differences at $S_j = j\Delta S$ give the coefficients $a_j, b_j, c_j$ of a tridiagonal matrix; implicit Euler solves one system per step.
3. Boundary conditions: $V = 0$ at $S = 0$, and $V \approx S - Ke^{-r\tau}$ at $S = 200$, which enters the last row of the right-hand side.
:::

**The problem set's program.**

```matlab-file s4_p21_black_scholes_fd.m
%% Set 4, Problem 21: Black-Scholes Implicit FD
clear; clc; K = 100; r = 0.05; sig = 0.2; T = 1; M = 100; N = 100;
dS = 2; S = (1:M-1)'*dS; dt = T/N; V = max(S - K, 0);
a = 0.5*dt*(sig^2*(1:M-1)'.^2 - r*(1:M-1)');
b = 1 + dt*(sig^2*(1:M-1)'.^2 + r);
c = 0.5*dt*(sig^2*(1:M-1)'.^2 + r*(1:M-1)');
A = spdiags([[-a(2:end);0], b, [0;-c(1:end-1)]], -1:1, M-1, M-1);
for k = 1:N, rhs = V; rhs(end) = rhs(end) + c(end)*(200 - K*exp(-r*k*dt)); V = A \ rhs; end
fprintf('Call price at S=100: %.4f\n', V(50));
```

```matlab
s4_p21_black_scholes_fd
```

**Check.** The Black–Scholes formula, and the effect of refining the time step:

```matlab
S = 100; K = 100; r = 0.05; s = 0.2; T = 1; d1 = (log(S/K) + (r + s^2/2)*T)/(s*sqrt(T)); d2 = d1 - s*sqrt(T);
exact = S*normcdf(d1) - K*exp(-r*T)*normcdf(d2)
M = 100; dS = 2; j = (1:M-1)'; Sg = j*dS;
for Nt = [100 400]
  dt = T/Nt; V = max(Sg - K, 0); a = 0.5*dt*(s^2*j.^2 - r*j); b = 1 + dt*(s^2*j.^2 + r); c = 0.5*dt*(s^2*j.^2 + r*j);
  A = spdiags([[-a(2:end); 0], b, [0; -c(1:end-1)]], -1:1, M-1, M-1);
  for k = 1:Nt, rhs = V; rhs(end) = rhs(end) + c(end)*(200 - K*exp(-r*k*dt)); V = A\rhs; end
  fprintf('%d steps: %.4f  (error %.4f)\n', Nt, V(50), V(50) - exact)
end
```

**Discussion.** The finite-difference price 10.4302 is 0.02 below the exact 10.4506. Quadrupling the number of time steps reduces the error only partly, because the remaining error comes from the $S$ grid: the payoff has a kink at the strike, which costs accuracy unless a node sits exactly there (it does here) and the grid is fine near it. Implicit Euler is first order in time; Crank–Nicolson is second order but needs Rannacher smoothing to avoid oscillations from the kink ({{problem:trapezoid}}). For a European call the formula makes all this unnecessary; finite differences matter for American options and exotic payoffs.
:::

:::solution of=duct
**Method.**
:::steps
1. `numgrid('S', 40)` numbers the $38\times38$ interior points of a $40\times40$ grid; `delsq` builds the 5-point Laplacian on them, scaled by $h^2$.
2. Solve $A\mathbf u = h^2\mathbf 1$ with $h = 1/39$.
3. The maximum, at the centre, is the centreline velocity in units of $G a^2/\mu$ (pressure gradient $G$, side $a$, viscosity $\mu$).
:::

**The problem set's program.**

```matlab-file s4_p22_duct_poisson.m
%% Set 4, Problem 22: 2D Duct Poiseuille Flow
clear; clc; N = 40; A = delsq(numgrid('S', N)); h = 1/(N-1);
u = A \ (h^2 * ones(size(A,1), 1));
fprintf('Max centerline velocity: %.6f\n', max(u));
```

```matlab
s4_p22_duct_poisson
```

**Check.** The series solution $u = \tfrac12x(1-x) - \sum_{n\,\mathrm{odd}}\frac{4}{\pi^3n^3}\frac{\sin n\pi x\cosh n\pi(y - \frac12)}{\cosh(n\pi/2)}$ gives the exact centre value $0.0736714$; the 5-point scheme converges to it at second order (the differences between successive grids fall by about 4):

```matlab
u0 = 1/8; for n = 1:2:41, u0 = u0 - 4/(pi^3*n^3)*(-1)^((n-1)/2)/cosh(n*pi/2); end, format long, u0, format short
for N = [20 40 80], A = delsq(numgrid('S', N)); h = 1/(N-1); fprintf('N = %d: %.6f\n', N, max(A\(h^2*ones(size(A,1), 1)))), end
N = 40; G = numgrid('S', N); A = delsq(G); u = A\(ones(size(A,1),1)/(N-1)^2); U = G; U(G > 0) = u(G(G > 0));
contourf(U, 12), axis equal tight, colorbar, title('Duct velocity')
```

**Discussion.** The centre velocity $0.07367$ is about 59% of the value $0.125$ for flow between parallel plates of the same width, because the side walls slow the flow too. The flow rate, $\iint u = 0.0351$, is what engineers need (it defines the friction factor $f\cdot Re = 56.9$ for a square duct). The same Poisson problem describes the torsion of a square beam (Prandtl's stress function) and the deflection of a loaded membrane.
:::

:::solution of=helmholtz
**Method.**
:::steps
1. Discretize $-u''$ by $\frac1{h^2}\mathrm{tridiag}(-1, 2, -1)$ and subtract $k^2I$.
2. The matrix is symmetric but indefinite: its eigenvalues $\frac4{h^2}\sin^2\frac{j\pi h}2 - k^2$ are negative for $j\pi < k$ (here $j = 1, 2, 3$).
3. Sparse Gaussian elimination solves it directly.
:::

**The problem set's program.**

```matlab-file s4_p23_helmholtz_1d.m
%% Set 4, Problem 23: 1D Helmholtz Equation
clear; clc; N = 100; h = 1/(N+1); x = (1:N)'*h; k = 10; e = ones(N,1);
A = spdiags([-e, 2*e, -e], -1:1, N, N)/h^2 - k^2*speye(N);
u = A \ sin(pi*x); u_ex = sin(pi*x) / (pi^2 - k^2);
fprintf('Max error: %.3e\n', max(abs(u - u_ex)));
```

```matlab
s4_p23_helmholtz_1d
```

**Check.** The error of $10^{-7}$ is small because $\sin\pi x$ is an exact eigenvector of the discrete operator; only the eigenvalue is perturbed. Near a resonance the solution and its error blow up:

```matlab
N = 100; h = 1/(N+1); x = (1:N)'*h; e = ones(N,1); L = spdiags([-e 2*e -e], -1:1, N, N)/h^2;
for k = [10 3 pi 3.14]
  u = (L - k^2*speye(N))\sin(pi*x); fprintf('k = %.4f: max|u| = %.3e\n', k, max(abs(u)))
end
```

**Discussion.** When $k^2$ approaches an eigenvalue of $-d^2/dx^2$ ($k = \pi, 2\pi, \dots$), the problem becomes nearly singular, and the forcing $\sin\pi x$ resonates with the first mode. For large $k$ in two and three dimensions, Helmholtz problems are among the hardest in numerical analysis: the grid must resolve the wavelength with many points per wave, and the *pollution* effect demands even more as $k$ grows, while iterative solvers struggle with the indefinite matrix.
:::

:::solution of=dstpoisson
**Method.**
:::steps
1. The discrete Laplacian has eigenvectors $\mathbf s_k = \sqrt{2h}\,(\sin jk\pi h)_j$ and eigenvalues $\lambda_k = \frac4{h^2}\sin^2\frac{k\pi h}2$.
2. The matrix $S$ of eigenvectors is symmetric and orthogonal, $S^{-1} = S$.
3. So $\mathbf u = S\,\Lambda^{-1}S\,\mathbf f$: transform, divide, transform back.
:::

**The problem set's program.**

```matlab-file s4_p24_dst_poisson.m
%% Set 4, Problem 24: 1D Eigenbasis Poisson Solver
clear; clc; N = 32; h = 1/(N+1); j = (1:N)'; x = j*h;
S = sqrt(2*h)*sin(j*j'*pi*h); lam = (4/h^2)*sin(j*pi*h/2).^2;
f = sin(pi*x); u = S * ((S*f) ./ lam);
fprintf('Max error: %.3e\n', max(abs(u - sin(pi*x)/pi^2)));
```

```matlab
s4_p24_dst_poisson
```

**Check.** $S$ is orthogonal and the result agrees with a direct solve; the error against the exact $\sin\pi x/\pi^2$ is the discretization error, which falls by 4 when $h$ halves:

```matlab
N = 32; h = 1/(N+1); j = (1:N)'; S = sqrt(2*h)*sin(j*j'*pi*h); norm(S*S - eye(N))
e = ones(N,1); L = spdiags([-e 2*e -e], -1:1, N, N)/h^2; x = j*h; lam = (4/h^2)*sin(j*pi*h/2).^2;
norm(L\sin(pi*x) - S*((S*sin(pi*x))./lam))
for N = [32 64 128], h = 1/(N+1); j = (1:N)'; x = j*h; S = sqrt(2*h)*sin(j*j'*pi*h); lam = (4/h^2)*sin(j*pi*h/2).^2; fprintf('N = %3d: %.2e\n', N, max(abs(S*((S*sin(pi*x))./lam) - sin(pi*x)/pi^2))), end
```

**Discussion.** The program forms $S$ explicitly, $O(N^2)$ work; with a fast sine transform (an FFT of length $2N + 2$) the solve costs $O(N\log N)$, and in two or three dimensions it is applied along each direction: the classic fast Poisson solver. Unlike the periodic FFT solver ({{problem:fftpoisson}}), the result is only second-order accurate, because the operator being inverted exactly is the finite-difference one; the transform solves the discrete equations fast, it does not make them spectral.
:::

:::solution of=richardson
**Method.**
:::steps
1. If $D(h) = f'' + Ch^p + \dots$, then $D(h) - D(h/2) \approx Ch^p(1 - 2^{-p})$ and $D(h/2) - D(h/4) \approx Ch^p2^{-p}(1 - 2^{-p})$.
2. Their ratio is $2^p$, so $p \approx \log_2\frac{D(h) - D(h/2)}{D(h/2) - D(h/4)}$, without knowing the exact value.
3. Then Richardson extrapolation $D(h/2) + \frac{D(h/2) - D(h)}{2^p - 1}$ cancels the leading error term.
:::

**The problem set's program.**

```matlab-file s4_p25_richardson_order.m
%% Set 4, Problem 25: Observed Order via Three Grids
clear; clc; f = @(x) exp(x); x0 = 1;
d2 = @(h) (f(x0+h) - 2*f(x0) + f(x0-h)) / h^2;
h = 0.2; p = log2(abs(d2(h)-d2(h/2)) / abs(d2(h/2)-d2(h/4)));
fprintf('Observed convergence order: %.4f\n', p);
```

```matlab
s4_p25_richardson_order
```

**Check.** The leading error of the central second difference is $\tfrac1{12}h^2f^{(4)}$, so $p = 2$. Extrapolation, and what happens for very small $h$:

```matlab
f = @(x) exp(x); d2 = @(h) (f(1 + h) - 2*f(1) + f(1 - h))./h.^2;
R = d2(0.1) + (d2(0.1) - d2(0.2))/3; [d2(0.1) - exp(1), R - exp(1)]
h = 10.^-(1:8); abs(d2(h) - exp(1))
```

**Discussion.** The observed order 2.0018 confirms the theory; the small excess comes from the next term, $O(h^4)$. One Richardson step raises the accuracy from $2\times10^{-3}$ to $3\times10^{-6}$, and repeating it is Romberg integration ({{problem:romberg}}). For very small $h$ rounding takes over: the second difference loses about $\varepsilon/h^2$, so the best $h$ is about $\varepsilon^{1/4} \approx 10^{-4}$ (error $4\times10^{-8}$); at $h = 10^{-7}$ the error is $0.08$, and at $10^{-8}$ the computed second difference is 0. Observed-order studies on three grids are the standard verification of PDE codes (Roache's grid convergence index).
:::
