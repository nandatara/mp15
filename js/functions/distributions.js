// Probability distributions to working precision: normal, Student t, χ², F, binomial, Poisson.
// CDFs are built on the incomplete gamma and beta functions, so far tails keep full relative accuracy.
// Inverses: a 20-digit bracketed search for a starting point, then Newton's method at full precision.
import { D, E, PI, zero, isInt, big, getP, setP } from '../core/precision.js';
import { gammaP, gammaQ, betaI, lgam, lnBeta } from './special/incomplete.js';

const one = () => new D(1), half = () => new D('0.5');
const pos = v => { if (v.lte(0)) throw E(0); return v; };
const prob = p => { if (p.isNeg() || p.gt(1)) throw E(0); return p; };

/* ---------- normal ---------- */
export function normCdf(x) {                       // P(Z ≤ x)
  const q = gammaQ(half(), x.times(x).div(2)).div(2);   // ½ erfc(|x|/√2)
  return x.isNeg() ? q : one().minus(q);
}
export const normUpper = x => normCdf(x.neg());    // P(Z > x), accurate far into the tail
export const normPdf = x => x.times(x).div(-2).exp().div(PI().times(2).sqrt());

/* ---------- Student t (ν degrees of freedom) ---------- */
export function tCdf(t, nu) {
  pos(nu); if (t.isZero()) return half();
  const x = nu.div(nu.plus(t.times(t)));
  const tail = betaI(x, nu.div(2), half()).div(2);       // P(T > |t|)
  return t.isNeg() ? tail : one().minus(tail);
}
export function tPdf(t, nu) {
  pos(nu);
  const h = nu.plus(1).div(2);
  return lgam(h).minus(lgam(nu.div(2))).minus(nu.times(PI()).ln().div(2))
    .minus(h.times(one().plus(t.times(t).div(nu)).ln())).exp();
}

/* ---------- χ² (k degrees of freedom) ---------- */
export function chiCdf(x, k) { pos(k); return x.lte(0) ? zero() : gammaP(k.div(2), x.div(2)); }
export function chiPdf(x, k) {
  pos(k); const h = k.div(2);
  if (x.isNeg()) return zero();
  if (x.isZero()) { if (h.lt(1)) throw E(0); return h.eq(1) ? half() : zero(); }
  return h.minus(1).times(x.ln()).minus(x.div(2)).minus(h.times(new D(2).ln())).minus(lgam(h)).exp();
}

/* ---------- F (d1, d2 degrees of freedom) ---------- */
export function fCdf(x, d1, d2) {
  pos(d1); pos(d2); if (x.lte(0)) return zero();
  const dx = d1.times(x);
  return betaI(dx.div(dx.plus(d2)), d1.div(2), d2.div(2));
}
export function fPdf(x, d1, d2) {
  pos(d1); pos(d2); if (x.lte(0)) return zero();
  const dx = d1.times(x);
  return d1.times(dx.ln()).plus(d2.times(d2.ln())).minus(d1.plus(d2).times(dx.plus(d2).ln())).div(2)
    .minus(x.ln()).minus(lnBeta(d1.div(2), d2.div(2))).exp();
}

/* ---------- binomial (n trials, probability p) ---------- */
function binomCheck(k, n, p) { if (!isInt(n) || n.isNeg()) throw E(0); prob(p); if (!isInt(k)) throw E(0); }
export function binomPmf(k, n, p) {
  binomCheck(k, n, p);
  if (k.isNeg() || k.gt(n)) return zero();
  let c;
  if (n.lte(20000)) {                                   // exact binomial coefficient
    const N = big(n), K = big(D.min(k, n.minus(k))); let r = 1n;
    for (let i = 1n; i <= K; i++) r = r * (N - K + i) / i;
    c = new D(r.toString());
  } else c = lgam(n.plus(1)).minus(lgam(k.plus(1))).minus(lgam(n.minus(k).plus(1))).exp();
  return c.times(p.pow(k)).times(one().minus(p).pow(n.minus(k)));
}
export function binomCdf(k, n, p) {                    // P(X ≤ k)
  binomCheck(k, n, p);
  if (k.isNeg()) return zero(); if (k.gte(n)) return one();
  return betaI(one().minus(p), n.minus(k), k.plus(1));
}

/* ---------- Poisson (mean λ) ---------- */
function poisCheck(k, lam) { pos(lam); if (!isInt(k)) throw E(0); }
export function poisPmf(k, lam) {
  poisCheck(k, lam); if (k.isNeg()) return zero();
  return k.times(lam.ln()).minus(lam).minus(lgam(k.plus(1))).exp();
}
export function poisCdf(k, lam) { poisCheck(k, lam); return k.isNeg() ? zero() : gammaQ(k.plus(1), lam); }

/* ---------- inverses ---------- */
/**
 * Solve cdf(x) = p. dom: 'real' (whole line) or 'pos' (x > 0).
 * Stage 1 at 20 digits: bracket, then Illinois to ~15 digits. Stage 2: Newton at full precision.
 */
function invert(cdf, pdf, p, dom) {
  if (p.lte(0) || p.gte(1)) throw E(0);
  const P0 = getP();
  let x;
  setP(20);
  try {
    let a, b, fa, fb;
    if (dom === 'real') { a = new D(-1); b = new D(1); while (cdf(a).gt(p)) a = a.times(2); while (cdf(b).lt(p)) b = b.times(2); }
    else { a = zero(); b = one(); while (cdf(b).lt(p)) { a = b; b = b.times(2); } }
    fa = cdf(a).minus(p); fb = cdf(b).minus(p);
    for (let i = 0; i < 300; i++) {                     // Illinois
      const c = b.minus(fb.times(b.minus(a)).div(fb.minus(fa)));
      const fc = cdf(c).minus(p);
      if (fc.isZero() || b.minus(a).abs().lt(new D('1e-17').times(D.max(1, c.abs())))) { a = b = c; break; }
      if (fc.s === fb.s) fa = fa.div(2); else { a = b; fa = fb; }
      b = c; fb = fc;
    }
    x = b;
  } finally { setP(P0); }
  const tol = new D(10).pow(-(P0 + 2));
  for (let i = 0; i < 30; i++) {                         // Newton at full precision
    const d = pdf(x); if (d.isZero()) break;
    let dx = cdf(x).minus(p).div(d), nx = x.minus(dx);
    if (dom === 'pos' && nx.lte(0)) nx = x.div(2);
    if (dx.abs().lte(tol.times(D.max(x.abs(), tol)))) { x = nx; break; }
    x = nx;
  }
  return x;
}
export function normInv(p) {
  prob(p);
  if (p.gt(0.5)) return normInv(one().minus(p)).neg();   // keep precision near p = 1
  return invert(normCdf, normPdf, p, 'real');
}
export function tInv(p, nu) {
  pos(nu); prob(p);
  if (p.gt(0.5)) return tInv(one().minus(p), nu).neg();
  return invert(t => tCdf(t, nu), t => tPdf(t, nu), p, 'real');
}
export const chiInv = (p, k) => { pos(k); return invert(x => chiCdf(x, k), x => chiPdf(x, k), prob(p), 'pos'); };
export const fInv = (p, d1, d2) => { pos(d1); pos(d2); return invert(x => fCdf(x, d1, d2), x => fPdf(x, d1, d2), prob(p), 'pos'); };
