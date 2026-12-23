# Solutions to the Sample Problems

:::solution of=temp-table
**Method.**
:::steps
1. Make the Celsius values as a column with the colon operator and a transpose.
2. Convert all of them at once: the formula works on the whole vector.
3. Put the two columns side by side with `[C F]`.
:::

```matlab
C = (0:10:100)';
F = 9/5*C + 32;
[C F]
```

**Discussion.** No loop is needed: arithmetic on a vector acts on every element. For a table with headings use
`fprintf('%5d %7.1f\n', [C F]')`, which takes the columns of its argument in turn, hence the transpose.
:::

:::solution of=parachutist
**Method.**
:::steps
1. Store the constants $g$, $m$ and $c_d$.
2. Make the times `t = 0:2:12` and evaluate $v$ on the whole vector; use `.*` nowhere, since only scalars multiply the vector.
3. As $t \to \infty$, $\tanh \to 1$, so the terminal velocity is $\sqrt{gm/c_d}$.
:::

```matlab
g = 9.81; m = 68.1; cd = 0.25;
t = 0:2:12;
v = sqrt(g*m/cd) * tanh(sqrt(g*cd/m)*t);
[t' v']
vt = sqrt(g*m/cd)
%=> 51.6
```

**Check.** After $12$ s she has reached $v(12)/v_t \approx 98\%$ of terminal velocity, as the table shows; the
time constant is $\sqrt{m/(g c_d)} \approx 5.3$ s.
:::

:::solution of=taylor-exp
**Method.**
:::steps
1. Write a function file that keeps adding terms in a `while` loop. Each term is the previous one times $x/k$, which avoids computing $k!$ and $x^k$ separately.
2. Stop when the term is below `1e-16` times the sum in size.
3. Compare with `exp(x)` by the relative error.
:::

```matlab-file expser.m
function [s, n] = expser(x)
% EXPSER  e^x by its Maclaurin series; n is the number of terms used.
s = 1; term = 1; n = 1;
while abs(term) > 1e-16*abs(s)
  term = term*x/n;
  s = s + term;
  n = n + 1;
end
end
```

```matlab
for x = [1 10 -10]
  [s, n] = expser(x);
  fprintf('x = %4d: %3d terms, relative error %.1e\n', x, n, abs(s - exp(x))/exp(x))
end
```

**Discussion.** For $x = 1$ and $x = 10$ the error is at the level of rounding. For $x = -10$ the terms
alternate in sign and grow to $10^{10}/10! \approx 2756$ before they shrink, while the sum is
$e^{-10} \approx 4.5\times10^{-5}$: the rounding errors of the large terms, about $2756 \times 10^{-16}$, are
about $10^{-8}$ of the answer. This is *cancellation*. The cure is to sum the series for $e^{10}$ and take
the reciprocal: `1/expser(10)` is accurate to full precision.
:::

:::solution of=bisection
**Method.**
:::steps
1. Check that $f(a)$ and $f(b)$ have opposite signs; otherwise there may be no root in $[a,b]$.
2. Halve the interval, keep the half where the sign changes, and count the halvings.
3. Stop when the interval is shorter than `2*tol`; its midpoint is then within `tol` of a root.
:::

```matlab-file bisect.m
function [r, n] = bisect(f, a, b, tol)
% BISECT  a root of f in [a, b] to within tol, and the number of halvings.
fa = f(a);
if fa*f(b) > 0, error('f(a) and f(b) must have opposite signs'), end
n = 0;
while (b - a)/2 > tol
  c = (a + b)/2; fc = f(c); n = n + 1;
  if fa*fc <= 0
    b = c;
  else
    a = c; fa = fc;
  end
end
r = (a + b)/2;
end
```

```matlab
f = @(x) x.^3 - 2*x - 5;
[r, n] = bisect(f, 2, 3, 1e-10)
f(r)
```

**Check.** The interval halves each time, so $n = \lceil \log_2 (1/2\times10^{-10}) \rceil$:

```matlab
ceil(log2((3 - 2)/(2*1e-10)))
fzero(f, [2 3]) - r
```

**Discussion.** Bisection gains one binary digit per step, slowly but surely: it cannot fail once a sign change
is found. Wallis used this equation in 1685 to show Newton's method; Newton's method from $x_0 = 2$ needs
only five steps.
:::

:::solution of=ammonia
**Method.**
:::steps
1. Write $g(x, P) = \dfrac{4x^2(2-x)^2}{(1-x)(3-x)^3} - K_p P^2$ as an anonymous function, and its derivative $g'(x)$ by the quotient rule.
2. Bisect on $(0,1)$: $g \to -K_pP^2 < 0$ as $x \to 0$ and $g \to +\infty$ as $x \to 1$, so there is a sign change.
3. Newton's method needs a good start: start each pressure from the root at the pressure before (*continuation*).
4. Record the step sizes $|x_{k+1} - x_k|$ at $P = 200$ and plot them with `semilogy`.
:::

```matlab
Kp = 1.45e-5;
g  = @(x, P) 4*x.^2.*(2-x).^2./((1-x).*(3-x).^3) - Kp*P^2;
dg = @(x) (8*x.*(2-x).^2 - 8*x.^2.*(2-x))./((1-x).*(3-x).^3) + 4*x.^2.*(2-x).^2.*((3-x).^3 + 3*(1-x).*(3-x).^2)./((1-x).*(3-x).^3).^2;
P = [10 50 100 200 300 400 500]; x = 0.5;
for k = 1:numel(P)
  a = 1e-9; c = 1 - 1e-9;
  for it = 1:50, m = (a+c)/2; if g(a,P(k))*g(m,P(k)) <= 0, c = m; else, a = m; end, end
  for it = 1:30, dx = g(x,P(k))/dg(x); x = x - dx; if abs(dx) < 1e-14, break, end, end
  fprintf('P = %3d atm: bisection %.8f  Newton %.8f (%d steps)  fzero %.8f\n', P(k), m, x, it, fzero(@(y) g(y,P(k)), [1e-9 1-1e-9]))
end
```

The convergence at $200$ atm, from a deliberately poor start for Newton:

```matlab
eb = []; en = []; a = 1e-9; c = 1 - 1e-9; xo = 0.5;
for it = 1:40, m = (a+c)/2; if g(a,200)*g(m,200) <= 0, c = m; else, a = m; end, eb(end+1) = abs(m - xo); xo = m; end
x = 0.5; for it = 1:8, xn = x - g(x,200)/dg(x); en(end+1) = abs(xn - x); x = xn; end
semilogy(1:40, eb, 'o-', 1:8, en, 's-'), grid on
legend('bisection', 'Newton'), xlabel('k'), ylabel('|x_{k+1} - x_k|')
```

**Discussion.** Bisection's steps halve every time: a straight line on the logarithmic plot, one digit every
$3.3$ steps. Newton's steps square: the number of correct digits doubles, and the curve plunges. But Newton's
method from $x_0 = 0.5$ diverges at high pressure, where $g$ rises steeply near $x = 1$: try it. Continuation,
or a few bisection steps first (which is what `fzero` does), makes it safe.
:::

:::solution of=truss
**Method.**
:::steps
1. Number the joints (1–8 along the deck, 9–15 along the top) and list the bars as pairs of joints.
2. For bar $m$ from joint $i$ to joint $j$, with direction cosines $c$ and $s$, its tension $f_m$ pulls joint $i$ by $f_m(c, s)$ and joint $j$ by $-f_m(c, s)$. Put $c$, $s$ in rows $2i-1$, $2i$ and $-c$, $-s$ in rows $2j-1$, $2j$ of column $m$.
3. Add columns for the reactions: $R_{x1}$, $R_{y1}$ at joint 1 and $R_{y8}$ at joint 8. That makes 30 equations in 30 unknowns.
4. The right side is minus the loads: a downward load $P$ at joint $i$ puts $+P$ in row $2i$.
5. Solve with `\`, after `sparse` (85 of the 900 entries are nonzero).
:::

```matlab
X = [0:7 0.5:1:6.5]; Y = [zeros(1,8) ones(1,7)];
bars = [(1:7)' (2:8)'; (9:14)' (10:15)'];
for k = 1:7, bars = [bars; k 8+k; 8+k k+1]; end
nb = size(bars, 1)
A = zeros(30, nb + 3);
for m = 1:nb
  i = bars(m,1); j = bars(m,2); L = hypot(X(j)-X(i), Y(j)-Y(i));
  c = (X(j)-X(i))/L; s = (Y(j)-Y(i))/L;
  A(2*i-1,m) = c; A(2*i,m) = s; A(2*j-1,m) = -c; A(2*j,m) = -s;
end
A(1,nb+1) = 1; A(2,nb+2) = 1; A(16,nb+3) = 1;
b = zeros(30, 1); b(2:2:16) = [0 10 20 30 30 20 10 0];
f = sparse(A)\b;
reactions = f(nb+1:end)'
[fmax, k] = max(abs(f(1:nb))); fprintf('largest force %.1f kN in bar %d (joints %d-%d)\n', f(k), k, bars(k,:))
cond(A)
```

**Check.** The vertical reactions are $60$ kN each, half the total load of $120$ kN, as the symmetry demands,
and there is no horizontal reaction. The largest force, $140$ kN of tension, is in the middle of the bottom
chord, where the bending moment of a simply supported beam is largest.

Now remove the diagonal in column 16:

```matlab
A2 = A; A2(:,16) = 0;
cond(A2)
f2 = A2\b;
%=> Warning
```

**Discussion.** The truss is *statically determinate*: $2j = m + r$ ($30 = 27 + 3$), so every bar is needed.
Without one diagonal a panel becomes a parallelogram that can shear freely; the truss is a *mechanism*, the
matrix is singular, and `\` warns that the answer means nothing. A condition number of about 26 for the whole
truss means the forces lose at most two of their sixteen digits.
:::
