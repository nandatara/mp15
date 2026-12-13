// Examples for Sections 4–11 of the Owner's Handbook (registers, statistics, complex numbers,
// matrices, programming, SOLVE, integration).
const AREA = 'g rs f sst sqrt g sqrt g eex mul g gsb g rs';                  // LBL A: πr²
const SUM10 = 'g rs f sst tenx 0 sto 1 1 dot 0 1 0 sto 0 f sst 1 rcl 0 g sto sto add 1 f 6 0 gto 1 rcl 1 g gsb g rs';
const MAX = 'g rs f sst yx g div xy g gsb g rs';
export const EXAMPLES = {
  // ----- Section 4: storage registers -----
  'rg-store': { steps: [
    { k: '2 dot 5 sto 1', n: 'Store 2.5 in R1', lcd: '2.5000' },
    { k: '4 sto dot 2', n: 'Store 4 in R.2 (register 12)', lcd: '4.0000' },
    { k: 'g bsp', n: 'Clear X', lcd: '0.0000' },
    { k: 'rcl 1 rcl dot 2 mul', n: 'Recall both and multiply', lcd: '10.0000' },
  ] },
  'rg-arith': { steps: [
    { k: '1 0 0 sto 3', n: 'R3 = 100', lcd: '100.0000' },
    { k: '2 5 sto sub 3', n: 'STO − 3: R3 = 100 − 25; X is unchanged', lcd: '25.0000' },
    { k: '2 sto mul 3', n: 'STO × 3: R3 = 75 × 2' },
    { k: 'rcl 3', n: '', lcd: '150.0000' },
    { k: '5 0 0 rcl sub 3', n: 'RCL − 3: X = 500 − R3', lcd: '350.0000' },
  ] },
  'rg-indirect': { steps: [
    { k: '7 sto tan', n: 'I = 7', lcd: '7.0000' },
    { k: '4 2 sto cos', n: 'STO (i): stores in R7, the register I points to', lcd: '42.0000' },
    { k: 'rcl 7', n: 'Check R7', lcd: '42.0000' },
    { k: '1 2 sto tan', n: 'I = 12 points to R.2' },
    { k: '9 sto cos rcl dot 2', n: '', lcd: '9.0000' },
  ] },
  // ----- Section 5: statistics on the keyboard -----
  'sx-data': { steps: [
    { k: '2 dot 2 enter 1 sig', n: 'Point $(1,\\,2.2)$: $y$ ENTER $x$ \\Key{Σ+}; X shows $n$', lcd: '1.0000' },
    { k: '4 dot 1 enter 2 sig', n: '$(2,\\,4.1)$', lcd: '2.0000' },
    { k: '6 dot 3 enter 3 sig', n: '$(3,\\,6.3)$', lcd: '3.0000' },
    { k: '7 dot 9 enter 4 sig', n: '$(4,\\,7.9)$', lcd: '4.0000' },
    { k: '1 0 dot 2 enter 5 sig', n: '$(5,\\,10.2)$', lcd: '5.0000' },
    { k: 'g 0', n: '$\\bar x$ in X …', lcd: '3.0000' },
    { k: 'xy', n: '… $\\bar y$ in Y', lcd: '6.1400' },
    { k: 'g dot', n: 'Sample standard deviations: $s_x$ …', lcd: '1.5811' },
    { k: 'xy', n: '… and $s_y$', lcd: '3.1342' },
    { k: 'f sig', n: 'L.R.: intercept $a$ of $y=a+bx$ …', lcd: '0.2000' },
    { k: 'xy', n: '… slope $b$', lcd: '1.9800' },
    { k: '6 f dot', n: '$\\hat y$ at $x=6$ …', lcd: '12.0800' },
    { k: 'xy', n: '… correlation $r$', lcd: '0.9989' },
  ] },
  'sx-correct': { steps: [
    { k: '2 dot 2 enter 1 sig 4 dot 1 enter 2 sig 9 9 enter 3 sig', n: 'The third $y$ was mistyped as 99', lcd: '3.0000' },
    { k: '9 9 enter 3 g sig', n: '\\gKey{Σ−} removes the wrong point', lcd: '2.0000' },
    { k: '6 dot 3 enter 3 sig', n: 'Enter the right one', lcd: '3.0000' },
    { k: 'g 0 xy', n: '$\\bar y$ of 2.2, 4.1, 6.3', lcd: '4.2000' },
  ] },
  // ----- Section 6: complex numbers -----
  'cx-enter': { steps: [
    { k: '3 enter 4', n: 'Real part, ENTER, imaginary part' },
    { k: 'f tan', n: '\\fKey{I} makes $3+4i$; the C annunciator lights', lcd: '3.0000' },
    { k: 'f cos', n: '\\fKey{(i)} shows the imaginary part while held', lcd: '4.0000' },
    { k: 'g chs', n: 'ABS: $|3+4i|$', lcd: '5.0000' },
  ] },
  'cx-arith': { steps: [
    { k: '1 enter 2 f tan', n: '$1+2i$' },
    { k: '3 enter 4 f tan', n: '$3+4i$' },
    { k: 'mul', n: 'Product: real part', lcd: '-5.0000' },
    { k: 'f cos', n: 'imaginary part', lcd: '10.0000' },
    { k: '1 enter 1 f tan div', n: 'Divide by $1+i$: real part', lcd: '2.5000' },
    { k: 'f cos', n: 'imaginary part', lcd: '7.5000' },
  ] },
  'cx-functions': { steps: [
    { k: 'g 4 8', n: 'SF 8: complex mode without changing X' },
    { k: '1 chs sqrt', n: '$\\sqrt{-1}$: real part 0 …', lcd: '0.0000' },
    { k: 'f cos', n: '… imaginary part 1', lcd: '1.0000' },
    { k: 'g eex f sub', n: '$\\pi$, then \\fKey{Re⇄Im}: $i\\pi$' },
    { k: 'exp', n: '$e^{i\\pi}=-1$', lcd: '-1.0000' },
    { k: 'g 5 8', n: 'CF 8 leaves complex mode' },
  ] },
  'cx-auto': { steps: [
    { k: '4 chs sqrt', n: 'Outside complex mode: an error', lcd: 'Error 0' },
    { k: 'bsp h 9', n: '\\hKey{AUTO C} on' },
    { k: '4 chs sqrt', n: 'Now the result is complex: $2i$', lcd: '0.0000' },
    { k: 'f cos', n: '', lcd: '2.0000' },
    { k: 'h 9', n: 'AUTO C off (and complex mode off)' },
  ] },
  // ----- Section 7: matrices -----
  'mx-fill': { steps: [
    { k: '2 enter 2 f sin sqrt', n: 'DIM A: 2 rows (Y), 2 columns (X)' },
    { k: 'f chs 1', n: 'MATRIX 1: start at row 1, column 1' },
    { k: 'f rcl', n: 'USER mode: STO A steps through the elements' },
    { k: '4 sto sqrt', n: '$a_{11}$' },
    { k: '3 sto sqrt', n: '$a_{12}$' },
    { k: '6 sto sqrt', n: '$a_{21}$' },
    { k: '3 sto sqrt', n: '$a_{22}$' },
    { k: '2 enter 1 f sin exp', n: 'DIM B: $2\\times1$' },
    { k: 'f chs 1 1 8 sto exp 2 4 sto exp', n: 'B = (18, 24)' },
    { k: 'f rcl', n: 'USER off' },
    { k: 'rcl chs sqrt', n: 'RCL MATRIX A: the descriptor of A', lcd: 'A   2  2' },
  ] },
  'mx-solve': { setup: { keys: '2 enter 2 f sin sqrt f chs 1 f rcl 4 sto sqrt 3 sto sqrt 6 sto sqrt 3 sto sqrt 2 enter 1 f sin exp f chs 1 1 8 sto exp 2 4 sto exp f rcl' }, steps: [
    { k: 'f eex tenx', n: 'RESULT C: answers go to C' },
    { k: 'rcl chs exp rcl chs sqrt', n: 'B in Y, A in X' },
    { k: 'div', n: '$A^{-1}B$, the solution of $Ax=b$', lcd: 'C   2  1' },
    { k: 'f chs 1 rcl tenx', n: '$x_1$ (RCL C, R0 = R1 = 1)', lcd: '3.0000' },
    { k: '2 sto 0 rcl tenx', n: '$x_2$ (row 2)', lcd: '2.0000' },
    { k: 'rcl chs sqrt f chs 9', n: 'MATRIX 9: $\\det A$', lcd: '-6.0000' },
  ] },
  'mx-ops': { setup: { keys: '2 enter 2 f sin sqrt f chs 1 f rcl 4 sto sqrt 3 sto sqrt 6 sto sqrt 3 sto sqrt f rcl' }, steps: [
    { k: 'f eex tenx rcl chs sqrt inv', n: '$A^{-1}$ into C', lcd: 'C   2  2' },
    { k: '1 enter 1 rcl g tenx', n: '$c_{11}$: row in Y, column in X, then RCL g C', lcd: '-0.5000' },
    { k: 'rcl chs sqrt f chs 4', n: 'MATRIX 4: transpose A in place', lcd: 'A   2  2' },
    { k: '2 enter 1 rcl g sqrt', n: '$a_{21}$ is now 3', lcd: '3.0000' },
    { k: 'rcl chs sqrt f chs 8', n: 'MATRIX 8: Frobenius norm $\\sqrt{16+9+36+9}$', lcd: '8.3666' },
  ] },
  // ----- Section 8: programming -----
  'pg-enter': { steps: [
    { k: 'g rs', n: 'P/R: program mode; the PRGM annunciator lights', lcd: '000-' },
    { k: 'f sst sqrt', n: 'LBL A', lcd: '001-42,21,11' },
    { k: 'g sqrt', n: '$x^2$', lcd: '002- 43,11' },
    { k: 'g eex', n: '$\\pi$', lcd: '003- 43,26' },
    { k: 'mul', n: '$\\times$', lcd: '004-      20' },
    { k: 'g gsb', n: 'RTN', lcd: '005- 43,32' },
    { k: 'g rs', n: 'Back to run mode' },
  ] },
  'pg-run': { setup: { keys: AREA }, steps: [
    { k: '2 dot 5 f sqrt', n: 'Run A ($r=2.5$)', lcd: '19.6350' },
    { k: '1 f sqrt', n: 'Run again ($r=1$)', lcd: '3.1416' },
    { k: 'f rcl', n: 'USER mode: A–E run without \\fPre' },
    { k: '2 sqrt', n: '\\Key{\\textsurd x} is now A ($r=2$)', lcd: '12.5664' },
    { k: 'f rcl', n: 'USER off' },
  ] },
  'pg-edit': { setup: { keys: AREA }, steps: [
    { k: 'g rs', n: 'Program mode: the pointer is where entry ended', lcd: '005- 43,32' },
    { k: 'gto chs 0 0 0', n: 'GTO CHS 000: the top of memory', lcd: '000-' },
    { k: 'sst sst', n: 'SST twice: line 002 ($x^2$)', lcd: '002- 43,11' },
    { k: '4 div', n: 'Insert ÷ 4 after it (lines 003–004)', lcd: '004-      10' },
    { k: 'gto chs 0 0 6', n: 'GTO CHS 006: go to line 6', lcd: '006-      20' },
    { k: 'g sst', n: 'BST: back one line', lcd: '005- 43,26' },
    { k: 'g rs', n: 'Run mode' },
    { k: '2 f sqrt', n: 'Now A gives $\\pi d^2/4$: the area for diameter 2', lcd: '3.1416' },
  ] },
  // ----- Section 9: branching, loops, subroutines -----
  'pg-loop': { setup: { keys: SUM10 }, steps: [
    { k: 'f tenx', n: 'Run C: $1+2+\\dots+10$ with ISG', lcd: '55.0000' },
  ] },
  'pg-test': { setup: { keys: MAX }, steps: [
    { k: '3 enter 7 f yx', n: 'Run D: $\\max(3,7)$', lcd: '7.0000' },
    { k: '9 enter 2 f yx', n: '$\\max(9,2)$', lcd: '9.0000' },
  ] },
  // ----- Section 10: SOLVE -----
  'sv-sqrt2': { setup: { keys: 'g rs f sst sqrt g sqrt 2 sub g gsb g rs' }, steps: [
    { k: '1 enter 2', n: 'Two guesses: 1 in Y, 2 in X' },
    { k: 'f div sqrt', n: 'SOLVE A: root of $x^2-2$', lcd: '1.4142', full: true },
    { k: 'rdn', n: 'Y: the previous estimate', lcd: '1.4142' },
    { k: 'rdn', n: 'Z: $f(\\text{root})$, zero to the working precision', show: true },
  ] },
  'sv-noroot': { setup: { keys: 'g rs f sst sqrt g sqrt 1 add g gsb g rs' }, steps: [
    { k: '1 enter 2 f div sqrt', n: '$x^2+1$ has no real root', lcd: 'Error 8' },
  ] },
  // ----- Section 11: integration -----
  'in-pi': { setup: { keys: 'g rs f sst exp g sqrt 1 add 4 xy div g gsb g rs' }, steps: [
    { k: '0 enter 1', n: 'Limits: lower in Y, upper in X' },
    { k: 'f mul exp', n: '$\\int_0^1 \\frac{4}{1+x^2}\\,dx=\\pi$', lcd: '3.1416', full: true },
    { k: 'xy', n: 'Y: the error estimate' },
  ] },
  'in-log': { setup: { keys: 'g rs f sst tenx g exp g gsb g rs' }, steps: [
    { k: '0 enter 1 f mul tenx', n: '$\\int_0^1 \\ln x\\,dx=-1$: the integrand is infinite at 0', lcd: '-1.0000', x: '-1' },
  ] },
};
