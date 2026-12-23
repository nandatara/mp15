%% Set 2, Problem 5: Householder QR
clear; clc;
A = randn(10, 6); [m, n] = size(A); R = A; Q = eye(m);
for k = 1:n
    x = R(k:m, k);
    s = sign(x(1)); if s == 0, s = 1; end
    v = x; v(1) = v(1) + s * norm(x);
    v = v / norm(v);
    R(k:m, k:n) = R(k:m, k:n) - 2 * v * (v' * R(k:m, k:n));
    Q(:, k:m) = Q(:, k:m) - 2 * (Q(:, k:m) * v) * v';
end
fprintf('||QR-A|| = %.3e, ||Q''Q-I|| = %.3e\n', norm(Q*R-A), norm(Q'*Q-eye(m)));
