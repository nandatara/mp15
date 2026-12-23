%% Set 2, Problem 21: PCA via SVD
clear; clc; rng(1);
X = randn(200, 3) * [3 1 0; 0 1 0.1; 0 0 0.2];
Xc = X - mean(X, 1);
[~, S, V] = svd(Xc, 'econ');
var_exp = diag(S).^2 / sum(diag(S).^2);
fprintf('Explained variance ratios: %.4f, %.4f, %.4f\n', var_exp);
