// The simulator: modified nodal analysis. The unknowns x are the node voltages and the currents of the branches that
// need one (V, L, E, H, T). Every analysis solves F(x) + dQ(x)/dt = 0 with the elements of devices.js:
//   bias point     Newton's method on F(x) = 0, with gmin stepping and source stepping when it does not converge
//   transient      an implicit Runge–Kutta method, Alexander's L-stable SDIRK of order 3 with an embedded order-2 formula
//                  that controls the step; the classical methods of SPICE (TRAP, GEAR) and backward Euler (BE) are there to compare
//   AC, noise      (G + jωC) x = b at the bias point; noise by the adjoint system
import { SpiceError } from './expr.js';

/* ---------- linear algebra: dense LU with partial pivoting, skipping zeros ---------- */
export class LU {
  constructor(n) { this.n = n; this.a = new Float64Array(n * n); this.p = new Int32Array(n); this.w = new Float64Array(n); }
  factor() {
    const { n, a, p } = this;
    for (let k = 0; k < n; k++) {
      let m = k, big = Math.abs(a[k * n + k]); for (let i = k + 1; i < n; i++) { const t = Math.abs(a[i * n + k]); if (t > big) { big = t; m = i; } }
      p[k] = m; if (!(big > 1e-300)) return k + 1;
      if (m !== k) for (let j = 0; j < n; j++) { const t = a[k * n + j]; a[k * n + j] = a[m * n + j]; a[m * n + j] = t; }
      const d = 1 / a[k * n + k], kn = k * n;
      for (let i = k + 1; i < n; i++) { const q = i * n; if (a[q + k] === 0) continue; const f = (a[q + k] *= d); for (let j = k + 1; j < n; j++) { const u = a[kn + j]; if (u !== 0) a[q + j] -= f * u; } }
    }
    return 0;
  }
  solve(b) {
    const { n, a, p } = this;
    for (let k = 0; k < n; k++) { const m = p[k]; if (m !== k) { const t = b[k]; b[k] = b[m]; b[m] = t; } }
    for (let i = 1; i < n; i++) { let s = b[i]; const q = i * n; for (let j = 0; j < i; j++) if (a[q + j] !== 0) s -= a[q + j] * b[j]; b[i] = s; }
    for (let i = n - 1; i >= 0; i--) { let s = b[i]; const q = i * n; for (let j = i + 1; j < n; j++) if (a[q + j] !== 0) s -= a[q + j] * b[j]; b[i] = s / a[q + i]; }
    return b;
  }
}
/** solve the complex system in place; also returns the adjoint solve when wanted */
export function csolve(n, ar, ai, br, bi) {
  for (let k = 0; k < n; k++) {
    let m = k, big = -1; for (let i = k; i < n; i++) { const t = Math.abs(ar[i * n + k]) + Math.abs(ai[i * n + k]); if (t > big) { big = t; m = i; } }
    if (!(big > 1e-300)) return false;
    if (m !== k) { for (let j = k; j < n; j++) { let t = ar[k * n + j]; ar[k * n + j] = ar[m * n + j]; ar[m * n + j] = t; t = ai[k * n + j]; ai[k * n + j] = ai[m * n + j]; ai[m * n + j] = t; } let t = br[k]; br[k] = br[m]; br[m] = t; t = bi[k]; bi[k] = bi[m]; bi[m] = t; }
    const pr = ar[k * n + k], pi = ai[k * n + k], den = pr * pr + pi * pi;
    for (let i = k + 1; i < n; i++) {
      const xr = ar[i * n + k], xi = ai[i * n + k]; if (xr === 0 && xi === 0) continue; const fr = (xr * pr + xi * pi) / den, fi = (xi * pr - xr * pi) / den;
      for (let j = k + 1; j < n; j++) { const ur = ar[k * n + j], ui = ai[k * n + j]; if (ur !== 0 || ui !== 0) { ar[i * n + j] -= fr * ur - fi * ui; ai[i * n + j] -= fr * ui + fi * ur; } }
      br[i] -= fr * br[k] - fi * bi[k]; bi[i] -= fr * bi[k] + fi * br[k];
    }
  }
  for (let i = n - 1; i >= 0; i--) { let sr = br[i], si = bi[i]; for (let j = i + 1; j < n; j++) { const ur = ar[i * n + j], ui = ai[i * n + j]; if (ur !== 0 || ui !== 0) { sr -= ur * br[j] - ui * bi[j]; si -= ur * bi[j] + ui * br[j]; } } const pr = ar[i * n + i], pi = ai[i * n + i], d = pr * pr + pi * pi; br[i] = (sr * pr + si * pi) / d; bi[i] = (si * pr - sr * pi) / d; }
  return true;
}

/* ---------- Alexander's SDIRK of order 3 ---------- */
const GA = 0.43586652150845899942, B1 = -(6 * GA * GA - 16 * GA + 1) / 4, B2 = (6 * GA * GA - 20 * GA + 5) / 4;
const RK = { c: [GA, (1 + GA) / 2, 1], A: [[], [(1 - GA) / 2], [B1, B2]] };
const E2 = (0.5 - GA) / ((1 - GA) / 2), ERR = [B1 - (1 - E2), B2 - E2, GA];      // b − b̂ of the embedded order-2 formula

export class Sim {
  constructor(ckt) {
    this.c = ckt; const o = ckt.options; this.o = o; this.N = ckt.N; this.lu = new LU(ckt.N); this.F = new Float64Array(ckt.N);
    this.ctx = { tran: false, time: 0, src: 1, gmin: o.GMIN, first: false, limited: 0, a0: 0, ac: false, t0: false };
    this.linear = ckt.devs.every(d => d.linear); this.key = null; this.shunt = 0; this.force = null; this.iters = 0;
    this.check();
  }
  /* the mistakes PSpice also refuses: floating nodes, loops of voltage sources */
  check() {
    const { c } = this, par = Array.from({ length: c.nn + 1 }, (_, k) => k), find = k => { while (par[k] !== k) k = par[k] = par[par[k]]; return k; }, cnt = new Array(c.nn + 1).fill(0), join = (a, b) => { par[find(a + 1)] = find(b + 1); };
    for (const d of c.devs) { const t = d.n.slice(0, d.nt); t.forEach((x, k) => { if (!((d.type === 'S') && k > 1) && !(d.type === 'K')) cnt[x + 1]++; }); }
    const named = k => c.show.get(c.names[k]) || c.names[k];
    for (const d of c.devs) { const n = d.n, dc = { R: [[0, 1]], L: [[0, 1]], V: [[0, 1]], E: [[0, 1]], H: [[0, 1]], S: [[0, 1]], W: [[0, 1]], D: [[0, 1]], T: [[0, 2], [1, 3]], Q: [[0, 1], [1, 2]], M: [[0, 2], [3, 0]], J: [[0, 1], [1, 2]] }[d.type] || (d.type === 'B' && d.branch !== undefined ? [[0, 1]] : []); for (const [a, b] of dc) join(n[a], n[b]); }
    // lines and transformers may leave a side without a reference; join their returns
    for (let k = 1; k <= c.nn; k++) { if (cnt[k] === 1 && find(k) !== find(0)) throw new SpiceError(`Node ${named(k)} is connected to only one element`); }
    const loose = []; for (let k = 1; k <= c.nn; k++) if (cnt[k] && find(k) !== find(0)) loose.push(named(k));
    if (loose.length) throw new SpiceError(`Node ${loose[0]} is floating: there is no DC path from it to node 0. Add a large resistor (say 1G) to ground.`);
    const vp = Array.from({ length: c.nn + 1 }, (_, k) => k), vf = k => { while (vp[k] !== k) k = vp[k]; return k; };
    for (const d of c.devs) if (d.branch !== undefined && 'VLEHB'.includes(d.type)) { const a = vf(d.n[0] + 1), b = vf(d.n[1] + 1); if (a === b) throw new SpiceError(`${d.name} closes a loop of voltage sources and inductors. Add a small resistor in the loop.`, d.line); vp[a] = b; }
  }
  local(d, x) { const { n, v, k } = d; for (let i = 0; i < k; i++) v[i] = n[i] < 0 ? 0 : x[n[i]]; return v; }
  /** Newton's method from x; true when it converged. The elements are left evaluated at the solution. */
  newton(x, maxit) {
    const { c, N, F, lu, ctx, o } = this, a = lu.a, a0 = ctx.a0, rel = Math.min(1e-6, o.RELTOL * 1e-2), vt = Math.min(1e-9, o.VNTOL), it = o.ABSTOL, key = this.linear && !this.shunt && !this.force ? `${a0}/${ctx.ac}/${ctx.tran && !ctx.t0}` : null;
    for (let iter = 1; iter <= maxit; iter++) {
      ctx.limited = 0; F.fill(0); const fresh = key === null || this.key !== key; if (fresh) a.fill(0);
      for (const d of c.devs) {
        d.eval(this.local(d, x), ctx); const { n, k, I, G, Q, C, h } = d;
        for (let i = 0; i < k; i++) { const r = n[i]; if (r < 0) continue; F[r] -= I[i] + (a0 && d.hasQ ? a0 * Q[i] + h[i] : 0); if (fresh) { const q = i * k; for (let j = 0; j < k; j++) { const s = n[j]; if (s < 0) continue; const g = G[q + j] + (d.hasQ ? a0 * C[q + j] : 0); if (g !== 0) a[r * N + s] += g; } } }
      }
      if (this.shunt) for (let k = 0; k < c.nn; k++) { a[k * N + k] += this.shunt; F[k] -= this.shunt * x[k]; }
      if (this.force) for (const [k, v] of this.force) { a[k * N + k] += 1e6; F[k] -= 1e6 * (x[k] - v); }
      ctx.first = false; this.iters++;
      if (fresh) { const bad = lu.factor(); if (bad) { this.key = null; this.singular = bad; return false; } this.key = key; }
      lu.solve(F); let ok = !ctx.limited;
      for (let k = 0; k < N; k++) { const dx = F[k]; if (!Number.isFinite(dx)) { this.key = null; return false; } const xn = x[k] + dx; if (Math.abs(dx) > rel * Math.max(Math.abs(x[k]), Math.abs(xn)) + (k < c.nn ? vt : it)) ok = false; x[k] = xn; }
      if ((ok && iter > 1) || (this.linear && !this.force)) { ctx.limited = 0; for (const d of c.devs) d.eval(this.local(d, x), ctx); return true; }
    }
    return false;
  }
  /** the bias point, from x if given */
  bias(x0, note) {
    const { N, ctx, o, c } = this; Object.assign(ctx, { a0: 0, src: 1, gmin: o.GMIN }); this.key = null; this.singular = 0;
    if (x0) { const x = x0.slice(); ctx.first = false; if (this.newton(x, o.ITL2)) return x; }
    let x = new Float64Array(N); ctx.first = true; if (this.newton(x, o.ITL1)) return x;
    const sing = this.singular;
    // gmin stepping: a conductance from every node to ground, taken away gradually
    x = new Float64Array(N); ctx.first = true; let g = 1e-2, f = 10, good = null, ok = true;
    for (let tries = 0; tries < 200; tries++) { this.shunt = g; const y = x.slice(); if (this.newton(y, o.ITL2)) { x = y; good = g; if (g <= 1e-13) break; f = Math.min(f * 1.5, 100); g /= f; } else { if (good === null) { if (g > 1e3) { ok = false; break; } g *= 100; ctx.first = true; } else { f = Math.sqrt(f); if (f < 1.001) { ok = false; break; } g = good / f; } } }
    this.shunt = 0; if (ok && good !== null && this.newton(x, o.ITL2)) { if (note) note.gmin = true; return x; }
    // source stepping
    x = new Float64Array(N); let s = 0, ds = 0.1; ctx.src = 0; ctx.first = true;
    if (this.newton(x, o.ITL1)) { while (s < 1) { const t = Math.min(1, s + ds), y = x.slice(); ctx.src = t; if (this.newton(y, o.ITL2)) { x = y; s = t; ds *= 1.6; } else { ds /= 4; if (ds < 1e-7) break; } } if (s >= 1) { if (note) note.source = true; return x; } }
    ctx.src = 1;
    if (sing) { const k = sing - 1, nm = k < c.nn ? `node ${c.show.get(c.names[k + 1]) || c.names[k + 1]}` : 'a branch current'; throw new SpiceError(`The circuit equations are singular (near ${nm}). Check for a node without a DC path to ground, or a loop of sources.`); }
    throw new SpiceError('The bias point did not converge. Try .NODESET for the main nodes, or a larger .OPTIONS RELTOL or GMIN.');
  }
  setForce(list) { this.force = list && list.length ? list : null; }
  /** .NODESET: solve with the nodes held, then let them go */
  op(sets, x0, note) { let x = x0; if (sets && sets.length) { this.setForce(sets); x = this.bias(null, note); this.setForce(null); } return this.bias(x, note); }

  /* ---------- small signal ---------- */
  /** G, C and the AC sources at the present bias point */
  smallSignal(x) {
    const { c, N, ctx } = this; ctx.ac = true; ctx.tran = false; ctx.a0 = 0; ctx.limited = 0; for (const d of c.devs) d.eval(this.local(d, x), ctx); ctx.ac = false; this.key = null;
    const G = new Float64Array(N * N), C = new Float64Array(N * N), extra = [];
    for (const d of c.devs) {
      const { n, k } = d; for (let i = 0; i < k; i++) { const r = n[i]; if (r < 0) continue; for (let j = 0; j < k; j++) { const s = n[j]; if (s < 0) continue; G[r * N + s] += d.G[i * k + j]; if (d.hasQ) C[r * N + s] += d.C[i * k + j]; } }
      if (d.acRates && d.hasQ) for (const [p, q, cv] of d.acRates()) { const a = n[p], b = n[q]; if (a >= 0) C[a * N + a] += cv; if (b >= 0) C[b * N + b] += cv; if (a >= 0 && b >= 0) { C[a * N + b] -= cv; C[b * N + a] -= cv; } }
      if (d.acExtra) extra.push(d);
    }
    return { G, C, extra };
  }
  matrixAt(S, w, transpose) {
    const N = this.N, ar = S.G.slice(), ai = S.C.map(v => v * w);
    for (const d of S.extra) d.acExtra(w, (i, j, re, im) => { const r = d.n[i], s = d.n[j]; if (r >= 0 && s >= 0) { ar[r * N + s] += re; ai[r * N + s] += im; } });
    if (transpose) for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) for (const a of [ar, ai]) { const t = a[i * N + j]; a[i * N + j] = a[j * N + i]; a[j * N + i] = t; }
    return [ar, ai];
  }
  acPoint(S, w) {
    const N = this.N, [ar, ai] = this.matrixAt(S, w), br = new Float64Array(N), bi = new Float64Array(N);
    for (const d of this.c.devs) if (d.source && d.acm) { const p = d.acp * Math.PI / 180, r = d.acm * Math.cos(p), i = d.acm * Math.sin(p); if (d.branch !== undefined) { br[d.n[2]] += r; bi[d.n[2]] += i; } else { if (d.n[0] >= 0) { br[d.n[0]] -= r; bi[d.n[0]] -= i; } if (d.n[1] >= 0) { br[d.n[1]] += r; bi[d.n[1]] += i; } } }
    if (!csolve(N, ar, ai, br, bi)) throw new SpiceError('The AC equations are singular'); return [br, bi];
  }
  /** noise density at the output (list of [node index, weight]) and each source's part, V²/Hz */
  noisePoint(S, f, out, src) {
    const N = this.N, [ar, ai] = this.matrixAt(S, 2 * Math.PI * f, true), br = new Float64Array(N), bi = new Float64Array(N); for (const [k, w] of out) if (k >= 0) br[k] += w;
    if (!csolve(N, ar, ai, br, bi)) throw new SpiceError('The noise equations are singular');
    let tot = 0; const parts = []; for (const d of this.c.devs) if (d.noise) for (const s of d.noise(f)) { const a = d.n[s.a], b = d.n[s.b], r = (a < 0 ? 0 : br[a]) - (b < 0 ? 0 : br[b]), i = (a < 0 ? 0 : bi[a]) - (b < 0 ? 0 : bi[b]), p = s.S * (r * r + i * i); tot += p; parts.push([s.what, p]); }
    let gr, gi; if (src.branch !== undefined) { gr = br[src.n[2]]; gi = bi[src.n[2]]; } else { const q = (z, k) => (k < 0 ? 0 : z[k]); gr = q(br, src.n[1]) - q(br, src.n[0]); gi = q(bi, src.n[1]) - q(bi, src.n[0]); }
    return { tot, parts, gain: Math.hypot(gr, gi) };
  }

  /* ---------- transient ---------- */
  /**
   * o: { tstep, tstop, tstart, tmax, uic, ic: [[node, V]], sets }; keep(t, x) is called at every accepted point; tick() lets the page breathe.
   */
  async tran(p, keep, tick) {
    const { c, N, ctx, o } = this, devs = c.devs, qd = devs.filter(d => d.hasQ), srcs = devs.filter(d => d.tranSetup), lines = devs.filter(d => d.TD);
    for (const d of srcs) d.tranSetup(p); for (const d of lines) d.hist = [];
    let x; ctx.tran = true; ctx.time = 0; ctx.t0 = true; const note = {};
    if (p.uic) { ctx.first = true; x = new Float64Array(N); } else { if (p.ic.length) { this.setForce(p.ic); x = this.bias(null, note); this.setForce(null); } else x = this.op(p.sets, null, note); }
    ctx.t0 = false; ctx.src = 1; ctx.gmin = o.GMIN;
    const method = { TRAP: 'TRAP', TRAPEZOIDAL: 'TRAP', GEAR: 'GEAR', BDF2: 'GEAR', BE: 'BE', EULER: 'BE' }[o.METHOD] || 'SDIRK';
    for (const d of qd) { d.y0 = new Float64Array(d.Q.length); d.yd = [0, 1, 2].map(() => new Float64Array(d.Q.length)); d.yp = new Float64Array(d.Q.length); d.y1 = new Float64Array(d.Q.length); d.y2 = new Float64Array(d.Q.length); }
    const tmax = Math.min(p.tmax || Infinity, (p.tstop - p.tstart) / (p.tmax ? 1 : 250), ...srcs.map(d => (d.wave ? d.wave.maxstep : Infinity)), ...lines.map(d => d.TD / 2)), hmin = 1e-14 * p.tstop;
    let t = 0, h = Math.min(tmax, p.tstep, p.tstop / 100) / 10, hist = [], sinceBreak = 0;
    if (p.uic) {
      // charges come from the elements' IC= values and from .IC voltages; a negligible step then makes the voltages consistent
      const v0 = new Float64Array(N); for (const [k, v] of p.ic) v0[k] = v; ctx.a0 = 0; for (const d of qd) { this.local(d, v0); if (d.setIC && (d.ic !== undefined || d.type === 'L' || d.type === 'K')) d.setIC(); else { ctx.first = false; for (let i = 0; i < 60; i++) { ctx.limited = 0; d.eval(d.v, ctx); if (!ctx.limited) break; } } d.y0.set(d.Q); }
      x = v0; const h0 = 1e-9 * p.tstop; ctx.a0 = 1 / h0; ctx.time = 0; ctx.first = true; for (const d of qd) for (let i = 0; i < d.h.length; i++) d.h[i] = -d.y0[i] / h0; this.key = null; if (!this.newton(x, 200)) { x = v0.slice(); ctx.gmin = 1e-6; if (!this.newton(x, 400)) throw new SpiceError('The circuit could not be started from its initial conditions'); ctx.gmin = o.GMIN; if (!this.newton(x, 200)) throw new SpiceError('The circuit could not be started from its initial conditions'); }
      for (const d of qd) for (let i = 0; i < d.y0.length; i++) d.yp[i] = d.Q[i] / h0 + d.h[i];
    }
    for (const d of qd) d.y0.set(d.Q); for (const d of lines) d.push(0);
    const scale = Float64Array.from(x, Math.abs), brk = new Set(), stats = { points: 0, rejected: 0, failed: 0, method, note }; keep(0, x);
    const nextBreak = s => { let b = p.tstop; for (const d of srcs) if (d.wave) { const e = d.wave.next(s); if (e < b) b = e; } for (const e of brk) { if (e <= s * (1 + 1e-13) + hmin) brk.delete(e); else if (e < b) b = e; } return b; };
    const echo = s => { if (brk.size < 5000) for (const d of lines) if (s + d.TD < p.tstop) brk.add(s + d.TD); };
    if (lines.length) echo(0); let bp = nextBreak(0);
    const tolOf = k => o.RELTOL * Math.max(scale[k], Math.abs(x[k])) + (k < c.nn ? o.VNTOL : Math.max(o.ABSTOL, 1e-3 * o.VNTOL)), e = new Float64Array(N);
    const solveErr = weight => { e.fill(0); for (const d of qd) { for (let i = 0; i < d.k; i++) { const r = d.n[i]; if (r >= 0) e[r] += weight(d, i); } if (d.rs) for (let j = 0; j < d.rs.length; j++) { const q = d.rs[j], w = q.c * weight(d, d.k + j), a = d.n[q.p], b = d.n[q.n]; if (a >= 0) e[a] += w; if (b >= 0) e[b] -= w; } } if (qd.length) this.lu.solve(e); };
    let guard = 0;
    while (t < p.tstop * (1 - 1e-12)) {
      if (tick && ++guard % 16 === 0) await tick(t / p.tstop, stats);
      h = Math.min(h, tmax); let left = bp - t, land = false; if (h >= left * (1 - 1e-9)) { h = left; land = true; } else if (h > left / 2) h = left / 2;
      const y = x.slice(); let ok = true, err = 0, order = 3;
      if (method === 'SDIRK') {
        ctx.a0 = 1 / (GA * h);
        for (let s = 0; s < 3 && ok; s++) {
          const A = RK.A[s]; for (const d of qd) { const { h: H, y0, yd } = d; for (let i = 0; i < H.length; i++) { let z = y0[i]; for (let j = 0; j < s; j++) z += h * A[j] * yd[j][i]; H[i] = -z * ctx.a0; } }
          ctx.time = t + RK.c[s] * h; ok = this.newton(y, o.ITL4 * 2); if (ok) for (const d of qd) { const Y = d.yd[s], { Q, h: H } = d; for (let i = 0; i < Y.length; i++) Y[i] = ctx.a0 * Q[i] + H[i]; }
        }
        if (ok) solveErr((d, i) => ctx.a0 * h * (ERR[0] * d.yd[0][i] + ERR[1] * d.yd[1][i] + ERR[2] * d.yd[2][i]));
      } else {
        // one implicit solve per step; the first step after a corner is backward Euler
        const m = method === 'BE' || sinceBreak === 0 ? 'BE' : method === 'GEAR' && hist.length < 2 ? 'TRAP' : method; order = m === 'BE' ? 2 : 3; let r = 0;
        if (m === 'BE') ctx.a0 = 1 / h; else if (m === 'TRAP') ctx.a0 = 2 / h; else { r = h / hist[0]; ctx.a0 = (1 + 2 * r) / (h * (1 + r)); }
        for (const d of qd) for (let i = 0; i < d.h.length; i++) d.h[i] = m === 'BE' ? -d.y0[i] / h : m === 'TRAP' ? -2 / h * d.y0[i] - d.yp[i] : (-(1 + r) * d.y0[i] + r * r / (1 + r) * d.y1[i]) / h;
        ctx.time = t + h; ok = this.newton(y, o.ITL4 * 2);
        if (ok) { // the local error from divided differences of the charges, passed through the circuit's own matrix
          const h1 = hist[0], h2 = hist[1];
          if (m === 'BE') solveErr((d, i) => (h1 && sinceBreak ? ctx.a0 * h * h * ((d.Q[i] - d.y0[i]) / h - (d.y0[i] - d.y1[i]) / h1) / (h + h1) : ctx.a0 * h * h / 2 * 0));
          else if (h2) { const k = m === 'TRAP' ? 0.5 : (1 + r) * (1 + r) / (r * (1 + 2 * r)) * 1; solveErr((d, i) => { const a = (d.Q[i] - d.y0[i]) / h, b = (d.y0[i] - d.y1[i]) / h1, c1 = (d.y1[i] - d.y2[i]) / h2, D3 = ((a - b) / (h + h1) - (b - c1) / (h1 + h2)) / (h + h1 + h2); return ctx.a0 * h * h * h * D3 * k; }); } else e.fill(0);
        }
      }
      if (ok) for (let k = 0; k < N; k++) { const q = Math.abs(e[k]) / Math.max(tolOf(k), o.RELTOL * Math.abs(y[k])); if (q > err) err = q; }
      if (!ok || !(err < Infinity)) { stats.failed++; h /= 5; this.key = null; if (h < hmin) throw new SpiceError(`The transient analysis stopped at t = ${t.toExponential(4)} s: Newton's method did not converge even with a step of ${h.toExponential(1)} s`); continue; }
      const fac = err > 0 ? 0.85 * err ** (-1 / order) : 5;
      if (err > 1 && h > hmin * 100) { stats.rejected++; h *= Math.max(0.15, Math.min(0.85, fac)); continue; }
      t = land ? bp : t + h; x = y; for (let k = 0; k < N; k++) { const q = Math.abs(x[k]); if (q > scale[k]) scale[k] = q; }
      for (const d of qd) { d.y2.set(d.y1); d.y1.set(d.y0); d.y0.set(d.Q); for (let i = 0; i < d.yp.length; i++) d.yp[i] = ctx.a0 * d.Q[i] + d.h[i]; }
      for (const d of lines) d.push(t); hist = [h, hist[0]]; sinceBreak++; stats.points++; keep(t, x);
      h *= Math.max(0.2, Math.min(3, fac));
      if (land) { if (lines.length) echo(t); bp = nextBreak(t); sinceBreak = 0; hist = []; if (method !== 'SDIRK') h = Math.min(h, (bp - t) / 20, p.tstep); }
      if (stats.points > 400000) throw new SpiceError('More than 400,000 time points: use a shorter TSTOP or a larger step');
    }
    ctx.tran = false; ctx.a0 = 0; this.key = null; return stats;
  }
}
