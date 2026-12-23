%% Set 4, Problem 11: Adaptive Step Size (Bogacki-Shampine concept)
clear; clc;
opt = odeset('RelTol',1e-6,'AbsTol',1e-9);
[t, y] = ode45(@(t,y) -10*y + sin(t), [0, 5], 1, opt);
fprintf('Accepted steps: %d, min dt: %.3e, max dt: %.3e\n', length(t), min(diff(t)), max(diff(t)));
