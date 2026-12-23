%% Set 3, Problem 2: Steepest Descent
clear; clc;
A = diag([1, 20]); b = [0; 0]; x = [10; 1];
for k = 1:100
    g = A*x - b; if norm(g) < 1e-8, break; end
    alpha = (g'*g) / (g'*A*g); x = x - alpha*g;
end
fprintf('Converged in %d iters, ||x|| = %.3e\n', k, norm(x));
