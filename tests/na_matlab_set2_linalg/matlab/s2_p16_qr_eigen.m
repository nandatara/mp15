%% Set 2, Problem 16: Unshifted QR Eigenvalue Algorithm
clear; clc;
A = [4 1 -2 2; 1 2 0 1; -2 0 3 -2; 2 1 -2 -1];
Ak = A;
for k = 1:60
    [Q, R] = qr(Ak); Ak = R * Q;
end
fprintf('QR diag  : '); fprintf('%.6f ', sort(diag(Ak))); fprintf('\n');
fprintf('eig(A)   : '); fprintf('%.6f ', sort(eig(A))); fprintf('\n');
