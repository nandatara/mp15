%% Problem 10: denoising a chord with the FFT; spectral leakage and the Hann window
fs = 4000;  N = 4000;  t = (0:N-1)/fs;
clean = sin(2*pi*262*t) + 0.8*sin(2*pi*330*t) + 0.6*sin(2*pi*392*t);    % C major chord
x = clean + 0.5*sin(2*pi*60*t) + 0.6*randn(1, N);                        % hum and noise
X = fft(x);  f = (0:N/2)*fs/N;
P1 = abs(X(1:N/2+1))/N;  P1(2:end-1) = 2*P1(2:end-1);                    % single-sided amplitude
[~, ix] = sort(P1, 'descend');  fprintf('strongest peaks: %s Hz\n', mat2str(sort(f(ix(1:4)))))
% keep only bins near the chord's notes (and their mirror images)
keep = false(1, N);
for f0 = [262 330 392], keep(abs((0:N-1)*fs/N - f0) < 3 | abs((0:N-1)*fs/N - (fs - f0)) < 3) = true; end
Y = X;  Y(~keep) = 0;  y = ifft(Y);
fprintf('error vs the clean chord: noisy %.3f, FFT-filtered %.3f\n', norm(x - clean)/norm(clean), norm(y - clean)/norm(clean))
[b, a] = butter(4, [240 420]/(fs/2), 'bandpass');  yb = filtfilt(b, a, x);
fprintf('Butterworth band-pass 240-420 Hz: error %.3f\n', norm(yb - clean)/norm(clean))
figure(1); clf
subplot(2,1,1); plot(f, P1); xlim([0 600]); xlabel('f (Hz)'); title('single-sided amplitude spectrum'); grid on
subplot(2,1,2); plot(t(1:200), x(1:200), ':', t(1:200), y(1:200), t(1:200), clean(1:200), '--'); legend('noisy', 'filtered', 'clean'); xlabel('t (s)')
% leakage: 10.5 cycles in the window
n = 64;  k = 0:n-1;  s = sin(2*pi*10.5*k/n);
Sr = abs(fft(s));  Sh = abs(fft(s .* hann(n)'));
figure(2); clf; stem(0:n/2, Sr(1:n/2+1)/max(Sr)); hold on; stem(0:n/2, Sh(1:n/2+1)/max(Sh)); hold off
legend('rectangular', 'Hann'); xlabel('bin'); title('spectral leakage, 10.5 cycles')
