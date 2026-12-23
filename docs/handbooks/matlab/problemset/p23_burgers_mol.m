%% Problem 23: 1D Viscous Burgers' Equation (Method of Lines)
clear; clc; close all;

N = 100;
L = 2*pi;
dx = L / N;
x = (0:N-1)' * dx;
nu = 0.02;
u0 = sin(x);

% Periodic finite-difference helpers
rhs_upwind = @(t, u) -(u .* (u >= 0) .* (u - circshift(u, 1))/dx + ...
                       u .* (u < 0)  .* (circshift(u, -1) - u)/dx) + ...
                     nu * (circshift(u, -1) - 2*u + circshift(u, 1)) / dx^2;

[t, U] = ode15s(rhs_upwind, [0, 3], u0);

figure('Name', 'Burgers Equation');
plot(x, u0, 'k--', 'LineWidth', 1.2); hold on;
plot(x, U(end, :), 'b-', 'LineWidth', 1.8);
grid on; xlabel('x'); ylabel('u(x, t)');
title('Viscous Burgers'' Equation (Upwind MOL, \nu = 0.02)');
legend('t = 0', 't = 3');
