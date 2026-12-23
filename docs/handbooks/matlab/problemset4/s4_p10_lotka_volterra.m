%% Set 4, Problem 10: Lotka-Volterra First Integral
clear; clc; a=1; b=0.1; g=1.5; d=0.075;
f = @(t,y) [a*y(1)-b*y(1)*y(2); d*y(1)*y(2)-g*y(2)];
[~,Y] = ode45(f, [0 30], [10;5], odeset('RelTol',1e-9));
H = d*Y(:,1) - g*log(Y(:,1)) + b*Y(:,2) - a*log(Y(:,2));
fprintf('Max drift in H: %.3e\n', max(abs(H - H(1))));
