%% Set 4, Problem 1: Crank-Nicolson 1D Heat Equation
clear; clc;
N = 40; h = 1/(N+1); x = (1:N)'*h; dt = 0.01; r = dt/h^2;
e = ones(N,1); D2 = spdiags([e, -2*e, e], -1:1, N, N);
A = speye(N) - 0.5*r*D2; B = speye(N) + 0.5*r*D2; u = sin(pi*x);
for k = 1:20, u = A \ (B*u); end
fprintf('Max err vs exact: %.3e\n', max(abs(u - exp(-pi^2*0.2)*sin(pi*x))));
