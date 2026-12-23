%% Problem 24: 2D Laplacian Eigenvalues on an L-Shaped Domain
clear; clc; close all;

N = 40;
G = numgrid('L', N);
D = delsq(G);
h = 2 / (N - 1);

[V, E] = eigs(D / h^2, 6, 'smallestabs');
[lam, idx] = sort(diag(E));
fprintf('Lowest 6 eigenvalues of -Laplacian on L-shaped domain:\n');
disp(lam');

% Plot fundamental mode
U = zeros(size(G));
U(G > 0) = V(:, idx(1));
figure('Name', 'L-Shaped Membrane First Mode');
surf(U); shading interp; colorbar;
title(sprintf('Fundamental Mode (\\lambda_1 \\approx %.5f)', lam(1)));
