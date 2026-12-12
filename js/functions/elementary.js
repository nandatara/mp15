// Elementary functions: powers, roots, logs, percent, time conversion.
import { D, E, zero, isInt } from '../core/precision.js';

export const pos = x => { if (x.lte(0)) throw E(0); return x; };
export const sqrt = x => { if (x.isNeg()) throw E(0); return x.sqrt(); };
export const recip = x => { if (x.isZero()) throw E(0); return new D(1).div(x); };
export const ln = x => pos(x).ln();
export const log10 = x => pos(x).log(10);
export const log2 = x => pos(x).log(2);

export function powYX(y, x) {
  if (y.isZero()) { if (x.gt(0)) return zero(); throw E(0); }
  if (y.isNeg() && !isInt(x)) throw E(0);
  return y.pow(x);
}
/** x-th root of y; odd roots of negatives allowed. */
export function rootYX(y, x) {
  if (x.isZero()) throw E(0);
  if (y.isNeg()) {
    if (isInt(x) && x.mod(2).abs().eq(1)) return y.neg().pow(new D(1).div(x)).neg();
    throw E(0);
  }
  if (y.isZero()) { if (x.gt(0)) return zero(); throw E(0); }
  return y.pow(new D(1).div(x));
}
export const sign = x => new D(x.isZero() ? 0 : x.s);
export const frac = x => x.minus(x.trunc());

/** Decimal hours → H.MMSS */
export function toHMS(x) {
  const s = x.s, a = x.abs(), H = a.trunc(), mf = a.minus(H).times(60), M = mf.trunc(), Sx = mf.minus(M).times(60);
  return H.plus(M.div(100)).plus(Sx.div(10000)).times(s);
}
/** H.MMSS → decimal hours */
export function fromHMS(x) {
  const s = x.s, a = x.abs(), H = a.trunc(), f = a.minus(H).times(100), M = f.trunc(), Sx = f.minus(M).times(100);
  return H.plus(M.div(60)).plus(Sx.div(3600)).times(s);
}
