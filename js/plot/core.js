// Plotting logic without the DOM: fast double-precision functions from expressions, sampling with
// breaks at poles, axis ticks, and the numerics shown on the graph (Newton iterates, quadrature nodes,
// least-squares fits). Values on the screen are doubles; the trace computes exact values at P digits.
import { D } from '../core/precision.js';
import { S } from '../core/state.js';
import { FN } from '../symbolic/functions.js';
import { callFn } from '../programming/runner.js';

/* ---------- expression → JS function of named variables ---------- */
const MATH = {
  sin: Math.sin, cos: Math.cos, tan: Math.tan, asin: Math.asin, acos: Math.acos, atan: Math.atan,
  sinh: Math.sinh, cosh: Math.cosh, tanh: Math.tanh, asinh: Math.asinh, acosh: Math.acosh, atanh: Math.atanh,
  ln: Math.log, log: Math.log10, log2: Math.log2, abs: Math.abs, sign: Math.sign,
};
/** Special functions in doubles, via the multiprecision code at 20 digits. */
function slow(f) {
  return (...a) => {
    const old = D.precision; D.set({ precision: 20 });
    try { return Number(FN[f].ev(...a.map(v => new D(v)))); } catch (e) { return NaN; } finally { D.set({ precision: old }); }
  };
}
/** Compile an expression tree into (env) => number; uses .slow if any special function appears. */
export function compileJS(x) {
  let isSlow = false;
  const go = y => {
    switch (y.k) {
      case 'num': { const v = Number(y.q.n) / Number(y.q.d); return () => v; }
      case 'sym':
        if (y.name === 'pi') return () => Math.PI;
        if (y.name === 'e') return () => Math.E;
        if (y.name === 'i') return () => NaN;
        return env => (env[y.name] === undefined ? NaN : env[y.name]);
      case 'add': { const fs = y.a.map(go); return env => { let s = 0; for (const f of fs) s += f(env); return s; }; }
      case 'mul': { const fs = y.a.map(go); return env => { let s = 1; for (const f of fs) s *= f(env); return s; }; }
      case 'pow': {
        const b = go(y.b), e = go(y.e);
        if (y.b.k === 'sym' && y.b.name === 'e') return env => Math.exp(e(env));
        if (y.e.k === 'num' && !y.e.q.isInt() && y.e.q.d % 2n === 1n) {        // odd root of a negative is real
          const p = Number(y.e.q.n) / Number(y.e.q.d), odd = y.e.q.n % 2n !== 0n;
          return env => { const v = b(env); return v < 0 ? (odd ? -1 : 1) * Math.pow(-v, p) : Math.pow(v, p); };
        }
        return env => Math.pow(b(env), e(env));
      }
      case 'fn': {
        const as = y.a.map(go);
        let f = MATH[y.f];
        if (!f) { if (!FN[y.f]) return () => NaN; f = slow(y.f); isSlow = true; }
        return env => f(...as.map(a => a(env)));
      }
    }
    return () => NaN;
  };
  const g = go(x);
  const fn = env => { const v = g(env); return Number.isFinite(v) ? v : NaN; };
  fn.slow = isSlow;
  return fn;
}
/** A program label as a function of x (doubles in, doubles out). */
export function programFn(lab) {
  const f = x => { try { return Number(callFn(lab, new D(x))); } catch (e) { return NaN; } };
  f.slow = true;
  return f;
}

/* ---------- sampling ---------- */
/** Sample y = f(x) on [a, b]: arrays of segments [[x, y], …], split where f is undefined or jumps through the window. */
export function sampleFx(f, a, b, n, view) {
  const segs = []; let cur = [], prev = null;
  const H = view ? view.y1 - view.y0 : Infinity;
  for (let i = 0; i <= n; i++) {
    const x = a + (b - a) * i / n, y = f(x);
    if (!Number.isFinite(y)) { if (cur.length > 1) segs.push(cur); cur = []; prev = null; continue; }
    if (prev && view) {
      const jump = Math.abs(y - prev[1]) > 4 * H;
      const across = (prev[1] > view.y1 && y < view.y0) || (prev[1] < view.y0 && y > view.y1);
      if (jump && across) { if (cur.length > 1) segs.push(cur); cur = []; }
    }
    cur.push([x, y]); prev = [x, y];
  }
  if (cur.length > 1) segs.push(cur);
  return segs;
}
/** Sample a parametric curve (x(t), y(t)) on [t0, t1]. */
export function sampleParam(fx, fy, t0, t1, n) {
  const segs = []; let cur = [];
  for (let i = 0; i <= n; i++) {
    const t = t0 + (t1 - t0) * i / n, x = fx(t), y = fy(t);
    if (!Number.isFinite(x) || !Number.isFinite(y)) { if (cur.length > 1) segs.push(cur); cur = []; continue; }
    cur.push([x, y]);
  }
  if (cur.length > 1) segs.push(cur);
  return segs;
}
/** A y-range that shows the curves: robust to poles (ignores the extreme 2 % at each end). */
export function autoRange(segs) {
  const ys = segs.flat().map(p => p[1]).filter(Number.isFinite).sort((p, q) => p - q);
  if (!ys.length) return [-1, 1];
  const lo = ys[Math.floor(ys.length * 0.02)], hi = ys[Math.ceil(ys.length * 0.98) - 1];
  let span = hi - lo; if (!(span > 1e-12 * Math.max(1, Math.abs(hi)))) span = Math.max(1, Math.abs(hi));
  return [lo - 0.08 * span, hi + 0.08 * span];
}

/* ---------- axes ---------- */
/** Nice tick values (1, 2, 5 × 10ᵏ) covering [a, b] with about `count` ticks. */
export function ticks(a, b, count = 8) {
  const span = b - a; if (!(span > 0)) return [a];
  const raw = span / count, p = Math.pow(10, Math.floor(Math.log10(raw))), m = raw / p;
  const step = (m < 1.5 ? 1 : m < 3.5 ? 2 : m < 7.5 ? 5 : 10) * p;
  const out = [];
  for (let v = Math.ceil(a / step) * step; v <= b + step * 1e-9; v += step) out.push(Math.abs(v) < step * 1e-9 ? 0 : v);
  return out;
}
/** Tick label without float noise. */
export function tickLabel(v, step) {
  const dec = Math.max(0, -Math.floor(Math.log10(step) + 1e-9));
  const s = Math.abs(v) >= 1e6 || (v !== 0 && Math.abs(v) < 1e-4) ? v.toExponential(1) : v.toFixed(dec);
  return s.replace('-', '−');
}

/* ---------- numerics on the graph ---------- */
/** Newton iterates from x₀: [{ x, y, next }]. */
export function newtonPath(f, df, x0, steps) {
  const out = []; let x = x0;
  for (let k = 0; k < steps; k++) {
    const y = f(x), d = df(x);
    if (!Number.isFinite(y) || !Number.isFinite(d) || d === 0) break;
    const next = x - y / d;
    out.push({ x, y, next });
    if (Math.abs(next - x) <= 1e-15 * Math.max(1, Math.abs(x))) break;
    x = next;
  }
  return out;
}
/** Gauss–Legendre nodes and weights on [−1, 1] (Newton on Pₙ, double precision). */
export function gaussNodes(n) {
  const xs = [], ws = [];
  for (let i = 1; i <= n; i++) {
    let x = Math.cos(Math.PI * (i - 0.25) / (n + 0.5)), dp = 1;
    for (let it = 0; it < 100; it++) {
      let p0 = 1, p1 = x;
      for (let k = 2; k <= n; k++) [p0, p1] = [p1, ((2 * k - 1) * x * p1 - (k - 1) * p0) / k];
      dp = n * (x * p1 - p0) / (x * x - 1);
      const dx = p1 / dp; x -= dx;
      if (Math.abs(dx) < 1e-16) break;
    }
    xs.push(x); ws.push(2 / ((1 - x * x) * dp * dp));
  }
  return { xs, ws };
}
/** A quadrature rule on [a, b]: { value, nodes: [[x, y]], pieces } for drawing. */
export function quadRule(f, a, b, n, rule) {
  if (rule === 'gauss') {
    const { xs, ws } = gaussNodes(n), h = (b - a) / 2, m = (a + b) / 2;
    const nodes = xs.map(t => [m + h * t, f(m + h * t)]);
    return { value: h * ws.reduce((s, w, i) => s + w * nodes[i][1], 0), nodes, pieces: 'curve' };
  }
  if (rule === 'simpson' && n % 2) n++;
  const h = (b - a) / n, nodes = Array.from({ length: n + 1 }, (_, i) => [a + i * h, f(a + i * h)]);
  let value;
  if (rule === 'simpson') value = h / 3 * nodes.reduce((s, [, y], i) => s + y * (i === 0 || i === n ? 1 : i % 2 ? 4 : 2), 0);
  else value = h * nodes.reduce((s, [, y], i) => s + y * (i === 0 || i === n ? 0.5 : 1), 0);
  return { value, nodes, pieces: rule };
}
/** The Σ+ points as doubles, sorted by x. */
export const dataPoints = () => S.data.map(([x, y]) => [Number(x), Number(y)]).sort((p, q) => p[0] - q[0]);
/** Least-squares polynomial of degree d through points (Householder QR on the Vandermonde matrix): coefficients, lowest first. */
export function lsq(points, d) {
  const m = points.length, n = d + 1; if (m < n) return null;
  const A = points.map(([x]) => Array.from({ length: n }, (_, j) => x ** j)), y = points.map(p => p[1]);
  for (let k = 0; k < n; k++) {
    let norm = 0; for (let i = k; i < m; i++) norm += A[i][k] ** 2; norm = Math.sqrt(norm);
    if (norm === 0) return null;
    const alpha = A[k][k] > 0 ? -norm : norm, v = A.map((r, i) => (i < k ? 0 : r[k])); v[k] -= alpha;
    const vv = v.reduce((s, t) => s + t * t, 0); if (vv === 0) continue;
    for (let j = k; j < n; j++) { const s = 2 * v.reduce((acc, t, i) => acc + t * A[i][j], 0) / vv; for (let i = k; i < m; i++) A[i][j] -= s * v[i]; }
    const s = 2 * v.reduce((acc, t, i) => acc + t * y[i], 0) / vv; for (let i = k; i < m; i++) y[i] -= s * v[i];
  }
  const c = Array(n).fill(0);
  for (let i = n - 1; i >= 0; i--) { let s = y[i]; for (let j = i + 1; j < n; j++) s -= A[i][j] * c[j]; c[i] = s / A[i][i]; }
  return c;
}
/** Polynomial through the points (Newton divided differences) as a function. */
export function interpFn(points) {
  const xs = points.map(p => p[0]), c = points.map(p => p[1]), n = xs.length;
  for (let j = 1; j < n; j++) for (let i = n - 1; i >= j; i--) c[i] = (c[i] - c[i - 1]) / (xs[i] - xs[i - j]);
  return x => { let v = c[n - 1]; for (let i = n - 2; i >= 0; i--) v = v * (x - xs[i]) + c[i]; return v; };
}
/** Natural cubic spline through the points as a function. */
export function splineFn(points) {
  const n = points.length, xs = points.map(p => p[0]), ys = points.map(p => p[1]);
  if (n < 2) return () => NaN;
  const h = xs.slice(1).map((x, i) => x - xs[i]), m = Array(n).fill(0);
  if (n > 2) {
    const a = [], b = [], c = [], d = [];
    for (let i = 1; i < n - 1; i++) { a.push(h[i - 1]); b.push(2 * (h[i - 1] + h[i])); c.push(h[i]); d.push(6 * ((ys[i + 1] - ys[i]) / h[i] - (ys[i] - ys[i - 1]) / h[i - 1])); }
    for (let i = 1; i < b.length; i++) { const w = a[i] / b[i - 1]; b[i] -= w * c[i - 1]; d[i] -= w * d[i - 1]; }
    const sol = Array(b.length); for (let i = b.length - 1; i >= 0; i--) sol[i] = (d[i] - (i + 1 < b.length ? c[i] * sol[i + 1] : 0)) / b[i];
    sol.forEach((v, i) => { m[i + 1] = v; });
  }
  return x => {
    let i = 0; while (i < n - 2 && x > xs[i + 1]) i++;
    const t = x - xs[i], u = xs[i + 1] - x, hi = h[i];
    return m[i] * u ** 3 / (6 * hi) + m[i + 1] * t ** 3 / (6 * hi) + (ys[i] / hi - m[i] * hi / 6) * u + (ys[i + 1] / hi - m[i + 1] * hi / 6) * t;
  };
}
