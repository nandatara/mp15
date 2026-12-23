# First Problems

These first problems need only the primer. The sections after this one take the subjects of a course in
numerical analysis in turn, from floating-point arithmetic to spectral methods for partial differential
equations. Every problem carries its grade and, where it has one, its source.

:::problem id=temp-table grade=1 title="A conversion table" source=""
Make a two-column table of temperatures from $0$ to $100\,^\circ$C in steps of $10$, with the Fahrenheit
equivalent $F = \tfrac95 C + 32$ beside each.
:::

:::problem id=parachutist grade=1 title="The falling parachutist" source="after Chapra, Example 1.1"
A parachutist of mass $68.1$ kg jumps from a balloon. With drag coefficient $c_d = 0.25$ kg/m her velocity is
$v(t) = \sqrt{gm/c_d}\,\tanh\!\big(\sqrt{g c_d/m}\;t\big)$. Tabulate $v$ for $t = 0, 2, \dots, 12$ s and give
the terminal velocity, the limit as $t \to \infty$.
:::

:::problem id=taylor-exp grade=2 title="Summing a series" source=""
Sum the Maclaurin series $e^x = \sum_{k \ge 0} x^k/k!$ term by term until a term is smaller than
$10^{-16}$ times the sum. Report the number of terms and the error for $x = 1$, $x = 10$ and $x = -10$.
Explain the result for $x = -10$.
:::

:::problem id=bisection grade=2 title="Bisection" source="Wallis's equation"
Write a function `[r, n] = bisect(f, a, b, tol)` that finds a root of $f$ in $[a, b]$ by bisection to
within `tol`, returning the root and the number of halvings. Use it on $x^3 - 2x - 5 = 0$ in $[2, 3]$.
:::

:::problem id=ammonia grade=3 title="Ammonia equilibrium" source=""
In the synthesis $\mathrm{N_2} + 3\mathrm{H_2} \rightleftharpoons 2\mathrm{NH_3}$ the equilibrium conversion
$x$ satisfies $\dfrac{4x^2(2-x)^2}{(1-x)(3-x)^3} = K_p P^2$ with $K_p = 1.45\times10^{-5}\ \mathrm{atm}^{-2}$.
Find $x \in (0,1)$ for $P = 10, 50, 100, 200, 300, 400, 500$ atm with bisection and with Newton's method, and
plot $|x_{k+1} - x_k|$ against $k$ on a logarithmic scale for $P = 200$ to show linear and quadratic
convergence. Check against `fzero`.
:::

:::problem id=truss grade=4 title="A Warren truss" source=""
A Warren truss has 8 joints along its deck at $x = 0, 1, \dots, 7$ m and 7 along its top chord at
$x = 0.5, 1.5, \dots, 6.5$ m, $1$ m higher: 15 joints and 27 bars. It is pinned at the left end and on a
roller at the right. Deck loads of $0, 10, 20, 30, 30, 20, 10, 0$ kN act downwards. Find the force in every
bar and the reactions by the method of joints, using sparse storage and `\`. Compute the condition number,
then remove one diagonal and explain what happens.
:::
