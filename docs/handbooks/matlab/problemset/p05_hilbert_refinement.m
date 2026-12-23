%% Problem 5: Hilbert Matrix & Mixed-Precision Iterative Refinement
clear; clc;

n = 7;
H_dbl = hilb(n);
x_exact = ones(n, 1);
b_dbl = H_dbl * x_exact;

% Factor in single precision
H_sgl = single(H_dbl);
b_sgl = single(b_dbl);
[L, U, P] = lu(H_sgl);

x = U \ (L \ (P * b_sgl));
fprintf('Iter\tRel. Error\n');
fprintf('%2d\t%.3e\n', 0, norm(double(x) - x_exact) / norm(x_exact));

for iter = 1:6
    r_dbl = b_dbl - H_dbl * double(x);   % High-precision residual
    r_sgl = single(r_dbl);
    d_sgl = U \ (L \ (P * r_sgl));       % Solve correction in working precision
    x = single(double(x) + double(d_sgl));
    fprintf('%2d\t%.3e\n', iter, norm(double(x) - x_exact) / norm(x_exact));
end
