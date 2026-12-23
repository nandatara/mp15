%% Set 4, Problem 4: Peaceman-Rachford ADI Sketch
clear; clc;
N = 20; h = 1/(N+1); r = 0.01/h^2; e = ones(N,1); D = spdiags([e,-2*e,e],-1:1,N,N);
A = speye(N) - 0.5*r*D; B = speye(N) + 0.5*r*D;
[x,y] = meshgrid((1:N)*h); U = sin(pi*x).*sin(pi*y);
for k = 1:10, Uh = A \ (U*B'); U = (A \ (B*Uh'))'; end
fprintf('Max temp: %.5f\n', max(U(:)));
