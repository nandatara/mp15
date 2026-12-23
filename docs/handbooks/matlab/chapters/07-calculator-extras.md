# Calculator+ Extras

The MATLAB tab of Calculator+ is not MATLAB, but a MATLAB-language interpreter written for this calculator. It
runs the programs of this handbook, and most teaching programs, unchanged, and it adds a few things MATLAB does
not have: arithmetic to any number of digits, a bridge to APL, and these handbooks. This section says what it
does, what it does not, and how to use the extras.

## What the MATLAB tab does, and does not

It knows the language: matrices and their operators, indexing, `if`, `for`, `while`, `switch`, `try`, scripts,
function files and local functions, anonymous functions, structures, cell arrays and text. It has nearly 500
functions, listed in the appendix: elementary and special functions, linear algebra (dense and sparse),
polynomials, interpolation, quadrature, ODE solvers, optimization, Fourier analysis and filters, statistics,
and 2-D and 3-D graphics.

There are limits, which you will meet only occasionally:

- Arrays have at most two dimensions, so colour images are converted to grey.
- There are no classes (`classdef`), no Simulink, and only the parts of the toolboxes that the problems need,
  such as `linprog`, `butter`, `normcdf` and `pdist2`.
- Sparse matrices are stored in full and are fast up to a few thousand unknowns.
- The random numbers have the same statistics as MATLAB's, but `rng(42)` gives a different sequence, so random
  examples print different digits from a MATLAB run.
- Some functions are simpler than MATLAB's: `ode15s` is a Rosenbrock method, not MATLAB's NDF method, and step
  counts differ, although the answers agree to the tolerances asked for.

If a function you need is missing, the message says *Unrecognized function or variable*. Missing functions
are added as programs need them; many of those in the appendix were added for the problems of this handbook.

## Arithmetic to any number of digits

`digits(n)` switches the whole interpreter to decimal arithmetic with `n` significant digits; `digits(0)`, or
`digits(16)`, returns to ordinary doubles. Every operation and most functions then work in decimal, so you can
run an unchanged program at 50 digits and see how much of its double-precision answer was rounding error.

```matlab
0.1 + 0.2 == 0.3
digits(40)
0.1 + 0.2 == 0.3
sqrt(2)
digits(0)
```

In decimal arithmetic $0.1$ is exact, so the comparison that fails in binary succeeds. A more telling example
is a badly conditioned linear system. The Hilbert matrix of order 10, $a_{ij} = 1/(i + j - 1)$, has condition
number about $10^{13}$, so in double precision about 13 of the 16 digits of the solution are lost:

```matlab
n = 10; A = 1./((1:n)' + (1:n) - 1); b = A*ones(n, 1);
x = A\b; max(abs(x - 1))
digits(40)
A = 1./((1:n)' + (1:n) - 1); b = A*ones(n, 1);
x = A\b; max(abs(x - 1))
digits(0)
```

At 40 digits the same three lines give the solution with about 27 correct digits: the loss of 13 digits is a
property of the problem, not of the method, and it is the same at any precision. `vpa(x, d)` shows a single
value to `d` digits without changing the mode:

```matlab
vpa(pi, 40)
vpa(exp(1), 30)
```

:::note Which functions run in decimal
Numbers typed in the program become decimal, and arithmetic, powers, `sqrt`, `exp`, `log`, the
trigonometric functions, `sum`, `prod`, `\`, `inv`, `det` and `lu` keep them decimal. Values made by other
functions are ordinary doubles: that is why the example builds the Hilbert matrix from its formula instead of
calling `hilb`, which would give the double-precision matrix and the double-precision answer. Functions that are
not yet available in decimal, such as `eig` or `ode45`, convert their arguments to double and say nothing.
Check a result that matters by comparing two precisions.
:::

## The APL bridge

Calculator+ also has an APL tab, and the two interpreters can exchange values. In MATLAB, `apl('expression')`
evaluates APL and returns the result as a MATLAB value, and `apl('name', value)` gives an APL variable a value:

```matlab
apl('+/⍳100')
apl('M', magic(4));
apl('+/M')
apl('⍉M')
```

In the APL tab, `⎕MATLAB 'x'` fetches the MATLAB variable `x`, and `'x' ⎕MATLAB value` sets it. Numbers,
text and matrices of rank up to 2 pass both ways; nested APL arrays become cell arrays.

## Loading data, images and sound

**Load files…** reads files from your computer into the browser:

- `.m` files become scripts and functions you can run and edit;
- data files (`.txt`, `.csv`, `.dat`) are read with `readmatrix('name.csv')`, `load('name.txt')` or
  `importdata`;
- images are read with `imread('photo.jpg')`, as a grey-level matrix, and shown with `imshow` or `imagesc`;
- WAV sound is read with `[y, Fs] = audioread('clip.wav')` and played with `sound(y, Fs)`.

```text
>> A = readmatrix('measurements.csv');     % a matrix of numbers
>> img = im2double(imread('moon.png'));    % grey levels between 0 and 1
>> [y, Fs] = audioread('note.wav'); sound(y, Fs)
```

Files stay in the browser until you remove them with ×. Nothing is uploaded anywhere: everything runs on your
own computer.

## Saving your work

- **Save PNG**, above each figure, downloads the figure as an image; `saveas(gcf, 'name.png')` does it from a
  program.
- **Save session** downloads the command window, input and output, as a text file.
- The ⇩ button in the editor downloads the file you are editing.

## The Handbooks tab

This handbook lives in the Handbooks tab, next to the MATLAB tab. Every example has a **Run** button that runs
it in the MATLAB tab, and every program file an **Open** button that opens it in the editor; the problems can be
filtered by grade, and the search box finds any word. The same tab shows the two MP-15 handbooks, the Owner's
Handbook and the Problem-Solving Handbook, as PDFs with a table of contents and a text search. Each handbook can
also be downloaded as a PDF to print.

## Summary

- The MATLAB tab runs MATLAB-language programs in the browser, with nearly 500 functions; arrays are 2-D,
  and random numbers differ from MATLAB's.
- `digits(50)` runs the same program in 50-digit decimal arithmetic; `digits(0)` returns to double;
  `vpa(x, d)` shows one value to `d` digits.
- `apl('…')` evaluates APL; `⎕MATLAB` in the APL tab reaches MATLAB variables.
- Load files… for programs, data, images and sound; Save PNG, Save session and ⇩ to keep your work.
