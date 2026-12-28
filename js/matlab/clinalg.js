// Dense linear algebra for complex matrices (and what a real matrix needs to give complex answers).
// A matrix here is { r, c, re, im }: column-major Float64Arrays, im always present.
//   csvd     one-sided Jacobi (Hestenes), with a phase that makes each pair's inner product real
//   hess     Householder reduction to Hessenberg form, accumulating the unitary factor
//   cschur   the complex Schur form: single-shift QR with Wilkinson's shift
//   rschur   the real Schur form and real/complex eigenvectors: EISPACK orthes and hqr2 (Francis double shift)
//   sqrtm    Björck and Hammarling's recurrence on the Schur form;  logm: inverse scaling and squaring
import { MError } from './value.js';
const EPS = 2.220446049250313e-16;

export const cm = (r, c) => ({ r, c, re: new Float64Array(r * c), im: new Float64Array(r * c) });
export const eye = n => { const I = cm(n, n); for (let i = 0; i < n; i++) I.re[i * (n + 1)] = 1; return I; };
export const from = A => ({ r: A.r, c: A.c, re: Float64Array.from(A.re), im: A.im ? Float64Array.from(A.im) : new Float64Array(A.r * A.c) });
export const copy = from;
export function herm(A) { const R = cm(A.c, A.r); for (let j = 0; j < A.c; j++) for (let i = 0; i < A.r; i++) { R.re[j + i * A.c] = A.re[i + j * A.r]; R.im[j + i * A.c] = -A.im[i + j * A.r]; } return R; }
export function mul(A, B) {
  if (A.c !== B.r) throw new MError('Incorrect dimensions for matrix multiplication.'); const R = cm(A.r, B.c), m = A.r;
  for (let j = 0; j < B.c; j++) for (let k = 0; k < A.c; k++) { const x = B.re[k + j * B.r], y = B.im[k + j * B.r]; if (x === 0 && y === 0) continue; const p = k * m, q = j * m; for (let i = 0; i < m; i++) { const u = A.re[p + i], v = A.im[p + i]; R.re[q + i] += u * x - v * y; R.im[q + i] += u * y + v * x; } }
  return R;
}
const cdiv = (a, b, c, d) => { if (Math.abs(c) >= Math.abs(d)) { const t = d / c, q = c + d * t; return [(a + b * t) / q, (b - a * t) / q]; } const t = c / d, q = c * t + d; return [(a * t + b) / q, (b * t - a) / q]; };
export const csqrt = (a, b) => { const m = Math.hypot(a, b); if (!m) return [0, 0]; if (a >= 0) { const u = Math.sqrt((m + a) / 2); return [u, b / (2 * u)]; } const v = Math.sqrt((m - a) / 2) * (b < 0 ? -1 : 1); return [b / (2 * v), v]; };
export { cdiv };
export function isHermitian(A, tol = 0) { if (A.r !== A.c) return false; const n = A.r; for (let j = 0; j < n; j++) for (let i = 0; i <= j; i++) { const a = i + j * n, b = j + i * n; if (Math.hypot(A.re[a] - A.re[b], A.im[a] + A.im[b]) > tol * (Math.hypot(A.re[a], A.im[a]) + Math.hypot(A.re[b], A.im[b]))) return false; } return true; }

/* ---------- SVD ---------- */
/** extend the first `have` orthonormal columns (or fill the ones not marked ok) by Gram–Schmidt on e₁, e₂, … */
function complete(U, ok) {
  const m = U.r; let e = 0;
  for (let j = 0; j < U.c; j++) {
    if (ok[j]) continue;
    for (; e < m; e++) {
      const wr = new Float64Array(m), wi = new Float64Array(m); wr[e] = 1;
      for (let pass = 0; pass < 2; pass++) for (let c = 0; c < U.c; c++) { if (!ok[c]) continue; let x = 0, y = 0; const q = c * m; for (let i = 0; i < m; i++) { x += U.re[q + i] * wr[i] + U.im[q + i] * wi[i]; y += U.re[q + i] * wi[i] - U.im[q + i] * wr[i]; } for (let i = 0; i < m; i++) { wr[i] -= x * U.re[q + i] - y * U.im[q + i]; wi[i] -= x * U.im[q + i] + y * U.re[q + i]; } }
      let s = 0; for (let i = 0; i < m; i++) s += wr[i] ** 2 + wi[i] ** 2; s = Math.sqrt(s); if (s > 1e-2 / Math.sqrt(m)) { for (let i = 0; i < m; i++) { U.re[i + j * m] = wr[i] / s; U.im[i + j * m] = wi[i] / s; } e++; break; }
    }
    ok[j] = true;
  }
}
/** A = U Σ Vᴴ. full: U and V square; otherwise k = min(m, n) columns. */
export function csvd(A, full = false) {
  if (A.r < A.c) { const d = csvd(herm(A), full); return { U: d.V, s: d.s, V: d.U }; }
  const m = A.r, n = A.c, B = copy(A), V = eye(n);
  let big = 0; for (let k = 0; k < m * n; k++) big = Math.max(big, Math.abs(B.re[k]), Math.abs(B.im[k])); if (!Number.isFinite(big)) throw new MError('Input to SVD must not contain NaN or Inf.');
  const sc = big && (big > 1e100 || big < 1e-100) ? big : 1; if (sc !== 1) for (let k = 0; k < m * n; k++) { B.re[k] /= sc; B.im[k] /= sc; }
  const rot = (M, p, q, c, s, fr, fi) => { const r = M.r, P = p * r, Q = q * r; for (let i = 0; i < r; i++) { const a = M.re[P + i], b = M.im[P + i], x = M.re[Q + i], y = M.im[Q + i], u = x * fr + y * fi, v = y * fr - x * fi; M.re[P + i] = c * a - s * u; M.im[P + i] = c * b - s * v; M.re[Q + i] = s * a + c * u; M.im[Q + i] = s * b + c * v; } };   // column q is first turned by e^{−iφ}
  for (let sweep = 0; sweep < 60; sweep++) {
    let moved = false;
    for (let p = 0; p < n - 1; p++) for (let q = p + 1; q < n; q++) {
      let a = 0, b = 0, x = 0, y = 0; const P = p * m, Q = q * m; for (let i = 0; i < m; i++) { const ar = B.re[P + i], ai = B.im[P + i], br = B.re[Q + i], bi = B.im[Q + i]; a += ar * ar + ai * ai; b += br * br + bi * bi; x += ar * br + ai * bi; y += ar * bi - ai * br; }
      const g = Math.hypot(x, y); if (!g || g <= EPS * Math.sqrt(a * b)) continue; moved = true;
      const z = (b - a) / (2 * g), t = (z >= 0 ? 1 : -1) / (Math.abs(z) + Math.sqrt(1 + z * z)), c = 1 / Math.sqrt(1 + t * t); rot(B, p, q, c, c * t, x / g, y / g); rot(V, p, q, c, c * t, x / g, y / g);
    }
    if (!moved) break;
  }
  const o = Array.from({ length: n }, (_, j) => { let s = 0; for (let i = 0; i < m; i++) s += B.re[i + j * m] ** 2 + B.im[i + j * m] ** 2; return [Math.sqrt(s), j]; }).sort((p, q) => q[0] - p[0]);
  const U = cm(m, full ? m : n), W = cm(n, n), s = new Float64Array(n), tiny = (n ? o[0][0] : 0) * m * EPS, ok = new Array(U.c).fill(false);
  o.forEach(([v, j], k) => { s[k] = v * sc; W.re.set(V.re.subarray(j * n, j * n + n), k * n); W.im.set(V.im.subarray(j * n, j * n + n), k * n); if (v > tiny) { ok[k] = true; for (let i = 0; i < m; i++) { U.re[i + k * m] = B.re[i + j * m] / v; U.im[i + k * m] = B.im[i + j * m] / v; } } });
  complete(U, ok); return { U, s, V: W };
}

/* ---------- QR with column pivoting, LU, Cholesky ---------- */
export function cqrp(A) {
  const m = A.r, n = A.c, R = copy(A), Q = eye(m), perm = Array.from({ length: n }, (_, j) => j);
  for (let k = 0; k < Math.min(m, n); k++) {
    let b = k, bn = -1; for (let j = k; j < n; j++) { let t = 0; for (let i = k; i < m; i++) t += R.re[i + j * m] ** 2 + R.im[i + j * m] ** 2; if (t > bn * (1 + 1e-14)) { bn = t; b = j; } }
    if (b !== k) { for (const a of [R.re, R.im]) for (let i = 0; i < m; i++) { const t = a[i + k * m]; a[i + k * m] = a[i + b * m]; a[i + b * m] = t; } const t = perm[k]; perm[k] = perm[b]; perm[b] = t; }
    if (k < m - 1) reflect(R, Q, k, k, k, null);
  }
  for (let j = 0; j < n; j++) for (let i = j + 1; i < m; i++) R.re[i + j * m] = R.im[i + j * m] = 0; return { Q, R, perm };
}
/** the reflector that clears column `col` of H below row `row`: H ← P H (columns from j0), Q ← Q P, and H ← H P when two-sided */
function reflect(H, Q, row, col, j0, both) {
  const m = H.r, vr = new Float64Array(m), vi = new Float64Array(m); let s = 0, below = 0; for (let i = row; i < m; i++) { vr[i] = H.re[i + col * m]; vi[i] = H.im[i + col * m]; const t = vr[i] ** 2 + vi[i] ** 2; s += t; if (i > row) below += t; } if (!below) return;
  s = Math.sqrt(s); const a = Math.hypot(vr[row], vi[row]), cr = a ? vr[row] / a : 1, ci = a ? vi[row] / a : 0; vr[row] += s * cr; vi[row] += s * ci; const b = 1 / (s * (s + a));
  for (let j = j0; j < H.c; j++) { let x = 0, y = 0; const q = j * m; for (let i = row; i < m; i++) { x += vr[i] * H.re[q + i] + vi[i] * H.im[q + i]; y += vr[i] * H.im[q + i] - vi[i] * H.re[q + i]; } x *= b; y *= b; for (let i = row; i < m; i++) { H.re[q + i] -= x * vr[i] - y * vi[i]; H.im[q + i] -= x * vi[i] + y * vr[i]; } }
  for (const M of both ? [H, Q] : [Q]) { const r = M.r; for (let i = 0; i < r; i++) { let x = 0, y = 0; for (let l = row; l < m; l++) { const u = M.re[i + l * r], v = M.im[i + l * r]; x += u * vr[l] - v * vi[l]; y += u * vi[l] + v * vr[l]; } x *= b; y *= b; for (let l = row; l < m; l++) { M.re[i + l * r] -= x * vr[l] + y * vi[l]; M.im[i + l * r] -= y * vr[l] - x * vi[l]; } } }
}
export function clu(A) {
  const m = A.r, n = A.c, k0 = Math.min(m, n), W = copy(A), piv = Array.from({ length: m }, (_, i) => i);
  for (let k = 0; k < k0; k++) {
    let p = k, b = -1; for (let i = k; i < m; i++) { const t = Math.hypot(W.re[i + k * m], W.im[i + k * m]); if (t > b) { b = t; p = i; } } if (p !== k) { for (const a of [W.re, W.im]) for (let j = 0; j < n; j++) { const t = a[k + j * m]; a[k + j * m] = a[p + j * m]; a[p + j * m] = t; } const t = piv[k]; piv[k] = piv[p]; piv[p] = t; } if (!b) continue;
    for (let i = k + 1; i < m; i++) { const [x, y] = cdiv(W.re[i + k * m], W.im[i + k * m], W.re[k + k * m], W.im[k + k * m]); W.re[i + k * m] = x; W.im[i + k * m] = y; for (let j = k + 1; j < n; j++) { const u = W.re[k + j * m], v = W.im[k + j * m]; W.re[i + j * m] -= x * u - y * v; W.im[i + j * m] -= x * v + y * u; } }
  }
  const L = cm(m, k0), U = cm(k0, n); for (let j = 0; j < k0; j++) { L.re[j + j * m] = 1; for (let i = j + 1; i < m; i++) { L.re[i + j * m] = W.re[i + j * m]; L.im[i + j * m] = W.im[i + j * m]; } } for (let j = 0; j < n; j++) for (let i = 0; i <= Math.min(j, k0 - 1); i++) { U.re[i + j * k0] = W.re[i + j * m]; U.im[i + j * k0] = W.im[i + j * m]; } return { L, U, piv };
}
/** A = RᴴR from the upper triangle; p = 0, or the order at which A stopped being positive definite (R is then (p−1)×(p−1)) */
export function cchol(A) {
  const n = A.r, R = cm(n, n);
  for (let j = 0; j < n; j++) {
    for (let i = 0; i <= j; i++) { let x = A.re[i + j * n], y = A.im[i + j * n]; for (let k = 0; k < i; k++) { const a = R.re[k + i * n], b = -R.im[k + i * n], u = R.re[k + j * n], v = R.im[k + j * n]; x -= a * u - b * v; y -= a * v + b * u; } if (i < j) { const d = R.re[i + i * n]; R.re[i + j * n] = x / d; R.im[i + j * n] = y / d; } else { if (!(x > 0) || Math.abs(y) > 1e-13 * Math.abs(A.re[j + j * n])) return { R: sub(R, j), p: j + 1 }; R.re[j + j * n] = Math.sqrt(x); } }
  }
  return { R, p: 0 };
}
function sub(A, k) { const R = cm(k, k); for (let j = 0; j < k; j++) for (let i = 0; i < k; i++) { R.re[i + j * k] = A.re[i + j * A.r]; R.im[i + j * k] = A.im[i + j * A.r]; } return R; }

/* ---------- Hessenberg and Schur forms ---------- */
/** A = P H Pᴴ */
export function hess(A) { const n = A.r, H = copy(A), P = eye(n); for (let k = 0; k < n - 2; k++) { reflect(H, P, k + 1, k, k, true); for (let i = k + 2; i < n; i++) H.re[i + k * n] = H.im[i + k * n] = 0; } return { P, H }; }
/** A = U T Uᴴ with T upper triangular */
export function cschur(A) {
  const n = A.r, { P: U, H: T } = hess(A), R = T.re, I = T.im;
  let hi = n - 1, it = 0; const abs1 = k => Math.abs(R[k]) + Math.abs(I[k]); let nrm = 0; for (let k = 0; k < n * n; k++) nrm = Math.max(nrm, abs1(k)); if (!Number.isFinite(nrm)) throw new MError('Input matrix contains NaN or Inf.');
  while (hi > 0) {
    let l = hi; for (; l > 0; l--) { const s = abs1((l - 1) * (n + 1)) + abs1(l * (n + 1)), k = l + (l - 1) * n; if (abs1(k) <= EPS * (s || nrm)) { R[k] = I[k] = 0; break; } }
    if (l === hi) { hi--; it = 0; continue; } if (++it > 300) throw new MError('eig: the QR iteration did not converge.');
    const a = (hi - 1) * (n + 1), b = hi - 1 + hi * n, c = hi + (hi - 1) * n, d = hi * (n + 1); let mr = R[d], mi = I[d];
    if (it % 10 === 0) { mr += Math.abs(R[c]) + Math.abs(I[c]); } else { const hr = (R[a] - R[d]) / 2, h2 = (I[a] - I[d]) / 2, br = R[b] * R[c] - I[b] * I[c], bi = R[b] * I[c] + I[b] * R[c], [qr, qi] = csqrt(hr * hr - h2 * h2 + br, 2 * hr * h2 + bi), sg = hr * qr + h2 * qi >= 0 ? 1 : -1, er = hr + sg * qr, ei = h2 + sg * qi; if (er || ei) { const [x, y] = cdiv(br, bi, er, ei); mr -= x; mi -= y; } }
    let xr = R[l * (n + 1)] - mr, xi = I[l * (n + 1)] - mi, yr = R[l + 1 + l * n], yi = I[l + 1 + l * n];
    for (let k = l; k < hi; k++) {
      const na = Math.hypot(xr, xi), r = Math.hypot(na, yr, yi); let cs = 1, sr = 0, si = 0; if (r) { if (na) { cs = na / r; const u = xr / na, v = xi / na; sr = (u * yr + v * yi) / r; si = (v * yr - u * yi) / r; } else { cs = 0; sr = yr / r; si = -yi / r; } }          // [c s; −s̄ c] (x, y)ᵀ = (·, 0)ᵀ
      for (let j = Math.max(l, k - 1); j < n; j++) { const p = k + j * n, q = p + 1, ar = R[p], ai = I[p], br = R[q], bi = I[q]; R[p] = cs * ar + sr * br - si * bi; I[p] = cs * ai + sr * bi + si * br; R[q] = cs * br - sr * ar - si * ai; I[q] = cs * bi - sr * ai + si * ar; }
      for (const [M, top] of [[T, Math.min(hi, k + 2)], [U, n - 1]]) { const p = k * n, q = p + n, a1 = M.re, a2 = M.im; for (let i = 0; i <= top; i++) { const ar = a1[p + i], ai = a2[p + i], br = a1[q + i], bi = a2[q + i]; a1[p + i] = cs * ar + sr * br + si * bi; a2[p + i] = cs * ai + sr * bi - si * br; a1[q + i] = cs * br - sr * ar + si * ai; a2[q + i] = cs * bi - sr * ai - si * ar; } }
      if (k > l) R[k + 1 + (k - 1) * n] = I[k + 1 + (k - 1) * n] = 0; if (k < hi - 1) { xr = R[k + 1 + k * n]; xi = I[k + 1 + k * n]; yr = R[k + 2 + k * n]; yi = I[k + 2 + k * n]; }
    }
  }
  for (let j = 0; j < n; j++) for (let i = j + 1; i < n; i++) R[i + j * n] = I[i + j * n] = 0; return { U, T };
}
/** eigenvectors from the Schur form, as columns of length 1 whose largest element is real */
export function schurVectors({ U, T }) {
  const n = T.r, X = cm(n, n); let nrm = 0; for (let k = 0; k < n * n; k++) nrm = Math.max(nrm, Math.hypot(T.re[k], T.im[k])); const small = Math.max(EPS * nrm, 1e-300);
  for (let k = 0; k < n; k++) {
    const K = k * n; X.re[k + K] = 1; const wr = T.re[k + K], wi = T.im[k + K];
    for (let i = k - 1; i >= 0; i--) { let x = 0, y = 0; for (let j = i + 1; j <= k; j++) { const a = T.re[i + j * n], b = T.im[i + j * n], u = X.re[j + K], v = X.im[j + K]; x -= a * u - b * v; y -= a * v + b * u; } let dr = T.re[i + i * n] - wr, di = T.im[i + i * n] - wi; if (Math.hypot(dr, di) < small) { dr = small; di = 0; } const [p, q] = cdiv(x, y, dr, di); X.re[i + K] = p; X.im[i + K] = q; const g = Math.max(Math.abs(p), Math.abs(q)); if (g > 1e100) for (let j = i; j <= k; j++) { X.re[j + K] /= g; X.im[j + K] /= g; } }
  }
  return unitColumns(mul(U, X));
}
export function unitColumns(V) {
  const n = V.r; for (let j = 0; j < V.c; j++) { let s = 0, b = -1, at = 0, big = 0; const q = j * n; for (let i = 0; i < n; i++) big = Math.max(big, Math.abs(V.re[q + i]), Math.abs(V.im[q + i])); if (!big) continue; for (let i = 0; i < n; i++) { V.re[q + i] /= big; V.im[q + i] /= big; const t = V.re[q + i] ** 2 + V.im[q + i] ** 2; s += t; if (t > b * (1 + 1e-12)) { b = t; at = i; } } s = Math.sqrt(s); const h = Math.sqrt(b), cplx = V.im.subarray(q, q + n).some(x => x), c = cplx ? V.re[q + at] / h : 1, d = cplx ? -V.im[q + at] / h : 0; for (let i = 0; i < n; i++) { const x = V.re[q + i], y = V.im[q + i]; V.re[q + i] = (x * c - y * d) / s; V.im[q + i] = (x * d + y * c) / s; } if (cplx) V.im[q + at] = 0; } return V;
}
/** Parlett–Reinsch scaling by powers of 2: D⁻¹ A D, and the diagonal of D */
export function balanced(A) {
  const n = A.r, B = copy(A), d = new Float64Array(n).fill(1), a1 = k => Math.abs(B.re[k]) + Math.abs(B.im[k]);
  for (let done = false, sweep = 0; !done && sweep < 100; sweep++) { done = true; for (let i = 0; i < n; i++) { let c = 0, r = 0; for (let j = 0; j < n; j++) if (j !== i) { c += a1(j + i * n); r += a1(i + j * n); } if (!c || !r) continue; const s = c + r; let f = 1; while (c < r / 2) { f *= 2; c *= 4; } while (c >= r * 2) { f /= 2; c /= 4; } if ((c + r) / f < 0.95 * s) { done = false; d[i] *= f; for (let j = 0; j < n; j++) { B.re[i + j * n] /= f; B.im[i + j * n] /= f; } for (let j = 0; j < n; j++) { B.re[j + i * n] *= f; B.im[j + i * n] *= f; } } } }
  return { B, d };
}
/** eigenvalues { wr, wi } and eigenvectors V of any complex matrix */
export function ceig(A) {
  const n = A.r; if (isHermitian(A, 1e-14)) { const S = cschur(A), V = unitColumns(S.U), wr = Float64Array.from({ length: n }, (_, i) => S.T.re[i * (n + 1)]); return { wr, wi: new Float64Array(n), V, hermitian: true }; }
  const { B, d } = balanced(A), S = cschur(B), V = schurVectors(S); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { V.re[i + j * n] *= d[i]; V.im[i + j * n] *= d[i]; }
  return { wr: Float64Array.from({ length: n }, (_, i) => S.T.re[i * (n + 1)]), wi: Float64Array.from({ length: n }, (_, i) => S.T.im[i * (n + 1)]), V: unitColumns(V) };
}

/* ---------- the real Schur form (orthes, hqr2) ---------- */
/** A = U T Uᵀ for a real A given as rows; T quasi-triangular. With vectors: the eigenvectors too, as a complex matrix. */
export function rschur(a0, vectors = false) {
  const nn = a0.length, H = a0.map(r => r.slice()), V = a0.map((_, i) => a0.map((_, j) => +(i === j))), d = new Float64Array(nn), e = new Float64Array(nn);
  for (let m = 1; m < nn - 1; m++) {
    let sc = 0; for (let i = m; i < nn; i++) sc += Math.abs(H[i][m - 1]); let low = 0; for (let i = m + 1; i < nn; i++) low += Math.abs(H[i][m - 1]); if (!low) continue;
    const o = new Float64Array(nn); let h = 0; for (let i = nn - 1; i >= m; i--) { o[i] = H[i][m - 1] / sc; h += o[i] * o[i]; } const g = o[m] > 0 ? -Math.sqrt(h) : Math.sqrt(h); h -= o[m] * g; o[m] -= g;
    for (let j = m; j < nn; j++) { let f = 0; for (let i = m; i < nn; i++) f += o[i] * H[i][j]; f /= h; for (let i = m; i < nn; i++) H[i][j] -= f * o[i]; }
    for (const M of [H, V]) for (let i = 0; i < nn; i++) { let f = 0; for (let j = m; j < nn; j++) f += o[j] * M[i][j]; f /= h; for (let j = m; j < nn; j++) M[i][j] -= f * o[j]; }
    H[m][m - 1] = sc * g; for (let i = m + 1; i < nn; i++) H[i][m - 1] = 0;
  }
  let norm = 0; for (let i = 0; i < nn; i++) for (let j = Math.max(i - 1, 0); j < nn; j++) norm += Math.abs(H[i][j]); if (!Number.isFinite(norm)) throw new MError('Input matrix contains NaN or Inf.');
  let n = nn - 1, ex = 0, p = 0, q = 0, r = 0, s = 0, z = 0, w, x, y, iter = 0;
  while (n >= 0) {
    let l = n; while (l > 0) { s = Math.abs(H[l - 1][l - 1]) + Math.abs(H[l][l]); if (s === 0) s = norm; if (Math.abs(H[l][l - 1]) <= EPS * s) break; l--; }
    if (l === n) { H[n][n] += ex; d[n] = H[n][n]; e[n] = 0; if (n > 0) H[n][n - 1] = 0; n--; iter = 0; continue; }
    if (l === n - 1) {
      w = H[n][n - 1] * H[n - 1][n]; p = (H[n - 1][n - 1] - H[n][n]) / 2; q = p * p + w; z = Math.sqrt(Math.abs(q)); H[n][n] += ex; H[n - 1][n - 1] += ex; x = H[n][n]; if (n > 1) H[n - 1][n - 2] = 0;
      const turn = (P, Q) => { for (let j = n - 1; j < nn; j++) { const t = H[n - 1][j]; H[n - 1][j] = Q * t + P * H[n][j]; H[n][j] = Q * H[n][j] - P * t; } for (let i = 0; i <= n; i++) { const t = H[i][n - 1]; H[i][n - 1] = Q * t + P * H[i][n]; H[i][n] = Q * H[i][n] - P * t; } for (let i = 0; i < nn; i++) { const t = V[i][n - 1]; V[i][n - 1] = Q * t + P * V[i][n]; V[i][n] = Q * V[i][n] - P * t; } };
      if (q >= 0) { z = p >= 0 ? p + z : p - z; d[n - 1] = x + z; d[n] = z !== 0 ? x - w / z : d[n - 1]; e[n - 1] = e[n] = 0; x = H[n][n - 1]; s = Math.abs(x) + Math.abs(z); p = x / s; q = z / s; r = Math.hypot(p, q); turn(p / r, q / r); H[n][n - 1] = 0; }
      else { // LAPACK's standard form of a complex pair: equal diagonal elements
        const th = 0.5 * Math.atan2(H[n - 1][n - 1] - H[n][n], H[n - 1][n] + H[n][n - 1]); turn(-Math.sin(th), Math.cos(th)); const m = (H[n - 1][n - 1] + H[n][n]) / 2; H[n - 1][n - 1] = H[n][n] = m; const im = Math.sqrt(Math.abs(H[n - 1][n])) * Math.sqrt(Math.abs(H[n][n - 1])); d[n - 1] = d[n] = m; e[n - 1] = im; e[n] = -im; }
      n -= 2; iter = 0; continue;
    }
    x = H[n][n]; y = H[n - 1][n - 1]; w = H[n][n - 1] * H[n - 1][n];
    if (iter === 10 || iter === 20) { ex += x; for (let i = 0; i <= n; i++) H[i][i] -= x; s = Math.abs(H[n][n - 1]) + Math.abs(H[n - 1][n - 2]); x = y = 0.75 * s; w = -0.4375 * s * s; } if (iter === 30) { s = (y - x) / 2; s = s * s + w; if (s > 0) { s = y < x ? -Math.sqrt(s) : Math.sqrt(s); s = x - w / ((y - x) / 2 + s); for (let i = 0; i <= n; i++) H[i][i] -= s; ex += s; x = y = w = 0.964; } } if (++iter > 300) throw new MError('eig: the QR iteration did not converge.');
    let m = n - 2; for (; m >= l; m--) { z = H[m][m]; r = x - z; s = y - z; p = (r * s - w) / H[m + 1][m] + H[m][m + 1]; q = H[m + 1][m + 1] - z - r - s; r = H[m + 2][m + 1]; s = Math.abs(p) + Math.abs(q) + Math.abs(r); p /= s; q /= s; r /= s; if (m === l || Math.abs(H[m][m - 1]) * (Math.abs(q) + Math.abs(r)) < EPS * Math.abs(p) * (Math.abs(H[m - 1][m - 1]) + Math.abs(z) + Math.abs(H[m + 1][m + 1]))) break; }
    for (let i = m + 2; i <= n; i++) { H[i][i - 2] = 0; if (i > m + 2) H[i][i - 3] = 0; }
    for (let k = m; k <= n - 1; k++) {
      const more = k !== n - 1; if (k !== m) { p = H[k][k - 1]; q = H[k + 1][k - 1]; r = more ? H[k + 2][k - 1] : 0; x = Math.abs(p) + Math.abs(q) + Math.abs(r); if (x !== 0) { p /= x; q /= x; r /= x; } } if (x === 0) break;
      s = Math.sqrt(p * p + q * q + r * r); if (p < 0) s = -s; if (s === 0) continue; if (k !== m) H[k][k - 1] = -s * x; else if (l !== m) H[k][k - 1] = -H[k][k - 1]; p += s; x = p / s; y = q / s; z = r / s; q /= p; r /= p;
      for (let j = k; j < nn; j++) { p = H[k][j] + q * H[k + 1][j]; if (more) { p += r * H[k + 2][j]; H[k + 2][j] -= p * z; } H[k][j] -= p * x; H[k + 1][j] -= p * y; }
      for (let i = 0; i <= Math.min(n, k + 3); i++) { p = x * H[i][k] + y * H[i][k + 1]; if (more) { p += z * H[i][k + 2]; H[i][k + 2] -= p * r; } H[i][k] -= p; H[i][k + 1] -= p * q; }
      for (let i = 0; i < nn; i++) { p = x * V[i][k] + y * V[i][k + 1]; if (more) { p += z * V[i][k + 2]; V[i][k + 2] -= p * r; } V[i][k] -= p; V[i][k + 1] -= p * q; }
    }
  }
  for (let j = 0; j < nn; j++) for (let i = j + 1; i < nn; i++) if (i > j + 1 || !e[j] || e[j] < 0) H[i][j] = 0;
  if (!vectors) return { U: V, T: H, wr: d, wi: e };
  // back-substitution in the quasi-triangular T; a complex pair is solved once, in complex arithmetic
  const X = cm(nn, nn), small = Math.max(EPS * norm, 1e-300);
  for (let k = 0; k < nn; k++) {
    if (e[k] < 0) continue; const K = k * nn, wr = d[k], wi = e[k], xr = new Float64Array(nn), xi = new Float64Array(nn); let top = k;
    if (wi > 0) { xr[k] = 1; const [a, b] = cdiv(wr - H[k][k], wi, H[k][k + 1], 0); xr[k + 1] = a; xi[k + 1] = b; top = k + 1; } else xr[k] = 1;
    for (let i = k - 1; i >= 0; i--) {
      const rhs = t => { let u = 0, v = 0; for (let j = i + 1; j <= top; j++) { u -= H[t][j] * xr[j]; v -= H[t][j] * xi[j]; } return [u, v]; }, [u, v] = rhs(i);
      if (e[i] < 0) { const [f, g] = rhs(i - 1), a = H[i - 1][i - 1] - wr, b = H[i - 1][i], c = H[i][i - 1], h = H[i][i] - wr; let dr = a * h - wi * wi - b * c, di = -wi * (a + h); if (Math.hypot(dr, di) < small * small) { dr = small * small; di = 0; } const n1 = [h * f + wi * g - b * u, h * g - wi * f - b * v], n2 = [a * u + wi * v - c * f, a * v - wi * u - c * g]; [xr[i - 1], xi[i - 1]] = cdiv(...n1, dr, di); [xr[i], xi[i]] = cdiv(...n2, dr, di); i--; }
      else { let dr = H[i][i] - wr, di = -wi; if (Math.hypot(dr, di) < small) { dr = small; di = 0; } [xr[i], xi[i]] = cdiv(u, v, dr, di); }
      let g = 0; for (let j = i; j <= top; j++) g = Math.max(g, Math.abs(xr[j]), Math.abs(xi[j])); if (g > 1e100) for (let j = i; j <= top; j++) { xr[j] /= g; xi[j] /= g; }
    }
    for (let i = 0; i < nn; i++) { let u = 0, v = 0; for (let j = 0; j <= top; j++) { u += V[i][j] * xr[j]; v += V[i][j] * xi[j]; } X.re[i + K] = u; X.im[i + K] = v; if (wi > 0) { X.re[i + K + nn] = u; X.im[i + K + nn] = -v; } }
  }
  return { U: V, T: H, wr: d, wi: e, V: X };
}
/** eigenvalues and eigenvectors of a real, nonsymmetric matrix */
export function reig(a) {
  const n = a.length, M = cm(n, n); a.forEach((r, i) => r.forEach((x, j) => { M.re[i + j * n] = x; })); const { B, d } = balanced(M), S = rschur(a.map((_, i) => a.map((_, j) => B.re[i + j * n])), true);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { S.V.re[i + j * n] *= d[i]; S.V.im[i + j * n] *= d[i]; } unitColumns(S.V); for (let j = 0; j + 1 < n; j++) if (S.wi[j] > 0) for (let i = 0; i < n; i++) { S.V.re[i + (j + 1) * n] = S.V.re[i + j * n]; S.V.im[i + (j + 1) * n] = -S.V.im[i + j * n]; }
  return { wr: S.wr, wi: S.wi, V: S.V };
}

/* ---------- functions of a matrix ---------- */
function triSqrt(T) {
  const n = T.r, R = cm(n, n); let sing = false; for (let j = 0; j < n; j++) { const [a, b] = csqrt(T.re[j + j * n], T.im[j + j * n]); R.re[j + j * n] = a; R.im[j + j * n] = b; if (!a && !b) sing = true; for (let i = j - 1; i >= 0; i--) { let x = T.re[i + j * n], y = T.im[i + j * n]; for (let k = i + 1; k < j; k++) { const u = R.re[i + k * n], v = R.im[i + k * n], p = R.re[k + j * n], q = R.im[k + j * n]; x -= u * p - v * q; y -= u * q + v * p; } const dr = R.re[i + i * n] + a, di = R.im[i + i * n] + b; if (!dr && !di) { if (x || y) { x = Infinity; y = 0; } } else [x, y] = cdiv(x, y, dr, di); R.re[i + j * n] = x; R.im[i + j * n] = y; } } R.singular = sing; return R;
}
const back = (U, F) => mul(mul(U, F), herm(U));
export function csqrtm(A) { const S = cschur(A), R = triSqrt(S.T); return Object.assign(back(S.U, R), { singular: R.singular }); }
/** solve T X = B, T upper triangular */
function triSolve(T, B) { const n = T.r, X = copy(B); for (let j = 0; j < X.c; j++) for (let i = n - 1; i >= 0; i--) { let x = X.re[i + j * n], y = X.im[i + j * n]; for (let k = i + 1; k < n; k++) { const u = T.re[i + k * n], v = T.im[i + k * n], p = X.re[k + j * n], q = X.im[k + j * n]; x -= u * p - v * q; y -= u * q + v * p; } [X.re[i + j * n], X.im[i + j * n]] = cdiv(x, y, T.re[i + i * n], T.im[i + i * n]); } return X; }
const GL = (() => { const n = 10, o = []; for (let i = 0; i < n; i++) { let x = Math.cos(Math.PI * (i + 0.75) / (n + 0.5)), dp; for (let k = 0; k < 50; k++) { let a = 1, b = x; for (let j = 2; j <= n; j++) { const t = ((2 * j - 1) * x * b - (j - 1) * a) / j; a = b; b = t; } dp = n * (x * b - a) / (x * x - 1); const dx = b / dp; x -= dx; if (Math.abs(dx) < 1e-16) break; } o.push([(1 + x) / 2, 1 / ((1 - x * x) * dp * dp)]); } return o; })();
/** log A = 2ᵏ log A^(1/2ᵏ); log(I + X) by ten-point Gauss–Legendre quadrature of ∫ X (I + tX)⁻¹ dt, a diagonal Padé approximant */
export function clogm(A) {
  const S = cschur(A), n = A.r, T0 = S.T; for (let i = 0; i < n; i++) if (Math.hypot(T0.re[i * (n + 1)], T0.im[i * (n + 1)]) === 0) return { singular: true }; let T = T0, k = 0;
  const dist = () => { let m = 0; for (let j = 0; j < n; j++) { let s = 0; for (let i = 0; i <= j; i++) s += Math.hypot(T.re[i + j * n] - (i === j ? 1 : 0), T.im[i + j * n]); m = Math.max(m, s); } return m; }; while (dist() > 0.25 && k < 100) { T = triSqrt(T); k++; }
  const X = copy(T), L = cm(n, n); for (let i = 0; i < n; i++) X.re[i * (n + 1)] -= 1; for (const [t, w] of GL) { const M = copy(X); for (let q = 0; q < n * n; q++) { M.re[q] *= t; M.im[q] *= t; } for (let i = 0; i < n; i++) M.re[i * (n + 1)] += 1; const Y = triSolve(M, X); for (let q = 0; q < n * n; q++) { L.re[q] += w * Y.re[q]; L.im[q] += w * Y.im[q]; } }
  const f = 2 ** k; for (let q = 0; q < n * n; q++) { L.re[q] *= f; L.im[q] *= f; } for (let i = 0; i < n; i++) { const p = i * (n + 1); L.re[p] = Math.log(Math.hypot(T0.re[p], T0.im[p])); L.im[p] = Math.atan2(T0.im[p], T0.re[p]); }          // exact logarithms on the diagonal
  return back(S.U, L);
}
