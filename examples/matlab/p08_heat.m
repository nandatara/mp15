%% Problem 8: heat in a chip - 5-point stencil, \ vs pcg, and explicit time stepping
n = 40;  h = 1/(n+1);  k = 150;                   % unknowns n x n inside; conductivity W/(m K)
x = h*(1:n);  [XX, YY] = meshgrid(x, x);
q = 5e6*exp(-((XX-0.5).^2 + (YY-0.5).^2)/0.01);  % CPU core heat source (W/m^3, scaled)
% bottom, left, right at 25 C; insulated top (dT/dy = 0, ghost node), rows of the grid are y
e = ones(n,1);  T1 = spdiags([e -2*e e], -1:1, n, n);
Ty = T1;  Ty(n, n-1) = 2;                          % ghost node on the insulated top edge
L = (kron(speye(n), Ty) + kron(T1, speye(n))) / h^2;
b = -q(:)/k - 25*bnd(n)/h^2;
tic; T = L \ b; t1 = toc;
D = spdiags(sqrt([ones(n*(n-1),1); 2*ones(n,1)]), 0, n*n, n*n);   % symmetrize for pcg
idx = reshape(1:n*n, n, n); top = idx(n,:); d = ones(n*n,1); d(top) = 0.5;
As = -spdiags(d,0,n*n,n*n)*L;  bs = -d.*b;
tic; [Tp, fl, rr, it] = pcg(As, bs, 1e-10, 2000); t2 = toc;
fprintf('\\ : %.3f s;  pcg: %d iterations, %.3f s, max difference %.2e;  hottest %.2f C\n', t1, it, t2, max(abs(T - Tp)), max(T))
figure(1); clf; imagesc(x, x, reshape(T, n, n)); axis xy; colorbar; title('steady temperature (C)')
% transient, explicit Euler: stable when alpha*dt/h^2 <= 0.25
alpha = 1e-4;  r = 0.24;  dt = r*h^2/alpha;
U = 25*ones(n*n, 1);
figure(2); clf
for s = 1:400
  U = U + dt*alpha*(L*U + q(:)/k + 25*bnd(n)/h^2);
  if mod(s, 20) == 0, imagesc(x, x, reshape(U, n, n)); axis xy; colorbar; title(sprintf('t = %.1f s  (r = %.2f)', s*dt, r)); drawnow; end
end
U2 = 25*ones(n*n,1); r = 0.26; dt = r*h^2/alpha;
for s = 1:400, U2 = U2 + dt*alpha*(L*U2 + q(:)/k + 25*bnd(n)/h^2); end
fprintf('after 400 steps: r = 0.24 max %.2f C;  r = 0.26 max %.3g C (unstable)\n', max(U), max(abs(U2)))

function v = bnd(n)
% boundary contributions of the fixed 25 C edges (left, right, bottom) for each unknown
B = zeros(n);  B(:,1) = B(:,1) + 1;  B(:,n) = B(:,n) + 1;  B(1,:) = B(1,:) + 1;
v = B(:);
end
