%% Problem 13: Chebyshev vs. Equispaced Barycentric Interpolation
clear; clc; close all;

f = @(x) 1 ./ (1 + 25 * x.^2);
xx = linspace(-1, 1, 500);
n = 20;

% Equispaced nodes
x_eq = linspace(-1, 1, n+1);
w_eq = arrayfun(@(j) (-1)^j * nchoosek(n, j), 0:n);

% Chebyshev extrema nodes
j = 0:n;
x_ch = cos(j * pi / n);
w_ch = (-1).^j; w_ch(1) = 0.5; w_ch(end) = 0.5 * (-1)^n;

y_eq = barycentric_eval(x_eq, f(x_eq), w_eq, xx);
y_ch = barycentric_eval(x_ch, f(x_ch), w_ch, xx);

figure('Name', 'Runge Phenomenon');
plot(xx, f(xx), 'k-', 'LineWidth', 2); hold on;
plot(xx, y_eq, 'r--', 'LineWidth', 1.2);
plot(xx, y_ch, 'b-', 'LineWidth', 1.2);
ylim([-0.5, 1.5]); grid on;
legend('Exact f(x)', 'Equispaced (n=20)', 'Chebyshev (n=20)');
title('Runge''s Function: Barycentric Interpolation');

function yy = barycentric_eval(x, y, w, xx)
    yy = zeros(size(xx));
    for i = 1:length(xx)
        diff = xx(i) - x;
        idx = find(abs(diff) < 1e-14, 1);
        if ~isempty(idx)
            yy(i) = y(idx);
        else
            terms = w ./ diff;
            yy(i) = sum(terms .* y) / sum(terms);
        end
    end
end
