%% Set 3, Problem 10: FFT Polynomial Multiplication
clear; clc;
p = randn(1, 512); q = randn(1, 512); L = length(p) + length(q) - 1;
c_fft = real(ifft(fft(p, L) .* fft(q, L)));
c_conv = conv(p, q);
fprintf('Max difference: %.3e\n', norm(c_fft - c_conv, inf));
