%% Problem 6: Robertson's stiff chemical kinetics - ode45 vs a stiff solver
f = @(t,y) [-0.04*y(1) + 1e4*y(2)*y(3); 0.04*y(1) - 1e4*y(2)*y(3) - 3e7*y(2)^2; 3e7*y(2)^2];
y0 = [1; 0; 0];
% ode45 is limited by stability, not accuracy: the steps stay tiny
tic; [t1, y1] = ode45(f, [0 40], y0); T1 = toc;
fprintf('ode45 on [0, 40]:    %6d points, %.2f s (to 1e5 it would need millions of steps)\n', numel(t1), T1)
opts = odeset('RelTol', 1e-4, 'AbsTol', [1e-6 1e-10 1e-6], 'Stats', 'on');
tic; [t2, y2] = ode15s(f, [0 1e5], y0, opts); T2 = toc;
fprintf('ode15s on [0, 1e5]: %6d points, %.2f s; y(1e5) = %.6f %.4e %.6f, sum %.10f\n', numel(t2), T2, y2(end,:), sum(y2(end,:)))
tic; [t3, y3] = ode23s(f, [0 40], y0); fprintf('ode23s on [0, 40]:   %6d points, %.2f s; y(40) = %.6f %.4e %.6f\n', numel(t3), toc, y3(end,:))
figure(1); clf
semilogx(t2(2:end), y2(2:end,1), t2(2:end), 1e4*y2(2:end,2), t2(2:end), y2(2:end,3)); grid on
legend('y_1', '10^4 y_2', 'y_3'); xlabel('t'); title('Robertson problem (ode15s)')
