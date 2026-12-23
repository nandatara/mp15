%% Problem 3: Instability of Forward Recurrence & Miller's Algorithm
clear; clc; close all;

x = 1;
n_max = 20;
N_start = 45;

% Exact MATLAB values
J_exact = besselj(0:n_max, x);

% Forward recursion (unstable)
J_fwd = zeros(1, n_max + 1);
J_fwd(1) = besselj(0, x);
J_fwd(2) = besselj(1, x);
for n = 1:n_max-1
    J_fwd(n+2) = (2*n/x)*J_fwd(n+1) - J_fwd(n);
end

% Miller's backward recursion (stable)
J_back = zeros(1, N_start + 2);
J_back(N_start + 1) = 1;  % arbitrary seed
for n = N_start:-1:1
    J_back(n) = (2*n/x)*J_back(n+1) - J_back(n+2);
end
% Normalize using J_0(x) + 2 * sum_{k>=1} J_{2k}(x) = 1
norm_sum = J_back(1) + 2 * sum(J_back(3:2:N_start+1));
J_miller = J_back(1:n_max+1) / norm_sum;

figure('Name', 'Bessel Function Recurrence Error');
semilogy(0:n_max, abs(J_fwd - J_exact) + eps, 'r-o', 'LineWidth', 1.5); hold on;
semilogy(0:n_max, abs(J_miller - J_exact) + eps, 'b-s', 'LineWidth', 1.5);
grid on; xlabel('Order n'); ylabel('Absolute Error');
title('Forward Recurrence vs. Miller''s Backward Algorithm at x = 1');
legend('Forward Recurrence', 'Miller''s Algorithm', 'Location', 'Best');
