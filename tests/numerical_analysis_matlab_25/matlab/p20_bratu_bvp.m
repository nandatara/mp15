%% Problem 20: Bratu's Nonlinear BVP via Finite Differences & Newton
clear; clc; close all;

N = 50;
h = 1 / (N + 1);
x = linspace(h, 1 - h, N)';
lambda = 2.0;
D2 = (diag(-2*ones(N,1)) + diag(ones(N-1,1), 1) + diag(ones(N-1,1), -1)) / h^2;

solve_bratu = @(y0) newton_bratu(y0, D2, lambda);
y_low  = solve_bratu(0.5 * sin(pi * x));
y_high = solve_bratu(3.5 * sin(pi * x));

figure('Name', 'Bratu BVP Solutions');
plot([0; x; 1], [0; y_low; 0], 'b-', 'LineWidth', 1.8); hold on;
plot([0; x; 1], [0; y_high; 0], 'r--', 'LineWidth', 1.8);
grid on; xlabel('x'); ylabel('y(x)');
title('Bratu''s Equation (\lambda = 2.0): Lower and Upper Branches');
legend('Lower Branch', 'Upper Branch');

function y = newton_bratu(y, D2, lambda)
    for k = 1:25
        F = D2 * y + lambda * exp(y);
        if norm(F) < 1e-11, break; end
        J = D2 + diag(lambda * exp(y));
        y = y - J \ F;
    end
end
