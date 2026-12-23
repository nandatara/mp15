%% Problem 1: Wilkinson's Polynomial & Root Sensitivity
clear; clc; close all;

n = 20;
a = poly(1:n);                 % Exact coefficients of prod_{k=1}^{20} (x - k)
r_exact = 1:n;

% Perturb the x^19 coefficient (index 2 in MATLAB) by -2^(-23)
a_pert = a;
a_pert(2) = a_pert(2) - 2^(-23);
r_pert = roots(a_pert);

% Compute theoretical condition numbers kappa_i = ||a||_2 * |alpha_i|^19 / |W'(alpha_i)|
dW = polyder(a);
norm_a = norm(a, 2);
kappa = zeros(1, n);
for i = 1:n
    alpha = r_exact(i);
    kappa(i) = norm_a * abs(alpha)^(n-1) / abs(polyval(dW, alpha));
end

% Plot roots in the Argand plane
figure('Name', 'Wilkinson Polynomial Roots');
plot(real(r_exact), imag(r_exact), 'bo', 'MarkerSize', 7, 'LineWidth', 1.5); hold on;
plot(real(r_pert), imag(r_pert), 'rx', 'MarkerSize', 8, 'LineWidth', 1.5);
grid on; xlabel('Re(z)'); ylabel('Im(z)');
title('Wilkinson Polynomial: Exact vs. Perturbed Roots (\delta a_{19} = -2^{-23})');
legend('Exact roots (1..20)', 'Perturbed roots', 'Location', 'Best');

fprintf('Root\tCondition Number (kappa_i)\n');
for i = 1:n
    fprintf('%2d\t%.3e\n', i, kappa(i));
end
