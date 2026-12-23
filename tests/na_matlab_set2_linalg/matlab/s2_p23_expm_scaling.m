%% Set 2, Problem 23: Matrix Exponential (Scaling & Squaring)
clear; clc;
A = [0 1 -1; -2 0 3; 1 -1 -2];
s = max(0, ceil(log2(norm(A, inf) * 2)));
B = A / 2^s; E = eye(size(A)); term = E;
for k = 1:12, term = term * B / k; E = E + term; end
for j = 1:s, E = E * E; end
fprintf('Error vs expm(A): %.3e\n', norm(E - expm(A)));
