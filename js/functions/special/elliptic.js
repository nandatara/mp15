// Arithmetic–geometric mean and complete elliptic integrals K(m), E(m), parameter m = k² (A&S 17.6).
// The AGM converges quadratically: once a and b agree to half the working digits, one more step
// gives full precision. Stopping there also avoids looping on last-digit rounding noise.
import { D, E, PI, withPrec } from '../../core/precision.js';

const one = () => new D(1);
const halfTol = () => new D(10).pow(-Math.ceil(D.precision / 2 + 3));

export function agm(a, b) {
  if (a.isNeg() || b.isNeg()) throw E(0);
  if (a.isZero() || b.isZero()) return new D(0);
  return withPrec(10, () => {
    const t = halfTol();
    let prev = null;
    for (let i = 0; i < 100; i++) {
      const d = a.minus(b).abs();
      if (d.lte(a.times(t)) || (prev && d.gte(prev))) break;   // converged, or down to rounding noise
      prev = d; [a, b] = [a.plus(b).div(2), a.times(b).sqrt()];
    }
    return a.plus(b).div(2);
  });
}
/** K(m) = π / (2·AGM(1, √(1−m))), m < 1 */
export function ellipK(m) {
  if (m.gte(1)) throw E(0);
  return withPrec(10, () => PI().div(agm(one(), one().minus(m).sqrt()).times(2)));
}
/** E(m) = K(m)·(1 − Σ 2^{n−1} c_n²), c₀² = m (A&S 17.6.3–4), m ≤ 1 */
export function ellipE(m) {
  if (m.gt(1)) throw E(0);
  if (m.eq(1)) return one();
  return withPrec(10, () => {
    const t = halfTol();
    let a = one(), b = one().minus(m).sqrt(), sum = m.div(2), pw = new D('0.5');
    let prev = null;
    for (let i = 0; i < 100; i++) {
      const c = a.minus(b).div(2);
      if (prev && c.abs().gte(prev)) break;                 // down to rounding noise
      prev = c.abs(); pw = pw.times(2); sum = sum.plus(pw.times(c).times(c));
      [a, b] = [a.plus(b).div(2), a.times(b).sqrt()];
      if (c.abs().lte(a.times(t))) break;                // later terms are below the working precision
    }
    return PI().div(a.plus(b)).times(one().minus(sum));   // K = π / (2·AGM), AGM ≈ (a + b)/2
  });
}
