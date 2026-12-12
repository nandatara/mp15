// Riemann zeta function (A&S 23.2), Bernoulli numbers Bₙ and Euler numbers Eₙ (A&S 23.1).
import { D, E, PI, zero, isInt, withPrec } from '../../core/precision.js';
import { gamma, bern2k, bigFact } from './gamma.js';

const one = () => new D(1);

/** Bernoulli number Bₙ (B₁ = −½). */
export function bernoulli(n) {
  if (!isInt(n) || n.isNeg() || n.gt(5000)) throw E(0);
  const m = n.toNumber();
  if (m === 0) return one(); if (m === 1) return new D('-0.5'); if (m % 2) return zero();
  return bern2k(m / 2);
}
/** Euler number Eₙ: zero for odd n; otherwise ±(zigzag number), from the Seidel–Entringer triangle (exact). */
export function eulerNum(n) {
  if (!isInt(n) || n.isNeg() || n.gt(2000)) throw E(0);
  const m = n.toNumber(); if (m % 2) return zero();
  let row = [1n];
  for (let i = 1; i <= m; i++) {
    const nr = [0n];
    for (let k = 1; k <= i; k++) nr.push(nr[k - 1] + row[i - k]);
    row = nr;
  }
  const a = new D(row[m].toString());
  return (m / 2) % 2 ? a.neg() : a;
}

/**
 * ζ(s), s ≠ 1. Exact forms at whole numbers: ζ(2k) through B₂ₖ, ζ(−n) = (−1)ⁿ Bₙ₊₁/(n+1).
 * s > 0: Borwein's accelerated alternating series. s < 0: the functional equation.
 */
export function zeta(s) {
  if (s.eq(1)) throw E(0);
  if (isInt(s)) {
    const n = s.toNumber();
    if (n === 0) return new D('-0.5');
    if (n < 0) { const k = -n; if (k % 2 === 0) return zero(); return bernoulli(new D(k + 1)).div(k + 1).times(k % 2 ? -1 : 1); }
    if (n % 2 === 0 && n <= 2000) return withPrec(10, () => {
      const k = n / 2, b = bern2k(k).abs();
      return b.times(PI().times(2).pow(n)).div(bigFact(n).times(2));
    });
  }
  if (s.isNeg()) return withPrec(15, () => {
    const s1 = one().minus(s);
    return new D(2).pow(s).times(PI().pow(s.minus(1))).times(D.sin(PI().times(s).div(2))).times(gamma(s1)).times(zeta(s1));
  });
  const near1 = Math.max(0, Math.ceil(-Math.log10(Math.abs(1 - s.toNumber()) || 1e-300)));
  return withPrec(15 + near1, () => {
    const n = Math.ceil(1.31 * D.precision) + 2;
    let e = one(), d = [e];
    for (let i = 1; i <= n; i++) { e = e.times(4 * (n + i - 1) * (n - i + 1)).div((2 * i - 1) * (2 * i)); d.push(d[i - 1].plus(e)); }
    const dn = d[n];
    let sum = zero();
    for (let k = 0; k < n; k++) {
      const t = d[k].minus(dn).div(new D(k + 1).pow(s));
      sum = k % 2 ? sum.minus(t) : sum.plus(t);
    }
    return sum.neg().div(dn.times(one().minus(new D(2).pow(one().minus(s)))));
  });
}
