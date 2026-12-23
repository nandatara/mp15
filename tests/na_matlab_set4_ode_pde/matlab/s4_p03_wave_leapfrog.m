%% Set 4, Problem 3: 1D Wave Equation (Leapfrog)
clear; clc;
N = 50; h = 1/(N+1); x = (1:N)'*h; nu = 0.9;
u0 = sin(pi*x); u1 = u0; % zero initial velocity
for k = 1:40
    u2 = 2*u1 - u0 + nu^2*( [u1(2:end);0] - 2*u1 + [0;u1(1:end-1)] );
    u0 = u1; u1 = u2;
end
fprintf('Midpoint displacement: %.4f\n', u1(round(N/2)));
