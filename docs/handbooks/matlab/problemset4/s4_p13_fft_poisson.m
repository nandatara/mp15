%% Set 4, Problem 13: 2D Fast Poisson Solver
clear; clc;
N = 64; L = 2*pi; x = (0:N-1)*L/N; [X,Y] = meshgrid(x);
f = 2*sin(X).*cos(Y); k = [0:N/2-1, 0, -N/2+1:-1]; [KX,KY] = meshgrid(k);
K2 = KX.^2 + KY.^2; K2(1,1) = 1;
uhat = fft2(f) ./ K2; uhat(1,1) = 0; u = real(ifft2(uhat));
fprintf('Max err vs exact sin(x)cos(y): %.3e\n', max(abs(u(:) - sin(X(:)).*cos(Y(:)))));
