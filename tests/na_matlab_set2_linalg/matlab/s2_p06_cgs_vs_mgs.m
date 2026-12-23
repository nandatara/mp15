%% Set 2, Problem 6: CGS vs. MGS on Lauchli Matrix
clear; clc;
e = 1e-7; A = [1 1 1; e 0 0; 0 e 0; 0 0 e]; [m, n] = size(A);
Qc = zeros(m,n); Qm = A;
for j = 1:n
    v = A(:,j);
    for i = 1:j-1, v = v - (Qc(:,i)'*A(:,j))*Qc(:,i); end
    Qc(:,j) = v / norm(v);
end
for j = 1:n
    Qm(:,j) = Qm(:,j) / norm(Qm(:,j));
    for k = j+1:n, Qm(:,k) = Qm(:,k) - (Qm(:,j)'*Qm(:,k))*Qm(:,j); end
end
fprintf('CGS ortho err: %.3e\nMGS ortho err: %.3e\n', norm(Qc'*Qc-eye(n)), norm(Qm'*Qm-eye(n)));
