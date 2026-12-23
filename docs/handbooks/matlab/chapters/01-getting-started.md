# Getting Started

MATLAB began in the late 1970s as a friendly way to use the Fortran libraries LINPACK and EISPACK, and its name
is short for *matrix laboratory*. It is still at heart a calculator whose numbers are matrices. This section
shows you the command window, arithmetic, variables, the way numbers are displayed, and how to tidy up.

## The command window

Open the MATLAB tab of Calculator+. The large panel is the *command window*. Type a command after the prompt
`>>` and press Enter; MATLAB evaluates it and shows the result.

```matlab
2 + 3
%=> ans =
7/2
2^10
```

A result you have not named is put in the variable `ans`, short for *answer*. Press the up arrow to bring back
earlier commands, edit them, and press Enter again.

## Arithmetic

The operators are `+`, `-`, `*`, `/` and `^` (power). Powers come first, then multiplication and division,
then addition and subtraction; operators of equal rank go from left to right. Use parentheses when in doubt.

```matlab
1 + 2*3
(1 + 2)*3
2^3^2
-2^2
ans + 1
```

Note that `2^3^2` is $(2^3)^2 = 64$, not $2^9$, and that `-2^2` is $-(2^2)$.

:::note Spaces and semicolons
Spaces around operators are optional. Ending a command with a semicolon `;` runs it without showing the
result, which you will want when the result is a long vector. Several commands may share a line, separated by
commas or semicolons.
:::

## Variables

A name followed by `=` stores a value. Names start with a letter and may contain letters, digits and `_`;
case matters, so `V` and `v` are different. Here is the velocity of a falling parachutist after $t$ seconds,
$v = \sqrt{gm/c_d}\,\tanh\!\big(\sqrt{g c_d/m}\;t\big)$, with drag coefficient $c_d$ in kg/m:

```matlab
g = 9.81;
m = 68.1;
cd = 0.25;
t = 10;
v = sqrt(g*m/cd) * tanh(sqrt(g*cd/m)*t)
%=> 49.4214
```

The commands `who` and `whos` list the variables you have made, and `clear` removes them.

```matlab
who
clear t
whos
```

## How numbers are shown

MATLAB computes in IEEE double precision, about 16 significant digits, but shows four decimals by default
(`format short`). `format long` shows all of them. Very large and very small numbers are shown with a power
of ten.

```matlab
pi
format long
pi
format short
x = 6.02214076e23
h = 6.62607015e-34
```

Some results are not ordinary numbers: dividing by zero gives `Inf`, and $0/0$ gives `NaN`, *not a number*.
The spacing of the double-precision numbers near 1 is `eps`.

```matlab
1/0
0/0
eps
```

:::math Why 0.1 + 0.2 is not 0.3
Doubles are binary fractions, and $0.1$ has no exact binary form, just as $1/3$ has no exact decimal one.
The tiny representation errors usually cancel out of sight, but not always:

```matlab
0.1 + 0.2 == 0.3
abs((0.1 + 0.2) - 0.3)
```

Compare floating-point numbers with a tolerance, not with `==`. Section 7 shows how Calculator+ can run the
same command in 50-digit decimal arithmetic.
:::

## Complex numbers

The letters `i` and `j` stand for $\sqrt{-1}$ unless you use them as variable names, and functions that leave
the real numbers return complex results instead of an error.

```matlab
z = 3 + 4i
abs(z)
angle(z)
sqrt(-4)
```

## Functions

MATLAB has hundreds of functions. Their arguments go in parentheses; angles are in radians.

```matlab
sqrt(2)
exp(1)
log(100)
log10(100)
sin(pi/6)
round(2.71828, 2)
```

The appendix lists every function the MATLAB tab knows.

## A first plot

`linspace(a, b)` makes 100 points from $a$ to $b$, and `plot` joins them. Section 3 is about plotting.

```matlab
x = linspace(0, 2*pi);
plot(x, sin(x)), grid on, title('sin x')
```

## Starting afresh

`clc` clears the command window, `clear` removes every variable, and `close all` closes the figures. Files
you have loaded stay in the browser until you remove them with the × beside their names.

```matlab
clc; clear; close all
```

## Summary

- Type commands after `>>`; an unnamed result goes into `ans`; a semicolon hides the result.
- `^` before `*` and `/` before `+` and `-`; parentheses when in doubt.
- Numbers are doubles: about 16 digits, shown as 4 decimals unless you say `format long`.
- `i` is $\sqrt{-1}$; angles are in radians; `who`, `clear`, `clc` and `close all` keep things tidy.
