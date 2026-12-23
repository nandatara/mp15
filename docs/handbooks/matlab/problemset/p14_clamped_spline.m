%% Problem 14: Clamped Cubic Spline Convergence
clear; clc;

f = @(x) sin(x); df = @(x) cos(x);
ns = [10, 20, 40, 80];
errs = zeros(size(ns));
xx = linspace(0, pi, 1000);

for idx = 1:length(ns)
    n = ns(idx);
    x = linspace(0, pi, n+1);
    y = f(x);
    % MATLAB spline uses clamped BCs when end slopes are prepended/appended
    yy = spline(x, [df(0), y, df(pi)], xx);
    errs(idx) = max(abs(yy - f(xx)));
end

fprintf('n\tMax Error\tOrder\n');
for idx = 1:length(ns)
    if idx == 1
        fprintf('%d\t%.3e\t  -\n', ns(idx), errs(idx));
    else
        ord = log2(errs(idx-1) / errs(idx));
        fprintf('%d\t%.3e\t%.2f\n', ns(idx), errs(idx), ord);
    end
end
