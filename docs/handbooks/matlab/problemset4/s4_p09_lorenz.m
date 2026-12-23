%% Set 4, Problem 9: Lorenz Sensitivity
clear; clc;
f = @(t,y) [10*(y(2)-y(1)); y(1)*(28-y(3))-y(2); y(1)*y(2)-(8/3)*y(3)];
opt = odeset('RelTol',1e-10,'AbsTol',1e-12);
[~,Y1] = ode45(f, [0 20], [1;1;1], opt);
[~,Y2] = ode45(f, [0 20], [1+1e-8;1;1], opt);
fprintf('Final divergence: %.4f\n', norm(Y1(end,:)-Y2(end,:)));
