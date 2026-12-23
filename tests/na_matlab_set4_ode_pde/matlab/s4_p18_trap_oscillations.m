%% Set 4, Problem 18: Trapezoidal Rule L-Stability Failure
clear; clc; h = 0.1; lam = -1000; y = 1;
for k = 1:5, y = y * (1 + 0.5*h*lam) / (1 - 0.5*h*lam); fprintf('Step %d: %+.4f\n', k, y); end
