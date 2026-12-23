%% Problem 21: Boundary Locus Stability Regions for BDF1-BDF6
clear; clc; close all;

th = linspace(0, 2*pi, 1000);
zeta = exp(1i * th);

figure('Name', 'BDF Stability Regions'); hold on;
colors = lines(6);
for k = 1:6
    z = zeros(size(zeta));
    for j = 1:k
        z = z + (1/j) * (1 - 1./zeta).^j;
    end
    plot(real(z), imag(z), 'Color', colors(k,:), 'LineWidth', 1.5, ...
         'DisplayName', sprintf('BDF%d', k));
end
grid on; axis equal; xlim([-5, 15]); ylim([-10, 10]);
xline(0, 'k--'); yline(0, 'k--');
xlabel('Re(z)'); ylabel('Im(z)');
title('BDF1–BDF6 Stability Boundaries (Stable Region is Exterior)');
legend('Location', 'Best');
