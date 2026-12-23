%% Set 3, Problem 9: Savitzky-Golay Local Polynomial Filter
clear; clc; rng(1);
x = linspace(-3, 3, 200)'; y_true = exp(-x.^2); y = y_true + 0.08*randn(size(x));
m = 7; t = (-m:m)'; V = [ones(size(t)), t, t.^2];
H = V * ((V'*V) \ V'); w = H(m+1, :);
y_sm = conv(y, w, 'same');
fprintf('Raw RMSE: %.4f, Smoothed RMSE: %.4f\n', rms(y-y_true), rms(y_sm-y_true));
