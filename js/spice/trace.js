// Results and the expressions drawn from them, in the manner of Probe:
//   V(out)  V(a,b)  V(R1)  VBE(Q1)  I(R1)  IC(Q1)  W(R1)  DB(V(out))  VDB(out)  VP(out)  V(out)*I(R1)  AVG(…) RMS(…) D(…) S(…)
import { parseExpr, SpiceError, fun1, evalConst } from './expr.js';

/** One sweep: x and named columns. In AC each column has a real part and an imaginary part. */
export class Run {
  constructor(type, xname, xunit, ckt, label = '') { this.type = type; this.xname = xname; this.xunit = xunit; this.label = label; this.x = []; this.col = new Map(); this.imag = type === 'ac' ? new Map() : null; this.ckt = ckt; if (ckt) this.setup(ckt); }
  setup(c) {
    this.nodes = c.names.slice(1); this.vn = this.nodes.map(() => []); this.vi = this.imag ? this.nodes.map(() => []) : null; this.devs = c.devs.filter(d => d.nt > 0); this.di = this.devs.map(d => Array.from({ length: d.nt }, () => [])); this.dj = this.imag ? this.devs.map(d => Array.from({ length: d.nt }, () => [])) : null;
  }
  /** a point of a real sweep: x value, solution, and the elements as they were left by it */
  add(t, x) { this.x.push(t); for (let k = 0; k < this.vn.length; k++) this.vn[k].push(x[k]); this.devs.forEach((d, j) => { const o = this.di[j]; for (let k = 0; k < d.nt; k++) o[k].push(d.I[k] + (this.type === 'tran' && d.hasQ && d.yp ? d.yp[k] : 0)); }); }
  addAC(f, S, br, bi) {
    this.x.push(f); const w = 2 * Math.PI * f; for (let k = 0; k < this.vn.length; k++) { this.vn[k].push(br[k]); this.vi[k].push(bi[k]); }
    this.devs.forEach((d, j) => {
      const { n, k, G, C } = d, ir = new Float64Array(k), ii = new Float64Array(k);
      for (let a = 0; a < d.nt; a++) for (let b = 0; b < k; b++) { if (n[b] < 0) continue; const g = G[a * k + b], c = d.hasQ ? w * C[a * k + b] : 0; if (g || c) { ir[a] += g * br[n[b]] - c * bi[n[b]]; ii[a] += g * bi[n[b]] + c * br[n[b]]; } }
      if (d.acRates && d.hasQ) for (const [p, q, cv] of d.acRates()) { const vr = (n[p] < 0 ? 0 : br[n[p]]) - (n[q] < 0 ? 0 : br[n[q]]), vm = (n[p] < 0 ? 0 : bi[n[p]]) - (n[q] < 0 ? 0 : bi[n[q]]); ir[p] -= w * cv * vm; ii[p] += w * cv * vr; ir[q] += w * cv * vm; ii[q] -= w * cv * vr; }
      if (d.source && d.branch === undefined && d.acm) { const p = d.acp * Math.PI / 180; ir[0] += d.acm * Math.cos(p); ii[0] += d.acm * Math.sin(p); ir[1] -= d.acm * Math.cos(p); ii[1] -= d.acm * Math.sin(p); }
      for (let a = 0; a < d.nt; a++) { this.di[j][a].push(ir[a]); this.dj[j][a].push(ii[a]); }
    });
  }
  /** the traces worth listing: node voltages, then element currents of the main circuit */
  names() {
    if (!this.ckt) return [...this.col.keys()];
    const v = this.nodes.map(n => `V(${this.ckt.show.get(n) || n})`), i = [];
    for (const d of this.devs) if (!d.name.includes('.')) { if (d.nt === 2) i.push(`I(${d.name})`); else if ('QMJ'.includes(d.type)) d.terms.slice(0, d.nt).forEach((t, k) => { if (!(d.type === 'Q' && k === 3)) i.push(`I${t}(${d.name})`); }); }
    return [...v.sort((a, b) => a.includes('.') - b.includes('.')), ...i, ...this.col.keys()];
  }
}
const vec = (re, im = null) => ({ re, im });
/** the value of V…( ) and I…( ): { re, im } arrays */
function output(run, f, args) {
  const n = run.x.length, zero = new Float64Array(n); args = args.map(a => a.replace(/^\[(.*)\]$/, '$1'));
  const full = `${f}(${args.join(',')})`, direct = [...run.col.keys()].find(k => k.toUpperCase() === full); if (direct) return vec(run.col.get(direct), run.imag && run.imag.get(direct));
  if (!run.ckt) throw new SpiceError(`There is no trace ${full} in this data`);
  const { ckt } = run, node = nm => { if (nm === '0' || nm === 'GND') return vec(zero, run.vi && zero); const k = run.nodes.indexOf(nm); return k < 0 ? null : vec(run.vn[k], run.vi && run.vi[k]); };
  const term = (d, t) => { const k = d.terms.indexOf(t); return k < 0 ? null : k % (d.type === 'D' ? 2 : 99); }, atTerm = (d, k) => (d.n[k] < 0 ? vec(zero, run.vi && zero) : vec(run.vn[d.n[k]], run.vi && run.vi[d.n[k]]));
  const sub = (a, b) => vec(Float64Array.from(a.re, (v, i) => v - b.re[i]), a.im && Float64Array.from(a.im, (v, i) => v - b.im[i]));
  const kind = f[0]; let rest = f.slice(1);
  const devOf = a => { const [nm, t] = a.split(':'), d = ckt.byName.get(nm); return d && d.nt ? { d, t: t === undefined ? null : term(d, t) } : null; };
  // the letters after V or I: terminals (BE, C …) first, then an AC form (M, P, R, I, DB, G)
  const D0 = devOf(args[0]);
  const val = letters => {
    if (kind === 'I') { if (args.length !== 1 || !D0) return null; const { d } = D0; let k = D0.t ?? 0; if (letters) { k = letters.length === 1 ? term(d, letters) : null; if (d.nt === 2 || k === null) return null; } const j = run.devs.indexOf(d); return vec(run.di[j][k], run.dj && run.dj[j][k]); }
    if (!letters) { const one = a => { const v = node(a); if (v) return v; const q = devOf(a); return q && q.t !== null ? atTerm(q.d, q.t) : null; }; const a = one(args[0]); if (a) { if (args.length < 2) return a; const b = one(args[1]); return b && sub(a, b); } if (D0 && args.length === 1) return sub(atTerm(D0.d, 0), atTerm(D0.d, 1)); return null; }
    if (!D0) return null; const ks = [...letters].map(c => term(D0.d, c)); if (ks.some(k => k === null || D0.d.nt < 3)) return null; return ks.length === 2 ? sub(atTerm(D0.d, ks[0]), atTerm(D0.d, ks[1])) : ks.length === 1 ? atTerm(D0.d, ks[0]) : null;
  };
  let r = val(rest); if (r) return r;
  const m = /^(.*?)(DB|M|P|R|I|G)$/.exec(rest); if (m) { r = val(m[1]); if (r) return apply({ DB: 'DB', M: 'M', P: 'P', R: 'R', I: 'IMG', G: 'G' }[m[2]], [r], run); }
  const bad = args.find(a => !node(a) && !devOf(a)); throw new SpiceError(bad ? `There is no ${kind === 'V' ? 'node or element' : 'element'} ${bad}` : `${full} is not available`);
}
const mag = a => (a.im ? Float64Array.from(a.re, (v, i) => Math.hypot(v, a.im[i])) : Float64Array.from(a.re, Math.abs));
function phase(a) { return a.im ? Float64Array.from(a.re, (v, i) => Math.atan2(a.im[i], v) * 180 / Math.PI) : Float64Array.from(a.re, v => (v < 0 ? 180 : 0)); }
function unwrap(p) { const o = Float64Array.from(p); for (let i = 1; i < o.length; i++) { while (o[i] - o[i - 1] > 180) o[i] -= 360; while (o[i] - o[i - 1] < -180) o[i] += 360; } return o; }
function deriv(x, y) { const n = x.length, o = new Float64Array(n); for (let i = 0; i < n; i++) { const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1); if (a === i || b === i || n < 3) o[i] = (y[b] - y[a]) / (x[b] - x[a]); else { const h = x[i] - x[a], k = x[b] - x[i]; o[i] = (h * (y[b] - y[i]) / k + k * (y[i] - y[a]) / h) / (h + k); } } return o; }
function integ(x, y) { const o = new Float64Array(x.length); for (let i = 1; i < o.length; i++) o[i] = o[i - 1] + (x[i] - x[i - 1]) * (y[i] + y[i - 1]) / 2; return o; }
function apply(f, a, run) {
  const x = run.x, A = a[0];
  switch (f) {
    case 'DB': return vec(mag(A).map(v => 20 * Math.log10(v || 1e-300)));
    case 'M': case 'ABS': return vec(mag(A)); case 'P': return vec(run.type === 'ac' ? unwrap(phase(A)) : phase(A)); case 'R': return vec(A.re); case 'IMG': return vec(A.im || new Float64Array(x.length));
    case 'G': { const p = unwrap(phase(A)); return vec(deriv(x, p).map(v => -v / 360)); }
  }
  if (a.some(v => v.im)) { if (f === 'SQRT') { const m = mag(A), p = unwrap(phase(A)); return vec(m.map((v, i) => Math.sqrt(v) * Math.cos(p[i] * Math.PI / 360)), m.map((v, i) => Math.sqrt(v) * Math.sin(p[i] * Math.PI / 360))); } a = a.map(v => (v.im ? vec(mag(v)) : v)); }
  const y = a[0].re;
  switch (f) {
    case 'D': return vec(deriv(x, y)); case 'S': return vec(integ(x, y));
    case 'AVG': { const s = integ(x, y); return vec(s.map((v, i) => (i ? v / (x[i] - x[0]) : y[0]))); }
    case 'RMS': { const s = integ(x, y.map(v => v * v)); return vec(s.map((v, i) => (i ? Math.sqrt(Math.max(0, v / (x[i] - x[0]))) : Math.abs(y[0])))); }
    case 'MIN': case 'MAX': if (a.length === 1) { let m = y[0]; for (const v of y) m = f === 'MIN' ? Math.min(m, v) : Math.max(m, v); return vec(Float64Array.from(y, () => m)); }
  }
  if (fun1[f]) return vec(Float64Array.from(y, v => fun1[f](v)[0]));
  const scope = { get: () => undefined }; return vec(Float64Array.from(y, (_, i) => evalConst({ t: 'call', f, args: a.map(v => ({ t: 'num', v: v.re[i] })) }, scope)));
}
/** evaluate a trace expression over a run: { re, im } arrays */
export function trace(run, text) {
  const n = run.x.length, fill = v => vec(new Float64Array(n).fill(v)), exact = [...run.col.keys()].find(k => k.toUpperCase() === text.trim().toUpperCase()); if (exact) return vec(run.col.get(exact), run.imag && run.imag.get(exact));
  const ev = e => {
    switch (e.t) {
      case 'num': return fill(e.v); case 'neg': { const a = ev(e.a); return vec(a.re.map(v => -v), a.im && a.im.map(v => -v)); }
      case 'id': { if (e.n === run.xname.toUpperCase() || e.n === 'TIME' && run.type === 'tran' || /^FREQ/.test(e.n) && run.type !== 'tran') return vec(Float64Array.from(run.x)); if (e.n === 'PI') return fill(Math.PI); const c = [...run.col.keys()].find(k => k.toUpperCase() === e.n); if (c) return vec(run.col.get(c), run.imag && run.imag.get(c)); const p = run.ckt && run.ckt.root.get(e.n); if (p !== undefined) return fill(p); throw new SpiceError(`There is no trace ${e.n}`); }
      case 'out': { if (e.f !== 'W') return output(run, e.f, e.args); const d = run.ckt && run.ckt.byName.get(e.args[0]); if (!d) throw new SpiceError(`There is no element ${e.args[0]}`); if (run.type === 'ac') throw new SpiceError('W( ) is for DC and transient results'); const j = run.devs.indexOf(d), o = new Float64Array(n); for (let k = 0; k < d.nt; k++) if (d.n[k] >= 0) for (let i = 0; i < n; i++) o[i] += run.vn[d.n[k]][i] * run.di[j][k][i]; return vec(o); }
      case 'call': return apply(e.f, e.args.map(ev), run);
      case 'bin': {
        const a = ev(e.a), b = ev(e.b), cx = a.im || b.im, z = new Float64Array(n);
        if (!cx) return vec(Float64Array.from(a.re, (v, i) => evalConst({ t: 'bin', op: e.op, a: { t: 'num', v }, b: { t: 'num', v: b.re[i] } }, null)));
        const p = a.im || z, q = b.im || z, R = new Float64Array(n), I = new Float64Array(n);
        for (let i = 0; i < n; i++) { const x = a.re[i], y = p[i], u = b.re[i], v = q[i]; switch (e.op) { case '+': R[i] = x + u; I[i] = y + v; break; case '-': R[i] = x - u; I[i] = y - v; break; case '*': R[i] = x * u - y * v; I[i] = x * v + y * u; break; case '/': { const d = u * u + v * v; R[i] = (x * u + y * v) / d; I[i] = (y * u - x * v) / d; break; } case '^': { const m = Math.hypot(x, y) ** u, t = Math.atan2(y, x) * u; R[i] = m * Math.cos(t); I[i] = m * Math.sin(t); break; } default: throw new SpiceError(`${e.op} cannot be used with AC results`); } }
        return vec(R, I);
      }
    }
    throw new SpiceError(`Cannot draw ${text}`);
  };
  return ev(parseExpr(text));
}
/** a real curve for drawing or printing: complex results as magnitudes */
export function curve(run, text) { const r = trace(run, text); return r.im ? mag(r) : Float64Array.from(r.re); }
/** the units of a trace, for the axis label */
export function unitOf(text) { const t = text.trim().toUpperCase().replace(/^[\d.]+(E[-+]?\d+)?[A-Z]*\s*\*\s*|\s*[*/]\s*[\d.]+(E[-+]?\d+)?[A-Z]*$|^-/g, ''); if (/^DB\(|^[VI][A-Z]*DB\(/.test(t)) return 'dB'; if (/^P\(|^[VI][A-Z]*P\(/.test(t) && !/[*/]/.test(t)) return '°'; if (/^W\(/.test(t)) return 'W'; if (/^(V[A-Z]{0,3}|ONOISE|INOISE)\b[^*/]*$/.test(t)) return /NOISE/.test(t) ? 'V/√Hz' : 'V'; if (/^I[A-Z]{0,2}\([^*/]*$/.test(t)) return 'A'; return ''; }
/** linear interpolation of a curve at x */
export function at(xs, ys, x) { const n = xs.length; if (!n) return NaN; const up = xs[n - 1] >= xs[0]; let lo = 0, hi = n - 1; if (up ? x <= xs[0] : x >= xs[0]) return ys[0]; if (up ? x >= xs[hi] : x <= xs[hi]) return ys[hi]; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (up ? xs[m] <= x : xs[m] >= x) lo = m; else hi = m; } const d = xs[hi] - xs[lo]; return d ? ys[lo] + (ys[hi] - ys[lo]) * (x - xs[lo]) / d : ys[lo]; }
