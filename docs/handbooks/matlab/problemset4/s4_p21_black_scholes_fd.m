%% Set 4, Problem 21: Black-Scholes Implicit FD
clear; clc; K = 100; r = 0.05; sig = 0.2; T = 1; M = 100; N = 100;
dS = 2; S = (1:M-1)'*dS; dt = T/N; V = max(S - K, 0);
a = 0.5*dt*(sig^2*(1:M-1)'.^2 - r*(1:M-1)');
b = 1 + dt*(sig^2*(1:M-1)'.^2 + r);
c = 0.5*dt*(sig^2*(1:M-1)'.^2 + r*(1:M-1)');
A = spdiags([[-a(2:end);0], b, [0;-c(1:end-1)]], -1:1, M-1, M-1);
for k = 1:N, rhs = V; rhs(end) = rhs(end) + c(end)*(200 - K*exp(-r*k*dt)); V = A \ rhs; end
fprintf('Call price at S=100: %.4f\n', V(50));
