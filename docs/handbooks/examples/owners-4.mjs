// Symbolic examples for Section 20, run on the symbolic engine; results typeset by its LaTeX printer.
export const SYMBOLIC = {
  'sy-algebra': [
    { input: '2(x+1) - x + 0.25x', op: 'simplify', label: 'SIMPLIFY' },
    { input: 'sqrt(12) + sin(pi/6) + zeta(2)', op: 'simplify', label: 'SIMPLIFY' },
    { input: '(x+1)^5', op: 'expand', label: 'EXPAND' },
    { input: 'a*x + b*x + x^2 + a*x^2', op: 'collect', label: 'COLLECT' },
    { input: 'x^4 + 4', op: 'factor', label: 'FACTOR' },
    { input: 'x^12 - 1', op: 'factor', label: 'FACTOR' },
    { input: '1/x + 1/(x+1)', op: 'cancel', label: 'CANCEL' },
    { input: '(2x+3)/((x-1)^2*(x^2+1))', op: 'apart', label: 'APART' },
  ],
  'sy-solve': [
    { input: 'x^2 + x + 1', op: 'solve', label: 'SOLVE' },
    { input: 'x^3 - 3x + 1', op: 'solve', label: 'SOLVE' },
    { input: 'x^5 - x - 1', op: 'solve', label: 'SOLVE' },
    { input: 'x + y = 3; x - y = 1', op: 'linear', label: 'SOLVE' },
  ],
  'sy-calculus': [
    { input: 'x^x', op: 'diff', label: 'd/dx' },
    { input: 'besselj(0, x)', op: 'diff', label: 'd/dx' },
    { input: 'tan(x)', op: 'taylor', label: 'TAYLOR', o: { a: '0', m: 7 } },
    { input: 'besselj(0, x)', op: 'taylor', label: 'TAYLOR', o: { a: '0', m: 6 } },
    { input: 'x^2*atan(x)', op: 'integrate', label: '∫ dx' },
    { input: '1/(x^2+1)^2', op: 'integrate', label: '∫ dx' },
    { input: 'exp(-x^2)', op: 'integrate', label: '∫ dx' },
    { input: 'exp(-x^2)', op: 'definite', label: '∫ 0…1', o: { from: '0', to: '1' } },
  ],
};
