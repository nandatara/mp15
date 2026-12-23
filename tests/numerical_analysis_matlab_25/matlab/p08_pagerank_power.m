%% Problem 8: PageRank via Matrix-Free Power Method
clear; clc; close all;

rng(1);
n = 1000;
G = sprand(n, n, 0.01) > 0;
G = G - diag(diag(G));
out_deg = sum(G, 1);
dangling = (out_deg == 0);

% Build sparse column-stochastic P
[i, j] = find(G);
vals = 1 ./ out_deg(j);
P = sparse(i, j, vals, n, n);

p = 0.85;
x = ones(n, 1) / n;
tol = 1e-10;
errs = [];

for k = 1:100
    x_new = p * (P * x) + p * sum(x(dangling))/n + (1 - p)/n;
    err = norm(x_new - x, 1);
    errs(end+1) = err; %#ok<SAGROW>
    x = x_new;
    if err < tol, break; end
end

figure('Name', 'PageRank Convergence');
semilogy(1:length(errs), errs, 'b-o', 'LineWidth', 1.5); hold on;
semilogy(1:length(errs), errs(1)*p.^(0:length(errs)-1), 'r--', 'LineWidth', 1.5);
grid on; xlabel('Iteration k'); ylabel('||x_k - x_{k-1}||_1');
title('Matrix-Free PageRank Power Iteration');
legend('Actual residual', 'Theoretical O(p^k), p=0.85');
