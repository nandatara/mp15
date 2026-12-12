// Exponential, sine and cosine integrals (A&S ch. 5) and Fresnel integrals (A&S 7.3), to working precision.
// Small and moderate arguments use power series with guard digits for the cancellation;
// large arguments use the asymptotic expansions, which are accurate there to full precision.
import { D, E, PI, zero, getP, withPrec } from '../../core/precision.js';
import { eulerGamma } from './constants.js';
import { gammaQ } from './incomplete.js';

const one = () => new D(1);
const eps = () => new D(10).pow(-(D.precision + 2));
const LOG10E = 0.4343;
/** Above this argument the asymptotic series reaches full precision (its smallest term is about e^−x). */
const big = x => x.gt(2.303 * (getP() + 10) + 5);

/** E₁(x), x > 0: series below 4, continued fraction above (A&S 5.1.11, 5.1.22). */
export function E1(x) {
  if (x.lte(0)) throw E(0);
  if (x.lt(4)) return withPrec(12, () => {
    let term = one(), sum = zero(); const e = eps();
    for (let k = 1; ; k++) { term = term.times(x.neg()).div(k); const t = term.div(k); sum = sum.plus(t); if (t.abs().lt(e)) break; }
    return eulerGamma().neg().minus(x.ln()).minus(sum);
  });
  return withPrec(12, () => {
    const t = new D(10).pow(-(D.precision + 30)), e = eps();
    let b = x.plus(1), c = one().div(t), d = one().div(b), h = d;
    for (let i = 1; i < 200000; i++) {
      const an = new D(-i * i); b = b.plus(2);
      d = an.times(d).plus(b); if (d.abs().lt(t)) d = t; d = one().div(d);
      c = b.plus(an.div(c)); if (c.abs().lt(t)) c = t;
      const del = c.times(d); h = h.times(del);
      if (del.minus(1).abs().lt(e)) return h.times(x.neg().exp());
    }
    throw E(0);
  });
}
/** Ei(x) = −E₁(−x) for x < 0; for x > 0 a positive-term series, or the asymptotic series e^x/x·Σk!/x^k. */
export function Ei(x) {
  if (x.isZero()) throw E(0);
  if (x.isNeg()) return E1(x.neg()).neg();
  if (big(x)) return withPrec(12, () => {
    let term = one(), sum = one(); const e = eps();
    for (let k = 1; ; k++) { const nt = term.times(k).div(x); if (nt.gte(term) || nt.lt(e)) break; term = nt; sum = sum.plus(term); }
    return x.exp().div(x).times(sum);
  });
  return withPrec(12, () => {
    let term = one(), sum = zero(); const e = eps();
    for (let k = 1; ; k++) { term = term.times(x).div(k); const t = term.div(k); sum = sum.plus(t); if (t.lt(sum.times(e))) break; }
    return eulerGamma().plus(x.ln()).plus(sum);
  });
}

/** Auxiliary f, g for Si and Ci at large x (A&S 5.2.34–35). */
function fgSiCi(x) {
  const x2 = x.times(x), e = eps();
  let tf = one(), f = one(), tg = one(), g = one();
  for (let k = 1; ; k++) {
    const nf = tf.times(-(2 * k - 1) * (2 * k)).div(x2);
    if (nf.abs().gte(tf.abs()) || nf.abs().lt(e)) break; tf = nf; f = f.plus(tf);
  }
  for (let k = 1; ; k++) {
    const ng = tg.times(-(2 * k) * (2 * k + 1)).div(x2);
    if (ng.abs().gte(tg.abs()) || ng.abs().lt(e)) break; tg = ng; g = g.plus(tg);
  }
  return [f.div(x), g.div(x2)];
}
/** Sine integral Si(x) = ∫₀ˣ sin t / t dt */
export function Si(x) {
  if (x.isZero()) return zero();
  if (x.isNeg()) return Si(x.neg()).neg();
  if (big(x)) return withPrec(12, () => { const [f, g] = fgSiCi(x); return PI().div(2).minus(f.times(D.cos(x))).minus(g.times(D.sin(x))); });
  return withPrec(Math.ceil(LOG10E * x.toNumber()) + 12, () => {
    const x2 = x.times(x), e = eps(); let u = x, sum = x;
    for (let k = 0; ; k++) { u = u.times(x2).neg().div((2 * k + 2) * (2 * k + 3)); const t = u.div(2 * k + 3); sum = sum.plus(t); if (t.abs().lt(e)) break; }
    return sum;
  });
}
/** Cosine integral Ci(x) = γ + ln x + ∫₀ˣ (cos t − 1)/t dt, x > 0 */
export function Ci(x) {
  if (x.lte(0)) throw E(0);
  if (big(x)) return withPrec(12, () => { const [f, g] = fgSiCi(x); return f.times(D.sin(x)).minus(g.times(D.cos(x))); });
  return withPrec(Math.ceil(LOG10E * x.toNumber()) + 12, () => {
    const x2 = x.times(x), e = eps(); let v = one(), sum = zero();
    for (let k = 1; ; k++) { v = v.times(x2).neg().div((2 * k - 1) * (2 * k)); const t = v.div(2 * k); sum = sum.plus(t); if (t.abs().lt(e)) break; }
    return eulerGamma().plus(x.ln()).plus(sum);
  });
}

/** Complementary error function, through Q(½, x²) so the tail keeps full relative accuracy. */
export function erfc(x) {
  if (x.isZero()) return one();
  const q = gammaQ(new D('0.5'), x.times(x));
  return x.isNeg() ? new D(2).minus(q) : q;
}

/** Fresnel integrals C(x) = ∫₀ˣ cos(πt²/2) dt and S(x) = ∫₀ˣ sin(πt²/2) dt (A&S 7.3.1–2). */
export function fresnel(x, which) {
  if (x.isZero()) return zero();
  if (x.isNeg()) return fresnel(x.neg(), which).neg();
  const pi = PI(), z = pi.times(x).times(x).div(2);          // πx²/2
  if (big(z)) return withPrec(12, () => {
    // A&S 7.3.9–10 with 7.3.27–28: πx·f ~ Σ (−1)^m (4m−1)!!/(πx²)^{2m}, πx·g ~ Σ (−1)^m (4m+1)!!/(πx²)^{2m+1}
    const u = pi.times(x).times(x), u2 = u.times(u), e = eps();
    let tf = one(), f = one(), tg = one().div(u), g = tg;
    for (let m = 1; ; m++) { const n = tf.times(-(4 * m - 3) * (4 * m - 1)).div(u2); if (n.abs().gte(tf.abs()) || n.abs().lt(e)) break; tf = n; f = f.plus(tf); }
    for (let m = 1; ; m++) { const n = tg.times(-(4 * m - 1) * (4 * m + 1)).div(u2); if (n.abs().gte(tg.abs()) || n.abs().lt(e)) break; tg = n; g = g.plus(tg); }
    const px = pi.times(x); f = f.div(px); g = g.div(px);
    const s = D.sin(z), c = D.cos(z), h = new D('0.5');
    return which === 'C' ? h.plus(f.times(s)).minus(g.times(c)) : h.minus(f.times(c)).minus(g.times(s));
  });
  return withPrec(Math.ceil(LOG10E * z.toNumber()) + 12, () => {
    // C = x·Σ (−1)^k z^{2k}/((2k)!(4k+1)),  S = x·Σ (−1)^k z^{2k+1}/((2k+1)!(4k+3))
    const e = eps(); let v = one(), sum = zero();
    for (let n = 0; ; n++) {
      if (n > 0) v = v.times(z).div(n);
      const even = n % 2 === 0;
      if ((which === 'C') === even) {
        const k = Math.floor(n / 2), t = v.div(2 * n + 1).times(k % 2 ? -1 : 1);
        sum = sum.plus(t);
        if (t.abs().lt(sum.abs().times(e)) && n > z.toNumber()) break;
      }
    }
    return sum.times(x);
  });
}
