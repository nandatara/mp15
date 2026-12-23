%% Problem 5: two-body orbit, Hohmann transfer; RK4 energy drift vs ode45
mu = 398600;                                      % km^3/s^2
f = @(t,s) [s(3); s(4); -mu*s(1:2)/norm(s(1:2))^3];
E = @(S) 0.5*(S(:,3).^2 + S(:,4).^2) - mu./sqrt(S(:,1).^2 + S(:,2).^2);
r1 = 7000;  r2 = 12000;                          % circular orbits (km)
v1 = sqrt(mu/r1);  at = (r1 + r2)/2;
dv1 = sqrt(mu*(2/r1 - 1/at)) - v1;  dv2 = sqrt(mu/r2) - sqrt(mu*(2/r2 - 1/at));
fprintf('Hohmann: dv1 = %.4f km/s, dv2 = %.4f km/s, transfer time %.1f min\n', dv1, dv2, pi*sqrt(at^3/mu)/60)
% fixed-step RK4 on the initial orbit for 50 periods
Per = 2*pi*sqrt(r1^3/mu);  n = 50*100;  h = 50*Per/n;
s = [r1 0 0 v1];  S = zeros(n+1, 4);  S(1,:) = s;
for k = 1:n
  k1 = f(0, s'); k2 = f(0, s' + h/2*k1); k3 = f(0, s' + h/2*k2); k4 = f(0, s' + h*k3);
  s = s + h/6*(k1 + 2*k2 + 2*k3 + k4)';  S(k+1,:) = s;
end
e = E(S);  tr = (0:n)*h/Per;
[t45, S45] = ode45(f, [0 50*Per], [r1 0 0 v1], odeset('RelTol', 1e-10, 'AbsTol', 1e-10));
e45 = E(S45);
fprintf('relative energy drift after 50 orbits: RK4 (100 steps/orbit) %.2e, ode45 tight %.2e (%d points)\n', abs(e(end)/e(1) - 1), abs(e45(end)/e45(1) - 1), numel(t45))
% the transfer: burn at perigee, coast half an ellipse, burn again
[~, Sa] = ode45(f, [0 pi*sqrt(at^3/mu)], [r1 0 0 v1+dv1], odeset('RelTol',1e-9,'AbsTol',1e-9));
sb = Sa(end,:);  sb(3:4) = sb(3:4) + dv2*sb(3:4)/norm(sb(3:4));
[~, Sb] = ode45(f, [0 2*pi*sqrt(r2^3/mu)], sb, odeset('RelTol',1e-9,'AbsTol',1e-9));
th = linspace(0, 2*pi, 200);
figure(1); clf
subplot(1,2,1); plot(r1*cos(th), r1*sin(th), ':', Sa(:,1), Sa(:,2), Sb(:,1), Sb(:,2)); axis equal; title('Hohmann transfer'); legend('orbit 1', 'transfer', 'orbit 2')
subplot(1,2,2); semilogy(tr, abs(e/e(1) - 1) + 1e-17, t45/Per, abs(e45/e45(1) - 1) + 1e-17); legend('RK4', 'ode45'); xlabel('orbits'); title('|E/E_0 - 1|'); grid on
