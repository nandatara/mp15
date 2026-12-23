// Multiprecision mode for the MATLAB tab: digits(n) makes numbers typed in programs decimal values with
// n significant digits, computed on the calculator's decimal arithmetic. A matrix keeps its decimal
// values in .mp (an array of Decimal, real only) next to the double approximations in .re. Operations
// that know .mp keep it; any other function works on .re, and its result is an ordinary double.
import { D } from '../core/precision.js';
import { Mat, MError, setMpText } from './value.js';

export const state = { digits: 0 };
/** run f at the mode's precision, restoring the calculator's own setting afterwards */
export function at(f) {
  const old = D.precision;
  D.set({ precision: state.digits || 32 });
  try { return f(); } finally { D.set({ precision: old }); }
}
export const dec = x => (x instanceof D ? x : new D(Number.isFinite(x) ? String(x) : String(x)));
export function fromText(t) { return at(() => new D(t.replace(/[dD]/, 'e')).toSD(state.digits || 32)); }
export const ok = x => Number.isFinite(x);
/** the decimal values of a matrix (converted from double where it has none) */
export function decs(A) { if (A.mp) return A.mp; return Array.from(A.re, x => (Number.isFinite(x) ? dec(x) : null)); }
export function make(r, c, ds) {
  const M = new Mat(r, c); M.mp = ds;
  for (let k = 0; k < ds.length; k++) M.re[k] = ds[k] === null ? NaN : ds[k].toNumber();
  return M;
}
export function scalar(t) { return make(1, 1, [fromText(t)]); }
export function toMP(A) { if (A.im) throw new MError('Complex values are not supported in multiprecision mode.'); return make(A.r, A.c, at(() => decs(A).map(d => (d === null ? null : d.toSD(state.digits || 32))))); }
/** a double as the number it most likely stands for, as MATLAB's vpa does: p/q, p/q·π, e, √n; otherwise its shortest decimal */
function recognize(x) {
  if (!Number.isFinite(x) || x === 0) return dec(x);
  if (Number.isInteger(x)) return dec(x);
  for (let q = 2; q <= 100; q++) { const p = Math.round(x * q); if (Math.abs(p) <= 1e6 && p / q === x) { const t = dec(x); return t.toString().length <= 8 ? t : new D(p).div(q); } }   // p/q, unless it is a short decimal like 0.25
  for (let q = 1; q <= 12; q++) { const p = Math.round(x * q / Math.PI); if (p !== 0 && Math.abs(p) <= 100 && p * Math.PI / q === x) return D.acos(-1).times(p).div(q); }
  if (Math.abs(x) === Math.E) return new D(1).exp().times(Math.sign(x));
  for (let n = 2; n <= 200; n++) { if (Number.isInteger(Math.sqrt(n))) continue; if (Math.sqrt(n) === Math.abs(x)) return new D(n).sqrt().times(Math.sign(x)); }
  return dec(x);
}
/** vpa: decimal values to `digits` significant digits, recognizing π, e and square roots */
export function vpa(A, digits) {
  if (A.im) throw new MError('Complex values are not supported in multiprecision mode.');
  const old = state.digits; state.digits = digits;
  try { const M = make(A.r, A.c, at(() => (A.mp || Array.from(A.re, x => (Number.isFinite(x) ? recognize(x) : null))).map(d => (d === null ? null : d.toSD(digits))))); M.mpd = digits; return M; }
  finally { state.digits = old; }
}

const BIN = {
  '+': (a, b) => a.plus(b), '-': (a, b) => a.minus(b), '.*': (a, b) => a.times(b), './': (a, b) => a.div(b), '.\\': (a, b) => b.div(a),
  '.^': (a, b) => (b.isInteger() || a.cmp(0) >= 0 ? a.pow(b) : null),
};
const CMP = { '==': c => c === 0, '~=': c => c !== 0, '<': c => c < 0, '<=': c => c <= 0, '>': c => c > 0, '>=': c => c >= 0 };
/** elementwise binary operation with implicit expansion, in decimal; null when it cannot be done here */
export function binop(op, A, B) {
  if (A.im || B.im || (!BIN[op] && !CMP[op])) return null;
  const r = A.r === B.r ? A.r : A.r === 1 ? B.r : B.r === 1 ? A.r : -1, c = A.c === B.c ? A.c : A.c === 1 ? B.c : B.c === 1 ? A.c : -1;
  if (r < 0 || c < 0) throw new MError(`Arrays have incompatible sizes for this operation (${A.r}×${A.c} and ${B.r}×${B.c}).`);
  const a = decs(A), b = decs(B), out = new Array(r * c);
  const ai = (i, j) => (A.r === 1 ? 0 : i) + (A.c === 1 ? 0 : j) * A.r, bi = (i, j) => (B.r === 1 ? 0 : i) + (B.c === 1 ? 0 : j) * B.r;
  return at(() => {
    if (CMP[op]) { const R = new Mat(r, c); for (let j = 0; j < c; j++) for (let i = 0; i < r; i++) { const x = a[ai(i, j)], y = b[bi(i, j)]; R.re[i + j * r] = x && y ? +CMP[op](x.cmp(y)) : 0; } R.logical = true; return R; }
    for (let j = 0; j < c; j++) for (let i = 0; i < r; i++) {
      const x = a[ai(i, j)], y = b[bi(i, j)];
      if (!x || !y) return null;
      if ((op === './' && y.isZero()) || (op === '.\\' && x.isZero())) return null;     // ±Inf and NaN: leave to double
      const z = BIN[op](x, y); if (z === null) return null;
      out[i + j * r] = z;
    }
    return make(r, c, out);
  });
}
export function neg(A) { return make(A.r, A.c, A.mp.map(d => (d ? d.neg() : d))); }
export function mtimes(A, B) {
  if (A.im || B.im) return null;
  const a = decs(A), b = decs(B); if (a.includes(null) || b.includes(null)) return null;
  return at(() => {
    const R = new Array(A.r * B.c);
    for (let i = 0; i < A.r; i++) for (let j = 0; j < B.c; j++) { let s = new D(0); for (let k = 0; k < A.c; k++) s = s.plus(a[i + k * A.r].times(b[k + j * B.r])); R[i + j * A.r] = s; }
    return make(A.r, B.c, R);
  });
}
/** Gaussian elimination with partial pivoting: A\B, inv(A), det(A) */
function lu(A) {
  const n = A.r, a = decs(A); const M = []; for (let i = 0; i < n; i++) { M.push([]); for (let j = 0; j < n; j++) M[i].push(a[i + j * n]); }
  const piv = [...Array(n).keys()]; let sign = 1, singular = false;
  for (let k = 0; k < n; k++) {
    let p = k; for (let i = k + 1; i < n; i++) if (M[i][k].abs().cmp(M[p][k].abs()) > 0) p = i;
    if (p !== k) { [M[p], M[k]] = [M[k], M[p]]; [piv[p], piv[k]] = [piv[k], piv[p]]; sign = -sign; }
    if (M[k][k].isZero()) { singular = true; continue; }
    for (let i = k + 1; i < n; i++) { const f = M[i][k] = M[i][k].div(M[k][k]); if (!f.isZero()) for (let j = k + 1; j < n; j++) M[i][j] = M[i][j].minus(f.times(M[k][j])); }
  }
  return { M, piv, sign, singular };
}
export function mldivide(A, B) {
  if (A.im || B.im || A.r !== A.c || A.r !== B.r) return null;
  if (decs(A).includes(null) || decs(B).includes(null)) return null;
  return at(() => {
    const n = A.r, { M, piv, singular } = lu(A); if (singular) return null;
    const b = decs(B), X = new Array(n * B.c);
    for (let col = 0; col < B.c; col++) {
      const y = piv.map(p => b[p + col * n]);
      for (let i = 0; i < n; i++) for (let k = 0; k < i; k++) y[i] = y[i].minus(M[i][k].times(y[k]));
      for (let i = n - 1; i >= 0; i--) { for (let k = i + 1; k < n; k++) y[i] = y[i].minus(M[i][k].times(y[k])); y[i] = y[i].div(M[i][i]); }
      for (let i = 0; i < n; i++) X[i + col * n] = y[i];
    }
    return make(n, B.c, X);
  });
}
export function det(A) { return at(() => { const { M, sign } = lu(A); let p = new D(sign); for (let i = 0; i < A.r; i++) p = p.times(M[i][i]); return make(1, 1, [p]); }); }
export function inv(A) { const I = new Mat(A.r, A.r); for (let i = 0; i < A.r; i++) I.re[i + i * A.r] = 1; return mldivide(A, I); }

/** functions of one argument; null where the result would leave the real line */
const F1 = {
  sqrt: x => (x.cmp(0) >= 0 ? x.sqrt() : null), exp: x => x.exp(), log: x => (x.cmp(0) > 0 ? x.ln() : null), log10: x => (x.cmp(0) > 0 ? x.log(10) : null), log2: x => (x.cmp(0) > 0 ? x.log(2) : null),
  sin: x => D.sin(x), cos: x => D.cos(x), tan: x => D.tan(x), atan: x => D.atan(x), asin: x => (x.abs().cmp(1) <= 0 ? D.asin(x) : null), acos: x => (x.abs().cmp(1) <= 0 ? D.acos(x) : null),
  sinh: x => D.sinh(x), cosh: x => D.cosh(x), tanh: x => D.tanh(x),
  abs: x => x.abs(), floor: x => x.floor(), ceil: x => x.neg().floor().neg(), fix: x => x.trunc(), round: x => (x.cmp(0) >= 0 ? x.plus('0.5').floor() : x.neg().plus('0.5').floor().neg()),
  sign: x => new D(x.cmp(0)),
};
export function f1(name, A) {
  if (!F1[name] || A.im) return null;
  const a = decs(A); if (a.includes(null)) return null;
  return at(() => { const out = []; for (const x of a) { const y = F1[name](x); if (y === null) return null; out.push(y); } return make(A.r, A.c, out); });
}
export function reduce(name, A, dim) {
  const a = decs(A); if (a.includes(null) || A.im) return null;
  dim = dim || (A.r === 1 ? 2 : 1);
  return at(() => {
    const zero = new D(name === 'prod' ? 1 : 0), op = name === 'prod' ? (s, x) => s.times(x) : (s, x) => s.plus(x);
    if (dim === 1) { const out = []; for (let j = 0; j < A.c; j++) { let s = zero; for (let i = 0; i < A.r; i++) s = op(s, a[i + j * A.r]); out.push(name === 'mean' ? s.div(A.r) : s); } return make(1, A.c, out); }
    const out = []; for (let i = 0; i < A.r; i++) { let s = zero; for (let j = 0; j < A.c; j++) s = op(s, a[i + j * A.r]); out.push(name === 'mean' ? s.div(A.c) : s); } return make(A.r, 1, out);
  });
}
export function range(a, s, b) {
  return at(() => {
    a = dec(a); s = dec(s); b = dec(b);
    if (s.isZero() || (s.cmp(0) > 0 && a.cmp(b) > 0) || (s.cmp(0) < 0 && a.cmp(b) < 0)) return make(1, 0, []);
    const n = b.minus(a).div(s).plus('1e-' + Math.max(10, (state.digits || 32) - 5)).floor().toNumber() + 1, out = [];
    for (let k = 0; k < n; k++) out.push(a.plus(s.times(k)));
    return make(1, n, out);
  });
}
export const pi = () => at(() => make(1, 1, [D.acos(-1)]));
/** text of a decimal at the mode's digits, for display */
export function text(d, nd) {
  if (d === null) return 'NaN';
  const dg = nd || state.digits || 32, s = d.toSD(dg);
  const e = s.isZero() ? 0 : s.e;
  if (e >= -5 && e < dg) { let t = s.toFixed(); if (s.isInteger()) return t; return t; }
  return s.toExponential().replace(/e\+?/, 'e');
}

setMpText(text);
