// MATLAB operators on matrices: elementwise with implicit expansion, matrix product, powers, solves,
// indexing and indexed assignment.
import { Mat, Cell, MError, num, bool, empty, copyMat, dropIm, isNum } from './value.js';

/* ---------- complex helpers on (re, im) pairs ---------- */
const cmul = (a, b, c, d) => [a * c - b * d, a * d + b * c];
function cdiv(a, b, c, d) {
  if (d === 0) return [a / c, b / c];
  if (Math.abs(c) >= Math.abs(d)) { const r = d / c, den = c + d * r; return [(a + b * r) / den, (b - a * r) / den]; }
  const r = c / d, den = c * r + d; return [(a * r + b) / den, (b * r - a) / den];
}
function cpow(a, b, c, d) {
  if (b === 0 && d === 0 && (a >= 0 || Number.isInteger(c))) return [a ** c, 0];
  if (a === 0 && b === 0) return c === 0 && d === 0 ? [1, 0] : [0, 0];
  const lr = Math.log(Math.hypot(a, b)), th = Math.atan2(b, a);
  const er = c * lr - d * th, ei = d * lr + c * th, m = Math.exp(er);
  return [m * Math.cos(ei), m * Math.sin(ei)];
}

// the multiprecision mode (mp.js), loaded only when digits(n) is first used
let MP = null;
export const setMP = m => { MP = m; };
const anyMP = (...xs) => MP && xs.some(x => x && x.mp);
const toDec = (W, k) => (W.mp ? W.mp[k] : null);

export function asNum(v, what) {
  if (v.type === 'num') return v;
  throw new MError(`Operator '${what}' is not supported for operands of type '${v.type === 'cell' ? 'cell' : v.type === 'fh' ? 'function_handle' : 'struct'}'.`);
}

/** single precision: a result with a single operand is rounded to single and marked so (as MATLAB) */
export const fr32 = Math.fround;
export function toSingle(R) { if (!R || R.type !== 'num') return R; for (let k = 0; k < R.n; k++) R.re[k] = fr32(R.re[k]); if (R.im) for (let k = 0; k < R.n; k++) R.im[k] = fr32(R.im[k]); R.single = true; return R; }
const sg = (R, ...ops) => (ops.some(o => o && o.single) && R && R.type === 'num' && !R.logical ? toSingle(R) : R);
/** elementwise binary op with implicit expansion; fr(a,b) for reals, fc(a,b,c,d) for complex → [re,im] */
export function elementwise(A, B, op, fr, fc, logical = false) {
  A = asNum(A, op); B = asNum(B, op);
  if (anyMP(A, B)) { const M = MP.binop(op, A, B); if (M) return M; }
  const r = A.r === B.r ? A.r : A.r === 1 ? B.r : B.r === 1 ? A.r : -1;
  const c = A.c === B.c ? A.c : A.c === 1 ? B.c : B.c === 1 ? A.c : -1;
  if (r < 0 || c < 0) throw new MError(`Arrays have incompatible sizes for this operation (${A.r}×${A.c} and ${B.r}×${B.c}).`);
  const R = new Mat(r, c); const cx = (A.im || B.im) && fc;
  if (cx) R.im = new Float64Array(r * c);
  const ai = (i, j) => (A.r === 1 ? 0 : i) + (A.c === 1 ? 0 : j) * A.r;
  const bi = (i, j) => (B.r === 1 ? 0 : i) + (B.c === 1 ? 0 : j) * B.r;
  for (let j = 0; j < c; j++) for (let i = 0; i < r; i++) {
    const k = i + j * r, x = ai(i, j), y = bi(i, j);
    if (cx) { const [u, v] = fc(A.re[x], A.im ? A.im[x] : 0, B.re[y], B.im ? B.im[y] : 0); R.re[k] = u; R.im[k] = v; }
    else R.re[k] = fr(A.re[x], B.re[y]);
  }
  R.logical = logical;
  return sg(cx ? dropIm(R) : R, A, B);
}

export function plus(A, B) { return elementwise(A, B, '+', (a, b) => a + b, (a, b, c, d) => [a + c, b + d]); }
export function minus(A, B) { return elementwise(A, B, '-', (a, b) => a - b, (a, b, c, d) => [a - c, b - d]); }
export function times(A, B) { return elementwise(A, B, '.*', (a, b) => a * b, cmul); }
export function rdivide(A, B) { return elementwise(A, B, './', (a, b) => a / b, cdiv); }
export function ldivide(A, B) { return rdivide(B, A); }
export function epower(A, B) {
  A = asNum(A, '.^'); B = asNum(B, '.^');
  if (anyMP(A, B)) { const M = MP.binop('.^', A, B); if (M) return M; }
  // a negative base with a non-integer exponent gives a complex result
  let neg = false;
  if (!A.im && !B.im) { for (let k = 0; k < A.n; k++) if (A.re[k] < 0) { for (let m = 0; m < B.n; m++) if (!Number.isInteger(B.re[m])) neg = true; } }
  if (!neg && !A.im && !B.im) return elementwise(A, B, '.^', (a, b) => a ** b);
  const a2 = A.im ? A : Object.assign(copyMat(A), { im: new Float64Array(A.n) }); a2.single = A.single;
  return elementwise(a2, B, '.^', (a, b) => a ** b, cpow);
}
const cmpOp = (op, f) => (A, B) => elementwise(A, B, op, f, null, true);
export const eq = cmpOp('==', (a, b) => +(a === b)), ne = cmpOp('~=', (a, b) => +(a !== b)), lt = cmpOp('<', (a, b) => +(a < b)), le = cmpOp('<=', (a, b) => +(a <= b)), gt = cmpOp('>', (a, b) => +(a > b)), ge = cmpOp('>=', (a, b) => +(a >= b));
export const and = (A, B) => elementwise(A, B, '&', (a, b) => +(a !== 0 && b !== 0), null, true);
export const or = (A, B) => elementwise(A, B, '|', (a, b) => +(a !== 0 || b !== 0), null, true);

export function neg(A) { A = asNum(A, '-'); if (A.mp) return MP.neg(A); const R = new Mat(A.r, A.c, A.re.map(x => -x), A.im ? A.im.map(x => -x) : null); R.single = A.single; return R; }
export function not(A) { A = asNum(A, '~'); const R = new Mat(A.r, A.c, A.re.map(x => +(x === 0))); R.logical = true; return R; }
export function transpose(A, conj = true) {
  if (A.type === 'cell') { const R = new Cell(A.c, A.r); for (let i = 0; i < A.r; i++) for (let j = 0; j < A.c; j++) R.d[j + i * A.c] = A.d[i + j * A.r]; return R; }
  A = asNum(A, "'");
  const R = new Mat(A.c, A.r); if (A.im) R.im = new Float64Array(A.n);
  for (let i = 0; i < A.r; i++) for (let j = 0; j < A.c; j++) { R.re[j + i * A.c] = A.re[i + j * A.r]; if (A.im) R.im[j + i * A.c] = (conj ? -1 : 1) * A.im[i + j * A.r]; }
  if (A.mp) { R.mp = new Array(A.n); for (let i = 0; i < A.r; i++) for (let j = 0; j < A.c; j++) R.mp[j + i * A.c] = A.mp[i + j * A.r]; }
  R.char = A.char; R.logical = A.logical; R.single = A.single; return R;
}

export function mtimes(A, B) {
  A = asNum(A, '*'); B = asNum(B, '*');
  if (A.n === 1 || B.n === 1) return times(A, B);
  if (A.c !== B.r) throw new MError(`Incorrect dimensions for matrix multiplication (${A.r}×${A.c} times ${B.r}×${B.c}). Use '.*' for elementwise multiplication.`);
  if (anyMP(A, B)) { const M = MP.mtimes(A, B); if (M) return M; }
  const R = new Mat(A.r, B.c), cx = A.im || B.im, one = (A.single || B.single) && !cx;
  if (cx) R.im = new Float64Array(A.r * B.c);
  for (let i = 0; i < A.r; i++) for (let j = 0; j < B.c; j++) {
    let s = 0, t = 0;
    for (let k = 0; k < A.c; k++) {
      const a = A.re[i + k * A.r], b = A.im ? A.im[i + k * A.r] : 0, c = B.re[k + j * B.r], d = B.im ? B.im[k + j * B.r] : 0;
      if (one) { s = fr32(s + fr32(a * c)); continue; }      // single: accumulate in single, as sgemm
      s += a * c - b * d; t += a * d + b * c;
    }
    R.re[i + j * A.r] = s; if (cx) R.im[i + j * A.r] = t;
  }
  return sg(cx ? dropIm(R) : R, A, B);
}

/* ---------- linear solves (real), with partial pivoting ---------- */
export function toRows(A) { const a = []; for (let i = 0; i < A.r; i++) { const row = new Array(A.c); for (let j = 0; j < A.c; j++) row[j] = A.re[i + j * A.r]; a.push(row); } return a; }
export function fromRowsArr(a, r = a.length, c = r ? a[0].length : 0) { const M = new Mat(r, c); for (let i = 0; i < r; i++) for (let j = 0; j < c; j++) M.re[i + j * r] = a[i][j]; return M; }
export let lastWarning = null;
export function warnHook(f) { lastWarning = f; }
/** LU with partial pivoting of a square real matrix: { lu, piv, sign, singular } */
export function luDecomp(a) {
  const n = a.length; const lu = a.map(r => r.slice()), piv = [...Array(n).keys()]; let sign = 1, singular = false;
  for (let k = 0; k < n; k++) {
    let p = k, m = Math.abs(lu[k][k]);
    for (let i = k + 1; i < n; i++) if (Math.abs(lu[i][k]) > m) { m = Math.abs(lu[i][k]); p = i; }
    if (p !== k) { [lu[p], lu[k]] = [lu[k], lu[p]]; [piv[p], piv[k]] = [piv[k], piv[p]]; sign = -sign; }
    if (lu[k][k] === 0) { singular = true; continue; }
    for (let i = k + 1; i < n; i++) { const f = lu[i][k] /= lu[k][k]; if (f) for (let j = k + 1; j < n; j++) lu[i][j] -= f * lu[k][j]; }
  }
  return { lu, piv, sign, singular };
}
export function rcondEst(a, lu) {
  // 1-norm condition estimate (rough): ||A||1 * ||A^-1||1 from the explicit inverse for small n
  const n = a.length; if (n > 200) return 1;
  const norm1 = M => Math.max(...M[0].map((_, j) => M.reduce((s, r) => s + Math.abs(r[j]), 0)));
  const inv = invFromLU(lu, n); if (!inv) return 0;
  return 1 / (norm1(a) * norm1(inv));
}
function invFromLU({ lu, piv, singular }, n) {
  if (singular) return null;
  const inv = Array.from({ length: n }, () => new Array(n).fill(0));
  for (let col = 0; col < n; col++) {
    const b = piv.map(p => (p === col ? 1 : 0));
    for (let i = 0; i < n; i++) for (let k = 0; k < i; k++) b[i] -= lu[i][k] * b[k];
    for (let i = n - 1; i >= 0; i--) { for (let k = i + 1; k < n; k++) b[i] -= lu[i][k] * b[k]; b[i] /= lu[i][i]; }
    for (let i = 0; i < n; i++) inv[i][col] = b[i];
  }
  return inv;
}
/* complex A\B and inv(A) through the real embedding [X -Y; Y X] [U; V] = [Br; Bi] */
function cembed(A) { const m = A.r, n = A.c, M = new Mat(2 * m, 2 * n); for (let i = 0; i < m; i++) for (let j = 0; j < n; j++) { const x = A.re[i + j * m], y = A.im ? A.im[i + j * m] : 0; M.re[i + j * 2 * m] = x; M.re[i + m + (j + n) * 2 * m] = x; M.re[i + m + j * 2 * m] = y; M.re[i + (j + n) * 2 * m] = -y; } return M; }
function cstack(B) { const m = B.r, n = B.c, M = new Mat(2 * m, n); for (let i = 0; i < m; i++) for (let j = 0; j < n; j++) { M.re[i + j * 2 * m] = B.re[i + j * m]; M.re[i + m + j * 2 * m] = B.im ? B.im[i + j * m] : 0; } return M; }
function cunstack(X, n, c) { const R = new Mat(n, c); R.im = new Float64Array(n * c); for (let i = 0; i < n; i++) for (let j = 0; j < c; j++) { R.re[i + j * n] = X.re[i + j * 2 * n]; R.im[i + j * n] = X.re[i + n + j * 2 * n]; } return R; }
function dropI(R) { if (R.im && R.im.every(v => v === 0)) R.im = null; return R; }
export function inverse(A, warn) {
  if (A.mp && A.r === A.c) { const M = MP.inv(A); if (M) return M; }
  if (A.r !== A.c) throw new MError('Matrix must be square.');
  if (A.im) { const n = A.r, E = new Mat(n, n); for (let i = 0; i < n; i++) E.re[i * (n + 1)] = 1; return dropI(cunstack(mldivide(cembed(A), cstack(E), warn), n, n)); }
  const a = toRows(A), d = luDecomp(a), n = A.r;
  if (d.singular) { warn && warn('Matrix is singular to working precision.'); return Object.assign(new Mat(n, n), { re: new Float64Array(n * n).fill(Infinity) }); }
  const rc = rcondEst(a, d);
  if (rc < 2.2e-16 && warn) warn(`Matrix is close to singular or badly scaled. Results may be inaccurate. RCOND = ${rc.toExponential(6)}.`);
  return fromRowsArr(invFromLU(d, n), n, n);
}
/** least squares by Householder QR, for A\b with a non-square A */
function lstsq(a, B) {
  const m = a.length, n = a[0].length, q = a.map(r => r.slice()), b = B.map(r => r.slice()), nb = b[0].length;
  for (let k = 0; k < Math.min(m - 1, n); k++) {
    let s = 0; for (let i = k; i < m; i++) s += q[i][k] ** 2; s = Math.sqrt(s);
    if (!s) continue;
    const alpha = q[k][k] > 0 ? -s : s; const v = []; for (let i = 0; i < m; i++) v[i] = i < k ? 0 : q[i][k]; v[k] -= alpha;
    const vv = v.reduce((t, x) => t + x * x, 0); if (!vv) continue;
    for (let j = k; j < n; j++) { let d = 0; for (let i = k; i < m; i++) d += v[i] * q[i][j]; d = 2 * d / vv; for (let i = k; i < m; i++) q[i][j] -= d * v[i]; }
    for (let j = 0; j < nb; j++) { let d = 0; for (let i = k; i < m; i++) d += v[i] * b[i][j]; d = 2 * d / vv; for (let i = k; i < m; i++) b[i][j] -= d * v[i]; }
  }
  const x = Array.from({ length: n }, () => new Array(nb).fill(0));
  for (let j = 0; j < nb; j++) for (let i = Math.min(n, m) - 1; i >= 0; i--) { let s = b[i][j]; for (let k = i + 1; k < n; k++) s -= q[i][k] * x[k][j]; x[i][j] = q[i][i] ? s / q[i][i] : 0; }
  return x;
}
export function mldivide(A, B, warn) {
  A = asNum(A, '\\'); B = asNum(B, '\\');
  if (A.n === 1) return rdivide(B, A);
  if (A.r !== B.r) throw new MError('Matrix dimensions must agree.');
  if (A.im || B.im) return dropI(cunstack(mldivide(cembed(A), cstack(B), warn), A.c, B.c));
  if (anyMP(A, B) && A.r === A.c) { const M = MP.mldivide(A, B); if (M) return M; }
  if ((A.single || B.single) && A.r === A.c) return singleSolve(A, B, warn);
  if (A.r === A.c && A.r > 150) { const X = bandSolve(A, B); if (X) return X; }
  const a = toRows(A), b = toRows(B);
  if (A.r !== A.c) return fromRowsArr(lstsq(a, b), A.c, B.c);
  const d = luDecomp(a), n = A.r;
  if (d.singular) warn && warn('Matrix is singular to working precision.');
  else { const rc = rcondEst(a, d); if (rc < 2.2e-16 && warn) warn(`Matrix is close to singular or badly scaled. Results may be inaccurate. RCOND = ${rc.toExponential(6)}.`); }
  const X = Array.from({ length: n }, () => new Array(B.c).fill(0));
  for (let col = 0; col < B.c; col++) {
    const y = d.piv.map(p => b[p][col]);
    for (let i = 0; i < n; i++) for (let k = 0; k < i; k++) y[i] -= d.lu[i][k] * y[k];
    for (let i = n - 1; i >= 0; i--) { for (let k = i + 1; k < n; k++) y[i] -= d.lu[i][k] * y[k]; y[i] /= d.lu[i][i]; }
    for (let i = 0; i < n; i++) X[i][col] = y[i];
  }
  return fromRowsArr(X, n, B.c);
}
/** A\B in single precision: LU with partial pivoting, every operation rounded to single */
function singleSolve(A, B, warn) {
  const n = A.r, a = toRows(A).map(r => r.map(fr32)), piv = [...Array(n).keys()];
  for (let k = 0; k < n; k++) {
    let p = k; for (let i = k + 1; i < n; i++) if (Math.abs(a[i][k]) > Math.abs(a[p][k])) p = i;
    if (p !== k) { [a[p], a[k]] = [a[k], a[p]]; [piv[p], piv[k]] = [piv[k], piv[p]]; }
    if (a[k][k] === 0) { warn && warn('Matrix is singular to working precision.'); continue; }
    for (let i = k + 1; i < n; i++) { const f = a[i][k] = fr32(a[i][k] / a[k][k]); for (let j = k + 1; j < n; j++) a[i][j] = fr32(a[i][j] - fr32(f * a[k][j])); }
  }
  const X = new Mat(n, B.c);
  for (let c = 0; c < B.c; c++) {
    const y = piv.map(p => fr32(B.re[p + c * n]));
    for (let i = 0; i < n; i++) for (let k = 0; k < i; k++) y[i] = fr32(y[i] - fr32(a[i][k] * y[k]));
    for (let i = n - 1; i >= 0; i--) { for (let k = i + 1; k < n; k++) y[i] = fr32(y[i] - fr32(a[i][k] * y[k])); y[i] = fr32(y[i] / a[i][i]); }
    for (let i = 0; i < n; i++) X.re[i + c * n] = y[i];
  }
  X.single = true; return X;
}
/** A\B for a large banded matrix (finite-difference stencils, splines, tridiagonal systems): LU without pivoting
 *  inside the band, O(n·p·q). Returns null (the dense solver takes over) when the band is wide or a pivot is small. */
function bandSolve(A, B) {
  const n = A.r, a = A.re; let p = 0, q = 0, amax = 0;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const v = a[i + j * n]; if (v !== 0) { if (i > j) { if (i - j > p) p = i - j; } else if (j - i > q) q = j - i; const m = Math.abs(v); if (m > amax) amax = m; } }
  if ((p + q + 1) * 4 > n || !amax) return null;
  const w = p + q + 1, band = new Float64Array(n * w);                 // band[i*w + (j-i+p)] = A(i,j)
  for (let i = 0; i < n; i++) for (let j = Math.max(0, i - p); j <= Math.min(n - 1, i + q); j++) band[i * w + j - i + p] = a[i + j * n];
  for (let k = 0; k < n; k++) {
    const piv = band[k * w + p];
    let cmax = 0; for (let i = k; i <= Math.min(n - 1, k + p); i++) cmax = Math.max(cmax, Math.abs(band[i * w + k - i + p]));
    if (!(Math.abs(piv) > 1e-3 * cmax) || Math.abs(piv) < 1e-14 * amax) return null;   // would need pivoting: dense LU
    for (let i = k + 1; i <= Math.min(n - 1, k + p); i++) {
      const f = band[i * w + k - i + p] /= piv; if (!f) continue;
      for (let j = k + 1; j <= Math.min(n - 1, k + q); j++) band[i * w + j - i + p] -= f * band[k * w + j - k + p];
    }
  }
  const X = new Mat(n, B.c);
  for (let col = 0; col < B.c; col++) {
    const y = B.re.slice(col * n, col * n + n);
    for (let i = 0; i < n; i++) { let s = y[i]; for (let k = Math.max(0, i - p); k < i; k++) s -= band[i * w + k - i + p] * y[k]; y[i] = s; }
    for (let i = n - 1; i >= 0; i--) { let s = y[i]; for (let k = i + 1; k <= Math.min(n - 1, i + q); k++) s -= band[i * w + k - i + p] * y[k]; y[i] = s / band[i * w + p]; }
    X.re.set(y, col * n);
  }
  return X;
}
export function mrdivide(A, B, warn) {
  A = asNum(A, '/'); B = asNum(B, '/');
  if (B.n === 1) return rdivide(A, B);
  return transpose(mldivide(transpose(B), transpose(A), warn));         // A/B = (B'\A')'
}
let matrixPower = null; export const setMatrixPower = f => { matrixPower = f; };
export function mpower(A, B, warn) {
  A = asNum(A, '^'); B = asNum(B, '^');
  if (A.n === 1 && B.n === 1) return epower(A, B);
  if (B.n === 1 && A.r === A.c && Number.isInteger(B.re[0]) && !B.im) {
    let p = B.re[0]; let base = p < 0 ? inverse(A, warn) : A; p = Math.abs(p);
    let R = identity(A.r);
    while (p) { if (p & 1) R = mtimes(R, base); base = mtimes(base, base); p >>= 1; }
    return R;
  }
  { const R = matrixPower && matrixPower(A, B); if (R) return R; }       // A^p for any p, and a^A (complex.js)
  throw new MError('Incorrect dimensions for raising a matrix to a power. Check that the matrix is square and the power is a scalar. To operate on each element of the matrix individually, use POWER (.^) for elementwise power.');
}
export function identity(n, m = n) { const R = new Mat(n, m); for (let i = 0; i < Math.min(n, m); i++) R.re[i + i * n] = 1; return R; }

/* ---------- indexing ---------- */
/** turn an index value into 0-based positions; `ext` is the extent along that index (for ':' and logical masks) */
export function positions(ix, ext) {
  if (ix === ':') return Array.from({ length: ext }, (_, k) => k);
  if (ix.type !== 'num') throw new MError('Subscript indices must be numeric or logical.');
  if (ix.logical) { const out = []; for (let k = 0; k < ix.n; k++) if (ix.re[k]) { out.push(k); } if (out.length && out[out.length - 1] >= ext && ext >= 0) throw new MError(`The logical index is out of bounds (${out[out.length - 1] + 1} > ${ext}).`); return out; }
  const out = new Array(ix.n);
  for (let k = 0; k < ix.n; k++) {
    const x = ix.re[k];
    if (!Number.isInteger(x) || x < 1) throw new MError(x === 0 ? 'Index in position 1 is invalid. Array indices must be positive integers or logical values.' : `Array indices must be positive integers or logical values (${x}).`);
    out[k] = x - 1;
  }
  return out;
}
function outOfRange(k, ext, dims) { return new MError(dims === 1 ? `Index exceeds the number of array elements. Index must not exceed ${ext}.` : `Index in position ${dims} exceeds array bounds. Index must not exceed ${ext}.`); }

export function indexGet(V, idx) {
  const isCell = V.type === 'cell';
  if (V.type === 'fh' || V.type === 'struct') { if (idx.length === 1 && idx[0] !== ':' && idx[0].n === 1 && idx[0].re[0] === 1) return V; throw new MError('Index exceeds the number of array elements.'); }
  const mk = (r, c) => { if (isCell) return new Cell(r, c, new Array(r * c)); const R = new Mat(r, c); if (V.im) R.im = new Float64Array(r * c); if (V.mp) R.mp = new Array(r * c); R.char = V.char; R.logical = V.logical; R.single = V.single; return R; };
  const put = (R, k, s) => { if (isCell) R.d[k] = V.d[s]; else { R.re[k] = V.re[s]; if (V.im) R.im[k] = V.im[s]; if (V.mp) R.mp[k] = V.mp[s]; } };
  if (idx.length === 0) return V;
  if (idx.length === 1) {
    const ix = idx[0], n = V.n, p = positions(ix, n);
    for (const k of p) if (k >= n) throw outOfRange(k, n, 1);
    let r, c;
    if (ix === ':') { r = p.length; c = 1; }
    else if (ix.r === 1 || ix.c === 1) { if (V.r === 1 && (ix.r === 1 || ix.c === 1) && V.n > 0) { r = 1; c = p.length; } else if (V.c === 1 && V.n > 0) { r = p.length; c = 1; } else if (ix.logical) { r = V.r === 1 ? 1 : p.length; c = V.r === 1 ? p.length : 1; } else { r = ix.r === 1 ? 1 : p.length; c = ix.r === 1 ? p.length : 1; } }
    else { r = ix.r; c = ix.c; if (ix.logical) { r = p.length; c = 1; } }
    const R = mk(r, c); p.forEach((s, k) => put(R, k, s)); return isCell ? R : dropIm(R);
  }
  // two (or more, trailing ones) subscripts
  for (let d = 2; d < idx.length; d++) { const q = positions(idx[d], 1); if (q.some(x => x !== 0)) throw outOfRange(0, 1, d + 1); }
  const pr = positions(idx[0], V.r), pc = positions(idx[1], V.c);
  for (const k of pr) if (k >= V.r) throw outOfRange(k, V.r, 1);
  for (const k of pc) if (k >= V.c) throw outOfRange(k, V.c, 2);
  const R = mk(pr.length, pc.length);
  pc.forEach((j, b) => pr.forEach((i, a) => put(R, a + b * pr.length, i + j * V.r)));
  return isCell ? R : dropIm(R);
}

/** a copy of V grown to r×c (filled with 0, or empty cells) */
function grow(V, r, c) {
  if (r === V.r && c === V.c) return V;
  if (V.type === 'cell') { const R = new Cell(r, c); for (let j = 0; j < V.c; j++) for (let i = 0; i < V.r; i++) R.d[i + j * r] = V.d[i + j * V.r]; return R; }
  const R = new Mat(r, c); if (V.im) R.im = new Float64Array(r * c);
  if (V.mp) R.mp = Array.from({ length: r * c }, () => MP.dec(0));
  for (let j = 0; j < V.c; j++) for (let i = 0; i < V.r; i++) { R.re[i + j * r] = V.re[i + j * V.r]; if (V.im) R.im[i + j * r] = V.im[i + j * V.r]; if (V.mp) R.mp[i + j * r] = V.mp[i + j * V.r]; }
  R.char = V.char; R.logical = V.logical; return R;
}
/** V(idx) = Rhs; returns the new value. Rhs = [] deletes. cellRhs: V{idx} = value */
/** V(idx) = Rhs written into V itself, when nothing about V changes but values: no growth, deletion, type or
 *  complexity change. The interpreter calls it only for a variable no other name can see (copy on write). */
export function indexSetInPlace(V, idx, Rhs) {
  if (V.type !== 'num' || Rhs.type !== 'num' || V.mp || Rhs.mp || Rhs.im || V.char || V.logical || Rhs.char || !Rhs.n || V.sparseView || V.single) return false;
  try {
    let pos;
    if (idx.length === 1) { pos = positions(idx[0], V.n); for (const k of pos) if (k >= V.n) return false; }
    else if (idx.length === 2) {
      const ri = positions(idx[0], V.r), ci = positions(idx[1], V.c);
      for (const k of ri) if (k >= V.r) return false; for (const k of ci) if (k >= V.c) return false;
      if (ri.length === 1 && ci.length === 1) { if (Rhs.n !== 1) return false; const k = ri[0] + ci[0] * V.r; V.re[k] = Rhs.re[0]; if (V.im) V.im[k] = 0; return true; }
      pos = []; for (const j of ci) for (const i of ri) pos.push(i + j * V.r);
    } else return false;
    if (Rhs.n !== 1 && Rhs.n !== pos.length) return false;
    for (let k = 0; k < pos.length; k++) { V.re[pos[k]] = Rhs.re[Rhs.n === 1 ? 0 : k]; if (V.im) V.im[pos[k]] = 0; }
    return true;
  } catch { return false; }
}
export function indexSet(V, idx, Rhs, opt = {}) { const W = indexSet0(V, idx, Rhs, opt); return V && V.single && W && W.type === 'num' ? toSingle(W) : W; }
function indexSet0(V, idx, Rhs, { brace = false } = {}) {
  if (!V) V = brace || (Rhs && Rhs.type === 'cell' && !brace) ? new Cell(0, 0) : new Mat(0, 0);
  if (brace && V.type !== 'cell') { if (V.type === 'num' && V.n === 0) V = new Cell(0, 0); else throw new MError('Brace indexing is not supported for variables of this type.'); }
  if (!brace && V.type === 'cell' && Rhs.type !== 'cell' && !(Rhs.type === 'num' && Rhs.n === 0)) throw new MError('Conversion to cell from double is not possible. Use { } to put a value in a cell.');
  const isCell = V.type === 'cell';
  // deletion
  if (!brace && Rhs.type === 'num' && Rhs.r === 0 && Rhs.c === 0 && !Rhs.char && Rhs.deleting) return deleteElems(V, idx);
  if (!isCell && Rhs.type !== 'num') {
    if (V.n === 0) V = new Cell(0, 0); else throw new MError(`Conversion to double from ${Rhs.type === 'fh' ? 'function_handle' : Rhs.type} is not possible.`);
  }
  const getR = (k) => brace ? Rhs : Rhs.type === 'cell' ? Rhs.d[k] : null;
  const rn = brace ? 1 : Rhs.n;
  let W;
  if (idx.length === 1) {
    const ix = idx[0];
    let p = positions(ix, V.n);
    if (ix === ':' && V.n === 0) p = Array.from({ length: rn }, (_, k) => k);
    if (rn !== 1 && rn !== p.length) throw new MError(`Unable to perform assignment because the left and right sides have a different number of elements (${p.length} and ${rn}).`);
    const mx = p.length ? Math.max(...p) + 1 : 0;
    W = V;
    if (mx > V.n) {
      if (V.r <= 1 && (V.c >= 1 || V.r === 0)) W = grow(V, 1, mx);          // a row (or empty) grows as a row
      else if (V.c === 1) W = grow(V, mx, 1);
      else throw new MError(`Attempt to grow array along ambiguous dimension.`);
    } else W = isCell ? new Cell(V.r, V.c, V.d.slice()) : copyMat(V);
    if (W === V) W = isCell ? new Cell(V.r, V.c, V.d.slice()) : copyMat(V);
    p.forEach((s, k) => assignOne(W, s, Rhs, rn === 1 ? 0 : k, isCell, brace, getR));
  } else {
    const pr0 = positions(idx[0], V.r), pc0 = positions(idx[1], V.c);
    const pr = idx[0] === ':' && V.r === 0 ? Array.from({ length: rn === 1 ? 1 : Rhs.r }, (_, k) => k) : pr0;
    const pc = idx[1] === ':' && V.c === 0 ? Array.from({ length: rn === 1 ? 1 : Rhs.c }, (_, k) => k) : pc0;
    if (rn !== 1 && rn !== pr.length * pc.length) throw new MError(`Unable to perform assignment because the size of the left side is ${pr.length}-by-${pc.length} and the size of the right side is ${Rhs.r}-by-${Rhs.c}.`);
    const mr = Math.max(V.r, pr.length ? Math.max(...pr) + 1 : 0), mc = Math.max(V.c, pc.length ? Math.max(...pc) + 1 : 0);
    W = grow(V, mr, mc); if (W === V) W = isCell ? new Cell(V.r, V.c, V.d.slice()) : copyMat(V);
    let k = 0;
    for (const j of pc) for (const i of pr) { assignOne(W, i + j * W.r, Rhs, rn === 1 ? 0 : k, isCell, brace, getR); k++; }
  }
  return W;
}
function assignOne(W, s, Rhs, k, isCell, brace, getR) {
  if (isCell) { W.d[s] = brace ? Rhs : getR(k); return; }
  W.re[s] = Rhs.re[k];
  if (Rhs.mp || W.mp) {
    if (!W.mp) W.mp = Array.from(W.re, x => (Number.isFinite(x) ? MP.dec(x) : null));
    W.mp[s] = Rhs.mp ? Rhs.mp[k] : Number.isFinite(Rhs.re[k]) ? MP.dec(Rhs.re[k]) : null;
  }
  if (Rhs.im) { if (!W.im) W.im = new Float64Array(W.n); W.im[s] = Rhs.im[k]; } else if (W.im) W.im[s] = 0;
  if (!Rhs.char) W.char = false;
  if (!Rhs.logical) W.logical = false;
}
function deleteElems(V, idx) {
  const isCell = V.type === 'cell';
  if (idx.length === 1) {
    const del = new Set(positions(idx[0], V.n)); const keep = []; for (let k = 0; k < V.n; k++) if (!del.has(k)) keep.push(k);
    const asCol = V.c === 1 && V.r > 1;
    const R = isCell ? new Cell(asCol ? keep.length : 1, asCol ? 1 : keep.length) : new Mat(asCol ? keep.length : 1, asCol ? 1 : keep.length);
    if (!isCell && V.im) R.im = new Float64Array(keep.length);
    if (!isCell && V.mp) R.mp = new Array(keep.length);
    keep.forEach((s, k) => { if (isCell) R.d[k] = V.d[s]; else { R.re[k] = V.re[s]; if (V.im) R.im[k] = V.im[s]; if (V.mp) R.mp[k] = V.mp[s]; } });
    if (!isCell) { R.char = V.char; R.logical = V.logical; }
    return R;
  }
  const allR = idx[0] === ':' || positions(idx[0], V.r).length === V.r, allC = idx[1] === ':' || positions(idx[1], V.c).length === V.c;
  if (allR) { const del = new Set(positions(idx[1], V.c)); const cols = [...Array(V.c).keys()].filter(j => !del.has(j)); return indexGet(V, [':', cols.length ? numList(cols) : num0()]); }
  if (allC) { const del = new Set(positions(idx[0], V.r)); const rows = [...Array(V.r).keys()].filter(i => !del.has(i)); return indexGet(V, [rows.length ? numList(rows) : num0(), ':']); }
  throw new MError('A null assignment can have only one non-colon index.');
}
const numList = ks => { const m = new Mat(1, ks.length); ks.forEach((k, i) => { m.re[i] = k + 1; }); return m; };
const num0 = () => new Mat(1, 0);

/* ---------- concatenation ---------- */
export function hcat(list) {
  list = list.filter(v => !(v.type === 'num' && v.r * v.c === 0 && !(v.char && list.some(w => w.char))) || false);
  if (!list.length) return empty();
  if (list.some(v => v.type === 'cell')) {
    const cs = list.map(v => v.type === 'cell' ? v : new Cell(1, 1, [v]));
    const r = cs[0].r; if (cs.some(c => c.r !== r)) throw new MError('Dimensions of arrays being concatenated are not consistent.');
    const c = cs.reduce((s, x) => s + x.c, 0), R = new Cell(r, c); let off = 0;
    for (const x of cs) { for (let k = 0; k < x.n; k++) R.d[off * r + k] = x.d[k]; off += x.c; } return R;
  }
  if (list.some(v => v.type !== 'num')) {
    if (list.length === 1) return list[0];
    throw new MError(list.some(v => v.type === 'fh') ? 'Nonscalar arrays of function handles are not allowed; use cell arrays instead.' : 'Concatenation of structs is not supported.');
  }
  const r = list[0].r; if (list.some(v => v.r !== r)) throw new MError('Dimensions of arrays being concatenated are not consistent.');
  const c = list.reduce((s, x) => s + x.c, 0), R = new Mat(r, c); const cx = list.some(v => v.im); if (cx) R.im = new Float64Array(r * c);
  const mp = anyMP(...list); if (mp) R.mp = new Array(r * c);
  let off = 0; for (const x of list) { R.re.set(x.re, off * r); if (x.im) R.im.set(x.im, off * r); if (mp) for (let k = 0; k < x.n; k++) R.mp[off * r + k] = x.mp ? x.mp[k] : Number.isFinite(x.re[k]) ? MP.dec(x.re[k]) : null; off += x.c; }
  R.char = list.some(v => v.char); R.logical = list.every(v => v.logical); if (list.some(v => v.single)) toSingle(R); return R;
}
export function vcat(list) {
  list = list.filter(v => !(v.type === 'num' && v.r * v.c === 0));
  if (!list.length) return empty();
  if (list.length === 1) return list[0];
  if (list.some(v => v.type === 'cell')) {
    const cs = list.map(v => v.type === 'cell' ? v : new Cell(1, 1, [v]));
    const c = cs[0].c; if (cs.some(x => x.c !== c)) throw new MError('Dimensions of arrays being concatenated are not consistent.');
    const r = cs.reduce((s, x) => s + x.r, 0), R = new Cell(r, c); let off = 0;
    for (const x of cs) { for (let i = 0; i < x.r; i++) for (let j = 0; j < c; j++) R.d[off + i + j * r] = x.d[i + j * x.r]; off += x.r; } return R;
  }
  if (list.some(v => v.type !== 'num')) throw new MError('Only numbers, characters and cells can be concatenated.');
  const c = list[0].c;
  if (list.some(v => v.c !== c)) { if (list.every(v => v.char)) throw new MError('Dimensions of arrays being concatenated are not consistent. (Rows of a char array must have the same length.)'); throw new MError('Dimensions of arrays being concatenated are not consistent.'); }
  const r = list.reduce((s, x) => s + x.r, 0), R = new Mat(r, c); const cx = list.some(v => v.im); if (cx) R.im = new Float64Array(r * c);
  let off = 0; const mp = anyMP(...list); if (mp) R.mp = new Array(r * c);
  for (const x of list) { for (let i = 0; i < x.r; i++) for (let j = 0; j < c; j++) { R.re[off + i + j * r] = x.re[i + j * x.r]; if (x.im) R.im[off + i + j * r] = x.im[i + j * x.r]; if (mp) R.mp[off + i + j * r] = x.mp ? x.mp[i + j * x.r] : Number.isFinite(x.re[i + j * x.r]) ? MP.dec(x.re[i + j * x.r]) : null; } off += x.r; }
  R.char = list.some(v => v.char); R.logical = list.every(v => v.logical); if (list.some(v => v.single)) toSingle(R); return R;
}

export function colonRange(a, s, b) {
  if (!Number.isFinite(a) || !Number.isFinite(b) || !Number.isFinite(s) || s === 0 || (s > 0 && a > b) || (s < 0 && a < b)) return new Mat(1, 0);
  const n = Math.floor((b - a) / s * (1 + 1e-15) + 1e-10) + 1;
  const R = new Mat(1, n); for (let k = 0; k < n; k++) R.re[k] = a + k * s;
  // the last point lands on b exactly when it should
  if (Math.abs(R.re[n - 1] - b) < Math.abs(s) * 1e-10) R.re[n - 1] = b;
  return R;
}
export { num, bool, isNum };
