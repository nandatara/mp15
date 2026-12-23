%% Set 4, Problem 2: Lax-Wendroff 1D Advection
clear; clc;
N = 100; dx = 1/N; x = (0:N-1)'*dx; nu = 0.8; u = exp(-100*(x-0.5).^2);
for k = 1:50
    u = u - 0.5*nu*(circshift(u,-1)-circshift(u,1)) + 0.5*nu^2*(circshift(u,-1)-2*u+circshift(u,1));
end
fprintf('Peak amplitude after 50 steps: %.4f\n', max(u));
