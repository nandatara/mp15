%% Problem 12: Levenberg-Marquardt for Pharmacokinetic Fitting
clear; clc; close all;

rng(7);
t = linspace(0, 10, 30)';
theta_true = [5.0; 1.2; 2.0; 0.2];
model = @(th, t) th(1)*exp(-th(2)*t) + th(3)*exp(-th(4)*t);
y = model(theta_true, t) + 0.05 * randn(size(t));

th = [4.0; 0.8; 1.5; 0.1];  % initial guess
mu = 1e-2;
for k = 1:50
    r = model(th, t) - y;
    J = [exp(-th(2)*t), -th(1)*t.*exp(-th(2)*t), ...
         exp(-th(4)*t), -th(3)*t.*exp(-th(4)*t)];
    step = -(J'*J + mu*eye(4)) \ (J'*r);
    th_new = th + step;
    r_new = model(th_new, t) - y;
    if norm(r_new) < norm(r)
        th = th_new;
        mu = max(mu / 3, 1e-10);
        if norm(step) < 1e-8, break; end
    else
        mu = mu * 5;
    end
end

fprintf('True: [%.3f, %.3f, %.3f, %.3f]\n', theta_true);
fprintf('Fit : [%.3f, %.3f, %.3f, %.3f] (%d iters)\n', th, k);
