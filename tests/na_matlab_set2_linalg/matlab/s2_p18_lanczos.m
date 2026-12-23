%% Set 2, Problem 18: Lanczos Tridiagonalization
clear; clc; rng(5);
n = 100; m = 20; A = delsq(numgrid('S', 12));
n = size(A,1); q = randn(n,1); q = q/norm(q); q_old = zeros(n,1);
alpha = zeros(m,1); beta = zeros(m,1);
for j = 1:m
    w = A*q - (j>1)*beta(max(j-1,1))*q_old;
    alpha(j) = q'*w; w = w - alpha(j)*q;
    beta(j) = norm(w); q_old = q; q = w / beta(j);
end
T = diag(alpha) + diag(beta(1:m-1),1) + diag(beta(1:m-1),-1);
fprintf('Largest Lanczos: %.6f vs Exact: %.6f\n', max(eig(T)), eigs(A,1,'largestabs'));
