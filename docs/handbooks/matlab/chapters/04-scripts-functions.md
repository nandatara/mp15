# Scripts and Functions

Commands typed one at a time are fine for a quick calculation, but anything you will run twice belongs in a
file. MATLAB has two kinds of program file: *scripts*, which are simply a list of commands, and *functions*,
which take arguments and return results. This section also covers anonymous functions, formatted output, and
what happens when something goes wrong.

## Scripts and the editor

Press **New file** on the MATLAB tab, give the file a name, type commands into the editor, and press **Save and
run**. The name `freefall` in the command window then runs the file `freefall.m` again. A script works in the
same workspace as the command window: it sees your variables, and the variables it makes remain afterwards.

```matlab-file freefall.m
% freefall.m  Velocity of a falling parachutist, with drag
g = 9.81; m = 68.1; cd = 0.25;          % gravity (m/s^2), mass (kg), drag coefficient (kg/m)
t = (0:2:12)';
v = sqrt(g*m/cd)*tanh(sqrt(g*cd/m)*t);
disp([t v])
```

```matlab
freefall
v(end)
```

Text after `%` is a comment. Use comments to say *why* a line is there; the code already says what it does.

:::note Loading and keeping files
Files you make are kept in this browser between visits, listed above the editor; **Load files…** brings in `.m`
files from your computer, and the ⇩ button downloads the file being edited. The × beside a name removes it.
:::

## Sections

A line beginning with `%%` starts a *section*. **Run section**, or Ctrl+Enter in the editor, runs only the
section the cursor is in, which is convenient when you are developing a longer program step by step.

```matlab-file explore.m
%% Data
t = 0:0.5:3; y = exp(-t).*cos(4*t);
%% Plot
plot(t, y, 'o-'), grid on
%% Summary
fprintf('largest |y| after t = 1: %.4f\n', max(abs(y(t > 1))))
```

```matlab
explore
```

## Function files

A function file begins with the word `function`, followed by the outputs, the name, and the inputs. The name
of the file must be the name of the function. A function has its own workspace: it sees only its inputs, and
only its outputs come back.

```matlab-file stats2.m
function [m, s] = stats2(x, w)
% STATS2  Mean and standard deviation, optionally weighted.
%   [m, s] = stats2(x) gives the mean and standard deviation of x;
%   stats2(x, w) uses the weights w.
if nargin < 2, w = ones(size(x)); end   % no weights given: all equal
w = w/sum(w);
m = sum(w.*x);
s = sqrt(sum(w.*(x - m).^2));
end
```

```matlab
[m, s] = stats2([2 4 4 4 5 5 7 9])
m = stats2([1 2 3], [1 1 4])
help stats2
```

Ask for as many outputs as you need, from the left; `nargin` tells a function how many inputs it was given,
so that later inputs can be optional. The comment lines right after the `function` line are what `help` shows,
so describe there how to call the function.

:::note Local functions
A file may contain further functions after the first. They are *local*: only the code in that file can call
them. A script may end with local functions too, which keeps a small program in one file:

```matlab-file roots2.m
% roots2.m  Both roots of a quadratic, avoiding cancellation
r = qroots(1, -1e8, 1)
function r = qroots(a, b, c)
  q = -(b + sign(b)*sqrt(b^2 - 4*a*c))/2;
  r = [q/a; c/q];
end
```

```matlab
roots2
```
:::

The naive formula $(-b - \sqrt{b^2 - 4ac})/2a$ would give the small root $10^{-8}$ with no correct digits; the
rearranged form gives it to full precision. Problem {{problem:heron}}, on Heron's
formula, is about the same kind of cancellation.

## Anonymous functions

For a one-line function there is no need for a file. `@(x) expression` makes an *anonymous function*, a value
you can store in a variable, pass to another function, and call like any function.

```matlab
f = @(x) x.^3 - 2*x - 5;
f(2)
fzero(f, 2)
g = @(x, y) sqrt(x.^2 + y.^2);
g(3, 4)
```

An anonymous function remembers the values of the variables it uses at the moment it is made:

```matlab
c = 10;
h = @(x) c*x;
c = 20;
h(1)
```

Many MATLAB functions take a function as their first argument: `fzero`, `fminbnd`, `fminsearch`, `integral`,
`ode45`, `fplot`. `@sin` is a handle to an existing function.

```matlab
integral(@sin, 0, pi)
integral(@(x) exp(-x.^2), -Inf, Inf)^2
```

## Output: disp, fprintf and sprintf

`disp(x)` shows a value without its name. `fprintf(format, values…)` prints formatted text, as in C:
`%d` an integer, `%f` fixed point, `%e` exponent form, `%g` the shorter of the two, `%s` text, and `\n` a new
line. A width and precision go between `%` and the letter: `%8.3f` is 8 characters wide with 3 decimals.

```matlab
x = pi;
disp(x)
fprintf('x = %f, %8.3f, %.10e, %g\n', x, x, x, x)
fprintf('%2d  %7.4f\n', [1:4; sqrt(1:4)])
s = sprintf('%.3f', exp(1))
```

If there are more values than the format uses, the format is repeated, which prints a table: the matrix
`[1:4; sqrt(1:4)]` above supplies its values column by column. `sprintf` returns the text instead of printing
it, and `num2str(x)` and `mat2str(A)` turn numbers into text.

A program can ask for input with `x = input('Enter x: ')`, which waits for you to type a value in the command
window.

## When something goes wrong

An error stops the program and prints a message with the line number. If the error is in a file, the editor
opens at the offending line.

```matlab error
A = [1 2; 3 4];
A(3, 1)
```

Your own functions can stop with a message by calling `error`, with the same formats as `fprintf`. A
`warning` prints a message but lets the program go on.

```matlab error
x = -1;
if x < 0, error('x must be positive, not %g', x), end
```

## Summary

- A script is a list of commands sharing the command window's variables; save and run it by name.
- `%%` starts a section, run with Ctrl+Enter.
- `function [out1, out2] = name(in1, in2)` in `name.m`; its own workspace; `nargin` for optional inputs;
  the first comment block is its `help`.
- `@(x) …` makes an anonymous function; `@sin` a handle to a named one.
- `fprintf('%8.3f\n', x)` for formatted output; `error` and `warning` for problems.
