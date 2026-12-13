// All roots of a real polynomial c₀ + c₁x + … + cₙxⁿ, by four methods for comparison:
// Laguerre with deflation and polishing (complex arithmetic), Bairstow (real quadratic factors),
// Durand–Kerner / Weierstrass (all roots at once), and the eigenvalues of the companion matrix (Francis QR).
// Each returns { roots: [[re, im], …], iterations }.
import { D, E, getP } from '../core/precision.js';
import * as Cx from '../functions/complex.js';
import { eig2, eigTable } from '../linalg/base.js';
import { francisQR } from '../linalg/eigen.js';

const { C } = Cx;
const Z = () => new D(0), one = () => new D(1);
const tol = () => new D(10).pow(-(getP() - 2));
const eps = () => new D(10).pow(-(D.precision - 2));

/** Strip trailing zero coefficients; need degree ≥ 1. */
function coeffs(c) {
  const a = c.slice(); while (a.length > 1 && a[a.length - 1].isZero()) a.pop();
  if (a.length < 2) throw E(0);
  return a;
}
/** Leading zero roots (c₀ = 0) come out exactly. */
function zeroRoots(a) { let k = 0; while (a.length > 1 && a[0].isZero()) { a.shift(); k++; } return k; }

/* ---------- Laguerre ---------- */
function laguerre(a, x) {                         // a: complex coefficients ascending; returns root, iterations
  const n = a.length - 1;
  for (let it = 1; it <= 2000; it++) {
    let b = a[n], d = C(0), f = C(0);
    for (let j = n - 1; j >= 0; j--) { f = Cx.add(Cx.mul(x, f), d); d = Cx.add(Cx.mul(x, d), b); b = Cx.add(Cx.mul(x, b), a[j]); }
    if (Cx.abs(b).isZero()) return [x, it];
    const g = Cx.div(d, b), g2 = Cx.mul(g, g), h = Cx.sub(g2, Cx.scale(Cx.div(f, b), 2));
    const sq = Cx.sqrt(Cx.scale(Cx.sub(Cx.scale(h, n), g2), n - 1));
    const gp = Cx.add(g, sq), gm = Cx.sub(g, sq), den = Cx.abs(gp).gte(Cx.abs(gm)) ? gp : gm;
    const dx = Cx.abs(den).isZero() ? C(one().plus(Cx.abs(x))) : Cx.div(C(n), den);
    const nx = Cx.sub(x, dx);
    if (Cx.abs(dx).lte(eps().times(D.max(1, Cx.abs(nx))))) return [nx, it];
    x = nx;
  }
  throw E(8);
}
export function laguerreRoots(c) {
  const a0 = coeffs(c), zk = zeroRoots(a0), roots = Array.from({ length: zk }, () => [Z(), Z()]);
  let a = a0.map(v => C(v)); let total = 0;
  const orig = a.slice();
  while (a.length > 1) {
    let [x, it] = laguerre(a, C(0)); total += it;
    [x, it] = laguerre(orig, x); total += it;                 // polish on the undeflated polynomial
    if (x.im.abs().lte(tol().times(D.max(1, x.re.abs())))) x = C(x.re);
    roots.push([x.re, x.im]);
    const n = a.length - 1, q = Array(n); let r = a[n];        // deflate by (x − root)
    for (let j = n - 1; j >= 0; j--) { q[j] = r; r = Cx.add(a[j], Cx.mul(r, x)); }
    a = q;
  }
  return { roots: eigTable(roots), iterations: total };
}

/* ---------- Bairstow ---------- */
export function bairstowRoots(c) {
  let a = coeffs(c); const roots = Array.from({ length: zeroRoots(a) }, () => [Z(), Z()]);
  a = a.map(v => v.div(a[a.length - 1]));                    // monic
  let total = 0;
  while (a.length - 1 > 2) {
    const n = a.length - 1; let u = a[n - 1].div(a[n]), v = a[n - 2].div(a[n]);   // x² + u x + v
    let ok = false;
    for (let it = 1; it <= 2000; it++) {
      total++;
      const b = Array(n + 1).fill(null).map(Z), cc = Array(n + 1).fill(null).map(Z);
      b[n] = a[n]; b[n - 1] = a[n - 1].minus(u.times(b[n]));
      for (let k = n - 2; k >= 0; k--) b[k] = a[k].minus(u.times(b[k + 1])).minus(v.times(b[k + 2]));
      cc[n] = b[n]; cc[n - 1] = b[n - 1].minus(u.times(cc[n]));
      for (let k = n - 2; k >= 0; k--) cc[k] = b[k].minus(u.times(cc[k + 1])).minus(v.times(cc[k + 2]));
      const det = cc[2].times(cc[2]).minus(cc[3].times(cc[1]));
      if (det.isZero()) { u = u.plus('0.1'); v = v.plus('0.1'); continue; }   // restart from a nudged guess
      const du = b[1].times(cc[2]).minus(b[0].times(cc[3])).div(det), dv = b[0].times(cc[2]).minus(b[1].times(cc[1])).div(det);
      u = u.plus(du); v = v.plus(dv);
      if (du.abs().plus(dv.abs()).lte(eps().times(D.max(1, u.abs().plus(v.abs()))))) { ok = true; break; }
    }
    if (!ok) throw E(8);
    roots.push(...eig2(u.neg(), v.neg(), one(), Z()));     // roots of x² + ux + v
    const n2 = a.length - 1, q = Array(n2 - 1);              // divide by x² + ux + v
    q[n2 - 2] = a[n2]; if (n2 - 3 >= 0) q[n2 - 3] = a[n2 - 1].minus(u.times(q[n2 - 2]));
    for (let k = n2 - 4; k >= 0; k--) q[k] = a[k + 2].minus(u.times(q[k + 1])).minus(v.times(q[k + 2]));
    a = q;
  }
  if (a.length - 1 === 2) roots.push(...eig2(a[1].div(a[2]).neg(), a[0].div(a[2]).neg(), one(), Z()));
  else if (a.length - 1 === 1) roots.push([a[0].div(a[1]).neg(), Z()]);
  return { roots: eigTable(roots), iterations: total };
}

/* ---------- Durand–Kerner (Weierstrass) ---------- */
export function durandKerner(c) {
  const a0 = coeffs(c), zk = zeroRoots(a0), lead = a0[a0.length - 1], a = a0.map(v => C(v.div(lead)));
  const n = a.length - 1, p = z => a.reduceRight((s, ai) => Cx.add(Cx.mul(s, z), ai), C(0));
  const seed = C(new D('0.4'), new D('0.9'));
  let z = Array.from({ length: n }, (_, i) => Cx.pow(seed, C(i)));
  for (let it = 1; it <= 5000; it++) {
    let worst = Z();
    const nz = z.map((zi, i) => {
      let den = C(1); for (let j = 0; j < n; j++) if (j !== i) den = Cx.mul(den, Cx.sub(zi, z[j]));
      const dz = Cx.div(p(zi), den); worst = D.max(worst, Cx.abs(dz).div(D.max(1, Cx.abs(zi))));
      return Cx.sub(zi, dz);
    });
    z = nz;
    if (worst.lte(eps())) {
      const roots = z.map(r => [r.re, r.im.abs().lte(tol().times(D.max(1, r.re.abs()))) ? Z() : r.im]);
      for (let k = 0; k < zk; k++) roots.push([Z(), Z()]);
      return { roots: eigTable(roots), iterations: it };
    }
  }
  throw E(8);
}

/* ---------- companion matrix ---------- */
export function companionRoots(c) {
  const a0 = coeffs(c), zk = zeroRoots(a0), n = a0.length - 1, lead = a0[n];
  if (n === 0) return { roots: Array.from({ length: zk }, () => [Z(), Z()]), iterations: 0 };
  const Cm = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => (j === n - 1 ? a0[i].div(lead).neg() : (i === j + 1 ? one() : Z()))));
  const [tab, it] = francisQR(Cm), roots = tab.map(([re, im]) => [re, im]);
  for (let k = 0; k < zk; k++) roots.push([Z(), Z()]);
  return { roots: eigTable(roots), iterations: it };
}
