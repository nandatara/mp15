// Integer functions: factorial helpers, permutations, combinations, GCD, LCM, MOD.
import { D, E, zero, isInt, big, withPrec } from '../core/precision.js';
import { lnGamma } from './special/gamma.js';

export const gcdB = (a, b) => { a = a < 0n ? -a : a; b = b < 0n ? -b : b; while (b) [a, b] = [b, a % b]; return a; };

function needNat(y, x) { if (!isInt(x) || !isInt(y) || x.isNeg() || y.isNeg() || x.gt(y)) throw E(0); }

export function perm(y, x) {
  needNat(y, x);
  if (x.lte(20000)) { const Y = big(y); let r = 1n; for (let i = 0n; i < big(x); i++) r *= Y - i; return new D(r.toString()); }
  return withPrec(10, () => lnGamma(y.plus(1)).minus(lnGamma(y.minus(x).plus(1))).exp());
}
export function comb(y, x) {
  needNat(y, x);
  const k = D.min(x, y.minus(x));
  if (k.lte(20000)) { const Y = big(y), K = big(k); let r = 1n; for (let i = 1n; i <= K; i++) r = r * (Y - K + i) / i; return new D(r.toString()); }
  return withPrec(10, () => lnGamma(y.plus(1)).minus(lnGamma(x.plus(1))).minus(lnGamma(y.minus(x).plus(1))).exp());
}
export function gcd(y, x) { if (!isInt(x) || !isInt(y)) throw E(0); return new D(gcdB(big(y), big(x)).toString()); }
export function lcm(y, x) {
  if (!isInt(x) || !isInt(y)) throw E(0);
  const a = big(y), b = big(x); if (!a || !b) return zero();
  const l = a * b / gcdB(a, b); return new D((l < 0n ? -l : l).toString());
}
/** Floored modulo: result has the sign of x. */
export function mod(y, x) { if (x.isZero()) throw E(0); return y.minus(x.times(y.div(x).floor())); }
