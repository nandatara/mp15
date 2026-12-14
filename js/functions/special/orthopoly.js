// Orthogonal polynomials by their three-term recurrences (A&S 22.7): Legendre Pₙ, Chebyshev Tₙ,
// Hermite Hₙ (physicists'), Laguerre Lₙ. Order n is a whole number from 0 to 100000.
import { D, E, withPrec } from '../../core/precision.js';

function order(n) { if (!n.isInteger() || n.isNeg() || n.gt(100000)) throw E(0); return n.toNumber(); }
function recur(n, x, p0, p1, step) {
  const m = order(n);
  return withPrec(15, () => {
    let a = p0, b = p1(x);
    if (m === 0) return a;
    for (let k = 1; k < m; k++) [a, b] = [b, step(k, x, b, a)];
    return b;
  });
}
const one = () => new D(1);
export const legendreP = (n, x) => recur(n, x, one(), x => x, (k, x, pk, pk1) => pk.times(x).times(2 * k + 1).minus(pk1.times(k)).div(k + 1));
export const chebyshevT = (n, x) => recur(n, x, one(), x => x, (k, x, pk, pk1) => pk.times(x).times(2).minus(pk1));
export const hermiteH = (n, x) => recur(n, x, one(), x => x.times(2), (k, x, pk, pk1) => pk.times(x).times(2).minus(pk1.times(2 * k)));
export const laguerreL = (n, x) => recur(n, x, one(), x => one().minus(x), (k, x, pk, pk1) => pk.times(new D(2 * k + 1).minus(x)).minus(pk1.times(k)).div(k + 1));

/** Associated Legendre function Pₗᵐ(x), |x| ≤ 1, with the Condon–Shortley phase (−1)ᵐ (Jackson, A&S 8.6). */
export function assocLegendre(lv, mv, x) {
  const l = order(lv); if (!mv.isInteger()) throw E(0);
  let m = mv.toNumber(); if (Math.abs(m) > l || x.abs().gt(1)) throw E(0);
  return withPrec(15, () => {
    const neg = m < 0; if (neg) m = -m;
    let pmm = one(); const s = one().minus(x.times(x)).sqrt();
    for (let i = 1; i <= m; i++) pmm = pmm.times(-(2 * i - 1)).times(s);          // (−1)ᵐ (2m−1)!! (1−x²)^(m/2)
    let r = pmm;
    if (l > m) {
      let p1 = x.times(2 * m + 1).times(pmm), p0 = pmm;
      for (let ll = m + 2; ll <= l; ll++) [p0, p1] = [p1, x.times(2 * ll - 1).times(p1).minus(p0.times(ll + m - 1)).div(ll - m)];
      r = p1;
    }
    if (neg) {                                                    // P_l^(−m) = (−1)ᵐ (l−m)!/(l+m)! P_l^m
      let f = one(); for (let i = l - m + 1; i <= l + m; i++) f = f.times(i);
      r = r.div(f); if (m % 2) r = r.neg();
    }
    return r;
  });
}
