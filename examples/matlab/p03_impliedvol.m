%% Problem 3: implied volatility by Newton's method with the analytic vega
S = 100; r = 0.03;
Ncdf = @(d) 0.5*(1 + erf(d/sqrt(2)));
d1f = @(K,T,sg) (log(S./K) + (r + sg.^2/2).*T) ./ (sg.*sqrt(T));
call = @(K,T,sg) S*Ncdf(d1f(K,T,sg)) - K.*exp(-r*T).*Ncdf(d1f(K,T,sg) - sg.*sqrt(T));
vega = @(K,T,sg) S*sqrt(T).*exp(-d1f(K,T,sg).^2/2)/sqrt(2*pi);
K = 70:5:130;  T = [0.1 0.25 0.5 1 1.5 2];
[KK, TT] = meshgrid(K, T);
true_sig = 0.18 + 0.4*(KK/S - 1).^2 - 0.02*TT;    % a synthetic smile, used to make the "market" prices
C = call(KK, TT, true_sig);
IV = zeros(size(C)); its = zeros(size(C));
for i = 1:numel(C)
  sg = sqrt(2*abs(log(S/KK(i)) + r*TT(i))/TT(i));  % Manaster-Koehler start: Newton then converges monotonically
  if sg < 0.05, sg = 0.3; end
  for k = 1:50
    dsg = (call(KK(i),TT(i),sg) - C(i)) / vega(KK(i),TT(i),sg);
    sg = sg - dsg;
    if abs(dsg) < 1e-10*sg, break, end
  end
  IV(i) = sg; its(i) = k;
end
fprintf('max error in the recovered volatility: %.2e, Newton steps %d to %d\n', max(abs(IV(:) - true_sig(:))), min(its(:)), max(its(:)))
bad = find(its == 50);
for i = bad'   % deep in the money: the price hardly depends on sigma, so Newton cannot pin it down
  fprintf('  K = %g, T = %g: time value %.1e, vega %.1e - sigma is ill-determined by the price\n', KK(i), TT(i), C(i) - (S - KK(i)*exp(-r*TT(i))), vega(KK(i),TT(i),IV(i)))
end
figure(1); clf
surf(KK, TT, IV); xlabel('strike K'); ylabel('maturity T'); zlabel('\sigma'); title('implied volatility surface'); colorbar
