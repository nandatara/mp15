// Root finders from the classic texts, for comparison (Dahlquist & Björck; Isaacson & Keller; Brent 1973;
// Ortega & Rheinboldt). Scalar methods return { root, iterations }; the caller counts f-evaluations.
// Tolerance follows the working precision. f comes back rounded to the working precision, so a method also
// stops once its steps are small and no longer shrinking (rounding noise), instead of looping. Error 8: no root.
import { D, E, getP } from '../core/precision.js';
import * as Cx from '../functions/complex.js';
import { gaussPP } from '../linalg/solve.js';

const one = () => new D(1);
const tol = () => new D(10).pow(-(getP() - 2));
const small = (dx, x) => dx.abs().lte(tol().times(D.max(1, x.abs())));
const halfSmall = (dx, x) => dx.abs().lte(new D(10).pow(-Math.floor(getP() / 2)).times(D.max(1, x.abs())));
const stalled = (dx, prev, x) => prev !== null && halfSmall(dx, x) && dx.abs().gte(prev);
const MAXIT = 5000;
function bracket(fa, fb) { if (!fa.isZero() && !fb.isZero() && fa.s === fb.s) throw E(8); }

/* ---------- bracketing methods ---------- */
/** Regula falsi and its modifications. variant: 'plain' (keeps one end, slow), 'illinois' (halve the stale
 *  value), 'pegasus' (scale by f_b/(f_b+f_x)), 'ab' (Anderson–Björck: scale by 1 − f_x/f_b, or ½). */
export function falsePosition(f, a, b, variant) {
  let fa = f(a), fb = f(b);
  if (fa.isZero()) return { root: a, iterations: 0 }; if (fb.isZero()) return { root: b, iterations: 0 };
  bracket(fa, fb);
  let prev = null;
  for (let k = 1; k <= MAXIT; k++) {
    const x = b.minus(fb.times(b.minus(a)).div(fb.minus(fa)));
    const fx = f(x);
    if (fx.isZero()) return { root: x, iterations: k };
    const dx = x.minus(b);
    if (variant === 'plain') {
      if (fx.s === fa.s) { a = x; fa = fx; } else { b = x; fb = fx; }
      if (small(dx, x) || stalled(dx, prev, x)) return { root: x, iterations: k };
      prev = dx.abs(); continue;
    }
    if (fx.s !== fb.s) { a = b; fa = fb; }                        // root now between b and x
    else if (variant === 'illinois') fa = fa.div(2);
    else if (variant === 'pegasus') fa = fa.times(fb).div(fb.plus(fx));
    else { let m = one().minus(fx.div(fb)); if (m.lte(0)) m = new D('0.5'); fa = fa.times(m); }   // Anderson–Björck
    b = x; fb = fx;
    if (small(b.minus(a), b) || small(dx, x) && stalled(dx, prev, x)) return { root: b, iterations: k };
    prev = dx.abs();
  }
  throw E(8);
}
/** Ridders' method (1979): exponential fit through a, midpoint, b. */
export function ridders(f, a, b) {
  let fa = f(a), fb = f(b);
  if (fa.isZero()) return { root: a, iterations: 0 }; if (fb.isZero()) return { root: b, iterations: 0 };
  bracket(fa, fb);
  let x = null;
  for (let k = 1; k <= MAXIT; k++) {
    const m = a.plus(b).div(2), fm = f(m), s = fm.times(fm).minus(fa.times(fb)).sqrt();
    if (s.isZero()) return { root: m, iterations: k };
    const nx = m.plus(m.minus(a).times(fa.minus(fb).isNeg() ? -1 : 1).times(fm).div(s));
    const fx = f(nx);
    if (fx.isZero() || (x && small(nx.minus(x), nx))) return { root: nx, iterations: k };
    x = nx;
    if (fm.s !== fx.s) { a = m; fa = fm; b = x; fb = fx; }
    else if (fa.s !== fx.s) { b = x; fb = fx; }
    else { a = x; fa = fx; }
    if (small(b.minus(a), x)) return { root: x, iterations: k };
  }
  throw E(8);
}
/** Dekker's method (1969): secant steps, safeguarded by bisection. */
export function dekker(f, a, b) {
  let fa = f(a), fb = f(b);
  bracket(fa, fb);
  let c = a, fc = fa, bp = a, fbp = fa;                           // c: contrapoint, bp: previous iterate
  for (let k = 1; k <= MAXIT; k++) {
    if (fc.abs().lt(fb.abs())) { [bp, fbp] = [b, fb]; [b, fb, c, fc] = [c, fc, b, fb]; }
    const m = c.minus(b).div(2), t = tol().times(D.max(1, b.abs()));
    if (fb.isZero() || m.abs().lte(t)) return { root: b, iterations: k - 1 };
    let s = fb.eq(fbp) ? b.plus(m) : b.minus(fb.times(b.minus(bp)).div(fb.minus(fbp)));
    const between = (s.minus(b)).times(s.minus(b.plus(m))).lte(0);
    if (!between) s = b.plus(m);
    if (s.minus(b).abs().lt(t)) s = b.plus(m.isNeg() ? t.neg() : t);
    [bp, fbp] = [b, fb];
    b = s; fb = f(b);
    if (fb.s === fc.s) { c = bp; fc = fbp; }
  }
  throw E(8);
}
/** Brent's zeroin (1973): inverse quadratic interpolation and secant, with bisection safeguards. */
export function brent(f, a, b) {
  let fa = f(a), fb = f(b);
  bracket(fa, fb);
  let c = a, fc = fa, d = b.minus(a), e = d;
  for (let k = 1; k <= MAXIT; k++) {
    if (fb.s === fc.s && !fb.isZero()) { c = a; fc = fa; d = e = b.minus(a); }
    if (fc.abs().lt(fb.abs())) { a = b; b = c; c = a; fa = fb; fb = fc; fc = fa; }
    const t = tol().times(D.max(1, b.abs())).div(2), m = c.minus(b).div(2);
    if (m.abs().lte(t) || fb.isZero()) return { root: b, iterations: k - 1 };
    if (e.abs().gte(t) && fa.abs().gt(fb.abs())) {
      let p, q; const s = fb.div(fa);
      if (a.eq(c)) { p = m.times(2).times(s); q = one().minus(s); }                       // secant
      else {                                                                               // inverse quadratic
        const qq = fa.div(fc), r = fb.div(fc);
        p = s.times(m.times(2).times(qq).times(qq.minus(r)).minus(b.minus(a).times(r.minus(1))));
        q = qq.minus(1).times(r.minus(1)).times(s.minus(1));
      }
      if (p.gt(0)) q = q.neg(); else p = p.neg();
      if (p.times(2).lt(D.min(m.times(3).times(q).minus(t.times(q).abs()), e.times(q).abs()))) { e = d; d = p.div(q); }
      else { d = m; e = m; }
    } else { d = m; e = m; }
    a = b; fa = fb;
    b = d.abs().gt(t) ? b.plus(d) : b.plus(m.isNeg() ? t.neg() : t);
    fb = f(b);
  }
  throw E(8);
}

/* ---------- open methods ---------- */
const hD = p => new D(10).pow(-Math.ceil(getP() / p));
export function newton(f, x) {
  let prev = null;
  for (let k = 1; k <= MAXIT; k++) {
    const fx = f(x); if (fx.isZero()) return { root: x, iterations: k };
    const h = hD(3).times(D.max(1, x.abs())), d = f(x.plus(h)).minus(f(x.minus(h))).div(h.times(2));
    if (d.isZero()) throw E(8);
    const dx = fx.div(d); if (stalled(dx, prev, x)) return { root: x, iterations: k };
    x = x.minus(dx); prev = dx.abs(); if (small(dx, x)) return { root: x, iterations: k };
  }
  throw E(8);
}
export function secant(f, x0, x1) {
  let f0 = f(x0), f1 = f(x1), prev = null;
  for (let k = 1; k <= MAXIT; k++) {
    if (f1.isZero()) return { root: x1, iterations: k };
    const den = f1.minus(f0); if (den.isZero()) { if (halfSmall(x1.minus(x0), x1)) return { root: x1, iterations: k }; throw E(8); }
    const dx = f1.times(x1.minus(x0)).div(den); if (stalled(dx, prev, x1)) return { root: x1, iterations: k };
    const x2 = x1.minus(dx); if (small(dx, x2)) return { root: x2, iterations: k };
    [x0, f0, x1] = [x1, f1, x2]; f1 = f(x1); prev = dx.abs();
  }
  throw E(8);
}
/** Steffensen: Newton with the derivative replaced by (f(x + f(x)) − f(x))/f(x); quadratic, no derivative. */
export function steffensen(f, x) {
  let prev = null;
  for (let k = 1; k <= MAXIT; k++) {
    const fx = f(x); if (fx.isZero()) return { root: x, iterations: k };
    const den = f(x.plus(fx)).minus(fx); if (den.isZero()) { if (halfSmall(fx, x)) return { root: x, iterations: k }; throw E(8); }
    const dx = fx.times(fx).div(den); if (stalled(dx, prev, x)) return { root: x, iterations: k };
    x = x.minus(dx); prev = dx.abs(); if (small(dx, x)) return { root: x, iterations: k };
  }
  throw E(8);
}
/** Halley: cubic convergence, x − 2ff′/(2f′² − ff″), with f′, f″ by central differences. */
export function halley(f, x) {
  let prev = null;
  for (let k = 1; k <= MAXIT; k++) {
    const fx = f(x); if (fx.isZero()) return { root: x, iterations: k };
    const h = hD(4).times(D.max(1, x.abs())), fp = f(x.plus(h)), fm = f(x.minus(h));
    const d1 = fp.minus(fm).div(h.times(2)), d2 = fp.minus(fx.times(2)).plus(fm).div(h.times(h));
    const den = d1.times(d1).times(2).minus(fx.times(d2)); if (den.isZero()) throw E(8);
    const dx = fx.times(d1).times(2).div(den); if (stalled(dx, prev, x)) return { root: x, iterations: k };
    x = x.minus(dx); prev = dx.abs(); if (small(dx, x)) return { root: x, iterations: k };
  }
  throw E(8);
}
/** Müller: a parabola through three points; in complex mode it can find complex roots. f maps {re, im} → {re, im}. */
export function muller(f, x0, x1, x2) {
  let [a, b, c] = [x0, x1, x2], [fa, fb, fc] = [f(a), f(b), f(c)], prev = null;
  const isZ = z => z.re.isZero() && z.im.isZero(), absC = z => Cx.abs(z);
  for (let k = 1; k <= MAXIT; k++) {
    if (isZ(fc)) return { root: c, iterations: k };
    const h1 = Cx.sub(b, a), h2 = Cx.sub(c, b), d1 = Cx.div(Cx.sub(fb, fa), h1), d2 = Cx.div(Cx.sub(fc, fb), h2);
    const A = Cx.div(Cx.sub(d2, d1), Cx.add(h2, h1)), B = Cx.add(Cx.mul(A, h2), d2);
    const disc = Cx.sqrt(Cx.sub(Cx.mul(B, B), Cx.scale(Cx.mul(A, fc), 4)));
    const p = Cx.add(B, disc), m = Cx.sub(B, disc), den = absC(p).gte(absC(m)) ? p : m;
    if (isZ(den)) throw E(8);
    const dx = Cx.div(Cx.scale(fc, 2), den), step = absC(dx), xs = absC(c);
    if (stalled(step, prev, xs)) return { root: c, iterations: k };
    const nx = Cx.sub(c, dx);
    if (small(step, absC(nx))) return { root: nx, iterations: k };
    [a, fa, b, fb] = [b, fb, c, fc]; c = nx; fc = f(c); prev = step;
  }
  throw E(8);
}

/* ---------- systems F(x) = 0 ---------- */
/** Newton's method for systems, Jacobian by central differences. F: array of n Decimals → array. Returns { x, iterations }. */
export function newtonSystem(F, x) {
  const n = x.length, hs = hD(3);
  let prev = null;
  for (let k = 1; k <= 500; k++) {
    const fx = F(x), J = [];
    for (let j = 0; j < n; j++) {
      const h = hs.times(D.max(1, x[j].abs()));
      const xp = x.slice(), xm = x.slice(); xp[j] = x[j].plus(h); xm[j] = x[j].minus(h);
      const fp = F(xp), fm = F(xm);
      for (let i = 0; i < n; i++) (J[i] ||= [])[j] = fp[i].minus(fm[i]).div(h.times(2));
    }
    const [dx] = gaussPP(J, fx.map(v => [v.neg()]));
    const step = dx.reduce((s, [v]) => D.max(s, v.abs()), new D(0)), xm = x.reduce((s, v) => D.max(s, v.abs()), new D(0));
    if (stalled(step, prev, xm)) return { x, iterations: k };
    x = x.map((v, i) => v.plus(dx[i][0])); prev = step;
    if (small(step, xm)) return { x, iterations: k };
  }
  throw E(8);
}
/** Broyden's ("good") method: one finite-difference Jacobian, then rank-one secant updates. */
export function broyden(F, x) {
  const n = x.length, hs = hD(3);
  let fx = F(x); const B = [];
  for (let j = 0; j < n; j++) {
    const h = hs.times(D.max(1, x[j].abs())), xp = x.slice(); xp[j] = x[j].plus(h);
    const fp = F(xp); for (let i = 0; i < n; i++) (B[i] ||= [])[j] = fp[i].minus(fx[i]).div(h);
  }
  let prev = null;
  for (let k = 1; k <= 2000; k++) {
    const [dxm] = gaussPP(B, fx.map(v => [v.neg()])), dx = dxm.map(r => r[0]);
    const step = dx.reduce((s, v) => D.max(s, v.abs()), new D(0)), xm = x.reduce((s, v) => D.max(s, v.abs()), new D(0));
    if (stalled(step, prev, xm)) return { x, iterations: k };
    x = x.map((v, i) => v.plus(dx[i]));
    if (small(step, xm)) return { x, iterations: k };
    const fn = F(x), dy = fn.map((v, i) => v.minus(fx[i])), dd = dx.reduce((s, v) => s.plus(v.times(v)), new D(0));
    if (dd.isZero()) return { x, iterations: k };
    for (let i = 0; i < n; i++) {                              // B += (Δf − BΔx)Δxᵀ / (ΔxᵀΔx)
      const r = dy[i].minus(B[i].reduce((s, b, j) => s.plus(b.times(dx[j])), new D(0))).div(dd);
      for (let j = 0; j < n; j++) B[i][j] = B[i][j].plus(r.times(dx[j]));
    }
    fx = fn; prev = step;
  }
  throw E(8);
}
