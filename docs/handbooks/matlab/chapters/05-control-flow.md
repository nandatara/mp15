# Decisions and Loops

Programs need to make decisions and to repeat things. MATLAB has the usual `if`, `for`, `while` and `switch`,
but because it works on whole arrays, many loops in other languages are single statements in MATLAB. This
section shows both, and when to prefer which.

## Comparisons and logical operators

The relational operators `==`, `~=` (not equal), `<`, `<=`, `>` and `>=` compare element by element and give
logical values, 1 for true and 0 for false. `&` (and), `|` (or) and `~` (not) combine them element by element;
`&&` and `||` work on single values and stop as soon as the answer is known.

```matlab
x = [-2 0 3 7];
x > 0
x > 0 & x < 5
~(x == 0)
any(x < 0), all(x < 10)
```

`any` and `all` reduce a logical vector to one value; `xor(a, b)` is true when exactly one is true. `isempty`,
`isnan`, `isinf` and `isreal` test properties.

:::note Comparing doubles
`0.1 + 0.2 == 0.3` is false (Section 1). Compare with a tolerance, `abs(a - b) <= tol*max(abs(a), abs(b))`.
:::

## if, elseif, else

```matlab
x = -3;
if x > 0
  disp('positive')
elseif x == 0
  disp('zero')
else
  disp('negative')
end
```

The condition may be an array; it counts as true only if *all* its elements are nonzero, and an empty array
is false. To avoid surprises, give `if` a single logical value, using `any` or `all` when you mean them.

## for loops

`for k = v` runs the loop body once for each element of `v`, usually a range.

```matlab
s = 0;
for k = 1:100
  s = s + 1/k^2;
end
s, pi^2/6
```

The sum creeps towards Euler's value $\pi^2/6$ slowly: the terms left out add up to about $1/n$, so 100 terms
give only two correct digits.

A loop that builds a vector should make it full size first (*preallocate*), so that MATLAB does not have to
enlarge it at every step. Here are the Fibonacci numbers:

```matlab
n = 15; F = zeros(1, n);
F(1) = 1; F(2) = 1;
for k = 3:n
  F(k) = F(k-1) + F(k-2);
end
F
F(end)/F(end-1), (1 + sqrt(5))/2
```

## while loops

`while condition` repeats as long as the condition holds, which suits iterations that stop when they have
converged. Newton's method for $\sqrt 2$, solving $x^2 - 2 = 0$:

```matlab
x = 1; k = 0;
while abs(x^2 - 2) > 1e-14
  x = x - (x^2 - 2)/(2*x);
  k = k + 1;
end
format long, x, k, format short
```

Always make sure the loop can end. A safety limit on the number of iterations costs nothing and prevents a
program that never stops when the method fails to converge.

## break and continue

`break` leaves the innermost loop at once; `continue` skips to its next iteration. The first Fibonacci number
with more than 10 digits:

```matlab
a = 1; b = 1; k = 2;
while true
  [a, b] = deal(b, a + b); k = k + 1;
  if b >= 1e10, break, end
end
fprintf('F(%d) = %d\n', k, b)
```

## switch

`switch` chooses between several cases by the value of one expression, a number or a text. A case may list
several values in braces, and `otherwise` catches the rest.

```matlab
method = 'simpson';
switch method
  case 'trapezoid'
    w = [1 1]/2;
  case {'simpson', 'simpsons'}
    w = [1 4 1]/6;
  otherwise
    error('unknown method %s', method)
end
w
```

## Vectorizing

Many loops can be written as a single array expression. The result is usually shorter, clearer, and faster.
The loop above for $\sum 1/k^2$ becomes:

```matlab
k = 1:100;
sum(1./k.^2)
```

Logical indexing replaces loops with tests. To clip negative values to zero, or to count values in a range:

```matlab
rng(2); x = randn(1, 10)
x(x < 0) = 0
nnz(x > 0.5 & x < 1.5)
```

Some loops cannot be vectorized, because each step needs the result of the one before, as in the Fibonacci and
Newton loops; `cumsum`, `cumprod` and `filter` cover several common cases. The timer `tic` … `toc` measures how
long a piece of code takes:

```text
>> tic; s = 0; for k = 1:1e5, s = s + sqrt(k); end, t1 = toc;
>> tic; s2 = sum(sqrt(1:1e5)); t2 = toc;
>> fprintf('loop %.4f s, vectorized %.4f s\n', t1, t2)
loop 0.3045 s, vectorized 0.0076 s
```

The times vary from run to run and from computer to computer, but the vectorized form is typically many times
faster. The two sums may also differ in the last digit: MATLAB's `sum` adds in blocks, in a different order from
the loop, and floating-point addition is not associative. (Calculator+'s `sum` adds from left to right, like
the loop, so here they agree exactly.)

## Catching errors

`try … catch` runs code that may fail and handles the error instead of stopping. The error message and
identifier are in the variable named after `catch`.

```matlab
try
  A = [1 2; 3 4]; b = [1; 2; 3];
  x = A\b;
catch err
  fprintf('Could not solve: %s\n', err.message)
end
```

## Summary

- `== ~= < <= > >=` give logical arrays; `& | ~` combine them; `&& ||` for single values; `any`, `all`.
- `if … elseif … else … end`; `switch … case … otherwise … end`.
- `for k = 1:n … end` with a preallocated result; `while cond … end` with a safety limit; `break`, `continue`.
- Prefer array expressions and logical indexing to loops when each step does not depend on the last.
- `try … catch err … end` to handle errors; `tic`, `toc` to time code.
