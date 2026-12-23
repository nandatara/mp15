%% Set 2, Problem 17: Arnoldi Iteration
clear; clc; rng(2);
n = 200; m = 15; A = sprandn(n, n, 0.05);
q = randn(n,1); Q = q/norm(q); H = zeros(m+1, m);
for j = 1:m
    v = A * Q(:,j);
    for i = 1:j, H(i,j) = Q(:,i)'*v; v = v - H(i,j)*Q(:,i); end
    H(j+1,j) = norm(v); Q(:,j+1) = v / H(j+1,j);
end
ritz = sort(abs(eig(H(1:m, 1:m))), 'descend');
exact = sort(abs(eig(full(A))), 'descend');
fprintf('Top Ritz: %.4f vs Exact: %.4f\n', ritz(1), exact(1));
