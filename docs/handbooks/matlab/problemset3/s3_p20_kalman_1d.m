%% Set 3, Problem 20: 1D Kalman Filter
clear; clc; rng(1);
N = 50; x_true = (1:N)'; z = x_true + 2*randn(N,1);
x = 0; P = 10; Q = 0.1; R = 4; est = zeros(N,1);
for k = 1:N
    x = x + 1; P = P + Q; K = P / (P + R);
    x = x + K*(z(k) - x); P = (1 - K)*P; est(k) = x;
end
fprintf('Meas RMSE: %.3f, Kalman RMSE: %.3f\n', rms(z-x_true), rms(est-x_true));
