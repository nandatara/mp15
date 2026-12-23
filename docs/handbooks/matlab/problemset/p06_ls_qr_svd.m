%% Problem 6: Normal Equations vs. QR vs. SVD
clear; clc;

m = 50; n = 10;
t = linspace(0, 1, m)';
A = zeros(m, n);
for j = 1:n
    A(:, j) = t.^(j-1);
end
x_true = ones(n, 1);
b = A * x_true;

fprintf('cond(A)   = %.3e\n', cond(A));
fprintf('cond(A''A) = %.3e\n', cond(A'*A));

% Normal Equations
R_chol = chol(A'*A);
x_norm = R_chol \ (R_chol' \ (A'*b));

% QR Factorization
[Q, R] = qr(A, 0);
x_qr = R \ (Q' * b);

% SVD
[U, S, V] = svd(A, 'econ');
x_svd = V * (diag(1./diag(S)) * (U' * b));

fprintf('Rel. err (Normal Eq): %.3e\n', norm(x_norm - x_true)/norm(x_true));
fprintf('Rel. err (QR)       : %.3e\n', norm(x_qr   - x_true)/norm(x_true));
fprintf('Rel. err (SVD)      : %.3e\n', norm(x_svd  - x_true)/norm(x_true));
