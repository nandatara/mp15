%% Set 4, Problem 17: Implicit Euler A-Stability
clear; clc; h = 0.1; y = 1;
for k = 1:10, y = y / (1 + 1000*h); end
fprintf('y(1) = %.3e (exact: %.3e)\n', y, exp(-1000));
