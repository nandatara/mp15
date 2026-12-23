%% Set 4, Problem 20: Split-Step Fourier NLS
clear; clc; N = 128; L = 20; x = (-N/2:N/2-1)'*L/N;
k = [0:N/2-1, 0, -N/2+1:-1]'*(2*pi/L); psi = sech(x); dt = 0.01;
n0 = norm(psi); E = exp(-1i*k.^2*dt);
for n = 1:50
    psi = psi .* exp(1i*abs(psi).^2*dt);
    psi = ifft(E .* fft(psi));
    psi = psi .* exp(1i*abs(psi).^2*dt);
end
fprintf('Norm drift: %.3e\n', abs(norm(psi) - n0));
