# Solutions: Approximation, Transforms and Data Fitting

:::solution of=bspline
**Method.**
:::steps
1. Degree 0: $N_{i,0}(x) = 1$ on $[t_i, t_{i+1})$, else 0.
2. Degree $p$: $N_{i,p} = \dfrac{x - t_i}{t_{i+p} - t_i}N_{i,p-1} + \dfrac{t_{i+p+1} - x}{t_{i+p+1} - t_{i+1}}N_{i+1,p-1}$, omitting a term whose denominator is zero (repeated knots).
3. Eleven knots and degree 3 give $11 - 3 - 1 = 7$ basis functions.
:::

**The problem set's program.**

```matlab-file s3_p06_bspline_basis.m
%% Set 3, Problem 6: Cox-de Boor Cubic B-Spline Basis
clear; clc;
t = [0 0 0 0 1 2 3 4 4 4 4]; x = linspace(0, 4, 200);
N = @(i,p,x) cox(i,p,t,x);
fprintf('Partition of unity check at x=1.5: %.12f\n', sum(arrayfun(@(i) N(i,3,1.5), 1:7)));
function y = cox(i, p, t, x)
    if p == 0, y = double(x >= t(i) & x < t(i+1)); return; end
    d1 = t(i+p)-t(i); d2 = t(i+p+1)-t(i+1);
    y = 0;
    if d1 > 0, y = y + (x - t(i))/d1 .* cox(i, p-1, t, x); end
    if d2 > 0, y = y + (t(i+p+1) - x)/d2 .* cox(i+1, p-1, t, x); end
end
```

```matlab
s3_p06_bspline_basis
```

**Check.** Plot all seven, and check the partition of unity at many points. The recursion goes in a function file of its own:

```matlab-file coxdb.m
function y = coxdb(i, p, t, x)
  % value at x of the i-th B-spline of degree p on the knots t
  if p == 0, y = double(x >= t(i) & x < t(i+1)); return, end
  y = 0; d1 = t(i+p) - t(i); d2 = t(i+p+1) - t(i+1);
  if d1 > 0, y = y + (x - t(i))/d1*coxdb(i, p-1, t, x); end
  if d2 > 0, y = y + (t(i+p+1) - x)/d2*coxdb(i+1, p-1, t, x); end
end
```

```matlab
t = [0 0 0 0 1 2 3 4 4 4 4]; x = linspace(0, 3.999, 400); Nb = zeros(7, numel(x));
for i = 1:7, for j = 1:numel(x), Nb(i, j) = coxdb(i, 3, t, x(j)); end, end
max(abs(sum(Nb) - 1))
plot(x, Nb), grid on, xlabel('x'), title('Cubic B-spline basis')
```

**Discussion.** B-splines are nonnegative, sum to 1, and each is nonzero on only $p+1$ knot intervals, so a spline $\sum c_iN_{i,3}(x)$ is a local convex combination of its coefficients: moving one control point changes the curve only nearby, and the curve stays in the convex hull of the control points. Repeating the end knots four times ('clamping') makes the curve interpolate the first and last coefficients. The recursion is stable, unlike the truncated-power basis $(x - t_i)_+^3$. Note the half-open intervals: at $x = 4$ every $N_{i,0}$ is zero, so the last basis function must be defined separately at the right end; the check stops at 3.999 for that reason.
:::

:::solution of=pade
**Method.**
:::steps
1. Both approximants match the Taylor series of $e^x$ through the $x^4$ term: the Padé error is $-x^5/720 + \dots$, the Taylor error $x^5/120 + \dots$, six times larger.
2. Evaluate both on a fine grid and compare their maximum errors.
:::

**The problem set's program.**

```matlab-file s3_p07_pade_exp.m
%% Set 3, Problem 7: [2/2] Pade vs Degree-4 Taylor for exp(x)
clear; clc;
x = linspace(-2, 2, 500);
R = (1 + x/2 + x.^2/12) ./ (1 - x/2 + x.^2/12);
T = 1 + x + x.^2/2 + x.^3/6 + x.^4/24;
fprintf('Max err Pade(2,2): %.3e\nMax err Taylor(4): %.3e\n', max(abs(R-exp(x))), max(abs(T-exp(x))));
```

```matlab
s3_p07_pade_exp
```

**Check.** The two maximum errors printed are equal, which looks like a mistake but is a coincidence: at $x = 2$ both approximants equal exactly 7, so both errors are $e^2 - 7$. For negative $x$ Padé is far better, by a factor of 26 at $x = -2$; near $x = 1.5$ the two are comparable:

```matlab
x = linspace(-2, 2, 500); R = (1 + x/2 + x.^2/12)./(1 - x/2 + x.^2/12); T = 1 + x + x.^2/2 + x.^3/6 + x.^4/24;
[R(end), T(end), exp(2) - 7]
[abs(R(1) - exp(-2)), abs(T(1) - exp(-2))]
semilogy(x, abs(R - exp(x)), x, abs(T - exp(x))), grid on, legend('Pade [2/2]', 'Taylor 4'), xlabel('x'), ylabel('error')
```

**Discussion.** A rational function can follow the decay of $e^x$ for negative $x$ much longer than a polynomial, which must eventually turn upward like $x^4/24$. Neither is a global approximation: as $x \to -\infty$ the Padé approximant tends to 1, and its poles at $x = 3 \pm i\sqrt3$ limit it on the positive side. That is why `expm` scales the argument down before applying a Padé approximant. The diagonal Padé approximants of $e^x$ are the basis of `expm` with scaling and squaring ({{problem:expmtaylor}}), and in ODE solvers they are the stability functions of the Gauss implicit Runge–Kutta methods ($[1/1]$ is the trapezoidal rule), which satisfy $|R(z)| \le 1$ in the whole left half-plane.
:::

:::solution of=dct
**Method.**
:::steps
1. `dct` computes $Y_k = w_k\sum_{n}y_n\cos\frac{\pi(2n+1)k}{2N}$ with the orthonormal weights $w_0 = \sqrt{1/N}$, $w_k = \sqrt{2/N}$; `idct` inverts it.
2. Sort $|Y_k|$, keep the 13 largest, set the rest to zero, and invert.
3. Because the transform is orthonormal, the relative error equals the norm of the dropped coefficients divided by $\|y\|$ (Parseval).
:::

**The problem set's program.**

```matlab-file s3_p08_dct_compress.m
%% Set 3, Problem 8: DCT Signal Compression
clear; clc;
n = 128; x = linspace(0, 1, n); y = cos(2*pi*x) + 0.3*sin(5*pi*x);
Y = dct(y); [~, idx] = sort(abs(Y), 'descend');
Yk = zeros(size(Y)); k = round(0.1*n); Yk(idx(1:k)) = Y(idx(1:k));
fprintf('Relative reconstruction error (10%% coeffs): %.3e\n', norm(y-idct(Yk))/norm(y));
```

```matlab
s3_p08_dct_compress
```

**Check.** Compare with the FFT, which treats the signal as periodic:

```matlab
n = 128; x = linspace(0, 1, n); y = cos(2*pi*x) + 0.3*sin(5*pi*x);
Y = fft(y); [~, i] = sort(abs(Y), 'descend'); Yk = zeros(size(Y)); Yk(i(1:13)) = Y(i(1:13));
norm(y - real(ifft(Yk)))/norm(y)
C = dct(y); D = sort(abs(C), 'descend'); norm(D(14:end))/norm(y)
```

**Discussion.** The DCT implicitly extends the signal by reflection, which is continuous at the ends, so its coefficients decay fast for any smooth signal; the FFT's periodic extension has a jump here ($y(0) \ne y(1)$ because of the $\sin 5\pi x$ term), and its coefficients decay only like $1/k$. That is why JPEG, MP3 (a modified DCT) and video codecs use cosine transforms. Calculator+'s `dct` is a direct $O(N^2)$ sum; MATLAB's uses an FFT of length $N$ or $2N$, $O(N\log N)$, with the same result.
:::

:::solution of=savgol
**Method.**
:::steps
1. In a window $t = -7, \dots, 7$ fit $a + bt + ct^2$ by least squares: the fitted values are $H\mathbf y$ with the 'hat' matrix $H = V(V^{\mathsf T}V)^{-1}V^{\mathsf T}$.
2. The smoothed value at the centre is the middle row of $H$ times the data, a fixed linear combination: a convolution with weights $\mathbf w = H_{8,:}$.
3. Apply it to the whole signal with `conv(y, w, 'same')`.
:::

**The problem set's program.**

```matlab-file s3_p09_savgol.m
%% Set 3, Problem 9: Savitzky-Golay Local Polynomial Filter
clear; clc; rng(1);
x = linspace(-3, 3, 200)'; y_true = exp(-x.^2); y = y_true + 0.08*randn(size(x));
m = 7; t = (-m:m)'; V = [ones(size(t)), t, t.^2];
H = V * ((V'*V) \ V'); w = H(m+1, :);
y_sm = conv(y, w, 'same');
fprintf('Raw RMSE: %.4f, Smoothed RMSE: %.4f\n', rms(y-y_true), rms(y_sm-y_true));
```

```matlab
s3_p09_savgol
```

**Check.** The weights sum to 1 and reproduce quadratics exactly; compare it with a moving average of the same width on the noise-free curve, where the only error is the distortion of the peak:

```matlab
m = 7; t = (-m:m)'; V = [ones(size(t)), t, t.^2]; H = V*((V'*V)\V'); w = H(m+1, :);
[sum(w), w*(t.^2)]
x = linspace(-3, 3, 200)'; yt = exp(-x.^2);
[max(conv(yt, w, 'same')), max(movmean(yt, 15)), 1]
```

**Discussion.** The Savitzky–Golay filter is a low-pass filter that preserves moments up to the degree of the polynomial, so it keeps peak heights and widths far better than a moving average, which lowers the peak of the clean curve by almost 2%, against 0.03% for Savitzky–Golay. Both cut the noise by about the square root of the number of effective weights. Near the ends, `conv(..., 'same')` pads with zeros, which biases the first and last 7 values; MATLAB's `sgolayfilt` fits shifted polynomials there instead.
:::

:::solution of=fftmul
**Method.**
:::steps
1. Product coefficients are the convolution $c_k = \sum_j p_jq_{k-j}$, which costs $O(n^2)$ directly.
2. Evaluate both polynomials at the $L$-th roots of unity with $L \ge 2n - 1$ (`fft(p, L)` pads with zeros), multiply pointwise, and interpolate back with `ifft`: $O(L\log L)$.
3. Take the real part to remove rounding-level imaginary parts.
:::

**The problem set's program.**

```matlab-file s3_p10_fft_polymul.m
%% Set 3, Problem 10: FFT Polynomial Multiplication
clear; clc;
p = randn(1, 512); q = randn(1, 512); L = length(p) + length(q) - 1;
c_fft = real(ifft(fft(p, L) .* fft(q, L)));
c_conv = conv(p, q);
fprintf('Max difference: %.3e\n', norm(c_fft - c_conv, inf));
```

```matlab
s3_p10_fft_polymul
```

**Check.** The error is a few units of $10^{-14}$, about $\varepsilon\log_2L$ times the size of the coefficients. Without the zero padding the convolution wraps around (cyclic convolution):

```matlab
rng(1); p = randn(1, 8); q = randn(1, 8); c = conv(p, q);
cyc = real(ifft(fft(p).*fft(q)));
norm(cyc - (c(1:8) + [c(9:end) 0]))
```

**Discussion.** The convolution theorem turns the $O(n^2)$ product into $O(n\log n)$, the basis of fast multiplication of polynomials and of large integers (Schönhage–Strassen) and of fast filtering. In floating point the FFT product is accurate in the norm sense but small coefficients of the product lose relative accuracy; for exact integer products, number-theoretic transforms modulo a prime avoid rounding altogether. Calculator+'s `fft` uses radix 2 when $L$ is a power of two and Bluestein's algorithm otherwise; here $L = 1023$.
:::

<!-- phase 11o problems -->

:::solution of=gibbs
**Method.**
:::steps
1. Near the jump the partial sum behaves like $\frac2\pi\mathrm{Si}(2\pi Kx)$, whose maximum $\frac2\pi\mathrm{Si}(\pi) = 1.17898$ does not depend on $K$: the overshoot narrows but never shrinks.
2. The sigma factors average the partial sum over one period of its highest harmonic, a smoothing that damps the overshoot.
3. $\mathrm{Si}(\pi) = \int_0^\pi \frac{\sin t}t\,dt$ by `integral`.
:::

**Program.**

```matlab-file gibbs_sigma.m
%% The Gibbs phenomenon and the Lanczos sigma factors
x = linspace(0, 0.5, 4001);                       % half a period of the square wave sign(sin 2 pi x)
for K = [10 50 250]
    k = 1:2:K;                                     % odd harmonics only
    S = (4/pi) * sum(sin(2*pi*k'*x) ./ k', 1);
    sig = sin(pi*k/(K+1)) ./ (pi*k/(K+1));         % Lanczos sigma factors
    Ss = (4/pi) * sum(sig' .* sin(2*pi*k'*x) ./ k', 1);
    fprintf('K = %3d   max of partial sum %.5f   with sigma factors %.5f\n', K, max(S), max(Ss));
end
fprintf('limit (2/pi) Si(pi) = %.5f\n', 2/pi*integral(@(t) sin(t)./t, 0, pi));
plot(x, S, x, Ss); title('Square wave: partial sum and sigma-smoothed sum');
```

```matlab
gibbs_sigma
```

**Check.** The maximum converges to $1.17898$: an overshoot of $0.179$, which is $9\%$ of the jump from $-1$ to $1$. With the sigma factors it drops to about $1.024$. The width of the overshoot shrinks like $1/K$ — its location is $x \approx 1/(2K)$:

```matlab
x = linspace(0, 0.05, 20001); K = 250; k = 1:2:K; S = (4/pi)*sum(sin(2*pi*k'*x)./k', 1); [~, i] = max(S); x(i)*2*K
```

**Discussion.** The Gibbs phenomenon is the reason Fourier and spectral methods ring near discontinuities and shocks. It is not a numerical error: the partial sums converge pointwise everywhere except at the jump, but not uniformly. Filters such as Lanczos's sigma factors, Fejér averaging or exponential filters trade the overshoot for a smeared jump; the same issue appears in spectral solutions of hyperbolic equations (the KdV and Burgers problems, {{problem:burgers}}).
:::
