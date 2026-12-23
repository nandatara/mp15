%% Set 4, Problem 15: 1D Allen-Cahn Equation
clear; clc;
N = 80; dx = 2/N; x = -1 + (0:N-1)'*dx; eps2 = 0.01;
rhs = @(t,u) eps2*(circshift(u,-1)-2*u+circshift(u,1))/dx^2 + u - u.^3;
[~,U] = ode15s(rhs, [0, 5], 0.5*sin(pi*x));
fprintf('Final range: [%.3f, %.3f]\n', min(U(end,:)), max(U(end,:)));
