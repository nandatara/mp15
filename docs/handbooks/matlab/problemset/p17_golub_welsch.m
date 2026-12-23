%% Problem 17: Golub-Welsch Gauss-Legendre Quadrature
clear; clc;

n = 12;
k = 1:n-1;
beta = k ./ sqrt(4*k.^2 - 1);
J = diag(beta, 1) + diag(beta, -1);

[V, D] = eig(J);
[x, idx] = sort(diag(D));
w = 2 * (V(1, idx)'.^2);

% Test on oscillatory integral: int_{-1}^1 exp(x)*cos(10*x) dx
f = @(t) exp(t) .* cos(10 * t);
I_gl = sum(w .* f(x));
I_ref = integral(f, -1, 1, 'AbsTol', 1e-14, 'RelTol', 1e-14);

fprintf('Gauss-Legendre (n=%d): %.15f\n', n, I_gl);
fprintf('Reference integral   : %.15f\n', I_ref);
fprintf('Absolute Error       : %.3e\n', abs(I_gl - I_ref));
