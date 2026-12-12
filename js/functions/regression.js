// Inference, descriptive statistics and curve fits on the Σ+ data.
// t CI and t TEST use the sums in R2–R7, like x̄ and s; medians and fits use the stored points.
import { D, E, zero } from '../core/precision.js';
import { S } from '../core/state.js';
import { sums } from './statistics.js';
import { tInv, tCdf } from './distributions.js';

const one = () => new D(1);

function meanSd() {
  const { n, sx, M } = sums(2);
  return { n, mean: sx.div(n), s: M.div(n.times(n.minus(1))).sqrt() };
}
/** Confidence interval for the mean of x at the given level (0.95 or 95). Returns [upper, lower]. */
export function tCI(level) {
  let L = level; if (L.gt(1) && L.lt(100)) L = L.div(100);
  if (L.lte(0) || L.gte(1)) throw E(0);
  const { n, mean, s } = meanSd();
  const t = tInv(one().minus(one().minus(L).div(2)), n.minus(1));
  const h = t.times(s).div(n.sqrt());
  return [mean.plus(h), mean.minus(h)];
}
/** One-sample t test of H₀: mean = μ₀. Returns [two-sided p-value, t]. */
export function tTest(mu0) {
  const { n, mean, s } = meanSd(); if (s.isZero()) throw E(2);
  const t = mean.minus(mu0).div(s.div(n.sqrt()));
  const p = tCdf(t.abs().neg(), n.minus(1)).times(2);
  return [p, t];
}
/** Population standard deviations: [σx, σy]. */
export function popSd() {
  const { n, M, N } = sums(1);
  return [M.sqrt().div(n), N.sqrt().div(n)];
}
function median(vals) {
  const v = vals.slice().sort((a, b) => a.cmp(b)), m = v.length >> 1;
  return v.length % 2 ? v[m] : v[m - 1].plus(v[m]).div(2);
}
export function medians() {
  if (!S.data.length) throw E(2);
  return [median(S.data.map(p => p[0])), median(S.data.map(p => p[1]))];
}

/* ---------- curve fits: y = f(x) with parameters a, b ---------- */
// Each model is linear after a transform: LIN y = a + bx · EXP y = a·e^(bx) · LOG y = a + b·ln x · PWR y = a·x^b
export const MODELS = {
  LIN: { tx: x => x, ty: y => y, a: c => c, f: (a, b, x) => a.plus(b.times(x)), inv: (a, b, y) => y.minus(a).div(b) },
  EXP: { tx: x => x, ty: y => y.ln(), a: c => c.exp(), f: (a, b, x) => a.times(b.times(x).exp()), inv: (a, b, y) => y.div(a).ln().div(b), needY: true },
  LOG: { tx: x => x.ln(), ty: y => y, a: c => c, f: (a, b, x) => a.plus(b.times(x.ln())), inv: (a, b, y) => y.minus(a).div(b).exp(), needX: true },
  PWR: { tx: x => x.ln(), ty: y => y.ln(), a: c => c.exp(), f: (a, b, x) => a.times(x.pow(b)), inv: (a, b, y) => y.div(a).pow(one().div(b)), needX: true, needY: true },
};

/** Fit a model to the stored points: { a, b, r }. Error 2 if it can't be fitted. */
export function fit(name = S.fit) {
  const m = MODELS[name], pts = S.data;
  if (pts.length < 2) throw E(2);
  if ((m.needX && pts.some(p => p[0].lte(0))) || (m.needY && pts.some(p => p[1].lte(0)))) throw E(2);
  let n = zero(), sx = zero(), sy = zero(), sxx = zero(), syy = zero(), sxy = zero();
  for (const [x0, y0] of pts) {
    const x = m.tx(x0), y = m.ty(y0);
    n = n.plus(1); sx = sx.plus(x); sy = sy.plus(y); sxx = sxx.plus(x.times(x)); syy = syy.plus(y.times(y)); sxy = sxy.plus(x.times(y));
  }
  const M = n.times(sxx).minus(sx.times(sx)), N = n.times(syy).minus(sy.times(sy)), P = n.times(sxy).minus(sx.times(sy));
  if (M.isZero()) throw E(2);
  const b = P.div(M), c = sy.minus(b.times(sx)).div(n);
  const r = N.isZero() ? one() : P.div(M.times(N).sqrt());
  return { a: m.a(c), b, r };
}
/** The model with the largest |r| among those that fit the data. */
export function bestModel() {
  let best = null;
  for (const name of Object.keys(MODELS)) {
    try { const f = fit(name); if (!best || f.r.abs().gt(best.r)) best = { name, r: f.r.abs() }; } catch (e) { /* model not applicable */ }
  }
  if (!best) throw E(2);
  return best.name;
}
export const estimateY = x => { const { a, b } = fit(); return MODELS[S.fit].f(a, b, x); };
export const estimateX = y => { const { a, b } = fit(); if (b.isZero()) throw E(2); return MODELS[S.fit].inv(a, b, y); };
