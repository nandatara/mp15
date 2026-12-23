%% Problem 25: Spectral Solution of the KdV Soliton Equation
clear; clc; close all;

N = 256;
L = 20 * pi;
x = (-N/2:N/2-1)' * (L / N);
k = [0:N/2-1, 0, -N/2+1:-1]' * (2*pi / L);
ik = 1i * k;
ik3 = (1i * k).^3;

% Initial two-soliton state
u = 0.5 * 2^2 * sech(0.5 * 2 * (x + 10)).^2 + ...
    0.5 * 1^2 * sech(0.5 * 1 * (x - 2)).^2;
uhat = fft(u);

dt = 0.01;
tmax = 10;
nsteps = round(tmax / dt);
E = exp(-ik3 * dt / 2);
E2 = E.^2;

for n = 1:nsteps
    g = -3 * ik;
    a = dt * g .* fft(real(ifft(uhat)).^2);
    b = dt * g .* fft(real(ifft(E .* (uhat + a/2))).^2);
    c = dt * g .* fft(real(ifft(E .* uhat + b/2)).^2);
    d = dt * g .* fft(real(ifft(E2 .* uhat + E .* c)).^2);
    uhat = E2 .* uhat + (E2 .* a + 2*E .* (b + c) + d) / 6;
end

u_final = real(ifft(uhat));
figure('Name', 'KdV Two-Soliton Collision');
plot(x, u, 'k--', 'LineWidth', 1.2); hold on;
plot(x, u_final, 'b-', 'LineWidth', 1.5);
grid on; xlabel('x'); ylabel('u(x, t)');
title('KdV Two-Soliton Spectral Evolution');
legend('t = 0', sprintf('t = %.1f', tmax));
