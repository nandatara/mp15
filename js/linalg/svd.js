// Singular value decomposition A = U·Σ·Vᵀ by the Golub–Reinsch algorithm (Wilkinson–Reinsch, "Singular
// value decomposition and least squares solutions", 1970): Householder bidiagonalization, then implicit
// shifted QR on the bidiagonal form. Ported from the Numerical Recipes version (svdcmp), at working precision.
import { D, E } from '../core/precision.js';
import { Z, ONE, zeros, copy, T, sign, hyp, epsW } from './base.js';

/** Returns { U (m×n), w (n singular values, descending), V (n×n) } for any m, n (m < n via Aᵀ). */
export function svd(A0) {
  if (A0.length < A0[0].length) { const r = svd(T(A0)); return { U: r.V, w: r.w, V: r.U, iterations: r.iterations }; }
  const m = A0.length, n = A0[0].length, a = copy(A0), w = Array(n).fill(null).map(Z), v = zeros(n, n), rv1 = Array(n).fill(null).map(Z);
  let g = Z(), scale = Z(), l = 0, s, f, h;
  // Householder reduction to bidiagonal form
  for (let i = 0; i < n; i++) {
    l = i + 1; rv1[i] = scale.times(g); g = Z(); s = Z(); scale = Z();
    if (i < m) {
      for (let k = i; k < m; k++) scale = scale.plus(a[k][i].abs());
      if (!scale.isZero()) {
        for (let k = i; k < m; k++) { a[k][i] = a[k][i].div(scale); s = s.plus(a[k][i].times(a[k][i])); }
        f = a[i][i]; g = sign(s.sqrt(), f).neg(); h = f.times(g).minus(s); a[i][i] = f.minus(g);
        for (let j = l; j < n; j++) {
          s = Z(); for (let k = i; k < m; k++) s = s.plus(a[k][i].times(a[k][j]));
          f = s.div(h); for (let k = i; k < m; k++) a[k][j] = a[k][j].plus(f.times(a[k][i]));
        }
        for (let k = i; k < m; k++) a[k][i] = a[k][i].times(scale);
      }
    }
    w[i] = scale.times(g); g = Z(); s = Z(); scale = Z();
    if (i < m && i !== n - 1) {
      for (let k = l; k < n; k++) scale = scale.plus(a[i][k].abs());
      if (!scale.isZero()) {
        for (let k = l; k < n; k++) { a[i][k] = a[i][k].div(scale); s = s.plus(a[i][k].times(a[i][k])); }
        f = a[i][l]; g = sign(s.sqrt(), f).neg(); h = f.times(g).minus(s); a[i][l] = f.minus(g);
        for (let k = l; k < n; k++) rv1[k] = a[i][k].div(h);
        for (let j = l; j < m; j++) {
          s = Z(); for (let k = l; k < n; k++) s = s.plus(a[j][k].times(a[i][k]));
          for (let k = l; k < n; k++) a[j][k] = a[j][k].plus(s.times(rv1[k]));
        }
        for (let k = l; k < n; k++) a[i][k] = a[i][k].times(scale);
      }
    }
  }
  // accumulate the right-hand transformations
  for (let i = n - 1; i >= 0; i--) {
    if (i < n - 1) {
      if (!g.isZero()) {
        for (let j = l; j < n; j++) v[j][i] = a[i][j].div(a[i][l]).div(g);
        for (let j = l; j < n; j++) {
          s = Z(); for (let k = l; k < n; k++) s = s.plus(a[i][k].times(v[k][j]));
          for (let k = l; k < n; k++) v[k][j] = v[k][j].plus(s.times(v[k][i]));
        }
      }
      for (let j = l; j < n; j++) v[i][j] = v[j][i] = Z();
    }
    v[i][i] = ONE(); g = rv1[i]; l = i;
  }
  // accumulate the left-hand transformations
  for (let i = Math.min(m, n) - 1; i >= 0; i--) {
    l = i + 1; g = w[i];
    for (let j = l; j < n; j++) a[i][j] = Z();
    if (!g.isZero()) {
      g = ONE().div(g);
      for (let j = l; j < n; j++) {
        s = Z(); for (let k = l; k < m; k++) s = s.plus(a[k][i].times(a[k][j]));
        f = s.div(a[i][i]).times(g); for (let k = i; k < m; k++) a[k][j] = a[k][j].plus(f.times(a[k][i]));
      }
      for (let j = i; j < m; j++) a[j][i] = a[j][i].times(g);
    } else for (let j = i; j < m; j++) a[j][i] = Z();
    a[i][i] = a[i][i].plus(1);
  }
  const total = diagonalize(w, rv1, a, v);
  return { ...sortSVD(w, a, v), iterations: total };
}

/** Diagonalize a real bidiagonal form by implicit shifted QR: w is the diagonal, rv1[i] the element above w[i].
 *  The rotations are applied to the columns of a (left vectors) and v (right vectors). Returns the iterations.
 *  The complex SVD uses it too, with a and v in partitioned form. */
export function diagonalize(w, rv1, a, v) {
  const n = w.length, m = a.length, vr = v.length; let anorm = Z(), l = 0, f, g, h, total = 0;
  for (let i = 0; i < n; i++) anorm = D.max(anorm, w[i].abs().plus(rv1[i].abs()));
  const eps = epsW(), negligible = x => x.abs().lte(eps.times(anorm));
  for (let k = n - 1; k >= 0; k--) {
    for (let its = 1; ; its++) {
      let flag = true, nm = 0;
      for (l = k; l >= 0; l--) {
        nm = l - 1;
        if (l === 0 || negligible(rv1[l])) { flag = false; break; }
        if (negligible(w[nm])) break;
      }
      if (flag) {                                               // cancel rv1[l]
        let c = Z(), sn = ONE();
        for (let i = l; i <= k; i++) {
          f = sn.times(rv1[i]); rv1[i] = c.times(rv1[i]);
          if (negligible(f)) break;
          g = w[i]; h = hyp(f, g); w[i] = h; h = ONE().div(h); c = g.times(h); sn = f.times(h).neg();
          for (let j = 0; j < m; j++) { const y = a[j][nm], z = a[j][i]; a[j][nm] = y.times(c).plus(z.times(sn)); a[j][i] = z.times(c).minus(y.times(sn)); }
        }
      }
      let z = w[k];
      if (l === k) {                                            // converged: make the singular value non-negative
        if (z.isNeg()) { w[k] = z.neg(); for (let j = 0; j < vr; j++) v[j][k] = v[j][k].neg(); }
        break;
      }
      if (its > 75) throw E(0);
      total++;
      let x = w[l]; nm = k - 1; let y = w[nm]; g = rv1[nm]; h = rv1[k];
      f = y.minus(z).times(y.plus(z)).plus(g.minus(h).times(g.plus(h))).div(h.times(y).times(2));
      g = hyp(f, ONE());
      f = x.minus(z).times(x.plus(z)).plus(h.times(y.div(f.plus(sign(g, f))).minus(h))).div(x);
      let c = ONE(), sn = ONE();
      for (let j = l; j <= nm; j++) {
        const i = j + 1; g = rv1[i]; y = w[i]; h = sn.times(g); g = c.times(g);
        z = hyp(f, h); rv1[j] = z; c = f.div(z); sn = h.div(z);
        f = x.times(c).plus(g.times(sn)); g = g.times(c).minus(x.times(sn)); h = y.times(sn); y = y.times(c);
        for (let jj = 0; jj < vr; jj++) { const xx = v[jj][j], zz = v[jj][i]; v[jj][j] = xx.times(c).plus(zz.times(sn)); v[jj][i] = zz.times(c).minus(xx.times(sn)); }
        z = hyp(f, h); w[j] = z;
        if (!z.isZero()) { z = ONE().div(z); c = f.times(z); sn = h.times(z); }
        f = c.times(g).plus(sn.times(y)); x = c.times(y).minus(sn.times(g));
        for (let jj = 0; jj < m; jj++) { const yy = a[jj][j], zz = a[jj][i]; a[jj][j] = yy.times(c).plus(zz.times(sn)); a[jj][i] = zz.times(c).minus(yy.times(sn)); }
      }
      rv1[l] = Z(); rv1[k] = f; w[k] = x;
    }
  }
  return total;
}
/** Sort descending, permuting the columns of U and V with the values. */
export function sortSVD(w, a, v) {
  const idx = w.map((_, i) => i).sort((i, j) => w[j].cmp(w[i]));
  return { U: a.map(r => idx.map(i => r[i])), w: idx.map(i => w[i]), V: v.map(r => idx.map(i => r[i])) };
}
