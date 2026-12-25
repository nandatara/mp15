// Phase 11h: functions for problem set 3 (optimization & stochastic methods).
// dct/idct (orthonormal type II/III, MATLAB's convention), rms, pdist2, exprnd, prctile/quantile,
// optimoptions, and linprog (dense two-phase simplex with Bland's rule).
// installOptim(B) adds them to the built-in table.
import { Mat, Struct, MError, num, str, rowVec, colVec, isStr, toStr } from './value.js';

const N = (v, name) => { if (!v || v.type !== 'num') throw new MError(`${name}: expected a numeric argument.`); return v; };
const S = (v, name) => { const x = N(v, name); if (!x.n) throw new MError(`${name}: expected a value.`); return x.re[0]; };
const isStruct = v => v && v.type === 'struct';

/** apply f to each column (a vector counts as one column); f maps a Float64Array to an array */
function byColumns(A, f, dim) {
  const vec = A.r === 1 || A.c === 1;
  if (dim === 2 || (!dim && A.r === 1)) {                       // along rows
    const R = []; for (let i = 0; i < A.r; i++) { const x = new Float64Array(A.c); for (let j = 0; j < A.c; j++) x[j] = A.re[i + j * A.r]; R.push(f(x)); }
    const m = R[0].length, M = new Mat(A.r, m); R.forEach((row, i) => row.forEach((v, j) => { M.re[i + j * A.r] = v; })); return M;
  }
  const cols = []; for (let j = 0; j < A.c; j++) cols.push(f(A.re.slice(j * A.r, (j + 1) * A.r)));
  const m = cols[0] ? cols[0].length : 0, M = new Mat(m, A.c); cols.forEach((c, j) => M.re.set(c, j * m));
  return vec && A.r === 1 ? Object.assign(new Mat(1, m), { re: M.re }) : M;
}

function dct1(x, n) {
  const N0 = n || x.length, y = new Float64Array(N0), xx = new Float64Array(N0); xx.set(x.subarray(0, Math.min(N0, x.length)));
  for (let k = 0; k < N0; k++) { let s = 0; for (let i = 0; i < N0; i++) s += xx[i] * Math.cos(Math.PI * (2 * i + 1) * k / (2 * N0)); y[k] = s * (k ? Math.sqrt(2 / N0) : Math.sqrt(1 / N0)); }
  return y;
}
function idct1(y, n) {
  const N0 = n || y.length, x = new Float64Array(N0), yy = new Float64Array(N0); yy.set(y.subarray(0, Math.min(N0, y.length)));
  for (let i = 0; i < N0; i++) { let s = 0; for (let k = 0; k < N0; k++) s += yy[k] * (k ? Math.sqrt(2 / N0) : Math.sqrt(1 / N0)) * Math.cos(Math.PI * (2 * i + 1) * k / (2 * N0)); x[i] = s; }
  return x;
}

/** MATLAB's prctile: sorted values sit at percentiles 100(i-0.5)/n, linear interpolation, clamped at the ends */
function pct(xs, p) {
  const s = Array.from(xs).filter(v => !Number.isNaN(v)).sort((a, b) => a - b), n = s.length;
  if (!n) return NaN;
  const r = p / 100 * n + 0.5;                                    // position in 1-based sorted order
  if (r <= 1) return s[0]; if (r >= n) return s[n - 1];
  const i = Math.floor(r), t = r - i; return s[i - 1] + t * (s[i] - s[i - 1]);
}

/* ---------- linear programming: min c'x, A x <= b, Aeq x = beq, lb <= x <= ub ---------- */
function simplexLP(c, A, b, Aeq, beq, lb, ub) {
  const n = c.length;
  // variables: x_j = lb_j + y_j (lb finite), or x_j = y_j+ - y_j- (lb = -Inf, free); ub finite adds a row y_j <= ub_j - lb_j
  const cols = [];                                                  // each: { j, sign, shift }
  for (let j = 0; j < n; j++) {
    if (Number.isFinite(lb[j])) cols.push({ j, sign: 1 });
    else if (Number.isFinite(ub[j])) cols.push({ j, sign: -1 });     // x = ub - y
    else { cols.push({ j, sign: 1 }); cols.push({ j, sign: -1 }); }
  }
  const shift = j => (Number.isFinite(lb[j]) ? lb[j] : Number.isFinite(ub[j]) ? ub[j] : 0);
  const rowsLE = [], rowsEQ = [];
  const mkRow = (a, rhs) => { const r = cols.map(cl => a[cl.j] * cl.sign); let s = rhs; for (let j = 0; j < n; j++) s -= a[j] * shift(j); return { r, rhs: s }; };
  A.forEach((a, i) => rowsLE.push(mkRow(a, b[i])));
  Aeq.forEach((a, i) => rowsEQ.push(mkRow(a, beq[i])));
  cols.forEach((cl, k) => { if (cl.sign === 1 && Number.isFinite(lb[cl.j]) && Number.isFinite(ub[cl.j])) { const r = cols.map((_, q) => (q === k ? 1 : 0)); rowsLE.push({ r, rhs: ub[cl.j] - lb[cl.j] }); } });
  const nv = cols.length, m = rowsLE.length + rowsEQ.length, nS = rowsLE.length;
  // tableau columns: y (nv), slacks (nS), artificials (m); rows made to have rhs >= 0
  const W = nv + nS + m, T = [], basis = [];
  [...rowsLE, ...rowsEQ].forEach((row, i) => {
    const t = new Float64Array(W + 1); row.r.forEach((v, k) => { t[k] = v; }); if (i < nS) t[nv + i] = 1; t[W] = row.rhs;
    if (t[W] < 0) for (let k = 0; k <= W; k++) t[k] = -t[k];
    t[nv + nS + i] = 1; T.push(t); basis.push(nv + nS + i);
  });
  const cost = new Float64Array(W); cols.forEach((cl, k) => { cost[k] = c[cl.j] * cl.sign; });
  const pivot = (pr, pc) => { const p = T[pr][pc]; for (let k = 0; k <= W; k++) T[pr][k] /= p; for (let i = 0; i < m; i++) if (i !== pr && T[i][pc]) { const f = T[i][pc]; for (let k = 0; k <= W; k++) T[i][k] -= f * T[pr][k]; } basis[pr] = pc; };
  const eps = 1e-9; let iters = 0;
  const run = (obj, allowed) => {                                    // minimize obj·z over the current tableau
    let bland = false, degenerate = 0;
    for (let guard = 0; guard < 50 * (W + m + 10); guard++) {
      iters++;
      // entering column: Dantzig's rule (most negative reduced cost), switching to Bland's rule after a run of
      // degenerate pivots so that the method cannot cycle
      let pc = -1, most = -eps;
      const inBasis = new Uint8Array(W); for (const k of basis) inBasis[k] = 1;
      for (let k = 0; k < W; k++) {
        if (!allowed(k) || inBasis[k]) continue;
        let red = obj[k]; for (let i = 0; i < m; i++) red -= obj[basis[i]] * T[i][k];
        if (bland ? red < -eps : red < most) { pc = k; most = red; if (bland) break; }
      }
      if (pc < 0) return 'optimal';
      let pr = -1, best = Infinity;
      for (let i = 0; i < m; i++) if (T[i][pc] > eps) { const q = T[i][W] / T[i][pc]; if (q < best - 1e-12 || (Math.abs(q - best) <= 1e-12 && basis[i] < basis[pr])) { best = q; pr = i; } }
      if (pr < 0) return 'unbounded';
      if (best < 1e-12) { if (++degenerate > 50) bland = true; } else { degenerate = 0; bland = false; }
      pivot(pr, pc);
    }
    return 'maxiter';
  };
  const art = new Float64Array(W); for (let k = nv + nS; k < W; k++) art[k] = 1;
  run(art, () => true);
  let infeas = 0; for (let i = 0; i < m; i++) if (basis[i] >= nv + nS) infeas += T[i][W];
  if (infeas > 1e-7 * (1 + Math.max(...T.map(t => Math.abs(t[W])), 0))) return { flag: -2, iters };
  for (let i = 0; i < m; i++) if (basis[i] >= nv + nS) { for (let k = 0; k < nv + nS; k++) if (Math.abs(T[i][k]) > eps) { pivot(i, k); break; } }   // drive artificials out
  const st = run(cost, k => k < nv + nS);
  if (st === 'unbounded') return { flag: -3, iters };
  const y = new Float64Array(W); for (let i = 0; i < m; i++) y[basis[i]] = T[i][W];
  const x = new Float64Array(n); for (let j = 0; j < n; j++) x[j] = shift(j);
  cols.forEach((cl, k) => { x[cl.j] += cl.sign * y[k]; });
  return { flag: st === 'optimal' ? 1 : 0, x, iters };
}

export function installOptim(B) {
  B.dct = args => { const A = N(args[0], 'dct'), n = args.length > 1 && args[1].n ? S(args[1], 'dct') : 0; return byColumns(A, x => dct1(x, n)); };
  B.idct = args => { const A = N(args[0], 'idct'), n = args.length > 1 && args[1].n ? S(args[1], 'idct') : 0; return byColumns(A, x => idct1(x, n)); };

  B.rms = args => {
    const A = N(args[0], 'rms'), all = args.some(a => isStr(a) && toStr(a).toLowerCase() === 'all');
    const f = x => { let s = 0; for (let k = 0; k < x.length; k++) s += x[k] * x[k]; return [Math.sqrt(s / x.length)]; };
    if (A.im) { const R = new Mat(A.r, A.c); for (let k = 0; k < A.n; k++) R.re[k] = Math.hypot(A.re[k], A.im[k]); return B.rms([R, ...args.slice(1)]); }
    if (all) return num(f(A.re)[0]);
    const dim = args.length > 1 && !isStr(args[1]) ? S(args[1], 'rms') : 0;
    return byColumns(A, f, dim || (A.r === 1 ? 2 : 1));
  };

  B.pdist2 = args => {
    const X = N(args[0], 'pdist2'), Y = N(args[1], 'pdist2'), metric = args.length > 2 && isStr(args[2]) ? toStr(args[2]).toLowerCase() : 'euclidean';
    if (X.c !== Y.c) throw new MError('pdist2: X and Y must have the same number of columns.');
    const d = X.c, R = new Mat(X.r, Y.r);
    for (let i = 0; i < X.r; i++) for (let j = 0; j < Y.r; j++) {
      let s = 0, xx = 0, yy = 0;
      for (let k = 0; k < d; k++) {
        const a = X.re[i + k * X.r], b = Y.re[j + k * Y.r], t = a - b;
        if (metric === 'cityblock') s += Math.abs(t); else if (metric === 'chebychev' || metric === 'chebyshev') s = Math.max(s, Math.abs(t));
        else if (metric === 'cosine') { s += a * b; xx += a * a; yy += b * b; } else s += t * t;
      }
      R.re[i + j * X.r] = metric === 'euclidean' ? Math.sqrt(s) : metric === 'cosine' ? 1 - s / Math.sqrt(xx * yy) : s;
    }
    return R;
  };

  B.exprnd = args => {
    const mu = N(args[0], 'exprnd'), dims = args.length > 1 ? args.slice(1) : [num(mu.r), num(mu.c)];
    const U = B.rand(dims);
    if (mu.n > 1 && (mu.r !== U.r || mu.c !== U.c)) throw new MError('exprnd: size mismatch.');
    for (let k = 0; k < U.n; k++) U.re[k] = -(mu.n > 1 ? mu.re[k] : mu.re[0]) * Math.log(1 - U.re[k]);
    return U;
  };

  const pctFn = scale => args => {
    const X = N(args[0], 'prctile'), P = N(args[1], 'prctile');
    const ps = Array.from(P.re, v => v * scale);
    if (X.r === 1 || X.c === 1) { const out = ps.map(p => pct(X.re, p)); return P.r === 1 && P.c >= 1 ? (X.r === 1 || P.c > 1 ? rowVec(out) : colVec(out)) : colVec(out); }
    const R = new Mat(ps.length, X.c);
    for (let j = 0; j < X.c; j++) { const col = X.re.slice(j * X.r, (j + 1) * X.r); ps.forEach((p, i) => { R.re[i + j * ps.length] = pct(col, p); }); }
    return R;
  };
  B.prctile = pctFn(1);
  B.quantile = pctFn(100);

  B.optimoptions = args => {
    const s = new Struct(); let k = 0;
    if (args.length && isStr(args[0])) { s.f.set('SolverName', args[0]); k = 1; }
    else if (args.length && isStruct(args[0])) { for (const [a, v] of args[0].f) s.f.set(a, v); k = 1; }
    for (; k + 1 < args.length; k += 2) s.f.set(toStr(args[k]), args[k + 1]);
    return s;
  };

  B.linprog = (args, nout, ctx) => {
    let opts = null;
    if (args.length && isStruct(args[args.length - 1])) opts = args[args.length - 1];
    const vec = (k, n) => (args.length > k && args[k].type === 'num' && args[k].n ? Array.from(args[k].re) : n === undefined ? [] : new Array(n).fill(NaN));
    const mat = k => { if (!(args.length > k) || args[k].type !== 'num' || !args[k].n) return []; const M = args[k], rows = []; for (let i = 0; i < M.r; i++) { const r = []; for (let j = 0; j < M.c; j++) r.push(M.re[i + j * M.r]); rows.push(r); } return rows; };
    const c = Array.from(N(args[0], 'linprog').re), n = c.length;
    const A = mat(1), b = vec(2), Aeq = mat(3), beq = vec(4);
    let lb = vec(5, n), ub = vec(6, n);
    lb = lb.map(v => (Number.isNaN(v) ? -Infinity : v)); ub = ub.map(v => (Number.isNaN(v) ? Infinity : v));
    while (lb.length < n) lb.push(-Infinity); while (ub.length < n) ub.push(Infinity);
    if (A.length !== b.length || Aeq.length !== beq.length) throw new MError('linprog: the constraint matrices and right-hand sides do not agree.');
    const res = simplexLP(c, A, b, Aeq, beq, lb, ub);
    let display = 'final'; if (opts) for (const [k, v] of opts.f) if (k.toLowerCase() === 'display' && isStr(v)) display = toStr(v).toLowerCase();
    const msg = res.flag === 1 ? 'Optimal solution found.' : res.flag === -2 ? 'No feasible point found.' : res.flag === -3 ? 'Problem is unbounded.' : 'Solver stopped prematurely.';
    if (display !== 'off' && display !== 'none' && ctx) ctx.out(`\n${msg}\n\n`);
    const x = res.x ? colVec(Array.from(res.x)) : new Mat(0, 0);
    const fval = res.x ? num(c.reduce((s, v, j) => s + v * res.x[j], 0)) : new Mat(0, 0);
    const out = new Struct(); out.f.set('iterations', num(res.iters)); out.f.set('algorithm', str('dual-simplex')); out.f.set('message', str(msg));
    return nout > 1 ? [x, fval, num(res.flag), out].slice(0, Math.max(nout, 1)) : x;
  };
}
