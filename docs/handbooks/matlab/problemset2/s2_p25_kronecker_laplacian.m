%% Set 2, Problem 25: Kronecker Sum 2D Laplacian
clear; clc;
n = 30; e = ones(n,1);
L1 = spdiags([-e, 2*e, -e], -1:1, n, n);
L2 = kron(speye(n), L1) + kron(L1, speye(n));
fprintf('Size: %dx%d, nnz: %d\n', size(L2,1), size(L2,2), nnz(L2));
