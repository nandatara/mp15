%% Problem 9: Colebrook-White Friction Factor
clear; clc;

eps_D = 1e-4;
Re = 1e5;
a = eps_D / 3.7;
b = 2.51 / Re;

% Fixed-point iteration on u = 1/sqrt(f)
u_fp = 7;
for k = 1:20
    u_next = -2 * log10(a + b * u_fp);
    if abs(u_next - u_fp) < 1e-12, break; end
    u_fp = u_next;
end
fprintf('Fixed-point: f = %.10f in %d iters\n', 1/u_fp^2, k);

% Newton-Raphson on F(u) = u + 2*log10(a + b*u) = 0
u_nr = 7;
for k = 1:20
    F  = u_nr + 2 * log10(a + b * u_nr);
    dF = 1 + (2 * b) / (log(10) * (a + b * u_nr));
    du = -F / dF;
    u_nr = u_nr + du;
    if abs(du) < 1e-12, break; end
end
fprintf('Newton     : f = %.10f in %d iters\n', 1/u_nr^2, k);
