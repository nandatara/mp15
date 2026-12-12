// Root finding on a program f(x): bisection, Newton (numerical derivative), secant, fixed-point iteration.
// Each returns [root, iterations]. Tolerance follows the working precision; Error 8 if there is no convergence.
// f is only accurate to the working precision, so near an ill-conditioned (e.g. double) root the steps can
// stop shrinking just above the tolerance: once they are small and stop decreasing, the root is accepted.
import { D, E, getP } from '../core/precision.js';

const tol = () => new D(10).pow(-(getP() - 2));
const small = (dx, x) => dx.abs().lte(tol().times(D.max(1, x.abs())));
const halfSmall = (dx, x) => dx.abs().lte(new D(10).pow(-Math.floor(getP() / 2)).times(D.max(1, x.abs())));
/** True when |dx| is already small and no longer decreasing: rounding noise in f, not progress. */
const stalled = (dx, prev, x) => prev !== null && halfSmall(dx, x) && dx.abs().gte(prev);

export function bisection(f, a, b) {
  let fa = f(a), fb = f(b);
  if (fa.isZero()) return [a, 0]; if (fb.isZero()) return [b, 0];
  if (fa.s === fb.s) throw E(8);
  for (let k = 1; k <= 10000; k++) {
    const m = a.plus(b).div(2);
    if (m.eq(a) || m.eq(b)) return [m, k];                 // interval can't shrink any further
    const fm = f(m);
    if (fm.isZero() || small(b.minus(a), m)) return [m, k];
    if (fm.s === fa.s) { a = m; fa = fm; } else { b = m; fb = fm; }
  }
  throw E(8);
}
/** Newton's method; f′ by a central difference with h ≈ |x|·10^(−P/3) (accurate to about ⅔ of the digits,
 *  so convergence is still superlinear and reaches full precision). */
export function newton(f, x) {
  const hs = new D(10).pow(-Math.ceil(getP() / 3));
  let prev = null;
  for (let k = 1; k <= 500; k++) {
    const fx = f(x); if (fx.isZero()) return [x, k];
    const h = hs.times(D.max(1, x.abs())), d = f(x.plus(h)).minus(f(x.minus(h))).div(h.times(2));
    if (d.isZero()) throw E(8);
    const dx = fx.div(d);
    if (stalled(dx, prev, x)) return [x, k];
    x = x.minus(dx); prev = dx.abs();
    if (small(dx, x)) return [x, k];
  }
  throw E(8);
}
export function secant(f, x0, x1) {
  let f0 = f(x0), f1 = f(x1), prev = null;
  for (let k = 1; k <= 1000; k++) {
    if (f1.isZero()) return [x1, k];
    const den = f1.minus(f0);
    if (den.isZero()) { if (halfSmall(x1.minus(x0), x1)) return [x1, k]; throw E(8); }
    const dx = f1.times(x1.minus(x0)).div(den);
    if (stalled(dx, prev, x1)) return [x1, k];
    const x2 = x1.minus(dx);
    if (small(dx, x2)) return [x2, k];
    x0 = x1; f0 = f1; x1 = x2; f1 = f(x1); prev = dx.abs();
  }
  throw E(8);
}
/** x ← g(x) until it stops changing. */
export function fixedPoint(g, x) {
  let prev = null;
  for (let k = 1; k <= 100000; k++) {
    const nx = g(x), dx = nx.minus(x);
    if (small(dx, nx) || stalled(dx, prev, nx)) return [nx, k];
    x = nx; prev = dx.abs();
  }
  throw E(8);
}
