%% Set 3, Problem 23: Metropolis-Hastings MCMC
clear; clc; rng(1);
p = @(x) 0.5*exp(-0.5*(x+2)^2) + 0.5*exp(-0.5*(x-2)^2);
N = 10000; s = zeros(N,1); x = 0;
for k = 2:N
    xp = x + 1.5*randn; if rand < p(xp)/p(x), x = xp; end; s(k) = x;
end
fprintf('Sample mean=%.3f, std=%.3f\n', mean(s(1000:end)), std(s(1000:end)));
