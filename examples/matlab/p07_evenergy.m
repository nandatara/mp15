%% Problem 7: energy used by an electric vehicle over a drive cycle
rho = 1.2; Cd = 0.28; Af = 2.3; Cr = 0.01; m = 1800; g = 9.81;
Pv = @(v) 0.5*rho*Cd*Af*v.^3 + Cr*m*g*v;          % W, v in m/s
v  = @(t) 15 + 10*sin(2*pi*t/600) + 5*sin(2*pi*t/97); % a smooth 30-minute cycle (m/s)
Pt = @(t) Pv(v(t));  T = 1800;
% composite Simpson
n = 200; x = linspace(0, T, n+1); hS = T/n;
ES = hS/3*(Pt(x(1)) + 4*sum(Pt(x(2:2:end-1))) + 2*sum(Pt(x(3:2:end-2))) + Pt(x(end)));
% Gauss-Legendre with nodes and weights from the Golub-Welsch eigenvalue problem, on 30 panels
nG = 5; bb = (1:nG-1)./sqrt(4*(1:nG-1).^2 - 1); [V, D] = eig(diag(bb,1) + diag(bb,-1));
xg = diag(D); wg = 2*V(1,:)'.^2;
edges = linspace(0, T, 31); EG = 0;
for k = 1:30, a = edges(k); c = edges(k+1); EG = EG + (c-a)/2*sum(wg.*Pt((c-a)/2*xg + (a+c)/2)); end
EI = integral(Pt, 0, T);
fprintf('Simpson %.6f kWh, Gauss-Legendre %.6f kWh, integral %.6f kWh\n', ES/3.6e6, EG/3.6e6, EI/3.6e6)
% noisy measurements at uneven times
ts = sort([0 T rand(1, 150)*T]);  Pm = Pt(ts) .* (1 + 0.08*randn(size(ts)));
Et  = trapz(ts, Pm);
Psm = smoothdata(Pm, 'gaussian', 40, 'SamplePoints', ts);  Es = trapz(ts, Psm);
Esp = integral(@(t) spline(ts, Psm, t), 0, T);
fprintf('measured: trapz %.4f kWh, smoothed + trapz %.4f kWh, smoothed + spline %.4f kWh (exact %.4f)\n', Et/3.6e6, Es/3.6e6, Esp/3.6e6, EI/3.6e6)
figure(1); clf; plot(ts, Pm/1000, '.', ts, Psm/1000, linspace(0,T,500), Pt(linspace(0,T,500))/1000, ':')
legend('measured', 'smoothdata', 'true'); xlabel('t (s)'); ylabel('P (kW)'); title('drive power'); grid on
