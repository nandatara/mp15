%% Set 2, Problem 2: Thomas Algorithm
clear; clc;
n = 1000; a = -ones(n-1,1); b = 2*ones(n,1); c = -ones(n-1,1); d = ones(n,1);
for i = 2:n
    w = a(i-1) / b(i-1);
    b(i) = b(i) - w * c(i-1);
    d(i) = d(i) - w * d(i-1);
end
x = zeros(n,1); x(n) = d(n) / b(n);
for i = n-1:-1:1
    x(i) = (d(i) - c(i)*x(i+1)) / b(i);
end
fprintf('Midpoint value: %.6f\n', x(round(n/2)));
