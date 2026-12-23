%% Set 2, Problem 20: Gershgorin Discs
clear; clc; close all;
A = [5 0.5 0.2; 0.1 -2 0.4; 0.3 0.2 3+2i];
th = linspace(0, 2*pi, 200); figure; hold on;
for i = 1:size(A,1)
    r = sum(abs(A(i,:))) - abs(A(i,i));
    plot(real(A(i,i)) + r*cos(th), imag(A(i,i)) + r*sin(th), 'b-');
end
ev = eig(A); plot(real(ev), imag(ev), 'rx', 'MarkerSize', 10, 'LineWidth', 2);
axis equal; grid on; title('Gershgorin Discs and Eigenvalues');
