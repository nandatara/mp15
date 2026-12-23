%% Set 3, Problem 3: BFGS on Rosenbrock
clear; clc;
f = @(x) (1-x(1))^2 + 100*(x(2)-x(1)^2)^2;
g = @(x) [-2*(1-x(1)) - 400*x(1)*(x(2)-x(1)^2); 200*(x(2)-x(1)^2)];
x = [-1.2; 1]; H = eye(2);
for k = 1:100
    gk = g(x); if norm(gk) < 1e-8, break; end
    p = -H*gk; alpha = 1;
    while f(x + alpha*p) > f(x) + 1e-4*alpha*(gk'*p), alpha = 0.5*alpha; end
    s = alpha*p; x_new = x + s; y = g(x_new) - gk;
    rho = 1/(y'*s); I = eye(2);
    H = (I - rho*s*y')*H*(I - rho*y*s') + rho*(s*s'); x = x_new;
end
fprintf('BFGS (%d iters): x = [%.6f, %.6f]\n', k, x);
