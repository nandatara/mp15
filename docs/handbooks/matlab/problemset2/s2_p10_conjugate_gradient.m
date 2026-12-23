%% Set 2, Problem 10: Conjugate Gradient
clear; clc;
n = 100; A = spdiags([-ones(n,1), 4*ones(n,1), -ones(n,1)], -1:1, n, n);
b = ones(n,1); x = zeros(n,1); r = b - A*x; p = r; rsold = r'*r;
for k = 1:200
    Ap = A*p; alpha = rsold / (p'*Ap);
    x = x + alpha*p; r = r - alpha*Ap; rsnew = r'*r;
    if sqrt(rsnew) < 1e-10, break; end
    p = r + (rsnew/rsold)*p; rsold = rsnew;
end
fprintf('CG converged in %d iters, ||r|| = %.3e\n', k, sqrt(rsnew));
