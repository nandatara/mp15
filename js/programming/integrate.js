// ∫ᵧˣ label: integrate the program f(x) at label from Y (lower) to X (upper).
// Method: tanh–sinh (double-exponential) quadrature. Correct digits roughly double with each
// halving of the step, and endpoint singularities are handled well, because the nodes never
// reach the endpoints.
// Result as on the 15C: X = integral, Y = error estimate, Z = upper limit, T = lower limit.
import { D, E, PI, getP, done } from '../core/precision.js';
import { S } from '../core/state.js';
import { finalize } from '../core/stack.js';
import { callFn } from './runner.js';

/** Largest u worth sampling: where the weight falls below 10^−(P+10). Plain doubles suffice. */
export function uMax(P) {
  for (let u = 0.05; ; u += 0.05) {
    const z = Math.PI / 2 * Math.sinh(u);
    const lc = z > 30 ? z / Math.LN10 - Math.log10(2) : Math.log10(Math.cosh(z));
    if (Math.log10(Math.PI / 2 * Math.cosh(u)) - 2 * lc < -(P + 10)) return u;
  }
}

/** Tanh–sinh quadrature of f (Decimal → Decimal) over [a, b] at P digits: { I, err }. */
export function tanhSinh(f, a, b, P = getP()) {
  if (a.eq(b)) return { I: new D(0), err: new D(0) };
  const half = b.minus(a).div(2), pi2 = PI().div(2), um = uMax(P);
  // w(u)·[f(x₊) + f(x₋)], with x± = endpoint ∓ half·(1 − tanh s) computed without cancellation
  const pair = u => {
    if (u.isZero()) return pi2.times(f(a.plus(half)));
    const s = pi2.times(D.sinh(u)), cs = D.cosh(s), w = pi2.times(D.cosh(u)).div(cs.times(cs));
    const em = s.times(-2).exp(), d = half.times(em.times(2).div(em.plus(1)));
    const xr = b.minus(d), xl = a.plus(d);
    let sum = new D(0);
    if (!xr.eq(b)) sum = sum.plus(f(xr));
    if (!xl.eq(a)) sum = sum.plus(f(xl));
    return w.times(sum);
  };
  let sum = pair(new D(0));
  for (let j = 1; j <= um; j++) sum = sum.plus(pair(new D(j)));
  let I = half.times(sum), err = I.abs();
  const tol = new D(10).pow(-(P - 2)), maxLev = Math.ceil(Math.log2(P)) + 4;
  for (let k = 1; k <= maxLev; k++) {
    const h = new D(1).div(2 ** k);
    for (let j = 1; j * 2 ** -k <= um; j += 2) sum = sum.plus(pair(h.times(j)));
    const In = half.times(sum).times(h);
    err = In.minus(I).abs(); I = In;
    if (k >= 3 && err.lte(tol.times(D.max(I.abs(), new D(10).pow(-P))))) break;
  }
  return { I, err };
}

export function integrate(lab) {
  finalize();
  if (S.busy === 'int') throw E(7);                   // ∫ within ∫
  const prevBusy = S.busy; S.busy = 'int';
  try {
    const a = S.y, b = S.x;
    const { I, err } = tanhSinh(x => callFn(lab, x), a, b);
    S.x = done(I); S.y = done(err); S.z = b; S.t = a; S.lift = true;
  } finally { S.busy = prevBusy; }
}
