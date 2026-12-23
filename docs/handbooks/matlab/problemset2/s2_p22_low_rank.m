%% Set 2, Problem 22: Low-Rank Approximation Error
clear; clc;
[X, Y] = meshgrid(linspace(-2,2,100));
A = exp(-(X.^2 + Y.^2)) + 0.5*cos(2*X).*sin(2*Y);
s = svd(A); total = norm(s);
for k = [1, 3, 5, 10, 20]
    err = norm(s(k+1:end)) / total;
    fprintf('Rank %2d: rel Frobenius error = %.4e\n', k, err);
end
