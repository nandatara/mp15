%% Problem 2: ammonia equilibrium conversion, bisection vs Newton vs fzero
Kp = 1.45e-5;                                     % atm^-2 near 500 C
g  = @(x,P) 4*x.^2.*(2-x).^2 ./ ((1-x).*(3-x).^3) - Kp*P^2;
dg = @(x) (8*x.*(2-x).^2 - 8*x.^2.*(2-x)) ./ ((1-x).*(3-x).^3) ...
        + 4*x.^2.*(2-x).^2 .* ((3-x).^3 + 3*(1-x).*(3-x).^2) ./ ((1-x).*(3-x).^3).^2;
P = [10 50 100 200 300 400 500];
xs = zeros(size(P));
for k = 1:numel(P)
  % bisection on (0,1)
  a = 1e-9; c = 1-1e-9;
  for it = 1:60, m = (a+c)/2; if g(a,P(k))*g(m,P(k)) <= 0, c = m; else, a = m; end, end
  xs(k) = m;
  if k == 1, xn = 0.5; end                       % Newton from the previous pressure's root (continuation)
  for it = 1:50, dx = g(xn,P(k))/dg(xn); xn = xn - dx; if abs(dx) < 1e-14, break, end, end
  xf = fzero(@(x) g(x,P(k)), [1e-9 1-1e-9]);
  fprintf('P = %3d atm: bisection %.10f  Newton %.10f (%d its)  fzero %.10f\n', P(k), xs(k), xn, it, xf)
end
% convergence at P = 200 atm
Pk = 200; eb = []; en = [];
a = 1e-9; c = 1-1e-9; xo = (a+c)/2;
for it = 1:40, m = (a+c)/2; if g(a,Pk)*g(m,Pk) <= 0, c = m; else, a = m; end, eb(end+1) = abs(m - xo); xo = m; end
x = 0.5; for it = 1:8, xnew = x - g(x,Pk)/dg(x); en(end+1) = abs(xnew - x); x = xnew; end
figure(1); clf
subplot(1,2,1); plot(P, xs, 'o-'); grid on; xlabel('P (atm)'); ylabel('conversion x'); title('equilibrium conversion')
subplot(1,2,2); semilogy(1:numel(eb), eb, 'o-', 1:numel(en), en, 's-'); grid on
legend('bisection (linear)', 'Newton (quadratic)'); xlabel('iteration'); ylabel('|x_{k+1} - x_k|'); title('convergence at 200 atm')
