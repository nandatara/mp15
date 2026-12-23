%% Set 4, Problem 7: Chebyshev Collocation BVP
clear; clc;
N = 16; x = cos(pi*(0:N)/N)'; c = [2; ones(N-1,1); 2].*(-1).^(0:N)';
X = repmat(x,1,N+1); dX = X - X';
D = (c*(1./c)')./(dX + eye(N+1)); D = D - diag(sum(D,2)); D2 = D^2;
u = zeros(N+1,1); u(2:N) = D2(2:N, 2:N) \ exp(4*x(2:N));
u_ex = (exp(4*x) - x*sinh(4) - cosh(4)) / 16;
fprintf('Max error: %.3e\n', max(abs(u - u_ex)));
