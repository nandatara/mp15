%% Set 4, Problem 19: Explicit Heat Equation CFL
clear; clc; N = 30; x = linspace(0,1,N)';
for r = [0.48, 0.52]
    u = sin(pi*x) + 0.01*sin(20*pi*x);
    for k = 1:50, u(2:end-1) = u(2:end-1) + r*(u(3:end)-2*u(2:end-1)+u(1:end-2)); end
    fprintf('r=%.2f -> max|u| = %.3e\n', r, max(abs(u)));
end
