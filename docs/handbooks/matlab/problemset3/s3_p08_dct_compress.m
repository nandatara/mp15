%% Set 3, Problem 8: DCT Signal Compression
clear; clc;
n = 128; x = linspace(0, 1, n); y = cos(2*pi*x) + 0.3*sin(5*pi*x);
Y = dct(y); [~, idx] = sort(abs(Y), 'descend');
Yk = zeros(size(Y)); k = round(0.1*n); Yk(idx(1:k)) = Y(idx(1:k));
fprintf('Relative reconstruction error (10%% coeffs): %.3e\n', norm(y-idct(Yk))/norm(y));
