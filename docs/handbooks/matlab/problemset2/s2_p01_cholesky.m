%% Set 2, Problem 1: Cholesky Factorization
clear; clc;
n = 6; M = randn(n); A = M'*M + eye(n); b = ones(n,1);
L = zeros(n);
for j = 1:n
    L(j,j) = sqrt(A(j,j) - sum(L(j,1:j-1).^2));
    for i = j+1:n
        L(i,j) = (A(i,j) - L(i,1:j-1)*L(j,1:j-1)') / L(j,j);
    end
end
x = L' \ (L \ b);
fprintf('Residual: %.3e\n', norm(A*x - b));
