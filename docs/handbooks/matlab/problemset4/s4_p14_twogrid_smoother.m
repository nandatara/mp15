%% Set 4, Problem 14: Weighted Jacobi High-Frequency Smoothing
clear; clc;
N = 63; h = 1/(N+1); x = (1:N)'*h; w = 2/3;
u_low = sin(pi*x); u_high = sin(40*pi*x);
for k = 1:5
    u_low  = (1-w)*u_low  + 0.5*w*([u_low(2:end);0]  + [0;u_low(1:end-1)]);
    u_high = (1-w)*u_high + 0.5*w*([u_high(2:end);0] + [0;u_high(1:end-1)]);
end
fprintf('Low freq norm: %.3f | High freq norm: %.3f\n', norm(u_low), norm(u_high));
