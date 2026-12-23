%% Set 3, Problem 4: Box-Constrained Projected Gradient Descent
clear; clc;
A = [4 1; 1 3]; b = [10; 2]; l = [0; 0]; u = [2; 2]; x = [0; 0]; alpha = 0.15;
for k = 1:100
    x = min(max(x - alpha*(A*x - b), l), u);
end
fprintf('Optimal feasible x: [%.6f, %.6f]\n', x);
