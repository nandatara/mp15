%% Problem 22: Mackey-Glass Delay Differential Equation
clear; clc; close all;

beta = 0.2; gamma = 0.1; n = 10; tau = 17;
dde_rhs = @(t, y, Z) beta * Z(1) / (1 + Z(1)^n) - gamma * y;
history = @(t) 1.2;

sol = dde23(dde_rhs, tau, history, [0, 500]);
t = linspace(tau, 500, 3000);
xt = deval(sol, t);
xt_delay = deval(sol, t - tau);

figure('Name', 'Mackey-Glass Attractor');
plot(xt, xt_delay, 'b-', 'LineWidth', 0.8);
grid on; xlabel('x(t)'); ylabel('x(t - \tau)');
title('Mackey-Glass Time-Delay Phase Portrait (\tau = 17)');
