// Numerical integration, differentiation and ODEs on programs, at working precision.
import { D, E, zero, getP } from '../core/precision.js';

const one = () => new D(1);
const tol = () => new D(10).pow(-(getP() - 3));
/** f comes back from the user's program rounded to the working precision, so refinements eventually
 *  stall on rounding noise. Once estimates stop improving and are within 10 digits of the precision,
 *  the best one is accepted instead of refining forever. */
const nearFloor = () => new D(10).pow(-(getP() - 10));

/* ---------- quadrature ---------- */
export function trapezoid(f, a, b, n) {
  const m = n.toNumber(); if (!n.isInteger() || m < 1) throw E(0);
  const h = b.minus(a).div(m); let s = f(a).plus(f(b)).div(2);
  for (let i = 1; i < m; i++) s = s.plus(f(a.plus(h.times(i))));
  return s.times(h);
}
export function simpson(f, a, b, n) {
  const m = n.toNumber(); if (!n.isInteger() || m < 2 || m % 2) throw E(0);
  const h = b.minus(a).div(m); let s = f(a).plus(f(b));
  for (let i = 1; i < m; i++) s = s.plus(f(a.plus(h.times(i))).times(i % 2 ? 4 : 2));
  return s.times(h).div(3);
}
/** Romberg: trapezoid refinements with Richardson extrapolation. Returns [value, error estimate]. */
export function romberg(f, a, b) {
  const H = b.minus(a); let R = [H.times(f(a).plus(f(b))).div(2)], err = R[0].abs();
  let best = R[0], bestErr = null, prevErr = null;
  for (let k = 1; k <= 16; k++) {
    const n = 2 ** (k - 1), h = H.div(2 * n); let s = zero();
    for (let i = 0; i < n; i++) s = s.plus(f(a.plus(h.times(2 * i + 1))));
    const row = [R[0].div(2).plus(h.times(s))];
    for (let j = 1; j <= k; j++) row.push(row[j - 1].plus(row[j - 1].minus(R[j - 1]).div(4 ** j - 1)));
    err = row[k].minus(R[k - 1]).abs(); R = row;
    const scale = D.max(1, row[k].abs());
    if (bestErr === null || err.lt(bestErr)) { best = row[k]; bestErr = err; }
    if (k >= 4 && err.lte(tol().times(scale))) break;
    if (k >= 5 && err.gte(prevErr) && bestErr.lte(nearFloor().times(scale))) break;   // stalled on rounding noise
    prevErr = err;
  }
  return [best, bestErr];
}
/** Gauss–Legendre nodes and weights for n points, by Newton's method on Pₙ (cached per precision). */
const glCache = new Map();
export function gaussNodes(n) {
  const key = n + '|' + D.precision;
  if (glCache.has(key)) return glCache.get(key);
  const N = new D(n), pts = [], e = new D(10).pow(-(D.precision - 2));
  for (let i = 1; i <= Math.ceil(n / 2); i++) {
    let x = new D(Math.cos(Math.PI * (i - 0.25) / (n + 0.5))), dp;
    for (let it = 0; it < 100; it++) {
      // Pₙ and Pₙ₋₁ by recurrence, then Pₙ′ = n(x·Pₙ − Pₙ₋₁)/(x² − 1)
      let p0 = one(), p1 = x;
      for (let k = 1; k < n; k++) [p0, p1] = [p1, p1.times(x).times(2 * k + 1).minus(p0.times(k)).div(k + 1)];
      dp = N.times(x.times(p1).minus(p0)).div(x.times(x).minus(1));
      const dx = p1.div(dp); x = x.minus(dx);
      if (dx.abs().lt(e)) break;
    }
    const w = new D(2).div(one().minus(x.times(x)).times(dp.times(dp)));
    pts.push([x, w]); if (!(n % 2 === 1 && i === Math.ceil(n / 2))) pts.push([x.neg(), w]);
  }
  glCache.set(key, pts);
  return pts;
}
export function gaussLegendre(f, a, b, n) {
  const m = n.toNumber(); if (!n.isInteger() || m < 1 || m > 500) throw E(0);
  const half = b.minus(a).div(2), mid = a.plus(b).div(2);
  return gaussNodes(m).reduce((s, [x, w]) => s.plus(w.times(f(mid.plus(half.times(x))))), zero()).times(half);
}

/* ---------- differentiation: Richardson extrapolation of central differences ---------- */
function richardson(D0, x) {
  let h = new D('0.1').times(D.max(1, x.abs())), prev = [], best = null, bestErr = null;
  for (let k = 0; k < 30; k++, h = h.div(2)) {
    const row = [D0(h)];
    for (let j = 1; j <= k; j++) row.push(row[j - 1].plus(row[j - 1].minus(prev[j - 1]).div(4 ** j - 1)));
    if (k > 0) {
      const err = row[k].minus(prev[k - 1]).abs();
      if (bestErr === null || err.lt(bestErr)) { best = row[k]; bestErr = err; }
      else if (k > 3) break;                               // rounding has taken over
      if (err.lte(tol().times(D.max(1, row[k].abs())))) break;
    }
    prev = row;
  }
  return [best, bestErr];
}
export const deriv1 = (f, x) => richardson(h => f(x.plus(h)).minus(f(x.minus(h))).div(h.times(2)), x);
export function deriv2(f, x) {
  const fx = f(x);
  return richardson(h => f(x.plus(h)).minus(fx.times(2)).plus(f(x.minus(h))).div(h.times(h)), x);
}

/* ---------- ODEs y′ = f(x, y) ---------- */
export function euler(f, x0, y0, x1, n) {
  const m = n.toNumber(); if (!n.isInteger() || m < 1) throw E(0);
  const h = x1.minus(x0).div(m); let x = x0, y = y0;
  for (let i = 0; i < m; i++) { y = y.plus(h.times(f(x, y))); x = x0.plus(h.times(i + 1)); }
  return y;
}
export function rk4(f, x0, y0, x1, n) {
  const m = n.toNumber(); if (!n.isInteger() || m < 1) throw E(0);
  const h = x1.minus(x0).div(m), h2 = h.div(2); let x = x0, y = y0;
  for (let i = 0; i < m; i++) {
    const k1 = f(x, y), k2 = f(x.plus(h2), y.plus(h2.times(k1))), k3 = f(x.plus(h2), y.plus(h2.times(k2))), k4 = f(x.plus(h), y.plus(h.times(k3)));
    y = y.plus(h.div(6).times(k1.plus(k2.times(2)).plus(k3.times(2)).plus(k4)));
    x = x0.plus(h.times(i + 1));
  }
  return y;
}
/** One Bulirsch–Stoer step of size H: modified midpoint with n = 2, 4, 6, … and polynomial extrapolation
 *  in h². Returns the value, or null if it hasn't converged to working precision. */
function bsStep(f, x, y, H) {
  const T = [], ns = [], t = tol(), f0 = f(x, y);
  let best = null, bestErr = null, prevErr = null;
  for (let k = 0; k < 40; k++) {
    const n = 2 * (k + 1), h = H.div(n);
    let z0 = y, z1 = y.plus(h.times(f0));
    for (let m = 1; m < n; m++) [z0, z1] = [z1, z0.plus(h.times(2).times(f(x.plus(h.times(m)), z1)))];
    const row = [z1.plus(z0).plus(h.times(f(x.plus(H), z1))).div(2)];
    ns.push(n);
    for (let j = 1; j <= k; j++) {
      const r = new D(ns[k]).div(ns[k - j]).pow(2);          // exact ratio: a JS float here limits the result to ~17 digits
      row.push(row[j - 1].plus(row[j - 1].minus(T[k - 1][j - 1]).div(r.minus(1))));
    }
    T.push(row);
    if (k >= 1) {
      const err = row[k].minus(row[k - 1]).abs(), scale = D.max(1, row[k].abs());
      if (bestErr === null || err.lt(bestErr)) { best = row[k]; bestErr = err; }
      if (k >= 2 && err.lte(t.times(scale))) return row[k];
      if (k >= 4 && err.gte(prevErr) && bestErr.lte(nearFloor().times(scale))) return best;   // stalled on rounding noise
      prevErr = err;
    }
  }
  return null;
}
/** High-precision ODE solve from x0 to x1 (Bulirsch–Stoer with step halving). Returns y(x1). */
export function odeBS(f, x0, y0, x1) {
  let x = x0, y = y0, H = x1.minus(x0), steps = 0;
  while (!x.eq(x1)) {
    if (H.abs().gt(x1.minus(x).abs())) H = x1.minus(x);
    const r = bsStep(f, x, y, H);
    if (r === null) { H = H.div(2); if (++steps > 40) throw E(0); continue; }
    x = x.plus(H); y = r;
  }
  return y;
}
