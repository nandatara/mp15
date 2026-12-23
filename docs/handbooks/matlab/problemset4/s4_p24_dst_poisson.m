%% Set 4, Problem 24: 1D Eigenbasis Poisson Solver
clear; clc; N = 32; h = 1/(N+1); j = (1:N)'; x = j*h;
S = sqrt(2*h)*sin(j*j'*pi*h); lam = (4/h^2)*sin(j*pi*h/2).^2;
f = sin(pi*x); u = S * ((S*f) ./ lam);
fprintf('Max error: %.3e\n', max(abs(u - sin(pi*x)/pi^2)));
