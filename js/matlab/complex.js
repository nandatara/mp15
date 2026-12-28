// Complex arguments for the built-ins. Installed last: each entry wraps the real version and takes over only when an
// argument is complex (or when a real argument has a complex answer), so results for real input do not change.
// A function that cannot take complex numbers says so instead of using the real part.
import { Mat, Struct, MError, num, bool, isStr, toStr, dropIm, rowVec, colVec, scalar } from './value.js';
import * as O from './ops.js';
import * as L from './clinalg.js';

const isM = v => v && v.type === 'num' && !v.char;
export const isCx = v => isM(v) && !!v.im && v.im.some(x => x !== 0);
const toMat = (A, real = false) => { const M = new Mat(A.r, A.c, Float64Array.from(A.re)); if (!real) { M.im = Float64Array.from(A.im); dropIm(M); } return M; };
/** a result of real input: drop an imaginary part that is only rounding */
const tidy = (A, wasReal) => { if (!wasReal) return toMat(A); let m = 0, i = 0; for (let k = 0; k < A.re.length; k++) { m = Math.max(m, Math.abs(A.re[k])); i = Math.max(i, Math.abs(A.im[k])); } return toMat(A, i <= 1e-12 * Math.max(m, i) * Math.max(1, A.r) && i < 1e-8 * Math.max(m, 1e-300)); };
const rePart = A => new Mat(A.r, A.c, Float64Array.from(A.re)), imPart = A => new Mat(A.r, A.c, A.im ? Float64Array.from(A.im) : null);
const cplxMat = (r, c, re, im) => dropIm(new Mat(r, c, Float64Array.from(re), Float64Array.from(im)));
const optStr = (args, from = 1) => args.slice(from).filter(isStr).map(a => toStr(a).toLowerCase());
const square = (A, f) => { if (!isM(A)) throw new MError(`${f}: a numeric matrix is needed.`); if (A.r !== A.c) throw new MError('Matrix must be square.'); return A; };
const diagMat = (r, c, d, im) => { const D = new Mat(r, c); if (im) D.im = new Float64Array(r * c); d.forEach((x, i) => { D.re[i + i * r] = x; if (im) D.im[i + i * r] = im[i]; }); return dropIm(D); };
const eps = 2.220446049250313e-16;

/* ---------- elementary functions of one complex number ---------- */
const mul = (a, b) => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]], div = (a, b) => L.cdiv(a[0], a[1], b[0], b[1]), sqrt = a => L.csqrt(a[0], a[1]), log = a => [Math.log(Math.hypot(a[0], a[1])), Math.atan2(a[1], a[0])], inv = a => L.cdiv(1, 0, a[0], a[1]);
const sinh = ([a, b]) => [Math.sinh(a) * Math.cos(b), Math.cosh(a) * Math.sin(b)], cosh = ([a, b]) => [Math.cosh(a) * Math.cos(b), Math.sinh(a) * Math.sin(b)];
const tanh = ([a, b]) => { if (Math.abs(a) > 22) return [Math.sign(a), 4 * Math.sin(b) * Math.cos(b) * Math.exp(-2 * Math.abs(a))]; const s = Math.sinh(a), c = Math.cos(b), d = c * c + s * s; return [s * Math.cosh(a) / d, Math.sin(b) * c / d]; };
const viaI = f => ([a, b]) => { const [x, y] = f([-b, a]); return [y, -x]; };                      // f(iz)/i: tan from tanh, atan from atanh
const sin = viaI(sinh), cos = ([a, b]) => cosh([-b, a]), tan = viaI(tanh);
const log1p = ([a, b]) => [0.5 * Math.log1p(a * (2 + a) + b * b), Math.atan2(b, 1 + a)];
const atanh = ([a, b]) => { if (b === 0 && Math.abs(a) < 1) return [Math.atanh(a), 0]; const n = (1 - a) ** 2 + b * b; return [0.25 * Math.log1p(4 * a / n) , 0.5 * Math.atan2(2 * b, (1 - a) * (1 + a) - b * b)]; };
const asinh = z => { if (z[0] < 0) { const [x, y] = asinh([-z[0], -z[1]]); return [-x, -y]; } const s = sqrt([1 + z[0] * z[0] - z[1] * z[1], 2 * z[0] * z[1]]); return log([z[0] + s[0], z[1] + s[1]]); };
const acosh = ([a, b]) => { const p = sqrt([(a + 1) / 2, b / 2]), q = sqrt([(a - 1) / 2, b / 2]), l = log([p[0] + q[0], p[1] + q[1]]); return [2 * l[0], 2 * l[1]]; };
const asin = viaI(asinh), acos = z => { const s = asin(z); return [Math.PI / 2 - s[0], -s[1]]; }, atan = viaI(atanh);
const of1 = (f, g) => z => f(g(z)), scale = k => z => [z[0] * k, z[1] * k], D = Math.PI / 180;
const FN = {
  sinh, cosh, tanh, tan, log1p, atanh, asinh, acosh, atan, sec: of1(inv, cos), csc: of1(inv, sin), cot: of1(inv, tan), sech: of1(inv, cosh), csch: of1(inv, sinh), coth: of1(inv, tanh),
  asec: of1(acos, inv), acsc: of1(asin, inv), acot: of1(atan, inv), asech: of1(acosh, inv), acsch: of1(asinh, inv), acoth: of1(atanh, inv),
  expm1: ([a, b]) => [Math.expm1(a) * Math.cos(b) - 2 * Math.sin(b / 2) ** 2, Math.exp(a) * Math.sin(b)], sign: z => { const m = Math.hypot(z[0], z[1]); return m ? [z[0] / m, z[1] / m] : [0, 0]; },
  sind: of1(sin, scale(D)), cosd: of1(cos, scale(D)), tand: of1(tan, scale(D)), asind: of1(scale(1 / D), asin), acosd: of1(scale(1 / D), acos), atand: of1(scale(1 / D), atan), deg2rad: scale(D), rad2deg: scale(1 / D),
};
/** real arguments whose answer is complex */
const OUT = { acosh: x => x < 1, atanh: x => Math.abs(x) > 1, acoth: x => Math.abs(x) < 1, asech: x => x < 0 || x > 1, asec: x => Math.abs(x) < 1, acsc: x => Math.abs(x) < 1, log1p: x => x < -1 };

export function installComplex(B) {
  const wrap = (names, f) => { for (const n of names.split(' ')) { const old = B[n]; if (!old) continue; B[n] = (args, nout, ctx) => (args.some(isCx) ? f(args, nout, ctx, old, n) : old(args, nout, ctx)); } };

  for (const [n, f] of Object.entries(FN)) {
    const old = B[n]; if (!old) continue;
    B[n] = (args, nout, ctx) => { const A = args[0]; if (!isM(A) || A.mp || !(isCx(A) || (OUT[n] && A.re.some(OUT[n])))) return old(args, nout, ctx); const R = new Mat(A.r, A.c); R.im = new Float64Array(A.n); for (let k = 0; k < A.n; k++) { const [x, y] = f([A.re[k], A.im ? A.im[k] : 0]); R.re[k] = x; R.im[k] = y; } return dropIm(R); };
  }

  /* ---------- tests and masks: an element counts as nonzero when either part is ---------- */
  const mask = A => new Mat(A.r, A.c, A.re.map((x, k) => +(x !== 0 || (!!A.im && A.im[k] !== 0)))), masked = args => args.map((a, i) => (i === 0 ? mask(a) : a));
  wrap('any all nnz spones', (args, nout, ctx, old) => (isCx(args[0]) ? old(masked(args), nout, ctx) : old(args, nout, ctx)));
  wrap('find', (args, nout, ctx, old) => { const r = old(masked(args), nout, ctx); if (nout < 3) return r; const A = args[0], [i, j] = r, v = new Mat(i.r, i.c); v.im = new Float64Array(i.n); for (let k = 0; k < i.n; k++) { const q = i.re[k] - 1 + (j.re[k] - 1) * A.r; v.re[k] = A.re[q]; v.im[k] = A.im[q]; } return [i, j, dropIm(v)]; });
  wrap('nonzeros', args => { const A = args[0], ix = []; for (let k = 0; k < A.n; k++) if (A.re[k] !== 0 || A.im[k] !== 0) ix.push(k); return cplxMat(ix.length, 1, ix.map(k => A.re[k]), ix.map(k => A.im[k])); });
  const both = join => (args, nout, ctx, old) => { const a = old([rePart(args[0])], 1, ctx), b = old([imPart(args[0])], 1, ctx), x = [].concat(a)[0], y = [].concat(b)[0]; const R = new Mat(x.r, x.c, x.re.map((v, k) => join(v, y.re[k]))); R.logical = true; return R; };
  wrap('isnan isinf', both((a, b) => +(a || b))); wrap('isfinite', both((a, b) => +(a && b)));
  const same = (a, b) => { if (!a || !b || a.type !== b.type) return false; if (a.type === 'num') { if (a.r !== b.r || a.c !== b.c) return false; for (let k = 0; k < a.n; k++) if (a.re[k] !== b.re[k] || (a.im ? a.im[k] : 0) !== (b.im ? b.im[k] : 0)) return false; return true; } return null; };
  for (const n of ['isequal', 'isequaln']) { const old = B[n]; const deep = (a, b) => { if (a && b && a.type === 'cell' && b.type === 'cell') return a.r === b.r && a.c === b.c && a.d.every((x, i) => deep(x, b.d[i])); if (a && b && a.type === 'struct' && b.type === 'struct') return a.f.size === b.f.size && [...a.f].every(([k, v]) => b.f.has(k) && deep(v, b.f.get(k))); if (isCx(a) || isCx(b)) return same(a, b) === true; return [].concat(old([a, b], 1))[0].re[0] !== 0; }; B[n] = args => { if (args.length < 2) throw new MError('Not enough input arguments.'); return bool(args.slice(1).every(b => deep(args[0], b))); }; }
  B.ishermitian = args => { const A = args[0], skew = optStr(args)[0] === 'skew'; if (!isM(A) || A.r !== A.c) return bool(false); const M = L.from(A); if (skew) { const t = M.re; M.re = M.im.map(x => -x); M.im = t; } return bool(L.isHermitian(M)); };
  B.issymmetric = args => { const A = args[0], s = optStr(args)[0] === 'skew' ? -1 : 1; if (!isM(A) || A.r !== A.c) return bool(false); const n = A.r; for (let j = 0; j < n; j++) for (let i = 0; i <= j; i++) { const a = i + j * n, b = j + i * n; if (A.re[a] !== s * A.re[b] || (A.im && A.im[a] !== s * A.im[b])) return bool(false); } return bool(true); };
  const shape = ok => args => { const A = args[0]; if (!isM(A)) return bool(false); const M = mask(A); for (let j = 0; j < A.c; j++) for (let i = 0; i < A.r; i++) if (M.re[i + j * A.r] && !ok(i, j)) return bool(false); return bool(true); };
  B.isdiag = shape((i, j) => i === j); B.istriu = shape((i, j) => i <= j); B.istril = shape((i, j) => i >= j);

  /* ---------- linear functions: the real and imaginary parts separately ---------- */
  const join = (x, y) => { if (!isM(x) || !isM(y)) throw new MError('complex input is not supported here.'); return cplxMat(x.r, x.c, x.re, y.re); };
  const linear = (args, nout, ctx, old, n) => { if (args.slice(1).some(isCx)) throw new MError(`${n}: only the first argument may be complex.`); const a = [].concat(old([rePart(args[0]), ...args.slice(1)], nout, ctx)), b = [].concat(old([imPart(args[0]), ...args.slice(1)], nout, ctx)); return a.map((x, k) => join(x, b[k])); };
  wrap('diff polyder polyint gradient dct idct movmean movsum round mean sum cumsum del2', linear);
  wrap('trapz cumtrapz', (args, nout, ctx, old, n) => { if (args.length === 1 || (args.length > 1 && args[1].n === 1 && args[0].n > 1)) return linear(args, nout, ctx, old, n); if (isCx(args[0])) { if (args[0].n === 1 && !isCx(args[1])) return O.times(args[0], [].concat(old([num(1), args[1], ...args.slice(2)], nout, ctx))[0]); throw new MError(`${n}: the points of integration must be real.`); } const g = f => [].concat(old([args[0], f(args[1]), ...args.slice(2)], nout, ctx))[0]; return join(g(rePart), g(imPart)); });
  const bilinear = (args, nout, ctx, old) => { const [a, b, ...r] = args, g = (x, y) => [].concat(old([x, y, ...r], 1, ctx))[0], p = g(rePart(a), rePart(b)), q = g(imPart(a), imPart(b)), s = g(rePart(a), imPart(b)), t = g(imPart(a), rePart(b)); return cplxMat(p.r, p.c, p.re.map((x, k) => x - q.re[k]), s.re.map((x, k) => x + t.re[k])); };
  wrap('kron cross conv', bilinear);
  wrap('meshgrid ndgrid', (args, nout, ctx, old) => { const a = [].concat(old(args.map(rePart), Math.max(2, nout), ctx)), b = [].concat(old(args.map(imPart), Math.max(2, nout), ctx)); return a.map((x, k) => join(x, b[k])).slice(0, Math.max(1, nout)); });
  wrap('toeplitz', args => { const c = args[0], r = args[1], one = !r, R = r || c, m = c.n, n = R.n, T = new Mat(m, n); T.im = new Float64Array(m * n); const im = (A, k) => (A.im ? A.im[k] : 0); for (let j = 0; j < n; j++) for (let i = 0; i < m; i++) { const k = i + j * m; if (one ? i > j : i >= j) { T.re[k] = c.re[i - j]; T.im[k] = one ? -im(c, i - j) : im(c, i - j); } else { T.re[k] = R.re[j - i]; T.im[k] = im(R, j - i); } } return dropIm(T); });
  wrap('hankel', (args, nout, ctx, old) => { const a = [].concat(old(args.map(rePart), 1, ctx))[0], b = [].concat(old(args.map(imPart), 1, ctx))[0]; return join(a, b); });
  wrap('vander', args => { const v = args[0], n = v.n, R = new Mat(n, n); R.im = new Float64Array(n * n); for (let i = 0; i < n; i++) { let p = [1, 0]; for (let j = n - 1; j >= 0; j--) { R.re[i + j * n] = p[0]; R.im[i + j * n] = p[1]; p = mul(p, [v.re[i], v.im[i]]); } } return R; });
  wrap('sparse', args => { if (args.length > 1) throw new MError('sparse: the triplet form with complex values is not supported; build the matrix and use sparse(A).'); return args[0]; });

  wrap('filter filtfilt', (args, nout, ctx, old, n) => { if (isCx(args[0]) || isCx(args[1])) throw new MError(`${n}: complex filter coefficients are not supported.`); if (nout > 1 || args.length > 3) throw new MError(`${n}: filter states are not supported with complex data.`); const g = f => [].concat(old([args[0], args[1], f(args[2])], 1, ctx))[0]; return join(g(rePart), g(imPart)); });
  wrap('linspace', (args, nout, ctx, old) => { const g = f => [].concat(old([f(args[0]), f(args[1]), ...args.slice(2)], 1, ctx))[0]; return join(g(rePart), g(imPart)); });

  /* ---------- statistics ---------- */
  wrap('var', (args, nout, ctx, old) => O.plus([].concat(old([rePart(args[0]), ...args.slice(1)], 1, ctx))[0], [].concat(old([imPart(args[0]), ...args.slice(1)], 1, ctx))[0]));
  wrap('std', (args, nout, ctx) => { const v = [].concat(B.var(args, 1, ctx))[0]; return new Mat(v.r, v.c, v.re.map(Math.sqrt)); });
  wrap('vecnorm', (args, nout, ctx, old) => old([[].concat(B.abs([args[0]], 1, ctx))[0], ...args.slice(1)], nout, ctx));

  /* ---------- polynomials ---------- */
  const fromRoots = (zr, zi) => { let p = [[1, 0]]; zr.forEach((a, k) => { const z = [a, zi[k]], q = [...p.map(x => x.slice()), [0, 0]]; p.forEach((x, i) => { const [u, v] = mul(x, z); q[i + 1][0] -= u; q[i + 1][1] -= v; }); p = q; }); return p; };
  const oldPoly = B.poly; if (oldPoly) B.poly = (args, nout, ctx) => { const A = args[0]; if (!isCx(A)) return oldPoly(args, nout, ctx); let zr, zi; if (A.r === 1 || A.c === 1) { zr = [...A.re]; zi = [...A.im]; } else { const e = L.ceig(L.from(square(A, 'poly'))); zr = [...e.wr]; zi = [...e.wi]; if (e.hermitian) zi = zi.map(() => 0); } const p = fromRoots(zr, zi), used = new Set(), conj = zr.every((a, k) => { if (used.has(k)) return true; if (zi[k] === 0) return true; const j = zr.findIndex((b, q) => q !== k && !used.has(q) && b === a && zi[q] === -zi[k]); if (j < 0) return false; used.add(k); used.add(j); return true; }); return cplxMat(1, p.length, p.map(x => x[0]), p.map(x => (conj ? 0 : x[1]))); };
  wrap('roots compan', (args, nout, ctx, old, n) => {
    const p = args[0]; let a = 0, b = p.n; const z = k => p.re[k] === 0 && p.im[k] === 0; while (a < b && z(a)) a++; if (n === 'roots') while (b > a && z(b - 1)) b--; const m = b - a - 1, zeros = n === 'roots' ? p.n - b : 0; if (m < 0) return new Mat(0, 0);
    const C = new Mat(m, m); C.im = new Float64Array(m * m); for (let j = 0; j < m; j++) { const [x, y] = L.cdiv(-p.re[a + 1 + j], -p.im[a + 1 + j], p.re[a], p.im[a]); C.re[j * m] = x; C.im[j * m] = y; if (j) C.re[j + (j - 1) * m] = 1; } if (n === 'compan') return dropIm(C);
    const e = m ? L.ceig(L.from(C)) : { wr: [], wi: [] }; return cplxMat(m + zeros, 1, [...e.wr, ...new Array(zeros).fill(0)], [...e.wi, ...new Array(zeros).fill(0)]);
  });

  /* ---------- singular values and what is built on them ---------- */
  const svals = A => [...L.csvd(L.from(A)).s];
  wrap('svd', (args, nout) => {
    const A = args[0], econ = args.length > 1; if (nout < 2) return colVec(svals(A)); const o = econ && !isStr(args[1]) && args[1].re[0] === 0 && A.r < A.c, d = L.csvd(L.from(A), !econ || o), k = Math.min(A.r, A.c);          // svd(A,0) shortens only tall matrices
    return [toMat(d.U), diagMat(d.U.c, d.V.c, [...d.s].slice(0, k)), toMat(d.V)].slice(0, nout);
  });
  wrap('norm', (args, nout, ctx, old) => { const A = args[0], p = args[1]; if (A.r === 1 || A.c === 1 || (p && !(p.n === 1 && !p.char && p.re[0] === 2))) return old(args, nout, ctx); return num(svals(A)[0] || 0); });
  wrap('cond', (args, nout, ctx) => { const A = args[0]; if (args.length < 2 || (!isStr(args[1]) && args[1].re[0] === 2)) { const s = svals(A); return num(s.length ? s[0] / s[s.length - 1] : 0); } const f = X => [].concat(B.norm([X, args[1]], 1, ctx))[0]; return O.times(f(A), f(O.inverse(square(A, 'cond')))); });
  wrap('rank', args => { const s = svals(args[0]), t = args.length > 1 ? scalar(args[1]) : Math.max(args[0].r, args[0].c) * (s[0] || 0) * eps; return num(s.filter(x => x > t).length); });
  const cols = (M, a, b) => { const R = L.cm(M.r, Math.max(0, b - a)); R.re.set(M.re.subarray(a * M.r, b * M.r)); R.im.set(M.im.subarray(a * M.r, b * M.r)); return R; }, tolOf = (A, s) => Math.max(A.r, A.c) * (s[0] || 0) * eps;
  wrap('orth', args => { const A = args[0], d = L.csvd(L.from(A)), r = [...d.s].filter(x => x > tolOf(A, d.s)).length; return toMat(cols(d.U, 0, r)); });
  wrap('null', args => { const A = args[0], d = L.csvd(L.from(A), true), r = [...d.s].filter(x => x > tolOf(A, d.s)).length; return toMat(cols(d.V, r, A.c)); });
  wrap('pinv', args => { const A = args[0], d = L.csvd(L.from(A)), t = args.length > 1 ? scalar(args[1]) : tolOf(A, d.s), r = [...d.s].filter(x => x > t).length, V = cols(d.V, 0, r); for (let j = 0; j < r; j++) for (let i = 0; i < V.r; i++) { V.re[i + j * V.r] /= d.s[j]; V.im[i + j * V.r] /= d.s[j]; } return toMat(L.mul(V, L.herm(cols(d.U, 0, r)))); });
  B.rcond = (args, nout, ctx) => { const A = square(args[0], 'rcond'); if (!A.n) return num(Infinity); const d = [].concat(B.det([A], 1, ctx))[0]; if (d.re[0] === 0 && !(d.im && d.im[0])) return num(0); const one = num(1), f = X => [].concat(B.norm([X, one], 1, ctx))[0].re[0], r = 1 / (f(A) * f(O.inverse(A))); return num(Number.isFinite(r) ? r : 0); };

  /* ---------- factorizations ---------- */
  wrap('qr', (args, nout, ctx, old) => {
    if (nout < 3) return old(args, nout, ctx); const A = args[0], { Q, R, perm } = L.cqrp(L.from(A)), f = optStr(args), econ = f.includes('econ') || (args.length > 1 && !isStr(args[1])), k = econ && A.r > A.c ? A.c : A.r, Rk = L.cm(k, A.c); for (let j = 0; j < A.c; j++) for (let i = 0; i < k; i++) { Rk.re[i + j * k] = R.re[i + j * A.r]; Rk.im[i + j * k] = R.im[i + j * A.r]; }
    const E = econ || f.includes('vector') ? rowVec(perm.map(p => p + 1)) : new Mat(A.c, A.c); if (E.r > 1 || A.c === 1) perm.forEach((p, j) => { E.re[p + j * A.c] = 1; }); return [toMat(cols(Q, 0, k)), toMat(Rk), E];
  });
  wrap('lu', (args, nout) => { const A = args[0], { L: l, U, piv } = L.clu(L.from(A)), n = A.r, P = new Mat(n, n); piv.forEach((p, i) => { P.re[i + p * n] = 1; }); if (nout >= 3) return [toMat(l), toMat(U), optStr(args).includes('vector') ? rowVec(piv.map(p => p + 1)) : P]; if (nout === 2) return [O.mtimes(O.transpose(P), toMat(l)), toMat(U)]; const Y = L.cm(n, A.c), k = l.c; for (let j = 0; j < A.c; j++) for (let i = 0; i < n; i++) { const s = i > j ? l : U, q = i + j * (i > j ? n : k); Y.re[i + j * n] = s.re[q]; Y.im[i + j * n] = s.im[q]; } return toMat(Y); });
  { const old = B.chol; B.chol = (args, nout, ctx) => {
    const lower = optStr(args).includes('lower'), A = square(args[0], 'chol'); if (!isCx(A) && !lower && nout < 2) return old(args, nout, ctx); if (A.mp) throw new MError("chol: 'lower' and the second output are not available with digits(n).");
    const { R, p } = L.cchol(lower ? L.herm(L.from(A)) : L.from(A)); if (p && nout < 2) throw new MError('Matrix must be positive definite.'); const F = toMat(lower ? L.herm(R) : R); return nout >= 2 ? [F, num(p)] : F; }; }
  const oldExpm = B.expm; if (oldExpm) B.expm = (args, nout, ctx) => { const A = square(args[0], 'expm'); if (!isCx(A)) return oldExpm(args, nout, ctx); let nrm = 0; for (let j = 0; j < A.c; j++) { let s = 0; for (let i = 0; i < A.r; i++) s += Math.hypot(A.re[i + j * A.r], A.im[i + j * A.r]); nrm = Math.max(nrm, s); } if (!Number.isFinite(nrm)) throw new MError('expm: the matrix must be finite.'); const k = Math.max(0, Math.ceil(Math.log2(nrm || 1)) + 1), X = O.times(A, num(2 ** -k)), c = [1, 1 / 2, 5 / 44, 1 / 66, 1 / 792, 1 / 15840, 1 / 665280]; let N = O.identity(A.r), M = N, P = N; for (let q = 1; q <= 6; q++) { P = O.mtimes(X, P); N = O.plus(N, O.times(P, num(c[q]))); M = O.plus(M, O.times(P, num((q % 2 ? -1 : 1) * c[q]))); } let E = O.mldivide(M, N); for (let q = 0; q < k; q++) E = O.mtimes(E, E); return E; };
  B.hess = (args, nout) => { const A = square(args[0], 'hess'), { P, H } = L.hess(L.from(A)); return nout >= 2 ? [toMat(P, !isCx(A)), toMat(H, !isCx(A))] : toMat(H, !isCx(A)); };
  B.schur = (args, nout) => { const A = square(args[0], 'schur'), n = A.r; let U, T; if (isCx(A) || optStr(args).includes('complex')) { const S = L.cschur(L.from(A)); U = toMat(S.U); T = toMat(S.T); } else { const S = L.rschur(O.toRows(A)); U = O.fromRowsArr(S.U, n, n); T = O.fromRowsArr(S.T, n, n); } return nout >= 2 ? [U, T] : T; };
  B.rsf2csf = (args, nout) => { const S = L.cschur(L.from(args[1])), U = toMat(L.mul(L.from(args[0]), S.U)); return nout >= 2 ? [U, toMat(S.T)] : U; };
  B.balance = (args, nout) => { const A = square(args[0], 'balance'), { B: M, d } = L.balanced(L.from(A)); return nout >= 2 ? [diagMat(A.r, A.r, [...d]), toMat(M, !isCx(A))] : toMat(M, !isCx(A)); };
  B.planerot = args => { const x = args[0]; if (!isM(x) || x.n !== 2) throw new MError('planerot: give a vector of two elements.'); const a = [x.re[0], x.im ? x.im[0] : 0], b = [x.re[1], x.im ? x.im[1] : 0], r = Math.hypot(...a, ...b); if (!(b[0] || b[1])) return [O.identity(2), x]; return [cplxMat(2, 2, [a[0] / r, -b[0] / r, b[0] / r, a[0] / r], [-a[1] / r, -b[1] / r, -b[1] / r, a[1] / r]), colVec([r, 0])]; };

  /* ---------- eigenvalues and eigenvectors ---------- */
  const order = (wr, wi) => [...wr.keys()].sort((i, j) => wr[i] - wr[j] || wi[i] - wi[j]);
  const pack = (e, ix, nout, vec, realV) => {
    const n = ix.length, V = L.cm(n, n), wr = ix.map(i => e.wr[i]), wi = ix.map(i => e.wi[i]); ix.forEach((k, j) => { V.re.set(e.V.re.subarray(k * n, k * n + n), j * n); V.im.set(e.V.im.subarray(k * n, k * n + n), j * n); }); const lam = cplxMat(n, 1, wr, wi); if (nout < 2) return vec === 'matrix' ? diagMat(n, n, wr, wi) : lam;
    const out = [toMat(V, realV), vec === 'vector' ? lam : diagMat(n, n, wr, wi)]; if (nout >= 3) { let W; if (e.hermitian) W = toMat(V); else { const Z = L.ceig(L.herm(e.A)), used = new Set(); W = L.cm(n, n); wr.forEach((a, j) => { let b = -1, best = Infinity; for (let k = 0; k < n; k++) if (!used.has(k)) { const t = Math.hypot(Z.wr[k] - a, Z.wi[k] + wi[j]); if (t < best) { best = t; b = k; } } used.add(b); W.re.set(Z.V.re.subarray(b * n, b * n + n), j * n); W.im.set(Z.V.im.subarray(b * n, b * n + n), j * n); }); W = toMat(L.unitColumns(W)); } out.push(W); } return out;
  };
  { const old = B.eig; B.eig = (args, nout, ctx) => {
    const A = args[0], f = optStr(args), vec = f.find(x => x === 'vector' || x === 'matrix'); square(A, 'eig'); const n = A.r;
    if (args.length > 1 && !isStr(args[1]) && args[1].type === 'num') { const M = args[1]; if (M.r !== n || M.c !== n) throw new MError('eig: A and B must be square matrices of the same size.'); if (nout >= 3) throw new MError('eig: left eigenvectors of A*v = λ*B*v are not supported.'); return B.eig([O.mldivide(M, A), ...args.slice(2).filter(isStr)], nout, ctx); }
    if (isCx(A)) { const M = L.from(A), e = L.ceig(M); e.A = M; return pack(e, order(e.wr, e.wi), nout, vec, false); }
    let sym = true; for (let i = 0; i < n && sym; i++) for (let j = 0; j < i; j++) { const a = A.re[i + j * n], b = A.re[j + i * n]; if (Math.abs(a - b) > 1e-14 * (Math.abs(a) + Math.abs(b) + 1e-300)) { sym = false; break; } }
    if (nout < 2 || sym) { const r = [].concat(old([A], Math.min(nout, 2), ctx)); if (nout < 2) return vec === 'matrix' ? diagMat(n, n, [...r[0].re], r[0].im ? [...r[0].im] : null) : r[0]; if (vec === 'vector') r[1] = colVec(Array.from({ length: n }, (_, i) => r[1].re[i * (n + 1)])); if (nout >= 3) r.push(r[0]); return r; }
    const e = L.reig(O.toRows(A)); e.A = L.from(A); return pack(e, order(e.wr, e.wi), nout, vec, e.wi.every(x => x === 0));
  }; }
  B.condeig = (args, nout, ctx) => { const [V, , W] = B.eig([args[0]], 3, ctx), n = V.r, s = new Mat(n, 1), v = L.from(V), w = L.from(W); for (let j = 0; j < n; j++) { let x = 0, y = 0; for (let i = 0; i < n; i++) { const a = v.re[i + j * n], b = v.im[i + j * n], c = w.re[i + j * n], d = w.im[i + j * n]; x += c * a + d * b; y += c * b - d * a; } s.re[j] = 1 / Math.hypot(x, y); } return s; };
  { const old = B.eigs; if (old) B.eigs = async (args, nout, ctx) => {
    const A = square(args[0], 'eigs'), n = A.r, sym = isCx(A) ? L.isHermitian(L.from(A), 1e-13) : L.isHermitian(L.from(A), 1e-12); if (sym && !isCx(A)) return old(args, nout, ctx); if (n > 400) throw new MError('eigs: nonsymmetric and complex matrices are solved densely here, up to order 400.');
    const k = args.length > 1 && !isStr(args[1]) ? Math.min(n, scalar(args[1])) : Math.min(6, n), s = args[2], [V, D] = B.eig([A, strMat('vector')], 2, ctx), im = i => (D.im ? D.im[i] : 0), w = s === undefined ? 'largestabs' : isStr(s) ? toStr(s).toLowerCase() : null, sh = w === null ? [s.re[0], s.im ? s.im[0] : 0] : [0, 0];
    const key = w === null || w === 'sm' || w === 'smallestabs' ? i => Math.hypot(D.re[i] - sh[0], im(i) - sh[1]) : w === 'lr' || w === 'la' || w === 'largestreal' ? i => -D.re[i] : w === 'sr' || w === 'sa' || w === 'smallestreal' ? i => D.re[i] : w === 'li' || w === 'largestimag' ? i => -Math.abs(im(i)) : i => -Math.hypot(D.re[i], im(i)), ix = [...Array(n).keys()].sort((a, b) => key(a) - key(b) || im(b) - im(a)).slice(0, k), wr = ix.map(i => D.re[i]), wi = ix.map(im); if (nout < 2) return cplxMat(k, 1, wr, wi);
    const R = L.cm(n, k), v = L.from(V); ix.forEach((q, j) => { R.re.set(v.re.subarray(q * n, q * n + n), j * n); R.im.set(v.im.subarray(q * n, q * n + n), j * n); }); return [toMat(R), diagMat(k, k, wr, wi)];
  }; }
  const strMat = s => { const m = new Mat(1, s.length, Float64Array.from([...s], c => c.charCodeAt(0))); m.char = true; return m; };

  /* ---------- functions of a matrix ---------- */
  B.sqrtm = (args, nout, ctx) => { const A = square(args[0], 'sqrtm'), R = L.csqrtm(L.from(A)); if (R.singular && ctx) ctx.warn('Matrix is singular and may not have a square root.'); return tidy(R, !isCx(A)); };
  B.logm = (args, nout, ctx) => { const A = square(args[0], 'logm'), R = L.clogm(L.from(A)); if (R.singular) throw new MError('logm: the matrix is singular and has no logarithm.'); void ctx; return tidy(R, !isCx(A)); };
  /** A^p for a non-integer or complex p, and a^A */
  O.setMatrixPower((A, p) => {
    const real = !isCx(A) && !isCx(p);
    if (A.r === p.r && A.c === p.c) return null;
    if (p.n === 1) { const z = [p.re[0], p.im ? p.im[0] : 0], M = L.from(A); if (z[0] === 0.5 && !z[1]) return tidy(L.csqrtm(M), real); const e = L.ceig(M), s = [...L.csvd(e.V).s]; if (s[s.length - 1] > 1e-7 * s[0]) { const n = A.r, D = L.cm(n, n); for (let i = 0; i < n; i++) { const m = Math.hypot(e.wr[i], e.wi[i]); if (!m) { if (z[0] <= 0) D.re[i * (n + 1)] = Infinity; continue; } const [a, b] = mul([Math.log(m), Math.atan2(e.wi[i], e.wr[i])], z); D.re[i * (n + 1)] = Math.exp(a) * Math.cos(b); D.im[i * (n + 1)] = Math.exp(a) * Math.sin(b); } const V = toMat(e.V); return tidy(L.from(O.mrdivide(O.mtimes(V, toMat(D)), V)), real); } const G = L.clogm(M); if (G.singular) throw new MError('This power of a singular matrix is not defined.'); return tidy(L.from([].concat(B.expm([O.times(toMat(G), p)], 1))[0]), real); }
    if (A.n === 1) { const [a, b] = log([A.re[0], A.im ? A.im[0] : 0]); return tidy(L.from([].concat(B.expm([O.times(p, cplxMat(1, 1, [a], [b]))], 1))[0]), real && A.re[0] > 0); } return null;
  });

  /* ---------- piecewise polynomials ---------- */
  const pp = (b, C, k) => new Struct(new Map([['form', strMat('pp')], ['breaks', rowVec(b)], ['coefs', C], ['pieces', num(C.r)], ['order', num(k)], ['dim', num(1)]]));
  B.mkpp = args => { const b = [...args[0].re], n = b.length - 1, c = args[1]; if (n < 1 || c.n % n) throw new MError('mkpp: the number of coefficients must be a multiple of the number of pieces.'); const C = new Mat(n, c.n / n, Float64Array.from(c.re)); if (c.r !== n && c.r === 1) for (let i = 0; i < n; i++) for (let j = 0; j < C.c; j++) C.re[i + j * n] = c.re[i + j * n]; return pp(b, C, C.c); };
  B.unmkpp = (args, nout) => ['breaks', 'coefs', 'pieces', 'order', 'dim'].map(k => args[0].f.get(k)).slice(0, Math.max(1, nout));
  B.ppval = args => { let [p, x] = args; if (x && x.type === 'struct') [p, x] = [x, p]; if (!p || p.type !== 'struct' || !p.f.has('breaks')) throw new MError('ppval: the first argument must be a piecewise polynomial from spline, pchip or mkpp.'); const b = p.f.get('breaks').re, C = p.f.get('coefs'), n = C.r, k = C.c, R = new Mat(x.r, x.c); for (let q = 0; q < x.n; q++) { const t = x.re[q]; if (Number.isNaN(t)) { R.re[q] = NaN; continue; } let lo = 0, hi = n - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (b[m] <= t) lo = m; else hi = m - 1; } let v = 0; for (let j = 0; j < k; j++) v = v * (t - b[lo]) + C.re[lo + j * n]; R.re[q] = v; } return R; };
  /** the cubic pieces of an interpolant given by a function that evaluates it: exact, since each piece is a cubic */
  const ppFrom = n => { const old = B[n]; B[n] = (a, nout, ctx) => { if (a.some(isCx)) throw new MError(`${n}: complex data are not supported.`); if (a.length > 2) return old(a, nout, ctx); if (a.length < 2) throw new MError('Not enough input arguments.'); const x = [...a[0].re], m = x.length, pts = []; for (let i = 0; i < m - 1; i++) for (const t of [0, 1 / 3, 2 / 3, 1]) pts.push(i === m - 2 || t < 1 ? x[i] + t * (x[i + 1] - x[i]) : x[i + 1]); const y = [].concat(old([a[0], a[1], rowVec(pts)], 1, ctx))[0].re, C = new Mat(m - 1, 4); for (let i = 0; i < m - 1; i++) { const h = x[i + 1] - x[i], [f0, f1, f2, f3] = y.subarray(4 * i, 4 * i + 4); C.re[i] = 4.5 * (f3 - 3 * f2 + 3 * f1 - f0) / h ** 3; C.re[i + (m - 1)] = 4.5 * (2 * f0 - 5 * f1 + 4 * f2 - f3) / h ** 2; C.re[i + 2 * (m - 1)] = (-11 * f0 + 18 * f1 - 9 * f2 + 2 * f3) / (2 * h); C.re[i + 3 * (m - 1)] = f0; } return pp(x, C, 4); }; };
  ppFrom('spline'); ppFrom('pchip');

  /* ---------- the rest: say so rather than use the real part ---------- */
  for (const n of 'erf erfc erfinv erfcinv gamma gammaln factorial besselj ellipke normcdf norminv normpdf mod rem gcd lcm atan2 hypot max min median mode histc histcounts histogram prctile quantile unique union intersect setdiff ismember interp1 polyfit smoothdata movmedian isprime nchoosek logspace gmres bicgstab pcg ichol delsq pdist2 deconv freqz logical xor nextpow2 linprog'.split(' ')) { const old = B[n]; if (old) B[n] = (args, nout, ctx) => { if (args.some(isCx)) { if (n === 'max' || n === 'min') { if (args.length === 1 || args[1].n === 0) return old(args, nout, ctx); } throw new MError(`${n}: complex input is not supported.`); } return old(args, nout, ctx); }; }
}
