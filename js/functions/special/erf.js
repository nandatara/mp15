// Error function (Abramowitz & Stegun 7.1.6):
// erf x = (2/√π) e^(−x²) Σ 2ⁿ x^(2n+1) / (1·3·…·(2n+1)). All terms positive, so no cancellation.
import { D, PI, zero, getP, withPrec } from '../../core/precision.js';

export function erf(x) {
  if (x.isZero()) return zero();
  const P = getP(), a = x.abs(), a2 = a.times(a);
  // Past this point erfc x < 10^−(P+8), so erf x = ±1 to working precision.
  if (a2.gt((P + 8) * 2.303 + Math.log(Math.max(1, a.toNumber())))) return new D(x.s);
  return withPrec(15, () => {
    let term = a, sum = a, n = 0; const eps = new D(10).pow(-(P + 15));
    for (;;) {
      n++; term = term.times(a2).times(2).div(2 * n + 1); sum = sum.plus(term);
      if (term.lt(sum.times(eps)) && n > a2.toNumber()) break;
    }
    return sum.times(a2.neg().exp()).times(2).div(PI().sqrt()).times(x.s);
  });
}
