%% Set 2, Problem 14: Shifted Inverse Iteration
clear; clc;
A = diag([1, 2, 3, 5, 8]); Q = orth(randn(5)); A = Q*A*Q';
mu = 3.1; v = randn(5,1); v = v/norm(v);
[L, U, P] = lu(A - mu*eye(5));
for k = 1:10
    w = U \ (L \ (P*v)); v = w / norm(w);
    lam = v' * A * v;
end
fprintf('Closest eigenvalue to %.1f is %.12f\n', mu, lam);
