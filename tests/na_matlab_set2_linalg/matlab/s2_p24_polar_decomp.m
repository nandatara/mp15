%% Set 2, Problem 24: Polar Decomposition
clear; clc;
A = [2 1 0; 1 3 1; 0 1 2]; X = A;
for k = 1:15
    X = 0.5 * (X + inv(X)');
end
fprintf('||X''X - I|| = %.3e\n', norm(X'*X - eye(3)));
