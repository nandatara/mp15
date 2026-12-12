// The Numerical analysis pad. Keys marked "label" are followed by a program label, as with SOLVE:
// NEWTON A finds a root of the program at LBL A. For ODEs the program gets x in Y and y in X and returns y′.
import { D, E, done, zero } from '../core/precision.js';
import { S } from '../core/state.js';
import { finalize } from '../core/stack.js';
import { isMat } from '../core/matref.js';
import { callFn } from '../programming/runner.js';
import * as Rt from '../numerics/roots.js';
import * as Ca from '../numerics/calculus.js';
import * as Fi from '../numerics/fitting.js';

const num = v => { if (isMat(v)) throw E(1); return v; };
/** Take k arguments from the stack (earliest first: …, Y, X). */
const args = k => { finalize(); return [S.x, S.y, S.z, S.t].slice(0, k).reverse(); };
/** Replace the k arguments with results (first result in X, second in Y); the rest of the stack drops.
 *  `snap` is the stack as it was before any function evaluations. */
function give(k, vals, snap = [S.x, S.y, S.z, S.t]) {
  const rest = snap.slice(k);
  const st = [...vals.map(v => (isMat(v) ? v : done(v))), ...rest];
  while (st.length < 4) st.push(st[st.length - 1]);
  S.last = snap[0]; S.lasti = zero();
  [S.x, S.y, S.z, S.t] = st.slice(0, 4); S.xi = S.yi = S.zi = S.ti = zero(); S.lift = true;
}
/** A program-driven key: f(x) or f(x, y) from the label that follows the key. */
const withFn = (k, body) => ins => {
  const a = args(k).map(num), lab = ins.a.lab, snap = [S.x, S.y, S.z, S.t], lift = S.lift;
  const f = (x, y) => callFn(lab, x, y);
  let r;
  try { r = [].concat(body(f, ...a)); }
  catch (e) { [S.x, S.y, S.z, S.t] = snap; S.xi = S.yi = S.zi = S.ti = zero(); S.lift = lift; throw e; }   // an error leaves the stack as it was
  give(k, r, snap);
};
const L = 'label';

export const NUMERICS = {
  id: 'num', code: 54, title: 'Numerical analysis',
  groups: [
    { name: 'Roots of f(x) (then a label)', keys: [
      { id: 'bis', label: 'BISECT', hint: 'a, b → root, iterations', arg: L, op: withFn(2, (f, a, b) => Rt.bisection(f, a, b)) },
      { id: 'newt', label: 'NEWTON', hint: 'x₀ → root, iterations', arg: L, op: withFn(1, (f, x) => Rt.newton(f, x)) },
      { id: 'sec', label: 'SECANT', hint: 'x₀, x₁ → root, iterations', arg: L, op: withFn(2, (f, a, b) => Rt.secant(f, a, b)) },
      { id: 'fix', label: 'FIXPT', hint: 'x₀ → x = g(x), iterations', arg: L, op: withFn(1, (f, x) => Rt.fixedPoint(f, x)) },
    ] },
    { name: 'Integrals of f(x) (then a label)', keys: [
      { id: 'trap', label: 'TRAP', hint: 'a, b, n → trapezoid rule', arg: L, op: withFn(3, (f, a, b, n) => Ca.trapezoid(f, a, b, n)) },
      { id: 'simp', label: 'SIMPSON', hint: 'a, b, n (even) → value', arg: L, op: withFn(3, (f, a, b, n) => Ca.simpson(f, a, b, n)) },
      { id: 'romb', label: 'ROMBERG', hint: 'a, b → value, error', arg: L, op: withFn(2, (f, a, b) => Ca.romberg(f, a, b)) },
      { id: 'gauss', label: 'GAUSS', hint: 'a, b, n → n-point Gauss–Legendre', arg: L, op: withFn(3, (f, a, b, n) => Ca.gaussLegendre(f, a, b, n)) },
    ] },
    { name: 'Derivatives (then a label)', keys: [
      { id: 'd1', label: 'f′(x)', hint: 'x → f′, error', arg: L, op: withFn(1, (f, x) => Ca.deriv1(f, x)) },
      { id: 'd2', label: 'f″(x)', hint: 'x → f″, error', arg: L, op: withFn(1, (f, x) => Ca.deriv2(f, x)) },
    ] },
    { name: 'ODE y′ = f(x, y) (then a label; program gets x in Y, y in X)', keys: [
      { id: 'euler', label: 'EULER', hint: 'x₀, y₀, x₁, n → y(x₁)', arg: L, op: withFn(4, (f, x0, y0, x1, n) => Ca.euler(f, x0, y0, x1, n)) },
      { id: 'rk4', label: 'RK4', hint: 'x₀, y₀, x₁, n → y(x₁)', arg: L, op: withFn(4, (f, x0, y0, x1, n) => Ca.rk4(f, x0, y0, x1, n)) },
      { id: 'ode', label: 'ODE', hint: 'x₀, y₀, x₁ → y(x₁), full precision', arg: L, op: withFn(3, (f, x0, y0, x1) => Ca.odeBS(f, x0, y0, x1)) },
    ] },
    { name: 'Interpolation & fitting (Σ+ data)', keys: [
      { id: 'interp', label: 'INTERP', hint: 'x → polynomial through points', op: () => { const [x] = args(1); give(1, [Fi.newtonInterp(num(x))]); } },
      { id: 'spl', label: 'SPLINE', hint: 'x → natural cubic spline', op: () => { const [x] = args(1); give(1, [Fi.spline(num(x))]); } },
      { id: 'lsq', label: 'LSQ', hint: 'degree → coefficients (RESULT), rms', op: () => { const [d] = args(1); give(1, Fi.lsqPoly(num(d))); } },
      { id: 'pval', label: 'POLYVAL', hint: 'coeffs, x → value', op: () => { const [c, x] = args(2); give(2, [Fi.polyval(c, num(x))]); } },
    ] },
    { name: 'Linear algebra (matrices)', keys: [
      { id: 'cond', label: 'COND', hint: 'A → ‖A‖∞‖A⁻¹‖∞', op: () => { const [a] = args(1); give(1, [Fi.cond(a)]); } },
      { id: 'jac', label: 'JACOBI', hint: 'A, b → x (RESULT), iterations', op: () => { const [a, b] = args(2); give(2, Fi.iterate(a, b, false)); } },
      { id: 'gs', label: 'G-SEIDEL', hint: 'A, b → x (RESULT), iterations', op: () => { const [a, b] = args(2); give(2, Fi.iterate(a, b, true)); } },
      { id: 'eig', label: 'EIGS', hint: 'symmetric A → eigenvalues (RESULT)', op: () => { const [a] = args(1); give(1, [Fi.eigSym(a)]); } },
      { id: 'pow', label: 'POWER', hint: 'A → dominant λ, vector (RESULT)', op: () => { const [a] = args(1); give(1, [Fi.powerMethod(a)]); } },
    ] },
  ],
};
