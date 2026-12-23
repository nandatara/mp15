%% Problem 15: Remez Exchange Algorithm for exp(x) on [-1, 1]
clear; clc;

f = @(x) exp(x);
n = 3;
% Initial reference set: Chebyshev extrema
x_ref = -cos((0:n+1)' * pi / (n+1));
xx = linspace(-1, 1, 2000)';

for iter = 1:10
    V = zeros(n+2, n+2);
    for j = 0:n
        V(:, j+1) = x_ref.^j;
    end
    V(:, n+2) = (-1).^(0:n+1)';
    sol = V \ f(x_ref);
    c = sol(1:n+1);
    E = sol(n+2);
    p = polyval(flipud(c), xx);
    err = f(xx) - p;
    [~, max_idx] = max(abs(err));
    fprintf('Iter %d: |E| = %.8e, max|f-p| = %.8e\n', iter, abs(E), abs(err(max_idx)));
    % Replace closest sign-matching point
    [~, r_idx] = min(abs(x_ref - xx(max_idx)));
    x_ref(r_idx) = xx(max_idx);
    x_ref = sort(x_ref);
end
