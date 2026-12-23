# Solutions: Approximation and Interpolation

:::solution of=chebyshev
**Method.**
:::steps
1. Nodes: equispaced $x_j = -1 + 2j/n$, and Chebyshev extreme points $x_j = \cos(j\pi/n)$, $j = 0, \dots, n$.
2. Barycentric weights: for equispaced points $w_j = (-1)^j\binom{n}{j}$; for Chebyshev points $w_j = (-1)^j$, halved at both ends.
3. The barycentric formula $p(x) = \dfrac{\sum_j w_j f_j/(x - x_j)}{\sum_j w_j/(x - x_j)}$ evaluates the interpolant stably; where $x$ equals a node, $p(x) = f_j$.
4. Measure the maximum error on 2001 points.
:::

```matlab-file bary.m
function p = bary(xj, fj, wj, x)
% BARY  evaluate the polynomial interpolant with nodes xj, values fj, weights wj at x.
num = zeros(size(x)); den = num; exact = zeros(size(x));
for j = 1:numel(xj)
  d = x - xj(j);
  exact(d == 0) = j;
  t = wj(j)./d; num = num + t*fj(j); den = den + t;
end
p = num./den;
p(exact > 0) = fj(exact(exact > 0));
end
```

```matlab
f = @(x) 1./(1 + 25*x.^2); x = linspace(-1, 1, 2001);
for n = [10 20 40]
  j = 0:n;
  xe = -1 + 2*j/n;  we = (-1).^j .* arrayfun(@(k) nchoosek(n, k), j);
  xc = cos(j*pi/n); wc = (-1).^j; wc([1 end]) = wc([1 end])/2;
  ee = max(abs(bary(xe, f(xe), we, x) - f(x)));
  ec = max(abs(bary(xc, f(xc), wc, x) - f(x)));
  fprintf('n = %2d: equispaced %.2e   Chebyshev %.2e\n', n, ee, ec)
end
n = 20; j = 0:n; xe = -1 + 2*j/n; we = (-1).^j .* arrayfun(@(k) nchoosek(n, k), j);
xc = cos(j*pi/n); wc = (-1).^j; wc([1 end]) = wc([1 end])/2;
plot(x, f(x), 'k', x, bary(xe, f(xe), we, x), x, bary(xc, f(xc), wc, x)), ylim([-1 2]), grid on
legend('f', 'equispaced, n = 20', 'Chebyshev, n = 20')
```

**Discussion.** With equispaced points the interpolants of Runge's function diverge near the ends of the
interval: the error grows like $2^n$, because the Lebesgue constant of equispaced points does. Chebyshev
points cluster near the ends, their Lebesgue constant grows only like $\frac{2}{\pi}\log n$, and the error
falls geometrically, at the rate set by the poles of $f$ at $\pm i/5$: about $(1.22)^{-n}$. The barycentric
formula is the right way to evaluate the interpolant: $O(n)$ work per point and backward stable, whereas
solving a Vandermonde system for monomial coefficients is hopelessly ill-conditioned for large $n$.
:::

:::solution of=clamped
**Method.**
:::steps
1. On $n$ intervals of width $h = \pi/n$, the spline's second derivatives $M_i$ at the knots satisfy the tridiagonal system $M_{i-1} + 4M_i + M_{i+1} = \frac{6}{h^2}(y_{i+1} - 2y_i + y_{i-1})$ inside.
2. The clamped ends $S'(0) = s_0$, $S'(\pi) = s_n$ give $2M_0 + M_1 = \frac6h\big(\frac{y_1 - y_0}{h} - s_0\big)$ and $M_{n-1} + 2M_n = \frac6h\big(s_n - \frac{y_n - y_{n-1}}{h}\big)$.
3. Build the matrix with `spdiags`, solve with `\`, and evaluate the cubic on each interval.
4. Halve $h$ repeatedly; the ratio of successive errors should approach $2^4 = 16$.
:::

```matlab-file clampedspline.m
function S = clampedspline(xk, y, s0, sn, x)
% CLAMPEDSPLINE  the cubic spline through (xk, y) with end slopes s0, sn, evaluated at x (uniform knots).
n = numel(xk) - 1; h = xk(2) - xk(1); e = ones(n + 1, 1);
T = spdiags([e 4*e e], -1:1, n + 1, n + 1); T(1, 1) = 2; T(end, end) = 2;
r = zeros(n + 1, 1);
r(2:n) = 6/h^2*(y(3:end) - 2*y(2:end-1) + y(1:end-2));
r(1) = 6/h*((y(2) - y(1))/h - s0); r(end) = 6/h*(sn - (y(end) - y(end-1))/h);
M = T\r;
i = min(n, max(1, floor((x - xk(1))/h) + 1));       % the interval of each x
a = xk(i + 1) - x; b = x - xk(i);
S = (M(i)'.*a.^3 + M(i + 1)'.*b.^3)/(6*h) + (y(i)/h - M(i)'*h/6).*a + (y(i + 1)/h - M(i + 1)'*h/6).*b;
end
```

```matlab
x = linspace(0, pi, 5001); err = [];
for n = [4 8 16 32 64 128]
  xk = linspace(0, pi, n + 1);
  err(end + 1) = max(abs(clampedspline(xk, sin(xk), 1, -1, x) - sin(x)));
end
fprintf('%4d   %.3e   %6.2f\n', [[4 8 16 32 64 128]; err; NaN err(1:end-1)./err(2:end)])
```

**Discussion.** The ratios approach 16: halving $h$ divides the error by $2^4$, the $O(h^4)$ of the
classical bound $\|f - S\|_\infty \le \frac{5}{384}h^4\|f^{(4)}\|_\infty$. With the end slopes exact, nothing
spoils the order. With *natural* end conditions ($M_0 = M_n = 0$) the spline would be only $O(h^2)$ near the
ends unless $f'' = 0$ there, as it happens to be for $\sin x$ at $0$ and $\pi$. The system is strictly
diagonally dominant, so no pivoting is needed and `\` solves it in $O(n)$ operations.
:::

:::solution of=remez
**Method.**
:::steps
1. Start from the Chebyshev reference of $n + 2 = 5$ points, $x_i = -\cos(i\pi/4)$.
2. Solve the linear system $p(x_i) + (-1)^iE = e^{x_i}$, $i = 0, \dots, 4$, for the four coefficients of $p$ and the levelled error $E$.
3. Find the extrema of the error $e(x) = e^x - p(x)$ on a fine grid, one in each interval between sign changes (the ends included), and make them the new reference.
4. Repeat until the extremal errors are equal to $|E|$ to many digits.
:::

```matlab
f = @(x) exp(x); n = 3;
xr = -cos((0:n+1)*pi/(n+1));
xx = linspace(-1, 1, 20001);
for it = 1:8
  M = [xr'.^(0:n), (-1).^(0:n+1)'];
  c = M\f(xr');  E = c(end); p = flipud(c(1:n+1))';
  e = f(xx) - polyval(p, xx);
  s = sign(e); cut = [0 find(s(1:end-1) ~= s(2:end)) numel(xx)];
  for k = 1:numel(cut)-1
    seg = cut(k)+1:cut(k+1); [~, m] = max(abs(e(seg))); xr(k) = xx(seg(m));
  end
  fprintf('step %d: |E| = %.10f   max|e| = %.10f\n', it, abs(E), max(abs(e)))
  if max(abs(e)) - abs(E) < 1e-12, break, end
end
p
plot(xx, e), grid on, title('the error of the minimax cubic')
```

**Check.** Chebyshev interpolation, the truncated Chebyshev series and the Taylor polynomial are all close but
worse:

```matlab
xc = cos((2*(0:3)+1)*pi/8); pc = polyfit(xc, f(xc), 3);
fprintf('Taylor %.2e   Chebyshev interpolation %.2e   minimax %.2e\n', max(abs(f(xx) - polyval([1/6 1/2 1 1], xx))), max(abs(f(xx) - polyval(pc, xx))), abs(E))
```

**Discussion.** By Chebyshev's equioscillation theorem the best uniform approximation of degree $n$ is
characterized by an error curve that reaches its maximum $n + 2$ times with alternating signs. Remez's
algorithm enforces equioscillation on a reference and then moves the reference to the actual extrema; it
converges quadratically, and two or three steps suffice here. Interpolation at Chebyshev points is within a
small factor of the best, which is why it is used in practice; the minimax polynomial matters when every bit
counts, as in the libraries that compute `exp` itself.
:::
