%% Set 2, Problem 9: Jacobi, Gauss-Seidel, SOR
clear; clc;
n = 40; A = diag(2*ones(n,1)) - diag(ones(n-1,1),1) - diag(ones(n-1,1),-1);
b = ones(n,1); D = diag(diag(A)); L = -tril(A,-1); U = -triu(A,1);
rhoJ = max(abs(eig(D \ (L+U))));
w_opt = 2 / (1 + sqrt(1 - rhoJ^2));
fprintf('rho(Jacobi)=%.5f, rho(GS)=%.5f, w_opt=%.5f\n', rhoJ, rhoJ^2, w_opt);
