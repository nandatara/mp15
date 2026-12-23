# Plotting

A good plot is often the quickest way to understand a result, and to notice when it is wrong. This section
shows how to draw curves, put several plots in one figure, use logarithmic scales, draw surfaces and contours,
show matrices as images, and save what you have drawn.

## Line plots

`plot(x, y)` joins the points $(x_k, y_k)$ with straight lines. With enough points the result looks smooth;
`linspace(a, b, n)` makes them.

```matlab
x = linspace(0, 2*pi, 200);
plot(x, sin(x))
```

A third argument, the *line specification*, sets the colour, the line style and the marker, in any order:

- colours: `b` blue, `r` red, `g` green, `k` black, `m` magenta, `c` cyan, `y` yellow;
- lines: `-` solid, `--` dashed, `:` dotted, `-.` dash-dot;
- markers: `o` circle, `s` square, `*` star, `+` plus, `.` point, `d` diamond, `^` triangle.

Name–value pairs such as `'LineWidth', 2` or `'MarkerSize', 8` follow the specification.

```matlab
t = 0:0.5:10;
v = 53.44*tanh(0.1836*t);
plot(t, v, 'ro-', 'LineWidth', 1.5, 'MarkerSize', 5)
```

## Labels, legends and grids

Every plot you show someone else needs labelled axes with units, and a legend if there is more than one curve.
`hold on` keeps the current plot so that the next `plot` adds to it; `hold off` ends that.

```matlab
x = linspace(0, 2*pi, 200);
plot(x, sin(x), 'b-'), hold on
plot(x, cos(x), 'r--')
hold off
xlabel('x (radians)'), ylabel('value'), title('Sine and cosine')
legend('sin x', 'cos x'), grid on
```

Several curves can also be drawn by one `plot` call, as pairs `x1, y1, x2, y2, …`, or by giving a matrix whose
columns are the curves.

```matlab
x = linspace(-1, 1, 101)';
plot(x, [x, x.^2, x.^3, x.^4]), grid on
legend('x', 'x^2', 'x^3', 'x^4', 'Location', 'southeast')
```

Labels understand a little TeX: `x^2`, `x_k`, `\alpha`, `\pi` and the other Greek letters.

:::note Axis limits
`axis([xmin xmax ymin ymax])`, `xlim([a b])` and `ylim([a b])` set the limits; `axis equal` makes one unit
the same length on both axes, so circles look round; `axis tight` fits the limits to the data.
:::

## Several plots in one figure

`subplot(m, n, k)` divides the figure into an $m\times n$ grid and makes the $k$-th panel current, counting
along the rows. Later plots go into the current panel until you clear the figure with `clf`, which you need
before drawing a single plot again. `figure` opens a new figure window and `figure(n)` returns to figure $n$.

```matlab
t = linspace(0, 4*pi, 400);
subplot(2, 2, 1), plot(t, sin(t)), title('sin t')
subplot(2, 2, 2), plot(t, sin(t).^2), title('sin^2 t')
subplot(2, 2, 3), plot(t, exp(-0.2*t).*sin(t)), title('damped')
subplot(2, 2, 4), plot(sin(t), cos(3*t)), axis equal, title('Lissajous')
```

Other kinds of plot take the same arguments as `plot`: `stem` for sequences, `bar` for bar charts, `stairs`
for piecewise-constant data, `scatter` for points without lines, and `histogram` for the distribution of data.

```matlab
k = 0:15;
subplot(1, 2, 1), stem(k, 0.8.^k), title('0.8^k')
rng(1); subplot(1, 2, 2), histogram(randn(1000, 1), 25), title('1000 normal numbers')
```

## Logarithmic scales

When a quantity varies over many orders of magnitude, a logarithmic axis shows it properly. `semilogy` uses a
log scale for $y$, `semilogx` for $x$, and `loglog` for both. On a `semilogy` plot exponential decay is a
straight line; on a `loglog` plot a power law $y = Cx^p$ is a straight line of slope $p$, which is how one reads
off the order of convergence of a numerical method.

```matlab
clf
h = 10.^(-(1:8));
err = abs((exp(1 + h) - exp(1))./h - exp(1));
loglog(h, err, 'o-'), grid on
xlabel('step h'), ylabel('error'), title('Forward difference for (e^x)'' at x = 1')
```

The error falls like $h$ until $h \approx 10^{-8}$, where rounding errors, which grow like $\varepsilon/h$, take
over.

## Surfaces and contours

A function of two variables needs a grid of points. `meshgrid(x, y)` turns two vectors into two matrices `X`
and `Y` holding the $x$ and $y$ coordinates of every grid point, so that `Z = f(X, Y)` with element-wise
operators evaluates the function everywhere at once.

```matlab
[X, Y] = meshgrid(linspace(-2, 2, 41));
Z = X.*exp(-X.^2 - Y.^2);
surf(X, Y, Z), xlabel('x'), ylabel('y'), zlabel('z')
colorbar, view(-35, 30)
```

`mesh` draws the grid lines only; `view(az, el)` sets the viewing angles in degrees, and `shading interp`
smooths the colours. A contour plot shows the same function from above, as lines of constant height:

```matlab
[X, Y] = meshgrid(linspace(-2, 2, 81));
Z = X.*exp(-X.^2 - Y.^2);
contour(X, Y, Z, 20), axis equal, colorbar, title('Contours of x e^{-x^2-y^2}')
```

`contourf` fills the regions between the lines, and `quiver(X, Y, U, V)` draws arrows, for example a gradient
field.

## Matrices as images

`imagesc(A)` shows a matrix as an image, one coloured cell per element, which is a good way to see its
structure. `spy(A)` shows where the nonzero elements of a sparse matrix are.

```matlab
subplot(1, 2, 1), imagesc(hilb(12)), colorbar, axis equal tight, title('hilb(12)')
subplot(1, 2, 2), spy(delsq(numgrid('S', 8))), title('2-D Laplacian')
```

`colormap` chooses the colours: `parula` (the default), `gray`, `hot`, `jet` and others. `imshow` shows an
image loaded with `imread` (Section 7).

## Animation

Drawing the same plot repeatedly with a short pause makes an animation. `drawnow` shows the current state of
the figure at once, instead of at the end of the program.

```matlab
clf
x = linspace(0, 2*pi, 200);
for k = 0:4
  plot(x, sin(x - k*pi/8)), ylim([-1.2 1.2]), title(sprintf('Frame %d', k))
  drawnow
end
```

## Saving figures

Each figure has a **Save PNG** button above it, which downloads the figure as an image. In a program,
`saveas(gcf, 'name.png')` does the same; `gcf` means *the current figure*. **Save session** downloads the whole
command window as a text file.

## Summary

- `plot(x, y, 'r--o')` with `xlabel`, `ylabel`, `title`, `legend`, `grid on`; `hold on` to add curves.
- `subplot(m, n, k)` for several panels; `figure(n)` for several windows.
- `semilogy` and `loglog` for data over many orders of magnitude.
- `meshgrid`, then `surf`, `mesh`, `contour`, `contourf`; `imagesc` and `spy` for matrices.
- `drawnow` for animation; Save PNG or `saveas` to keep a figure.
