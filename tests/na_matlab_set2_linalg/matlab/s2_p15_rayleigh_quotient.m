%% Set 2, Problem 15: Rayleigh Quotient Iteration
clear; clc;
A = hilb(5); v = ones(5,1); v = v/norm(v);
for k = 1:6
    mu = v' * A * v;
    w = (A - mu*eye(5)) \ v; v = w / norm(w);
    fprintf('Iter %d: mu = %.15f\n', k, mu);
end
