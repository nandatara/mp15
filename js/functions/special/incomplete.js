// Regularized incomplete gamma P(a,x), Q(a,x) (A&S 6.5) and incomplete beta I_x(a,b) (A&S 26.5),
// to working precision. Each uses a power series or a continued fraction (modified Lentz),
// whichever converges well for the argument, so tails keep full relative accuracy.
import { D, E, zero, withPrec } from '../../core/precision.js';
import { lnGamma } from './gamma.js';

const one = () => new D(1);
const MAXIT = 200000;

/* ln Γ is the expensive part and the distributions call it with the same arguments repeatedly. */
const lgCache = new Map();
export function lgam(a) {
  const k = a.toString() + '|' + D.precision;
  let v = lgCache.get(k);
  if (!v) { v = lnGamma(a); if (lgCache.size > 500) lgCache.clear(); lgCache.set(k, v); }
  return v;
}
const eps = () => new D(10).pow(-(D.precision - 2));
const tiny = () => new D(10).pow(-(D.precision + 40));

/** x^a e^−x / Γ(a) */
const gPrefix = (a, x) => a.times(x.ln()).minus(x).minus(lgam(a)).exp();

function gSeries(a, x) {                   // P(a,x), best for x < a + 1
  let ap = a, del = one().div(a), sum = del; const e = eps();
  for (let n = 0; n < MAXIT; n++) {
    ap = ap.plus(1); del = del.times(x).div(ap); sum = sum.plus(del);
    if (del.abs().lt(sum.abs().times(e))) return sum.times(gPrefix(a, x));
  }
  throw E(0);
}
function gFraction(a, x) {                 // Q(a,x), best for x ≥ a + 1
  const t = tiny(), e = eps();
  let b = x.plus(1).minus(a), c = one().div(t), d = one().div(b), h = d;
  for (let i = 1; i < MAXIT; i++) {
    const an = new D(-i).times(new D(i).minus(a));
    b = b.plus(2);
    d = an.times(d).plus(b); if (d.abs().lt(t)) d = t;
    c = b.plus(an.div(c)); if (c.abs().lt(t)) c = t;
    d = one().div(d); const del = d.times(c); h = h.times(del);
    if (del.minus(1).abs().lt(e)) return gPrefix(a, x).times(h);
  }
  throw E(0);
}
function checkG(a, x) { if (a.lte(0) || x.isNeg()) throw E(0); }

/** Regularized lower incomplete gamma P(a, x) = γ(a,x)/Γ(a) */
export function gammaP(a, x) {
  checkG(a, x); if (x.isZero()) return zero();
  return withPrec(15, () => x.lt(a.plus(1)) ? gSeries(a, x) : one().minus(gFraction(a, x)));
}
/** Regularized upper incomplete gamma Q(a, x) = Γ(a,x)/Γ(a) = 1 − P(a, x) */
export function gammaQ(a, x) {
  checkG(a, x); if (x.isZero()) return one();
  return withPrec(15, () => x.lt(a.plus(1)) ? one().minus(gSeries(a, x)) : gFraction(a, x));
}

function betacf(a, b, x) {
  const t = tiny(), e = eps(), qab = a.plus(b), qap = a.plus(1), qam = a.minus(1);
  let c = one(), d = one().minus(qab.times(x).div(qap)); if (d.abs().lt(t)) d = t;
  d = one().div(d); let h = d;
  for (let m = 1; m < MAXIT; m++) {
    const m2 = 2 * m;
    let aa = new D(m).times(b.minus(m)).times(x).div(qam.plus(m2).times(a.plus(m2)));
    d = one().plus(aa.times(d)); if (d.abs().lt(t)) d = t;
    c = one().plus(aa.div(c)); if (c.abs().lt(t)) c = t;
    d = one().div(d); h = h.times(d).times(c);
    aa = a.plus(m).times(qab.plus(m)).times(x).neg().div(a.plus(m2).times(qap.plus(m2)));
    d = one().plus(aa.times(d)); if (d.abs().lt(t)) d = t;
    c = one().plus(aa.div(c)); if (c.abs().lt(t)) c = t;
    d = one().div(d); const del = d.times(c); h = h.times(del);
    if (del.minus(1).abs().lt(e)) return h;
  }
  throw E(0);
}
/** ln B(a, b) */
export const lnBeta = (a, b) => lgam(a).plus(lgam(b)).minus(lgam(a.plus(b)));

/** Regularized incomplete beta I_x(a, b). Pass upper = true for 1 − I_x(a, b), computed directly. */
export function betaI(x, a, b, upper = false) {
  if (a.lte(0) || b.lte(0) || x.isNeg() || x.gt(1)) throw E(0);
  if (x.isZero()) return upper ? one() : zero();
  if (x.eq(1)) return upper ? zero() : one();
  return withPrec(15, () => {
    const x1 = one().minus(x);
    const bt = a.times(x.ln()).plus(b.times(x1.ln())).minus(lnBeta(a, b)).exp();
    if (x.lt(a.plus(1).div(a.plus(b).plus(2)))) {
      const lower = bt.times(betacf(a, b, x)).div(a);
      return upper ? one().minus(lower) : lower;
    }
    const up = bt.times(betacf(b, a, x1)).div(b);
    return upper ? up : one().minus(up);
  });
}
