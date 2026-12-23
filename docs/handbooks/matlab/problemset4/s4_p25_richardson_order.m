%% Set 4, Problem 25: Observed Order via Three Grids
clear; clc; f = @(x) exp(x); x0 = 1;
d2 = @(h) (f(x0+h) - 2*f(x0) + f(x0-h)) / h^2;
h = 0.2; p = log2(abs(d2(h)-d2(h/2)) / abs(d2(h/2)-d2(h/4)));
fprintf('Observed convergence order: %.4f\n', p);
