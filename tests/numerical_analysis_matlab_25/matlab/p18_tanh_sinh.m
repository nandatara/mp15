%% Problem 18: Tanh-Sinh (Double Exponential) Quadrature
clear; clc;

f = @(x) log(x) ./ sqrt(x);
I_exact = -4;

T = 3.2;
for N = [10, 20, 40, 80]
    t = linspace(-T, T, 2*N + 1);
    h = t(2) - t(1);
    u = (pi/2) * sinh(t);
    x = 0.5 * (1 + tanh(u));
    dx = 0.5 * (pi/2) * cosh(t) ./ (cosh(u).^2);
    % Guard endpoints
    mask = (x > 0) & (x < 1);
    I_ts = h * sum(f(x(mask)) .* dx(mask));
    fprintf('N = %2d: I = %.15f, err = %.3e\n', N, I_ts, abs(I_ts - I_exact));
end
