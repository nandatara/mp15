# Solutions: Finite Elements and Spectral Collocation

:::solution of=fem1d
**Method.**
:::steps
1. Weak form: find $u$ with $\int u'v' = \int v$ for all test functions $v$ vanishing at the ends.
2. With hat functions $\phi_i$ on a uniform mesh, the stiffness matrix $K_{ij} = \int\phi_i'\phi_j'$ is $\frac1h\mathrm{tridiag}(-1, 2, -1)$ and the load vector $F_i = \int\phi_i = h$.
3. Solve $K\mathbf u = \mathbf F$.
:::

**The problem set's program.**

```matlab-file s4_p05_fem_1d.m
%% Set 4, Problem 5: 1D Finite Element Method
clear; clc;
N = 20; h = 1/(N+1); x = (1:N)'*h; e = ones(N,1);
K = spdiags([-e, 2*e, -e], -1:1, N, N) / h; F = h * ones(N, 1);
u = K \ F; u_ex = 0.5*x.*(1-x);
fprintf('Max nodal error: %.3e\n', max(abs(u - u_ex)));
```

```matlab
s4_p05_fem_1d
```

**Check.** The nodal values are exact to rounding, although the method is only second order between the nodes:

```matlab
N = 20; h = 1/(N+1); x = (1:N)'*h; e = ones(N,1); u = (spdiags([-e 2*e -e], -1:1, N, N)/h)\(h*ones(N,1));
xm = (x(1:end-1) + x(2:end))/2; um = (u(1:end-1) + u(2:end))/2;
max(abs(um - 0.5*xm.*(1 - xm)))
h^2/8
```

**Discussion.** In one dimension, linear finite elements are exact at the nodes for $-u'' = f$ (*nodal superconvergence*): the Green's function of the problem is itself piecewise linear with a kink at a node, so it lies in the finite element space. Between the nodes the error is that of linear interpolation, $\tfrac18h^2\max|u''| = h^2/8$, attained at the midpoints. Here FEM and the finite-difference scheme coincide (divide by $h$); they differ for variable coefficients, non-uniform meshes and higher-order elements.
:::

:::solution of=chebdiff
**Method.**
:::steps
1. Interpolate the data at the Chebyshev points by a polynomial of degree $N$ and differentiate it: the map from values to derivative values is a matrix $D_N$.
2. Off the diagonal $D_{ij} = \frac{c_i}{c_j}\frac{(-1)^{i+j}}{x_i - x_j}$ with $c_0 = c_N = 2$, else 1. Trefethen's `cheb` builds it with `repmat`.
3. Set the diagonal so that each row sums to zero (the derivative of a constant is zero), which is more accurate than the explicit formula.
:::

**The problem set's program.**

```matlab-file s4_p06_cheb_diff.m
%% Set 4, Problem 6: Chebyshev Differentiation Matrix
clear; clc;
N = 24; x = cos(pi*(0:N)/N)'; c = [2; ones(N-1,1); 2].*(-1).^(0:N)';
X = repmat(x,1,N+1); dX = X - X';
D = (c*(1./c)')./(dX + eye(N+1)); D = D - diag(sum(D,2));
u = exp(x).*sin(5*x); ux = exp(x).*(sin(5*x)+5*cos(5*x));
fprintf('Max spectral derivative error: %.3e\n', max(abs(D*u - ux)));
```

```matlab
s4_p06_cheb_diff
```

**Check.** The error falls exponentially with $N$ until rounding takes over:

```matlab
for N = 4:4:32
  x = cos(pi*(0:N)/N)'; c = [2; ones(N-1,1); 2].*(-1).^(0:N)'; X = repmat(x, 1, N+1);
  Dm = (c*(1./c)')./(X - X' + eye(N+1)); Dm = Dm - diag(sum(Dm, 2));
  fprintf('N = %2d: %.1e\n', N, max(abs(Dm*(exp(x).*sin(5*x)) - exp(x).*(sin(5*x) + 5*cos(5*x)))))
end
```

**Discussion.** For an analytic function, spectral differentiation converges geometrically, $O(\rho^{-N})$, compared with $O(h^2)$ for finite differences: 24 points give 13 digits. The price is a dense matrix whose norm grows like $N^2$, so rounding errors grow too and the error levels off near $10^{-13}$ instead of $10^{-16}$. The Chebyshev points cluster near the ends like $1/N^2$; equally spaced points would suffer from the Runge phenomenon.
:::

:::solution of=chebbvp
**Method.**
:::steps
1. Square the differentiation matrix: $D_N^2$ approximates $d^2/dx^2$.
2. Impose the boundary conditions by deleting the first and last rows and columns (the values there are zero) and solve the $(N-1)\times(N-1)$ system.
3. Put back the zero boundary values.
:::

**The problem set's program.**

```matlab-file s4_p07_cheb_bvp.m
%% Set 4, Problem 7: Chebyshev Collocation BVP
clear; clc;
N = 16; x = cos(pi*(0:N)/N)'; c = [2; ones(N-1,1); 2].*(-1).^(0:N)';
X = repmat(x,1,N+1); dX = X - X';
D = (c*(1./c)')./(dX + eye(N+1)); D = D - diag(sum(D,2)); D2 = D^2;
u = zeros(N+1,1); u(2:N) = D2(2:N, 2:N) \ exp(4*x(2:N));
u_ex = (exp(4*x) - x*sinh(4) - cosh(4)) / 16;
fprintf('Max error: %.3e\n', max(abs(u - u_ex)));
```

```matlab
s4_p07_cheb_bvp
```

**Check.** The error against $N$:

```matlab
for N = [8 12 16 20 24]
  x = cos(pi*(0:N)/N)'; c = [2; ones(N-1,1); 2].*(-1).^(0:N)'; X = repmat(x, 1, N+1);
  Dm = (c*(1./c)')./(X - X' + eye(N+1)); Dm = Dm - diag(sum(Dm, 2)); D2 = Dm^2;
  u = zeros(N+1, 1); u(2:N) = D2(2:N, 2:N)\exp(4*x(2:N));
  fprintf('N = %2d: %.1e\n', N, max(abs(u - (exp(4*x) - x*sinh(4) - cosh(4))/16)))
end
```

**Discussion.** This is Program 13 of Trefethen's *Spectral Methods in MATLAB*. With $N = 16$ the error is $2\times10^{-11}$, and $N = 20$ reaches $3\times10^{-15}$; beyond that, rounding errors in $D_N^2$, whose norm grows like $N^4$, make the error grow again slowly. A second-order finite-difference method would need about $10^5$ points for the same accuracy. Spectral collocation is the method of choice for smooth solutions on simple domains; Chebfun automates it.
:::
