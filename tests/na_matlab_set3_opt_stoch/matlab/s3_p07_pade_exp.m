%% Set 3, Problem 7: [2/2] Pade vs Degree-4 Taylor for exp(x)
clear; clc;
x = linspace(-2, 2, 500);
R = (1 + x/2 + x.^2/12) ./ (1 - x/2 + x.^2/12);
T = 1 + x + x.^2/2 + x.^3/6 + x.^4/24;
fprintf('Max err Pade(2,2): %.3e\nMax err Taylor(4): %.3e\n', max(abs(R-exp(x))), max(abs(T-exp(x))));
