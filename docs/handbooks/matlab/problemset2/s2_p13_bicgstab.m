%% Set 2, Problem 13: BiCGSTAB
clear; clc;
n = 100; A = spdiags([-ones(n,1), 1.5*ones(n,1), -0.5*ones(n,1)], -1:1, n, n) - 0.5*speye(n);
b = randn(n,1);
[x, flag, relres, iter] = bicgstab(A, b, 1e-8, 300);
fprintf('flag=%d, iter=%.1f, relres=%.3e\n', flag, iter, relres);
