%% Set 4, Problem 6: Chebyshev Differentiation Matrix
clear; clc;
N = 24; x = cos(pi*(0:N)/N)'; c = [2; ones(N-1,1); 2].*(-1).^(0:N)';
X = repmat(x,1,N+1); dX = X - X';
D = (c*(1./c)')./(dX + eye(N+1)); D = D - diag(sum(D,2));
u = exp(x).*sin(5*x); ux = exp(x).*(sin(5*x)+5*cos(5*x));
fprintf('Max spectral derivative error: %.3e\n', max(abs(D*u - ux)));
