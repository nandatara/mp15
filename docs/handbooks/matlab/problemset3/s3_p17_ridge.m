%% Set 3, Problem 17: Ridge Regression
clear; clc; rng(2);
x1 = randn(50,1); x2 = x1 + 1e-3*randn(50,1); X = [x1, x2]; y = 2*x1 + 3*x2 + 0.1*randn(50,1);
b_ols = X \ y; b_ridge = (X'*X + 0.1*eye(2)) \ (X'*y);
fprintf('OLS: [%.3f, %.3f] | Ridge: [%.3f, %.3f]\n', b_ols, b_ridge);
