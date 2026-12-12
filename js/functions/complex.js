// Complex arithmetic and elementary functions on { re, im } pairs of Decimals (principal branches).
// Trigonometric functions take radians, as the 15C does in complex mode.
import { D, E, PI, zero, isInt } from '../core/precision.js';

export const C = (re, im = 0) => ({ re: new D(re), im: new D(im) });
const ONE = () => C(1), I = () => C(0, 1);
const isZ = a => a.re.isZero() && a.im.isZero();

export const add = (a, b) => C(a.re.plus(b.re), a.im.plus(b.im));
export const sub = (a, b) => C(a.re.minus(b.re), a.im.minus(b.im));
export const mul = (a, b) => C(a.re.times(b.re).minus(a.im.times(b.im)), a.re.times(b.im).plus(a.im.times(b.re)));
export function div(a, b) {
  const d = b.re.times(b.re).plus(b.im.times(b.im));
  if (d.isZero()) throw E(0);
  return C(a.re.times(b.re).plus(a.im.times(b.im)).div(d), a.im.times(b.re).minus(a.re.times(b.im)).div(d));
}
export const abs = a => D.hypot(a.re, a.im);
export const arg = a => isZ(a) ? zero() : D.atan2(a.im, a.re);
export const recip = a => div(ONE(), a);
export const sq = a => mul(a, a);
export const scale = (a, k) => C(a.re.times(k), a.im.times(k));

export function exp(a) { const r = a.re.exp(); return C(r.times(D.cos(a.im)), r.times(D.sin(a.im))); }
export function ln(a) { if (isZ(a)) throw E(0); return C(abs(a).ln(), arg(a)); }
/** Principal square root, written to avoid cancellation. */
export function sqrt(a) {
  if (isZ(a)) return C(0);
  const r = abs(a);
  if (!a.re.isNeg()) { const t = r.plus(a.re).div(2).sqrt(); return C(t, a.im.div(t.times(2))); }
  const t = r.minus(a.re).div(2).sqrt();
  return C(a.im.abs().div(t.times(2)), a.im.isNeg() ? t.neg() : t);
}
/** y^x. Whole-number real exponents use repeated squaring, so (−2)³ is exactly −8. */
export function pow(y, x) {
  if (isZ(y)) { if (x.im.isZero() && x.re.gt(0)) return C(0); throw E(0); }
  if (x.im.isZero() && isInt(x.re) && x.re.abs().lte(1e6)) {
    let n = x.re.abs().toNumber(), b = y, r = ONE();
    while (n) { if (n & 1) r = mul(r, b); b = sq(b); n = Math.floor(n / 2); }
    return x.re.isNeg() ? recip(r) : r;
  }
  return exp(mul(x, ln(y)));
}
export const logb = (a, base) => scale(ln(a), new D(1).div(new D(base).ln()));
/** x-th root of y. A real y with an odd whole-number x gives the real root (∛−8 = −2);
 *  otherwise the principal complex root. */
export function root(y, x) {
  if (y.im.isZero() && x.im.isZero() && isInt(x.re) && x.re.mod(2).abs().eq(1)) {
    const r = y.re.abs().pow(new D(1).div(x.re));
    return C(y.re.isNeg() ? r.neg() : r);
  }
  return pow(y, recip(x));
}

export const sin = a => C(D.sin(a.re).times(D.cosh(a.im)), D.cos(a.re).times(D.sinh(a.im)));
export const cos = a => C(D.cos(a.re).times(D.cosh(a.im)), D.sin(a.re).times(D.sinh(a.im)).neg());
export function tan(a) {
  const a2 = a.re.times(2), b2 = a.im.times(2), d = D.cos(a2).plus(D.cosh(b2));
  if (d.isZero()) throw E(0);
  return C(D.sin(a2).div(d), D.sinh(b2).div(d));
}
export const sinh = a => C(D.sinh(a.re).times(D.cos(a.im)), D.cosh(a.re).times(D.sin(a.im)));
export const cosh = a => C(D.cosh(a.re).times(D.cos(a.im)), D.sinh(a.re).times(D.sin(a.im)));
export function tanh(a) {
  const a2 = a.re.times(2), b2 = a.im.times(2), d = D.cosh(a2).plus(D.cos(b2));
  if (d.isZero()) throw E(0);
  return C(D.sinh(a2).div(d), D.sin(b2).div(d));
}
/** asin z = −i ln(iz + √(1 − z²)) */
export function asin(z) { const w = ln(add(mul(I(), z), sqrt(sub(ONE(), sq(z))))); return C(w.im, w.re.neg()); }
export function acos(z) { const s = asin(z); return C(PI().div(2).minus(s.re), s.im.neg()); }
/** atan z = (i/2)[ln(1 − iz) − ln(1 + iz)] */
export function atan(z) {
  const iz = mul(I(), z), d = sub(ln(sub(ONE(), iz)), ln(add(ONE(), iz)));
  return C(d.im.neg().div(2), d.re.div(2));
}
export const asinh = z => ln(add(z, sqrt(add(sq(z), ONE()))));
export const acosh = z => ln(add(z, mul(sqrt(add(z, ONE())), sqrt(sub(z, ONE())))));
export function atanh(z) { const d = sub(ln(add(ONE(), z)), ln(sub(ONE(), z))); return C(d.re.div(2), d.im.div(2)); }
