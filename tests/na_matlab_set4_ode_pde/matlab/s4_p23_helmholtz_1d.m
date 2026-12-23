%% Set 4, Problem 23: 1D Helmholtz Equation
clear; clc; N = 100; h = 1/(N+1); x = (1:N)'*h; k = 10; e = ones(N,1);
A = spdiags([-e, 2*e, -e], -1:1, N, N)/h^2 - k^2*speye(N);
u = A \ sin(pi*x); u_ex = sin(pi*x) / (pi^2 - k^2);
fprintf('Max error: %.3e\n', max(abs(u - u_ex)));
