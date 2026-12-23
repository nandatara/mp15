%% Set 3, Problem 6: Cox-de Boor Cubic B-Spline Basis
clear; clc;
t = [0 0 0 0 1 2 3 4 4 4 4]; x = linspace(0, 4, 200);
N = @(i,p,x) cox(i,p,t,x);
fprintf('Partition of unity check at x=1.5: %.12f\n', sum(arrayfun(@(i) N(i,3,1.5), 1:7)));
function y = cox(i, p, t, x)
    if p == 0, y = double(x >= t(i) & x < t(i+1)); return; end
    d1 = t(i+p)-t(i); d2 = t(i+p+1)-t(i+1);
    y = 0;
    if d1 > 0, y = y + (x - t(i))/d1 .* cox(i, p-1, t, x); end
    if d2 > 0, y = y + (t(i+p+1) - x)/d2 .* cox(i+1, p-1, t, x); end
end
