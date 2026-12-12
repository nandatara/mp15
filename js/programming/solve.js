// SOLVE label: find a root of the program f(x) at label, starting from the guesses in Y and X.
// Secant steps search for a sign change; once a root is bracketed, the Illinois method
// (a modified regula falsi) closes in superlinearly. Tolerance follows the working precision.
// Result as on the 15C: X = root, Y = previous estimate, Z = f(root). Error 8 if no root is found.
import { D, E, getP } from '../core/precision.js';
import { S } from '../core/state.js';
import { finalize } from '../core/stack.js';
import { callFn } from './runner.js';

export function solve(lab) {
  finalize();
  if (S.busy === 'solve') throw E(7);                 // SOLVE within SOLVE
  const prevBusy = S.busy; S.busy = 'solve';
  try {
    const P = getP(), tol = new D(10).pow(-(P - 3)), f = x => callFn(lab, x);
    const small = (d, x) => d.abs().lte(tol.times(D.max(1, x.abs())));
    const fin = (root, other, froot) => { S.x = root; S.y = other; S.z = froot; S.t = froot; S.lift = true; };

    let x0 = S.y, x1 = S.x;
    if (x0.eq(x1)) x1 = x0.isZero() ? new D('1e-6') : x0.times('1.000001');
    let f0 = f(x0), f1 = f(x1);
    if (f0.isZero()) return fin(x0, x1, f0);
    if (f1.isZero()) return fin(x1, x0, f1);
    const fScale = D.max(f0.abs(), f1.abs());
    let g0 = f0;                                        // Illinois-scaled copy of f0

    for (let it = 0; it < 400 + P; it++) {
      if (f0.s !== f1.s) {
        // bracketed between x0 and x1
        if (small(x1.minus(x0), x1)) return f1.abs().lte(f0.abs()) ? fin(x1, x0, f1) : fin(x0, x1, f0);
        let x2 = x1.minus(f1.times(x1.minus(x0)).div(f1.minus(g0)));
        const lo = D.min(x0, x1), hi = D.max(x0, x1);
        if (!x2.isFinite() || x2.lte(lo) || x2.gte(hi)) x2 = x0.plus(x1).div(2);
        if (x2.eq(x0) || x2.eq(x1)) return f1.abs().lte(f0.abs()) ? fin(x1, x0, f1) : fin(x0, x1, f0);
        const f2 = f(x2);
        if (f2.isZero()) return fin(x2, x1, f2);
        if (f2.s !== f1.s) { x0 = x1; f0 = f1; g0 = f1; }   // root between x1 and x2
        else g0 = g0.div(2);                                 // x0 stays: halve its weight
        x1 = x2; f1 = f2;
      } else {
        // not bracketed yet: secant step, limited in size
        const den = f1.minus(f0); let x2;
        if (den.isZero()) x2 = x1.plus(x1.minus(x0).times(4));
        else {
          x2 = x1.minus(f1.times(x1.minus(x0)).div(den));
          const lim = x1.minus(x0).abs().times(100);
          if (x2.minus(x1).abs().gt(lim)) x2 = x1.plus(x2.gt(x1) ? lim : lim.neg());
        }
        const f2 = f(x2);
        if (f2.isZero()) return fin(x2, x1, f2);
        if (small(x2.minus(x1), x2)) {
          // converged without a sign change: accept only if f is negligibly small (e.g. a double root)
          if (f2.abs().lte(fScale.times(new D(10).pow(-Math.floor(P / 3))))) return fin(x2, x1, f2);
          throw E(8);
        }
        x0 = x1; f0 = f1; x1 = x2; f1 = f2; g0 = f0;
      }
    }
    throw E(8);
  } finally { S.busy = prevBusy; }
}
