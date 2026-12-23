%% Set 2, Problem 3: Wilkinson Partial Pivoting Growth Factor
clear; clc;
n = 30;
A = eye(n) - tril(ones(n), -1);
A(:, end) = 1;
[~, U, ~] = lu(A);
growth = max(abs(U(:))) / max(abs(A(:)));
fprintf('Observed growth factor: %.3e (2^(n-1) = %.3e)\n', growth, 2^(n-1));
