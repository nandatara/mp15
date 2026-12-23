%% Set 2, Problem 11: PCG with Incomplete Cholesky
clear; clc;
A = delsq(numgrid('S', 32)); b = ones(size(A,1), 1);
[~, ~, ~, iter_no] = pcg(A, b, 1e-8, 500);
L = ichol(A);
[~, ~, ~, iter_ic] = pcg(A, b, 1e-8, 500, L, L');
fprintf('Iters without precond: %d, with ichol: %d\n', iter_no, iter_ic);
