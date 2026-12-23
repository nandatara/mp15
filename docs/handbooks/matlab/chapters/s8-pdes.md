# Solutions: Partial Differential Equations

:::solution of=burgers
**Method.**
:::steps
1. Take $N = 64$ points on the periodic interval $[0, 2\pi)$, spacing $h = 2\pi/N$, the initial profile $u(x, 0) = \sin x + 0.5$ and viscosity $\nu = 0.02$.
2. The *method of lines* discretizes only $x$, leaving a system of $N$ ordinary differential equations in $t$. With `circshift` for the periodic neighbours, $u_{xx} \approx (u_{i+1} - 2u_i + u_{i-1})/h^2$.
3. Write $uu_x = (u^2/2)_x$ and difference the *flux* $F = u^2/2$, so that the scheme conserves $\int u\,dx$ exactly. Central: $(F_{i+1} - F_{i-1})/2h$. Upwind: $(F_{i+1/2} - F_{i-1/2})/h$ with the Engquist–Osher flux $F_{i+1/2} = \tfrac12\max(u_i, 0)^2 + \tfrac12\min(u_{i+1}, 0)^2$, which takes information from the side the wave comes from, whatever the sign of $u$.
4. The viscous term makes the system stiff ($\nu/h^2$ large), so integrate to $t = 3$ with `ode15s`.
5. Compare the two solutions with a reference computed by central differences on $N = 512$ points.
:::

```matlab-file burgersrhs.m
function du = burgersrhs(t, u, h, nu, scheme)
% BURGERSRHS  the method-of-lines right side of u_t + u u_x = nu u_xx on a periodic grid.
up = circshift(u, -1); um = circshift(u, 1);
if strcmp(scheme, 'central')
  Fx = (up.^2 - um.^2)/(4*h);
else
  flux = @(a, b) max(a, 0).^2/2 + min(b, 0).^2/2;     % Engquist-Osher flux between a (left) and b (right)
  Fx = (flux(u, up) - flux(um, u))/h;
end
du = -Fx + nu*(up - 2*u + um)/h^2;
end
```

```matlab
nu = 0.02; T = 3;
sols = {};
for N = [64 512]
  h = 2*pi/N; x = (0:N-1)'*h;
  [t, U] = ode15s(@(t, u) burgersrhs(t, u, h, nu, 'central'), [0 T], sin(x) + 0.5);
  sols{end + 1} = {x, U(end, :)'};
end
N = 64; h = 2*pi/N; x = (0:N-1)'*h;
[t, Uup] = ode15s(@(t, u) burgersrhs(t, u, h, nu, 'upwind'), [0 T], sin(x) + 0.5);
xr = sols{2}{1}; ur = sols{2}{2}; uc = sols{1}{2}; uu = Uup(end, :)';
ref = ur(1:8:end);                                 % the fine solution at the coarse points
fprintf('max error: central %.3f   upwind %.3f;   cell Peclet number max|u|h/nu = %.1f\n', max(abs(uc - ref)), max(abs(uu - ref)), 1.5*h/nu)
fprintf('mean of u (conserved): %.10f  %.10f  %.10f\n', mean(uc), mean(uu), mean(ur))
plot(xr, ur, 'k', x, uc, 'o-', x, uu, 's-'), grid on
legend('N = 512', 'central, N = 64', 'upwind, N = 64'), xlabel('x'), title('u(x, 3)')
```

**Discussion.** The nonlinear term steepens the profile into a front whose width is set by $\nu$. When the
grid cannot resolve the front (the cell Péclet number $|u|h/\nu$ is above 2), central differences produce
wiggles on either side of it, while upwinding stays smooth but adds numerical viscosity of size
$|u|h/2$, which smears the front. Both conserve the mean of $u$ exactly, as the equation does, because the
flux differences telescope when summed round the periodic grid. (Differencing $u\,u_x$ directly does not,
and with central differences it can even blow up.) `ode15s` is the right integrator: an explicit method would need steps
below $h^2/(2\nu)$ for stability alone; Calculator+'s `ode15s` computes the Jacobian by finite differences,
one evaluation per unknown.
:::

:::solution of=lshape
**Method.**
:::steps
1. `G = numgrid('L', n)` numbers the interior points of an L-shaped region on an $n\times n$ grid of the square $[-1, 1]^2$ (the lower-left quadrant removed); spacing $h = 2/(n - 1)$.
2. `delsq(G)` is the five-point discrete Laplacian on those points, so `delsq(G)/h^2` approximates $-\nabla^2$ with Dirichlet conditions.
3. `eigs(A, k, 'sm')` finds the $k$ eigenvalues of smallest magnitude by inverse subspace iteration, without computing all of them.
4. To draw an eigenfunction, put its values back into the grid: `U(G > 0) = V(:, 1)`.
:::

```matlab
for n = [21 41 61]
  G = numgrid('L', n); h = 2/(n - 1); A = delsq(G)/h^2;
  d = eigs(A, 3, 'sm');
  fprintf('n = %2d (%4d unknowns): %.5f  %.5f  %.5f\n', n, size(A, 1), d)
end
```

The first eigenfunction, the shape in the MathWorks logo:

```matlab
G = numgrid('L', 41); h = 2/40; A = delsq(G)/h^2;
[V, D] = eigs(A, 1, 'sm');
U = zeros(size(G)); U(G > 0) = V(:, 1)/max(abs(V(:, 1)));
xg = linspace(-1, 1, 41);
surf(xg, xg, U), shading interp, view(-37.5, 30), title('first eigenfunction on the L-shaped region')
```

**Discussion.** The accurate eigenvalues, known since Fox, Henrici and Moler (1967), are $9.6397238$,
$15.1972519$ and $19.7392088$ (exactly $2\pi^2$, whose eigenfunction is a mode of the unit square).
The finite differences converge towards them, but slowly for the first:
its eigenfunction has a singularity at the re-entrant corner, $u \sim r^{2/3}\sin(2\theta/3)$, so its error
falls much more slowly than $h^2$ (the asymptotic rate is $h^{4/3}$, and on these grids it has not yet
reached even that). The third eigenfunction vanishes on the lines through the corner and has no
singularity, so its error falls by four each time $h$ halves, the full $O(h^2)$ rate. Fox, Henrici and Moler's method of
particular solutions, which builds the corner singularity into the basis, gets ten digits from a handful of
terms; Moler later made the first eigenfunction MATLAB's logo.
:::

:::solution of=kdv
**Method.**
:::steps
1. On a periodic domain of length $L = 40$ with $N = 256$ points, the FFT turns derivatives into multiplications: $\widehat{u_x} = ik\hat u$, $\widehat{u_{xxx}} = -ik^3\hat u$, with wavenumbers $k = \frac{2\pi}{L}(0, 1, \dots, \frac N2 - 1, 0, -\frac N2 + 1, \dots, -1)$.
2. In Fourier space $\hat u_t = ik^3\hat u - 3ik\,\widehat{u^2}$. The linear term is stiff ($k^3$ reaches 8000), so substitute $\hat v = e^{-ik^3t}\hat u$: then $\hat v_t = -3ik\,e^{-ik^3t}\,\widehat{u^2}$, which is not stiff. This is the *integrating factor*.
3. Take two solitons $u = \frac c2\,\mathrm{sech}^2\big(\frac{\sqrt c}{2}(x - x_0)\big)$ with speeds $c = 4$ at $x_0 = -10$ and $c = 1$ at $x_0 = 0$, and integrate with RK4 to $t = 8$.
4. Monitor the conserved quantities $\int u\,dx$ and $\int u^2\,dx$.
:::

```matlab-file kdvrhs.m
function dv = kdvrhs(t, v, k)
% KDVRHS  the integrating-factor form of the KdV equation in Fourier space.
E = exp(1i*k.^3*t);
u = real(ifft(E.*v));
dv = -3i*k.*exp(-1i*k.^3*t).*fft(u.^2);
end
```

```matlab
L = 40; N = 256; x = (0:N-1)'*L/N - L/2;
k = 2*pi/L*[0:N/2-1, 0, -N/2+1:-1]';
sol = @(c, x0) c/2*sech(sqrt(c)/2*(x - x0)).^2;
u = sol(4, -10) + sol(1, 0);
v = fft(u); dt = 0.004; nsteps = 2000; snaps = u; ts = 0;
mass0 = sum(u)*L/N; mom0 = sum(u.^2)*L/N;
for n = 1:nsteps
  t = (n - 1)*dt;
  a = dt*kdvrhs(t, v, k);          b = dt*kdvrhs(t + dt/2, v + a/2, k);
  c = dt*kdvrhs(t + dt/2, v + b/2, k); d = dt*kdvrhs(t + dt, v + c, k);
  v = v + (a + 2*b + 2*c + d)/6;
  if mod(n, 100) == 0, snaps(:, end + 1) = real(ifft(exp(1i*k.^3*n*dt).*v)); ts(end + 1) = n*dt; end
end
u = snaps(:, end);
fprintf('t = %.0f: mass drift %.1e, momentum drift %.1e, tallest peak %.4f at x = %.2f\n', ts(end), sum(u)*L/N - mass0, sum(u.^2)*L/N - mom0, max(u), x(u == max(u)))
waterfall(x, ts, snaps'), view(-15, 55), xlabel('x'), ylabel('t'), title('two KdV solitons colliding')
```

**Discussion.** The tall soliton (speed 4) overtakes the short one (speed 1) at about $t = 3.3$; during the
collision the two merge into a single lower hump, and afterwards both emerge with their original shapes
and speeds, the taller one shifted forward and the shorter one backward. This particle-like behaviour,
found numerically by Zabusky and Kruskal in 1965 (who named the waves *solitons*), led to the inverse
scattering transform and the discovery that KdV has infinitely many conserved quantities. Of the two
monitored here, the mass is conserved to rounding and the momentum to five digits. The interaction also
leaves a trace you can measure: alone, the tall soliton would be at $-10 + 4\times8 = 22$, which on the
periodic domain is $-18$; it is found at $-16.9$, shifted forward by about one unit. Spectral differentiation is exact for the resolved modes, so
the only errors are time stepping and the tiny mass left near the cut-off wavenumber; without the
integrating factor, RK4 would need steps a thousand times smaller.
:::
