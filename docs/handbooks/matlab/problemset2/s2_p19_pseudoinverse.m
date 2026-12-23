%% Set 2, Problem 19: Moore-Penrose Pseudoinverse via SVD
clear; clc;
A = [1 2 3; 4 5 6; 7 8 9]; b = [1; 2; 3];
[U, S, V] = svd(A); s = diag(S); tol = 1e-10;
r = sum(s > tol);
Aplus = V(:,1:r) * diag(1./s(1:r)) * U(:,1:r)';
x = Aplus * b;
fprintf('||x - pinv(A)*b|| = %.3e\n', norm(x - pinv(A)*b));
