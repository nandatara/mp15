// The Series pad: expansions of a function (a program, as with SOLVE) in orthogonal functions.
// FOURIER A takes L in Y and N in X and puts aₙ, bₙ (n = 0…N) in the RESULT matrix, the error estimate in Y.
// Σ(x) then sums the series at any x; Σₙ(x) sums it through order n, to watch it converge (or not: Gibbs).
import { E, done, zero } from '../core/precision.js';
import { S } from '../core/state.js';
import { finalize, unary, binary } from '../core/stack.js';
import { isMat } from '../core/matref.js';
import { out } from '../functions/matrix.js';
import { callFn } from '../programming/runner.js';
import { expand, partialSum } from '../numerics/series.js';

const args = k => { finalize(); return [S.x, S.y, S.z, S.t].slice(0, k).reverse(); };
function give(k, vals, snap) {
  const st = [...vals.map(v => (isMat(v) ? v : done(v))), ...snap.slice(k)];
  while (st.length < 4) st.push(st[st.length - 1]);
  S.last = snap[0]; S.lasti = zero();
  [S.x, S.y, S.z, S.t] = st.slice(0, 4); S.xi = S.yi = S.zi = S.ti = zero(); S.lift = true;
}
/** kind, number of stack arguments, and how they map to N and the parameters */
const series = (kind, k, params) => ins => {
  const a = args(k), snap = [S.x, S.y, S.z, S.t], lift = S.lift;
  if (a.some(isMat)) throw E(1);
  let r;
  try { r = expand(kind, x => callFn(ins.a.lab, x), a[k - 1], params(a)); }
  catch (e) { [S.x, S.y, S.z, S.t] = snap; S.xi = S.yi = S.zi = S.ti = zero(); S.lift = lift; throw e; }
  give(k, [out(r.rows, r.cols, r.v), r.err], snap);
};
const L = 'label';

export const SERIES = {
  id: 'ser', code: 62, title: 'Series',
  groups: [
    { name: 'Fourier: L, N, then the label of f → aₙ, bₙ in RESULT, error in Y', keys: [
      { id: 'four', label: 'FOURIER', hint: 'on [−L, L]: a₀/2 + Σ aₙcos + bₙsin', arg: L, op: series('fourier', 2, a => ({ L: a[0] })) },
      { id: 'cos', label: 'COS SER', hint: 'half range [0, L]: a₀/2 + Σ aₙcos', arg: L, op: series('cos', 2, a => ({ L: a[0] })) },
      { id: 'sin', label: 'SIN SER', hint: 'half range [0, L]: Σ bₙsin', arg: L, op: series('sin', 2, a => ({ L: a[0] })) },
    ] },
    { name: 'Orthogonal polynomials: N, then the label → c₀…c_N in RESULT, error in Y', keys: [
      { id: 'leg', label: 'LEGENDRE', hint: 'Σ cₙPₙ(x) on [−1, 1]', arg: L, op: series('legendre', 1, () => ({})) },
      { id: 'cheb', label: 'CHEBYSHEV', hint: 'c₀/2 + Σ cₙTₙ(x) on [−1, 1]', arg: L, op: series('chebyshev', 1, () => ({})) },
      { id: 'herm', label: 'HERMITE', hint: 'Σ cₙHₙ(x), weight e^(−x²)', arg: L, op: series('hermite', 1, () => ({})) },
      { id: 'lag', label: 'LAGUERRE', hint: 'Σ cₙLₙ(x), weight e^(−x)', arg: L, op: series('laguerre', 1, () => ({})) },
    ] },
    { name: 'Fourier–Bessel: a, ν, N, then the label → cₖ and jν,ₖ in RESULT', keys: [
      { id: 'fb', label: 'F-BESSEL', hint: 'Σ cₖJν(jν,ₖ r/a) on [0, a]', arg: L, op: series('fbessel', 3, a => ({ a: a[0], nu: a[1] })) },
    ] },
    { name: 'Summing the most recent series', keys: [
      { id: 'sum', label: 'Σ(x)', hint: 'x → all terms', op: unary(x => partialSum(x)) },
      { id: 'sumn', label: 'Σₙ(x)', hint: 'n, x → terms through order n', op: binary((n, x) => partialSum(x, n)) },
    ] },
  ],
};
