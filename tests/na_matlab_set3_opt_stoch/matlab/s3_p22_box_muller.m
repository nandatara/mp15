%% Set 3, Problem 22: Box-Muller Transform
clear; clc; rng(5); N = 1e5; U1 = rand(N,1); U2 = rand(N,1);
Z = sqrt(-2*log(U1)) .* cos(2*pi*U2);
fprintf('Mean=%.4f, Std=%.4f\n', mean(Z), std(Z));
