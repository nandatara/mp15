%% Problem 7: Tikhonov Regularization & the L-Curve
clear; clc; close all;

n = 60;
t = linspace(0, 1, n)';
h = t(2) - t(1);
sigma_psf = 0.08;
A = h * exp(-(t - t').^2 / (2 * sigma_psf^2));
f_true = exp(-((t - 0.35)/0.07).^2) + 0.5*exp(-((t - 0.7)/0.1).^2);

rng(42);
g_noisy = A * f_true + 1e-3 * randn(n, 1);

[U, S, V] = svd(A);
s = diag(S);
utg = U' * g_noisy;

lambdas = logspace(-6, 0, 50);
res_norm = zeros(size(lambdas));
sol_norm = zeros(size(lambdas));

for k = 1:length(lambdas)
    lam = lambdas(k);
    f_lam = V * ((s ./ (s.^2 + lam^2)) .* utg);
    res_norm(k) = norm(A * f_lam - g_noisy);
    sol_norm(k) = norm(f_lam);
end

figure('Name', 'L-Curve');
loglog(res_norm, sol_norm, 'b-o', 'LineWidth', 1.5);
grid on; xlabel('||A f_\lambda - g||_2'); ylabel('||f_\lambda||_2');
title('Tikhonov Regularization L-Curve');
