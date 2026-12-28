// MATLAB built-in functions. Each is async (args, nargout, ctx) → value | [values] | undefined.
import { Mat, Cell, Handle, Struct, MError, num, bool, str, empty, cplx, rowVec, colVec, isStr, toStr, rowsOfStr, scalar, copyMat, dropIm, displayLines, handleText, className, fmt, scalarText } from './value.js';
import * as O from './ops.js';
import { installNumerics, svdValues } from './numerics.js';
import { installComplex } from './complex.js';
import { installSpice } from '../spice/matlab.js';
import { installOptim } from './optim.js';

const B = {};
export const BUILTINS = B;

/* ---------- helpers ---------- */
const N = (v, name) => { if (!v || v.type !== 'num') throw new MError(`${name}: expected a numeric argument.`); return v; };
const S = (v, name) => { const x = N(v, name); if (!x.n) throw new MError(`${name}: expected a value.`); return x.re[0]; };
const opt = (args, k, d) => (k < args.length ? S(args[k], 'argument') : d);
function map1(f, fc) {             // elementwise function of one argument; fc for complex input → [re,im]
  return args => {
    const A = N(args[0], 'function'); const R = new Mat(A.r, A.c);
    if (A.im && fc) { R.im = new Float64Array(A.n); for (let k = 0; k < A.n; k++) { const [u, v] = fc(A.re[k], A.im[k]); R.re[k] = u; R.im[k] = v; } return dropIm(R); }
    for (let k = 0; k < A.n; k++) R.re[k] = f(A.re[k]);
    return A.single ? O.toSingle(R) : R;
  };
}
/** real-valued unless the input leaves the real domain (sqrt(-1), log(-1), asin(2)) */
function mapDomain(f, ok, fc) {
  return args => {
    const A = N(args[0], 'function');
    let cx = !!A.im; if (!cx) for (let k = 0; k < A.n; k++) if (!ok(A.re[k])) { cx = true; break; }
    if (!cx) { const R = new Mat(A.r, A.c); for (let k = 0; k < A.n; k++) R.re[k] = f(A.re[k]); return A.single ? O.toSingle(R) : R; }
    const R = new Mat(A.r, A.c); R.im = new Float64Array(A.n);
    for (let k = 0; k < A.n; k++) { const [u, v] = fc(A.re[k], A.im ? A.im[k] : 0); R.re[k] = u; R.im[k] = v; }
    return A.single ? O.toSingle(dropIm(R)) : dropIm(R);
  };
}
const csqrt = (a, b) => { const m = Math.hypot(a, b); let u = Math.sqrt((m + a) / 2), v = Math.sqrt((m - a) / 2); if (b < 0) v = -v; return [u, v]; };
const clog = (a, b) => [Math.log(Math.hypot(a, b)), Math.atan2(b, a)];
const cexp = (a, b) => { const m = Math.exp(a); return [m * Math.cos(b), m * Math.sin(b)]; };

const vecOrCols = (A, dim) => dim || (A.r === 1 ? 2 : 1);
/** reduce along a dimension: f(list) → number */
function reduce(A, dim, f, cplxF) {
  dim = vecOrCols(A, dim);
  if (A.r === 0 && A.c === 0) { const R = new Mat(1, 1); R.re[0] = f([]); return R; }
  if (dim === 1) {
    const R = new Mat(1, A.c); if (A.im && cplxF) R.im = new Float64Array(A.c);
    for (let j = 0; j < A.c; j++) { const xs = [], ys = []; for (let i = 0; i < A.r; i++) { xs.push(A.re[i + j * A.r]); if (A.im) ys.push(A.im[i + j * A.r]); } if (A.im && cplxF) { const [u, v] = cplxF(xs, ys); R.re[j] = u; R.im[j] = v; } else R.re[j] = f(xs); }
    return R.im ? dropIm(R) : R;
  }
  const R = new Mat(A.r, 1); if (A.im && cplxF) R.im = new Float64Array(A.r);
  for (let i = 0; i < A.r; i++) { const xs = [], ys = []; for (let j = 0; j < A.c; j++) { xs.push(A.re[i + j * A.r]); if (A.im) ys.push(A.im[i + j * A.r]); } if (A.im && cplxF) { const [u, v] = cplxF(xs, ys); R.re[i] = u; R.im[i] = v; } else R.re[i] = f(xs); }
  return R.im ? dropIm(R) : R;
}
const dimArg = (args, k) => (args.length > k ? S(args[k], 'dim') : 0);

/* ---------- constants ---------- */
B.pi = (args, n, ctx) => (ctx && ctx.I.mp && ctx.I.mp.state.digits ? ctx.I.mp.pi() : num(Math.PI));
B.e = () => num(Math.E);
B.Inf = B.inf = args => fill(args, Infinity);
B.NaN = B.nan = args => fill(args, NaN);
B.eps = args => { if (args.length && isStr(args[0]) && toStr(args[0]) === 'single') return O.toSingle(num(2 ** -23)); if (args.length && args[0].single) { const x = Math.abs(args[0].re[0]); const e = Math.floor(Math.log2(x || 2 ** -126)); return O.toSingle(num(2 ** (e - 23))); } if (args.length && !isStr(args[0])) { const x = Math.abs(S(args[0], 'eps')); if (!x) return num(2 ** -1074); const e = Math.floor(Math.log2(x)); return num(2 ** (e - 52)); } return num(2 ** -52); };
B.realmax = args => (args && args.length && isStr(args[0]) && toStr(args[0]) === 'single' ? O.toSingle(num(3.4028234663852886e38)) : num(Number.MAX_VALUE));
B.realmin = args => (args && args.length && isStr(args[0]) && toStr(args[0]) === 'single' ? O.toSingle(num(1.1754943508222875e-38)) : num(2.2250738585072014e-308));
B.intmax = () => num(2147483647);
B.i = B.j = B.I = B.J = () => cplx(0, 1);
B.true = args => { const R = fill(args, 1); R.logical = true; return R; };
B.false = args => { const R = fill(args, 0); R.logical = true; return R; };
function dims(args) {
  const a = args.filter(x => !isStr(x));
  if (!a.length) return [1, 1];
  if (a.length === 1) { const v = N(a[0], 'size'); return v.n === 1 ? [v.re[0], v.re[0]] : [v.re[0], v.re[1]]; }
  return [S(a[0], 'size'), S(a[1], 'size')];
}
function fill(args, x) { const [r, c] = dims(args); const R = new Mat(Math.max(0, r), Math.max(0, c)); R.re.fill(x); return R; }
const cls = (args, R) => (args.some(a => isStr(a) && toStr(a) === 'single') ? O.toSingle(R) : R);
B.zeros = args => cls(args, fill(args, 0));
B.ones = args => cls(args, fill(args, 1));
B.eye = args => { const [r, c] = dims(args); return O.identity(r, c); };
/* random numbers: Math.random, or a seeded generator (mulberry32) after rng(seed), so that runs repeat.
   The sequence is Calculator+'s own: rng(1) here does not give MATLAB's numbers. */
let rngState = null;
const rnd = () => { if (rngState === null) return Math.random(); rngState = (rngState + 0x6D2B79F5) >>> 0; let t = rngState; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
B.rng = args => { if (!args.length) return; const a = args[0]; if (isStr(a)) { const w = toStr(a); rngState = w === 'shuffle' ? null : 0; } else rngState = S(a, 'rng') >>> 0; };
B.rand = args => { if (args.length && isStr(args[0])) return; const [r, c] = dims(args); const R = new Mat(r, c); for (let k = 0; k < R.n; k++) R.re[k] = rnd(); return R; };
B.randn = args => { const [r, c] = dims(args); const R = new Mat(r, c); for (let k = 0; k < R.n; k++) { const u = 1 - rnd(), v = rnd(); R.re[k] = Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); } return R; };
B.randi = args => { const lim = N(args[0], 'randi'); const lo = lim.n > 1 ? lim.re[0] : 1, hi = lim.n > 1 ? lim.re[1] : lim.re[0]; const [r, c] = dims(args.slice(1)); const R = new Mat(r, c); for (let k = 0; k < R.n; k++) R.re[k] = lo + Math.floor(rnd() * (hi - lo + 1)); return R; };
B.linspace = args => { const a = S(args[0], 'linspace'), b = S(args[1], 'linspace'), n = Math.floor(opt(args, 2, 100)); const R = new Mat(1, Math.max(n, 0)); for (let k = 0; k < n; k++) R.re[k] = n === 1 ? b : a + (b - a) * k / (n - 1); if (n > 1) { R.re[0] = a; R.re[n - 1] = b; } return R; };
B.logspace = args => { const a = S(args[0], 'logspace'), b = S(args[1], 'logspace'), n = Math.floor(opt(args, 2, 50)); const R = new Mat(1, n); for (let k = 0; k < n; k++) R.re[k] = 10 ** (n === 1 ? b : a + (b - a) * k / (n - 1)); return R; };
B.colon = args => O.colonRange(S(args[0], 'colon'), args.length > 2 ? S(args[1], 'colon') : 1, S(args[args.length - 1], 'colon'));

/* ---------- size and shape ---------- */
const anyN = v => v.n !== undefined ? v.n : 1;
B.size = (args, nout) => {
  const v = args[0], r = v.r ?? 1, c = v.c ?? 1;
  if (args.length > 1) { const d = S(args[1], 'size'); return num(d === 1 ? r : d === 2 ? c : 1); }
  if (nout <= 1) return rowVec([r, c]);
  const out = [num(r), num(c)]; for (let k = 2; k < nout; k++) out.push(num(1)); return out;
};
B.numel = args => num(anyN(args[0]));
B.length = args => { const v = args[0]; return num(anyN(v) === 0 ? 0 : Math.max(v.r ?? 1, v.c ?? 1)); };
B.ndims = () => num(2);
B.isempty = args => bool(anyN(args[0]) === 0);
B.isscalar = args => bool(anyN(args[0]) === 1);
B.isvector = args => bool((args[0].r === 1 || args[0].c === 1) && anyN(args[0]) >= 1);
B.isrow = args => bool(args[0].r === 1);
B.iscolumn = args => bool(args[0].c === 1);
B.issquare = args => bool(args[0].r === args[0].c);
B.reshape = args => {
  const A = args[0]; let r, c;
  if (args.length === 2) { const d = N(args[1], 'reshape'); r = d.re[0]; c = d.re[1]; }
  else { r = args[1].n === 0 ? null : S(args[1], 'reshape'); c = args[2].n === 0 ? null : S(args[2], 'reshape'); if (r === null) r = A.n / c; if (c === null) c = A.n / r; }
  if (r * c !== A.n) throw new MError('Number of elements must not change. Use [] as one of the size inputs to automatically calculate the appropriate size for that dimension.');
  if (A.type === 'cell') return new Cell(r, c, A.d.slice());
  const R = copyMat(A); R.r = r; R.c = c; return R;
};
B.repmat = args => {
  const A = args[0]; let m, n;
  if (args.length === 2) { const d = N(args[1], 'repmat'); m = d.re[0]; n = d.n > 1 ? d.re[1] : m; } else { m = S(args[1], 'repmat'); n = S(args[2], 'repmat'); }
  const row = O.hcat(Array(n).fill(A)); return O.vcat(Array(m).fill(row));
};
B.cat = args => { const d = S(args[0], 'cat'); return d === 1 ? O.vcat(args.slice(1)) : O.hcat(args.slice(1)); };
B.horzcat = args => O.hcat(args);
B.vertcat = args => O.vcat(args);
B.fliplr = args => { const A = args[0]; return O.indexGet(A, [':', O.colonRange(A.c, -1, 1)]); };
B.flipud = args => { const A = args[0]; return O.indexGet(A, [O.colonRange(A.r, -1, 1), ':']); };
B.flip = args => (args[0].r === 1 ? B.fliplr(args) : B.flipud(args));
B.transpose = args => O.transpose(args[0], false);
B.ctranspose = args => O.transpose(args[0], true);
B.diag = args => {
  const A = N(args[0], 'diag'), k = opt(args, 1, 0);
  if (A.r === 1 || A.c === 1) { const n = A.n + Math.abs(k), R = new Mat(n, n); if (A.im) R.im = new Float64Array(n * n); for (let i = 0; i < A.n; i++) { const r = k >= 0 ? i : i - k, c = k >= 0 ? i + k : i; R.re[r + c * n] = A.re[i]; if (A.im) R.im[r + c * n] = A.im[i]; } return A.im ? dropIm(R) : R; }
  const d = [], di = []; for (let i = 0; i < A.r; i++) { const j = i + k; if (j >= 0 && j < A.c) { d.push(A.re[i + j * A.r]); di.push(A.im ? A.im[i + j * A.r] : 0); } }
  const R = colVec(d); if (A.im) { R.im = Float64Array.from(di); return dropIm(R); } return R;
};
B.triu = args => { const A = copyMat(N(args[0], 'triu')); A.mp = null; const k = opt(args, 1, 0); for (let i = 0; i < A.r; i++) for (let j = 0; j < A.c; j++) if (j - i < k) { A.re[i + j * A.r] = 0; if (A.im) A.im[i + j * A.r] = 0; } return A; };
B.tril = args => { const A = copyMat(N(args[0], 'tril')); A.mp = null; const k = opt(args, 1, 0); for (let i = 0; i < A.r; i++) for (let j = 0; j < A.c; j++) if (j - i > k) { A.re[i + j * A.r] = 0; if (A.im) A.im[i + j * A.r] = 0; } return A; };
B.trace = args => { const A = N(args[0], 'trace'); let s = 0, t = 0; for (let i = 0; i < Math.min(A.r, A.c); i++) { s += A.re[i + i * A.r]; if (A.im) t += A.im[i + i * A.r]; } const R = num(s); if (t) R.im = new Float64Array([t]); return R; };

/* ---------- elementary math ---------- */
B.abs = args => { const A = N(args[0], 'abs'); const R = new Mat(A.r, A.c); for (let k = 0; k < A.n; k++) R.re[k] = A.im ? Math.hypot(A.re[k], A.im[k]) : Math.abs(A.re[k]); return R; };
B.sqrt = mapDomain(Math.sqrt, x => x >= 0 || Number.isNaN(x), csqrt);
B.exp = map1(Math.exp, cexp);
B.log = mapDomain(Math.log, x => x >= 0 || Number.isNaN(x), clog);
B.log10 = mapDomain(Math.log10, x => x >= 0 || Number.isNaN(x), (a, b) => { const [u, v] = clog(a, b); return [u / Math.LN10, v / Math.LN10]; });
B.log2 = mapDomain(Math.log2, x => x >= 0 || Number.isNaN(x), (a, b) => { const [u, v] = clog(a, b); return [u / Math.LN2, v / Math.LN2]; });
B.log1p = map1(Math.log1p); B.expm1 = map1(Math.expm1);
B.sin = map1(Math.sin, (a, b) => [Math.sin(a) * Math.cosh(b), Math.cos(a) * Math.sinh(b)]);
B.cos = map1(Math.cos, (a, b) => [Math.cos(a) * Math.cosh(b), -Math.sin(a) * Math.sinh(b)]);
B.tan = map1(Math.tan);
B.asin = mapDomain(Math.asin, x => Math.abs(x) <= 1, (a, b) => { const [s1, s2] = csqrt(1 - a * a + b * b, -2 * a * b); const [l1, l2] = clog(-b + s1, a + s2); return [l2, -l1]; });
B.acos = mapDomain(Math.acos, x => Math.abs(x) <= 1, (a, b) => { const [s1, s2] = csqrt(1 - a * a + b * b, -2 * a * b); const [l1, l2] = clog(a - s2, b + s1); return [l2, -l1]; });
B.atan = map1(Math.atan);
B.sinh = map1(Math.sinh); B.cosh = map1(Math.cosh); B.tanh = map1(Math.tanh);
B.asinh = map1(Math.asinh); B.acosh = map1(Math.acosh); B.atanh = map1(Math.atanh);
B.sech = map1(x => 1 / Math.cosh(x)); B.csch = map1(x => 1 / Math.sinh(x)); B.coth = map1(x => 1 / Math.tanh(x));
B.asech = map1(x => Math.acosh(1 / x)); B.acsch = map1(x => Math.asinh(1 / x)); B.acoth = map1(x => Math.atanh(1 / x));
B.asec = map1(x => Math.acos(1 / x)); B.acsc = map1(x => Math.asin(1 / x)); B.acot = map1(x => Math.atan(1 / x));
B.sec = map1(x => 1 / Math.cos(x)); B.csc = map1(x => 1 / Math.sin(x)); B.cot = map1(x => 1 / Math.tan(x));
const deg = Math.PI / 180;
B.sind = map1(x => Math.sin(x * deg)); B.cosd = map1(x => Math.cos(x * deg)); B.tand = map1(x => Math.tan(x * deg));
B.asind = map1(x => Math.asin(x) / deg); B.acosd = map1(x => Math.acos(x) / deg); B.atand = map1(x => Math.atan(x) / deg);
B.deg2rad = map1(x => x * deg); B.rad2deg = map1(x => x / deg);
B.atan2 = args => O.elementwise(args[0], args[1], 'atan2', Math.atan2);
B.hypot = args => O.elementwise(args[0], args[1], 'hypot', Math.hypot);
B.floor = map1(Math.floor, (a, b) => [Math.floor(a), Math.floor(b)]);
B.ceil = map1(Math.ceil, (a, b) => [Math.ceil(a), Math.ceil(b)]);
const rnd0 = x => Math.sign(x) * Math.round(Math.abs(x));
B.round = args => { if (args.length > 1) { const d = S(args[1], 'round'), f = 10 ** d; return map1(x => rnd0(x * f) / f)([args[0]]); } return map1(rnd0, (a, b) => [rnd0(a), rnd0(b)])(args); };
B.fix = map1(Math.trunc, (a, b) => [Math.trunc(a), Math.trunc(b)]);
B.sign = map1(Math.sign);
B.mod = args => O.elementwise(args[0], args[1], 'mod', (a, b) => (b === 0 ? a : a - Math.floor(a / b) * b));
B.rem = args => O.elementwise(args[0], args[1], 'rem', (a, b) => (b === 0 ? a : a - Math.trunc(a / b) * b));
B.real = args => { const A = N(args[0], 'real'); return new Mat(A.r, A.c, A.re.slice()); };
B.imag = args => { const A = N(args[0], 'imag'); return new Mat(A.r, A.c, A.im ? A.im.slice() : new Float64Array(A.n)); };
B.conj = args => { const A = N(args[0], 'conj'); return new Mat(A.r, A.c, A.re.slice(), A.im ? A.im.map(x => -x) : null); };
B.angle = B.arg = args => { const A = N(args[0], 'angle'); return new Mat(A.r, A.c, A.re.map((x, k) => Math.atan2(A.im ? A.im[k] : 0, x))); };
B.complex = args => { const a = N(args[0], 'complex'), b = args.length > 1 ? N(args[1], 'complex') : num(0); const R = O.plus(a, O.times(b, cplx(0, 1))); if (!R.im) R.im = new Float64Array(R.n); return R; };
B.isreal = args => bool(args[0].type === 'num' && !args[0].im);
B.isnan = args => { const R = map1(x => +Number.isNaN(x))(args); R.logical = true; return R; };
B.isinf = args => { const R = map1(x => +(x === Infinity || x === -Infinity))(args); R.logical = true; return R; };
B.isfinite = args => { const R = map1(x => +Number.isFinite(x))(args); R.logical = true; return R; };
const fact = n => { if (n < 0 || !Number.isInteger(n)) return NaN; let p = 1; for (let k = 2; k <= n; k++) p *= k; return p; };
B.factorial = map1(fact);
B.nchoosek = args => { const n = S(args[0], 'nchoosek'), k = S(args[1], 'nchoosek'); let r = 1; for (let i = 1; i <= k; i++) r = r * (n - k + i) / i; return num(Math.round(r)); };
function lanczos(x) {
  if (x < 0.5) return Math.PI / (Math.sin(Math.PI * x) * lanczos(1 - x));
  const g = 7, c = [0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61503916999185, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7];
  x -= 1; let a = c[0]; const t = x + g + 0.5; for (let i = 1; i < 9; i++) a += c[i] / (x + i);
  return Math.sqrt(2 * Math.PI) * t ** (x + 0.5) * Math.exp(-t) * a;
}
B.gamma = map1(x => (Number.isInteger(x) && x > 0 && x < 171 ? fact(x - 1) : x <= 0 && Number.isInteger(x) ? Infinity : lanczos(x)));
B.erf = map1(x => { const t = 1 / (1 + 0.5 * Math.abs(x)); const y = 1 - t * Math.exp(-x * x - 1.26551223 + t * (1.00002368 + t * (0.37409196 + t * (0.09678418 + t * (-0.18628806 + t * (0.27886807 + t * (-1.13520398 + t * (1.48851587 + t * (-0.82215223 + t * 0.17087277))))))))); return x >= 0 ? y : -y; });
B.gcd = args => O.elementwise(args[0], args[1], 'gcd', (a, b) => { a = Math.abs(a); b = Math.abs(b); while (b) [a, b] = [b, a % b]; return a; });
B.lcm = args => O.elementwise(args[0], args[1], 'lcm', (a, b) => { let x = Math.abs(a), y = Math.abs(b); while (y) [x, y] = [y, x % y]; return x ? Math.abs(a * b) / x : 0; });
B.isprime = args => { const R = map1(n => { if (n < 2 || !Number.isInteger(n)) return 0; for (let d = 2; d * d <= n; d++) if (n % d === 0) return 0; return 1; })(args); R.logical = true; return R; };
B.power = args => O.epower(args[0], args[1]);
B.plus = args => O.plus(args[0], args[1]); B.minus = args => O.minus(args[0], args[1]);
B.times = args => O.times(args[0], args[1]); B.rdivide = args => O.rdivide(args[0], args[1]);
B.mtimes = args => O.mtimes(args[0], args[1]);

/* ---------- reductions ---------- */
const sumF = xs => xs.reduce((s, x) => s + x, 0);
B.sum = args => { const A = N(args[0], 'sum'); if (A.single && !A.im) return O.toSingle(reduce(A, dimArg(args, 1), xs => xs.reduce((s, x) => Math.fround(s + x), 0))); return reduce(A, dimArg(args, 1), sumF, (xs, ys) => [sumF(xs), sumF(ys)]); };
B.prod = args => reduce(N(args[0], 'prod'), dimArg(args, 1), xs => xs.reduce((s, x) => s * x, 1), (xs, ys) => xs.reduce(([a, b], x, k) => [a * x - b * ys[k], a * ys[k] + b * x], [1, 0]));
B.mean = args => reduce(N(args[0], 'mean'), dimArg(args, 1), xs => sumF(xs) / xs.length, (xs, ys) => [sumF(xs) / xs.length, sumF(ys) / ys.length]);
B.median = args => reduce(N(args[0], 'median'), dimArg(args, 1), xs => { const s = xs.slice().sort((a, b) => a - b), n = s.length; return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2; });
const variance = (xs, w) => { const n = xs.length, m = sumF(xs) / n; return n === 1 ? 0 : xs.reduce((s, x) => s + (x - m) ** 2, 0) / (w ? n : n - 1); };
B.var = args => reduce(N(args[0], 'var'), dimArg(args, 2), xs => variance(xs, args.length > 1 && args[1].n && S(args[1], 'var') === 1));
B.std = args => reduce(N(args[0], 'std'), dimArg(args, 2), xs => Math.sqrt(variance(xs, args.length > 1 && args[1].n && S(args[1], 'std') === 1)));
B.mode = args => reduce(N(args[0], 'mode'), dimArg(args, 1), xs => { const c = new Map(); let best = NaN, bc = 0; for (const x of xs.slice().sort((a, b) => a - b)) { const k = (c.get(x) || 0) + 1; c.set(x, k); if (k > bc) { bc = k; best = x; } } return best; });
B.xor = args => O.elementwise(N(args[0], 'xor'), N(args[1], 'xor'), 'xor', (a, b) => +((a !== 0) !== (b !== 0)), undefined, true);
B.any = args => { const R = reduce(N(args[0], 'any'), dimArg(args, 1), xs => +xs.some(x => x !== 0 && !Number.isNaN(x))); if (args[0].n === 0) R.re[0] = 0; R.logical = true; return R; };
B.all = args => { const R = reduce(N(args[0], 'all'), dimArg(args, 1), xs => +xs.every(x => x !== 0)); R.logical = true; return R; };
function cumulative(A, dim, f, z, cf) {
  A = N(A, 'cumulative'); dim = vecOrCols(A, dim); const R = new Mat(A.r, A.c), cx = A.im && cf; if (cx) R.im = new Float64Array(A.n);
  const run = ks => { let s = z, t = [z, 0]; for (const k of ks) { if (cx) { t = cf(t, [A.re[k], A.im[k]]); R.re[k] = t[0]; R.im[k] = t[1]; } else { s = f(s, A.re[k]); R.re[k] = s; } } };
  if (dim === 1) for (let j = 0; j < A.c; j++) { const ks = []; for (let i = 0; i < A.r; i++) ks.push(i + j * A.r); run(ks); }
  else for (let i = 0; i < A.r; i++) { const ks = []; for (let j = 0; j < A.c; j++) ks.push(i + j * A.r); run(ks); }
  return cx ? dropIm(R) : R;
}
B.cumsum = args => cumulative(args[0], dimArg(args, 1), (s, x) => s + x, 0, (s, x) => [s[0] + x[0], s[1] + x[1]]);
B.cumprod = args => cumulative(args[0], dimArg(args, 1), (s, x) => s * x, 1, (s, x) => [s[0] * x[0] - s[1] * x[1], s[0] * x[1] + s[1] * x[0]]);
function minmax(args, nout, better, name) {
  const A = N(args[0], name);
  if (args.length >= 2 && args[1].n) return O.elementwise(A, args[1], name, (a, b) => (Number.isNaN(a) ? b : Number.isNaN(b) ? a : better(a, b) ? a : b));
  const dim = dimArg(args, 2) || vecOrCols(A, 0);
  if (!A.n) return nout > 1 ? [empty(), empty()] : empty();
  const val = A.im ? (k => Math.hypot(A.re[k], A.im[k])) : (k => A.re[k]);
  const pick = ks => { let b = -1; for (const k of ks) { if (Number.isNaN(val(k))) continue; if (b < 0 || better(val(k), val(b))) b = k; } return b < 0 ? ks[0] : b; };
  const outer = dim === 1 ? A.c : A.r, inner = dim === 1 ? A.r : A.c;
  const M = dim === 1 ? new Mat(1, outer) : new Mat(outer, 1), I = dim === 1 ? new Mat(1, outer) : new Mat(outer, 1);
  if (A.im) M.im = new Float64Array(outer);
  for (let o = 0; o < outer; o++) {
    const ks = []; for (let t = 0; t < inner; t++) ks.push(dim === 1 ? t + o * A.r : o + t * A.r);
    const b = pick(ks); M.re[o] = A.re[b]; if (A.im) M.im[o] = A.im[b]; if (A.mp) { M.mp = M.mp || new Array(outer); M.mp[o] = A.mp[b]; } I.re[o] = ks.indexOf(b) + 1;
  }
  return nout > 1 ? [dropIm(M), I] : dropIm(M);
}
B.max = (args, nout) => minmax(args, nout, (a, b) => a > b, 'max');
B.min = (args, nout) => minmax(args, nout, (a, b) => a < b, 'min');
B.sort = (args, nout) => {
  const A = args[0];
  const desc = args.some(a => isStr(a) && toStr(a).toLowerCase() === 'descend');
  if (A.type === 'cell') { const s = A.d.map(toStr).map((x, k) => [x, k]).sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : a[1] - b[1])); if (desc) s.reverse(); const R = new Cell(A.r, A.c, s.map(([x]) => str(x))); return nout > 1 ? [R, rowVec(s.map(([, k]) => k + 1))] : R; }
  N(A, 'sort');
  const dim = vecOrCols(A, 0), R = copyMat(A), I = new Mat(A.r, A.c);
  const outer = dim === 1 ? A.c : A.r, inner = dim === 1 ? A.r : A.c;
  for (let o = 0; o < outer; o++) {
    const ks = []; for (let t = 0; t < inner; t++) ks.push(dim === 1 ? t + o * A.r : o + t * A.r);
    if (A.im) { const key = k => [Math.hypot(A.re[k], A.im[k]), Math.atan2(A.im[k], A.re[k])]; const order = ks.map((k, t) => [key(k), t]).sort((a, b) => (desc ? (b[0][0] - a[0][0]) || (b[0][1] - a[0][1]) : (a[0][0] - b[0][0]) || (a[0][1] - b[0][1])) || a[1] - b[1]); order.forEach(([, t], q) => { R.re[ks[q]] = A.re[ks[t]]; R.im[ks[q]] = A.im[ks[t]]; I.re[ks[q]] = t + 1; }); continue; }
    const order = ks.map((k, t) => [A.re[k], t]).sort((a, b) => (Number.isNaN(a[0]) ? 1 : Number.isNaN(b[0]) ? -1 : desc ? b[0] - a[0] : a[0] - b[0]) || a[1] - b[1]);
    order.forEach(([x, t], q) => { R.re[ks[q]] = x; I.re[ks[q]] = t + 1; if (A.mp) R.mp[ks[q]] = A.mp[ks[t]]; });
  }
  return nout > 1 ? [R, I] : R;
};
B.find = (args, nout) => {
  const A = N(args[0], 'find'), lim = args.length > 1 ? S(args[1], 'find') : Infinity;
  const last = args.length > 2 && isStr(args[2]) && /^last$/i.test(toStr(args[2]));   // find(x, k, 'last')
  const nz = k => A.re[k] !== 0 || (A.im && A.im[k] !== 0);
  let ks = [];
  if (last) { for (let k = A.n - 1; k >= 0 && ks.length < lim; k--) if (nz(k)) ks.push(k); ks.reverse(); }
  else for (let k = 0; k < A.n && ks.length < lim; k++) if (nz(k)) ks.push(k);
  if (nout >= 2) { const r = ks.map(k => (k % A.r) + 1), c = ks.map(k => Math.floor(k / A.r) + 1); return A.r === 1 ? [rowVec(r), rowVec(c)] : [colVec(r), colVec(c)]; }
  const out = ks.map(k => k + 1);
  return A.r === 1 ? rowVec(out) : colVec(out);
};
B.diff = args => {
  let A = N(args[0], 'diff'); const n = args.length > 1 ? S(args[1], 'diff') : 1;
  for (let t = 0; t < n; t++) {
    if (A.r === 1) { const R = new Mat(1, Math.max(0, A.c - 1)); for (let k = 0; k < R.c; k++) R.re[k] = A.re[k + 1] - A.re[k]; A = R; }
    else { const R = new Mat(Math.max(0, A.r - 1), A.c); for (let j = 0; j < A.c; j++) for (let i = 0; i < R.r; i++) R.re[i + j * R.r] = A.re[i + 1 + j * A.r] - A.re[i + j * A.r]; A = R; }
  }
  return A;
};
// trapz/cumtrapz: trapz(Y), trapz(X,Y), trapz(Y,dim), trapz(X,Y,dim); X a vector of points or a scalar spacing; matrices work along dim (first non-singleton by default)
function trapzArgs(args, fn) {
  let x = null, y, dim = 0;
  if (args.length === 1) y = N(args[0], fn);
  else if (args.length === 2) { const a = N(args[0], fn), b = N(args[1], fn); if (b.n === 1 && a.n > 1) { y = a; dim = S(b, fn); } else { x = a; y = b; } }
  else { x = N(args[0], fn); y = N(args[1], fn); dim = S(args[2], fn); }
  if (!dim) dim = y.r !== 1 ? 1 : 2;
  const len = dim === 1 ? y.r : dim === 2 ? y.c : 1, lines = dim === 1 ? y.c : dim === 2 ? y.r : y.n;
  if (x && x.n !== 1 && x.n !== len) throw new Error(`${fn}: length(X) must match the size of Y along dimension ${dim}`);
  const dx = k => (!x ? 1 : x.n === 1 ? x.re[0] : x.re[k] - x.re[k - 1]);
  const at = (line, k) => (dim === 1 ? k + line * y.r : dim === 2 ? line + k * y.r : line);
  return { y, dim, len, lines, dx, at };
}
B.trapz = args => {
  const { y, dim, len, lines, dx, at } = trapzArgs(args, 'trapz');
  if (dim > 2) return y;
  const R = dim === 1 ? new Mat(1, y.c) : new Mat(y.r, 1);
  for (let l = 0; l < lines; l++) { let s = 0; for (let k = 1; k < len; k++) s += dx(k) * (y.re[at(l, k)] + y.re[at(l, k - 1)]) / 2; R.re[l] = s; }
  return R;
};
B.cumtrapz = args => {
  const { y, dim, len, lines, dx, at } = trapzArgs(args, 'cumtrapz');
  const R = new Mat(y.r, y.c); if (dim > 2) return R;
  for (let l = 0; l < lines; l++) { let s = 0; for (let k = 1; k < len; k++) { s += dx(k) * (y.re[at(l, k)] + y.re[at(l, k - 1)]) / 2; R.re[at(l, k)] = s; } }
  return R;
};
B.dot = args => { const a = N(args[0], 'dot'), b = N(args[1], 'dot'); if (a.n !== b.n) throw new MError('A and B must be the same size.'); if (a.im || b.im) { let u = 0, v = 0; for (let k = 0; k < a.n; k++) { const ar = a.re[k], ai = a.im ? -a.im[k] : 0, br = b.re[k], bi = b.im ? b.im[k] : 0; u += ar * br - ai * bi; v += ar * bi + ai * br; } const R = num(u); R.im = new Float64Array([v]); return dropIm(R); } let s = 0; for (let k = 0; k < a.n; k++) s += a.re[k] * b.re[k]; return num(s); };
B.cross = args => { const a = N(args[0], 'cross').re, b = N(args[1], 'cross').re; const v = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; return args[0].r === 1 ? rowVec(v) : colVec(v); };
B.kron = args => { const A = N(args[0], 'kron'), Bm = N(args[1], 'kron'); const R = new Mat(A.r * Bm.r, A.c * Bm.c); for (let i = 0; i < A.r; i++) for (let j = 0; j < A.c; j++) for (let k = 0; k < Bm.r; k++) for (let l = 0; l < Bm.c; l++) R.re[(i * Bm.r + k) + (j * Bm.c + l) * R.r] = A.re[i + j * A.r] * Bm.re[k + l * Bm.r]; return R; };

/* ---------- linear algebra ---------- */
B.inv = (args, n, ctx) => O.inverse(N(args[0], 'inv'), ctx.warn);
B.det = args => { const A = N(args[0], 'det'); if (A.r !== A.c) throw new MError('Matrix must be square.'); if (!A.n) return num(1);
  if (A.im) { const n = A.r, R = [], I = []; for (let i = 0; i < n; i++) { R.push([]); I.push([]); for (let j = 0; j < n; j++) { R[i].push(A.re[i + j * n]); I[i].push(A.im[i + j * n]); } } let dr = 1, di = 0;
    for (let k = 0; k < n; k++) { let p = k; for (let i = k + 1; i < n; i++) if (Math.hypot(R[i][k], I[i][k]) > Math.hypot(R[p][k], I[p][k])) p = i;
      if (p !== k) { [R[p], R[k]] = [R[k], R[p]]; [I[p], I[k]] = [I[k], I[p]]; dr = -dr; di = -di; }
      const pr = R[k][k], pi = I[k][k]; [dr, di] = [dr * pr - di * pi, dr * pi + di * pr]; const q = pr * pr + pi * pi; if (!q) return num(0);
      for (let i = k + 1; i < n; i++) { const fr = (R[i][k] * pr + I[i][k] * pi) / q, fi = (I[i][k] * pr - R[i][k] * pi) / q; for (let j = k; j < n; j++) { R[i][j] -= fr * R[k][j] - fi * I[k][j]; I[i][j] -= fr * I[k][j] + fi * R[k][j]; } } }
    const D = num(dr); D.im = new Float64Array([di]); return dropIm(D); } const d = O.luDecomp(O.toRows(A)); let p = d.sign; for (let i = 0; i < A.r; i++) p *= d.lu[i][i]; return num(p); };
B.mldivide = (args, n, ctx) => O.mldivide(args[0], args[1], ctx.warn);
B.mrdivide = (args, n, ctx) => O.mrdivide(args[0], args[1], ctx.warn);
B.lu = (args, nout) => {
  const A = N(args[0], 'lu'), n = A.r;
  let d;
  if (A.single) {                                                 // single precision: every operation rounded to single
    const a = O.toRows(A).map(r => r.map(Math.fround)), piv = [...Array(n).keys()], f = Math.fround;
    for (let k = 0; k < n; k++) {
      let p = k; for (let i = k + 1; i < n; i++) if (Math.abs(a[i][k]) > Math.abs(a[p][k])) p = i;
      if (p !== k) { [a[p], a[k]] = [a[k], a[p]]; [piv[p], piv[k]] = [piv[k], piv[p]]; }
      if (a[k][k] === 0) continue;
      for (let i = k + 1; i < n; i++) { const m = a[i][k] = f(a[i][k] / a[k][k]); for (let j = k + 1; j < n; j++) a[i][j] = f(a[i][j] - f(m * a[k][j])); }
    }
    d = { lu: a, piv };
  } else d = O.luDecomp(O.toRows(A));
  const L = new Mat(n, n), U = new Mat(n, n), P = new Mat(n, n);
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { if (j < i) L.re[i + j * n] = d.lu[i][j]; else U.re[i + j * n] = d.lu[i][j]; if (i === j) L.re[i + j * n] = 1; }
  d.piv.forEach((p, i) => { P.re[i + p * n] = 1; });
  if (A.single) { O.toSingle(L); O.toSingle(U); O.toSingle(P); }
  const vec = args.slice(1).some(a => isStr(a) && /^vector$/i.test(toStr(a)));
  if (nout >= 3 && vec) {                                         // [L,U,p] = lu(A,'vector'): A(p,:) = L*U
    const pv = new Mat(1, n); d.piv.forEach((p, i) => { pv.re[i] = p + 1; });
    return [L, U, pv];
  }
  if (nout >= 3) return [L, U, P];
  return [O.mtimes(O.transpose(P), L), U];                        // [L,U] = lu(A): L is permuted lower triangular
};
B.chol = args => {
  const A = O.toRows(N(args[0], 'chol')), n = A.length, U = Array.from({ length: n }, () => new Array(n).fill(0));
  for (let j = 0; j < n; j++) {
    let s = A[j][j]; for (let k = 0; k < j; k++) s -= U[k][j] ** 2;
    if (s <= 0) throw new MError('Matrix must be positive definite.');
    U[j][j] = Math.sqrt(s);
    for (let i = j + 1; i < n; i++) { let t = A[j][i]; for (let k = 0; k < j; k++) t -= U[k][j] * U[k][i]; U[j][i] = t / U[j][j]; }
  }
  return O.fromRowsArr(U, n, n);
};
function complexQR(M, args, nout) {   // Householder QR of a complex matrix: v = x − αe₁ with α = −e^{i·arg x₁}‖x‖, H = I − 2vvᴴ/(vᴴv)
  const m = M.r, n = M.c;
  const Rr = [], Ri = [], Qr = [], Qi = [];
  for (let i = 0; i < m; i++) { Rr.push([]); Ri.push([]); Qr.push(new Array(m).fill(0)); Qi.push(new Array(m).fill(0)); Qr[i][i] = 1; for (let j = 0; j < n; j++) { Rr[i].push(M.re[i + j * m]); Ri[i].push(M.im ? M.im[i + j * m] : 0); } }
  for (let k = 0; k < Math.min(m - 1, n); k++) {
    let s = 0; for (let i = k; i < m; i++) s += Rr[i][k] ** 2 + Ri[i][k] ** 2; s = Math.sqrt(s); if (!s) continue;
    const a = Math.hypot(Rr[k][k], Ri[k][k]), cr = a ? Rr[k][k] / a : 1, ci = a ? Ri[k][k] / a : 0;   // e^{i·arg x₁}
    const vr = new Array(m).fill(0), vi = new Array(m).fill(0);
    for (let i = k; i < m; i++) { vr[i] = Rr[i][k]; vi[i] = Ri[i][k]; }
    vr[k] += s * cr; vi[k] += s * ci;                                // v₁ = x₁ − α = x₁ + e^{iθ}‖x‖
    let vv = 0; for (let i = k; i < m; i++) vv += vr[i] ** 2 + vi[i] ** 2; if (!vv) continue;
    for (let j = 0; j < n; j++) {                                    // R ← R − (2/vv) v (vᴴ R)
      let dr = 0, di = 0; for (let i = k; i < m; i++) { dr += vr[i] * Rr[i][j] + vi[i] * Ri[i][j]; di += vr[i] * Ri[i][j] - vi[i] * Rr[i][j]; }
      dr *= 2 / vv; di *= 2 / vv;
      for (let i = k; i < m; i++) { Rr[i][j] -= vr[i] * dr - vi[i] * di; Ri[i][j] -= vr[i] * di + vi[i] * dr; }
    }
    for (let i = 0; i < m; i++) {                                    // Q ← Q − (2/vv)(Q v) vᴴ
      let dr = 0, di = 0; for (let l = k; l < m; l++) { dr += Qr[i][l] * vr[l] - Qi[i][l] * vi[l]; di += Qr[i][l] * vi[l] + Qi[i][l] * vr[l]; }
      dr *= 2 / vv; di *= 2 / vv;
      for (let l = k; l < m; l++) { Qr[i][l] -= dr * vr[l] + di * vi[l]; Qi[i][l] -= di * vr[l] - dr * vi[l]; }
    }
  }
  for (let i = 0; i < m; i++) for (let j = 0; j < Math.min(i, n); j++) { Rr[i][j] = 0; Ri[i][j] = 0; }
  const mk = (re, im, r, c) => { const X = new Mat(r, c); X.im = new Float64Array(r * c); for (let i = 0; i < r; i++) for (let j = 0; j < c; j++) { X.re[i + j * r] = re[i][j]; X.im[i + j * r] = im[i][j]; } return X; };
  const econ = args.length > 1 && m > n, rq = econ ? n : m;
  const Rm = mk(Rr, Ri, rq, n);
  if (nout < 2) return Rm;
  return [mk(Qr.map(r => r.slice(0, rq)), Qi.map(r => r.slice(0, rq)), m, rq), Rm];
}
function pivotQR(M, args, nout) {   // [Q,R,E] = qr(A): Householder with column pivoting (largest remaining column norm), A*E = Q*R
  const m = M.r, n = M.c, R = O.toRows(M), Q = Array.from({ length: m }, (_, i) => Array.from({ length: m }, (_, j) => +(i === j)));
  const perm = Array.from({ length: n }, (_, j) => j);
  for (let k = 0; k < Math.min(m, n); k++) {
    let best = k, bn = -1; for (let j = k; j < n; j++) { let t = 0; for (let i = k; i < m; i++) t += R[i][j] ** 2; if (t > bn) { bn = t; best = j; } }
    if (best !== k) { for (let i = 0; i < m; i++) { const t = R[i][k]; R[i][k] = R[i][best]; R[i][best] = t; } const t = perm[k]; perm[k] = perm[best]; perm[best] = t; }
    if (k === m - 1) break;
    const s = Math.sqrt(bn); if (!s) continue;
    const alpha = R[k][k] > 0 ? -s : s; const v = new Array(m).fill(0); for (let i = k; i < m; i++) v[i] = R[i][k]; v[k] -= alpha;
    const vv = v.reduce((t, x) => t + x * x, 0); if (!vv) continue;
    for (let j = 0; j < n; j++) { let d = 0; for (let i = k; i < m; i++) d += v[i] * R[i][j]; d *= 2 / vv; for (let i = k; i < m; i++) R[i][j] -= d * v[i]; }
    for (let i = 0; i < m; i++) { let d = 0; for (let l = k; l < m; l++) d += Q[i][l] * v[l]; d *= 2 / vv; for (let l = k; l < m; l++) Q[i][l] -= d * v[l]; }
  }
  for (let i = 0; i < m; i++) for (let j = 0; j < Math.min(i, n); j++) R[i][j] = 0;
  const flag = args.length > 1 ? (isStr(args[1]) ? toStr(args[1]).toLowerCase() : 'econ') : '';
  const econ = flag === 'econ' || flag === '0' || (args.length > 1 && !isStr(args[1])), vec = econ || flag === 'vector';
  const rq = econ && m > n ? n : m;
  let E; if (vec) { E = new Mat(1, n); perm.forEach((p, j) => { E.re[j] = p + 1; }); } else { E = new Mat(n, n); perm.forEach((p, j) => { E.re[p + j * n] = 1; }); }
  return [O.fromRowsArr(Q.map(r => r.slice(0, rq)), m, rq), O.fromRowsArr(R.slice(0, rq), rq, n), E];
}
B.qr = (args, nout) => {
  { const M0 = N(args[0], 'qr'); if (M0.im && M0.im.some(x => x !== 0)) return complexQR(M0, args, nout); if (nout >= 3) return pivotQR(M0, args, nout); }
  const A = O.toRows(N(args[0], 'qr')), m = A.length, n = A[0].length;
  const Q = Array.from({ length: m }, (_, i) => Array.from({ length: m }, (_, j) => +(i === j))), R = A.map(r => r.slice());
  for (let k = 0; k < Math.min(m - 1, n); k++) {
    let s = 0; for (let i = k; i < m; i++) s += R[i][k] ** 2; s = Math.sqrt(s); if (!s) continue;
    const alpha = R[k][k] > 0 ? -s : s; const v = new Array(m).fill(0); for (let i = k; i < m; i++) v[i] = R[i][k]; v[k] -= alpha;
    const vv = v.reduce((t, x) => t + x * x, 0); if (!vv) continue;
    for (let j = 0; j < n; j++) { let d = 0; for (let i = k; i < m; i++) d += v[i] * R[i][j]; d *= 2 / vv; for (let i = k; i < m; i++) R[i][j] -= d * v[i]; }
    for (let i = 0; i < m; i++) { let d = 0; for (let l = k; l < m; l++) d += Q[i][l] * v[l]; d *= 2 / vv; for (let l = k; l < m; l++) Q[i][l] -= d * v[l]; }
  }
  for (let i = 0; i < m; i++) for (let j = 0; j < Math.min(i, n); j++) R[i][j] = 0;
  if (args.length > 1 && m > n) return nout > 1 ? [O.fromRowsArr(Q.map(r => r.slice(0, n)), m, n), O.fromRowsArr(R.slice(0, n), n, n)] : O.fromRowsArr(R.slice(0, n), n, n);   // qr(A, 0), qr(A, 'econ')
  return nout > 1 ? [O.fromRowsArr(Q, m, m), O.fromRowsArr(R, m, n)] : O.fromRowsArr(R, m, n);
};
function symEig(a) {                       // Jacobi for symmetric matrices: values ascending, vectors as columns
  const n = a.length, A = a.map(r => r.slice()), V = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => +(i === j)));
  for (let sweep = 0; sweep < 100; sweep++) {
    let off = 0; for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) off += A[i][j] ** 2;
    if (off < 1e-30) break;
    for (let p = 0; p < n; p++) for (let q = p + 1; q < n; q++) {
      if (Math.abs(A[p][q]) < 1e-300) continue;
      const th = (A[q][q] - A[p][p]) / (2 * A[p][q]), t = Math.sign(th || 1) / (Math.abs(th) + Math.sqrt(th * th + 1)), c = 1 / Math.sqrt(t * t + 1), s = t * c;
      for (let k = 0; k < n; k++) { const x = A[k][p], y = A[k][q]; A[k][p] = c * x - s * y; A[k][q] = s * x + c * y; }
      for (let k = 0; k < n; k++) { const x = A[p][k], y = A[q][k]; A[p][k] = c * x - s * y; A[q][k] = s * x + c * y; }
      for (let k = 0; k < n; k++) { const x = V[k][p], y = V[k][q]; V[k][p] = c * x - s * y; V[k][q] = s * x + c * y; }
    }
  }
  const order = [...Array(n).keys()].sort((i, j) => A[i][i] - A[j][j]);
  return { vals: order.map(i => A[i][i]), vecs: V.map(r => order.map(i => r[i])) };
}
/** eigenvalues of a general real matrix: Hessenberg reduction + shifted QR (EISPACK hqr) */
/** Parlett–Reinsch balancing by powers of 2 (as LAPACK's xGEBAL and MATLAB's eig): eigenvalues unchanged,
 *  rows and columns of comparable size, so the QR algorithm keeps its accuracy on badly scaled matrices. */
function balance(H) {
  const n = H.length; let done = false;
  for (let sweep = 0; !done && sweep < 100; sweep++) {
    done = true;
    for (let i = 0; i < n; i++) {
      let c = 0, r = 0; for (let j = 0; j < n; j++) if (j !== i) { c += Math.abs(H[j][i]); r += Math.abs(H[i][j]); }
      if (!c || !r) continue;
      let g = r / 2, f = 1; const s0 = c + r;
      while (c < g) { f *= 2; c *= 4; }
      g = r * 2; while (c > g) { f /= 2; c /= 4; }
      if ((c + r) / f < 0.95 * s0) { done = false; for (let j = 0; j < n; j++) H[i][j] /= f; for (let j = 0; j < n; j++) H[j][i] *= f; }
    }
  }
  return H;
}
function hqrEig(a) {
  const n = a.length, H = balance(a.map(r => r.slice()));
  for (let m = 1; m < n - 1; m++) {                                  // reduce to Hessenberg form by elimination
    let x = 0, i = m; for (let j = m; j < n; j++) if (Math.abs(H[j][m - 1]) > Math.abs(x)) { x = H[j][m - 1]; i = j; }
    if (i !== m) { [H[i], H[m]] = [H[m], H[i]]; for (let j = 0; j < n; j++) [H[j][i], H[j][m]] = [H[j][m], H[j][i]]; }
    if (x) for (i = m + 1; i < n; i++) { let y = H[i][m - 1]; if (y) { y /= x; H[i][m - 1] = y; for (let j = m; j < n; j++) H[i][j] -= y * H[m][j]; for (let j = 0; j < n; j++) H[j][m] += y * H[j][i]; } }
  }
  for (let i = 2; i < n; i++) for (let j = 0; j < i - 1; j++) H[i][j] = 0;
  const wr = new Array(n).fill(0), wi = new Array(n).fill(0);
  let nn = n - 1, t = 0; let anorm = 0; for (let i = 0; i < n; i++) for (let j = Math.max(i - 1, 0); j < n; j++) anorm += Math.abs(H[i][j]);
  while (nn >= 0) {
    let its = 0, l;
    do {
      for (l = nn; l >= 1; l--) { const s = Math.abs(H[l - 1][l - 1]) + Math.abs(H[l][l]); if (Math.abs(H[l][l - 1]) + (s || anorm) === (s || anorm)) { H[l][l - 1] = 0; break; } }
      const x = H[nn][nn];
      if (l === nn) { wr[nn] = x + t; wi[nn--] = 0; }
      else {
        const y = H[nn - 1][nn - 1], w = H[nn][nn - 1] * H[nn - 1][nn];
        if (l === nn - 1) {
          const p = 0.5 * (y - x), q = p * p + w, z = Math.sqrt(Math.abs(q)); const xx = x + t;
          if (q >= 0) { const zz = p + (p >= 0 ? z : -z); wr[nn - 1] = wr[nn] = xx + zz; if (zz) wr[nn] = xx - w / zz; wi[nn - 1] = wi[nn] = 0; }
          else { wr[nn - 1] = wr[nn] = xx + p; wi[nn - 1] = -(wi[nn] = z); }
          nn -= 2;
        } else {
          if (its === 60) throw new MError('eig: no convergence.');
          let xx = x, yy = y, ww = w;
          if (its === 10 || its === 20) { t += x; for (let i = 0; i <= nn; i++) H[i][i] -= x; const s = Math.abs(H[nn][nn - 1]) + Math.abs(H[nn - 1][nn - 2]); yy = xx = 0.75 * s; ww = -0.4375 * s * s; }
          ++its;
          let m, p, q, r, z;
          for (m = nn - 2; m >= l; m--) {
            z = H[m][m]; r = xx - z; const s0 = yy - z;
            p = (r * s0 - ww) / H[m + 1][m] + H[m][m + 1]; q = H[m + 1][m + 1] - z - r - s0; r = H[m + 2][m + 1];
            const s = Math.abs(p) + Math.abs(q) + Math.abs(r); p /= s; q /= s; r /= s;
            if (m === l) break;
            const u = Math.abs(H[m][m - 1]) * (Math.abs(q) + Math.abs(r)), v = Math.abs(p) * (Math.abs(H[m - 1][m - 1]) + Math.abs(z) + Math.abs(H[m + 1][m + 1]));
            if (u + v === v) break;
          }
          for (let i = m + 2; i <= nn; i++) { H[i][i - 2] = 0; if (i !== m + 2) H[i][i - 3] = 0; }
          for (let k = m; k <= nn - 1; k++) {
            if (k !== m) { p = H[k][k - 1]; q = H[k + 1][k - 1]; r = 0; if (k !== nn - 1) r = H[k + 2][k - 1]; xx = Math.abs(p) + Math.abs(q) + Math.abs(r); if (xx) { p /= xx; q /= xx; r /= xx; } }
            const s = (p >= 0 ? 1 : -1) * Math.sqrt(p * p + q * q + r * r);
            if (s) {
              if (k === m) { if (l !== m) H[k][k - 1] = -H[k][k - 1]; } else H[k][k - 1] = -s * xx;
              p += s; xx = p / s; yy = q / s; z = r / s; q /= p; r /= p;
              for (let j = k; j <= nn; j++) { p = H[k][j] + q * H[k + 1][j]; if (k !== nn - 1) { p += r * H[k + 2][j]; H[k + 2][j] -= p * z; } H[k + 1][j] -= p * yy; H[k][j] -= p * xx; }
              const mmin = nn < k + 3 ? nn : k + 3;
              for (let i = l; i <= mmin; i++) { p = xx * H[i][k] + yy * H[i][k + 1]; if (k !== nn - 1) { p += z * H[i][k + 2]; H[i][k + 2] -= p * r; } H[i][k + 1] -= p * q; H[i][k] -= p; }
            }
          }
        }
      }
    } while (l < nn - 1);
  }
  return { wr, wi };
}
/* eigenvalues of a complex matrix: Hessenberg reduction + single-shift QR (Wilkinson shift) */
function complexEig(A) {
  const n = A.r, R = [], I = [];
  for (let i = 0; i < n; i++) { R.push([]); I.push([]); for (let j = 0; j < n; j++) { R[i].push(A.re[i + j * n]); I[i].push(A.im ? A.im[i + j * n] : 0); } }
  const cmul = (a, b, c, d) => [a * c - b * d, a * d + b * c];
  const cdiv = (a, b, c, d) => { const q = c * c + d * d; return [(a * c + b * d) / q, (b * c - a * d) / q]; };
  const csq = (a, b) => { const m = Math.hypot(a, b); let u = Math.sqrt((m + a) / 2), v = Math.sqrt(Math.max(0, (m - a) / 2)); if (b < 0) v = -v; return [u, v]; };
  // rotation on rows p,q and columns p,q (unitary similarity) with c real, s complex
  const rot = (p, q, c, sr, si, lo, hi) => {
    for (let j = lo; j < n; j++) { // rows: [c s; -conj(s) c]
      const ar = R[p][j], ai = I[p][j], br = R[q][j], bi = I[q][j];
      const [t1, t2] = cmul(sr, si, br, bi), [u1, u2] = cmul(sr, -si, ar, ai);
      R[p][j] = c * ar + t1; I[p][j] = c * ai + t2; R[q][j] = -u1 + c * br; I[q][j] = -u2 + c * bi;
    }
    for (let i = 0; i <= Math.min(hi, n - 1); i++) { // columns: times [c -s; conj(s) c]
      const ar = R[i][p], ai = I[i][p], br = R[i][q], bi = I[i][q];
      const [t1, t2] = cmul(sr, -si, br, bi), [u1, u2] = cmul(sr, si, ar, ai);
      R[i][p] = c * ar + t1; I[i][p] = c * ai + t2; R[i][q] = -u1 + c * br; I[i][q] = -u2 + c * bi;
    }
  };
  const giv = (ar, ai, br, bi) => { const na = Math.hypot(ar, ai), nb = Math.hypot(br, bi); if (nb === 0) return [1, 0, 0]; if (na === 0) { const r = nb; return [0, br / r, -bi / r]; } const r = Math.hypot(na, nb), c = na / r; const [ur, ui] = [ar / na, ai / na]; const [sr, si] = cmul(ur, ui, br / r, -bi / r); return [c, sr, si]; };
  // Hessenberg by Givens
  for (let k = 0; k < n - 2; k++) for (let i = k + 2; i < n; i++) { const [c, sr, si] = giv(R[k + 1][k], I[k + 1][k], R[i][k], I[i][k]); if (c !== 1 || sr || si) rot(k + 1, i, c, sr, si, 0, n - 1); R[i][k] = 0; I[i][k] = 0; }
  let hi = n - 1, iter = 0;
  const wr = new Array(n).fill(0), wi = new Array(n).fill(0);
  while (hi >= 0) {
    if (hi === 0) { wr[0] = R[0][0]; wi[0] = I[0][0]; break; }
    let l = hi;
    while (l > 0) { const s = Math.hypot(R[l - 1][l - 1], I[l - 1][l - 1]) + Math.hypot(R[l][l], I[l][l]); if (Math.hypot(R[l][l - 1], I[l][l - 1]) <= 2.22e-16 * (s || 1)) break; l--; }
    if (l === hi) { wr[hi] = R[hi][hi]; wi[hi] = I[hi][hi]; hi--; iter = 0; continue; }
    if (++iter > 60 * n) throw new MError('eig: QR iteration did not converge.');
    // Wilkinson shift from trailing 2x2
    const ar = R[hi - 1][hi - 1], ai = I[hi - 1][hi - 1], br = R[hi - 1][hi], bi = I[hi - 1][hi], cr = R[hi][hi - 1], ci = I[hi][hi - 1], dr = R[hi][hi], di = I[hi][hi];
    let mr, mi;
    if (iter % 11 === 10) { mr = dr + Math.abs(cr); mi = di; } else {
      const hr = (ar - dr) / 2, hi2 = (ai - di) / 2; const [bc1, bc2] = cmul(br, bi, cr, ci); const [h1, h2] = cmul(hr, hi2, hr, hi2);
      const [q1, q2] = csq(h1 + bc1, h2 + bc2);
      const s1 = [hr + q1, hi2 + q2], s2 = [hr - q1, hi2 - q2]; const den = Math.hypot(...s1) >= Math.hypot(...s2) ? s1 : s2;
      if (Math.hypot(...den) === 0) { mr = dr; mi = di; } else { const [t1, t2] = cdiv(bc1, bc2, den[0], den[1]); mr = dr - t1; mi = di - t2; }
    }
    // implicit single-shift QR sweep on rows/cols l..hi
    let xr = R[l][l] - mr, xi = I[l][l] - mi, yr = R[l + 1][l], yi = I[l + 1][l];
    for (let k = l; k < hi; k++) {
      const [c, sr, si] = giv(xr, xi, yr, yi);
      rot(k, k + 1, c, sr, si, Math.max(l, k - 1), Math.min(hi, k + 2));
      if (k > l) { R[k + 1][k - 1] = 0; I[k + 1][k - 1] = 0; }
      if (k < hi - 1) { xr = R[k + 1][k]; xi = I[k + 1][k]; yr = R[k + 2][k]; yi = I[k + 2][k]; }
    }
  }
  return { wr, wi };
}
B.eig = (args, nout) => {
  if (args.length > 1 && !isStr(args[1]) && args[1].type === 'num' && args[1].n > 1) {   // eig(A,B): A v = λ B v, via B\A (B nonsingular)
    const Bm = N(args[1], 'eig'); if (Bm.r !== args[0].r || Bm.c !== args[0].c) throw new MError('eig: A and B must be square matrices of the same size.');
    return B.eig([O.mldivide(Bm, N(args[0], 'eig')), ...args.slice(2).filter(isStr)], nout);
  }
  const A = N(args[0], 'eig'), a = O.toRows(A), n = A.r;
  if (A.r !== A.c) throw new MError('Matrix must be square.');
  if (A.im && A.im.some(x => x !== 0)) {
    if (nout >= 2) throw new MError('eig: eigenvectors of complex matrices are not supported yet.');
    const { wr, wi } = complexEig(A);
    const idx = [...Array(n).keys()].sort((i, j) => wr[i] - wr[j] || wi[i] - wi[j]);
    const R = new Mat(n, 1); R.im = new Float64Array(n); idx.forEach((k, i) => { R.re[i] = wr[k]; R.im[i] = wi[k]; });
    return dropIm(R);
  }
  let sym = true; for (let i = 0; i < n && sym; i++) for (let j = 0; j < i; j++) if (Math.abs(a[i][j] - a[j][i]) > 1e-14 * (Math.abs(a[i][j]) + Math.abs(a[j][i]) + 1e-300)) { sym = false; break; }
  if (sym) {
    const { vals, vecs } = symEig(a);
    if (nout >= 2) { const V = O.fromRowsArr(vecs, n, n); for (let j = 0; j < n; j++) { let s = 0, big = 0; for (let i = 0; i < n; i++) { s += V.re[i + j * n] ** 2; if (Math.abs(V.re[i + j * n]) > Math.abs(big)) big = V.re[i + j * n]; } } const D = new Mat(n, n); vals.forEach((v, i) => { D.re[i + i * n] = v; }); return [V, D]; }
    return colVec(vals);
  }
  const { wr, wi } = hqrEig(a);
  const idx = [...Array(n).keys()].sort((i, j) => wr[i] - wr[j] || wi[i] - wi[j]);
  if (nout >= 2) {
    // eigenvectors by inverse iteration (real eigenvalues only)
    if (wi.some(x => Math.abs(x) > 0)) throw new MError('eig: eigenvectors of complex eigenvalues are not supported yet.');
    const V = new Mat(n, n), D = new Mat(n, n);
    idx.forEach((k, col) => {
      const lam = wr[k] + 1e-10 * (Math.abs(wr[k]) + 1);
      const M = O.fromRowsArr(a.map((r, i) => r.map((x, j) => x - (i === j ? lam : 0))), n, n);
      let v = new Mat(n, 1); v.re.fill(1);
      for (let it = 0; it < 3; it++) { v = O.mldivide(M, v); let s = 0; for (let i = 0; i < n; i++) s += v.re[i] ** 2; s = Math.sqrt(s); for (let i = 0; i < n; i++) v.re[i] /= s; }
      for (let i = 0; i < n; i++) V.re[i + col * n] = v.re[i]; D.re[col + col * n] = wr[k];
    });
    return [V, D];
  }
  const R = new Mat(n, 1); R.im = new Float64Array(n); idx.forEach((k, i) => { R.re[i] = wr[k]; R.im[i] = wi[k]; });
  return dropIm(R);
};
function svdVals(A) { return svdValues(A); }
B.svd = args => colVec(svdVals(N(args[0], 'svd')));
B.norm = args => {
  const A = N(args[0], 'norm'); const p = args.length > 1 ? (isStr(args[1]) ? toStr(args[1]) : S(args[1], 'norm')) : 2;
  const absv = k => (A.im ? Math.hypot(A.re[k], A.im[k]) : Math.abs(A.re[k]));
  if (A.r === 1 || A.c === 1) {
    if (p === Infinity || p === 'inf' || p === 'Inf') { let m = 0; for (let k = 0; k < A.n; k++) m = Math.max(m, absv(k)); return num(m); }
    if (p === -Infinity) { let m = Infinity; for (let k = 0; k < A.n; k++) m = Math.min(m, absv(k)); return num(m); }
    if (p === 'fro') p = 2;
    let s = 0; for (let k = 0; k < A.n; k++) s += absv(k) ** p; return num(s ** (1 / p));
  }
  if (p === 1) { let m = 0; for (let j = 0; j < A.c; j++) { let s = 0; for (let i = 0; i < A.r; i++) s += absv(i + j * A.r); m = Math.max(m, s); } return num(m); }
  if (p === Infinity || p === 'inf' || p === 'Inf') { let m = 0; for (let i = 0; i < A.r; i++) { let s = 0; for (let j = 0; j < A.c; j++) s += absv(i + j * A.r); m = Math.max(m, s); } return num(m); }
  if (p === 'fro') { let s = 0; for (let k = 0; k < A.n; k++) s += absv(k) ** 2; return num(Math.sqrt(s)); }
  return num(svdVals(A)[0]);
};
B.cond = args => { const A = N(args[0], 'cond'); const p = args.length > 1 ? args[1] : null; if (!p) { const s = svdVals(A); return num(s[0] / s[s.length - 1]); } return O.times(B.norm([A, p]), B.norm([O.inverse(A), p])); };
B.rank = args => { const s = svdVals(N(args[0], 'rank')); const tol = Math.max(args[0].r, args[0].c) * s[0] * 2.22e-16; return num(s.filter(x => x > tol).length); };
B.pinv = args => { const A = N(args[0], 'pinv'); return O.mldivide(O.mtimes(O.transpose(A), A), O.transpose(A)); };

/* ---------- polynomials ---------- */
B.polyval = args => {   // Horner; complex x and/or complex coefficients
  const p = N(args[0], 'polyval'), X = N(args[1], 'polyval'); const R = new Mat(X.r, X.c);
  if (!p.im && !X.im) { for (let k = 0; k < X.n; k++) { let y = 0; for (let i = 0; i < p.n; i++) y = y * X.re[k] + p.re[i]; R.re[k] = y; } return R; }
  R.im = new Float64Array(X.n);
  for (let k = 0; k < X.n; k++) { const xr = X.re[k], xi = X.im ? X.im[k] : 0; let yr = 0, yi = 0; for (let i = 0; i < p.n; i++) { const t = yr * xr - yi * xi + p.re[i]; yi = yr * xi + yi * xr + (p.im ? p.im[i] : 0); yr = t; } R.re[k] = yr; R.im[k] = yi; }
  return R;
};
B.polyfit = args => {
  const x = N(args[0], 'polyfit'), y = N(args[1], 'polyfit'), n = S(args[2], 'polyfit');
  const V = new Mat(x.n, n + 1); for (let i = 0; i < x.n; i++) for (let j = 0; j <= n; j++) V.re[i + j * x.n] = x.re[i] ** (n - j);
  return O.transpose(O.mldivide(V, colVec(Array.from(y.re))));
};
B.conv = args => {
  const a = N(args[0], 'conv').re, b = N(args[1], 'conv').re; let r = new Array(a.length + b.length - 1).fill(0); a.forEach((x, i) => b.forEach((y, j) => { r[i + j] += x * y; }));
  const shape = args.length > 2 && isStr(args[2]) ? toStr(args[2]).toLowerCase() : 'full';
  if (shape === 'same') { const st = Math.floor(b.length / 2); r = r.slice(st, st + a.length); }
  else if (shape === 'valid') r = a.length >= b.length ? r.slice(b.length - 1, a.length) : [];
  return args[0].c === 1 && args[0].r > 1 ? colVec(r) : rowVec(r);
};
B.deconv = (args, nout) => {
  const b = Array.from(N(args[0], 'deconv').re), a = N(args[1], 'deconv').re; const nq = b.length - a.length + 1;
  if (nq < 1) return nout > 1 ? [num(0), rowVec(b)] : num(0);
  const q = new Array(nq).fill(0), r = b.slice();
  for (let i = 0; i < nq; i++) { q[i] = r[i] / a[0]; for (let j = 0; j < a.length; j++) r[i + j] -= q[i] * a[j]; }
  return nout > 1 ? [rowVec(q), rowVec(r)] : rowVec(q);
};
B.roots = args => {
  let p = Array.from(N(args[0], 'roots').re); while (p.length && p[0] === 0) p.shift();
  let zeros0 = 0; while (p.length && p[p.length - 1] === 0) { p.pop(); zeros0++; }
  const n = p.length - 1; if (n < 1) return zeros0 ? colVec(new Array(zeros0).fill(0)) : new Mat(0, 1);
  const C = Array.from({ length: n }, () => new Array(n).fill(0));
  for (let j = 0; j < n; j++) C[0][j] = -p[j + 1] / p[0]; for (let i = 1; i < n; i++) C[i][i - 1] = 1;
  const { wr, wi } = hqrEig(C);
  const idx = [...Array(n).keys()].sort((i, j) => Math.hypot(wr[j], wi[j]) - Math.hypot(wr[i], wi[i]) || wi[j] - wi[i]);
  const R = new Mat(n + zeros0, 1); R.im = new Float64Array(n + zeros0); idx.forEach((k, i) => { R.re[i] = wr[k]; R.im[i] = wi[k]; });
  return dropIm(R);
};
B.poly = args => { const A = N(args[0], 'poly'); const r = A.r === A.c && A.r > 1 ? hqrEig(O.toRows(A)) : { wr: Array.from(A.re), wi: A.im ? Array.from(A.im) : new Array(A.n).fill(0) }; let cr = [1], ci = [0]; r.wr.forEach((x, k) => { const y = r.wi[k]; const nr = new Array(cr.length + 1).fill(0), ni = new Array(cr.length + 1).fill(0); for (let i = 0; i < cr.length; i++) { nr[i] += cr[i]; ni[i] += ci[i]; nr[i + 1] -= cr[i] * x - ci[i] * y; ni[i + 1] -= cr[i] * y + ci[i] * x; } cr = nr; ci = ni; }); return rowVec(cr); };
B.polyder = args => { const p = N(args[0], 'polyder').re, n = p.length - 1; return rowVec(n < 1 ? [0] : Array.from({ length: n }, (_, i) => p[i] * (n - i))); };
B.polyint = args => { const p = N(args[0], 'polyint').re, n = p.length, k = args.length > 1 ? S(args[1], 'polyint') : 0; return rowVec([...Array.from({ length: n }, (_, i) => p[i] / (n - i)), k]); };

/* ---------- interpolation ---------- */
function splineCoefs(x, y) {                   // not-a-knot cubic spline, as MATLAB's spline; clamped when y has two extra values (the end slopes)
  const n = x.length, h = []; for (let i = 0; i < n - 1; i++) h.push(x[i + 1] - x[i]);
  let s0 = null, sn = null;
  if (y.length === n + 2) { s0 = y[0]; sn = y[n + 1]; y = y.slice(1, n + 1); }
  else if (y.length !== n) throw new MError('spline: y must have as many values as x, or two more (the end slopes).');
  if (s0 !== null && n >= 2) {
    const A = Array.from({ length: n }, () => new Array(n).fill(0)), r = new Array(n).fill(0);
    for (let i = 1; i < n - 1; i++) { A[i][i - 1] = h[i - 1]; A[i][i] = 2 * (h[i - 1] + h[i]); A[i][i + 1] = h[i]; r[i] = 3 * ((y[i + 1] - y[i]) / h[i] - (y[i] - y[i - 1]) / h[i - 1]); }
    A[0][0] = 2 * h[0]; A[0][1] = h[0]; r[0] = 3 * ((y[1] - y[0]) / h[0] - s0);
    A[n - 1][n - 2] = h[n - 2]; A[n - 1][n - 1] = 2 * h[n - 2]; r[n - 1] = 3 * (sn - (y[n - 1] - y[n - 2]) / h[n - 2]);
    const c = Array.from(O.mldivide(O.fromRowsArr(A, n, n), colVec(r)).re);
    const b = [], d = []; for (let i = 0; i < n - 1; i++) { b.push((y[i + 1] - y[i]) / h[i] - h[i] * (2 * c[i] + c[i + 1]) / 3); d.push((c[i + 1] - c[i]) / (3 * h[i])); }
    return { x, y, b, c, d };
  }
  if (n < 4) { // fall back to a polynomial through the points
    const P = B.polyfit([rowVec(x), rowVec(y), num(n - 1)]).re; return { poly: Array.from(P) };
  }
  const A = Array.from({ length: n }, () => new Array(n).fill(0)), r = new Array(n).fill(0);
  for (let i = 1; i < n - 1; i++) { A[i][i - 1] = h[i - 1]; A[i][i] = 2 * (h[i - 1] + h[i]); A[i][i + 1] = h[i]; r[i] = 3 * ((y[i + 1] - y[i]) / h[i] - (y[i] - y[i - 1]) / h[i - 1]); }
  A[0][0] = h[1]; A[0][1] = -(h[0] + h[1]); A[0][2] = h[0];
  A[n - 1][n - 3] = h[n - 2]; A[n - 1][n - 2] = -(h[n - 3] + h[n - 2]); A[n - 1][n - 1] = h[n - 3];
  const c = Array.from(O.mldivide(O.fromRowsArr(A, n, n), colVec(r)).re);
  const b = [], d = []; for (let i = 0; i < n - 1; i++) { b.push((y[i + 1] - y[i]) / h[i] - h[i] * (2 * c[i] + c[i + 1]) / 3); d.push((c[i + 1] - c[i]) / (3 * h[i])); }
  return { x, y, b, c, d };
}
function splineEval(S, t) {
  if (S.poly) return S.poly.reduce((s, a) => s * t + a, 0);
  const { x, y, b, c, d } = S; let i = x.length - 2; for (let k = 0; k < x.length - 1; k++) if (t < x[k + 1]) { i = k; break; }
  const dx = t - x[i]; return y[i] + b[i] * dx + c[i] * dx * dx + d[i] * dx ** 3;
}
B.spline = args => { const x = Array.from(N(args[0], 'spline').re), y = Array.from(N(args[1], 'spline').re); const Sp = splineCoefs(x, y); if (args.length < 3) throw new MError('spline: pp form is not supported; give the points to evaluate.'); const t = N(args[2], 'spline'); const R = new Mat(t.r, t.c); for (let k = 0; k < t.n; k++) R.re[k] = splineEval(Sp, t.re[k]); return R; };
B.interp1 = args => {
  const x = Array.from(N(args[0], 'interp1').re), y = Array.from(N(args[1], 'interp1').re), t = N(args[2], 'interp1');
  const method = args.length > 3 && isStr(args[3]) ? toStr(args[3]).toLowerCase() : 'linear';
  const extrap = args.some((a, k) => k > 3 && isStr(a) && toStr(a) === 'extrap');
  const R = new Mat(t.r, t.c);
  const Sp = method === 'spline' ? splineCoefs(x, y) : method === 'pchip' || method === 'cubic' ? pchip(x, y) : null;
  for (let k = 0; k < t.n; k++) {
    const v = t.re[k];
    if ((v < x[0] || v > x[x.length - 1]) && !extrap && method !== 'spline') { R.re[k] = NaN; continue; }
    if (Sp) { R.re[k] = Sp.eval ? Sp.eval(v) : splineEval(Sp, v); continue; }
    let i = 0; while (i < x.length - 2 && v > x[i + 1]) i++;
    if (method === 'nearest') { R.re[k] = v - x[i] < x[i + 1] - v ? y[i] : y[i + 1]; continue; }
    if (method === 'previous') { R.re[k] = v >= x[i + 1] ? y[i + 1] : y[i]; continue; }
    if (method === 'next') { R.re[k] = v <= x[i] ? y[i] : y[i + 1]; continue; }
    R.re[k] = y[i] + (y[i + 1] - y[i]) * (v - x[i]) / (x[i + 1] - x[i]);
  }
  return R;
};
function pchip(x, y) {
  const n = x.length, h = [], del = []; for (let i = 0; i < n - 1; i++) { h.push(x[i + 1] - x[i]); del.push((y[i + 1] - y[i]) / h[i]); }
  const d = new Array(n).fill(0);
  for (let k = 1; k < n - 1; k++) if (del[k - 1] * del[k] > 0) { const w1 = 2 * h[k] + h[k - 1], w2 = h[k] + 2 * h[k - 1]; d[k] = (w1 + w2) / (w1 / del[k - 1] + w2 / del[k]); }
  const end = (h0, h1, d0, d1) => { let v = ((2 * h0 + h1) * d0 - h0 * d1) / (h0 + h1); if (Math.sign(v) !== Math.sign(d0)) v = 0; else if (Math.sign(d0) !== Math.sign(d1) && Math.abs(v) > Math.abs(3 * d0)) v = 3 * d0; return v; };
  d[0] = n > 2 ? end(h[0], h[1], del[0], del[1]) : del[0]; d[n - 1] = n > 2 ? end(h[n - 2], h[n - 3], del[n - 2], del[n - 3]) : del[0];
  return { eval(t) { let i = 0; while (i < n - 2 && t > x[i + 1]) i++; const s = (t - x[i]) / h[i], h00 = (1 + 2 * s) * (1 - s) ** 2, h10 = s * (1 - s) ** 2, h01 = s * s * (3 - 2 * s), h11 = s * s * (s - 1); return h00 * y[i] + h10 * h[i] * d[i] + h01 * y[i + 1] + h11 * h[i] * d[i + 1]; } };
}

B.pchip = args => {
  const x = Array.from(N(args[0], 'pchip').re), y = Array.from(N(args[1], 'pchip').re);
  if (x.length !== y.length) throw new MError('pchip: x and y must have the same number of points.');
  if (args.length < 3) throw new MError('pchip: give the points to evaluate at: pchip(x, y, xx).');
  const P = pchip(x, y), X = N(args[2], 'pchip'), R = new Mat(X.r, X.c); for (let k = 0; k < X.n; k++) R.re[k] = P.eval(X.re[k]); return R;
};
/* ---------- functions of functions ---------- */
const f1g = async (ctx, f, x, extra = []) => { const r = await ctx.call(f, [num(x), ...extra], 1); return scalar(r[0], 'function value'); };
B.feval = async (args, nout, ctx) => ctx.call(args[0], args.slice(1), nout);
const f1 = f1g;
B.fzero = async (args, nout, ctx) => {
  let nfev = 0, nit = 0; const f1 = async (c, g, x, e) => { nfev++; return f1g(c, g, x, e); };
  const done = (x, fx) => { if (nout <= 1) return num(x); const o = new Struct(); o.f.set('intervaliterations', num(0)); o.f.set('iterations', num(nit)); o.f.set('funcCount', num(nfev)); o.f.set('algorithm', str('bisection, interpolation')); o.f.set('message', str('Zero found in the interval')); return [num(x), num(fx), num(1), o].slice(0, nout); };
  const f = args[0], x0 = N(args[1], 'fzero'), extra = args.slice(3);
  let a, b, fa, fb;
  if (x0.n >= 2) { a = x0.re[0]; b = x0.re[1]; fa = await f1(ctx, f, a, extra); fb = await f1(ctx, f, b, extra); if (fa * fb > 0) throw new MError('The function values at the interval endpoints must differ in sign.'); }
  else {
    a = b = x0.re[0]; fa = fb = await f1(ctx, f, a, extra);
    if (fa === 0) return done(a, 0);
    let dx = a ? a / 50 : 1 / 50;
    while (fa * fb > 0) { dx *= Math.SQRT2; a = x0.re[0] - dx; b = x0.re[0] + dx; fa = await f1(ctx, f, a, extra); if (fa * fb <= 0) { b = x0.re[0]; break; } fb = await f1(ctx, f, b, extra); if (!Number.isFinite(fa) || !Number.isFinite(fb) || dx > 1e300) throw new MError('fzero: could not find an interval with a sign change.'); }
  }
  // Brent's method
  let c = a, fc = fa, d = b - a, e = d;
  for (let it = 0; it < 200; it++) {
    if (fb * fc > 0) { c = a; fc = fa; d = e = b - a; }
    if (Math.abs(fc) < Math.abs(fb)) { a = b; b = c; c = a; fa = fb; fb = fc; fc = fa; }
    const tol = 2 * 2.22e-16 * Math.abs(b), m = 0.5 * (c - b);
    if (Math.abs(m) <= tol || fb === 0) break;
    if (Math.abs(e) >= tol && Math.abs(fa) > Math.abs(fb)) {
      let p, q, s = fb / fa;
      if (a === c) { p = 2 * m * s; q = 1 - s; } else { q = fa / fc; const r = fb / fc; p = s * (2 * m * q * (q - r) - (b - a) * (r - 1)); q = (q - 1) * (r - 1) * (s - 1); }
      if (p > 0) q = -q; else p = -p;
      if (2 * p < Math.min(3 * m * q - Math.abs(tol * q), Math.abs(e * q))) { e = d; d = p / q; } else { d = m; e = m; }
    } else { d = m; e = m; }
    a = b; fa = fb; b += Math.abs(d) > tol ? d : m > 0 ? tol : -tol; fb = await f1(ctx, f, b, extra); nit++;
  }
  return done(b, fb);
};
B.fminbnd = async (args, nout, ctx) => {
  const f = args[0]; let a = S(args[1], 'fminbnd'), b = S(args[2], 'fminbnd'); const extra = args.slice(4);
  const g = (3 - Math.sqrt(5)) / 2; let x1 = a + g * (b - a), x2 = b - g * (b - a), f1v = await f1(ctx, f, x1, extra), f2v = await f1(ctx, f, x2, extra);
  for (let it = 0; it < 200 && b - a > 1e-10 * (1 + Math.abs(a)); it++) { if (f1v < f2v) { b = x2; x2 = x1; f2v = f1v; x1 = a + g * (b - a); f1v = await f1(ctx, f, x1, extra); } else { a = x1; x1 = x2; f1v = f2v; x2 = b - g * (b - a); f2v = await f1(ctx, f, x2, extra); } }
  const x = (a + b) / 2; return nout > 1 ? [num(x), num(await f1(ctx, f, x, extra))] : num(x);
};
async function fvec(ctx, f, xs, extra) {     // f evaluated at many points: vectorized call, falling back to one at a time
  try { const r = (await ctx.call(f, [rowVec(xs), ...extra], 1))[0]; if (r.n === xs.length) return Array.from(r.re); } catch (e) { /* not vectorized */ }
  const out = []; for (const x of xs) out.push(await f1(ctx, f, x, extra)); return out;
}
async function adaptQuad(ctx, f, a, b, tol, extra, rtol = 1e-6, way = []) {   // adaptive Gauss–Kronrod 7–15, starting from 10 panels as MATLAB
  const xg = [0.991455371120813, 0.949107912342759, 0.864864423359769, 0.741531185599394, 0.586087235467691, 0.405845151377397, 0.207784955007898, 0];
  const wk = [0.022935322010529, 0.063092092629979, 0.104790010322250, 0.140653259715525, 0.169004726639267, 0.190350578064785, 0.204432940075298, 0.209482141084728];
  const wg = [0, 0.129484966168870, 0, 0.279705391489277, 0, 0.381830050505119, 0, 0.417959183673469];
  let total = 0, evals = 0; const stack = [];
  const cuts = [a, ...way.filter(w => (w - a) * (b - w) > 0).sort((x, y) => (x - y) * Math.sign(b - a)), b];
  for (let q = 0; q + 1 < cuts.length; q++) { const n = Math.max(1, Math.round(10 * (cuts[q + 1] - cuts[q]) / (b - a))); for (let k = n - 1; k >= 0; k--) stack.push([cuts[q] + (cuts[q + 1] - cuts[q]) * k / n, cuts[q] + (cuts[q + 1] - cuts[q]) * (k + 1) / n]); }
  while (stack.length) {
    const [lo, hi] = stack.pop(), c = (lo + hi) / 2, h = (hi - lo) / 2;
    const xs = []; for (let i = 0; i < 7; i++) { xs.push(c - h * xg[i], c + h * xg[i]); } xs.push(c);
    const ys = typeof f === 'function' ? await f(xs) : await fvec(ctx, f, xs, extra); evals += 15;   // f: a MATLAB function, or a JS function of the points
    let K = wk[7] * ys[14], G = wg[7] * ys[14]; for (let i = 0; i < 7; i++) { K += wk[i] * (ys[2 * i] + ys[2 * i + 1]); G += wg[i] * (ys[2 * i] + ys[2 * i + 1]); }
    K *= h; G *= h;
    if (Math.abs(K - G) <= Math.max(tol * (hi - lo) / (b - a), rtol * Math.abs(K), 1e-15 * Math.abs(K)) || Math.abs(hi - lo) < 1e-12 * Math.abs(b - a) || evals > 200000) total += K;
    else stack.push([lo, c], [c, hi]);
  }
  return total;
}
B.integral = B.quad = B.quadl = B.quadgk = async (args, nout, ctx) => {
  const f = args[0], a = S(args[1], 'integral'), b = S(args[2], 'integral');
  let tol = args.length > 3 && !isStr(args[3]) && args[3].n ? S(args[3], 'tol') : 1e-10, rtol = 1e-6, way = [];
  const extra = args.length > 4 && !isStr(args[3]) ? args.slice(5) : [];
  for (let k = 3; k + 1 < args.length; k++) if (isStr(args[k])) { const w = toStr(args[k]).toLowerCase(); if (w === 'abstol') tol = S(args[k + 1], 'AbsTol'); if (w === 'reltol') rtol = S(args[k + 1], 'RelTol'); if (w === 'waypoints') way = Array.from(N(args[k + 1], 'Waypoints').re); }
  if (args.length === 4 && !isStr(args[3])) rtol = 0;          // quad(f, a, b, tol): an absolute tolerance only
  if (!Number.isFinite(a) || !Number.isFinite(b)) {     // map an infinite interval to a finite one: x = t/(1 - t^2), then integrate adaptively in t
    if (a === b) return num(0);
    const sgn = a > b ? -1 : 1, lo0 = Math.min(a, b), hi0 = Math.max(a, b);
    const inv = x => (Number.isFinite(x) ? (x === 0 ? 0 : 2 * x / (1 + Math.sqrt(1 + 4 * x * x))) : Math.sign(x));
    const g = async ts => { const xs = ts.map(t => t / (1 - t * t)), ys = await fvec(ctx, f, xs, extra); return ys.map((y, k) => { const t = ts[k], w = (1 + t * t) / (1 - t * t) ** 2, v = y * w; return Number.isFinite(v) ? v : 0; }); };
    return num(sgn * await adaptQuad(ctx, g, inv(lo0), inv(hi0), tol, extra, rtol, []));
  }
  if (a === b) return num(0);
  // As MATLAB's quadgk: x = (b-a)/4·t(3-t²) + (b+a)/2 on t ∈ [-1,1], so dx = 3(b-a)/4·(1-t²)dt vanishes at the ends and weakens endpoint singularities (1/√(1-x²) etc.)
  const mid = (a + b) / 2, half = (b - a) / 2;
  const g = async ts => { const xs = ts.map(t => mid + half * t * (3 - t * t) / 2), ys = typeof f === 'function' ? await f(xs) : await fvec(ctx, f, xs, extra); return ys.map((y, k) => y * 1.5 * half * (1 - ts[k] * ts[k])); };
  const tOf = x => { const s = Math.max(-1, Math.min(1, (x - mid) / half)); return 2 * Math.sin(Math.asin(s) / 3); };
  return num(await adaptQuad(ctx, g, -1, 1, tol, extra, rtol, way.map(tOf)));
};
B.ode45 = B.ode23 = async (args, nout, ctx) => {
  const f = args[0], tspan = N(args[1], 'ode45'), y0 = N(args[2], 'ode45'), extra = args.length > 4 ? args.slice(4) : [];
  const t0 = tspan.re[0], tf = tspan.re[tspan.n - 1], dir = Math.sign(tf - t0) || 1, m = y0.n;
  const F = async (t, y) => { const r = (await ctx.call(f, [num(t), colVec(y), ...extra], 1))[0]; return Array.from(r.re); };
  // Dormand–Prince 5(4)
  const c = [0, 1 / 5, 3 / 10, 4 / 5, 8 / 9, 1, 1];
  const a = [[], [1 / 5], [3 / 40, 9 / 40], [44 / 45, -56 / 15, 32 / 9], [19372 / 6561, -25360 / 2187, 64448 / 6561, -212 / 729], [9017 / 3168, -355 / 33, 46732 / 5247, 49 / 176, -5103 / 18656], [35 / 384, 0, 500 / 1113, 125 / 192, -2187 / 6784, 11 / 84]];
  const b5 = [35 / 384, 0, 500 / 1113, 125 / 192, -2187 / 6784, 11 / 84, 0], b4 = [5179 / 57600, 0, 7571 / 16695, 393 / 640, -92097 / 339200, 187 / 2100, 1 / 40];
  const rtol = 1e-3, atol = 1e-6;
  let t = t0, y = Array.from(y0.re), h = Math.abs(tf - t0) / 100 * dir;
  const T = [t], Y = [y.slice()];
  let k1 = await F(t, y), steps = 0;
  while ((tf - t) * dir > 1e-12 * Math.abs(tf)) {
    if ((t + h - tf) * dir > 0) h = tf - t;
    const K = [k1];
    for (let s = 1; s < 7; s++) { const ys = y.map((yi, i) => yi + h * a[s].reduce((acc, aij, j) => acc + aij * K[j][i], 0)); K.push(await F(t + c[s] * h, ys)); }
    const y5 = y.map((yi, i) => yi + h * b5.reduce((acc, bj, j) => acc + bj * K[j][i], 0));
    const y4 = y.map((yi, i) => yi + h * b4.reduce((acc, bj, j) => acc + bj * K[j][i], 0));
    let err = 0; for (let i = 0; i < m; i++) err = Math.max(err, Math.abs(y5[i] - y4[i]) / (atol + rtol * Math.max(Math.abs(y[i]), Math.abs(y5[i]))));
    if (err <= 1 || Math.abs(h) < 1e-14) {
      if (tspan.n > 2) { /* output only at the requested times: dense output by Hermite interpolation */
        for (let q = 1; q < tspan.n; q++) { const tq = tspan.re[q]; if ((tq - t) * dir > 0 && (tq - (t + h)) * dir <= 1e-14) { const th = (tq - t) / h; const yq = y.map((yi, i) => { const f0 = K[0][i], f1v = K[6][i], y1 = y5[i]; const s = th; return (1 - s) ** 2 * (1 + 2 * s) * yi + s * s * (3 - 2 * s) * y1 + s * (1 - s) ** 2 * h * f0 - s * s * (1 - s) * h * f1v; }); T.push(tq); Y.push(yq); } }
      } else {
        for (const th of [0.25, 0.5, 0.75]) { const yq = y.map((yi, i) => { const s = th; return (1 - s) ** 2 * (1 + 2 * s) * yi + s * s * (3 - 2 * s) * y5[i] + s * (1 - s) ** 2 * h * K[0][i] - s * s * (1 - s) * h * K[6][i]; }); T.push(t + th * h); Y.push(yq); }
        T.push(t + h); Y.push(y5.slice());
      }
      t += h; y = y5; k1 = K[6];
      if (++steps % 200 === 0) await new Promise(r => setTimeout(r, 0));
    }
    h *= Math.min(5, Math.max(0.2, 0.9 * (err ? err ** -0.2 : 5)));
    if (steps > 100000) throw new MError('ode45: too many steps.');
  }
  const Tm = colVec(T), Ym = new Mat(T.length, m); Y.forEach((row, i) => row.forEach((v, j) => { Ym.re[i + j * T.length] = v; }));
  return nout >= 2 ? [Tm, Ym] : Ym;
};
B.arrayfun = async (args, nout, ctx) => {
  const f = args[0], A = args[1]; const uniform = !args.some((a, k) => k > 1 && isStr(a) && toStr(a) === 'UniformOutput' && args[k + 1] && args[k + 1].re[0] === 0);
  const arrays = []; for (let k = 1; k < args.length && !isStr(args[k]); k++) arrays.push(args[k]);
  const vals = []; for (let k = 0; k < A.n; k++) vals.push((await ctx.call(f, arrays.map(X => (X.type === 'cell' ? new Cell(1, 1, [X.d[k]]) : O.indexGet(X, [num(k + 1)]))), 1))[0]);
  if (!uniform) return new Cell(A.r, A.c, vals);
  const R = new Mat(A.r, A.c); vals.forEach((v, k) => { R.re[k] = scalar(v, 'arrayfun output'); }); return R;
};
B.cellfun = async (args, nout, ctx) => {
  const f = isStr(args[0]) ? toStr(args[0]) : args[0], C = args[1];
  const uniform = !args.some((a, k) => k > 1 && isStr(a) && toStr(a) === 'UniformOutput' && args[k + 1] && args[k + 1].re[0] === 0);
  const vals = [];
  for (let k = 0; k < C.n; k++) {
    if (f === 'isempty') { vals.push(bool(C.d[k].n === 0)); continue; } if (f === 'length') { vals.push(num(Math.max(C.d[k].r, C.d[k].c))); continue; }
    vals.push((await ctx.call(typeof f === 'string' ? str(f) : f, [C.d[k]], 1))[0]);
  }
  if (!uniform) return new Cell(C.r, C.c, vals);
  const R = new Mat(C.r, C.c); vals.forEach((v, k) => { R.re[k] = scalar(v, 'cellfun output'); }); return R;
};
B.func2str = args => str(handleText(args[0]).replace(/^@(?=[A-Za-z])/, ''));
B.str2func = (args, n, ctx) => { const s = toStr(args[0]); if (s.startsWith('@')) return ctx.I.evalExprText(s, ctx.ws); return new Handle({ name: s, file: ctx.ws.file }); };
B.inline = (args, n, ctx) => { const s = toStr(args[0]); const vars = args.length > 1 ? args.slice(1).map(toStr) : [...new Set((s.match(/[A-Za-z_]\w*/g) || []).filter(w => !BUILTINS[w] && w !== 'i' && w !== 'j'))].sort().slice(0, 1); return ctx.I.evalExprText(`@(${vars.length ? vars.join(',') : 'x'}) ${s}`, ctx.ws); };

/* ---------- types ---------- */
B.class = args => str(className(args[0]));
B.isa = args => { const c = className(args[0]), t = toStr(args[1]); return bool(c === t || ((t === 'numeric' || t === 'float') && (c === 'single')) || (t === 'numeric' && (c === 'double')) || (t === 'float' && c === 'double')); };
B.isnumeric = args => bool(args[0].type === 'num' && !args[0].char && !args[0].logical);
B.ischar = args => bool(isStr(args[0]) || (args[0].type === 'num' && args[0].char));
B.iscell = args => bool(args[0].type === 'cell');
B.isstruct = args => bool(args[0].type === 'struct');
B.islogical = args => bool(args[0].type === 'num' && args[0].logical);
B.is_function_handle = args => bool(args[0].type === 'fh');
B.isfield = args => bool(args[0].type === 'struct' && args[0].f.has(toStr(args[1])));
B.iscellstr = args => bool(args[0].type === 'cell' && args[0].d.every(isStr));
B.double = args => { const A = N(args[0], 'double'); const R = copyMat(A); R.char = false; R.logical = false; R.mp = null; R.single = false; return R; };
B.logical = args => { const A = N(args[0], 'logical'); const R = new Mat(A.r, A.c, A.re.map(x => +(x !== 0))); R.logical = true; return R; };
B.cast = args => (toStr(args[1]) === 'single' ? B.single([args[0]]) : B.double([args[0]]));
B.int8 = B.int16 = B.int32 = B.int64 = B.uint8 = B.uint16 = B.uint32 = B.uint64 = B.round;
B.single = args => { const A = N(args[0], 'single'); const R = new Mat(A.r, A.c, A.re.slice(), A.im ? A.im.slice() : null); return O.toSingle(R); };
B.cell = args => { const [r, c] = dims(args); return new Cell(r, c); };
B.struct = args => { const s = new Struct(); for (let k = 0; k + 1 < args.length; k += 2) s.f.set(toStr(args[k]), args[k + 1].type === 'cell' && args[k + 1].n === 1 ? args[k + 1].d[0] : args[k + 1]); return s; };
B.fieldnames = args => { const k = [...args[0].f.keys()]; return new Cell(k.length, 1, k.map(str)); };
B.rmfield = args => { const s = new Struct(new Map(args[0].f)); s.f.delete(toStr(args[1])); return s; };
B.setfield = args => { const s = new Struct(new Map(args[0].f)); s.f.set(toStr(args[1]), args[2]); return s; };
B.getfield = args => args[0].f.get(toStr(args[1]));
B.deal = (args, nout) => (args.length === 1 ? Array(Math.max(1, nout)).fill(args[0]) : args.slice(0, Math.max(1, nout)));
B.num2cell = args => { const A = args[0]; return new Cell(A.r, A.c, Array.from({ length: A.n }, (_, k) => O.indexGet(A, [num(k + 1)]))); };
B.cell2mat = args => { const C = args[0]; const rows = []; for (let i = 0; i < C.r; i++) { const row = []; for (let j = 0; j < C.c; j++) row.push(C.d[i + j * C.r]); rows.push(O.hcat(row)); } return O.vcat(rows); };

/* ---------- strings ---------- */
B.num2str = args => {
  const A = args[0];
  if (isStr(A)) return A;
  if (A.type === 'num' && A.mp && A.n === 1) { if (args.length > 1 && !isStr(args[1])) { const p = S(args[1], 'num2str'); return str(decConvert('g', '', 0, p, A.mp[0])); } if (args.length > 1) return str(sprintf(toStr(args[1]), [A])); }
  if (args.length > 1) { if (isStr(args[1])) return str(Array.from({ length: A.r }, (_, i) => sprintf(toStr(args[1]), Array.from({ length: A.c }, (_, j) => num(A.re[i + j * A.r])))).join('\n')); const p = S(args[1], 'num2str'); return str(Array.from(A.re).map(x => fmtG(x, p)).join('  ')); }
  N(A, 'num2str');
  const one = (x, im) => {
    const f = v => { if (Number.isInteger(v)) return String(v); if (!Number.isFinite(v)) return Number.isNaN(v) ? 'NaN' : v > 0 ? 'Inf' : '-Inf'; const d = Math.max(Math.floor(Math.log10(Math.abs(v))), 0) + 5; return fmtG(v, d); };
    return im === undefined || im === 0 ? f(x) : `${f(x)}${im < 0 ? '-' : '+'}${f(Math.abs(im))}i`;
  };
  if (A.n === 1) return str(one(A.re[0], A.im ? A.im[0] : undefined));
  const cells = Array.from(A.re, (x, k) => one(x, A.im ? A.im[k] : undefined)), w = Math.max(...cells.map(s => s.length)) + 2;
  const rows = []; for (let i = 0; i < A.r; i++) { let s = ''; for (let j = 0; j < A.c; j++) s += cells[i + j * A.r].padStart(w); rows.push(s); }
  const trim = Math.min(...rows.map(r => r.length - r.trimStart().length));
  return charRows(rows.map(r => r.slice(trim)));
};
function charRows(rows) { const w = Math.max(0, ...rows.map(r => r.length)); const M = new Mat(rows.length, w); rows.forEach((r, i) => { for (let j = 0; j < w; j++) M.re[i + j * rows.length] = j < r.length ? r.charCodeAt(j) : 32; }); M.char = true; return M; }
B.int2str = args => B.num2str([B.round([args[0]])]);
B.mat2str = args => {
  const A = args[0], p = args.length > 1 ? S(args[1], 'mat2str') : 15;
  const f0 = x => (Number.isInteger(x) ? String(x) : x === Infinity ? 'Inf' : x === -Infinity ? '-Inf' : fmtG(x, p));
  const f = k => (A.im ? `${f0(A.re[k])}${A.im[k] < 0 || Object.is(A.im[k], -0) ? '-' : '+'}${f0(Math.abs(A.im[k]))}i` : f0(A.re[k]));   // complex: 1+2i
  if (isStr(A)) return str(`'${toStr(A)}'`);
  if (A.n === 1) return str(f(0));
  const rows = []; for (let i = 0; i < A.r; i++) { const r = []; for (let j = 0; j < A.c; j++) r.push(f(i + j * A.r)); rows.push(r.join(' ')); }
  return str(`[${rows.join(';')}]`);
};
B.str2num = (args, n, ctx) => ctx.I.evalExprText(`[${toStr(args[0])}]`, ctx.ws);
B.str2double = args => { const s = toStr(args[0]).trim(); const v = /^[+-]?(\d+\.?\d*|\.\d+)([eEdD][+-]?\d+)?$/.test(s) ? parseFloat(s.replace(/[dD]/, 'e')) : /^[+-]?(inf|Inf)$/.test(s) ? (s[0] === '-' ? -Infinity : Infinity) : NaN; return num(v); };
B.strcat = args => { if (args.some(a => a.type === 'cell')) { const c = args.find(a => a.type === 'cell'); return new Cell(c.r, c.c, c.d.map((_, k) => str(args.map(a => (a.type === 'cell' ? toStr(a.d[k]) : toStr(a))).join('')))); } return str(args.map(a => toStr(a).replace(/[ \t]+$/, '')).join('')); };
B.strcmp = args => (args[0].type === 'cell' ? cellCmp(args, (a, b) => a === b) : bool(isStr(args[0]) && isStr(args[1]) && toStr(args[0]) === toStr(args[1]) || (args[0].n === 0 && args[1].n === 0 && args[0].char && args[1].char)));
B.strcmpi = args => (args[0].type === 'cell' ? cellCmp(args, (a, b) => a.toLowerCase() === b.toLowerCase()) : bool(isStr(args[0]) && isStr(args[1]) && toStr(args[0]).toLowerCase() === toStr(args[1]).toLowerCase()));
B.strncmp = args => { const n = S(args[2], 'strncmp'); return bool(isStr(args[0]) && isStr(args[1]) && toStr(args[0]).slice(0, n) === toStr(args[1]).slice(0, n) && toStr(args[0]).length >= n && toStr(args[1]).length >= n); };
B.strncmpi = args => { const n = S(args[2], 'strncmpi'); return bool(toStr(args[0]).slice(0, n).toLowerCase() === toStr(args[1]).slice(0, n).toLowerCase()); };
function cellCmp(args, eq) { const C = args[0], s = toStr(args[1]); const R = new Mat(C.r, C.c); C.d.forEach((v, k) => { R.re[k] = +(isStr(v) && eq(toStr(v), s)); }); R.logical = true; return R; }
B.upper = args => str(toStr(args[0]).toUpperCase());
B.lower = args => str(toStr(args[0]).toLowerCase());
B.strtrim = args => str(toStr(args[0]).trim());
B.deblank = args => str(toStr(args[0]).replace(/\s+$/, ''));
B.blanks = args => str(' '.repeat(S(args[0], 'blanks')));
B.strrep = args => str(toStr(args[0]).split(toStr(args[1])).join(toStr(args[2])));
B.strfind = args => { const s = toStr(args[0]), p = toStr(args[1]); const out = []; if (p) for (let k = s.indexOf(p); k >= 0; k = s.indexOf(p, k + 1)) out.push(k + 1); return out.length ? rowVec(out) : new Mat(1, 0); };
B.strsplit = args => { const parts = toStr(args[0]).split(args.length > 1 ? toStr(args[1]) : /\s+/); return new Cell(1, parts.length, parts.map(str)); };
B.strjoin = args => str(args[0].d.map(toStr).join(args.length > 1 ? toStr(args[1]) : ' '));
B.fliplr_str = args => str([...toStr(args[0])].reverse().join(''));
B.contains = args => bool(toStr(args[0]).includes(toStr(args[1])));
B.startsWith = args => bool(toStr(args[0]).startsWith(toStr(args[1])));
B.endsWith = args => bool(toStr(args[0]).endsWith(toStr(args[1])));
B.char = args => { if (args.length === 1 && args[0].type === 'num') { const R = copyMat(args[0]); R.mp = null; R.char = true; R.logical = false; return R; } const rows = args.flatMap(a => (a.type === 'cell' ? a.d.map(toStr) : rowsOfStr(a))); return charRows(rows); };
B.isspace = args => { const R = map1(x => +/\s/.test(String.fromCharCode(x)))(args); R.logical = true; return R; };
B.isletter = args => { const R = map1(x => +/[A-Za-z]/.test(String.fromCharCode(x)))(args); R.logical = true; return R; };
B.isdigit = args => { const R = map1(x => +/\d/.test(String.fromCharCode(x)))(args); R.logical = true; return R; };
B.regexprep = args => str(toStr(args[0]).replace(new RegExp(toStr(args[1]).replace(/\(\?<(\w+)>/g, '(?<$1>'), 'g'), toStr(args[2]).replace(/\$(\d)/g, '$$$1')));
B.datestr = () => str(new Date().toLocaleString());
B.date = () => str(new Date().toDateString());

/* ---------- printf-family ---------- */
function fmtG(x, p) {
  if (!Number.isFinite(x)) return Number.isNaN(x) ? 'NaN' : x > 0 ? 'Inf' : '-Inf';
  if (x === 0) return '0';
  const e = Math.floor(Math.log10(Math.abs(x)));
  let s;
  if (e < -5 || e >= p) { s = x.toExponential(Math.max(0, p - 1)).replace(/\.?0+e/, 'e'); const [m, ex] = s.split('e'); const n = +ex; return `${m}e${n < 0 ? '-' : '+'}${String(Math.abs(n)).padStart(2, '0')}`; }
  s = x.toFixed(Math.max(0, p - 1 - e)); if (s.includes('.')) s = s.replace(/\.?0+$/, ''); return s;
}
/** %f %e %g %d of a decimal value, to as many digits as asked */
function decConvert(spec, flags, width, prec, d) {
  const neg = d.cmp(0) < 0, a = d.abs(); let s;
  const sign = neg ? '-' : flags.includes('+') ? '+' : flags.includes(' ') ? ' ' : '';
  const ex = t => t.replace(/e([+-]?)(\d+)$/, (m0, sg, n) => `e${sg === '-' ? '-' : '+'}${n.padStart(2, '0')}`);
  switch (spec) {
    case 'f': case 'F': s = a.toFixed(prec < 0 ? 6 : prec); break;
    case 'e': case 'E': s = ex(a.toExponential(prec < 0 ? 6 : prec)); if (spec === 'E') s = s.toUpperCase(); break;
    case 'g': case 'G': { const p = prec < 0 ? 6 : prec || 1; const r = a.toSD(p); const e = r.isZero() ? 0 : r.e; s = e < -4 || e >= p ? ex(r.toExponential(p - 1).replace(/\.?0+e/, 'e')) : r.toFixed(Math.max(0, p - 1 - e)).replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, ''); break; }
    case 'd': case 'i': case 'u': if (!d.isInteger()) return null; s = a.toFixed(0); break;
    default: return null;
  }
  s = (flags.includes('0') && !flags.includes('-') && width > 0) ? sign + s.padStart(width - sign.length, '0') : sign + s;
  if (width > 0 && s.length < width) s = flags.includes('-') ? s.padEnd(width) : s.padStart(width);
  return s;
}
function escapes(f) { return f.replace(/\\(n|t|r|\\|a|b|f|v|x[0-9a-fA-F]{1,2}|[0-7]{1,3}|")/g, (m, c) => ({ n: '\n', t: '\t', r: '\r', '\\': '\\', a: '\x07', b: '\b', f: '\f', v: '\v', '"': '"' }[c] ?? (c[0] === 'x' ? String.fromCharCode(parseInt(c.slice(1), 16)) : String.fromCharCode(parseInt(c, 8))))); }
function convert(spec, flags, width, prec, v) {
  const left = flags.includes('-'), zero = flags.includes('0') && !left, plus = flags.includes('+'), space = flags.includes(' '), alt = flags.includes('#');
  let s;
  if (spec === 's' || spec === 'c') { s = typeof v === 'string' ? v : (Number.isInteger(v) ? String(v) : fmtG(v, prec >= 0 ? prec : 5)); if (spec === 's' && prec >= 0 && typeof v === 'string') s = s.slice(0, prec); if (spec === 'c' && typeof v === 'number') s = String.fromCharCode(v); }
  else {
    let x = typeof v === 'string' ? (v.length === 1 ? v.charCodeAt(0) : NaN) : v;
    if ((spec === 'd' || spec === 'i' || spec === 'u') && !Number.isInteger(x)) { spec = 'e'; if (prec < 0) prec = 6; }   // as MATLAB: a non-integer under %d prints as %e
    const sign = x < 0 || Object.is(x, -0) ? '-' : plus ? '+' : space ? ' ' : '';
    const a = Math.abs(x);
    if (!Number.isFinite(x)) s = Number.isNaN(x) ? 'NaN' : 'Inf';
    else switch (spec) {
      case 'd': case 'i': case 'u': s = String(a); break;
      case 'f': case 'F': s = a.toFixed(prec < 0 ? 6 : prec); if (alt && !s.includes('.')) s += '.'; break;
      case 'e': case 'E': { const t = a.toExponential(prec < 0 ? 6 : prec); const [m, e] = t.split('e'); s = `${m}e${+e < 0 ? '-' : '+'}${String(Math.abs(+e)).padStart(2, '0')}`; if (spec === 'E') s = s.toUpperCase(); break; }
      case 'g': case 'G': { s = fmtG(a, prec < 0 ? 6 : prec || 1); if (spec === 'G') s = s.toUpperCase(); break; }
      case 'x': s = Math.trunc(a).toString(16); break; case 'X': s = Math.trunc(a).toString(16).toUpperCase(); break; case 'o': s = Math.trunc(a).toString(8); break;
      default: s = String(a);
    }
    if (zero && Number.isFinite(x) && width > 0) s = sign + s.padStart(width - sign.length, '0'); else s = sign + s;
  }
  if (width > 0 && s.length < width) s = left ? s.padEnd(width) : s.padStart(width);
  return s;
}
export function sprintf(format, args) {
  const f = escapes(format);
  // the values in order: a char argument is one string; numbers one by one
  const q = []; for (const a of args) { if (a.type === 'cell') throw new MError('sprintf: cell arrays are not accepted; use {:}.'); if (isStr(a)) q.push(toStr(a)); else if (a.type === 'num') { for (let k = 0; k < a.n; k++) q.push(a.mp && a.mp[k] ? { d: a.mp[k], x: a.re[k] } : a.re[k]); } else if (a.type === 'fh') q.push(handleText(a)); }
  const re = /%(%|([-+ 0#]*)(\*|\d+)?(?:\.(\*|\d+))?([diouxXfFeEgGcs]))/g;
  const hasConv = /%[-+ 0#]*(\*|\d+)?(?:\.(\*|\d+))?[diouxXfFeEgGcs]/.test(f);
  if (!hasConv) return f.replace(/%%/g, '%');
  let out = '', qi = 0;
  for (let pass = 0; pass === 0 || qi < q.length; pass++) {
    re.lastIndex = 0; let last = 0, m;
    while ((m = re.exec(f))) {
      out += f.slice(last, m.index); last = re.lastIndex;
      if (m[1] === '%') { out += '%'; continue; }
      const nv = v => (v && typeof v === 'object' ? v.x : v);
      let width = m[3] === '*' ? nv(q[qi++]) : m[3] ? +m[3] : 0, prec = m[4] === '*' ? nv(q[qi++]) : m[4] !== undefined ? +m[4] : -1;
      if (qi >= q.length) { if (pass > 0 || q.length > 0) { return out; } out += ''; continue; }
      let v = q[qi++];
      let spec = m[5];
      if (v && typeof v === 'object') { const t = decConvert(spec, m[2] || '', width, prec, v.d); if (t !== null) { out += t; continue; } v = v.x; }
      if (typeof v === 'string' && spec !== 's' && spec !== 'c') {         // a string under a numeric format prints its characters
        if (v.length === 1) v = v.charCodeAt(0); else { spec = 's'; }
      }
      out += convert(spec, m[2] || '', width, prec, v);
    }
    out += f.slice(last);
    if (!q.length) break;
  }
  return out;
}
B.sprintf = args => str(sprintf(toStr(args[0]), args.slice(1)));
B.fprintf = (args, nout, ctx) => {
  let a = args;
  if (a.length && a[0].type === 'num' && !a[0].char && a[0].n === 1 && (a[0].re[0] === 1 || a[0].re[0] === 2) && a.length > 1 && isStr(a[1])) a = a.slice(1);   // fprintf(1, …)
  if (!a.length) return;
  const s = isStr(a[0]) ? sprintf(toStr(a[0]), a.slice(1)) : sprintf('%g\n', a);
  ctx.out(s);
  if (nout > 0) return num(s.length);
};
B.disp = (args, nout, ctx) => {
  const v = args[0];
  if (isStr(v)) { ctx.out(rowsOfStr(v).join('\n') + '\n'); return; }
  if (v.type === 'num' && !v.n) return;
  const L = displayLines(v);
  ctx.out(L.join('\n') + '\n');
};
B.display = (args, nout, ctx) => B.disp(args, nout, ctx);
B.error = (args, nout, ctx) => {
  if (!args.length) return;
  if (args[0].type === 'struct') throw new MError(toStr(args[0].f.get('message')));
  let id = '', a = args;
  if (a.length > 1 && /^[A-Za-z]\w*(:\w+)+$/.test(toStr(a[0]))) { id = toStr(a[0]); a = a.slice(1); }
  const msg = a.length > 1 ? sprintf(toStr(a[0]), a.slice(1)) : toStr(a[0]);
  const e = new MError(msg, id); e.userError = true; throw e;
};
B.warning = (args, nout, ctx) => {
  if (!args.length) return; let a = args; const first = toStr(a[0]);
  if (first === 'off' || first === 'on' || first === 'query') return;
  if (a.length > 1 && /^[A-Za-z]\w*(:\w+)+$/.test(first)) a = a.slice(1);
  ctx.warn(a.length > 1 ? sprintf(toStr(a[0]), a.slice(1)) : toStr(a[0]));
};
B.assert = args => { if (!args[0].re.every(x => x)) throw new MError(args.length > 1 ? sprintf(toStr(args[1]), args.slice(2)) : 'Assertion failed.'); };
B.input = async (args, nout, ctx) => {
  const prompt = args.length ? toStr(args[0]) : '';
  const asStr = args.length > 1 && isStr(args[1]) && toStr(args[1]) === 's';
  for (;;) {
    const text = await ctx.I.io.input(escapes(prompt));
    if (asStr) return str(text);
    if (!text.trim()) return empty();
    try { return await ctx.I.evalExprText(text, ctx.ws); } catch (e) { ctx.out(`Error: ${e.message}\n`); }
  }
};
B.keyboard = () => {};
B.pause = async args => { const t = args.length ? S(args[0], 'pause') : 0; if (t > 0) await new Promise(r => setTimeout(r, Math.min(t, 10) * 1000)); };
B.beep = () => {};
let ticT = 0;
B.tic = (args, nout) => { ticT = performance.now(); if (nout > 0) return num(ticT); };
B.toc = (args, nout, ctx) => { const s = (performance.now() - (args.length ? S(args[0], 'toc') : ticT)) / 1000; if (nout > 0) return num(s); ctx.out(`Elapsed time is ${s.toFixed(6)} seconds.\n`); };
B.clock = () => { const d = new Date(); return rowVec([d.getFullYear(), d.getMonth() + 1, d.getDate(), d.getHours(), d.getMinutes(), d.getSeconds() + d.getMilliseconds() / 1000]); };
B.cputime = () => num(performance.now() / 1000);
B.now = () => num(Date.now() / 864e5 + 719529);

/* ---------- workspace ---------- */
B.nargin = (args, nout, ctx) => { if (args.length) { const L = ctx.I.lookup(isStr(args[0]) ? toStr(args[0]) : args[0].name, ctx.ws); if (L && L.kind === 'user') { const p = L.fn.params; return num(p.length && p[p.length - 1] === 'varargin' ? -p.length : p.length); } return num(-1); } return num(ctx.ws.nargin); };
B.nargout = (args, nout, ctx) => num(ctx.ws.nargout);
B.narginchk = (args, nout, ctx) => { const lo = S(args[0], 'narginchk'), hi = S(args[1], 'narginchk'); if (ctx.ws.nargin < lo) throw new MError('Not enough input arguments.'); if (ctx.ws.nargin > hi) throw new MError('Too many input arguments.'); };
B.exist = (args, nout, ctx) => { const n = toStr(args[0]); if (ctx.I.hasVar(ctx.ws, n)) return num(1); if (ctx.I.files.has(n)) return num(2); if (BUILTINS[n]) return num(5); return num(0); };
B.isvarname = args => bool(/^[A-Za-z]\w*$/.test(toStr(args[0])));
B.clear = (args, nout, ctx) => {
  const names = args.map(toStr);
  if (!names.length || names.includes('all') || names.includes('variables')) { ctx.ws.vars.clear(); if (names.includes('all')) ctx.I.globals.clear(); return; }
  if (names.includes('global') || names.includes('-global')) { ctx.I.globals.clear(); return; }
  for (const n of names) { if (n.includes('*')) { const re = new RegExp('^' + n.replace(/\*/g, '.*') + '$'); for (const k of [...ctx.ws.vars.keys()]) if (re.test(k)) ctx.ws.vars.delete(k); } else ctx.ws.vars.delete(n); }
};
B.clearvars = B.clear;
B.clc = (args, nout, ctx) => ctx.I.io.clc();
B.home = B.clc;
B.format = args => { const w = args.length ? toStr(args[0]).toLowerCase() : 'short'; if (w === 'long' || w === 'longg' || w === 'longe') fmt.long = true; else if (w === 'short' || w === 'shortg' || w === 'shorte') fmt.long = false; if (w === 'compact') fmt.compact = true; if (w === 'loose') fmt.compact = false; if (!args.length) { fmt.long = false; fmt.compact = false; } };
B.who = (args, nout, ctx) => { ctx.out(`Your variables are:\n\n${[...ctx.ws.vars.keys()].sort().join('  ')}\n\n`); };
B.whos = (args, nout, ctx) => {
  const rows = [...ctx.ws.vars].sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, v]) => `  ${k.padEnd(12)}${`${v.r ?? 1}x${v.c ?? 1}`.padStart(8)}${String((v.n ?? 1) * 8).padStart(12)}  ${className(v)}${v.im ? ' (complex)' : ''}`);
  ctx.out(`  Name           Size           Bytes  Class\n\n${rows.join('\n')}\n\n`);
};
B.more = () => {}; B.echo = () => {}; B.diary = () => {}; B.pkg = () => {};
B.help = (args, nout, ctx) => {
  const n = args.length ? toStr(args[0]) : ''; const f = n && ctx.I.files.get(n);
  if (f) { const lines = f.src.split('\n'); let i = 0; while (i < lines.length && !/^\s*%/.test(lines[i])) i++; const h = []; while (i < lines.length && /^\s*%/.test(lines[i])) h.push(lines[i++].replace(/^\s*%\s?/, '')); ctx.out((h.join('\n') || `${n} has no help text.`) + '\n'); return; }
  ctx.out(n && BUILTINS[n] ? `${n} is a built-in function.\n` : 'help NAME shows the comments at the top of NAME.m.\n');
};
B.type = (args, nout, ctx) => { const n = toStr(args[0]).replace(/\.m$/, ''); const f = ctx.I.files.get(n); if (!f) throw new MError(`${n}.m not found.`); ctx.out(f.src.replace(/\n?$/, '\n')); };
B.what = (args, nout, ctx) => { ctx.out(`M-files:\n\n${[...ctx.I.files.keys()].sort().join('  ')}\n\n`); };
B.run = async (args, nout, ctx) => ctx.I.callNamed(toStr(args[0]).replace(/\.m$/, ''), [], 0, ctx.ws);
B.eval = async (args, nout, ctx) => { try { await ctx.I.evalIn(toStr(args[0]), ctx.ws); } catch (e) { if (args.length > 1) await ctx.I.evalIn(toStr(args[1]), ctx.ws); else throw e; } };
B.evalin = async (args, nout, ctx) => { await ctx.I.evalIn(toStr(args[1]), toStr(args[0]) === 'base' ? ctx.I.base : ctx.ws); };
B.isdeployed = () => bool(false);
B.ispc = () => bool(true); B.isunix = () => bool(false); B.ismac = () => bool(false);
B.version = () => str('Calculator+ MATLAB subset');

/* ---------- graphics: figures of axes in a grid (subplot), drawn by the tab ---------- */
// I.figs: Map id → { id, rows, cols, axes: Map key → axes, cur: key };  I.cur: the current figure's id
const AX2D = { is3d: false, ydir: null, tight: false, equal: false, off: false, refs: null };
function newAxes(cells) { return { cells, series: [], hold: false, title: '', xlabel: '', ylabel: '', grid: false, legend: null, axis: null, logx: false, logy: false }; }
/** a new plot with hold off replaces the axes' contents and resets their properties (MATLAB's NextPlot 'replace'):
 *  title, labels, grid, legend, limits, log scales, 3-D view, colour limits and the rest */
function resetAx(ax) { const base = newAxes(ax.cells), cm = ax.cmap; for (const k of Object.keys(ax)) if (!(k in base)) delete ax[k]; Object.assign(ax, base, AX2D); if (cm) ax.cmap = cm; }   // the colormap belongs to the figure: keep it
function figs(I) { if (!I.figs) I.figs = new Map(); return I.figs; }
function getFig(I, id) {
  const F = figs(I);
  if (id === undefined) id = I.cur ?? (F.size ? Math.max(...F.keys()) : 1);
  if (!F.has(id)) F.set(id, { id, rows: 1, cols: 1, axes: new Map([['1', newAxes([1])]]), cur: '1' });
  I.cur = id; return F.get(id);
}
function curAx(I) { const f = getFig(I); if (!f.axes.has(f.cur)) f.axes.set(f.cur, newAxes(f.cur.split(',').map(Number))); return f.axes.get(f.cur); }
const redraw = I => I.io.figure(I);
const COLORS = ['#0072bd', '#d95319', '#edb120', '#7e2f8e', '#77ac30', '#4dbeee', '#a2142f'];
const NAMED = { r: '#ff0000', g: '#00a000', b: '#0000ff', k: '#000000', m: '#ff00ff', c: '#00c0c0', y: '#d0b000', w: '#ffffff' };
function parseStyle(s) {
  const st = { color: null, line: null, marker: null };
  const m = s.match(/--|-\.|-|:/); if (m) st.line = m[0];
  for (const ch of s.replace(/--|-\.|-|:/g, '')) { if (NAMED[ch]) st.color = NAMED[ch]; else if ('o+*.xsd^v<>ph'.includes(ch)) st.marker = ch; }
  if (!st.line && !st.marker) st.line = '-';
  if (!st.line && st.marker) st.line = 'none';
  return st;
}
function plotArgs(args, I, opts = {}) {
  const ax = curAx(I);
  if (!ax.hold) resetAx(ax);
  if (!ax.hold || opts.x || opts.y) Object.assign(ax, { logx: !!opts.x, logy: !!opts.y });
  let k = 0;
  while (k < args.length) {
    if (isStr(args[k])) { k++; continue; }
    let x, y;
    if (k + 1 < args.length && !isStr(args[k + 1])) { x = args[k]; y = args[k + 1]; k += 2; } else { y = args[k]; x = null; k += 1; }
    let style = '', width = 1.5, color = null, names = null;
    while (k < args.length && isStr(args[k])) {
      const s = toStr(args[k]);
      if (/^(linewidth|markersize|color|markerfacecolor|displayname|markeredgecolor|linestyle|marker)$/i.test(s)) {
        if (/^linewidth$/i.test(s)) width = S(args[k + 1], 'LineWidth');
        if (/^color$/i.test(s)) { const c = args[k + 1]; color = isStr(c) ? (NAMED[toStr(c)[0]] || toStr(c)) : `rgb(${Array.from(c.re).map(v => Math.round(v * 255)).join(',')})`; }
        if (/^displayname$/i.test(s)) names = toStr(args[k + 1]);
        k += 2; continue;
      }
      if (!style && /^[-:.ox+*sdv^<>phrgbcmykw]+$/.test(s)) { style = s; k++; continue; }   // a line spec; name-value options may follow it
      k += 2;                                                                                 // another option (MarkerEdgeColor, LineJoin …): skip its value
    }
    const cols = M => { if (M.r === 1 || M.c === 1) return [Array.from(M.re)]; const out = []; for (let j = 0; j < M.c; j++) out.push(Array.from(M.re.slice(j * M.r, (j + 1) * M.r))); return out; };
    const rows = M => { const out = []; for (let i = 0; i < M.r; i++) { const r = []; for (let j = 0; j < M.c; j++) r.push(M.re[i + j * M.r]); out.push(r); } return out; };
    const Y = N(y, 'plot'), Xm = x ? N(x, 'plot') : null;
    // a vector x with a matrix y: plot the rows of y if they (and not the columns) match the length of x
    const byRows = Xm && (Xm.r === 1 || Xm.c === 1) && Y.r > 1 && Y.c > 1 && Y.r !== Xm.n && Y.c === Xm.n;
    const ys = byRows ? rows(Y) : cols(Y); const xs = Xm ? cols(Xm) : [ys[0].map((_, i) => i + 1)];
    ys.forEach((yy, i) => {
      const st = parseStyle(style);
      ax.series.push({ x: xs[Math.min(i, xs.length - 1)], y: yy, color: color || st.color || COLORS[ax.series.length % COLORS.length], line: st.line, marker: st.marker, width, kind: opts.kind, name: names });
    });
  }
  if (ax.series.some(s => s.name)) ax.legend = ax.series.map(s => s.name || '');
  redraw(I);
}
B.plot = (args, n, ctx) => plotArgs(args, ctx.I);
B.semilogy = (args, n, ctx) => plotArgs(args, ctx.I, { y: true });
B.semilogx = (args, n, ctx) => plotArgs(args, ctx.I, { x: true });
B.loglog = (args, n, ctx) => plotArgs(args, ctx.I, { x: true, y: true });
B.stem = (args, n, ctx) => plotArgs([...args.filter(a => !isStr(a)), str('o')], ctx.I, { kind: 'stem' });
B.stairs = (args, n, ctx) => plotArgs(args, ctx.I, { kind: 'stairs' });
B.bar = (args, n, ctx) => plotArgs(args, ctx.I, { kind: 'bar' });
B.histogram = B.hist = (args, n, ctx) => {
  const X = N(args[0], 'histogram'), xs = Array.from(X.re).filter(v => Number.isFinite(v));
  let nb = args.length > 1 && args[1].type === 'num' && args[1].n === 1 ? args[1].re[0] : 0, edges = null, norm = 'count';
  if (args.length > 1 && args[1].type === 'num' && args[1].n > 1) edges = Array.from(args[1].re);
  for (let k = 1; k + 1 < args.length; k++) if (isStr(args[k]) && toStr(args[k]).toLowerCase() === 'normalization') norm = toStr(args[k + 1]).toLowerCase();
  if (!edges) {
    const lo = Math.min(...xs), hi = Math.max(...xs);
    if (!nb) nb = Math.max(1, Math.min(100, Math.ceil(2 * Math.cbrt(xs.length))));
    const w = (hi - lo) / nb || 1; edges = []; for (let k = 0; k <= nb; k++) edges.push(lo + k * w);
  }
  const m = edges.length - 1, cnt = new Array(m).fill(0);
  for (const v of xs) { if (v < edges[0] || v > edges[m]) continue; let j = edges.findIndex((e, i) => i < m && v < edges[i + 1]); if (j < 0) j = m - 1; cnt[j]++; }
  const ctr = cnt.map((_, i) => (edges[i] + edges[i + 1]) / 2);
  const val = cnt.map((c, i) => (norm === 'pdf' ? c / (xs.length * (edges[i + 1] - edges[i])) : norm === 'probability' ? c / xs.length : c));
  plotArgs([rowVec(ctr), rowVec(val)], ctx.I, { kind: 'bar' });
};
B.area = B.plot;
B.scatter = (args, n, ctx) => plotArgs([args[0], args[1], str('o')], ctx.I);
B.errorbar = (args, n, ctx) => plotArgs(args.slice(0, 2), ctx.I);
B.fplot = B.ezplot = async (args, n, ctx) => {
  const f = isStr(args[0]) ? await ctx.I.evalExprText(`@(x) ${toStr(args[0])}`, ctx.ws) : args[0];
  const lim = args.length > 1 && !isStr(args[1]) ? N(args[1], 'fplot') : rowVec([-5, 5]);
  const a = lim.re[0], b = lim.re[1], xs = []; for (let k = 0; k <= 400; k++) xs.push(a + (b - a) * k / 400);
  const ys = await fvec(ctx, f, xs, []);
  plotArgs([rowVec(xs), rowVec(ys), ...(args.length > 2 && isStr(args[2]) ? [args[2]] : [])], ctx.I);
};
const axSet = (key, val) => (args, n, ctx) => { const ax = curAx(ctx.I); ax[key] = val(args); redraw(ctx.I); };
B.title = axSet('title', a => (a.length ? (a[0].type === 'cell' ? a[0].d.map(toStr) : rowsOfStr(a[0])).join(' ') : ''));
B.xlabel = axSet('xlabel', a => (a.length ? toStr(a[0]) : ''));
B.ylabel = axSet('ylabel', a => (a.length ? toStr(a[0]) : ''));
B.zlabel = axSet('zlabel', a => (a.length ? toStr(a[0]) : ''));
B.legend = (args, n, ctx) => {
  const ax = curAx(ctx.I);
  let labels = args.length && args[0].type === 'cell' ? args[0].d.map(toStr) : [];
  if (!labels.length) { for (let k = 0; k < args.length; k++) { if (!isStr(args[k])) continue; const w = toStr(args[k]); if (/^(location|orientation|fontsize|textcolor|box|numcolumns|interpreter|autoupdate)$/i.test(w)) { k++; continue; } if (/^(off|show|boxoff|boxon|hide|toggle)$/i.test(w)) continue; labels.push(w); } }
  if (args.length === 1 && isStr(args[0]) && toStr(args[0]) === 'off') { ax.legend = null; redraw(ctx.I); return; }
  if (!labels.length) labels = ax.series.filter(s => s.kind !== 'image' && s.kind !== 'surf' && s.kind !== 'mesh').map((s, i) => s.name || `data${i + 1}`);   // legend with no labels: the DisplayNames
  ax.legend = labels; redraw(ctx.I);
};
B.grid = axSet('grid', a => !a.length || toStr(a[0]) !== 'off');
B.hold = (args, n, ctx) => { const ax = curAx(ctx.I); const w = args.length ? toStr(args[0]) : (ax.hold ? 'off' : 'on'); ax.hold = w === 'on' || w === 'all'; };
B.ishold = (args, n, ctx) => bool(curAx(ctx.I).hold);
B.axis = (args, n, ctx) => { const ax = curAx(ctx.I); if (args.length && !isStr(args[0])) ax.axis = Array.from(N(args[0], 'axis').re); else if (args.length && /auto/.test(toStr(args[0]))) ax.axis = null; else if (args.length) { for (const w of args.filter(isStr).map(toStr)) { if (/^(equal|image)$/.test(w)) ax.equal = true; if (w === 'square' || w === 'normal') ax.equal = false; if (w === 'ij') ax.ydir = 'reverse'; if (w === 'xy') ax.ydir = null; if (w === 'tight' || w === 'image') ax.tight = true; if (w === 'off') ax.off = true; if (w === 'on') ax.off = false; } } redraw(ctx.I); };
B.xlim = (args, n, ctx) => { const ax = curAx(ctx.I); const v = N(args[0], 'xlim').re; ax.axis = [v[0], v[1], ...(ax.axis ? ax.axis.slice(2) : [NaN, NaN])]; redraw(ctx.I); };
B.ylim = (args, n, ctx) => { const ax = curAx(ctx.I); const v = N(args[0], 'ylim').re; ax.axis = [...(ax.axis ? ax.axis.slice(0, 2) : [NaN, NaN]), v[0], v[1]]; redraw(ctx.I); };
B.subplot = (args, n, ctx) => {
  let m, c, p;
  if (args.length === 1) { const d = String(S(args[0], 'subplot')); [m, c, p] = [+d[0], +d[1], [+d[2]]]; }
  else { m = S(args[0], 'subplot'); c = S(args[1], 'subplot'); p = Array.from(N(args[2], 'subplot').re); }
  if (!(m >= 1 && c >= 1) || p.some(x => x < 1 || x > m * c)) throw new MError('subplot: the position is outside the grid.');
  const f = getFig(ctx.I);
  if (f.rows !== m || f.cols !== c) { f.rows = m; f.cols = c; f.axes = new Map(); }
  const lo = Math.min(...p), hi = Math.max(...p), cells = [];
  const r0 = Math.floor((lo - 1) / c), c0 = (lo - 1) % c, r1 = Math.floor((hi - 1) / c), c1 = (hi - 1) % c;
  for (let r = r0; r <= r1; r++) for (let q = Math.min(c0, c1); q <= Math.max(c0, c1); q++) cells.push(r * c + q + 1);
  const key = cells.join(',');
  if (!f.axes.has(key)) f.axes.set(key, newAxes(cells));
  f.cur = key; redraw(ctx.I);
};
B.figure = (args, n, ctx) => { const F = figs(ctx.I); const id = args.length && !isStr(args[0]) ? S(args[0], 'figure') : (F.size ? Math.max(...F.keys()) + 1 : 1); getFig(ctx.I, id); redraw(ctx.I); if (n > 0) return num(id); };
B.gcf = (args, n, ctx) => num(getFig(ctx.I).id);
B.gca = (args, n, ctx) => num(getFig(ctx.I).id);
B.clf = (args, n, ctx) => { const f = getFig(ctx.I); f.rows = f.cols = 1; f.axes = new Map([['1', newAxes([1])]]); f.cur = '1'; redraw(ctx.I); };
B.cla = (args, n, ctx) => { const ax = curAx(ctx.I); Object.assign(ax, newAxes(ax.cells)); redraw(ctx.I); };
B.close = (args, n, ctx) => {
  const F = figs(ctx.I); const w = args.length ? (isStr(args[0]) ? toStr(args[0]) : S(args[0], 'close')) : ctx.I.cur;
  if (w === 'all') F.clear(); else F.delete(typeof w === 'string' ? +w : w);
  ctx.I.cur = F.size ? Math.max(...F.keys()) : undefined; redraw(ctx.I);
};
B.saveas = B.exportgraphics = async (args, n, ctx) => {
  const name = toStr(args.find((a, k) => k > 0 && isStr(a)) || str('figure.png'));
  ctx.I.io.savePng && ctx.I.io.savePng(/\.png$/i.test(name) ? name : name.replace(/\.\w+$/, '') + '.png');
};
B.print = async (args, n, ctx) => { const names = args.filter(isStr).map(toStr).filter(s => !s.startsWith('-')); ctx.I.io.savePng && ctx.I.io.savePng((names[0] || 'figure').replace(/\.\w+$/, '') + '.png'); };
B.text = B.gtext = B.annotation = () => {};
B.set = B.box = B.refresh = () => {};

/* ---------- 3-D surfaces, contours, images (phase 11c) ---------- */
const gridOf = (args, name) => {                    // (Z) | (X, Y, Z) | (x, y, Z) with x, y vectors
  const nums = args.filter(a => !isStr(a) && a.type === 'num');
  let X, Y, Z, C = null;
  if (nums.length >= 3) { [X, Y, Z] = nums; if (nums.length >= 4 && nums[3].n === nums[2].n) C = nums[3]; } else { Z = N(nums[0], name); }
  const r = Z.r, c = Z.c, xs = new Float64Array(r * c), ys = new Float64Array(r * c);
  for (let i = 0; i < r; i++) for (let j = 0; j < c; j++) {
    const k = i + j * r;
    xs[k] = !X ? j + 1 : X.n === r * c && X.r === r ? X.re[k] : X.re[j];
    ys[k] = !Y ? i + 1 : Y.n === r * c && Y.r === r ? Y.re[k] : Y.re[i];
  }
  return { r, c, X: xs, Y: ys, Z: Float64Array.from(Z.re), C: C ? Float64Array.from(C.re) : null };
};
const nv = (args, name) => { for (let k = 0; k + 1 < args.length; k++) if (isStr(args[k]) && toStr(args[k]).toLowerCase() === name) return args[k + 1]; return null; };
function start3d(ax) { if (!ax.hold) resetAx(ax); ax.is3d = true; if (!ax.view) ax.view = [-37.5, 30]; }
const surfLike = kind => (args, n, ctx) => {
  const ax = curAx(ctx.I); start3d(ax);
  const g = gridOf(args, kind), ec = nv(args, 'edgecolor'), fc = nv(args, 'facecolor');
  ax.series.push({ kind, ...g, edge: ec && isStr(ec) && toStr(ec) === 'none' ? 'none' : ec && isStr(ec) ? toStr(ec) : null, face: fc && isStr(fc) ? toStr(fc) : null });
  redraw(ctx.I);
};
B.surf = B.surfc = B.surface = surfLike('surf');
B.mesh = B.meshc = B.meshz = B.waterfall = surfLike('mesh');
B.plot3 = (args, n, ctx) => {
  const ax = curAx(ctx.I); start3d(ax);
  for (let k = 0; k + 2 < args.length; ) {
    const [x, y, z] = [N(args[k], 'plot3'), N(args[k + 1], 'plot3'), N(args[k + 2], 'plot3')]; k += 3;
    const st = parseStyle(k < args.length && isStr(args[k]) && !/^(linewidth|color|markersize)$/i.test(toStr(args[k])) ? toStr(args[k++]) : '');
    const lw = nv(args, 'linewidth');
    ax.series.push({ kind: 'line3', x: Array.from(x.re), y: Array.from(y.re), z: Array.from(z.re), color: st.color || COLORS[ax.series.length % COLORS.length], line: st.line, marker: st.marker, width: lw ? S(lw, 'LineWidth') : 1.5 });
    while (k < args.length && isStr(args[k])) k += 2;
  }
  redraw(ctx.I);
};
B.view = (args, n, ctx) => {
  const ax = curAx(ctx.I); if (!args.length) return rowVec(ax.view || [0, 90]);
  const v = args.length > 1 ? [S(args[0], 'view'), S(args[1], 'view')] : N(args[0], 'view').n === 1 ? (S(args[0], 'view') === 2 ? [0, 90] : [-37.5, 30]) : Array.from(args[0].re).slice(0, 2);
  ax.view = v; if (ax.series.some(s => s.kind === 'surf' || s.kind === 'mesh' || s.kind === 'line3')) ax.is3d = true; redraw(ctx.I);
};
B.shading = (args, n, ctx) => { curAx(ctx.I).shading = args.length ? toStr(args[0]).toLowerCase() : 'faceted'; redraw(ctx.I); };
B.colormap = (args, n, ctx) => {
  const ax = curAx(ctx.I), f = getFig(ctx.I);
  if (!args.length) return; const a = args[args.length - 1];
  const cm = isStr(a) ? toStr(a).toLowerCase() : Array.from({ length: a.r }, (_, i) => [a.re[i], a.re[i + a.r], a.re[i + 2 * a.r]]);
  f.cmap = cm; for (const x of f.axes.values()) x.cmap = cm; void ax; redraw(ctx.I);
};
for (const name of ['parula', 'jet', 'hot', 'gray', 'grey', 'cool', 'bone', 'copper', 'hsv', 'spring', 'summer', 'autumn', 'winter', 'turbo']) {
  B[name] = args => { const n = args.length ? S(args[0], name) : 256; const M = new Mat(n, 3); for (let i = 0; i < n; i++) { const c = cmapColor(name, n > 1 ? i / (n - 1) : 0); for (let j = 0; j < 3; j++) M.re[i + j * n] = c[j]; } return M; };
}
const LINES = [[0, 0.447, 0.741], [0.85, 0.325, 0.098], [0.929, 0.694, 0.125], [0.494, 0.184, 0.556], [0.466, 0.674, 0.188], [0.301, 0.745, 0.933], [0.635, 0.078, 0.184]];
B.lines = args => { const n = args.length ? S(args[0], 'lines') : 7, M = new Mat(n, 3); for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) M.re[i + j * n] = LINES[i % 7][j]; return M; };
const refLine = dir => (args, n, ctx) => {
  const ax = curAx(ctx.I), v = N(args[0], dir === 'x' ? 'xline' : 'yline');
  const st = parseStyle(args.length > 1 && isStr(args[1]) && !/^(color|linewidth|label|displayname)$/i.test(toStr(args[1])) ? toStr(args[1]) : '-');
  const lw = nv(args, 'linewidth'), col = nv(args, 'color');
  ax.refs = ax.refs || [];
  for (const x of v.re) ax.refs.push({ dir, v: x, line: st.line || '-', color: st.color || (col && !isStr(col) ? `rgb(${Array.from(col.re).map(t => Math.round(t * 255)).join(',')})` : col ? NAMED[toStr(col)[0]] : '#262626'), width: lw ? S(lw, 'LineWidth') : 0.8 });
  redraw(ctx.I);
};
B.xline = refLine('x'); B.yline = refLine('y');
B.colorbar = (args, n, ctx) => { const ax = curAx(ctx.I); ax.colorbar = !(args.length && isStr(args[0]) && toStr(args[0]) === 'off'); redraw(ctx.I); };
B.caxis = B.clim = (args, n, ctx) => { const ax = curAx(ctx.I); if (!args.length) return rowVec(ax.clim || [0, 1]); ax.clim = isStr(args[0]) ? null : Array.from(N(args[0], 'caxis').re); redraw(ctx.I); };
B.zlim = (args, n, ctx) => { const ax = curAx(ctx.I); const v = N(args[0], 'zlim').re; const a = ax.axis && ax.axis.length >= 4 ? ax.axis.slice(0, 4) : [NaN, NaN, NaN, NaN]; ax.axis = [...a, v[0], v[1]]; redraw(ctx.I); };
function niceLevels(lo, hi, n) {
  if (!(hi > lo)) return [lo];
  const raw = (hi - lo) / (n + 1), p = 10 ** Math.floor(Math.log10(raw)), step = [1, 2, 2.5, 5, 10].map(m => m * p).find(s => s >= raw) || raw;
  const out = []; for (let v = Math.ceil(lo / step) * step; v <= hi + 1e-12 * Math.abs(hi); v += step) if (v > lo && v < hi) out.push(+v.toPrecision(12));
  return out.length ? out : [(lo + hi) / 2];
}
function contourSegs(g, lev) {                       // marching squares on the grid: line segments joined by NaN
  const { r, c, X, Y, Z } = g, xs = [], ys = [];
  const P = (i, j) => i + j * r;
  for (let i = 0; i < r - 1; i++) for (let j = 0; j < c - 1; j++) {
    const k = [P(i, j), P(i, j + 1), P(i + 1, j + 1), P(i + 1, j)], v = k.map(q => Z[q]);
    if (v.some(Number.isNaN)) continue;
    const pts = [];
    for (let e = 0; e < 4; e++) {
      const a = e, b = (e + 1) % 4, va = v[a] - lev, vb = v[b] - lev;
      if ((va < 0) !== (vb < 0)) { const t = va / (va - vb); pts.push([X[k[a]] + t * (X[k[b]] - X[k[a]]), Y[k[a]] + t * (Y[k[b]] - Y[k[a]])]); }
    }
    if (pts.length === 2) { xs.push(pts[0][0], pts[1][0], NaN); ys.push(pts[0][1], pts[1][1], NaN); }
    else if (pts.length === 4) { const ctr = (v[0] + v[1] + v[2] + v[3]) / 4 - lev, sw = (ctr < 0) === (v[0] - lev < 0); const order = sw ? [[0, 1], [2, 3]] : [[0, 3], [2, 1]]; for (const [p1, p2] of order) { xs.push(pts[p1][0], pts[p2][0], NaN); ys.push(pts[p1][1], pts[p2][1], NaN); } }
  }
  return [xs, ys];
}
const contourFn = filled => (args, n, ctx) => {
  const ax = curAx(ctx.I); if (!ax.hold) resetAx(ax);
  const nums = args.filter(a => !isStr(a));
  const g = gridOf(nums.length >= 3 ? nums.slice(0, 3) : nums.slice(0, 1), 'contour');
  const lvArg = nums.length === 2 || nums.length === 4 ? nums[nums.length - 1] : null;
  let lo = Infinity, hi = -Infinity; for (const z of g.Z) if (Number.isFinite(z)) { lo = Math.min(lo, z); hi = Math.max(hi, z); }
  const levels = !lvArg ? niceLevels(lo, hi, 8) : lvArg.n === 1 ? (() => { const m = S(lvArg, 'contour'); return Array.from({ length: m }, (_, k) => lo + (hi - lo) * (k + 1) / (m + 1)); })() : Array.from(lvArg.re);
  const styleArg = args.find(a => isStr(a) && !/^(linewidth|color|showtext|levellist|linecolor)$/i.test(toStr(a)) && /^[-:.rgbkmcywo+*xsd^v<>ph]+$/.test(toStr(a)));
  const st = styleArg ? parseStyle(toStr(styleArg)) : null, lw = nv(args, 'linewidth'), lc = nv(args, 'linecolor');
  if (filled) ax.series.push({ kind: 'image', r: g.r, c: g.c, C: g.Z, levels, x: [g.X[0], g.X[g.X.length - 1]], y: [g.Y[0], g.Y[g.Y.length - 1]], smooth: false });
  for (const lev of levels) {
    const [xs, ys] = contourSegs(g, lev); if (!xs.length) continue;
    ax.series.push({ x: xs, y: ys, kind: 'contour', level: lev, lmin: levels[0], lmax: levels[levels.length - 1], color: filled ? '#000000' : (st && st.color) || (lc && isStr(lc) ? NAMED[toStr(lc)[0]] : null), line: (st && st.line !== 'none' && st.line) || '-', marker: null, width: lw ? S(lw, 'LineWidth') : filled ? 0.6 : 1 });
  }
  ax.tight = true; ax.clim0 = [lo, hi]; redraw(ctx.I);
};
B.contour = B.contour3 = contourFn(false);
B.contourf = contourFn(true);
B.clabel = () => {};
function imageSeries(args, ctx, opts) {
  const ax = curAx(ctx.I); if (!ax.hold) resetAx(ax);
  const nums = args.filter(a => !isStr(a) && a.type === 'num');
  const C = N(nums.length >= 3 ? nums[2] : nums[0], opts.name), r = C.r, c = C.c;
  let x = [1, c], y = [1, r];
  if (nums.length >= 3) { const X = nums[0], Y = nums[1]; x = [X.re[0], X.re[X.r === r && X.n === r * c ? X.n - 1 : X.n - 1]]; y = [Y.re[0], Y.re[Y.n - 1]]; if (Y.n === r * c) y = [Y.re[0], Y.re[r - 1]]; }
  const s = { kind: 'image', r, c, C: Float64Array.from(C.re), x, y, smooth: !!opts.smooth };
  if (opts.clim) s.clim = opts.clim;
  else if (nums.length === 2 || (nums.length === 4)) { const L = nums[nums.length - 1]; if (L.n === 2) s.clim = [L.re[0], L.re[1]]; }
  ax.series.push(s); ax.tight = true; ax.ydir = opts.ydir || null;
  if (opts.gray) ax.cmap = 'gray'; if (opts.equal) ax.equal = true; if (opts.off) ax.off = true;
  redraw(ctx.I);
}
B.imagesc = (args, n, ctx) => imageSeries(args, ctx, { name: 'imagesc', ydir: 'reverse' });
B.image = B.imagesc;
B.pcolor = (args, n, ctx) => imageSeries(args, ctx, { name: 'pcolor', smooth: curAx(ctx.I).shading === 'interp' });
B.imshow = (args, n, ctx) => {
  const A = N(args.find(a => !isStr(a)), 'imshow'); const lim = args.filter(a => !isStr(a))[1];
  let mx = 0; for (const v of A.re) if (v > mx) mx = v;
  imageSeries([A], ctx, { name: 'imshow', ydir: 'reverse', gray: true, equal: true, off: true, clim: lim && lim.n === 2 ? [lim.re[0], lim.re[1]] : lim && !lim.n ? null : A.uint8 || (mx > 1 && mx <= 255 && A.re.every(v => Number.isInteger(v) && v >= 0)) ? [0, 255] : [0, 1] });   // doubles are 0–1, grey levels 0–255
};
B.spy = (args, n, ctx) => {
  const A = N(args[0], 'spy'), xs = [], ys = [];
  for (let j = 0; j < A.c; j++) for (let i = 0; i < A.r; i++) if (A.re[i + j * A.r] !== 0) { xs.push(j + 1); ys.push(i + 1); }
  const ax = curAx(ctx.I); if (!ax.hold) resetAx(ax);
  ax.series.push({ x: xs, y: ys, color: '#0072bd', line: 'none', marker: '.', width: 1 });
  ax.axis = [0, A.c + 1, 0, A.r + 1]; ax.ydir = 'reverse'; ax.equal = true; ax.xlabel = `nz = ${xs.length}`; redraw(ctx.I);
};
B.quiver = (args, n, ctx) => {
  const nums = args.filter(a => !isStr(a));
  let X, Y, U, V, sc = 1;
  if (nums.length >= 4) { [X, Y, U, V] = nums; if (nums.length > 4) sc = S(nums[4], 'quiver'); } else { [U, V] = nums; X = null; Y = null; }
  const xs = [], ys = [], m = U.n, xa = k => (X ? (X.n === m ? X.re[k] : X.re[Math.floor(k / U.r)]) : Math.floor(k / U.r) + 1), ya = k => (Y ? (Y.n === m ? Y.re[k] : Y.re[k % U.r]) : k % U.r + 1);
  let len = 0; for (let k = 0; k < m; k++) len = Math.max(len, Math.hypot(U.re[k], V.re[k]));
  let dx = Infinity; for (let k = 1; k < m; k++) { const d = Math.hypot(xa(k) - xa(k - 1), ya(k) - ya(k - 1)); if (d > 0) dx = Math.min(dx, d); }
  const f = sc && len ? 0.9 * (Number.isFinite(dx) ? dx : 1) / len * sc : 1;
  for (let k = 0; k < m; k++) {
    const x = xa(k), y = ya(k), u = U.re[k] * f, v = V.re[k] * f, x2 = x + u, y2 = y + v, a = Math.atan2(v, u), h = 0.3 * Math.hypot(u, v);
    xs.push(x, x2, NaN, x2 - h * Math.cos(a - 0.4), x2, x2 - h * Math.cos(a + 0.4), NaN); ys.push(y, y2, NaN, y2 - h * Math.sin(a - 0.4), y2, y2 - h * Math.sin(a + 0.4), NaN);
  }
  const st = parseStyle(args.filter(isStr).map(toStr).find(s => /^[-:.rgbkmcyw]+$/.test(s)) || '');
  plotArgs([rowVec(xs), rowVec(ys), ...(st.color ? [str(Object.keys(NAMED).find(k => NAMED[k] === st.color))] : [])], ctx.I);
};
B.drawnow = async (args, n, ctx) => {
  redraw(ctx.I);
  await new Promise(r => (typeof requestAnimationFrame === 'function' ? requestAnimationFrame(() => r()) : setTimeout(r, 0)));
  if (ctx.I.stop) throw new MError('Operation terminated by user.');
};
/** colormaps: t in [0,1] → [r,g,b] in [0,1] (shared with the tab's drawing code) */
const PARULA = [[0.2422, 0.1504, 0.6603], [0.2810, 0.2869, 0.9260], [0.2083, 0.4226, 0.9925], [0.1230, 0.5525, 0.9081], [0.0617, 0.6604, 0.8139], [0.1576, 0.7293, 0.6604], [0.4191, 0.7746, 0.4387], [0.7027, 0.7607, 0.2625], [0.9346, 0.7302, 0.2131], [0.9828, 0.8209, 0.1716], [0.9763, 0.9831, 0.0538]];
export function cmapColor(name, t) {
  t = Math.max(0, Math.min(1, Number.isFinite(t) ? t : 0)); const cl = x => Math.max(0, Math.min(1, x));
  if (Array.isArray(name)) { const n = name.length, x = t * (n - 1), i = Math.min(n - 2, Math.floor(x)), f = x - i; return n === 1 ? name[0] : name[i].map((v, k) => v + f * (name[i + 1][k] - v)); }
  switch (name) {
    case 'jet': return [cl(1.5 - Math.abs(4 * t - 3)), cl(1.5 - Math.abs(4 * t - 2)), cl(1.5 - Math.abs(4 * t - 1))];
    case 'turbo': return [cl(0.19 + t * (4.5 - t * 4.2) + (t > 0.6 ? 0 : 0)), cl(Math.sin(Math.PI * t) * 1.05), cl(0.6 + 1.6 * t * (1 - 2.1 * t))];
    case 'hot': return [cl(3 * t), cl(3 * t - 1), cl(3 * t - 2)];
    case 'gray': case 'grey': return [t, t, t];
    case 'cool': return [t, 1 - t, 1];
    case 'bone': return [0.875 * t + 0.125 * cl(3 * t - 2), 0.875 * t + 0.125 * cl(3 * t - 1), 0.875 * t + 0.125 * cl(3 * t)];
    case 'copper': return [cl(1.25 * t), 0.7812 * t, 0.4975 * t];
    case 'hsv': { const h = 6 * t, x = 1 - Math.abs((h % 2) - 1); return [[1, x, 0], [x, 1, 0], [0, 1, x], [0, x, 1], [x, 0, 1], [1, 0, x], [1, 0, 0]][Math.min(6, Math.floor(h))]; }
    case 'spring': return [1, t, 1 - t];
    case 'summer': return [t, 0.5 + 0.5 * t, 0.4];
    case 'autumn': return [1, t, 0];
    case 'winter': return [0, t, 1 - 0.5 * t];
    default: return cmapColor(PARULA, t);
  }
}

export { fmtG };

/* ---------- the multiprecision mode ---------- */
async function loadMP(ctx) {
  if (!ctx.I.mp) { const M = await import('./mp.js'); O.setMP(M); ctx.I.mp = M; }
  return ctx.I.mp;
}
B.digits = async (args, nout, ctx) => {
  if (!args.length) { const d = ctx.I.mp ? ctx.I.mp.state.digits : 0; if (nout > 0) return num(d); ctx.out(d ? `Digits = ${d}\n` : 'Digits = 0  (IEEE double, as MATLAB)\n'); return; }
  const w = isStr(args[0]) ? toStr(args[0]) : null;
  const n = w === null ? S(args[0], 'digits') : w === 'off' || w === 'double' ? 0 : +w;
  if (!(n === 0 || (Number.isInteger(n) && n >= 4 && n <= 1000))) throw new MError('digits: give a number of digits from 4 to 1000, or 0 for IEEE double.');
  const M = n ? await loadMP(ctx) : ctx.I.mp;
  if (M) M.state.digits = n;
};
B.vpa = async (args, nout, ctx) => {
  const M = await loadMP(ctx);
  if (isStr(args[0])) { const t = toStr(args[0]).trim(); if (!/^[-+]?(\d+\.?\d*|\.\d+)([eEdD][-+]?\d+)?$/.test(t)) throw new MError(`vpa: '${t}' is not a number (expressions in strings need the Symbolic Math Toolbox).`); return M.scalar(t); }
  const A = N(args[0], 'vpa');
  const d = args.length > 1 ? S(args[1], 'vpa') : (M.state.digits || 32);
  if (!(Number.isInteger(d) && d >= 4 && d <= 1000)) throw new MError('vpa: give a number of digits from 4 to 1000.');
  return M.vpa(A, d);
};
for (const name of ['sqrt', 'exp', 'log', 'log10', 'log2', 'sin', 'cos', 'tan', 'atan', 'asin', 'acos', 'sinh', 'cosh', 'tanh', 'abs', 'floor', 'ceil', 'fix', 'round', 'sign']) {
  const f = B[name];
  B[name] = (args, nout, ctx) => { const A = args[0]; if (A && A.mp && args.length === 1 && ctx && ctx.I.mp) { const r = ctx.I.mp.f1(name, A); if (r) return r; } return f(args, nout, ctx); };
}
for (const name of ['sum', 'prod', 'mean']) {
  const f = B[name];
  B[name] = (args, nout, ctx) => { const A = args[0]; if (A && A.mp && ctx && ctx.I.mp) { const r = ctx.I.mp.reduce(name, A, args.length > 1 ? S(args[1], name) : 0); if (r) return r; } return f(args, nout, ctx); };
}
{ const f = B.det; B.det = (args, nout, ctx) => { const A = args[0]; if (A && A.mp && ctx && ctx.I.mp && A.r === A.c && A.n) return ctx.I.mp.det(A); return f(args, nout, ctx); }; }

/* ---------- the APL tab: apl('expr') evaluates APL; apl('name', value) sets an APL variable ---------- */
B.apl = async (args, nout, ctx) => {
  const Br = await import('../apl/bridge.js'), A = Br.aplInterp();
  if (!args.length || !isStr(args[0])) throw new MError("apl: give APL as text, e.g. apl('+/⍳10')");
  const text = toStr(args[0]);
  if (args.length > 1) { if (!/^[A-Za-z_∆⍙][A-Za-z0-9_∆⍙]*$/.test(text)) throw new MError('apl: the first argument must be an APL name.'); A.root.vars.set(text, { k: 'A', v: Br.toApl(args[1]) }); return; }
  let r;
  try { r = A.executeText(text, { frame: null, ns: A.root }); } catch (e) { throw new MError('APL: ' + (e.message || String(e)).split('\n')[0]); }
  if (!r || !r.v || r.v.k !== 'A') { if (nout > 0) throw new MError('apl: the expression gave no array.'); return; }
  return Br.toMatlab(r.v.v);
};

/* sum(A, 'all'), max(A, [], 'all') …: work on A(:) */
for (const name of ['sum', 'prod', 'mean', 'median', 'max', 'min', 'any', 'all', 'std', 'var', 'mode', 'range', 'nnz']) {
  const f = B[name]; if (!f) continue;
  B[name] = (args, nout, ctx) => {
    const k = args.findIndex((a, i) => i > 0 && isStr(a) && toStr(a).toLowerCase() === 'all');
    if (k < 0) return f(args, nout, ctx);
    const A = args[0], col = A.type === 'num' ? Object.assign(copyMat(A), { r: A.n, c: 1 }) : A;
    return f([col, ...args.slice(1).filter((_, i) => i + 1 !== k)], nout, ctx);
  };
}

installNumerics(B, { plot: (args, I) => plotArgs(args, I), labels: (I, x, y) => { const ax = curAx(I); ax.xlabel = x; ax.ylabel = y; redraw(I); } });
installOptim(B);
installSpice(B);
installComplex(B);                      // last: wraps the functions above for complex arguments
