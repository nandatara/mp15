// Interpolation and least squares on the Σ+ data points, and iterative / eigenvalue linear algebra on matrices.
import { D, E, zero, getP, withPrec } from '../core/precision.js';
import { S } from '../core/state.js';
import { isMat } from '../core/matref.js';
import { M, out, solveLU, identity } from '../functions/matrix.js';

const one = () => new D(1);
const tol = () => new D(10).pow(-(getP() - 3));

function points(min = 2) {
  const p = S.data.slice().sort((a, b) => a[0].cmp(b[0]));
  if (p.length < min) throw E(2);
  for (let i = 1; i < p.length; i++) if (p[i][0].eq(p[i - 1][0])) throw E(2);   // x values must differ
  return p;
}
/** Interpolating polynomial through all points (Newton divided differences), evaluated at x. */
export function newtonInterp(x) {
  const p = points(1), n = p.length, c = p.map(q => q[1]);
  for (let j = 1; j < n; j++) for (let i = n - 1; i >= j; i--) c[i] = c[i].minus(c[i - 1]).div(p[i][0].minus(p[i - j][0]));
  let v = c[n - 1];
  for (let i = n - 2; i >= 0; i--) v = v.times(x.minus(p[i][0])).plus(c[i]);
  return v;
}
/** Natural cubic spline through the points, evaluated at x (extrapolates with the end pieces). */
export function spline(x) {
  const p = points(2), n = p.length, xs = p.map(q => q[0]), ys = p.map(q => q[1]);
  const h = []; for (let i = 0; i < n - 1; i++) h.push(xs[i + 1].minus(xs[i]));
  const m = Array(n).fill(null).map(zero);                 // second derivatives, m₀ = mₙ₋₁ = 0
  if (n > 2) {
    const a = [], b = [], c = [], d = [];
    for (let i = 1; i < n - 1; i++) {
      a.push(h[i - 1]); b.push(h[i - 1].plus(h[i]).times(2)); c.push(h[i]);
      d.push(ys[i + 1].minus(ys[i]).div(h[i]).minus(ys[i].minus(ys[i - 1]).div(h[i - 1])).times(6));
    }
    for (let i = 1; i < b.length; i++) { const w = a[i].div(b[i - 1]); b[i] = b[i].minus(w.times(c[i - 1])); d[i] = d[i].minus(w.times(d[i - 1])); }
    const sol = Array(b.length); sol[b.length - 1] = d[b.length - 1].div(b[b.length - 1]);
    for (let i = b.length - 2; i >= 0; i--) sol[i] = d[i].minus(c[i].times(sol[i + 1])).div(b[i]);
    for (let i = 0; i < sol.length; i++) m[i + 1] = sol[i];
  }
  let k = 0; while (k < n - 2 && x.gt(xs[k + 1])) k++;
  const t = x.minus(xs[k]), u = xs[k + 1].minus(x), hk = h[k];
  return m[k].times(u.pow(3)).plus(m[k + 1].times(t.pow(3))).div(hk.times(6))
    .plus(ys[k].div(hk).minus(m[k].times(hk).div(6)).times(u))
    .plus(ys[k + 1].div(hk).minus(m[k + 1].times(hk).div(6)).times(t));
}
/** Least-squares polynomial of degree d: coefficients c₀…c_d to the RESULT matrix. Returns [descriptor, RMS residual]. */
export function lsqPoly(d) {
  const deg = d.toNumber(); if (!d.isInteger() || deg < 0) throw E(0);
  const p = points(deg + 1), k = deg + 1;
  return withPrec(Math.max(20, 3 * k), () => {
    const A = { r: k, c: k, v: [] }, B = { r: k, c: 1, v: [] };
    const sx = []; for (let j = 0; j <= 2 * deg; j++) sx.push(p.reduce((s, [x]) => s.plus(x.pow(j)), zero()));
    for (let i = 0; i < k; i++) { for (let j = 0; j < k; j++) A.v.push(sx[i + j]); B.v.push(p.reduce((s, [x, y]) => s.plus(y.times(x.pow(i))), zero())); }
    const c = solveLU(A, B).v;
    const rss = p.reduce((s, [x, y]) => { const r = y.minus(horner(c, x)); return s.plus(r.times(r)); }, zero());
    return [out(k, 1, c), rss.div(p.length).sqrt()];
  });
}
const horner = (c, x) => c.reduceRight((v, ci) => v.times(x).plus(ci), zero());
/** Evaluate c₀ + c₁x + … from a coefficient vector (row or column matrix). */
export function polyval(ref, x) { if (!isMat(ref)) throw E(1); return horner(M(ref).v, x); }

/* ---------- linear algebra ---------- */
const infNorm = A => { let best = zero(); for (let i = 0; i < A.r; i++) { let s = zero(); for (let j = 0; j < A.c; j++) s = s.plus(A.v[i * A.c + j].abs()); if (s.gt(best)) best = s; } return best; };
export function cond(ref) { const A = M(ref); if (A.r !== A.c) throw E(11); return infNorm(A).times(infNorm(solveLU(A, identity(A.r)))); }

/** Jacobi (gs = false) or Gauss–Seidel (gs = true) iteration for A·x = b. Returns [descriptor, iterations]. */
export function iterate(refA, refB, gs) {
  const A = M(refA), b = M(refB), n = A.r;
  if (A.c !== n || b.r !== n || b.c !== 1) throw E(11);
  for (let i = 0; i < n; i++) if (A.v[i * n + i].isZero()) throw E(0);
  let x = Array(n).fill(null).map(zero);
  for (let k = 1; k <= 100000; k++) {
    const nx = gs ? x : x.slice(); let dmax = zero(), xmax = zero();
    for (let i = 0; i < n; i++) {
      let s = b.v[i];
      for (let j = 0; j < n; j++) if (j !== i) s = s.minus(A.v[i * n + j].times(gs ? nx[j] : x[j]));
      const v = s.div(A.v[i * n + i]);
      dmax = D.max(dmax, v.minus(x[i]).abs()); nx[i] = v; xmax = D.max(xmax, v.abs());
    }
    if (!dmax.isFinite() || dmax.gt('1e100')) throw E(0);                 // diverging
    x = nx;
    if (dmax.lte(tol().times(D.max(1, xmax)))) return [out(n, 1, x), k];
  }
  throw E(0);
}
/** All eigenvalues of a symmetric matrix (cyclic Jacobi rotations), largest first, to the RESULT matrix. */
export function eigSym(ref) {
  const A0 = M(ref), n = A0.r; if (A0.c !== n) throw E(11);
  const a = A0.v.slice(), at = (i, j) => a[i * n + j];
  const scale = A0.v.reduce((s, v) => D.max(s, v.abs()), zero());
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) if (at(i, j).minus(at(j, i)).abs().gt(scale.times('1e-30'))) throw E(1);
  return withPrec(10, () => {
    const t = new D(10).pow(-(D.precision)).times(D.max(scale, 1));
    for (let sweep = 0; sweep < 100; sweep++) {
      let off = zero(); for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) off = D.max(off, at(i, j).abs());
      if (off.lte(t)) break;
      for (let p = 0; p < n; p++) for (let q = p + 1; q < n; q++) {
        const apq = at(p, q); if (apq.isZero()) continue;
        const th = at(q, q).minus(at(p, p)).div(apq.times(2));
        const tt = new D(th.isNeg() ? -1 : 1).div(th.abs().plus(th.times(th).plus(1).sqrt()));
        const c = one().div(tt.times(tt).plus(1).sqrt()), s = tt.times(c);
        for (let k = 0; k < n; k++) {
          const akp = at(k, p), akq = at(k, q);
          a[k * n + p] = c.times(akp).minus(s.times(akq)); a[k * n + q] = s.times(akp).plus(c.times(akq));
        }
        for (let k = 0; k < n; k++) {
          const apk = at(p, k), aqk = at(q, k);
          a[p * n + k] = c.times(apk).minus(s.times(aqk)); a[q * n + k] = s.times(apk).plus(c.times(aqk));
        }
      }
    }
    const ev = []; for (let i = 0; i < n; i++) ev.push(at(i, i));
    ev.sort((u, v) => v.cmp(u));
    return out(n, 1, ev);
  });
}
/** Power method: dominant eigenvalue (returned) and its eigenvector, largest component 1, to the RESULT matrix. */
export function powerMethod(ref) {
  const A = M(ref), n = A.r; if (A.c !== n) throw E(11);
  let x = Array(n).fill(null).map(one), lam = zero();
  for (let k = 1; k <= 100000; k++) {
    const y = []; for (let i = 0; i < n; i++) { let s = zero(); for (let j = 0; j < n; j++) s = s.plus(A.v[i * n + j].times(x[j])); y.push(s); }
    let big = y[0]; for (const v of y) if (v.abs().gt(big.abs())) big = v;
    if (big.isZero()) throw E(0);
    x = y.map(v => v.div(big));
    if (k > 1 && big.minus(lam).abs().lte(tol().times(big.abs()))) { out(n, 1, x); return big; }
    lam = big;
  }
  throw E(0);
}
