%% Set 3, Problem 12: Antithetic Variates
clear; clc; rng(0); N = 1e5; U = rand(N, 1);
std_est = mean(exp(U)); anti_est = mean(0.5*(exp(U) + exp(1 - U)));
fprintf('Exact: %.6f | Std var: %.4e | Anti var: %.4e\n', exp(1)-1, var(exp(U)), var(0.5*(exp(U)+exp(1-U))));
