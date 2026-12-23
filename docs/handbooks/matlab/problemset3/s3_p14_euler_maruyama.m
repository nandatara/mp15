%% Set 3, Problem 14: Euler-Maruyama for GBM
clear; clc; rng(7); S0 = 100; mu = 0.08; sig = 0.2; T = 1; N = 200; M = 5000;
dt = T/N; S = S0 * ones(M, 1);
for k = 1:N, S = S .* (1 + mu*dt + sig*sqrt(dt)*randn(M,1)); end
fprintf('Simulated E[S(T)]: %.3f, Exact: %.3f\n', mean(S), S0*exp(mu*T));
