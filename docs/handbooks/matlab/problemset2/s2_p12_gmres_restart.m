%% Set 2, Problem 12: Restarted GMRES
clear; clc;
n = 80; A = spdiags([-1.2*ones(n,1), 2.5*ones(n,1), -0.8*ones(n,1)], -1:1, n, n);
b = ones(n,1);
[~, ~, rel1, it1] = gmres(A, b, 10, 1e-9, 50);
[~, ~, rel2, it2] = gmres(A, b, 30, 1e-9, 50);
fprintf('GMRES(10): rel=%.2e (%d outer, %d inner)\n', rel1, it1(1), it1(2));
fprintf('GMRES(30): rel=%.2e (%d outer, %d inner)\n', rel2, it2(1), it2(2));
