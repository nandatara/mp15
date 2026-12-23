%% Problem 4: robot path through waypoints - polynomial vs spline vs pchip
tw = [0 2 4 6 8 10];
xw = [0 1 3 5 7 8];  yw = [0 3 4 1 5 2];
t = linspace(0, 10, 501);  dt = t(2) - t(1);
px = polyval(polyfit(tw, xw, 5), t);  py = polyval(polyfit(tw, yw, 5), t);    % one degree-5 polynomial
sx = spline(tw, xw, t);  sy = spline(tw, yw, t);
hx = pchip(tw, xw, t);   hy = pchip(tw, yw, t);
names = {'polynomial', 'spline', 'pchip'};  X = {px, sx, hx};  Y = {py, sy, hy};
figure(1); clf
subplot(2,1,1); hold on
for k = 1:3, plot(X{k}, Y{k}); end
plot(xw, yw, 'ko'); legend('polynomial', 'spline', 'pchip', 'waypoints'); title('paths'); grid on; hold off
subplot(2,1,2); hold on
for k = 1:3
  vx = gradient(X{k}, dt); vy = gradient(Y{k}, dt);
  ax = gradient(vx, dt);   ay = gradient(vy, dt);
  jx = gradient(ax, dt);   jy = gradient(ay, dt);
  plot(t, hypot(ax, ay))
  fprintf('%-10s  max speed %.2f  max accel %.2f  rms jerk %.2f\n', names{k}, max(hypot(vx,vy)), max(hypot(ax,ay)), sqrt(mean(jx.^2 + jy.^2)))
end
legend(names); xlabel('t (s)'); ylabel('|a|'); title('acceleration'); grid on; hold off
