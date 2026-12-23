%% Set 3, Problem 11: Monte Carlo Pi
clear; clc; rng(42);
for N = [1e3, 1e4, 1e5, 1e6]
    est = 4 * mean(rand(N,1).^2 + rand(N,1).^2 <= 1);
    fprintf('N = %7d: pi ~ %.6f, err = %.3e\n', N, est, abs(est - pi));
end
