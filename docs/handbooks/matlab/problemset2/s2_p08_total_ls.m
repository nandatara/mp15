%% Set 2, Problem 8: Total Least Squares via SVD
clear; clc; rng(3);
x = linspace(0, 10, 40)'; y = 2*x + 1;
A = [x + 0.2*randn(size(x)), ones(size(x))]; b = y + 0.2*randn(size(y));
[~, ~, V] = svd([A, b], 0);
x_tls = -V(1:2, 3) / V(3, 3);
x_ols = A \ b;
fprintf('OLS: [%.3f, %.3f], TLS: [%.3f, %.3f]\n', x_ols, x_tls);
