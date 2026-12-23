%% Set 3, Problem 19: K-Means Clustering
clear; clc; rng(9);
X = [randn(50,2); randn(50,2)+5; randn(50,2)+[0 6]]; K = 3; C = X(1:K, :);
for it = 1:15
    [~, lbl] = min(pdist2(X, C), [], 2);
    for k = 1:K, C(k,:) = mean(X(lbl==k, :), 1); end
end
disp('Cluster centers:'); disp(C);
