%% Set 3, Problem 21: Bootstrap 95%% CI for Median
clear; clc; rng(3); x = exprnd(2, 50, 1); B = 2000;
meds = arrayfun(@(b) median(x(randi(length(x), length(x), 1))), 1:B);
ci = prctile(meds, [2.5, 97.5]);
fprintf('Median=%.3f, 95%% CI=[%.3f, %.3f]\n', median(x), ci(1), ci(2));
