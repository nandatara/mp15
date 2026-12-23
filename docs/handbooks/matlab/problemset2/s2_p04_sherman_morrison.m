%% Set 2, Problem 4: Sherman-Morrison Formula
clear; clc;
n = 50; A = randn(n) + 5*eye(n); u = randn(n,1); v = randn(n,1); b = randn(n,1);
[L, U, P] = lu(A);
y = U \ (L \ (P * b));
z = U \ (L \ (P * u));
x = y - (v' * y) / (1 + v' * z) * z;
fprintf('Error vs direct solve: %.3e\n', norm(x - (A + u*v')\b));
