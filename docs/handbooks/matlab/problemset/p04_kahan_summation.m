%% Problem 4: Summation Algorithms & Kahan Compensation
clear; clc;

N = 1e6;
k = 1:N;
s_double = sum(1 ./ double(k));

% Single precision forward
s_fwd = single(0);
for i = 1:N
    s_fwd = s_fwd + single(1)/single(i);
end

% Single precision backward (smallest to largest)
s_bwd = single(0);
for i = N:-1:1
    s_bwd = s_bwd + single(1)/single(i);
end

% Single precision Kahan summation
s_kahan = single(0);
c = single(0);
for i = 1:N
    y = single(1)/single(i) - c;
    t = s_kahan + y;
    c = (t - s_kahan) - y;
    s_kahan = t;
end

fprintf('Double reference : %.10f\n', s_double);
fprintf('Single forward   : %.10f (err = %.3e)\n', s_fwd, abs(double(s_fwd)-s_double));
fprintf('Single backward  : %.10f (err = %.3e)\n', s_bwd, abs(double(s_bwd)-s_double));
fprintf('Single Kahan     : %.10f (err = %.3e)\n', s_kahan, abs(double(s_kahan)-s_double));
