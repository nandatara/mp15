%% Set 4, Problem 8: Stiff Van der Pol Oscillator
clear; clc; mu = 500;
f = @(t,y) [y(2); mu*(1-y(1)^2)*y(2) - y(1)];
s1 = ode15s(f, [0, 1000], [2; 0]);
fprintf('ode15s steps: %d\n', length(s1.x));
