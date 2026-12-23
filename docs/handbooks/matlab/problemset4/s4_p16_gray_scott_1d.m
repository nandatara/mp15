%% Set 4, Problem 16: 1D Coupled Reaction-Diffusion
clear; clc;
N = 40; dx = 1/N; lap = @(u) (circshift(u,-1)-2*u+circshift(u,1))/dx^2;
rhs = @(t,y) [2e-5*lap(y(1:N)) - y(1:N).*y(N+1:end).^2 + 0.04*(1-y(1:N));
              1e-5*lap(y(N+1:end)) + y(1:N).*y(N+1:end).^2 - 0.10*y(N+1:end)];
y0 = [ones(N,1); zeros(N,1)]; y0(round(N/2)) = 0.5;
[~,Y] = ode15s(rhs, [0 50], y0);
fprintf('Final min u = %.3f\n', min(Y(end,1:N)));
