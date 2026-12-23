%% Set 2, Problem 7: Givens QR on Upper Hessenberg Matrix
clear; clc;
n = 8; H = triu(randn(n), -1); R = H;
for j = 1:n-1
    a = R(j,j); b = R(j+1,j); r = hypot(a, b);
    c = a/r; s = b/r;
    R([j, j+1], j:n) = [c, s; -s, c] * R([j, j+1], j:n);
end
fprintf('Max subdiagonal entry: %.3e\n', max(abs(tril(R, -1)), [], 'all'));
