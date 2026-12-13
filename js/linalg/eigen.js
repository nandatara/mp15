// Eigenvalue methods, classical and modern:
//  classical Jacobi (largest off-diagonal pivot, Jacobi 1846), Sturm-sequence bisection (Givens 1954),
//  Rutishauser's LR algorithm (1958), the basic unshifted QR algorithm (Francis/Kublanovskaya 1961),
//  Francis double-shift QR on Hessenberg form (EISPACK hqr), implicit QL for symmetric matrices
//  (Wilkinson–Reinsch tql2), and inverse iteration.
import { D, E } from '../core/precision.js';
import { Z, ONE, zeros, eye, copy, square, symmetric, sign, hyp, epsW, tolP, eig2, eigTable, mul } from './base.js';
import { householderQR, hessenberg, tridiagHouseholder } from './qr.js';
import { doolittle } from './solve.js';

const offNorm = a => { let s = Z(); for (let i = 0; i < a.length; i++) for (let j = 0; j < a.length; j++) if (i !== j) s = s.plus(a[i][j].times(a[i][j])); return s.sqrt(); };
const fro = a => a.flat().reduce((s, x) => s.plus(x.times(x)), Z()).sqrt();
/** Sort symmetric eigenvalues (descending) together with their eigenvector columns. */
function sortSym(vals, V) {
  const idx = vals.map((_, i) => i).sort((i, j) => vals[j].cmp(vals[i]));
  return [idx.map(i => [vals[i]]), V ? V.map(r => idx.map(i => r[i])) : null];
}

/** Classical Jacobi: rotate away the largest off-diagonal element each step. Returns [λ, V, rotations]. */
export function jacobiClassical(A) {
  const n = symmetric(A), a = copy(A), V = eye(n), stop = epsW().times(D.max(fro(A), 1));
  let count = 0;
  for (; count < 200 * n * n; count++) {
    let p = 0, q = 1, big = Z();
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) if (a[i][j].abs().gt(big)) { big = a[i][j].abs(); p = i; q = j; }
    if (n < 2 || big.lte(stop)) break;
    const th = a[q][q].minus(a[p][p]).div(a[p][q].times(2));
    const t = new D(th.isNeg() ? -1 : 1).div(th.abs().plus(th.times(th).plus(1).sqrt()));
    const c = ONE().div(t.times(t).plus(1).sqrt()), s = t.times(c);
    for (let k = 0; k < n; k++) { const x = a[k][p], y = a[k][q]; a[k][p] = c.times(x).minus(s.times(y)); a[k][q] = s.times(x).plus(c.times(y)); }
    for (let k = 0; k < n; k++) { const x = a[p][k], y = a[q][k]; a[p][k] = c.times(x).minus(s.times(y)); a[q][k] = s.times(x).plus(c.times(y)); }
    for (let k = 0; k < n; k++) { const x = V[k][p], y = V[k][q]; V[k][p] = c.times(x).minus(s.times(y)); V[k][q] = s.times(x).plus(c.times(y)); }
  }
  const [lam, vec] = sortSym(a.map((r, i) => r[i]), V);
  return [lam, vec, count];
}

/** Sturm-sequence bisection on the Householder tridiagonal form. Returns [λ, bisection steps]. */
export function sturmBisection(A) {
  const [T] = tridiagHouseholder(A), n = T.length;
  const d = T.map((r, i) => r[i]), e = T.map((r, i) => (i ? r[i - 1] : Z()));
  let lo = null, hi = null;                                    // Gershgorin bounds
  for (let i = 0; i < n; i++) {
    const rad = e[i].abs().plus(i + 1 < n ? e[i + 1].abs() : Z());
    const l = d[i].minus(rad), h = d[i].plus(rad);
    lo = lo === null || l.lt(lo) ? l : lo; hi = hi === null || h.gt(hi) ? h : hi;
  }
  const tiny = epsW().times(D.max(hi.abs(), lo.abs(), ONE()));
  const below = x => {                                        // number of eigenvalues < x
    let cnt = 0, q = ONE();
    for (let i = 0; i < n; i++) {
      q = d[i].minus(x).minus(i ? e[i].times(e[i]).div(q) : Z());
      if (q.isZero()) q = tiny;
      if (q.isNeg()) cnt++;
    }
    return cnt;
  };
  const tol = tolP().times(D.max(hi.abs(), lo.abs(), ONE()));
  const vals = []; let steps = 0;
  for (let k = 0; k < n; k++) {                               // k-th smallest eigenvalue
    let a = lo, b = hi;
    while (b.minus(a).gt(tol) && steps < 100000) { const m = a.plus(b).div(2); if (below(m) > k) b = m; else a = m; steps++; if (m.eq(a) && m.eq(b)) break; }
    vals.push(a.plus(b).div(2));
  }
  return [vals.reverse().map(v => [v]), steps];
}

/** Read eigenvalues off a (quasi-)triangular matrix: 1×1 blocks, or 2×2 blocks where a subdiagonal remains. */
function quasiTriangular(a, small) {
  const n = a.length, out = [];
  for (let i = 0; i < n;) {
    if (i + 1 < n && !small(a[i + 1][i], i)) { out.push(...eig2(a[i][i], a[i][i + 1], a[i + 1][i], a[i + 1][i + 1])); i += 2; }
    else { out.push([a[i][i], Z()]); i++; }
  }
  return eigTable(out);
}
/** Converged when every subdiagonal is negligible, except where a 2×2 block holds a complex pair. */
function settled(a, small) {
  const n = a.length;
  for (let i = 0; i + 1 < n; i++) {
    if (small(a[i + 1][i], i)) continue;
    const [[, im]] = eig2(a[i][i], a[i][i + 1], a[i + 1][i], a[i + 1][i + 1]);
    if (im.isZero() || (i + 2 < n && !small(a[i + 2][i + 1], i + 1))) return false;
    i++;                                                       // complex 2×2 block: skip it
  }
  return true;
}
function iterateSimilar(A, step, maxIt = 20000) {
  let a = copy(A); const n = square(a), scale = D.max(fro(A), ONE());
  const small = (x, i) => x.abs().lte(tolP().times(a[i][i].abs().plus(a[i + 1][i + 1].abs()).plus(scale.times(epsW()))));
  for (let it = 1; it <= maxIt; it++) {
    a = step(a);
    if (settled(a, small)) return [quasiTriangular(a, small), it];
  }
  throw E(0);                                                  // no convergence (e.g. equal-modulus eigenvalues)
}
/** A = L·U with L unit lower triangular and no pivoting (Doolittle), as Rutishauser's LR step needs:
 *  with this normalization the iterates U·L tend to upper triangular form. */
function luUnitLower(a) {
  const n = a.length, L = eye(n), U = zeros(n, n);
  for (let i = 0; i < n; i++) {
    for (let j = i; j < n; j++) { let s = a[i][j]; for (let k = 0; k < i; k++) s = s.minus(L[i][k].times(U[k][j])); U[i][j] = s; }
    if (U[i][i].isZero()) throw E(0);                              // zero pivot: LR breaks down without pivoting
    for (let j = i + 1; j < n; j++) { let s = a[j][i]; for (let k = 0; k < i; k++) s = s.minus(L[j][k].times(U[k][i])); L[j][i] = s.div(U[i][i]); }
  }
  return [L, U];
}
/** Rutishauser's LR algorithm: A = L·U (L unit lower, no pivoting), next A = U·L. Returns [λ (n×2), iterations]. */
export const lrAlgorithm = A => iterateSimilar(A, a => { const [L, U] = luUnitLower(a); return mul(U, L); });
/** Basic QR algorithm, no shifts: A = Q·R, next A = R·Q. Returns [λ (n×2), iterations]. */
export const qrBasic = A => iterateSimilar(A, a => { const [Q, R] = householderQR(a); return mul(R, Q); });

/** Francis double-shift QR on the Hessenberg form (EISPACK hqr, as in Numerical Recipes).
 *  Returns [λ (n×2: re, im), iterations]. */
export function francisQR(A) {
  const n = square(A), [H] = hessenberg(A);
  const a = [[]]; for (let i = 0; i < n; i++) a.push([Z(), ...H[i]]);     // 1-based copy
  const wr = Array(n + 1).fill(null).map(Z), wi = Array(n + 1).fill(null).map(Z), eps = epsW();
  let anorm = Z(); for (let i = 1; i <= n; i++) for (let j = Math.max(i - 1, 1); j <= n; j++) anorm = anorm.plus(a[i][j].abs());
  let nn = n, t = Z(), total = 0, l = 1;
  let x, y, z, w, v, u, s, r, q, p, m;
  while (nn >= 1) {
    let its = 0;
    do {
      for (l = nn; l >= 2; l--) {
        s = a[l - 1][l - 1].abs().plus(a[l][l].abs()); if (s.isZero()) s = anorm;
        if (a[l][l - 1].abs().lte(eps.times(s))) { a[l][l - 1] = Z(); break; }
      }
      x = a[nn][nn];
      if (l === nn) { wr[nn] = x.plus(t); wi[nn--] = Z(); }
      else {
        y = a[nn - 1][nn - 1]; w = a[nn][nn - 1].times(a[nn - 1][nn]);
        if (l === nn - 1) {
          p = y.minus(x).div(2); q = p.times(p).plus(w); z = q.abs().sqrt(); x = x.plus(t);
          if (q.gte(0)) { z = p.plus(sign(z, p)); wr[nn - 1] = wr[nn] = x.plus(z); if (!z.isZero()) wr[nn] = x.minus(w.div(z)); wi[nn - 1] = wi[nn] = Z(); }
          else { wr[nn - 1] = wr[nn] = x.plus(p); wi[nn - 1] = z.neg(); wi[nn] = z; }
          nn -= 2;
        } else {
          if (its === 60) throw E(0);
          if (its === 10 || its === 20 || its === 40) {             // exceptional shift
            t = t.plus(x); for (let i = 1; i <= nn; i++) a[i][i] = a[i][i].minus(x);
            s = a[nn][nn - 1].abs().plus(a[nn - 1][nn - 2].abs()); y = x = s.times('0.75'); w = s.times(s).times('-0.4375');
          }
          ++its; ++total;
          for (m = nn - 2; m >= l; m--) {
            z = a[m][m]; r = x.minus(z); s = y.minus(z);
            p = r.times(s).minus(w).div(a[m + 1][m]).plus(a[m][m + 1]); q = a[m + 1][m + 1].minus(z).minus(r).minus(s); r = a[m + 2][m + 1];
            s = p.abs().plus(q.abs()).plus(r.abs()); p = p.div(s); q = q.div(s); r = r.div(s);
            if (m === l) break;
            u = a[m][m - 1].abs().times(q.abs().plus(r.abs()));
            v = p.abs().times(a[m - 1][m - 1].abs().plus(z.abs()).plus(a[m + 1][m + 1].abs()));
            if (u.lte(eps.times(v))) break;
          }
          for (let i = m + 2; i <= nn; i++) { a[i][i - 2] = Z(); if (i !== m + 2) a[i][i - 3] = Z(); }
          for (let k = m; k <= nn - 1; k++) {
            if (k !== m) {
              p = a[k][k - 1]; q = a[k + 1][k - 1]; r = Z(); if (k !== nn - 1) r = a[k + 2][k - 1];
              x = p.abs().plus(q.abs()).plus(r.abs());
              if (!x.isZero()) { p = p.div(x); q = q.div(x); r = r.div(x); }
            }
            s = sign(p.times(p).plus(q.times(q)).plus(r.times(r)).sqrt(), p);
            if (!s.isZero()) {
              if (k === m) { if (l !== m) a[k][k - 1] = a[k][k - 1].neg(); } else a[k][k - 1] = s.neg().times(x);
              p = p.plus(s); x = p.div(s); y = q.div(s); z = r.div(s); q = q.div(p); r = r.div(p);
              for (let j = k; j <= nn; j++) {
                p = a[k][j].plus(q.times(a[k + 1][j]));
                if (k !== nn - 1) { p = p.plus(r.times(a[k + 2][j])); a[k + 2][j] = a[k + 2][j].minus(p.times(z)); }
                a[k + 1][j] = a[k + 1][j].minus(p.times(y)); a[k][j] = a[k][j].minus(p.times(x));
              }
              const mmin = nn < k + 3 ? nn : k + 3;
              for (let i = l; i <= mmin; i++) {
                p = x.times(a[i][k]).plus(y.times(a[i][k + 1]));
                if (k !== nn - 1) { p = p.plus(z.times(a[i][k + 2])); a[i][k + 2] = a[i][k + 2].minus(p.times(r)); }
                a[i][k + 1] = a[i][k + 1].minus(p.times(q)); a[i][k] = a[i][k].minus(p);
              }
            }
          }
        }
      }
    } while (l < nn - 1);
  }
  const pairs = []; for (let i = 1; i <= n; i++) pairs.push([wr[i], wi[i]]);
  return [eigTable(pairs), total];
}

/** Implicit QL with eigenvectors on the Householder tridiagonal form (tql2/tqli). Returns [λ, V, iterations]. */
export function implicitQL(A) {
  const n = symmetric(A), [T, Q] = tridiagHouseholder(A);
  const d = [Z(), ...T.map((r, i) => r[i])], e = [Z(), ...T.map((r, i) => (i ? r[i - 1] : Z()))];
  const zz = [[]]; for (let i = 0; i < n; i++) zz.push([Z(), ...Q[i]]);    // 1-based
  for (let i = 2; i <= n; i++) e[i - 1] = e[i]; e[n] = Z();
  const eps = epsW(); let total = 0;
  for (let l = 1; l <= n; l++) {
    let iter = 0, m;
    do {
      for (m = l; m <= n - 1; m++) { const dd = d[m].abs().plus(d[m + 1].abs()); if (e[m].abs().lte(eps.times(dd))) break; }
      if (m !== l) {
        if (iter++ === 60) throw E(0);
        total++;
        let g = d[l + 1].minus(d[l]).div(e[l].times(2)), r = hyp(g, ONE());
        g = d[m].minus(d[l]).plus(e[l].div(g.plus(sign(r, g))));
        let s = ONE(), c = ONE(), p = Z(), i;
        for (i = m - 1; i >= l; i--) {
          let f = s.times(e[i]); const b = c.times(e[i]);
          e[i + 1] = r = hyp(f, g);
          if (r.isZero()) { d[i + 1] = d[i + 1].minus(p); e[m] = Z(); break; }
          s = f.div(r); c = g.div(r); g = d[i + 1].minus(p); r = d[i].minus(g).times(s).plus(c.times(b).times(2));
          p = s.times(r); d[i + 1] = g.plus(p); g = c.times(r).minus(b);
          for (let k = 1; k <= n; k++) { f = zz[k][i + 1]; zz[k][i + 1] = s.times(zz[k][i]).plus(c.times(f)); zz[k][i] = c.times(zz[k][i]).minus(s.times(f)); }
        }
        if (r.isZero() && i >= l) continue;
        d[l] = d[l].minus(p); e[l] = g; e[m] = Z();
      }
    } while (m !== l);
  }
  const V = zz.slice(1).map(r => r.slice(1));
  const [lam, vec] = sortSym(d.slice(1), V);
  return [lam, vec, total];
}

/** Inverse iteration with shift σ: the eigenvalue nearest σ and its eigenvector. Returns [λ, x, iterations]. */
export function inverseIteration(A, sigma) {
  const n = square(A), B = copy(A);
  let sh = sigma;
  const build = () => { for (let i = 0; i < n; i++) B[i][i] = A[i][i].minus(sh); };
  build();
  let fac;
  try { fac = doolittle(B); } catch (e) { sh = sh.plus(epsW().times(D.max(sh.abs(), ONE())).times(100)); build(); fac = doolittle(B); }
  const [L, U, p] = fac;
  const solve = x => {
    const b = p.map(([k]) => x[k.toNumber() - 1]), y = [];
    for (let i = 0; i < n; i++) { let s = b[i]; for (let k = 0; k < i; k++) s = s.minus(L[i][k].times(y[k])); y.push(s); }
    const z = Array(n);
    for (let i = n - 1; i >= 0; i--) { let s = y[i]; for (let k = i + 1; k < n; k++) s = s.minus(U[i][k].times(z[k])); z[i] = s.div(U[i][i]); }
    return z;
  };
  let x = Array.from({ length: n }, ONE), lam = null;
  for (let it = 1; it <= 1000; it++) {
    const y = solve(x);
    let big = y[0]; for (const v of y) if (v.abs().gt(big.abs())) big = v;
    if (big.isZero()) throw E(0);
    x = y.map(v => v.div(big));
    const nl = sh.plus(ONE().div(big));
    if (lam && nl.minus(lam).abs().lte(tolP().times(D.max(nl.abs(), ONE())))) return [nl, x.map(v => [v]), it];
    lam = nl;
  }
  throw E(0);
}
