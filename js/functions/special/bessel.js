// Bessel functions (A&S ch. 9–10): Jν, Yν, Iν, Kν, spherical jₙ, yₙ and Airy Ai, Bi, to working precision.
// Moderate x: ascending series with guard digits for the cancellation (A&S 9.1.10, 9.1.11, 9.6.10, 9.6.11).
// Large x: Hankel's asymptotic expansions (A&S 9.2.5–10, 9.7.1–2), accurate to full precision there.
import { D, E, PI, zero, getP, withPrec } from '../../core/precision.js';
import { gamma } from './gamma.js';
import { eulerGamma } from './constants.js';

const one = () => new D(1);
const eps = () => new D(10).pow(-(D.precision + 2));
const isN = v => v.isInteger();
const odd = n => !n.mod(2).isZero();
const LOG10E = 0.4343;
const asymOK = (nu, x) => x.gt(1.2 * (getP() + 15) + nu.toNumber() ** 2 / 2);

/** Σ (∓1)^k (x/2)^{2k+ν} / (k! Γ(k+ν+1)), at the current precision. */
function series(nu, x, modified) {
  const h = x.div(2), h2 = h.times(h), e = eps();
  let term = h.pow(nu).div(gamma(nu.plus(1))), sum = term;
  for (let k = 1; k < 1e6; k++) {
    term = term.times(h2).div(k).div(nu.plus(k)); if (!modified) term = term.neg();
    sum = sum.plus(term);
    if (term.abs().lte(sum.abs().times(e)) && k > h.toNumber()) break;
  }
  return sum;
}
/** Hankel's expansion: returns { J, Y } or { I, K } pieces from a_k(ν)/x^k. */
function hankel(nu, x, kind) {
  const mu = nu.times(nu).times(4), e = eps();
  let a = one(), P = one(), Q = zero(), S = one(), A = one(), prev = null;
  for (let k = 1; k < 100000; k++) {
    a = a.times(mu.minus((2 * k - 1) ** 2)).div(x.times(8 * k));
    if (a.isZero()) break;                                  // half-integer order: the series ends
    if (prev && a.abs().gt(prev)) break;                    // asymptotic series: stop at the smallest term
    prev = a.abs();
    const sg = Math.floor(k / 2) % 2 ? -1 : 1;
    if (k % 2) Q = Q.plus(a.times(sg)); else P = P.plus(a.times(sg));
    S = S.plus(a); A = A.plus(k % 2 ? a.neg() : a);
    if (a.abs().lt(e)) break;
  }
  if (kind === 'JY') {
    const chi = x.minus(nu.div(2).plus(0.25).times(PI())), r = new D(2).div(PI().times(x)).sqrt();
    return { J: r.times(P.times(D.cos(chi)).minus(Q.times(D.sin(chi)))), Y: r.times(P.times(D.sin(chi)).plus(Q.times(D.cos(chi)))) };
  }
  return { K: PI().div(x.times(2)).sqrt().times(x.neg().exp()).times(S), I: x.exp().div(PI().times(2).times(x).sqrt()).times(A) };
}

export function besselJ(nu, x) {
  if (isN(nu) && nu.isNeg()) { const r = besselJ(nu.neg(), x); return odd(nu) ? r.neg() : r; }
  if (x.isNeg()) { if (!isN(nu)) throw E(0); const r = besselJ(nu, x.neg()); return odd(nu) ? r.neg() : r; }
  if (x.isZero()) { if (nu.isZero()) return one(); if (nu.gt(0)) return zero(); throw E(0); }
  if (asymOK(nu, x)) return withPrec(12, () => hankel(nu, x, 'JY').J);
  return withPrec(Math.ceil(LOG10E * x.toNumber()) + 15, () => series(nu, x, false));
}
export function besselI(nu, x) {
  if (isN(nu) && nu.isNeg()) return besselI(nu.neg(), x);
  if (x.isNeg()) { if (!isN(nu)) throw E(0); const r = besselI(nu, x.neg()); return odd(nu) ? r.neg() : r; }
  if (x.isZero()) { if (nu.isZero()) return one(); if (nu.gt(0)) return zero(); throw E(0); }
  if (asymOK(nu, x)) return withPrec(12, () => hankel(nu, x, 'IK').I);
  return withPrec(15, () => series(nu, x, true));
}

/** Extra digits when sin(νπ) is small (ν close to an integer). */
const nearInt = nu => Math.max(0, Math.ceil(-Math.log10(Math.abs(Math.sin(Math.PI * nu.toNumber())) || 1e-300)));

/** Integer-order Y_n (A&S 9.1.11) and K_n (A&S 9.6.11), with ψ(m+1) = −γ + H_m. */
function integerYK(n, x, kind) {
  const h = x.div(2), h2 = h.times(h), m = n.toNumber(), e = eps(), g = eulerGamma(), pi = PI();
  // finite sum Σ_{k<n} (n−k−1)!/k! (∓h²)^k
  let fin = zero(), t = m > 0 ? gamma(n) : zero();          // (n−1)!/0!
  for (let k = 0; k < m; k++) {
    if (k > 0) t = t.times(kind === 'Y' ? h2 : h2.neg()).div(k).div(m - k);
    fin = fin.plus(t);
  }
  // infinite sum Σ (ψ(k+1) + ψ(n+k+1)) (∓h²)^k / (k!(n+k)!)
  let c = one().div(gamma(n.plus(1))), Hk = zero(), Hnk = zero(), inf = zero();
  for (let j = 1; j <= m; j++) Hnk = Hnk.plus(one().div(j));
  for (let k = 0; k < 1e6; k++) {
    if (k > 0) { c = c.times(kind === 'Y' ? h2.neg() : h2).div(k).div(m + k); Hk = Hk.plus(one().div(k)); Hnk = Hnk.plus(one().div(m + k)); }
    const term = c.times(Hk.plus(Hnk).minus(g.times(2)));
    inf = inf.plus(term);
    if (k > h.toNumber() && term.abs().lte(inf.abs().times(e))) break;
  }
  if (kind === 'Y') {
    const J = series(n, x, false);
    return fin.times(h.pow(-m)).neg().div(pi).plus(new D(2).div(pi).times(h.ln()).times(J)).minus(h.pow(m).div(pi).times(inf));
  }
  const I = series(n, x, true), sg = m % 2 ? -1 : 1;
  return fin.times(h.pow(-m)).div(2).minus(h.ln().times(I).times(sg)).plus(h.pow(m).div(2).times(inf).times(sg));
}

export function besselY(nu, x) {
  if (x.lte(0)) throw E(0);
  if (isN(nu) && nu.isNeg()) { const r = besselY(nu.neg(), x); return odd(nu) ? r.neg() : r; }
  if (asymOK(nu, x)) return withPrec(12, () => hankel(nu, x, 'JY').Y);
  const guard = Math.ceil(LOG10E * x.toNumber()) + 15;
  if (isN(nu)) return withPrec(guard, () => integerYK(nu, x, 'Y'));
  return withPrec(guard + nearInt(nu), () => {
    const a = nu.times(PI());
    return series(nu, x, false).times(D.cos(a)).minus(series(nu.neg(), x, false)).div(D.sin(a));
  });
}
export function besselK(nu, x) {
  if (x.lte(0)) throw E(0);
  nu = nu.abs();
  if (asymOK(nu, x)) return withPrec(12, () => hankel(nu, x, 'IK').K);
  const guard = Math.ceil(2 * LOG10E * x.toNumber()) + 15;
  if (isN(nu)) return withPrec(guard, () => integerYK(nu, x, 'K'));
  return withPrec(guard + nearInt(nu), () =>
    PI().div(2).times(series(nu.neg(), x, true).minus(series(nu, x, true))).div(D.sin(nu.times(PI()))));
}

/** Spherical Bessel jₙ(x) = √(π/2x) J_{n+½}(x), yₙ(x) = (−1)^{n+1} √(π/2x) J_{−n−½}(x) (A&S 10.1.1, 10.1.15). */
export function sphJ(n, x) {
  if (!isN(n) || n.isNeg()) throw E(0);
  if (x.isZero()) return n.isZero() ? one() : zero();
  if (x.isNeg()) { const r = sphJ(n, x.neg()); return odd(n) ? r.neg() : r; }
  return withPrec(10, () => PI().div(x.times(2)).sqrt().times(besselJ(n.plus(0.5), x)));
}
export function sphY(n, x) {
  if (!isN(n) || n.isNeg() || x.isZero()) throw E(0);
  if (x.isNeg()) { const r = sphY(n, x.neg()); return odd(n) ? r : r.neg(); }
  return withPrec(10, () => {
    const r = PI().div(x.times(2)).sqrt().times(besselJ(n.plus(0.5).neg(), x));
    return odd(n) ? r : r.neg();
  });
}

/** Airy functions through Bessel functions of order ±1/3 (A&S 10.4.14–17). */
export function airy(x, which) {
  return withPrec(12, () => {
    const third = one().div(3);
    if (x.isZero()) {
      const g = gamma(new D(2).div(3));
      return which === 'Ai' ? one().div(new D(3).pow(new D(2).div(3)).times(g)) : one().div(new D(3).pow(one().div(6)).times(g));
    }
    const z = x.abs(), zeta = z.pow(1.5).times(2).div(3);
    if (x.gt(0)) {
      if (which === 'Ai') return z.div(3).sqrt().times(besselK(third, zeta)).div(PI());
      return z.div(3).sqrt().times(besselI(third.neg(), zeta).plus(besselI(third, zeta)));
    }
    const jp = besselJ(third, zeta), jm = besselJ(third.neg(), zeta);
    if (which === 'Ai') return z.sqrt().div(3).times(jp.plus(jm));
    return z.div(3).sqrt().times(jm.minus(jp));
  });
}
