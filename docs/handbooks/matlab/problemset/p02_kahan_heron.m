%% Problem 2: Catastrophic Cancellation in Heron's Formula
clear; clc;

a = 1e8;
b = 1e8 + 1e-7;
c = 2e-7;

% Standard Heron's formula
s = (a + b + c) / 2;
A_std = sqrt(max(0, s * (s - a) * (s - b) * (s - c)));

% Kahan's stabilized Heron's formula (sorted: s1 >= s2 >= s3)
sides = sort([a, b, c], 'descend');
x = sides(1); y = sides(2); z = sides(3);
A_kahan = 0.25 * sqrt((x + (y + z)) * (z - (x - y)) * (z + (x - y)) * (x + (y - z)));

fprintf('Standard Heron Area : %.15e\n', A_std);
fprintf('Kahan Heron Area    : %.15e\n', A_kahan);
if exist('vpa', 'file')
    av = vpa(1e8); bv = vpa(1e8) + vpa('1e-7'); cv = vpa('2e-7');
    sv = (av + bv + cv) / 2;
    A_ref = double(sqrt(sv * (sv - av) * (sv - bv) * (sv - cv)));
    fprintf('VPA Reference Area  : %.15e\n', A_ref);
    fprintf('Rel. Error (Std)    : %.3e\n', abs(A_std - A_ref)/A_ref);
    fprintf('Rel. Error (Kahan)  : %.3e\n', abs(A_kahan - A_ref)/A_ref);
end
