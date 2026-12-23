%% Set 3, Problem 13: van der Corput Quasi-Monte Carlo
clear; clc; N = 1024; u = zeros(N,1);
for k = 1:N
    f = 0.5; n = k;
    while n > 0, u(k) = u(k) + f*mod(n,2); n = floor(n/2); f = f/2; end
end
fprintf('QMC int(exp(x),0,1): %.8f (err = %.3e)\n', mean(exp(u)), abs(mean(exp(u))-(exp(1)-1)));
