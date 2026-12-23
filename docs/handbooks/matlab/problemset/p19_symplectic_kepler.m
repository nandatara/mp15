%% Problem 19: Symplectic Velocity Verlet vs. RK4 (Kepler Problem)
clear; clc; close all;

e = 0.6;
q0 = [1 - e; 0];
p0 = [0; sqrt((1 + e)/(1 - e))];
h = 0.05;
steps = 2000;

accel = @(q) -q / (norm(q)^3);
energy = @(q, p) 0.5*dot(p, p) - 1/norm(q);

% Velocity Verlet
qv = q0; pv = p0;
Ev = zeros(1, steps);
for k = 1:steps
    p_half = pv + 0.5 * h * accel(qv);
    qv = qv + h * p_half;
    pv = p_half + 0.5 * h * accel(qv);
    Ev(k) = energy(qv, pv);
end

% Classical RK4
Er = zeros(1, steps);
rhs = @(y) [y(3:4); accel(y(1:2))];
y = [q0; p0];
for k = 1:steps
    k1 = rhs(y);
    k2 = rhs(y + 0.5*h*k1);
    k3 = rhs(y + 0.5*h*k2);
    k4 = rhs(y + h*k3);
    y = y + (h/6)*(k1 + 2*k2 + 2*k3 + k4);
    Er(k) = energy(y(1:2), y(3:4));
end

figure('Name', 'Kepler Energy Drift');
plot((1:steps)*h, Ev - Ev(1), 'b-', 'LineWidth', 1.2); hold on;
plot((1:steps)*h, Er - Er(1), 'r-', 'LineWidth', 1.2);
grid on; xlabel('Time t'); ylabel('Energy Error E(t) - E(0)');
legend('Velocity Verlet (Symplectic)', 'Classical RK4');
title('Long-Term Energy Error in Kepler Orbit (e = 0.6)');
