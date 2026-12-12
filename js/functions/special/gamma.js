// Gamma family: Γ(x), ln Γ(x), x!  (Abramowitz & Stegun ch. 6)
// Method: shift the argument up, apply Stirling's series with exact Bernoulli numbers,
// then divide out the shift. Negative arguments use the reflection formula.
import { D, E, PI, isInt, withPrec } from '../../core/precision.js';

/* Tangent numbers T_k by the Brent–Harvey recurrence (exact BigInt); B_2k derives from them. */
let TN = [0n, 1n];
function tangents(n) {
  if (TN.length > n) return TN;
  const T = Array(n + 1).fill(0n); T[1] = 1n;
  for (let k = 2; k <= n; k++) T[k] = BigInt(k - 1) * T[k - 1];
  for (let k = 2; k <= n; k++) for (let j = k; j <= n; j++) T[j] = BigInt(j - k) * T[j - 1] + BigInt(j - k + 2) * T[j];
  return (TN = T);
}
/** Bernoulli number B_2k as a Decimal at the current precision. */
export function bern2k(k) {
  const T = tangents(k), f = 4n ** BigInt(k);
  const b = new D((2n * BigInt(k) * T[k]).toString()).div(new D((f * (f - 1n)).toString()));
  return k % 2 ? b : b.neg();
}

function lnGammaPos(x) { // x > 0
  return withPrec(25 + Math.max(0, x.e), () => {
    const wp = D.precision;
    const N = Math.max(0, Math.ceil(2 * wp - x.toNumber()));
    let z = x.plus(N), prod = new D(1);
    for (let i = 0; i < N; i++) prod = prod.times(x.plus(i));
    let s = z.minus(0.5).times(z.ln()).minus(z).plus(PI().times(2).ln().div(2));
    const z2 = z.times(z), eps = new D(10).pow(-wp - 2), K = Math.ceil(0.4 * wp) + 20;
    let zp = z; tangents(K);
    for (let k = 1; k <= K; k++) {
      const t = bern2k(k).div((2 * k) * (2 * k - 1)).div(zp);
      s = s.plus(t); if (t.abs().lt(eps)) break; zp = zp.times(z2);
    }
    return s.minus(prod.ln());
  });
}

export function bigFact(n) { let r = 1n; for (let i = 2n; i <= BigInt(n); i++) r *= i; return new D(r.toString()); }

export function gamma(x) {
  if (isInt(x)) { if (x.lte(0)) throw E(0); if (x.lte(3000)) return bigFact(x.toNumber() - 1); }
  if (x.isNeg()) return withPrec(25, () => { const pi = PI(); return pi.div(D.sin(pi.times(x)).times(gamma(new D(1).minus(x)))); });
  const lg = lnGammaPos(x);
  return withPrec(25 + Math.max(0, lg.e), () => lg.exp());
}
/** ln|Γ(x)| */
export function lnGamma(x) {
  if (x.gt(0)) return lnGammaPos(x);
  if (isInt(x)) throw E(0);
  return withPrec(25, () => { const pi = PI(); return pi.div(D.sin(pi.times(x)).abs()).ln().minus(lnGammaPos(new D(1).minus(x))); });
}
/** x! = Γ(x+1); exact for whole numbers up to 3000. */
export function fact(x) {
  if (isInt(x)) { if (x.isNeg()) throw E(0); if (x.lte(3000)) return bigFact(x.toNumber()); }
  return gamma(x.plus(1));
}

/** Digamma ψ(x) = Γ′(x)/Γ(x) (A&S 6.3): shift x up past the precision, apply the asymptotic series
 *  ψ(z) ~ ln z − 1/(2z) − Σ B₂ₖ/(2k·z²ᵏ), then subtract Σ 1/(x+j). Negative x by reflection. */
export function digamma(x) {
  if (isInt(x) && x.lte(0)) throw E(0);
  if (x.isNeg()) return withPrec(20, () => { const pi = PI(); return digamma(new D(1).minus(x)).minus(pi.div(D.tan(pi.times(x)))); });
  return withPrec(25, () => {
    const wp = D.precision, N = Math.max(0, Math.ceil(wp - x.toNumber()));
    let s = new D(0); for (let j = 0; j < N; j++) s = s.plus(new D(1).div(x.plus(j)));
    const z = x.plus(N), z2 = z.times(z), eps = new D(10).pow(-wp - 2);
    let r = z.ln().minus(new D(1).div(z.times(2))), zp = z2;
    for (let k = 1; k < 4 * wp; k++) {
      const t = bern2k(k).div(2 * k).div(zp); r = r.minus(t);
      if (t.abs().lt(eps)) break; zp = zp.times(z2);
    }
    return r.minus(s);
  });
}
/** 1/Γ(x), which is 0 at the poles. */
export const rgamma = x => (isInt(x) && x.lte(0)) ? new D(0) : new D(1).div(gamma(x));
/** Beta function B(a, b) = Γ(a)Γ(b)/Γ(a+b) (A&S 6.2) */
export function betaFn(a, b) {
  return withPrec(10, () => gamma(a).times(gamma(b)).times(rgamma(a.plus(b))));
}
