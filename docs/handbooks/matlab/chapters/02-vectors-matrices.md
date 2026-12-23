# Vectors and Matrices

Every MATLAB value is a matrix: a number is a 1-by-1 matrix and a list of numbers is a 1-by-$n$ or $n$-by-1
one. Working with whole vectors at once, instead of one number at a time, is the main skill this section
teaches.

## Making vectors

Square brackets make a vector. Spaces or commas separate the elements of a row; semicolons start a new row.
The apostrophe `'` transposes.

```matlab
a = [1 2 3]
b = [4; 5; 6]
b'
```

A colon makes a range `first:step:last`; `linspace(first, last, n)` makes $n$ equally spaced points.

```matlab
1:5
0:0.25:1
linspace(0, 1, 5)
10:-3:0
```

## Element by element

The operators `+` and `-` work element by element. Multiplication, division and powers of matrices mean
something else in linear algebra, so element-by-element versions have a dot: `.*`, `./` and `.^`.

```matlab
a = [1 2 3];
a + 10
a .* [2 2 2]
a .^ 2
1 ./ a
```

Most functions accept vectors and work on every element:

```matlab
t = 0:2:10;
v = 53.44 * tanh(0.1836 * t)
```

:::math Matrix product and element-wise product
For a row $a$ and a column $b$ of the same length, `a*b` is the inner product $\sum a_k b_k$, a number, and
`b*a` is the outer product, a matrix. `a.*b'` multiplies matching elements.

```matlab
a = [1 2 3]; b = [4; 5; 6];
a*b
b*a
a.*b'
```
:::

## Matrices

```matlab
A = [2 1 1; 4 -6 0; -2 7 2]
size(A)
A'
A*A
```

Useful constructors: `zeros(m, n)`, `ones(m, n)`, `eye(n)` (the identity), `rand(m, n)` (random numbers in
$(0,1)$), `magic(n)`, and `diag(v)`, a matrix with $v$ on its diagonal.

```matlab
eye(3)
zeros(2, 4)
diag([1 2 3])
magic(4)
```

Matrices can be joined like numbers, side by side or one above the other, as long as the sizes fit.

```matlab
[eye(2) [5; 6]]
[1 2; 3 4; [5 6]]
```

## Indexing

`A(i, j)` is the element in row $i$ and column $j$. A colon alone means *all*, and `end` means the last index.

```matlab
A = magic(4);
A(2, 3)
A(:, 1)
A(end, :)
A(2:3, [1 4])
```

You can assign to parts of a matrix, and a matrix grows if you assign beyond its edge.

```matlab
B = zeros(2, 3);
B(1, :) = [7 8 9]
B(3, 3) = 1
```

A comparison gives a logical matrix of 1s (true) and 0s (false), which can itself be used as an index: this
picks out the elements that satisfy a condition.

```matlab
x = [3 -1 4 -1 5 -9 2 6];
x > 0
x(x > 0)
find(x < 0)
```

## Functions of vectors

```matlab
x = [3 1 4 1 5 9 2 6];
sum(x)
mean(x)
max(x)
[m, k] = max(x)
sort(x)
cumsum(x)
numel(x)
```

Applied to a matrix, `sum`, `mean`, `max` and their relatives work down each column; `sum(A, 2)` works along
the rows.

```matlab
A = magic(3)
sum(A)
sum(A, 2)
```

## Solving linear equations

The equations $A\mathbf{x} = \mathbf{b}$ are solved with the backslash: `x = A\b`. MATLAB uses Gaussian
elimination with partial pivoting; never compute `inv(A)*b`, which is slower and less accurate.

```matlab
A = [2 1 1; 4 -6 0; -2 7 2];
b = [5; -2; 9];
x = A\b
A*x - b
det(A)
```

:::note When the matrix is singular
If $A$ has no inverse, `A\b` warns that the matrix is singular and the answer contains `Inf` or `NaN`, or is
meaningless. The condition number `cond(A)` measures how close to singular a matrix is: you may lose about
$\log_{10}$ `cond(A)` of your 16 digits.
:::

## Summary

- `[1 2 3]` is a row, `[1; 2; 3]` a column, `'` transposes; `a:h:b` and `linspace` make ranges.
- `.*`, `./`, `.^` work element by element; `*`, `/`, `^` are matrix operations.
- `A(i, j)`, `A(:, j)`, `A(end, :)`; logical indexing `x(x > 0)`.
- Solve $A\mathbf{x} = \mathbf{b}$ with `A\b`.
