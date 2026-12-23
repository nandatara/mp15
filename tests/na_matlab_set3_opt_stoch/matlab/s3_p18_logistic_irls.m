%% Set 3, Problem 18: Logistic Regression IRLS
clear; clc; rng(4);
x = linspace(-3, 3, 60)'; X = [ones(size(x)), x]; y = double(x + 0.5*randn(size(x)) > 0);
w = [0; 0];
for k = 1:10
    p = 1 ./ (1 + exp(-X*w)); W = diag(p.*(1-p));
    w = w - (X'*W*X) \ (X'*(p - y));
end
fprintf('Weights: [%.4f, %.4f]\n', w);
