%% Set 3, Problem 1: Golden-Section Search
clear; clc;
f = @(x) (x - 2).^2 + 0.5*sin(3*x);
a = 0; b = 4; phi = (sqrt(5)-1)/2;
x1 = b - phi*(b-a); x2 = a + phi*(b-a); f1 = f(x1); f2 = f(x2);
for k = 1:40
    if f1 < f2, b = x2; x2 = x1; f2 = f1; x1 = b - phi*(b-a); f1 = f(x1);
    else, a = x1; x1 = x2; f1 = f2; x2 = a + phi*(b-a); f2 = f(x2); end
end
fprintf('Min at x = %.8f, f(x) = %.8f\n', (a+b)/2, f((a+b)/2));
