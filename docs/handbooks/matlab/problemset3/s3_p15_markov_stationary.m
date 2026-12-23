%% Set 3, Problem 15: Markov Chain Stationary Distribution
clear; clc;
P = [0.7 0.2 0.1; 0.3 0.4 0.3; 0.2 0.3 0.5];
pi_vec = [1 0 0]; for k = 1:50, pi_vec = pi_vec * P; end
fprintf('Stationary dist: [%.6f, %.6f, %.6f]\n', pi_vec);
