%% Set 3, Problem 16: Linear Programming
clear; clc;
c = [-3; -5]; A = [1 0; 0 2; 3 2]; b = [4; 12; 18]; lb = [0; 0];
[x, fval] = linprog(c, A, b, [], [], lb, [], optimoptions('linprog','Display','off'));
fprintf('Optimal x = [%.2f, %.2f], max obj = %.2f\n', x, -fval);
