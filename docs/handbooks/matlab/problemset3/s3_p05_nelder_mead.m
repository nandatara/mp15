%% Set 3, Problem 5: Nelder-Mead on Non-Smooth Objective
clear; clc;
f = @(x) abs(x(1) - 1.5) + 2*abs(x(2) + 0.7) + 0.1*(x(1)^2 + x(2)^2);
[x_opt, fval] = fminsearch(f, [0, 0]);
fprintf('Opt: [%.6f, %.6f], f = %.6f\n', x_opt, fval);
