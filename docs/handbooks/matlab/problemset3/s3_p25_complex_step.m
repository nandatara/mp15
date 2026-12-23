%% Set 3, Problem 25: Complex-Step Derivative
clear; clc;
f = @(x) exp(x) ./ (sin(x).^3 + cos(x).^3); x = 1.5; h = 1e-20;
d_cs = imag(f(x + 1i*h)) / h;
d_fd = (f(x + 1e-8) - f(x)) / 1e-8;
fprintf('Complex-step: %.15f\nForward diff: %.15f\n', d_cs, d_fd);
