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

**The problem set's program.** The same barycentric formula, evaluated point by point in a local function, for $n = 20$.

```matlab-file p13_chebyshev_barycentric.m
%% Problem 13: Chebyshev vs. Equispaced Barycentric Interpolation
clear; clc; close all;

f = @(x) 1 ./ (1 + 25 * x.^2);
xx = linspace(-1, 1, 500);
n = 20;

% Equispaced nodes
x_eq = linspace(-1, 1, n+1);
w_eq = arrayfun(@(j) (-1)^j * nchoosek(n, j), 0:n);

% Chebyshev extrema nodes
j = 0:n;
x_ch = cos(j * pi / n);
w_ch = (-1).^j; w_ch(1) = 0.5; w_ch(end) = 0.5 * (-1)^n;

y_eq = barycentric_eval(x_eq, f(x_eq), w_eq, xx);
y_ch = barycentric_eval(x_ch, f(x_ch), w_ch, xx);

figure('Name', 'Runge Phenomenon');
plot(xx, f(xx), 'k-', 'LineWidth', 2); hold on;
plot(xx, y_eq, 'r--', 'LineWidth', 1.2);
plot(xx, y_ch, 'b-', 'LineWidth', 1.2);
ylim([-0.5, 1.5]); grid on;
legend('Exact f(x)', 'Equispaced (n=20)', 'Chebyshev (n=20)');
title('Runge''s Function: Barycentric Interpolation');

function yy = barycentric_eval(x, y, w, xx)
    yy = zeros(size(xx));
    for i = 1:length(xx)
        diff = xx(i) - x;
        idx = find(abs(diff) < 1e-14, 1);
        if ~isempty(idx)
            yy(i) = y(idx);
        else
            terms = w ./ diff;
            yy(i) = sum(terms .* y) / sum(terms);
        end
    end
end
```

```matlab
p13_chebyshev_barycentric
```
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

**The problem set's program.** It uses MATLAB's `spline`, which gives the clamped spline when $y$ has two extra values, the end slopes: `spline(x, [s0 y sn], xx)`. The printed orders confirm $O(h^4)$.

```matlab-file p14_clamped_spline.m
%% Problem 14: Clamped Cubic Spline Convergence
clear; clc;

f = @(x) sin(x); df = @(x) cos(x);
ns = [10, 20, 40, 80];
errs = zeros(size(ns));
xx = linspace(0, pi, 1000);

for idx = 1:length(ns)
    n = ns(idx);
    x = linspace(0, pi, n+1);
    y = f(x);
    % MATLAB spline uses clamped BCs when end slopes are prepended/appended
    yy = spline(x, [df(0), y, df(pi)], xx);
    errs(idx) = max(abs(yy - f(xx)));
end

fprintf('n\tMax Error\tOrder\n');
for idx = 1:length(ns)
    if idx == 1
        fprintf('%d\t%.3e\t  -\n', ns(idx), errs(idx));
    else
        ord = log2(errs(idx-1) / errs(idx));
        fprintf('%d\t%.3e\t%.2f\n', ns(idx), errs(idx), ord);
    end
end
```

```matlab
p14_clamped_spline
```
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

**The problem set's program.** It exchanges a single point per step (the point of largest error replaces the nearest reference point), the simplest form of the algorithm. It reaches the same minimax error, $5.528\times10^{-3}$, after four steps.

```matlab-file p15_remez_exchange.m
%% Problem 15: Remez Exchange Algorithm for exp(x) on [-1, 1]
clear; clc;

f = @(x) exp(x);
n = 3;
% Initial reference set: Chebyshev extrema
x_ref = -cos((0:n+1)' * pi / (n+1));
xx = linspace(-1, 1, 2000)';

for iter = 1:10
    V = zeros(n+2, n+2);
    for j = 0:n
        V(:, j+1) = x_ref.^j;
    end
    V(:, n+2) = (-1).^(0:n+1)';
    sol = V \ f(x_ref);
    c = sol(1:n+1);
    E = sol(n+2);
    p = polyval(flipud(c), xx);
    err = f(xx) - p;
    [~, max_idx] = max(abs(err));
    fprintf('Iter %d: |E| = %.8e, max|f-p| = %.8e\n', iter, abs(E), abs(err(max_idx)));
    % Replace closest sign-matching point
    [~, r_idx] = min(abs(x_ref - xx(max_idx)));
    x_ref(r_idx) = xx(max_idx);
    x_ref = sort(x_ref);
end
```

```matlab
p15_remez_exchange
```
:::

<!-- phase 11o problems -->

:::solution of=periodicspline
**Method.**
:::steps
1. With nodes $\theta_i$, spacing $h$ and second derivatives $M_i$, continuity of the slope at node $i$ gives $hM_{i-1} + 4hM_i + hM_{i+1} = 6(y_{i+1} - 2y_i + y_{i-1})/h$.
2. Periodicity identifies node $n+1$ with node 1, so the indices wrap around: the matrix is circulant, with corner entries.
3. Evaluate the spline and its slope on each interval from the $M_i$.
:::

**Program.**

```matlab-file periodic_spline.m
%% A periodic cubic spline for a cam
th = (0:30:360)'; lift = [0 0.5 1.4 2.6 3.6 4.2 4.4 4.2 3.6 2.6 1.4 0.5 0]';
n = numel(th) - 1; h = 30; y = lift(1:n);      % lift(n+1) = lift(1)
A = zeros(n); b = zeros(n,1);                  % cyclic system for the second derivatives M
for i = 1:n
    im = mod(i-2, n) + 1; ip = mod(i, n) + 1;
    A(i, [im i ip]) = [h 4*h h];
    b(i) = 6*(y(ip) - 2*y(i) + y(im))/h;
end
M = A\b; M = [M; M(1)];
S  = @(i,t) M(i)*(h-t).^3/(6*h) + M(i+1)*t.^3/(6*h) + (lift(i) - M(i)*h^2/6)*(h-t)/h + (lift(i+1) - M(i+1)*h^2/6)*t/h;
dS = @(i,t) -M(i)*(h-t).^2/(2*h) + M(i+1)*t.^2/(2*h) + (lift(i+1) - lift(i))/h - (M(i+1) - M(i))*h/6;
fprintf('slope at 0: %.6f   slope at 360: %.6f\n', dS(1,0), dS(n,h));
fprintf('S'''' at 0: %.6f   S'''' at 360: %.6f\n', M(1), M(end));
tt = []; ss = [];
for i = 1:n, t = linspace(0, h, 16); tt = [tt th(i)+t]; ss = [ss S(i,t)]; end
plot(tt, ss, th, lift, 'o'); title('Periodic spline through the cam table');
```

```matlab
periodic_spline
```

**Check.** The spline matches the table and its slope and curvature agree at $0°$ and $360°$. The same circulant system, as a check, solved with the FFT — the eigenvalues of a circulant matrix are the DFT of its first column:

```matlab
lift = [0 0.5 1.4 2.6 3.6 4.2 4.4 4.2 3.6 2.6 1.4 0.5]'; h = 30; n = 12;
r = 6*(circshift(lift,-1) - 2*lift + circshift(lift,1))/h;
c = zeros(n,1); c([1 2 n]) = [4*h h h];
M = real(ifft(fft(r)./fft(c))); M(1)
```

**Discussion.** A cam profile is periodic by nature, so the natural ($M = 0$) or not-a-knot end conditions of `spline` would put a kink in the acceleration of the follower at $0°$ — exactly where the cam is on its base circle. The periodic conditions remove the ends altogether. The matrix is symmetric, strictly diagonally dominant and circulant: it can be solved with the FFT, or as a tridiagonal system plus a rank-two correction (Sherman–Morrison, {{problem:sherman}}). Compare the clamped spline in {{problem:clamped}}.
:::

:::solution of=chebecon
**Method.**
:::steps
1. $T_6(x) = 32x^6 - 48x^4 + 18x^2 - 1$ has leading coefficient $2^5$ and $|T_6| \le 1$ on $[-1,1]$.
2. Subtracting $\frac{c_6}{32}T_6$ from the Taylor polynomial cancels $x^6$ and adds at most $|c_6|/32 = 1/(32\cdot720) \approx 4.3\times10^{-5}$ to the error.
3. The degree-5 Taylor polynomial instead drops a term whose maximum is $1/720 \approx 1.4\times10^{-3}$.
:::

**Program.**

```matlab-file cheb_economize.m
%% Chebyshev economization of the Taylor series of exp
c = 1 ./ factorial(6:-1:0);            % Taylor polynomial of degree 6, highest power first
x = linspace(-1, 1, 2001);
T6 = [32 0 -48 0 18 0 -1];             % Chebyshev T_6
e = c - c(1)/32*T6;                    % remove x^6 with T_6: degree 5
fprintf('degree 6 Taylor  : %.2e\n', max(abs(polyval(c, x) - exp(x))));
fprintf('economized deg 5 : %.2e   (added error %.2e = c6/32)\n', max(abs(polyval(e, x) - exp(x))), c(1)/32);
t5 = c(2:end);                         % Taylor polynomial of degree 5
fprintf('degree 5 Taylor  : %.2e\n', max(abs(polyval(t5, x) - exp(x))));
```

```matlab
cheb_economize
```

**Check.** The economized polynomial is six times more accurate than the Taylor polynomial of the same degree, and only slightly worse than the degree-6 one it came from. Economizing again, with $T_5$, gives a polynomial of degree 4 that is still twice as accurate as the Taylor polynomial of degree 5:

```matlab
c = 1./factorial(6:-1:0); e = c - c(1)/32*[32 0 -48 0 18 0 -1]; e = e(2:end);
e4 = e - e(1)/16*[16 0 -20 0 5 0]; x = linspace(-1,1,2001); max(abs(polyval(e4(2:end), x) - exp(x)))
```

**Discussion.** Economization is the cheap way to the near-minimax polynomials of the old function libraries: start from a Taylor series of high degree, and peel off the top terms with Chebyshev polynomials as long as the added error stays below the target. Each step adds at most $|c_k|/2^{k-1}$, a much smaller price than truncation. The result is close to the Chebyshev truncation, which in turn is within a small factor of the true minimax polynomial computed by the Remez algorithm ({{problem:remez}}).
:::
