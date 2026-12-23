%% Problem 10: Multivariate Newton vs. Broyden's Method
clear; clc;

F = @(x) [x(1)^2 + x(2)^2 - 4;
          exp(x(1)) + x(2) - 1;
          x(1)*x(2) + x(3)^2 - 2];
J = @(x) [2*x(1), 2*x(2), 0;
          exp(x(1)), 1, 0;
          x(2), x(1), 2*x(3)];

x0 = [1; -1.5; 1.5];

% Newton's Method
x = x0;
for k = 1:20
    fx = F(x);
    if norm(fx) < 1e-12, break; end
    x = x - J(x) \ fx;
end
fprintf('Newton  converged in %d iters: [%.6f, %.6f, %.6f]\n', k, x);

% Broyden's Method
x = x0;
B = J(x0);
fx = F(x);
for k = 1:40
    if norm(fx) < 1e-12, break; end
    s = -B \ fx;
    x_new = x + s;
    fx_new = F(x_new);
    y = fx_new - fx;
    B = B + ((y - B*s) * s') / (s' * s);
    x = x_new; fx = fx_new;
end
fprintf('Broyden converged in %d iters: [%.6f, %.6f, %.6f]\n', k, x);
