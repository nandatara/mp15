%% Set 4, Problem 22: 2D Duct Poiseuille Flow
clear; clc; N = 40; A = delsq(numgrid('S', N)); h = 1/(N-1);
u = A \ (h^2 * ones(size(A,1), 1));
fprintf('Max centerline velocity: %.6f\n', max(u));
