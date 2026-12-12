// Trigonometric and hyperbolic functions, honouring DEG / RAD / GRAD.
import { D, E, zero, PI } from '../core/precision.js';
import { S } from '../core/state.js';

export const toRad = x => S.ang === 'DEG' ? x.times(PI()).div(180) : S.ang === 'GRD' ? x.times(PI()).div(200) : x;
export const fromRad = x => S.ang === 'DEG' ? x.times(180).div(PI()) : S.ang === 'GRD' ? x.times(200).div(PI()) : x;

/** sin/cos/tan in the current angle mode; exact at multiples of 90° (100 grad). */
export function trig(fn, x) {
  const per = { DEG: 360, GRD: 400 }[S.ang];
  if (per) {
    const q = per / 4, m = x.mod(per);
    if (m.mod(q).isZero()) {
      const k = ((m.div(q).toNumber() % 4) + 4) % 4;
      if (fn === 'sin') return new D([0, 1, 0, -1][k]);
      if (fn === 'cos') return new D([1, 0, -1, 0][k]);
      if (k % 2) throw E(0);
      return zero();
    }
  }
  return D[fn](toRad(x));
}
export const asin = x => { if (x.abs().gt(1)) throw E(0); return fromRad(D.asin(x)); };
export const acos = x => { if (x.abs().gt(1)) throw E(0); return fromRad(D.acos(x)); };
export const atan = x => fromRad(D.atan(x));

export const hyp = { sin: x => D.sinh(x), cos: x => D.cosh(x), tan: x => D.tanh(x) };
export const ahyp = {
  sin: x => D.asinh(x),
  cos: x => { if (x.lt(1)) throw E(0); return D.acosh(x); },
  tan: x => { if (x.abs().gte(1)) throw E(0); return D.atanh(x); },
};

/** Polar ↔ rectangular helpers return [first, second] for X and Y. */
export const rect = (r, th) => [r.times(trig('cos', th)), r.times(trig('sin', th))];
export const polar = (x, y) => [D.hypot(x, y), x.isZero() && y.isZero() ? zero() : fromRad(D.atan2(y, x))];
