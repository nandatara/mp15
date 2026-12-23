%% Set 3, Problem 24: fzero Benchmark
clear; clc;
f = @(x) x.^3 - 2*x - 5;
[r, fval, ~, out] = fzero(f, [2, 3]);
fprintf('Root=%.12f, f=%.2e, funcCount=%d\n', r, fval, out.funcCount);
