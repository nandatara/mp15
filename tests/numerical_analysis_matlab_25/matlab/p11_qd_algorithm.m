%% Problem 11: Henrici's Quotient-Difference (QD) Algorithm
clear; clc;

% Monic polynomial with real roots 4, 2, 1
r_true = [4, 2, 1];
a = poly(r_true);
n = length(a) - 1;
max_iter = 25;

q = zeros(max_iter, n);
e = zeros(max_iter, n + 1); % padded with e(:,1)=0 and e(:,n+1)=0

% Initial row from Laurent/Taylor expansion of 1/p(z)
q(1, 1) = -a(2) / a(1);
for j = 1:n-1
    e(1, j+1) = a(j+2) / a(j+1);
end

for k = 1:max_iter-1
    for j = 1:n
        q(k+1, j) = q(k, j) + e(k, j+1) - e(k, j);
    end
    for j = 1:n-1
        e(k+1, j+1) = e(k, j+1) * (q(k+1, j+1) / q(k+1, j));
    end
end

fprintf('Exact roots : %.6f  %.6f  %.6f\n', r_true);
fprintf('QD estimates: %.6f  %.6f  %.6f\n', q(end, :));
