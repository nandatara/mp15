// Special functions of a complex argument, at working precision (Phase 3b).
// Values are { re, im } pairs of Decimals (see functions/complex.js). Real arguments fall back to the
// real routines, so results on the real axis are identical to real mode (and exact where those are).
import { D, E, PI, zero, isInt, getP, withPrec } from '../../core/precision.js';
import * as Cx from '../complex.js';
import { gamma, lnGamma, digamma, bern2k } from './gamma.js';
import { erf } from './erf.js';
import { erfc } from './expint.js';
import { zeta } from './zeta.js';
import { besselJ, besselY, besselI, besselK } from './bessel.js';
import { eulerGamma } from './constants.js';

const { C } = Cx;
const one = () => new D(1);
const real = z => z.im.isZero();
const isPole = z => real(z) && isInt(z.re) && z.re.lte(0);
const eps = () => new D(10).pow(-(D.precision + 2));
const mag = z => Cx.abs(z).toNumber();

/* ---------- ln Γ, Γ, ψ (A&S 6.1.41, 6.3.18) ---------- */
/** Principal ln Γ(z): Stirling's series at w = z + N (Re w ≥ 2·digits), minus Σ ln(z + j) term by term,
 *  which keeps the imaginary part continuous everywhere except across the negative real axis. */
export function lnGammaC(z) {
  if (isPole(z)) throw E(0);
  if (real(z) && z.re.gt(0)) return C(lnGamma(z.re));
  return withPrec(25 + Math.max(0, Math.ceil(Math.log10(mag(z) + 1))), () => {
    const wp = D.precision, N = Math.max(0, Math.ceil(2 * wp - z.re.toNumber()));
    let logs = C(0);
    for (let j = 0; j < N; j++) logs = Cx.add(logs, Cx.ln(C(z.re.plus(j), z.im)));
    const w = C(z.re.plus(N), z.im), lw = Cx.ln(w), w2 = Cx.sq(w), e = eps();
    let s = Cx.add(Cx.sub(Cx.mul(C(w.re.minus(0.5), w.im), lw), w), C(PI().times(2).ln().div(2)));
    let wpow = w;                                               // w^(2k−1)
    for (let k = 1; k < 4 * wp; k++) {
      const t = Cx.scale(Cx.recip(wpow), bern2k(k).div((2 * k) * (2 * k - 1)));
      s = Cx.add(s, t);
      if (Cx.abs(t).lt(e)) break;
      wpow = Cx.mul(wpow, w2);
    }
    return Cx.sub(s, logs);
  });
}
export function gammaC(z) {
  if (isPole(z)) throw E(0);
  if (real(z)) return C(gamma(z.re));
  return withPrec(15, () => Cx.exp(lnGammaC(z)));
}
/** ψ(z) = ψ(z + N) − Σ 1/(z + j), with ψ(w) ~ ln w − 1/(2w) − Σ B₂ₖ/(2k·w^{2k}). */
export function digammaC(z) {
  if (isPole(z)) throw E(0);
  if (real(z)) return C(digamma(z.re));
  return withPrec(25, () => {
    const wp = D.precision, N = Math.max(0, Math.ceil(wp - z.re.toNumber()));
    let s = C(0);
    for (let j = 0; j < N; j++) s = Cx.add(s, Cx.recip(C(z.re.plus(j), z.im)));
    const w = C(z.re.plus(N), z.im), w2 = Cx.sq(w), e = eps();
    let r = Cx.sub(Cx.ln(w), Cx.recip(Cx.scale(w, 2))), wpow = w2;
    for (let k = 1; k < 4 * wp; k++) {
      const t = Cx.scale(Cx.recip(wpow), bern2k(k).div(2 * k));
      r = Cx.sub(r, t);
      if (Cx.abs(t).lt(e)) break;
      wpow = Cx.mul(wpow, w2);
    }
    return Cx.sub(r, s);
  });
}

/* ---------- erf, erfc (A&S 7.1.5, 7.1.14) ---------- */
function erfSeries(z) {                    // 2/√π Σ (−1)^n z^{2n+1} / (n!(2n+1))
  return withPrec(Math.ceil(0.4343 * mag(z) ** 2) + 15, () => {
    const z2 = Cx.sq(z), e = eps();
    let term = z, sum = z;
    for (let n = 1; n < 1e6; n++) {
      term = Cx.scale(Cx.mul(term, z2), new D(-1).div(n));
      const t = Cx.scale(term, one().div(2 * n + 1));
      sum = Cx.add(sum, t);
      if (Cx.abs(t).lte(Cx.abs(sum).times(e))) break;
    }
    return Cx.scale(sum, new D(2).div(PI().sqrt()));
  });
}
function erfcFraction(z) {                 // Re z > 0: e^{−z²}/√π · 1/(z + ½/(z + 1/(z + 3/2/(z + …))))
  return withPrec(15, () => {
    const tiny = new D(10).pow(-(D.precision + 30)), e = eps(), small = c => Cx.abs(c).lt(tiny) ? C(tiny) : c;
    let f = z, Cc = z, Dd = C(0);
    for (let n = 1; n < 1e6; n++) {
      const a = new D(n).div(2);
      Dd = small(Cx.add(z, Cx.scale(Dd, a))); Dd = Cx.recip(Dd);
      Cc = small(Cx.add(z, Cx.scale(Cx.recip(Cc), a)));
      const del = Cx.mul(Cc, Dd); f = Cx.mul(f, del);
      if (Cx.abs(Cx.sub(del, C(1))).lt(e)) break;
    }
    return Cx.div(Cx.exp(negC(Cx.sq(z))), Cx.scale(f, PI().sqrt()));
  });
}
const negC = z => C(z.re.neg(), z.im.neg());
/** Continued fraction where it converges fast (Re z ≥ 1 and |z| beyond the series' comfortable range). */
const useFraction = z => z.re.gte(1) && mag(z) ** 2 > 1.15 * (getP() + 10);
export function erfC(z) {
  if (real(z)) return C(erf(z.re));
  if (z.re.isNeg()) return negC(erfC(negC(z)));
  return useFraction(z) ? Cx.sub(C(1), erfcFraction(z)) : erfSeries(z);
}
export function erfcC(z) {
  if (real(z)) return C(erfc(z.re));
  if (z.re.isNeg()) return Cx.sub(C(2), erfcC(negC(z)));
  return useFraction(z) ? erfcFraction(z) : Cx.sub(C(1), erfSeries(z));
}

/* ---------- ζ(s) (A&S 23.2) ---------- */
/** Borwein's accelerated series for Re s > 0, with more terms as |Im s| grows (the error bound carries
 *  e^{π|t|/2}); the functional equation for Re s < 0. */
export function zetaC(s) {
  if (real(s)) return C(zeta(s.re));
  const t = s.im.abs().toNumber();
  if (s.re.isNeg()) return withPrec(15 + Math.ceil(0.7 * t), () => {
    const s1 = Cx.sub(C(1), s), pi = PI();
    const f = Cx.mul(Cx.mul(Cx.pow(C(2), s), Cx.pow(C(pi), Cx.sub(s, C(1)))), Cx.sin(Cx.scale(s, pi.div(2))));
    return Cx.mul(Cx.mul(f, gammaC(s1)), zetaC(s1));
  });
  return withPrec(15 + Math.ceil(0.5 * t), () => {
    const n = Math.ceil(1.31 * D.precision + 0.9 * t) + 5;
    let e = one(), d = [e];
    for (let i = 1; i <= n; i++) { e = e.times(4 * (n + i - 1) * (n - i + 1)).div((2 * i - 1) * (2 * i)); d.push(d[i - 1].plus(e)); }
    const dn = d[n], negS = negC(s);
    let sum = C(0);
    for (let k = 0; k < n; k++) {
      const p = Cx.exp(Cx.scale(negS, new D(k + 1).ln()));       // (k+1)^{−s}
      const term = Cx.scale(p, d[k].minus(dn));
      sum = k % 2 ? Cx.sub(sum, term) : Cx.add(sum, term);
    }
    const den = Cx.scale(Cx.sub(C(1), Cx.exp(Cx.scale(Cx.sub(C(1), s), new D(2).ln()))), dn);
    return negC(Cx.div(sum, den));
  });
}

/* ---------- Bessel functions of complex argument, real order (A&S 9.1, 9.2, 9.6, 9.7) ---------- */
const order = nu => { if (!nu.im.isZero()) throw E(0); return nu.re; };
const half = z => Cx.scale(z, new D('0.5'));
/** (z/2)^ν, principal branch; exact repeated squaring for whole ν. */
const halfPow = (z, nu) => Cx.pow(half(z), C(nu));
function seriesC(nu, z, modified) {
  const h2 = Cx.sq(half(z)), e = eps(), hm = mag(z) / 2;
  let term = Cx.scale(halfPow(z, nu), one().div(gamma(nu.plus(1)))), sum = term;
  for (let k = 1; k < 1e6; k++) {
    term = Cx.scale(Cx.mul(term, h2), one().div(nu.plus(k).times(k)));
    if (!modified) term = negC(term);
    sum = Cx.add(sum, term);
    if (k > hm && Cx.abs(term).lte(Cx.abs(sum).times(e))) break;
  }
  return sum;
}
/** Hankel's expansion pieces P, Q (J, Y) or S (K) in powers of 1/z. */
function hankelC(nu, z, kind) {
  const mu = nu.times(nu).times(4), e = eps();
  let a = C(1), P = C(1), Q = C(0), S = C(1), prev = null;
  for (let k = 1; k < 100000; k++) {
    a = Cx.div(Cx.scale(a, mu.minus((2 * k - 1) ** 2)), Cx.scale(z, 8 * k));
    const am = Cx.abs(a);
    if (am.isZero()) break;
    if (prev && am.gt(prev)) break;
    prev = am;
    const sg = Math.floor(k / 2) % 2 ? -1 : 1;
    if (k % 2) Q = Cx.add(Q, Cx.scale(a, sg)); else P = Cx.add(P, Cx.scale(a, sg));
    S = Cx.add(S, a);
    if (am.lt(e)) break;
  }
  if (kind === 'K') return Cx.mul(Cx.sqrt(Cx.div(C(PI()), Cx.scale(z, 2))), Cx.mul(Cx.exp(negC(z)), S));
  const chi = Cx.sub(z, C(nu.div(2).plus(0.25).times(PI())));
  const r = Cx.sqrt(Cx.div(C(2), Cx.scale(z, PI())));
  const c = Cx.cos(chi), s = Cx.sin(chi);
  return kind === 'J' ? Cx.mul(r, Cx.sub(Cx.mul(P, c), Cx.mul(Q, s))) : Cx.mul(r, Cx.add(Cx.mul(P, s), Cx.mul(Q, c)));
}
const asymOK = (nu, z) => z.re.gt(0) && mag(z) > 1.2 * (getP() + 15) + nu.toNumber() ** 2 / 2;
const guardJ = z => Math.ceil(0.4343 * (mag(z) - z.im.abs().toNumber())) + 15;      // terms ~e^|z|, J ~ e^|Im z|
const guardI = z => Math.ceil(0.4343 * (mag(z) - z.re.abs().toNumber())) + 15;      // I ~ e^|Re z|
const nearInt = nu => Math.max(0, Math.ceil(-Math.log10(Math.abs(Math.sin(Math.PI * nu.toNumber())) || 1e-300)));
const odd = n => !n.mod(2).isZero();

export function besselJC(nuC, z) {
  const nu = order(nuC);
  if (real(z) && (isInt(nu) || !z.re.isNeg())) return C(besselJ(nu, z.re));
  if (isInt(nu) && nu.isNeg()) { const r = besselJC(C(nu.neg()), z); return odd(nu) ? negC(r) : r; }
  if (asymOK(nu, z)) return withPrec(12, () => hankelC(nu, z, 'J'));
  return withPrec(guardJ(z), () => seriesC(nu, z, false));
}
export function besselIC(nuC, z) {
  const nu = order(nuC);
  if (real(z) && (isInt(nu) || !z.re.isNeg())) return C(besselI(nu, z.re));
  if (isInt(nu) && nu.isNeg()) return besselIC(C(nu.neg()), z);
  return withPrec(guardI(z), () => seriesC(nu, z, true));
}
/** Integer-order Y_n, K_n by A&S 9.1.11 and 9.6.11, in complex arithmetic. */
function integerYKC(n, z, kind) {
  const h = half(z), h2 = Cx.sq(h), m = n.toNumber(), e = eps(), g = eulerGamma(), pi = PI(), hm = mag(z) / 2;
  const sgn = kind === 'Y' ? h2 : negC(h2);
  let fin = C(0), t = m > 0 ? C(gamma(n)) : C(0);
  for (let k = 0; k < m; k++) { if (k > 0) t = Cx.scale(Cx.mul(t, sgn), one().div((m - k) * k)); fin = Cx.add(fin, t); }
  let c = C(one().div(gamma(n.plus(1)))), Hk = zero(), Hnk = zero(), inf = C(0);
  for (let j = 1; j <= m; j++) Hnk = Hnk.plus(one().div(j));
  const step = kind === 'Y' ? negC(h2) : h2;
  for (let k = 0; k < 1e6; k++) {
    if (k > 0) { c = Cx.scale(Cx.mul(c, step), one().div(k * (m + k))); Hk = Hk.plus(one().div(k)); Hnk = Hnk.plus(one().div(m + k)); }
    const term = Cx.scale(c, Hk.plus(Hnk).minus(g.times(2)));
    inf = Cx.add(inf, term);
    if (k > hm && Cx.abs(term).lte(Cx.abs(inf).times(e))) break;
  }
  const hPow = p => Cx.pow(h, C(p)), lh = Cx.ln(h);
  if (kind === 'Y') {
    const J = seriesC(n, z, false);
    return Cx.sub(Cx.add(Cx.scale(Cx.mul(fin, hPow(-m)), one().neg().div(pi)), Cx.scale(Cx.mul(lh, J), new D(2).div(pi))),
      Cx.scale(Cx.mul(hPow(m), inf), one().div(pi)));
  }
  const I = seriesC(n, z, true), sg = m % 2 ? -1 : 1;
  return Cx.add(Cx.sub(Cx.scale(Cx.mul(fin, hPow(-m)), new D('0.5')), Cx.scale(Cx.mul(lh, I), sg)), Cx.scale(Cx.mul(hPow(m), inf), new D(sg).div(2)));
}
export function besselYC(nuC, z) {
  const nu = order(nuC);
  if (real(z) && z.re.gt(0)) return C(besselY(nu, z.re));
  if (real(z) && z.re.isZero()) throw E(0);
  if (isInt(nu) && nu.isNeg()) { const r = besselYC(C(nu.neg()), z); return odd(nu) ? negC(r) : r; }
  if (asymOK(nu, z)) return withPrec(12, () => hankelC(nu, z, 'Y'));
  const g = guardJ(z) + 5;
  if (isInt(nu)) return withPrec(g, () => integerYKC(nu, z, 'Y'));
  return withPrec(g + nearInt(nu), () => {
    const a = nu.times(PI());
    return Cx.scale(Cx.sub(Cx.scale(seriesC(nu, z, false), D.cos(a)), seriesC(nu.neg(), z, false)), one().div(D.sin(a)));
  });
}
export function besselKC(nuC, z) {
  const nu = order(nuC).abs();
  if (real(z) && z.re.gt(0)) return C(besselK(nu, z.re));
  if (real(z) && z.re.isZero()) throw E(0);
  if (asymOK(nu, z)) return withPrec(12, () => hankelC(nu, z, 'K'));
  const g = Math.ceil(0.4343 * (mag(z) + z.re.abs().toNumber())) + 20;
  if (isInt(nu)) return withPrec(g, () => integerYKC(nu, z, 'K'));
  return withPrec(g + nearInt(nu), () =>
    Cx.scale(Cx.sub(seriesC(nu.neg(), z, true), seriesC(nu, z, true)), PI().div(2).div(D.sin(nu.times(PI())))));
}
