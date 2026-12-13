// The Interpolation pad: difference tables, the classical interpolation formulas for equally spaced
// data (Newton forward/backward, Gauss forward/backward, Stirling, Bessel) and their derivatives,
// Neville's scheme, interpolating-polynomial coefficients, and Hermite interpolation.
// Data are the Σ+ points (x in Y, y in X when entered); Hermite takes a matrix with rows x, f, f′, ….
import { D, E, done, zero } from '../core/precision.js';
import { S } from '../core/state.js';
import { finalize } from '../core/stack.js';
import { isMat } from '../core/matref.js';
import { store } from '../linalg/base.js';
import * as In from '../numerics/interp.js';

const num = v => { if (isMat(v)) throw E(1); return v; };
/** Replace k stack arguments (…, Y, X) with results (first in X). */
function op(k, body) {
  return () => {
    finalize();
    const snap = [S.x, S.y, S.z, S.t], a = snap.slice(0, k).reverse();
    const r = body(...a), rest = snap.slice(k), st = [...r.map(v => (isMat(v) ? v : done(v))), ...rest];
    while (st.length < 4) st.push(st[st.length - 1]);
    S.last = snap[0]; S.lasti = zero();
    [S.x, S.y, S.z, S.t] = st.slice(0, 4); S.xi = S.yi = S.zi = S.ti = zero(); S.lift = true;
  };
}
/** k from the stack: a whole number; negative or ≥ n−1 means "as high as the table allows". */
const deg = v => { const k = num(v).trunc().toNumber(); return k < 0 ? null : k; };
const formula = kind => op(2, (x, k) => { const r = In.diffFormula(kind, num(x), deg(k)); return [r.value, new D(r.degree)]; });
const derivative = kind => op(2, (x, k) => { const r = In.diffFormula(kind, num(x), deg(k)); return [r.deriv, new D(r.degree)]; });
const column = c => c.map(v => [v]);

export const INTERP = {
  id: 'ip', code: 58, title: 'Interpolation',
  groups: [
    { name: 'Tables of the Σ+ data → RESULT matrix', keys: [
      { id: 'dt', label: 'Δ TABLE', hint: 'rows x, y, Δy, Δ²y, …', op: op(0, () => [store(In.diffTable())[0]]) },
      { id: 'dd', label: 'DD TABLE', hint: 'rows x, f[xᵢ], f[xᵢ,xᵢ₊₁], …', op: op(0, () => [store(In.ddTable())[0]]) },
    ] },
    { name: 'Equally spaced data: x, k → value, degree used (k < 0: whole table)', keys: [
      { id: 'nf', label: 'NEWT FWD', hint: 'Gregory–Newton forward', op: formula('nf') },
      { id: 'nb', label: 'NEWT BWD', hint: 'Gregory–Newton backward', op: formula('nb') },
      { id: 'gf', label: 'GAUSS FWD', hint: 'central, 0 ≤ s < 1', op: formula('gf') },
      { id: 'gb', label: 'GAUSS BWD', hint: 'central, nearest x₀', op: formula('gb') },
      { id: 'st', label: 'STIRLING', hint: 'central, |s| ≤ ½', op: formula('st') },
      { id: 'be', label: 'BESSEL', hint: 'central, halfway', op: formula('be') },
    ] },
    { name: 'Derivatives from the same formulas: x, k → f′(x), degree', keys: [
      { id: 'df', label: 'f′ FWD', hint: 'Newton forward', op: derivative('nf') },
      { id: 'db', label: 'f′ BWD', hint: 'Newton backward', op: derivative('nb') },
      { id: 'ds', label: 'f′ STIRL', hint: 'central (Stirling)', op: derivative('st') },
      { id: 'dbe', label: 'f′ BESSEL', hint: 'central (Bessel)', op: derivative('be') },
    ] },
    { name: 'Any spacing (Σ+ data)', keys: [
      { id: 'nv', label: 'NEVILLE', hint: 'x → value, |last correction|', op: op(1, x => In.neville(num(x))) },
      { id: 'pc', label: 'P COEFFS', hint: '→ coefficients c₀…cₙ (RESULT), degree', op: op(0, () => { const c = In.interpCoeffs(); return [store(column(c))[0], new D(c.length - 1)]; }) },
    ] },
    { name: 'Hermite: matrix rows x, f(x), f′(x) [, f″(x) …]', keys: [
      { id: 'h', label: 'HERMITE', hint: 'matrix, x → H(x), H′(x)', op: op(2, (m, x) => In.hermite(m, num(x))) },
      { id: 'hc', label: 'H COEFFS', hint: 'matrix → c₀…cₙ (RESULT), degree', op: op(1, m => { const c = In.hermiteCoeffs(m); return [store(column(c))[0], new D(c.length - 1)]; }) },
      { id: 'ht', label: 'H TABLE', hint: 'matrix → divided differences (RESULT)', op: op(1, m => [store(In.hermiteTable(m))[0]]) },
    ] },
  ],
};
