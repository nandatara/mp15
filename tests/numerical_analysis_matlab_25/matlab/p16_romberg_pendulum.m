%% Problem 16: Romberg Integration for the Large-Amplitude Pendulum
clear; clc;

theta0 = pi / 2; % 90-degree release angle
k = sin(theta0 / 2);
f = @(th) 1 ./ sqrt(1 - k^2 * sin(th).^2);
a = 0; b = pi / 2;
M = 6;
R = zeros(M, M);

h = b - a;
R(1, 1) = 0.5 * h * (f(a) + f(b));
for m = 2:M
    h = h / 2;
    x_new = a + h : 2*h : b - h;
    R(m, 1) = 0.5 * R(m-1, 1) + h * sum(f(x_new));
    for j = 2:m
        R(m, j) = (4^(j-1) * R(m, j-1) - R(m-1, j-1)) / (4^(j-1) - 1);
    end
end

disp('Romberg Table:');
disp(R);
fprintf('MATLAB ellipke(k^2) = %.15f\n', ellipke(k^2));
fprintf('Romberg error       = %.3e\n', abs(R(M, M) - ellipke(k^2)));
