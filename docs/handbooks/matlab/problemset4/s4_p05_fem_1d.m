%% Set 4, Problem 5: 1D Finite Element Method
clear; clc;
N = 20; h = 1/(N+1); x = (1:N)'*h; e = ones(N,1);
K = spdiags([-e, 2*e, -e], -1:1, N, N) / h; F = h * ones(N, 1);
u = K \ F; u_ex = 0.5*x.*(1-x);
fprintf('Max nodal error: %.3e\n', max(abs(u - u_ex)));
