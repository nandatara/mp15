%% Set 4, Problem 12: Linear Shooting Method
clear; clc;
[~,U1] = ode45(@(x,y) [y(2); y(1)+x], [0 1], [0;0]);
[~,U2] = ode45(@(x,y) [y(2); y(1)],   [0 1], [0;1]);
s = (1 - U1(end,1)) / U2(end,1);
fprintf('Required initial slope y''(0) = %.8f\n', s);
