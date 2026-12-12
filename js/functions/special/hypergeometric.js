// Gauss hypergeometric ₂F₁(a, b; c; x) (A&S 15) and Kummer's confluent ₁F₁(a; b; x) (A&S 13).
import { D, E, isInt, withPrec } from '../../core/precision.js';
import { gamma, rgamma } from './gamma.js';

const one = () => new D(1);
const eps = () => new D(10).pow(-(D.precision + 2));
const nonPosInt = v => isInt(v) && v.lte(0);
const MAXIT = 1000000;

/** Σ (a)_k (b)_k / ((c)_k k!) x^k; b = null drops the (b)_k factor (₁F₁). */
function pfq(a, b, c, x) {
  const e = eps(), stopA = nonPosInt(a) ? -a.toNumber() : Infinity, stopB = b && nonPosInt(b) ? -b.toNumber() : Infinity;
  const last = Math.min(stopA, stopB);
  let term = one(), sum = one();
  for (let k = 0; k < MAXIT; k++) {
    if (k >= last) return sum;                            // terminating series
    term = term.times(a.plus(k)).times(b ? b.plus(k) : 1).div(c.plus(k)).div(k + 1).times(x);
    sum = sum.plus(term);
    if (term.isZero() || (term.abs().lt(sum.abs().times(e)) && k > 2)) return sum;
  }
  throw E(0);
}
export function hyp2f1(a, b, c, x) {
  if (nonPosInt(c)) throw E(0);
  const terminating = nonPosInt(a) || nonPosInt(b);
  return withPrec(15, () => {
    if (terminating) return pfq(a, b, c, x);
    if (x.eq(1)) {                                        // Gauss: Γ(c)Γ(c−a−b)/(Γ(c−a)Γ(c−b))
      if (c.minus(a).minus(b).lte(0)) throw E(0);
      return gamma(c).times(gamma(c.minus(a).minus(b))).times(rgamma(c.minus(a))).times(rgamma(c.minus(b)));
    }
    if (x.gt(1)) throw E(0);
    if (x.lt(-0.5)) {                                     // Pfaff: (1−x)^−a ₂F₁(a, c−b; c; x/(x−1))
      return one().minus(x).pow(a.neg()).times(pfq(a, c.minus(b), c, x.div(x.minus(1))));
    }
    return pfq(a, b, c, x);
  });
}
export function hyp1f1(a, b, x) {
  if (nonPosInt(b)) throw E(0);
  if (x.isNeg() && !nonPosInt(a)) {                       // Kummer: e^x ₁F₁(b−a; b; −x)
    return withPrec(15, () => x.exp().times(hyp1f1(b.minus(a), b, x.neg())));
  }
  return withPrec(Math.ceil(0.4343 * x.abs().toNumber()) + 15, () => pfq(a, null, b, x));
}
