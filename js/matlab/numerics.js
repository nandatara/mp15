// Phase 11c numerics for the MATLAB tab: sparse-style helpers, pcg/ichol, the full SVD, ODE solvers with odeset
// (ode45, ode23, ode23s/ode15s), fft and filters, smoothing, statistics functions and reading data files.
// installNumerics(B, G) adds them to the built-in table; G gives the figure helpers from builtins.js.
import { Mat, Struct, MError, num, bool, str, rowVec, colVec, isStr, toStr, dropIm, Handle } from './value.js';
import * as O from './ops.js';

const N = (v, name) => { if (!v || v.type !== 'num') throw new MError(`${name}: expected a numeric argument.`); return v; };
const S = (v, name) => { const x = N(v, name); if (!x.n) throw new MError(`${name}: expected a value.`); return x.re[0]; };
const isStruct = v => v && v.type === 'struct';
const yieldUI = () => new Promise(r => setTimeout(r, 0));
const sameShape = (A, data) => { const R = new Mat(A.r, A.c); R.re.set(data); return R; };
function nameValue(args, from) {           // trailing 'Name', value pairs → Map(lowercase name → value)
  const m = new Map();
  for (let k = from; k + 1 < args.length; k += 2) if (isStr(args[k])) m.set(toStr(args[k]).toLowerCase(), args[k + 1]);
  return m;
}
function colsOf(A) {                        // a vector is one column; a matrix gives its columns
  if (A.r === 1 || A.c === 1) return [Float64Array.from(A.re)];
  const out = []; for (let j = 0; j < A.c; j++) out.push(A.re.slice(j * A.r, (j + 1) * A.r)); return out;
}
function fromCols(A, cols) {                // put columns back in A's shape (a row stays a row)
  if (A.r === 1) return rowVec(Array.from(cols[0]));
  const r = cols[0].length, R = new Mat(r, cols.length); cols.forEach((c, j) => R.re.set(c, j * r)); return R;
}

/* ================= linear algebra ================= */

/** one-sided Jacobi SVD of an m×n matrix (column-major data). Returns { U (m×k), s (k), V (n×k) } with k = min(m,n),
 *  singular values in decreasing order. Accurate for small singular values, unlike eig(A'A). */
export function svdJacobi(A) {
  let m = A.r, n = A.c, a = Float64Array.from(A.re), tr = false;
  if (m < n) { const t = new Float64Array(m * n); for (let i = 0; i < m; i++) for (let j = 0; j < n; j++) t[j + i * n] = a[i + j * m]; a = t; [m, n] = [n, m]; tr = true; }
  const v = new Float64Array(n * n); for (let i = 0; i < n; i++) v[i + i * n] = 1;
  const eps = 2.22e-16;
  for (let sweep = 0; sweep < 60; sweep++) {
    let rotated = false;
    for (let p = 0; p < n - 1; p++) for (let q = p + 1; q < n; q++) {
      let alpha = 0, beta = 0, gamma = 0; const P = p * m, Q = q * m;
      for (let i = 0; i < m; i++) { const x = a[P + i], y = a[Q + i]; alpha += x * x; beta += y * y; gamma += x * y; }
      if (!gamma || Math.abs(gamma) <= eps * Math.sqrt(alpha * beta)) continue;
      rotated = true;
      const zeta = (beta - alpha) / (2 * gamma), t = (zeta >= 0 ? 1 : -1) / (Math.abs(zeta) + Math.sqrt(1 + zeta * zeta));
      const c = 1 / Math.sqrt(1 + t * t), s = c * t;
      for (let i = 0; i < m; i++) { const x = a[P + i], y = a[Q + i]; a[P + i] = c * x - s * y; a[Q + i] = s * x + c * y; }
      const Pv = p * n, Qv = q * n;
      for (let i = 0; i < n; i++) { const x = v[Pv + i], y = v[Qv + i]; v[Pv + i] = c * x - s * y; v[Qv + i] = s * x + c * y; }
    }
    if (!rotated) break;
  }
  const sv = []; for (let j = 0; j < n; j++) { let s = 0; for (let i = 0; i < m; i++) s += a[i + j * m] ** 2; sv.push([Math.sqrt(s), j]); }
  sv.sort((x, y) => y[0] - x[0]);
  const U = new Float64Array(m * n), V = new Float64Array(n * n), s = new Float64Array(n);
  const tiny = (sv.length ? sv[0][0] : 0) * Math.max(m, n) * eps;
  sv.forEach(([sig, j], k) => {
    s[k] = sig;
    for (let i = 0; i < n; i++) V[i + k * n] = v[i + j * n];
    if (sig > tiny) for (let i = 0; i < m; i++) U[i + k * m] = a[i + j * m] / sig;
  });
  completeBasis(U, m, n, sv.map(([sig]) => sig > tiny));
  return tr ? { U: V, s, V: U, m: n, n: m, k: n } : { U, s, V, m, n, k: n };
}
/** fill the columns not marked ok (and nothing else) with orthonormal vectors: Gram–Schmidt on e_1, e_2, … */
function completeBasis(U, m, k, ok) {
  let e = 0;
  for (let j = 0; j < k; j++) {
    if (ok[j]) continue;
    for (; e < m; e++) {
      const w = new Float64Array(m); w[e] = 1;
      for (let pass = 0; pass < 2; pass++) for (let c = 0; c < k; c++) { if (c === j || (!ok[c] && c > j)) continue; let d = 0; for (let i = 0; i < m; i++) d += U[i + c * m] * w[i]; for (let i = 0; i < m; i++) w[i] -= d * U[i + c * m]; }
      let nn = 0; for (let i = 0; i < m; i++) nn += w[i] * w[i]; nn = Math.sqrt(nn);
      if (nn > 1e-8) { for (let i = 0; i < m; i++) U[i + j * m] = w[i] / nn; e++; break; }
    }
    ok[j] = true;
  }
}
export function svdValues(A) { if (!A.n) return []; return Array.from(svdJacobi(A).s); }

/** compressed rows of a (dense-stored) matrix */
function csr(A) {
  const n = A.r, ptr = new Int32Array(n + 1), idx = [], val = [];
  for (let i = 0; i < n; i++) { for (let j = 0; j < A.c; j++) { const x = A.re[i + j * A.r]; if (x !== 0) { idx.push(j); val.push(x); } } ptr[i + 1] = idx.length; }
  return { n, ptr, idx: Int32Array.from(idx), val: Float64Array.from(val) };
}
const spmv = (M, x, y) => { for (let i = 0; i < M.n; i++) { let s = 0; for (let k = M.ptr[i]; k < M.ptr[i + 1]; k++) s += M.val[k] * x[M.idx[k]]; y[i] = s; } return y; };
/** a function z = M\r for a preconditioner given as a matrix: diagonal, lower or upper triangular, or general */
function precSolver(M) {
  const n = M.r; let lower = true, upper = true;
  for (let j = 0; j < n && (lower || upper); j++) for (let i = 0; i < n; i++) { if (M.re[i + j * n] === 0) continue; if (i < j) lower = false; if (i > j) upper = false; }
  const C = csr(M), d = new Float64Array(n); for (let i = 0; i < n; i++) d[i] = M.re[i + i * n];
  if (lower && upper) return r => r.map((x, i) => x / d[i]);
  if (lower) return r => { const z = new Float64Array(n); for (let i = 0; i < n; i++) { let s = r[i]; for (let k = C.ptr[i]; k < C.ptr[i + 1]; k++) { const j = C.idx[k]; if (j < i) s -= C.val[k] * z[j]; } z[i] = s / d[i]; } return z; };
  if (upper) return r => { const z = new Float64Array(n); for (let i = n - 1; i >= 0; i--) { let s = r[i]; for (let k = C.ptr[i]; k < C.ptr[i + 1]; k++) { const j = C.idx[k]; if (j > i) s -= C.val[k] * z[j]; } z[i] = s / d[i]; } return z; };
  return r => Float64Array.from(O.mldivide(M, colVec(Array.from(r))).re);
}

/* ================= signal processing ================= */

const TWC = new Map();
/** exp(-2πik/n) for k < n/2, with exact values at the multiples of π/4 */
function twiddles(n) {
  if (TWC.has(n)) return TWC.get(n);
  const c = new Float64Array(n / 2 || 1), s = new Float64Array(n / 2 || 1);
  for (let k = 0; k < n / 2; k++) {
    const q = 8 * k / n;
    if (Number.isInteger(q)) { const t = [[1, 0], [Math.SQRT1_2, -Math.SQRT1_2], [0, -1], [-Math.SQRT1_2, -Math.SQRT1_2]][q]; c[k] = t[0]; s[k] = t[1]; }
    else { c[k] = Math.cos(2 * Math.PI * k / n); s[k] = -Math.sin(2 * Math.PI * k / n); }
  }
  if (TWC.size > 40) TWC.clear(); TWC.set(n, { c, s }); return { c, s };
}
/** in-place radix-2 FFT of (re, im), length a power of 2; inverse when inv */
function fft2(re, im, inv) {
  const n = re.length, TW = twiddles(n);
  for (let i = 1, j = 0; i < n; i++) { let bit = n >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; } }
  for (let len = 2; len <= n; len <<= 1) {
    const half = len / 2, step = n / len;
    for (let i = 0; i < n; i += len) {
      for (let k = 0; k < half; k++) {
        const cr = TW.c[k * step], ci = inv ? -TW.s[k * step] : TW.s[k * step];
        const a = i + k, b = a + half, xr = re[b] * cr - im[b] * ci, xi = re[b] * ci + im[b] * cr;
        re[b] = re[a] - xr; im[b] = im[a] - xi; re[a] += xr; im[a] += xi;
      }
    }
  }
}
/** DFT of any length (Bluestein's chirp-z for lengths that are not powers of 2); unscaled */
export function dft(re, im, inv) {
  const n = re.length; if (n <= 1) return [Float64Array.from(re), Float64Array.from(im)];
  if (!(n & (n - 1))) { const r = Float64Array.from(re), i = Float64Array.from(im); fft2(r, i, inv); return [r, i]; }
  let m = 1; while (m < 2 * n - 1) m <<= 1;
  const s = inv ? 1 : -1, wr = new Float64Array(n), wi = new Float64Array(n);
  for (let k = 0; k < n; k++) { const a = s * Math.PI * ((k * k) % (2 * n)) / n; wr[k] = Math.cos(a); wi[k] = Math.sin(a); }
  const ar = new Float64Array(m), ai = new Float64Array(m), br = new Float64Array(m), bi = new Float64Array(m);
  for (let k = 0; k < n; k++) { ar[k] = re[k] * wr[k] - im[k] * wi[k]; ai[k] = re[k] * wi[k] + im[k] * wr[k]; }
  br[0] = wr[0]; bi[0] = -wi[0];
  for (let k = 1; k < n; k++) { br[k] = br[m - k] = wr[k]; bi[k] = bi[m - k] = -wi[k]; }
  fft2(ar, ai, false); fft2(br, bi, false);
  for (let k = 0; k < m; k++) { const x = ar[k] * br[k] - ai[k] * bi[k]; ai[k] = ar[k] * bi[k] + ai[k] * br[k]; ar[k] = x; }
  fft2(ar, ai, true);
  const or = new Float64Array(n), oi = new Float64Array(n);
  for (let k = 0; k < n; k++) { const xr = ar[k] / m, xi = ai[k] / m; or[k] = xr * wr[k] - xi * wi[k]; oi[k] = xr * wi[k] + xi * wr[k]; }
  return [or, oi];
}
function fftArgs(args, name) {
  const X = N(args[0], name); let n = args.length > 1 && args[1].n ? S(args[1], name) : null;
  let dim = args.length > 2 && !isStr(args[2]) ? S(args[2], name) : (X.r === 1 ? 2 : 1);
  return { X, n, dim, sym: args.some(a => isStr(a) && /symmetric/i.test(toStr(a))) };
}
function fftApply(args, inv, name) {
  const { X, n: n0, dim, sym } = fftArgs(args, name);
  const rows = dim === 1 ? X.r : X.c, cols = dim === 1 ? X.c : X.r, n = n0 ?? rows;
  const R = dim === 1 ? new Mat(n, X.c) : new Mat(X.r, n); R.im = new Float64Array(R.n);
  for (let c = 0; c < cols; c++) {
    const re = new Float64Array(n), im = new Float64Array(n);
    for (let k = 0; k < Math.min(n, rows); k++) { const s = dim === 1 ? k + c * X.r : c + k * X.r; re[k] = X.re[s]; im[k] = X.im ? X.im[s] : 0; }
    let symm = sym;
    if (inv && !symm) { symm = true; for (let k = 1; k < n && symm; k++) if (re[k] !== re[n - k] || im[k] !== -im[n - k]) symm = false; if (im[0] !== 0 || (n % 2 === 0 && im[n / 2] !== 0)) symm = false; }
    const [fr, fi] = dft(re, im, inv);
    if (!inv && im.every(v => v === 0)) {        // real input: make the spectrum exactly conjugate-symmetric, as FFTW does
      fi[0] = 0; if (n % 2 === 0) fi[n / 2] = 0;
      for (let k = 1; k < (n + 1) / 2; k++) { const ar = (fr[k] + fr[n - k]) / 2, ai = (fi[k] - fi[n - k]) / 2; fr[k] = ar; fi[k] = ai; fr[n - k] = ar; fi[n - k] = -ai; }
    }
    for (let k = 0; k < n; k++) { const s = dim === 1 ? k + c * n : c + k * X.r; R.re[s] = inv ? fr[k] / n : fr[k]; R.im[s] = inv ? (symm ? 0 : fi[k] / n) : fi[k]; }
  }
  return dropIm(R);
}
function shiftVec(A, k) {             // circular shift of a vector, or of each column of a matrix
  const out = colsOf(A).map(c => { const n = c.length, r = new Float64Array(n); for (let i = 0; i < n; i++) r[((i + k) % n + n) % n] = c[i]; return r; });
  const R = fromCols(A, out);
  if (A.im) { const I = fromCols(A, colsOf(new Mat(A.r, A.c, A.im)).map(c => { const n = c.length, r = new Float64Array(n); for (let i = 0; i < n; i++) r[((i + k) % n + n) % n] = c[i]; return r; })); R.im = I.re; }
  return R;
}
/** direct-form II transposed IIR/FIR filter y = filter(b, a, x), normalized by a(1) */
function filt(b, a, x, zi) {
  const a0 = a[0]; b = b.map(v => v / a0); a = a.map(v => v / a0);
  const n = Math.max(a.length, b.length); while (b.length < n) b.push(0); while (a.length < n) a.push(0);
  const z = new Float64Array(n); if (zi) zi.forEach((v, i) => { z[i] = v; });
  const y = new Float64Array(x.length);
  for (let k = 0; k < x.length; k++) {
    const xk = x[k], yk = b[0] * xk + z[0]; y[k] = yk;
    for (let i = 1; i < n; i++) z[i - 1] = b[i] * xk + (i < n - 1 ? z[i] : 0) - a[i] * yk;
  }
  return y;
}
const polyFromRoots = rs => {          // rs: [[re, im]] → real coefficients (conjugate pairs)
  let cr = [1], ci = [0];
  for (const [pr, pi] of rs) { const nr = new Array(cr.length + 1).fill(0), ni = new Array(cr.length + 1).fill(0); for (let k = 0; k < cr.length; k++) { nr[k] += cr[k]; ni[k] += ci[k]; nr[k + 1] -= cr[k] * pr - ci[k] * pi; ni[k + 1] -= cr[k] * pi + ci[k] * pr; } cr = nr; ci = ni; }
  return cr;
};
/** Butterworth design: analog prototype, frequency transformation, bilinear transform. Wn relative to Nyquist. */
function butter(n, Wn, type) {
  const warp = w => 2 * Math.tan(Math.PI * w / 2);           // fs = 2 in the bilinear transform s = 2(z-1)/(z+1)
  const P = []; for (let k = 0; k < n; k++) { const th = Math.PI * (2 * k + n + 1) / (2 * n); P.push([Math.cos(th), Math.sin(th)]); }
  let poles = [], zeros = [];
  const cmul = (a, b) => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]], cdiv = (a, b) => { const d = b[0] * b[0] + b[1] * b[1]; return [(a[0] * b[0] + a[1] * b[1]) / d, (a[1] * b[0] - a[0] * b[1]) / d]; };
  const csq = ([a, b]) => { const m = Math.hypot(a, b); let u = Math.sqrt((m + a) / 2), v = Math.sqrt(Math.max(0, (m - a) / 2)); if (b < 0) v = -v; return [u, v]; };
  if (type === 'low' || type === 'high') {
    const w = warp(Wn[0]);
    if (type === 'low') poles = P.map(p => [p[0] * w, p[1] * w]);
    else { poles = P.map(p => cdiv([w, 0], p)); zeros = P.map(() => [0, 0]); }
  } else {
    const w1 = warp(Wn[0]), w2 = warp(Wn[1]), w0 = Math.sqrt(w1 * w2), bw = w2 - w1;
    for (const p of P) {                      // roots of s² − (p·bw) s + w0² (bandpass) or s² − (bw/p) s + w0² (stop)
      const c = type === 'bandpass' ? [p[0] * bw, p[1] * bw] : cdiv([bw, 0], p);
      const disc = csq([c[0] * c[0] - c[1] * c[1] - 4 * w0 * w0, 2 * c[0] * c[1]]);
      poles.push([(c[0] + disc[0]) / 2, (c[1] + disc[1]) / 2], [(c[0] - disc[0]) / 2, (c[1] - disc[1]) / 2]);
    }
    zeros = type === 'bandpass' ? P.map(() => [0, 0]) : P.flatMap(() => [[0, w0], [0, -w0]]);
  }
  const bil = s => cdiv([2 + s[0], s[1]], [2 - s[0], -s[1]]);
  const zp = poles.map(bil), zz = zeros.map(bil);
  while (zz.length < zp.length) zz.push([-1, 0]);              // zeros at infinity go to z = −1
  const b = polyFromRoots(zz), a = polyFromRoots(zp);
  // normalize the gain at DC (low, stop), Nyquist (high) or the centre frequency (bandpass)
  const wref = type === 'low' || type === 'stop' ? 0 : type === 'high' ? Math.PI : 2 * Math.atan(Math.sqrt(Math.tan(Math.PI * Wn[0] / 2) * Math.tan(Math.PI * Wn[1] / 2)));
  const H = c => { let s = [0, 0]; c.forEach((v, k) => { s = [s[0] + v * Math.cos(-wref * k), s[1] + v * Math.sin(-wref * k)]; }); return s; };
  const g = Math.hypot(...H(a)) / Math.hypot(...H(b));
  void cmul;
  return [b.map(v => v * g), a];
}
function windowFn(name) {
  return args => {
    const n = Math.round(S(args[0], name)); if (n === 1) return num(1);
    const per = args.length > 1 && isStr(args[1]) && /periodic/i.test(toStr(args[1])), L = per ? n : n - 1, w = [];
    for (let k = 0; k < n; k++) {
      const x = 2 * Math.PI * k / L;
      w.push(name === 'hann' ? 0.5 - 0.5 * Math.cos(x) : name === 'hamming' ? 0.54 - 0.46 * Math.cos(x) : name === 'blackman' ? 0.42 - 0.5 * Math.cos(x) + 0.08 * Math.cos(2 * x) : 1);
    }
    if (name === 'blackman' && !per) { w[0] = 0; w[n - 1] = 0; }
    return colVec(w);
  };
}

/* ================= smoothing ================= */
function smoothVec(y, t, method, win) {
  const n = y.length, out = new Float64Array(n);
  const lo = new Int32Array(n), hi = new Int32Array(n);
  for (let i = 0, a = 0, b = 0; i < n; i++) {               // the points within win/2 of t_i
    while (t[a] < t[i] - win / 2 - 1e-12) a++; if (b < i) b = i; while (b + 1 < n && t[b + 1] <= t[i] + win / 2 + 1e-12) b++;
    lo[i] = a; hi[i] = b;
  }
  for (let i = 0; i < n; i++) {
    const a = lo[i], b = hi[i];
    if (method === 'movmean') { let s = 0, c = 0; for (let j = a; j <= b; j++) if (!Number.isNaN(y[j])) { s += y[j]; c++; } out[i] = s / c; }
    else if (method === 'movmedian') { const v = Array.from(y.slice(a, b + 1)).filter(x => !Number.isNaN(x)).sort((p, q) => p - q); const m = v.length; out[i] = m % 2 ? v[(m - 1) / 2] : (v[m / 2 - 1] + v[m / 2]) / 2; }
    else if (method === 'gaussian') { const sg = win / 5; let s = 0, w = 0; for (let j = a; j <= b; j++) { const g = Math.exp(-0.5 * ((t[j] - t[i]) / sg) ** 2); s += g * y[j]; w += g; } out[i] = s / w; }
    else {                                                // lowess (local line), loess / sgolay (local quadratic)
      const deg = method === 'lowess' || method === 'rlowess' ? 1 : 2, d = Math.max(t[i] - t[a], t[b] - t[i]) || 1;
      const M = [[0, 0, 0], [0, 0, 0], [0, 0, 0]], r = [0, 0, 0];
      for (let j = a; j <= b; j++) {
        const u = (t[j] - t[i]) / d, w = method === 'sgolay' ? 1 : (1 - Math.abs(u) ** 3) ** 3 + 1e-12, p = [1, u, u * u];
        for (let q = 0; q <= deg; q++) { r[q] += w * p[q] * y[j]; for (let s = 0; s <= deg; s++) M[q][s] += w * p[q] * p[s]; }
      }
      const k = deg + 1, A = M.slice(0, k).map(row => row.slice(0, k)), bb = r.slice(0, k);
      try { const x = O.mldivide(O.fromRowsArr(A), colVec(bb)); out[i] = x.re[0]; } catch { out[i] = y[i]; }
      if (!Number.isFinite(out[i])) out[i] = y[i];
    }
  }
  return out;
}

/* ================= statistics ================= */
export function erf(x) {
  if (Number.isNaN(x)) return NaN;
  const ax = Math.abs(x);
  if (ax < 2.5) {                     // Maclaurin series
    let term = ax, s = ax; const x2 = ax * ax;
    for (let n = 1; n < 200; n++) { term *= -x2 / n; const d = term / (2 * n + 1); s += d; if (Math.abs(d) < 1e-17 * Math.abs(s)) break; }
    return Math.sign(x) * s * 2 / Math.sqrt(Math.PI);
  }
  return Math.sign(x) * (1 - erfcPos(ax));
}
function erfcPos(x) {                 // continued fraction (Lentz), x ≥ 2.5
  if (x > 27) return 0;
  let f = x, C = x, D = 0;
  for (let k = 1; k < 300; k++) { const a = k / 2; D = x + a * D; D = 1 / D; C = x + a / C; const dl = C * D; f *= dl; if (Math.abs(dl - 1) < 1e-16) break; }
  return Math.exp(-x * x) / Math.sqrt(Math.PI) / f;
}
export const erfc = x => (x >= 2.5 ? erfcPos(x) : x <= -2.5 ? 2 - erfcPos(-x) : 1 - erf(x));
function erfinv(y) {
  if (y <= -1) return y === -1 ? -Infinity : NaN; if (y >= 1) return y === 1 ? Infinity : NaN;
  const a = 0.147, l = Math.log(1 - y * y), t = 2 / (Math.PI * a) + l / 2;
  let x = Math.sign(y) * Math.sqrt(Math.sqrt(t * t - l / a) - t);
  for (let k = 0; k < 3; k++) { const e = erf(x) - y; x -= e / (2 / Math.sqrt(Math.PI) * Math.exp(-x * x)); }
  return x;
}
const normcdf = x => (x < -5 ? 0.5 * erfc(-x / Math.SQRT2) : 0.5 * (1 + erf(x / Math.SQRT2)));

/* ================= install ================= */
export function installNumerics(B, G) {
  const map1 = f => args => { const A = N(args[0], 'function'); const R = new Mat(A.r, A.c); for (let k = 0; k < A.n; k++) R.re[k] = f(A.re[k]); return R; };
  const elem3 = (name, f, d1, d2) => args => {      // f(x, a, b) with scalar or same-size a, b
    const X = N(args[0], name), a = args.length > 1 ? N(args[1], name) : num(d1), b = args.length > 2 ? N(args[2], name) : num(d2);
    const R = new Mat(X.r, X.c); for (let k = 0; k < X.n; k++) R.re[k] = f(X.re[k], a.n > 1 ? a.re[k] : a.re[0], b.n > 1 ? b.re[k] : b.re[0]); return R;
  };

  /* ---- statistics ---- */
  B.erf = map1(erf); B.erfc = map1(erfc); B.erfinv = map1(erfinv); B.erfcinv = map1(y => erfinv(1 - y));
  B.normcdf = elem3('normcdf', (x, m, s) => normcdf((x - m) / s), 0, 1);
  B.normpdf = elem3('normpdf', (x, m, s) => Math.exp(-0.5 * ((x - m) / s) ** 2) / (s * Math.sqrt(2 * Math.PI)), 0, 1);
  B.norminv = elem3('norminv', (p, m, s) => m + s * Math.SQRT2 * erfinv(2 * p - 1), 0, 1);
  B.histc = args => { const x = N(args[0], 'histc').re, e = N(args[1], 'histc').re, c = new Float64Array(e.length); for (const v of x) { for (let k = e.length - 1; k >= 0; k--) if (v >= e[k]) { if (k < e.length - 1 || v === e[k]) c[k]++; break; } } return args[1].r === 1 ? rowVec(Array.from(c)) : colVec(Array.from(c)); };



  /* ---- sets ---- */
  const asList = A => Array.from(N(A, 'set').re);
  const shapeLike = (A, xs) => (A.r === 1 && A.c > 0 ? rowVec(xs) : colVec(xs));
  B.unique = (args, nout) => {
    const A = N(args[0], 'unique'), xs = Array.from(A.re), stable = args.some(a => isStr(a) && toStr(a) === 'stable');
    const order = xs.map((v, i) => i); if (!stable) order.sort((a, b) => xs[a] - xs[b] || a - b);
    const C = [], ia = [], ic = new Array(xs.length), seen = new Map();
    for (const i of order) { const v = xs[i]; if (!seen.has(v)) { seen.set(v, C.length); C.push(v); ia.push(i + 1); } }
    xs.forEach((v, i) => { ic[i] = seen.get(v) + 1; });
    const out = shapeLike(A, C); if (A.char) out.char = true;
    return [out, colVec(ia), colVec(ic)].slice(0, Math.max(1, nout));
  };
  B.ismember = (args, nout) => { const A = N(args[0], 'ismember'), S2 = asList(args[1]), idx = new Map(); S2.forEach((v, i) => { if (!idx.has(v)) idx.set(v, i + 1); }); const T = new Mat(A.r, A.c), L = new Mat(A.r, A.c); for (let k = 0; k < A.n; k++) { const j = idx.get(A.re[k]); T.re[k] = j ? 1 : 0; L.re[k] = j || 0; } T.logical = true; return nout >= 2 ? [T, L] : T; };
  const setOp = f => args => { const a = asList(args[0]), b = asList(args[1]); const r = [...new Set(f(a, b))].sort((x, y) => x - y); return shapeLike(args[0].r === 1 || args[1].r === 1 ? rowVec([0, 0]) : colVec([0]), r); };
  B.union = setOp((a, b) => [...a, ...b]);
  B.intersect = setOp((a, b) => { const sb = new Set(b); return a.filter(x => sb.has(x)); });
  B.setdiff = setOp((a, b) => { const sb = new Set(b); return a.filter(x => !sb.has(x)); });
  B.histcounts = (args, nout) => {
    const x = asList(args[0]).filter(Number.isFinite); let edges;
    if (args.length > 1 && args[1].n > 1) edges = asList(args[1]);
    else { const nb = args.length > 1 ? S(args[1], 'histcounts') : Math.max(1, Math.ceil(Math.sqrt(x.length))), lo = Math.min(...x), hi = Math.max(...x), w = (hi - lo) / nb || 1; edges = Array.from({ length: nb + 1 }, (_, k) => lo + k * w); }
    const c = new Array(edges.length - 1).fill(0);
    for (const v of x) { if (v < edges[0] || v > edges[edges.length - 1]) continue; let k = edges.findIndex((e, i) => i < edges.length - 1 && v >= e && v < edges[i + 1]); if (k < 0) k = edges.length - 2; c[k]++; }
    return [rowVec(c), rowVec(edges)].slice(0, Math.max(1, nout));
  };

  /* ---- test matrices ---- */
  B.magic = args => {
    const n = S(args[0], 'magic'), M = new Mat(n, n), set = (i, j, v) => { M.re[i + j * n] = v; };
    if (n < 1) return new Mat(0, 0); if (n === 2) { [[1, 3], [4, 2]].forEach((r, i) => r.forEach((v, j) => set(i, j, v))); return M; }
    if (n % 2) { for (let i = 1; i <= n; i++) for (let j = 1; j <= n; j++) set(i - 1, j - 1, n * (((i + j - (n + 3) / 2) % n + n) % n) + ((i + 2 * j - 2) % n) + 1); return M; }
    if (n % 4 === 0) { for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const v = i * n + j + 1, keep = ((i % 4) % 3 === 0) === ((j % 4) % 3 === 0); set(i, j, keep ? n * n + 1 - v : v); } return M; }
    const p = n / 2, A = B.magic([num(p)]), k = (n - 2) / 4;
    for (let i = 0; i < p; i++) for (let j = 0; j < p; j++) { const a = A.re[i + j * p]; set(i, j, a); set(i + p, j + p, a + p * p); set(i, j + p, a + 2 * p * p); set(i + p, j, a + 3 * p * p); }
    const swapRows = (i, j) => { const t = M.re[i + j * n]; M.re[i + j * n] = M.re[i + p + j * n]; M.re[i + p + j * n] = t; };
    const cols = []; for (let j = 1; j <= k; j++) cols.push(j - 1); for (let j = n - k + 2; j <= n; j++) cols.push(j - 1);
    for (let i = 0; i < p; i++) for (const j of cols) swapRows(i, j);
    for (const j of [0, k]) swapRows(k, j);
    return M;
  };
  B.hilb = args => { const n = S(args[0], 'hilb'), R = new Mat(n, n); for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) R.re[i + j * n] = 1 / (i + j + 1); return R; };
  B.invhilb = args => { const n = S(args[0], 'invhilb'), R = new Mat(n, n); const C = (a, b) => { let r = 1; for (let k = 1; k <= b; k++) r = r * (a - b + k) / k; return r; }; for (let i = 1; i <= n; i++) for (let j = 1; j <= n; j++) R.re[i - 1 + (j - 1) * n] = (-1) ** (i + j) * (i + j - 1) * C(n + i - 1, n - j) * C(n + j - 1, n - i) * C(i + j - 2, i - 1) ** 2; return R; };
  B.pascal = args => { const n = S(args[0], 'pascal'), R = new Mat(n, n); for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) R.re[i + j * n] = i && j ? R.re[i - 1 + j * n] + R.re[i + (j - 1) * n] : 1; return R; };
  B.toeplitz = args => { const c = N(args[0], 'toeplitz').re, r = args.length > 1 ? N(args[1], 'toeplitz').re : c, m = c.length, n = r.length, R = new Mat(m, n); for (let i = 0; i < m; i++) for (let j = 0; j < n; j++) R.re[i + j * m] = i >= j ? c[i - j] : r[j - i]; return R; };
  B.hankel = args => { const c = N(args[0], 'hankel').re, m = c.length, r = args.length > 1 ? N(args[1], 'hankel').re : new Float64Array(m), n = r.length, R = new Mat(m, n); for (let i = 0; i < m; i++) for (let j = 0; j < n; j++) R.re[i + j * m] = i + j < m ? c[i + j] : r[i + j - m + 1]; return R; };
  B.compan = args => { const p = N(args[0], 'compan').re, n = p.length - 1, R = new Mat(n, n); for (let j = 0; j < n; j++) R.re[j * n] = -p[j + 1] / p[0]; for (let i = 1; i < n; i++) R.re[i + (i - 1) * n] = 1; return R; };
  B.wilkinson = args => { const n = S(args[0], 'wilkinson'), R = new Mat(n, n), m = (n - 1) / 2; for (let i = 0; i < n; i++) { R.re[i + i * n] = Math.abs(i - m); if (i) { R.re[i + (i - 1) * n] = 1; R.re[i - 1 + i * n] = 1; } } return R; };
  B.rosser = () => O.fromRowsArr([[611, 196, -192, 407, -8, -52, -49, 29], [196, 899, 113, -192, -71, -43, -8, -44], [-192, 113, 899, 196, 61, 49, 8, 52], [407, -192, 196, 611, 8, 44, 59, -23], [-8, -71, 61, 8, 411, -599, 208, 208], [-52, -43, 49, 44, -599, 411, 208, 208], [-49, -8, 8, 59, 208, 208, 99, -911], [29, -44, 52, -23, 208, 208, -911, 99]]);

  /* ---- grids and helpers ---- */
  B.meshgrid = (args, nout) => {
    const x = N(args[0], 'meshgrid').re, y = args.length > 1 ? N(args[1], 'meshgrid').re : x;
    const X = new Mat(y.length, x.length), Y = new Mat(y.length, x.length);
    for (let j = 0; j < x.length; j++) for (let i = 0; i < y.length; i++) { X.re[i + j * y.length] = x[j]; Y.re[i + j * y.length] = y[i]; }
    return nout >= 2 ? [X, Y] : X;
  };
  B.ndgrid = (args, nout) => { const [X, Y] = B.meshgrid([args.length > 1 ? args[1] : args[0], args[0]], 2); return nout >= 2 ? [O.transpose(Y), O.transpose(X)] : O.transpose(Y); };
  B.peaks = (args, nout) => {
    let X, Y;
    if (args.length >= 2) { X = N(args[0], 'peaks'); Y = N(args[1], 'peaks'); }
    else { const n = args.length ? args[0] : num(49); const v = n.n > 1 ? n : rowVec(Array.from({ length: S(n, 'peaks') }, (_, k, a) => -3 + 6 * k / (S(n, 'peaks') - 1))); [X, Y] = B.meshgrid([v], 2); }
    const Z = new Mat(X.r, X.c);
    for (let k = 0; k < Z.n; k++) { const x = X.re[k], y = Y.re[k]; Z.re[k] = 3 * (1 - x) ** 2 * Math.exp(-x * x - (y + 1) ** 2) - 10 * (x / 5 - x ** 3 - y ** 5) * Math.exp(-x * x - y * y) - Math.exp(-((x + 1) ** 2) - y * y) / 3; }
    return nout >= 3 ? [X, Y, Z] : Z;
  };
  B.vander = args => { const v = N(args[0], 'vander').re, n = args.length > 1 ? S(args[1], 'vander') : v.length; const R = new Mat(v.length, n); for (let i = 0; i < v.length; i++) for (let j = 0; j < n; j++) R.re[i + j * v.length] = v[i] ** (n - 1 - j); return R; };
  B.gradient = (args, nout) => {
    const F = N(args[0], 'gradient');
    const sp = k => (args.length > k ? N(args[k], 'gradient') : args.length > 1 ? N(args[1], 'gradient') : num(1));
    const d1 = (y, h) => {                       // centred inside, one-sided at the ends; h scalar or the coordinates
      const n = y.length, g = new Float64Array(n); if (n < 2) return g;
      const x = h.n > 1 ? h.re : null, hh = x ? null : h.re[0];
      const X = i => (x ? x[i] : i * hh);
      g[0] = (y[1] - y[0]) / (X(1) - X(0)); g[n - 1] = (y[n - 1] - y[n - 2]) / (X(n - 1) - X(n - 2));
      for (let i = 1; i < n - 1; i++) g[i] = (y[i + 1] - y[i - 1]) / (X(i + 1) - X(i - 1));
      return g;
    };
    if (F.r === 1 || F.c === 1) return sameShape(F, d1(F.re, sp(1)));
    const GX = new Mat(F.r, F.c), GY = new Mat(F.r, F.c), hx = sp(1), hy = args.length > 2 ? sp(2) : hx;
    for (let i = 0; i < F.r; i++) { const row = new Float64Array(F.c); for (let j = 0; j < F.c; j++) row[j] = F.re[i + j * F.r]; const g = d1(row, hx); for (let j = 0; j < F.c; j++) GX.re[i + j * F.r] = g[j]; }
    for (let j = 0; j < F.c; j++) GY.re.set(d1(F.re.slice(j * F.r, (j + 1) * F.r), hy), j * F.r);
    return nout >= 2 ? [GX, GY] : GX;
  };
  B.del2 = args => { const F = N(args[0], 'del2'), h = args.length > 1 ? S(args[1], 'del2') : 1, R = new Mat(F.r, F.c); for (let i = 1; i < F.r - 1; i++) for (let j = 1; j < F.c - 1; j++) { const k = i + j * F.r; R.re[k] = (F.re[k - 1] + F.re[k + 1] + F.re[k - F.r] + F.re[k + F.r] - 4 * F.re[k]) / (4 * h * h); } return R; };
  B.circshift = args => { const A = N(args[0], 'circshift'), k = S(args[1], 'circshift'); const dim = args.length > 2 ? S(args[2], 'circshift') : (A.r === 1 ? 2 : 1); return dim === 2 && A.r > 1 ? O.transpose(shiftVec(O.transpose(A), k)) : shiftVec(A, k); };
  B.sub2ind = args => { const sz = N(args[0], 'sub2ind').re, i = N(args[1], 'sub2ind'), j = N(args[2], 'sub2ind'); const R = new Mat(i.r, i.c); for (let k = 0; k < i.n; k++) R.re[k] = i.re[k] + (j.re[j.n > 1 ? k : 0] - 1) * sz[0]; return R; };
  B.ind2sub = (args, nout) => { const sz = N(args[0], 'ind2sub').re, x = N(args[1], 'ind2sub'); const I = new Mat(x.r, x.c), J = new Mat(x.r, x.c); for (let k = 0; k < x.n; k++) { const v = x.re[k] - 1; I.re[k] = v % sz[0] + 1; J.re[k] = Math.floor(v / sz[0]) + 1; } return nout >= 2 ? [I, J] : I; };
  B.nextpow2 = map1(x => (x ? Math.ceil(Math.log2(Math.abs(x))) : 0));

  /* ---- sparse matrices: stored dense here (fine up to a few thousand unknowns); \ uses a band solver ---- */
  const spFlag = R => { R.sparse = true; return R; };
  B.sparse = args => {
    if (args.length === 1) return spFlag(O.plus(N(args[0], 'sparse'), num(0)));
    if (args.length === 2) return spFlag(new Mat(S(args[0], 'sparse'), S(args[1], 'sparse')));
    const I = N(args[0], 'sparse'), J = N(args[1], 'sparse'), V = N(args[2], 'sparse'), L = Math.max(I.n, J.n, V.n);
    const at = (M, k) => M.re[M.n === 1 ? 0 : k];
    let m = args.length > 3 ? S(args[3], 'sparse') : 0, n = args.length > 4 ? S(args[4], 'sparse') : 0;
    if (args.length <= 3) for (let k = 0; k < L; k++) { m = Math.max(m, at(I, k)); n = Math.max(n, at(J, k)); }
    const R = new Mat(m, n);
    for (let k = 0; k < L; k++) { const i = at(I, k), j = at(J, k); if (!(i >= 1 && i <= m && j >= 1 && j <= n && Number.isInteger(i) && Number.isInteger(j))) throw new MError('sparse: index exceeds the matrix dimensions.'); R.re[i - 1 + (j - 1) * m] += at(V, k); }
    return spFlag(R);
  };
  B.full = args => { const R = O.plus(N(args[0], 'full'), num(0)); return R; };
  B.issparse = args => bool(!!args[0].sparse);
  B.speye = args => spFlag(B.eye(args));
  B.spzeros = B.spalloc = args => spFlag(new Mat(S(args[0], 'spalloc'), args.length > 1 ? S(args[1], 'spalloc') : S(args[0], 'spalloc')));
  B.sprand = args => { const R = B.rand([args[0], args[1]]), U = B.rand([args[0], args[1]]); const d = S(args[2], 'sprand'); for (let k = 0; k < R.n; k++) if (U.re[k] > d) R.re[k] = 0; /* the pattern from rand too, so that rng(seed) repeats it */ return spFlag(R); };
  B.spones = args => { const A = N(args[0], 'spones'); return spFlag(sameShape(A, A.re.map(x => +(x !== 0)))); };
  B.nnz = args => { const A = N(args[0], 'nnz'); let c = 0; for (let k = 0; k < A.n; k++) if (A.re[k] !== 0 || (A.im && A.im[k] !== 0)) c++; return num(c); };
  B.nonzeros = args => { const A = N(args[0], 'nonzeros'); return colVec(Array.from(A.re).filter(x => x !== 0)); };
  B.spdiags = args => {
    const Bm = N(args[0], 'spdiags'), d = N(args[1], 'spdiags').re, m = S(args[2], 'spdiags'), n = S(args[3], 'spdiags'), R = new Mat(m, n);
    d.forEach((dk, k) => {
      for (let i = 0; i < m; i++) {
        const j = i + dk; if (j < 0 || j >= n) continue;
        const src = m >= n ? j : i; if (src >= Bm.r) continue;          // MATLAB: indexed by column when m ≥ n, by row otherwise
        R.re[i + j * m] = Bm.re[src + (Bm.c > 1 ? k : 0) * Bm.r];
      }
    });
    return spFlag(R);
  };
  B.gallery = args => {
    const w = toStr(args[0]).toLowerCase();
    if (w === 'poisson') { const n = S(args[1], 'gallery'), T = B.gallery([str('tridiag'), num(n)]), I = B.eye([num(n)]); return spFlag(O.plus(B.kron([I, T]), B.kron([T, I]))); }
    if (w === 'tridiag') {
      const n = S(args[1], 'gallery'), c = args.length > 2 ? S(args[2], 'gallery') : -1, dd = args.length > 3 ? S(args[3], 'gallery') : 2, e = args.length > 4 ? S(args[4], 'gallery') : -1;
      const R = new Mat(n, n); for (let i = 0; i < n; i++) { R.re[i + i * n] = dd; if (i) { R.re[i + (i - 1) * n] = c; R.re[i - 1 + i * n] = e; } } return spFlag(R);
    }
    if (w === 'minij') { const n = S(args[1], 'gallery'), R = new Mat(n, n); for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) R.re[i + j * n] = Math.min(i, j) + 1; return R; }
    if (w === 'lehmer') { const n = S(args[1], 'gallery'), R = new Mat(n, n); for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) R.re[i + j * n] = (Math.min(i, j) + 1) / (Math.max(i, j) + 1); return R; }
    throw new MError(`gallery('${w}') is not available here (poisson, tridiag, minij, lehmer are).`);
  };
  B.ichol = args => {                    // incomplete Cholesky IC(0): L*L' ≈ A on A's lower-triangular pattern
    const A = N(args[0], 'ichol'), n = A.r; const rows = [];
    for (let i = 0; i < n; i++) { const m = new Map(); for (let j = 0; j <= i; j++) { const v = A.re[i + j * n]; if (v !== 0) m.set(j, v); } rows.push(m); }
    const L = rows.map(() => new Map());
    for (let i = 0; i < n; i++) {
      for (const [k, aik] of [...rows[i]].sort((x, y) => x[0] - y[0])) {
        let s = aik; for (const [j, lij] of L[i]) if (j < k) { const lkj = L[k].get(j); if (lkj !== undefined) s -= lij * lkj; }
        if (k < i) L[i].set(k, s / L[k].get(k));
        else { if (!(s > 0)) throw new MError('ichol: encountered a nonpositive pivot.'); L[i].set(i, Math.sqrt(s)); }
      }
    }
    const R = new Mat(n, n); L.forEach((m, i) => m.forEach((v, j) => { R.re[i + j * n] = v; }));
    return spFlag(R);
  };
  B.pcg = async (args, nout, ctx) => {
    const Aa = args[0], b = Float64Array.from(N(args[1], 'pcg').re), n = b.length;
    const tol = args.length > 2 && args[2].n ? S(args[2], 'pcg') : 1e-6, maxit = args.length > 3 && args[3].n ? S(args[3], 'pcg') : Math.min(n, 20);
    let Av;
    if (Aa.type === 'fh') Av = async x => Float64Array.from((await ctx.call(Aa, [colVec(Array.from(x))], 1))[0].re);
    else { const C = csr(N(Aa, 'pcg')); Av = async x => spmv(C, x, new Float64Array(n)); }
    const prec = [];
    for (const k of [4, 5]) {
      if (args.length <= k || (args[k].type === 'num' && !args[k].n)) continue;
      const M = args[k];
      if (M.type === 'fh') prec.push(async r => Float64Array.from((await ctx.call(M, [colVec(Array.from(r))], 1))[0].re));
      else { const f = precSolver(N(M, 'pcg')); prec.push(async r => f(r)); }
    }
    const Minv = async r => { let z = r; for (const f of prec) z = await f(z); return z; };
    let x = args.length > 6 && args[6].n ? Float64Array.from(args[6].re) : new Float64Array(n);
    const dot = (u, v) => { let s = 0; for (let i = 0; i < n; i++) s += u[i] * v[i]; return s; };
    const nb = Math.sqrt(dot(b, b)) || 1;
    let r = b.slice(); { const Ax = await Av(x); for (let i = 0; i < n; i++) r[i] -= Ax[i]; }
    const resvec = [Math.sqrt(dot(r, r))];
    let z = await Minv(r), p = z.slice(), rz = dot(r, z), it = 0, flag = 1;
    if (resvec[0] / nb <= tol) flag = 0;
    const best = { res: resvec[0], x: x.slice(), it: 0 };
    while (flag && it < maxit) {
      const q = await Av(p), pq = dot(p, q);
      if (!(pq > 0) && pq !== 0) { flag = 4; break; }
      if (pq === 0) { flag = 4; break; }
      const alpha = rz / pq;
      for (let i = 0; i < n; i++) { x[i] += alpha * p[i]; r[i] -= alpha * q[i]; }
      it++; resvec.push(Math.sqrt(dot(r, r)));
      if (resvec[it] < best.res) { best.res = resvec[it]; best.x = x.slice(); best.it = it; }
      if (resvec[it] / nb <= tol) { flag = 0; break; }
      z = await Minv(r); const rz2 = dot(r, z), beta = rz2 / rz; rz = rz2;
      for (let i = 0; i < n; i++) p[i] = z[i] + beta * p[i];
      if (it % 50 === 0) { await yieldUI(); if (ctx.I.stop) throw new MError('Operation terminated by user.'); }
    }
    let iret = it;
    if (flag) { x = best.x; iret = best.it; }        // not converged: MATLAB returns the iterate with the smallest residual
    const relres = (flag ? best.res : resvec[resvec.length - 1]) / nb, X = colVec(Array.from(x));
    const tolText = tol < 1e-3 ? tol.toExponential().replace(/e([+-])(\d)$/, 'e$10$2') : String(tol);
    if (nout < 2) {
      if (flag === 0) ctx.out(`pcg converged at iteration ${it} to a solution with relative residual ${relres.toPrecision(2)}.\n`);
      else ctx.out(`pcg stopped at iteration ${it} without converging to the desired tolerance ${tolText}\nbecause ${flag === 1 ? 'the maximum number of iterations was reached' : 'the matrix (or preconditioner) is not positive definite'}.\nThe iterate returned (number ${iret}) has relative residual ${relres.toPrecision(2)}.\n`);
    }
    return [X, num(flag), num(relres), num(iret), colVec(resvec)].slice(0, Math.max(1, nout));
  };


  /* ---- Krylov solvers for nonsymmetric systems: gmres and bicgstab (MATLAB's interfaces) ---- */
  const krylovSetup = async (args, name, ctx) => {
    const Aa = args[0], b = Float64Array.from(N(args[1], name).re), n = b.length;
    let Av;
    if (Aa.type === 'fh') Av = async x => Float64Array.from((await ctx.call(Aa, [colVec(Array.from(x))], 1))[0].re);
    else { const C = csr(N(Aa, name)); Av = async x => spmv(C, x, new Float64Array(n)); }
    return { b, n, Av };
  };
  const precOf = async (args, from, ctx) => {
    const prec = [];
    for (const k of [from, from + 1]) {
      if (args.length <= k || (args[k].type === 'num' && !args[k].n)) continue;
      const M = args[k];
      if (M.type === 'fh') prec.push(async r => Float64Array.from((await ctx.call(M, [colVec(Array.from(r))], 1))[0].re));
      else { const f = precSolver(N(M, 'preconditioner')); prec.push(async r => f(r)); }
    }
    return async r => { let z = r; for (const f of prec) z = await f(z); return z; };
  };
  const dotv = (u, v) => { let t = 0; for (let i = 0; i < u.length; i++) t += u[i] * v[i]; return t; };
  const nrm = u => Math.sqrt(dotv(u, u));
  const tolStr = tol => (tol < 1e-3 ? tol.toExponential().replace(/e([+-])(\d)$/, 'e$10$2') : String(tol));
  B.gmres = async (args, nout, ctx) => {
    const { b, n, Av } = await krylovSetup(args, 'gmres', ctx);
    const restarted = args.length > 2 && args[2].n > 0;
    const m = restarted ? Math.min(n, S(args[2], 'gmres')) : n;
    const tol = args.length > 3 && args[3].n ? S(args[3], 'gmres') : 1e-6;
    const maxit = args.length > 4 && args[4].n ? S(args[4], 'gmres') : restarted ? Math.min(Math.ceil(n / m), 10) : Math.min(n, 10);
    const Minv = await precOf(args, 5, ctx);
    let x = args.length > 7 && args[7].n ? Float64Array.from(args[7].re) : new Float64Array(n);
    const nb = nrm(b) || 1, resvec = []; let flag = 1, outer = 0, inner = 0, relres = 1;
    const outerMax = restarted ? maxit : 1, innerMax = restarted ? m : Math.min(n, maxit);
    for (outer = 1; outer <= outerMax; outer++) {
      const Ax = await Av(x); let r = await Minv(b.map((v, i) => v - Ax[i])); const beta = nrm(r);
      if (outer === 1) resvec.push(beta);
      if (beta / nb <= tol && outer === 1) { flag = 0; inner = 0; relres = nrm(b.map((v, i) => v - Ax[i])) / nb; break; }
      const V = [r.map(v => v / beta)], H = [], cs = [], sn = [], g = [beta];
      let j;
      for (j = 0; j < innerMax; j++) {
        let w = await Minv(await Av(V[j])); const h = new Float64Array(j + 2);
        for (let i = 0; i <= j; i++) { h[i] = dotv(w, V[i]); for (let q = 0; q < n; q++) w[q] -= h[i] * V[i][q]; }
        h[j + 1] = nrm(w); const hnext = h[j + 1];
        for (let i = 0; i < j; i++) { const t = cs[i] * h[i] + sn[i] * h[i + 1]; h[i + 1] = -sn[i] * h[i] + cs[i] * h[i + 1]; h[i] = t; }
        const d = Math.hypot(h[j], h[j + 1]); cs[j] = d ? h[j] / d : 1; sn[j] = d ? h[j + 1] / d : 0;
        h[j] = d; h[j + 1] = 0; g[j + 1] = -sn[j] * g[j]; g[j] = cs[j] * g[j];
        H.push(h); resvec.push(Math.abs(g[j + 1]));
        if (h[j] === 0 || hnext === 0 || Math.abs(g[j + 1]) / nb <= tol) { j++; break; }   // converged, or the space is exhausted
        V.push(w.map(v => v / hnext));
      }
      const k = Math.min(j, H.length), y = new Float64Array(k);
      for (let i = k - 1; i >= 0; i--) { let t = g[i]; for (let q = i + 1; q < k; q++) t -= H[q][i] * y[q]; y[i] = t / H[i][i]; }
      for (let i = 0; i < k; i++) for (let q = 0; q < n; q++) x[q] += y[i] * V[i][q];
      inner = k;
      const Ax2 = await Av(x); relres = nrm(b.map((v, i) => v - Ax2[i])) / nb;
      if (relres <= tol) { flag = 0; break; }
      if (outer % 5 === 0) { await yieldUI(); if (ctx.I.stop) throw new MError('Operation terminated by user.'); }
    }
    if (outer > outerMax) outer = outerMax;
    const iter = restarted ? [outer, inner] : [1, inner];
    if (nout < 2) {
      const nm = restarted ? `gmres(${m})` : 'gmres';
      ctx.out(flag === 0 ? `${nm} converged at outer iteration ${iter[0]} (inner iteration ${iter[1]}) to a solution with relative residual ${relres.toPrecision(2)}.\n`
        : `${nm} stopped at outer iteration ${iter[0]} (inner iteration ${iter[1]}) without converging to the desired tolerance ${tolStr(tol)}\nbecause the maximum number of iterations was reached.\nThe iterate returned has relative residual ${relres.toPrecision(2)}.\n`);
    }
    return [colVec(Array.from(x)), num(flag), num(relres), rowVec(iter), colVec(resvec)].slice(0, Math.max(1, nout));
  };
  B.bicgstab = async (args, nout, ctx) => {
    const { b, n, Av } = await krylovSetup(args, 'bicgstab', ctx);
    const tol = args.length > 2 && args[2].n ? S(args[2], 'bicgstab') : 1e-6, maxit = args.length > 3 && args[3].n ? S(args[3], 'bicgstab') : Math.min(n, 20);
    const Minv = await precOf(args, 4, ctx);
    let x = args.length > 6 && args[6].n ? Float64Array.from(args[6].re) : new Float64Array(n);
    const nb = nrm(b) || 1, res = v => nrm(v) / nb;
    let r = (await Av(x)).map((v, i) => b[i] - v); const rt = r.slice(), resvec = [nrm(r)];
    let rho = 1, alpha = 1, omega = 1, v = new Float64Array(n), p = new Float64Array(n), flag = 1, iter = 0, best = { rel: res(r), x: x.slice(), it: 0 };
    if (best.rel <= tol) flag = 0;
    for (let it = 1; flag && it <= maxit; it++) {
      const rho1 = dotv(rt, r); if (rho1 === 0) { flag = 4; break; }
      const beta = (rho1 / rho) * (alpha / omega); rho = rho1;
      p = p.map((pi, i) => r[i] + beta * (pi - omega * v[i]));
      const ph = await Minv(p); v = await Av(ph);
      const rtv = dotv(rt, v); if (rtv === 0) { flag = 4; break; }
      alpha = rho / rtv;
      const sv = r.map((ri, i) => ri - alpha * v[i]);
      const xh = x.map((xi, i) => xi + alpha * ph[i]);
      if (res(sv) <= tol) { x = xh; iter = it - 0.5; resvec.push(nrm(sv)); flag = 0; break; }   // converged at the half step
      resvec.push(nrm(sv));
      const sh = await Minv(sv), t = await Av(sh); const tt = dotv(t, t);
      omega = tt ? dotv(t, sv) / tt : 0;
      x = xh.map((xi, i) => xi + omega * sh[i]); r = sv.map((si, i) => si - omega * t[i]);
      resvec.push(nrm(r)); iter = it;
      if (res(r) < best.rel) best = { rel: res(r), x: x.slice(), it };
      if (res(r) <= tol) { flag = 0; break; }
      if (omega === 0) { flag = 4; break; }
      if (it % 50 === 0) { await yieldUI(); if (ctx.I.stop) throw new MError('Operation terminated by user.'); }
    }
    if (flag) { x = best.x; iter = best.it; }
    const relres = nrm((await Av(x)).map((v2, i) => b[i] - v2)) / nb;
    if (nout < 2) ctx.out(flag === 0 ? `bicgstab converged at iteration ${iter} to a solution with relative residual ${relres.toPrecision(2)}.\n`
      : `bicgstab stopped at iteration ${iter} without converging to the desired tolerance ${tolStr(tol)}.\nThe iterate returned has relative residual ${relres.toPrecision(2)}.\n`);
    return [colVec(Array.from(x)), num(flag), num(relres), num(iter), colVec(resvec)].slice(0, Math.max(1, nout));
  };
  B.sprandn = args => { const m = S(args[0], 'sprandn'), n = args.length > 2 ? S(args[1], 'sprandn') : m, d = args.length > 2 ? S(args[2], 'sprandn') : S(args[1], 'sprandn'); const R = B.randn([num(m), num(n)]); const U = B.rand([num(m), num(n)]); for (let k = 0; k < R.n; k++) if (U.re[k] > d) R.re[k] = 0; return spFlag(R); };


  B.pinv = args => {                                     // the Moore-Penrose pseudoinverse from the SVD, singular values below tol dropped
    const A = N(args[0], 'pinv'); if (!A.n) return new Mat(A.c, A.r);
    const d = svdJacobi(A), m = A.r, n = A.c, k = Math.min(m, n);
    const tol = args.length > 1 ? S(args[1], 'pinv') : Math.max(m, n) * (d.s[0] || 0) * 2.220446049250313e-16;
    const R = new Mat(n, m);
    for (let q = 0; q < k; q++) { const sg = d.s[q]; if (!(sg > tol)) continue; for (let j = 0; j < m; j++) { const u = d.U[j + q * m] / sg; if (!u) continue; for (let i = 0; i < n; i++) R.re[i + j * n] += d.V[i + q * n] * u; } }
    return R;
  };

  /* ---- the SVD ---- */
  B.svd = (args, nout) => {
    const A = N(args[0], 'svd'); if (A.im) throw new MError('svd of a complex matrix is not supported yet.');
    const econ = args.length > 1; const m = A.r, n = A.c, k = Math.min(m, n);
    if (!A.n) return nout >= 2 ? [new Mat(m, m), new Mat(m, n), new Mat(n, n)].slice(0, nout) : new Mat(0, 1);
    const d = svdJacobi(A);
    if (nout < 2) return colVec(Array.from(d.s));
    // d.U is m×k, d.V is n×k; full output completes the larger one to square
    const take = (Q, rows, cols, full) => { const R = new Mat(rows, full); R.re.set(Q.subarray(0, rows * cols)); if (full > cols) { const ok = Array.from({ length: full }, (_, j) => j < cols); completeBasis(R.re, rows, full, ok); } return R; };
    const U = take(d.U, m, k, econ ? k : m), V = take(d.V, n, k, econ ? k : n);
    const Sg = new Mat(econ ? k : m, econ ? k : n); for (let i = 0; i < k; i++) Sg.re[i + i * Sg.r] = d.s[i];
    return [U, Sg, V].slice(0, nout);
  };

  /* ---- ODE solvers ---- */
  B.odeset = args => { const s = new Struct(); for (let k = 0; k + 1 < args.length; k += 2) s.f.set(toStr(args[k]), args[k + 1]); if (args.length === 1 && isStruct(args[0])) return new Struct(new Map(args[0].f)); return s; };
  B.odeget = args => { const s = args[0], w = toStr(args[1]).toLowerCase(); for (const [k, v] of s.f) if (k.toLowerCase() === w) return v; return args.length > 2 ? args[2] : new Mat(0, 0); };
  B.optimset = args => { const s = args.length && isStruct(args[0]) ? new Struct(new Map(args[0].f)) : new Struct(); for (let k = isStruct(args[0]) ? 1 : 0; k + 1 < args.length; k += 2) s.f.set(toStr(args[k]), args[k + 1]); return s; };
  B.optimget = B.odeget;
  const odeOpts = (o, m, span, solver) => {
    const get = w => { if (!isStruct(o)) return null; for (const [k, v] of o.f) if (k.toLowerCase() === w && v.type === 'num' && v.n) return v; return isStruct(o) ? [...o.f].find(([k]) => k.toLowerCase() === w)?.[1] ?? null : null; };
    const rt = get('reltol'), at = get('abstol'), hm = get('maxstep'), h0 = get('initialstep'), st = get('stats'), rf = get('refine'), jac = get('jacobian'), ev = get('events');
    const atol = new Float64Array(m).fill(1e-6); if (at) for (let i = 0; i < m; i++) atol[i] = at.re[at.n === 1 ? 0 : i];
    return { rtol: rt ? rt.re[0] : 1e-3, atol, hmax: hm ? hm.re[0] : 0.1 * Math.abs(span), h0: h0 ? h0.re[0] : 0, stats: !!(st && isStr(st) && /on/i.test(toStr(st))), refine: rf ? rf.re[0] : solver === 'ode45' ? 4 : 1, jac, events: ev && ev.type === 'fh' ? ev : null };
  };
  const odeOutput = (name, T, Y, YP, m, nout, ctx, stats, o, interp) => {
    if (o.stats) ctx.out(`${stats.ok} successful steps\n${stats.fail} failed attempts\n${stats.nfev} function evaluations${stats.njac !== undefined ? `\n${stats.njac} partial derivatives\n${stats.nlu} LU decompositions\n${stats.nsolve} solutions of linear systems` : ''}\n`);
    const Tm = colVec(T), Ym = new Mat(T.length, m); Y.forEach((row, i) => row.forEach((v, j) => { Ym.re[i + j * T.length] = v; }));
    if (nout === 0) {                         // MATLAB plots the solution when no output is asked for
      G.plot([Tm, Ym, str('-o')], ctx.I); return;
    }
    if (nout === 1) {                         // sol = ode45(...): the steps, with slopes for deval
      const keep = YP.map((p, i) => (p ? i : -1)).filter(i => i >= 0), K = keep.length;
      const s = new Struct(); s.f.set('solver', str(name)); s.f.set('x', rowVec(keep.map(i => T[i])));
      const Yt = new Mat(m, K), Pt = new Mat(m, K); keep.forEach((i, q) => { for (let j = 0; j < m; j++) { Yt.re[j + q * m] = Y[i][j]; Pt.re[j + q * m] = YP[i][j]; } });
      s.f.set('y', Yt); s.f.set('yp', Pt);
      const sts = new Struct(); sts.f.set('nsteps', num(stats.ok)); sts.f.set('nfailed', num(stats.fail)); sts.f.set('nfevals', num(stats.nfev)); s.f.set('stats', sts);
      void interp; return s;
    }
    if (nout > 2) {                           // [t, y, te, ye, ie]
      const ev = o.evlog || [], te = colVec(ev.map(e => e.t)), ye = new Mat(ev.length, m), ie = colVec(ev.map(e => e.i + 1));
      ev.forEach((e, r) => { for (let j = 0; j < m; j++) ye.re[r + j * ev.length] = e.y[j]; });
      return [Tm, Ym, te, ye, ie];
    }
    return [Tm, Ym];
  };
  /** event location (odeset 'Events'): [value, isterminal, direction] = events(t, y); a sign change in a step is
   *  located by bisection on the step's interpolant. Returns the terminal event, if any, as {th, y}. */
  const eventChecker = (C, ctx) => {
    const fn = C.o.events; if (!fn) return null;
    C.o.evlog = [];
    const evalE = async (t, y) => { const r = await ctx.call(fn, [num(t), colVec(Array.from(y)), ...C.extra], 3); return { v: Array.from(r[0].re), term: r[1] ? Array.from(r[1].re) : [], dirn: r[2] ? Array.from(r[2].re) : [] }; };
    let prev = null;
    return {
      async init(t, y) { prev = (await evalE(t, y)).v; },
      async step(t, h, yn, at) {
        const cur = await evalE(t + h, yn); let hit = null;
        for (let i = 0; i < cur.v.length; i++) {
          const a = prev[i], b = cur.v[i], d = cur.dirn[i] || 0;
          if (!(a * b < 0 || (b === 0 && a !== 0))) continue;
          if ((d > 0 && !(b > a)) || (d < 0 && !(b < a))) continue;
          let lo = 0, hi = 1, glo = a;
          for (let it = 0; it < 60; it++) { const mid = (lo + hi) / 2, g = (await evalE(t + mid * h, at(mid))).v[i]; if (g === 0) { lo = hi = mid; break; } if (g * glo < 0) hi = mid; else { lo = mid; glo = g; } }
          const th = hi, ye = th >= 1 ? Float64Array.from(yn) : at(th);
          C.o.evlog.push({ t: t + th * h, y: ye, i });
          if (cur.term[i] && (!hit || th < hit.th)) hit = { th, y: ye };
        }
        prev = cur.v; return hit;
      },
    };
  };
  const odeCommon = (args, ctx, solver) => {
    const f = args[0], tspan = N(args[1], solver), y0 = N(args[2], solver);
    if (tspan.n < 2) throw new MError(`${solver}: the time span must have at least two values.`);
    const opts = args.length > 3 && isStruct(args[3]) ? args[3] : null, extra = args.length > 4 ? args.slice(4) : [];
    const t0 = tspan.re[0], tf = tspan.re[tspan.n - 1], dir = Math.sign(tf - t0) || 1, m = y0.n;
    const stats = { ok: 0, fail: 0, nfev: 0 };
    const F = async (t, y) => { stats.nfev++; const r = (await ctx.call(f, [num(t), colVec(Array.from(y)), ...extra], 1))[0]; if (!r || r.type !== 'num' || r.n !== m) throw new MError(`${solver}: the function must return a column vector of length ${m}.`); return Float64Array.from(r.re); };
    const o = odeOpts(opts, m, tf - t0, solver);
    return { f, tspan, y0, t0, tf, dir, m, stats, F, o, extra };
  };
  const errNorm = (e, y, yn, o) => { let s = 0; for (let i = 0; i < e.length; i++) s = Math.max(s, Math.abs(e[i]) / Math.max(o.atol[i] / o.rtol, Math.abs(y[i]), Math.abs(yn[i]))); return s / o.rtol; };
  const startStep = (t0, tf, y, f0, o, pow) => {
    let h = Math.min(o.hmax, Math.abs(tf - t0)); if (o.h0) return Math.min(h, o.h0);
    let rh = 0; for (let i = 0; i < y.length; i++) rh = Math.max(rh, Math.abs(f0[i]) / Math.max(Math.abs(y[i]), o.atol[i] / o.rtol));
    rh /= 0.8 * o.rtol ** pow; if (h * rh > 1) h = 1 / rh; return Math.max(h, 16 * 2.2e-16 * Math.abs(t0));
  };
  /** collect output: either at every step (with `refine` extra points) or at the requested times */
  const collector = (C, hermite) => {
    const T = [C.t0], Y = [Float64Array.from(C.y0.re)], YP = [null];
    let q = 1;
    return {
      T, Y, YP,
      add(t, h, y, yn, f0, f1, dense) {
        const at = th => (dense ? dense(th) : hermite(y, yn, f0, f1, h, th));
        if (C.tspan.n > 2) {
          while (q < C.tspan.n && (C.tspan.re[q] - (t + h)) * C.dir <= 1e-12 * Math.abs(C.tspan.re[q])) { const th = (C.tspan.re[q] - t) / h; T.push(C.tspan.re[q]); Y.push(th >= 1 - 1e-14 ? Float64Array.from(yn) : at(th)); YP.push(null); q++; }
        } else {
          for (let r = 1; r < C.o.refine; r++) { const th = r / C.o.refine; T.push(t + th * h); Y.push(at(th)); YP.push(null); }
          T.push(t + h); Y.push(Float64Array.from(yn)); YP.push(f1);
        }
      },
    };
  };
  const hermite = (y, yn, f0, f1, h, s) => { const out = new Float64Array(y.length); for (let i = 0; i < y.length; i++) out[i] = (1 - s) ** 2 * (1 + 2 * s) * y[i] + s * s * (3 - 2 * s) * yn[i] + s * (1 - s) ** 2 * h * f0[i] - s * s * (1 - s) * h * f1[i]; return out; };
  const tooMany = (solver, t, stiffHint) => new MError(`${solver}: stopped after ${STEP_LIMIT} steps at t = ${t.toPrecision(6)}.${stiffHint ? ' The problem may be stiff: try ode15s or ode23s.' : ''}`);
  const STEP_LIMIT = 200000;

  /** explicit Runge–Kutta pairs with FSAL: Dormand–Prince 5(4) (ode45) and Bogacki–Shampine 3(2) (ode23) */
  const explicitRK = solver => async (args, nout, ctx) => {
    const C = odeCommon(args, ctx, solver), { F, o, dir, tf, m, stats } = C;
    const DP = solver === 'ode45';
    const c = DP ? [0, 1 / 5, 3 / 10, 4 / 5, 8 / 9, 1, 1] : [0, 1 / 2, 3 / 4, 1];
    const a = DP ? [[], [1 / 5], [3 / 40, 9 / 40], [44 / 45, -56 / 15, 32 / 9], [19372 / 6561, -25360 / 2187, 64448 / 6561, -212 / 729], [9017 / 3168, -355 / 33, 46732 / 5247, 49 / 176, -5103 / 18656], [35 / 384, 0, 500 / 1113, 125 / 192, -2187 / 6784, 11 / 84]]
      : [[], [1 / 2], [0, 3 / 4], [2 / 9, 1 / 3, 4 / 9]];
    const E = DP ? [71 / 57600, 0, -71 / 16695, 71 / 1920, -17253 / 339200, 22 / 525, -1 / 40] : [-5 / 72, 1 / 12, 1 / 9, -1 / 8];
    const pow = DP ? 1 / 5 : 1 / 3, stages = c.length;
    let t = C.t0, y = Float64Array.from(C.y0.re), f0 = await F(t, y);
    let h = startStep(t, tf, y, f0, o, pow) * dir;
    const out = collector(C, hermite); out.YP[0] = f0;
    const evc = eventChecker(C, ctx); if (evc) await evc.init(t, y);
    // Dormand–Prince continuous extension (as MATLAB's ntrp45)
    const BI = [[1, -183 / 64, 37 / 12, -145 / 128], [0, 0, 0, 0], [0, 1500 / 371, -1000 / 159, 1000 / 371], [0, -125 / 32, 125 / 12, -375 / 64], [0, 9477 / 3392, -729 / 106, 25515 / 6784], [0, -11 / 7, 11 / 3, -55 / 28], [0, 3 / 2, -4, 5 / 2]];
    while ((tf - t) * dir > 1e-13 * Math.max(1, Math.abs(tf))) {
      const hmin = 16 * 2.2e-16 * Math.abs(t);
      h = dir * Math.min(Math.abs(h), o.hmax); if (Math.abs(h) < hmin) h = hmin * dir;
      if ((t + h - tf) * dir > 0 || Math.abs(tf - t - h) < 1e-12 * Math.abs(h)) h = tf - t;
      const K = [f0];
      for (let s = 1; s < stages; s++) { const ys = new Float64Array(m); for (let i = 0; i < m; i++) { let acc = y[i]; for (let j = 0; j < s; j++) acc += h * a[s][j] * K[j][i]; ys[i] = acc; } K.push(await F(t + c[s] * h, ys)); }
      const yn = new Float64Array(m); const last = a[stages - 1];
      for (let i = 0; i < m; i++) { let acc = y[i]; for (let j = 0; j < last.length; j++) acc += h * last[j] * K[j][i]; yn[i] = acc; }
      // FSAL: the last stage was evaluated at (t+h, yn) for both pairs
      const e = new Float64Array(m); for (let i = 0; i < m; i++) { let acc = 0; for (let j = 0; j < stages; j++) acc += E[j] * K[j][i]; e[i] = h * acc; }
      const err = errNorm(e, y, yn, o);
      if (err <= 1 || Math.abs(h) <= hmin) {
        const dense = DP ? th => { const r = new Float64Array(m); const b = BI.map(row => th * (row[0] + th * (row[1] + th * (row[2] + th * row[3])))); for (let i = 0; i < m; i++) { let acc = y[i]; for (let j = 0; j < 7; j++) acc += h * b[j] * K[j][i]; r[i] = acc; } return r; } : null;
        if (evc) {
          const at = th => (dense ? dense(th) : hermite(y, yn, f0, K[stages - 1], h, th));
          const hit = await evc.step(t, h, yn, at);
          if (hit) { stats.ok++; out.T.push(t + hit.th * h); out.Y.push(Float64Array.from(hit.y)); out.YP.push(null); break; }   // terminal event: stop here
        }
        out.add(t, h, y, yn, f0, K[stages - 1], dense);
        t += h; y = yn; f0 = K[stages - 1]; stats.ok++;
        h *= Math.min(5, 0.8 * (err ? err ** -pow : 5));
        if (stats.ok % 300 === 0) { await yieldUI(); if (ctx.I.stop) throw new MError('Operation terminated by user.'); }
        if (stats.ok >= STEP_LIMIT) throw tooMany(solver, t, true);
      } else { stats.fail++; h *= Math.max(0.1, 0.8 * err ** -pow); }
    }
    return odeOutput(solver, out.T, out.Y, out.YP, m, nout, ctx, stats, o);
  };
  B.ode45 = explicitRK('ode45'); B.ode23 = explicitRK('ode23'); B.ode113 = B.ode45; B.ode78 = B.ode89 = B.ode45;

  /** Rosenbrock (2,3) method of Shampine & Reichelt, the method of MATLAB's ode23s, for stiff problems.
   *  ode15s (a BDF code in MATLAB) uses the same method here. */
  const rosenbrock = solver => async (args, nout, ctx) => {
    const C = odeCommon(args, ctx, solver), { F, o, dir, tf, m, stats } = C;
    Object.assign(stats, { njac: 0, nlu: 0, nsolve: 0 });
    const d = 1 / (2 + Math.SQRT2), e32 = 6 + Math.SQRT2;
    const jacobian = async (t, y, fy) => {
      stats.njac++;
      if (o.jac && o.jac.type === 'num' && o.jac.n === m * m) return O.toRows(o.jac);
      if (o.jac && o.jac.type === 'fh') return O.toRows((await ctx.call(o.jac, [num(t), colVec(Array.from(y)), ...C.extra], 1))[0]);
      const J = Array.from({ length: m }, () => new Array(m).fill(0));
      for (let j = 0; j < m; j++) {
        const del = Math.sqrt(2.2e-16) * Math.max(Math.abs(y[j]), o.atol[j] / o.rtol, 1e-5); const yj = Float64Array.from(y); yj[j] += del;
        const fj = await F(t, yj); for (let i = 0; i < m; i++) J[i][j] = (fj[i] - fy[i]) / del;
      }
      return J;
    };
    const luSolver = W => { stats.nlu++; const D = O.luDecomp(W); return b => { stats.nsolve++; const n = b.length, yv = D.piv.map(p => b[p]); for (let i = 0; i < n; i++) for (let k = 0; k < i; k++) yv[i] -= D.lu[i][k] * yv[k]; for (let i = n - 1; i >= 0; i--) { for (let k = i + 1; k < n; k++) yv[i] -= D.lu[i][k] * yv[k]; yv[i] /= D.lu[i][i]; } return Float64Array.from(yv); }; };
    let t = C.t0, y = Float64Array.from(C.y0.re), f0 = await F(t, y);
    let h = startStep(t, tf, y, f0, o, 1 / 3) * dir;
    const out = collector(C, hermite); out.YP[0] = f0;
    let J = await jacobian(t, y, f0), Jfresh = true;
    while ((tf - t) * dir > 1e-13 * Math.max(1, Math.abs(tf))) {
      const hmin = 16 * 2.2e-16 * Math.abs(t);
      h = dir * Math.min(Math.abs(h), o.hmax); if (Math.abs(h) < hmin) h = hmin * dir;
      if ((t + h - tf) * dir > 0 || Math.abs(tf - t - h) < 1e-12 * Math.abs(h)) h = tf - t;
      const dt = Math.sqrt(2.2e-16) * Math.max(Math.abs(t), Math.abs(h)) * dir; const ft = await F(t + dt, y); const T = f0.map((v, i) => (ft[i] - v) / dt);
      const W = J.map((row, i) => row.map((v, j) => (i === j ? 1 : 0) - h * d * v));
      const solve = luSolver(W);
      const k1 = solve(f0.map((v, i) => v + h * d * T[i]));
      const f1 = await F(t + 0.5 * h, y.map((v, i) => v + 0.5 * h * k1[i]));
      const k2 = solve(f1.map((v, i) => v - k1[i])).map((v, i) => v + k1[i]);
      const yn = y.map((v, i) => v + h * k2[i]);
      const f2 = await F(t + h, yn);
      const k3 = solve(f2.map((v, i) => v - e32 * (k2[i] - f1[i]) - 2 * (k1[i] - f0[i]) + h * d * T[i]));
      const e = k1.map((v, i) => (h / 6) * (v - 2 * k2[i] + k3[i]));
      const err = errNorm(e, y, yn, o);
      if (err <= 1 || Math.abs(h) <= hmin) {
        const dense = th => { const a1 = th * (1 - th) / (1 - 2 * d), a2 = th * (th - 2 * d) / (1 - 2 * d); return y.map((v, i) => v + h * (a1 * k1[i] + a2 * k2[i])); };
        out.add(t, h, y, yn, f0, f2, dense);
        t += h; y = yn; f0 = f2; stats.ok++;
        h *= Math.min(5, 0.8 * (err ? err ** (-1 / 3) : 5));
        J = await jacobian(t, y, f0); Jfresh = true;
        if (stats.ok % 100 === 0) { await yieldUI(); if (ctx.I.stop) throw new MError('Operation terminated by user.'); }
        if (stats.ok >= STEP_LIMIT) throw tooMany(solver, t, false);
      } else {
        stats.fail++; h *= Math.max(0.1, 0.8 * err ** (-1 / 3));
        if (!Jfresh) { J = await jacobian(t, y, f0); Jfresh = true; }
      }
    }
    return odeOutput(solver, out.T, out.Y, out.YP, m, nout, ctx, stats, o);
  };
  B.ode23s = rosenbrock('ode23s'); B.ode15s = rosenbrock('ode15s'); B.ode23t = B.ode23tb = rosenbrock('ode23t');
  B.deval = args => {
    const [sol, tq] = isStruct(args[0]) ? [args[0], N(args[1], 'deval')] : [args[1], N(args[0], 'deval')];
    const X = sol.f.get('x').re, Yt = sol.f.get('y'), P = sol.f.get('yp'), m = Yt.r, R = new Mat(m, tq.n);
    for (let q = 0; q < tq.n; q++) {
      const t = tq.re[q]; let k = 0; while (k < X.length - 2 && (X[k + 1] - t) * (X[X.length - 1] - X[0]) < 0) k++;
      const h = X[k + 1] - X[k], s = h ? (t - X[k]) / h : 0;
      for (let i = 0; i < m; i++) { const y0 = Yt.re[i + k * m], y1 = Yt.re[i + (k + 1) * m]; const p0 = P ? P.re[i + k * m] : 0, p1 = P ? P.re[i + (k + 1) * m] : 0; R.re[i + q * m] = P && Number.isFinite(p0) && Number.isFinite(p1) ? hermite([y0], [y1], [p0], [p1], h, s)[0] : y0 + s * (y1 - y0); }
    }
    return R;
  };




  B.vecnorm = args => {                                 // norms of the columns (or rows, dim = 2)
    const A = N(args[0], 'vecnorm'), p = args.length > 1 && args[1].n ? S(args[1], 'vecnorm') : 2, dim = args.length > 2 ? S(args[2], 'vecnorm') : (A.r === 1 ? 2 : 1);
    const nrm = xs => (p === Infinity ? Math.max(...xs.map(Math.abs)) : p === 1 ? xs.reduce((s, x) => s + Math.abs(x), 0) : Math.pow(xs.reduce((s, x) => s + Math.abs(x) ** p, 0), 1 / p));
    if (dim === 1) { const R = new Mat(1, A.c); for (let j = 0; j < A.c; j++) R.re[j] = nrm(Array.from(A.re.subarray(j * A.r, (j + 1) * A.r))); return R; }
    const R = new Mat(A.r, 1); for (let i = 0; i < A.r; i++) { const xs = []; for (let j = 0; j < A.c; j++) xs.push(A.re[i + j * A.r]); R.re[i] = nrm(xs); } return R;
  };

  /* ---- comparisons ---- */
  const same = (a, b, nanEq) => {
    if (a.type !== b.type) return false;
    if (a.type === 'num') { if (a.r !== b.r || a.c !== b.c) return false; for (let k = 0; k < a.n; k++) { const x = a.re[k], y = b.re[k]; if (x !== y && !(nanEq && Number.isNaN(x) && Number.isNaN(y))) return false; const u = a.im ? a.im[k] : 0, v = b.im ? b.im[k] : 0; if (u !== v) return false; } return true; }
    if (a.type === 'cell') return a.r === b.r && a.c === b.c && a.d.every((x, k) => same(x, b.d[k], nanEq));
    if (a.type === 'struct') return a.f.size === b.f.size && [...a.f].every(([k, v]) => b.f.has(k) && same(v, b.f.get(k), nanEq));
    return a === b;
  };
  B.isequal = args => bool(args.slice(1).every(b => same(args[0], b, false)));
  B.isequaln = args => bool(args.slice(1).every(b => same(args[0], b, true)));
  if (!B.randperm) B.randperm = args => { const n = S(args[0], 'randperm'), p = Array.from({ length: n }, (_, i) => i + 1); for (let i = n - 1; i > 0; i--) { const j = Math.floor(B.rand([]).re[0] * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; } return rowVec(args.length > 1 ? p.slice(0, S(args[1], 'randperm')) : p); };

  /* ---- special functions ---- */
  const besselJ = (nu, x) => {
    if (x === 0) return nu === 0 ? 1 : 0;
    if (Number.isInteger(nu) && nu < 0) return (nu % 2 ? -1 : 1) * besselJ(-nu, x);
    if (Number.isInteger(nu) && Math.abs(x) > nu && Math.abs(x) > 2) {     // (1/π)∫₀^π cos(nτ − x sin τ) dτ: the trapezoid rule converges geometrically
      const N = 2 * Math.ceil(Math.abs(x) + nu) + 64; let sum = 0;
      for (let k = 0; k <= N; k++) { const t = Math.PI * k / N; sum += (k === 0 || k === N ? 0.5 : 1) * Math.cos(nu * t - x * Math.sin(t)); }
      return sum / N;
    }
    let term = (x / 2) ** nu / gammaFn(nu + 1), s = term;                    // the power series: no cancellation when ν ≥ |x|
    for (let k = 1; k < 500; k++) { term *= -(x * x / 4) / (k * (k + nu)); s += term; if (Math.abs(term) < 1e-17 * Math.abs(s)) break; }
    return s;
  };
  const gammaFn = z => { if (Number.isInteger(z) && z > 0 && z < 171) { let p = 1; for (let k = 2; k < z; k++) p *= k; return p; } const g = 7, c = [0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7]; if (z < 0.5) return Math.PI / (Math.sin(Math.PI * z) * gammaFn(1 - z)); z -= 1; let a = c[0]; const t = z + g + 0.5; for (let k = 1; k < 9; k++) a += c[k] / (z + k); return Math.sqrt(2 * Math.PI) * t ** (z + 0.5) * Math.exp(-t) * a; };
  B.besselj = args => { const nu = N(args[0], 'besselj'), X = N(args[1], 'besselj'), big = nu.n > X.n ? nu : X, R = new Mat(big.r, big.c); for (let k = 0; k < R.n; k++) R.re[k] = besselJ(nu.re[nu.n === 1 ? 0 : k], X.re[X.n === 1 ? 0 : k]); return R; };
  B.ellipke = (args, nout) => {                       // complete elliptic integrals K(m), E(m) by the AGM (m = k²)
    const M = N(args[0], 'ellipke'), K = new Mat(M.r, M.c), E = new Mat(M.r, M.c);
    for (let i = 0; i < M.n; i++) {
      const m = M.re[i]; if (m === 1) { K.re[i] = Infinity; E.re[i] = 1; continue; } if (!(m >= 0 && m < 1)) { K.re[i] = E.re[i] = NaN; continue; }
      let a = 1, b = Math.sqrt(1 - m), c = Math.sqrt(m), sum = c * c / 2, pw = 0.5;
      for (let k = 0; k < 60 && Math.abs(c) > 1e-17; k++) { const an = (a + b) / 2; c = (a - b) / 2; b = Math.sqrt(a * b); a = an; pw *= 2; sum += pw * c * c; }
      K.re[i] = Math.PI / (2 * a); E.re[i] = K.re[i] * (1 - sum);
    }
    return nout >= 2 ? [K, E] : K;
  };

  /* ---- matrix functions ---- */
  B.null = args => { const A = N(args[0], 'null'); const d = svdJacobi(A.r < A.c ? padRows(A, A.c) : A), tol = Math.max(A.r, A.c) * (d.s[0] || 0) * 2.22e-16; const r = Array.from(d.s).filter(x => x > tol).length, n = A.c, R = new Mat(n, n - r); for (let j = r; j < n; j++) for (let i = 0; i < n; i++) R.re[i + (j - r) * n] = d.V[i + j * n]; return R; };
  const padRows = (A, m) => { const R = new Mat(m, A.c); for (let j = 0; j < A.c; j++) for (let i = 0; i < A.r; i++) R.re[i + j * m] = A.re[i + j * A.r]; return R; };
  B.orth = args => { const A = N(args[0], 'orth'); const d = svdJacobi(A), tol = Math.max(A.r, A.c) * (d.s[0] || 0) * 2.22e-16; const r = Array.from(d.s).filter(x => x > tol).length, m = A.r, R = new Mat(m, r); R.re.set(d.U.subarray(0, m * r)); return R; };
  B.expm = args => {                                    // scaling and squaring with the [6/6] Padé approximant
    const A = N(args[0], 'expm'), n = A.r; let nrm = 0; for (let i = 0; i < n; i++) { let r = 0; for (let j = 0; j < n; j++) r += Math.abs(A.re[i + j * n]); nrm = Math.max(nrm, r); }
    const sexp = Math.max(0, Math.ceil(Math.log2(nrm || 1)) + 1), X = O.times(A, num(2 ** -sexp)), c = [1, 1 / 2, 5 / 44, 1 / 66, 1 / 792, 1 / 15840, 1 / 665280];
    let Nm = O.identity(n), Dm = O.identity(n), P = O.identity(n);
    for (let k = 1; k <= 6; k++) { P = O.mtimes(X, P); Nm = O.plus(Nm, O.times(P, num(c[k]))); Dm = O.plus(Dm, O.times(P, num((k % 2 ? -1 : 1) * c[k]))); }
    let E = O.mldivide(Dm, Nm); for (let k = 0; k < sexp; k++) E = O.mtimes(E, E); return E;
  };

  /* ---- grids for the Laplacian: numgrid and delsq, as MATLAB ---- */
  B.numgrid = args => {
    const R = toStr(args[0]).toUpperCase(), n = S(args[1], 'numgrid'), G = new Mat(n, n);
    const xs = Array.from({ length: n }, (_, j) => (j === 0 ? -1 : j === n - 1 ? 1 : (-(n - 3) + 2 * (j - 1)) / (n - 1)));
    const inside = (x, y) => x > -1 && x < 1 && y > -1 && y < 1 && (R === 'S' ? true : R === 'L' ? (x > 0 || y > 0) : R === 'C' ? ((x + 1) ** 2 + (y + 1) ** 2 > 1) : R === 'D' ? x * x + y * y < 1 : R === 'A' ? (x * x + y * y < 1 && x * x + y * y > 1 / 3) : true);
    if (!'SLCDA'.includes(R)) throw new MError(`numgrid: region '${R}' is not available here (S, L, C, D, A are).`);
    let k = 0; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = xs[j], y = xs[n - 1 - i]; if (inside(x, y)) G.re[i + j * n] = ++k; }
    return G;
  };
  B.delsq = args => {
    const G = N(args[0], 'delsq'), m = G.r, n = G.c; let K = 0; for (const v of G.re) K = Math.max(K, v);
    const A = new Mat(K, K), at = (i, j) => (i >= 0 && i < m && j >= 0 && j < n ? G.re[i + j * m] : 0);
    for (let j = 0; j < n; j++) for (let i = 0; i < m; i++) {
      const p = at(i, j); if (!p) continue; A.re[(p - 1) * (K + 1)] = 4;
      for (const [di, dj] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) { const q = at(i + di, j + dj); if (q) A.re[(p - 1) + (q - 1) * K] = -1; }
    }
    return spFlag(A);
  };

  /* ---- eigs: a few eigenvalues of a symmetric matrix by subspace iteration with Rayleigh–Ritz ---- */
  const jacobiSym = a => {                               // small dense symmetric eigenproblem: [values, vectors as columns]
    const n = a.length, A = a.map(r => r.slice()), V = a.map((r, i) => r.map((_, j) => +(i === j)));
    for (let sweep = 0; sweep < 100; sweep++) {
      let off = 0; for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) off += A[i][j] ** 2; if (off < 1e-30) break;
      for (let p = 0; p < n; p++) for (let q = p + 1; q < n; q++) {
        if (Math.abs(A[p][q]) < 1e-300) continue;
        const th = (A[q][q] - A[p][p]) / (2 * A[p][q]), t = Math.sign(th || 1) / (Math.abs(th) + Math.sqrt(th * th + 1)), c = 1 / Math.sqrt(t * t + 1), s = t * c;
        for (let k = 0; k < n; k++) { const x = A[k][p], y = A[k][q]; A[k][p] = c * x - s * y; A[k][q] = s * x + c * y; }
        for (let k = 0; k < n; k++) { const x = A[p][k], y = A[q][k]; A[p][k] = c * x - s * y; A[q][k] = s * x + c * y; }
        for (let k = 0; k < n; k++) { const x = V[k][p], y = V[k][q]; V[k][p] = c * x - s * y; V[k][q] = s * x + c * y; }
      }
    }
    return [A.map((r, i) => r[i]), V];
  };
  B.eigs = async (args, nout, ctx) => {
    const A = N(args[0], 'eigs'), n = A.r;
    let k = args.length > 1 && !isStr(args[1]) ? Math.min(n, S(args[1], 'eigs')) : Math.min(6, n);
    const sig = args.length > 2 ? (isStr(args[2]) ? toStr(args[2]).toLowerCase() : S(args[2], 'eigs')) : 'largestabs';
    for (let i = 0; i < n; i++) for (let j = 0; j < i; j++) if (Math.abs(A.re[i + j * n] - A.re[j + i * n]) > 1e-12 * (Math.abs(A.re[i + j * n]) + 1)) throw new MError('eigs: only symmetric matrices are supported here; use eig.');
    const small = sig === 'sm' || sig === 'smallestabs', shift = typeof sig === 'number' ? sig : small ? 0 : null;
    if (n <= 60) {                                        // small: all eigenvalues densely
      const [w, V] = jacobiSym(O.toRows(A)); let idx = w.map((_, i) => i);
      idx.sort((a, b) => (shift !== null ? Math.abs(w[a] - shift) - Math.abs(w[b] - shift) : sig === 'sa' || sig === 'smallestreal' ? w[a] - w[b] : sig === 'la' || sig === 'largestreal' ? w[b] - w[a] : Math.abs(w[b]) - Math.abs(w[a])));
      idx = idx.slice(0, k); const d = idx.map(i => w[i]);
      if (nout < 2) return colVec(d);
      const Vm = new Mat(n, k); idx.forEach((i, c) => { for (let r = 0; r < n; r++) Vm.re[r + c * n] = V[r][i]; }); const D = new Mat(k, k); d.forEach((v, i) => { D.re[i + i * k] = v; });
      return [Vm, D];
    }
    const p = Math.min(n, Math.max(2 * k, k + 8));
    const As = shift !== null ? O.minus(A, O.times(O.identity(n), num(shift))) : null;
    const Ac = csr(A), mulA = X => { const R = new Mat(n, X.c), y = new Float64Array(n); for (let c = 0; c < X.c; c++) { spmv(Ac, X.re.subarray(c * n, (c + 1) * n), y); R.re.set(y, c * n); } return R; };
    const apply = X => (As ? O.mldivide(As, X) : mulA(X));
    let X = new Mat(n, p); for (let q = 0; q < X.n; q++) X.re[q] = Math.sin(q * 1.618 + 0.3) + (q % (n + 1) === 0 ? 1 : 0);
    let w = [], Vr = null, its = 400;
    for (let it = 0; it < 400; it++) {
      X = apply(X);
      const Q = B.orth([X]); if (Q.c < k) throw new MError('eigs: the subspace collapsed.');
      const AQ = mulA(Q), T = O.toRows(O.mtimes(O.transpose(Q), AQ)), [ev, U] = jacobiSym(T);
      let idx = ev.map((_, i) => i); idx.sort((a, b) => (shift !== null ? Math.abs(ev[a] - shift) - Math.abs(ev[b] - shift) : Math.abs(ev[b]) - Math.abs(ev[a])));
      const Um = new Mat(Q.c, Q.c); idx.forEach((i, c) => { for (let r = 0; r < Q.c; r++) Um.re[r + c * Q.c] = U[r][i]; });
      Vr = O.mtimes(Q, Um); w = idx.map(i => ev[i]); X = Vr;
      let res = 0, scale = Math.max(...w.map(Math.abs)) || 1;
      const AV = mulA(Vr);
      for (let c = 0; c < k; c++) { let r2 = 0; for (let r = 0; r < n; r++) r2 += (AV.re[r + c * n] - w[c] * Vr.re[r + c * n]) ** 2; res = Math.max(res, Math.sqrt(r2)); }
      if (res < 1e-10 * scale) { its = it + 1; break; }
      if (it % 10 === 9) { await yieldUI(); if (ctx.I.stop) throw new MError('Operation terminated by user.'); }
    }
    const d = w.slice(0, k);
    if (nout < 2) return colVec(d);
    const Vm = new Mat(n, k); Vm.re.set(Vr.re.subarray(0, n * k)); const D = new Mat(k, k); d.forEach((v, i) => { D.re[i + i * k] = v; });
    return [Vm, D];
  };

  /* ---- dde23: delay differential equations y'(t) = f(t, y(t), y(t − τ₁), …) with constant lags ---- */
  B.dde23 = async (args, nout, ctx) => {
    const f = args[0], lags = Array.from(N(args[1], 'dde23').re), hist = args[2], tspan = N(args[3], 'dde23');
    const opts = args.length > 4 && isStruct(args[4]) ? args[4] : null, og = w => { if (!opts) return null; for (const [k, v] of opts.f) if (k.toLowerCase() === w && v.type === 'num' && v.n) return v; return null; };
    const rtol = og('reltol') ? og('reltol').re[0] : 1e-3, atolv = og('abstol'), t0 = tspan.re[0], tf = tspan.re[tspan.n - 1];
    let y0;
    const histAt = async t => {
      if (hist.type === 'fh') return Float64Array.from((await ctx.call(hist, [num(t)], 1))[0].re);
      if (isStruct(hist)) return Float64Array.from(B.deval([hist, num(t)]).re);
      return Float64Array.from(hist.re);
    };
    y0 = await histAt(t0); const m = y0.length, atol = new Float64Array(m).fill(atolv ? atolv.re[0] : 1e-6);
    const T = [t0], Y = [y0], Fv = [];
    const past = async t => {                              // y(t) from the history or the steps taken so far (cubic Hermite)
      if (t <= t0) return histAt(t);
      let lo = 0, hi = T.length - 1; if (t >= T[hi]) return Y[hi];
      while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (T[mid] <= t) lo = mid; else hi = mid; }
      const h = T[hi] - T[lo], s = (t - T[lo]) / h; return hermite(Y[lo], Y[hi], Fv[lo], Fv[hi], h, s);
    };
    let nfev = 0;
    const F = async (t, y, tAhead, yAhead) => {
      const Z = new Mat(m, lags.length);
      for (let j = 0; j < lags.length; j++) { const tj = t - lags[j]; const zj = tAhead !== undefined && tj > T[T.length - 1] ? yAhead : await past(tj); for (let i = 0; i < m; i++) Z.re[i + j * m] = zj[i]; }
      nfev++; return Float64Array.from((await ctx.call(f, [num(t), colVec(Array.from(y)), Z], 1))[0].re);
    };
    Fv.push(await F(t0, y0));
    const minlag = Math.min(...lags.filter(l => l > 0)), hmax = Math.min(0.1 * (tf - t0), minlag);
    let t = t0, y = y0, h = Math.min(hmax, 0.01 * (tf - t0)), steps = 0;
    const a = [[], [1 / 2], [0, 3 / 4], [2 / 9, 1 / 3, 4 / 9]], c = [0, 1 / 2, 3 / 4, 1], E = [-5 / 72, 1 / 12, 1 / 9, -1 / 8];
    while (t < tf - 1e-12 * Math.abs(tf)) {
      if (t + h > tf) h = tf - t;
      const K = [Fv[Fv.length - 1]];
      for (let s = 1; s < 4; s++) { const ys = y.map((yi, i) => yi + h * a[s].reduce((acc, aij, j) => acc + aij * K[j][i], 0)); K.push(await F(t + c[s] * h, ys, t + h, ys)); }
      const yn = y.map((yi, i) => yi + h * (2 / 9 * K[0][i] + 1 / 3 * K[1][i] + 4 / 9 * K[2][i]));
      const e = yn.map((_, i) => h * E.reduce((acc, ej, j) => acc + ej * K[j][i], 0));
      const err = errNorm(e, y, yn, { atol, rtol });
      if (err <= 1 || h < 1e-12 * Math.max(1, Math.abs(t))) {
        t += h; y = yn; T.push(t); Y.push(yn); Fv.push(K[3]); steps++;
        h = Math.min(hmax, h * Math.min(5, 0.8 * (err ? err ** (-1 / 3) : 5)));
        if (steps % 200 === 0) { await yieldUI(); if (ctx.I.stop) throw new MError('Operation terminated by user.'); }
        if (steps > STEP_LIMIT) throw new MError('dde23: too many steps.');
      } else h *= Math.max(0.1, 0.8 * err ** (-1 / 3));
    }
    const sol = new Struct(); sol.f.set('solver', str('dde23')); sol.f.set('x', rowVec(T));
    const Ym = new Mat(m, T.length), Pm = new Mat(m, T.length); T.forEach((_, q) => { for (let i = 0; i < m; i++) { Ym.re[i + q * m] = Y[q][i]; Pm.re[i + q * m] = Fv[q][i]; } });
    sol.f.set('y', Ym); sol.f.set('yp', Pm); sol.f.set('history', hist);
    const sts = new Struct(); sts.f.set('nsteps', num(steps)); sts.f.set('nfevals', num(nfev)); sol.f.set('stats', sts);
    return sol;
  };

  /* ---- Nelder–Mead ---- */
  B.fminsearch = async (args, nout, ctx) => {
    const f = args[0], x0 = N(args[1], 'fminsearch'), n = x0.n, opts = args.length > 2 && isStruct(args[2]) ? args[2] : null;
    const og = w => { if (!opts) return null; for (const [k, v] of opts.f) if (k.toLowerCase() === w && v.type === 'num' && v.n) return v.re[0]; return null; };
    const tolx = og('tolx') ?? 1e-4, tolf = og('tolfun') ?? 1e-4, maxit = og('maxiter') ?? 200 * n, maxf = og('maxfunevals') ?? 200 * n;
    let nf = 0; const fv = async x => { nf++; const r = (await ctx.call(f, [Object.assign(new Mat(x0.r, x0.c), { re: Float64Array.from(x) })], 1))[0]; return r.re[0]; };
    let P = [Float64Array.from(x0.re)];
    for (let i = 0; i < n; i++) { const v = Float64Array.from(x0.re); v[i] = v[i] ? 1.05 * v[i] : 0.00025; P.push(v); }
    let Fv = []; for (const p of P) Fv.push(await fv(p));
    let it = 0;
    while (it < maxit && nf < maxf) {
      const ord = Fv.map((v, i) => i).sort((a, b) => Fv[a] - Fv[b]); P = ord.map(i => P[i]); Fv = ord.map(i => Fv[i]);
      let dx = 0; for (let k = 1; k <= n; k++) for (let i = 0; i < n; i++) dx = Math.max(dx, Math.abs(P[k][i] - P[0][i]));
      if (Math.max(...Fv.map(v => Math.abs(v - Fv[0]))) <= tolf && dx <= tolx) break;
      it++;
      const xb = new Float64Array(n); for (let k = 0; k < n; k++) for (let i = 0; i < n; i++) xb[i] += P[k][i] / n;
      const pt = c => xb.map((v, i) => v + c * (v - P[n][i]));
      const xr = pt(1), fr = await fv(xr);
      if (fr < Fv[0]) { const xe = pt(2), fe = await fv(xe); if (fe < fr) { P[n] = xe; Fv[n] = fe; } else { P[n] = xr; Fv[n] = fr; } }
      else if (fr < Fv[n - 1]) { P[n] = xr; Fv[n] = fr; }
      else {
        const outside = fr < Fv[n], xc = pt(outside ? 0.5 : -0.5), fc = await fv(xc);
        if (fc < (outside ? fr : Fv[n])) { P[n] = xc; Fv[n] = fc; }
        else for (let k = 1; k <= n; k++) { P[k] = P[k].map((v, i) => P[0][i] + 0.5 * (v - P[0][i])); Fv[k] = await fv(P[k]); }
      }
    }
    const ib = Fv.indexOf(Math.min(...Fv)), X = Object.assign(new Mat(x0.r, x0.c), { re: Float64Array.from(P[ib]) });
    const o = new Struct(); o.f.set('iterations', num(it)); o.f.set('funcCount', num(nf)); o.f.set('algorithm', str('Nelder-Mead simplex direct search')); o.f.set('message', str(it < maxit && nf < maxf ? 'Optimization terminated: the current x satisfies the termination criteria.' : 'Exiting: Maximum number of iterations or function evaluations exceeded.'));
    return [X, num(Fv[ib]), num(it < maxit && nf < maxf ? 1 : 0), o].slice(0, Math.max(1, nout));
  };

  /* ---- signal processing ---- */
  B.fft = args => fftApply(args, false, 'fft');
  B.ifft = args => fftApply(args, true, 'ifft');
  // 2-D transforms: along the columns, then along the rows; fft2(X, m, n) pads or truncates to m×n first
  const fft2Apply = (args, inv, name) => {
    const X = N(args[0], name), m = args.length > 2 ? S(args[1], name) : X.r, n = args.length > 2 ? S(args[2], name) : X.c;
    const A = fftApply([X, num(m)], inv, name);
    const R = O.transpose(fftApply([O.transpose(A, false), num(n)], inv, name), false);
    return R;
  };
  B.fft2 = args => fft2Apply(args, false, 'fft2');
  B.ifft2 = args => fft2Apply(args, true, 'ifft2');
  B.fftshift = args => { const A = N(args[0], 'fftshift'); return shiftVec(A, Math.floor((A.r === 1 ? A.c : A.r) / 2)); };
  B.ifftshift = args => { const A = N(args[0], 'ifftshift'); return shiftVec(A, -Math.floor((A.r === 1 ? A.c : A.r) / 2)); };
  B.hann = B.hanning = windowFn('hann'); B.hamming = windowFn('hamming'); B.blackman = windowFn('blackman'); B.rectwin = windowFn('rect');
  B.filter = args => {
    const b = Array.from(N(args[0], 'filter').re), a = Array.from(N(args[1], 'filter').re), X = N(args[2], 'filter');
    if (!a[0]) throw new MError('filter: the first coefficient of a must not be zero.');
    const zi = args.length > 3 && args[3].n ? Array.from(args[3].re) : null;
    return fromCols(X, colsOf(X).map(x => filt(b, a, x, zi)));
  };
  B.filtfilt = args => {
    const b = Array.from(N(args[0], 'filtfilt').re), a = Array.from(N(args[1], 'filtfilt').re), X = N(args[2], 'filtfilt');
    const nf = 3 * (Math.max(a.length, b.length) - 1);
    return fromCols(X, colsOf(X).map(x => {
      const n = x.length, p = Math.min(nf, n - 1), ext = new Float64Array(n + 2 * p);    // odd reflection at both ends
      for (let i = 0; i < p; i++) { ext[i] = 2 * x[0] - x[p - i]; ext[n + p + i] = 2 * x[n - 1] - x[n - 2 - i]; }
      ext.set(x, p);
      let y = filt(b, a, ext); y.reverse(); y = filt(b, a, y); y.reverse();
      return y.slice(p, p + n);
    }));
  };
  B.butter = (args, nout) => {
    const n = S(args[0], 'butter'), W = Array.from(N(args[1], 'butter').re);
    let type = args.length > 2 && isStr(args[2]) ? toStr(args[2]).toLowerCase() : (W.length === 2 ? 'bandpass' : 'low');
    if (type === 'bandstop') type = 'stop';
    if (W.some(w => !(w > 0 && w < 1))) throw new MError('butter: the cutoff frequencies must be between 0 and 1 (1 is half the sample rate).');
    if ((type === 'bandpass' || type === 'stop') && W.length !== 2) throw new MError(`butter: '${type}' needs two cutoff frequencies.`);
    const [b, a] = butter(n, W, type);
    return nout >= 2 ? [rowVec(b), rowVec(a)] : rowVec(b);
  };
  B.freqz = (args, nout, ctx) => {
    const b = Array.from(N(args[0], 'freqz').re), a = args.length > 1 ? Array.from(N(args[1], 'freqz').re) : [1];
    const n = args.length > 2 ? S(args[2], 'freqz') : 512, fs = args.length > 3 ? S(args[3], 'freqz') : null;
    const H = new Mat(n, 1); H.im = new Float64Array(n); const w = [];
    for (let k = 0; k < n; k++) {
      const om = Math.PI * k / n; w.push(fs ? om / (2 * Math.PI) * fs : om);
      const ev = c => c.reduce((s, v, i) => [s[0] + v * Math.cos(om * i), s[1] - v * Math.sin(om * i)], [0, 0]);
      const [nr, ni] = ev(b), [dr, di] = ev(a), dd = dr * dr + di * di; H.re[k] = (nr * dr + ni * di) / dd; H.im[k] = (ni * dr - nr * di) / dd;
    }
    if (nout === 0) { G.plot([colVec(w), colVec(Array.from({ length: n }, (_, k) => 20 * Math.log10(Math.hypot(H.re[k], H.im[k]))))], ctx.I); G.labels(ctx.I, fs ? 'Frequency (Hz)' : 'Normalized frequency (rad/sample)', 'Magnitude (dB)'); return; }
    return [H, colVec(w)].slice(0, Math.max(1, nout));
  };
  B.movmean = args => B.smoothdata([args[0], str('movmean'), args[1], ...args.slice(2)]);
  B.movmedian = args => B.smoothdata([args[0], str('movmedian'), args[1], ...args.slice(2)]);
  B.movsum = args => { const A = N(args[0], 'movsum'), w = S(args[1], 'movsum'); const mm = B.movmean([A, num(w)]); return fromCols(A, colsOf(A).map((c, j) => { const t = Float64Array.from(c.keys()), out = new Float64Array(c.length); const mc = colsOf(mm)[j]; for (let i = 0; i < c.length; i++) { let cnt = 0; for (let k = 0; k < c.length; k++) if (Math.abs(t[k] - t[i]) <= w / 2 + 1e-12) cnt++; out[i] = mc[i] * cnt; } return out; })); };
  B.smoothdata = args => {
    const A = N(args[0], 'smoothdata');
    let method = 'movmean', win = null, k = 1;
    if (k < args.length && isStr(args[k]) && !/^samplepoints$/i.test(toStr(args[k]))) { method = toStr(args[k]).toLowerCase(); k++; }
    if (k < args.length && !isStr(args[k])) { win = S(args[k], 'smoothdata'); k++; }
    if (!['movmean', 'movmedian', 'gaussian', 'lowess', 'loess', 'rlowess', 'rloess', 'sgolay'].includes(method)) throw new MError(`smoothdata: unknown method '${method}'.`);
    if (method === 'rloess') method = 'loess';
    const nv = nameValue(args, k), spv = nv.get('samplepoints');
    return fromCols(A, colsOf(A).map(y => {
      const n = y.length, t = spv ? Float64Array.from(spv.re) : Float64Array.from({ length: n }, (_, i) => i);
      const w = win ?? Math.max(method === 'lowess' || method === 'loess' || method === 'sgolay' ? 5 : 3, Math.round(0.08 * n)) * (n > 1 ? (t[n - 1] - t[0]) / (n - 1) : 1);
      return smoothVec(y, t, method, w);
    }));
  };

  /* ---- data files, images and sound loaded in the tab ---- */
  const dataText = (ctx, name) => {
    const D = ctx.I.data || new Map(); const key = [...D.keys()].find(k => k.toLowerCase() === name.toLowerCase()) || [...D.keys()].find(k => k.replace(/\.\w+$/, '').toLowerCase() === name.toLowerCase());
    if (!key) throw new MError(`Unable to find file ${name}. Load it with the "Load files…" button first.`);
    return D.get(key);
  };
  const parseTable = (text, skip = 0) => {
    const rows = []; let header = null;
    for (const line of text.split(/\r?\n/)) {
      if (!line.trim() || /^\s*[%#]/.test(line)) continue;
      const parts = line.trim().split(/\s*[,;\t]\s*|\s+/);
      const nums = parts.map(p => (p === '' ? NaN : Number(p.replace(/[dD]/, 'e'))));
      if (nums.every(Number.isNaN) && !rows.length) { header = parts; continue; }
      rows.push(nums);
    }
    const body = rows.slice(skip), c = Math.max(0, ...body.map(r => r.length)), R = new Mat(body.length, c);
    R.re.fill(NaN); body.forEach((r, i) => r.forEach((v, j) => { R.re[i + j * body.length] = v; }));
    return { R, header };
  };
  B.readmatrix = B.csvread = B.dlmread = B.importdata = (args, nout, ctx) => {
    const t = dataText(ctx, toStr(args[0])); if (typeof t !== 'string') throw new MError('That file is not a text data file.');
    const skip = args.length > 1 && !isStr(args[1]) ? S(args[1], 'csvread') : 0;
    return parseTable(t, skip).R;
  };
  B.load = (args, nout, ctx) => {
    const name = toStr(args[0]); const t = dataText(ctx, name);
    if (typeof t !== 'string') throw new MError(`load: ${name} is not a text data file (.mat files are not supported).`);
    const { R } = parseTable(t);
    if (nout > 0) return R;
    const v = name.replace(/\.\w+$/, '').replace(/\W/g, '_').replace(/^(\d)/, 'X$1'); ctx.ws.vars.set(v, R);
  };
  B.imread = (args, nout, ctx) => {
    const im = dataText(ctx, toStr(args[0])); if (!im || !im.pixels) throw new MError('imread: that file is not an image.');
    const R = new Mat(im.h, im.w); for (let i = 0; i < im.h; i++) for (let j = 0; j < im.w; j++) R.re[i + j * im.h] = im.pixels[i * im.w + j];
    R.uint8 = true; return R;                   // grey levels 0–255 (colour images are converted to grey: 3-D arrays are not supported)
  };
  B.im2double = args => { const A = N(args[0], 'im2double'); const R = new Mat(A.r, A.c, A.re.map(x => x / (A.uint8 || Math.max(...A.re) > 1 ? 255 : 1))); return R; };
  B.rgb2gray = args => args[0];
  B.audioread = (args, nout, ctx) => {
    const a = dataText(ctx, toStr(args[0])); if (!a || !a.samples) throw new MError('audioread: that file is not a WAV audio file.');
    const ch = a.channels, n = a.samples.length / ch, Y = new Mat(n, ch);
    for (let i = 0; i < n; i++) for (let c = 0; c < ch; c++) Y.re[i + c * n] = a.samples[i * ch + c];
    return nout >= 2 ? [Y, num(a.rate)] : Y;
  };
  B.sound = B.soundsc = (args, nout, ctx) => {
    const Y = N(args[0], 'sound'), fs = args.length > 1 ? S(args[1], 'sound') : 8192;
    let data = Array.from(colsOf(Y)[0]);
    const peak = Math.max(...data.map(Math.abs)) || 1; if (peak > 1) data = data.map(v => v / peak);
    if (ctx.I.io.sound) ctx.I.io.sound(Float32Array.from(data), fs);
  };
  B.audiowrite = (args, nout, ctx) => { if (ctx.I.io.saveWav) ctx.I.io.saveWav(toStr(args[0]), Float32Array.from(colsOf(N(args[1], 'audiowrite'))[0]), S(args[2], 'audiowrite')); };
  void Handle;
}

/** a WAV file (PCM 8/16/24/32-bit or float) → { rate, channels, samples (interleaved, −1…1) } */
export function parseWav(buf) {
  const v = new DataView(buf); const tag = o => String.fromCharCode(v.getUint8(o), v.getUint8(o + 1), v.getUint8(o + 2), v.getUint8(o + 3));
  if (tag(0) !== 'RIFF' || tag(8) !== 'WAVE') throw new Error('not a WAV file');
  let p = 12, fmt = null;
  while (p + 8 <= v.byteLength) {
    const id = tag(p), size = v.getUint32(p + 4, true);
    if (id === 'fmt ') fmt = { code: v.getUint16(p + 8, true), channels: v.getUint16(p + 10, true), rate: v.getUint32(p + 12, true), bits: v.getUint16(p + 22, true) };
    if (id === 'data' && fmt) {
      const bps = fmt.bits / 8, n = Math.floor(Math.min(size, v.byteLength - p - 8) / bps), s = new Float32Array(n), o = p + 8;
      for (let k = 0; k < n; k++) {
        const q = o + k * bps;
        s[k] = fmt.code === 3 ? (bps === 4 ? v.getFloat32(q, true) : v.getFloat64(q, true)) : bps === 1 ? (v.getUint8(q) - 128) / 128 : bps === 2 ? v.getInt16(q, true) / 32768 : bps === 3 ? (((v.getUint8(q + 2) << 24) | (v.getUint8(q + 1) << 16) | (v.getUint8(q) << 8)) >> 8) / 8388608 : v.getInt32(q, true) / 2147483648;
      }
      return { rate: fmt.rate, channels: fmt.channels, samples: s };
    }
    p += 8 + size + (size & 1);
  }
  throw new Error('no audio data in the WAV file');
}
