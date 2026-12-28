// The circuit elements. Each one works on its own small vector v of local voltages and branch currents and fills
//   I[k]  current leaving node k into the element (or the residual of a branch equation)
//   G     ∂I/∂v      Q[k]  charge (or flux) belonging to row k      C  ∂Q/∂v
// so that the circuit is F(x) + d/dt Q(x) = 0, whatever the analysis: DC drops Q, AC uses G + jωC, transient integrates it.
// The terminal currents used by I(R1), IC(Q1) … are the same numbers: I[k] + dQ[k]/dt.
import { SpiceError, parseNum, parseExpr, compileAD, xexp, tableAt } from './expr.js';

const Qe = 1.602176634e-19, Kb = 1.380649e-23, EPS0 = 8.8541878128e-12;
export const vtAt = T => Kb * (T + 273.15) / Qe;
const up = s => s.toUpperCase();

export class Dev {
  constructor(name, n, extra = 0, rates = 0) {
    const k = n.length + extra;
    this.name = name; this.type = name.split('.').pop()[0]; this.nt = n.length; this.extra = extra; this.k = k;
    this.n = [...n, ...Array.from({ length: extra }, (_, j) => -10 - j)];       // the extras are numbered later
    this.I = new Float64Array(k); this.G = new Float64Array(k * k); this.Q = new Float64Array(k + rates); this.C = new Float64Array(k * k);
    this.h = new Float64Array(k + rates); this.v = new Float64Array(k); this.linear = false; this.hasQ = false; this.rates = rates;
    this.terms = ['1', '2'];                                                    // terminal names, for V(R1:1)
  }
  /** g between local nodes a and b, for a current g·v from a to b */
  g(a, b, g) { const { G, k } = this; G[a * k + a] += g; G[b * k + b] += g; G[a * k + b] -= g; G[b * k + a] -= g; }
  /** current i from a to b with derivative g with respect to v(c) − v(d) */
  t(a, b, c, d, g) { const { G, k } = this; G[a * k + c] += g; G[a * k + d] -= g; G[b * k + c] -= g; G[b * k + d] += g; }
  cap(a, b, q, c) { const { Q, C, k } = this; Q[a] += q; Q[b] -= q; C[a * k + a] += c; C[b * k + b] += c; C[a * k + b] -= c; C[b * k + a] -= c; }
  capx(a, b, c, d, g) { const { C, k } = this; C[a * k + c] += g; C[a * k + d] -= g; C[b * k + c] -= g; C[b * k + d] += g; }   // dQ(a→b)/d(v(c) − v(d))
  clear() { this.I.fill(0); this.G.fill(0); this.Q.fill(0, 0, this.k); this.C.fill(0); }
}

/* ---------- junctions ---------- */
/** the step limiter of SPICE for the exponential of a junction */
function pnjlim(vn, vo, vt, vc) {
  if (vn > vc && Math.abs(vn - vo) > 2 * vt) { if (vo > 0) { const a = 1 + (vn - vo) / vt; return a > 0 ? vo + vt * Math.log(a) : vc; } return vt * Math.log(vn / vt); }
  return vn;
}
const vcrit = (vt, is) => vt * Math.log(vt / (Math.SQRT2 * is));
/** depletion charge and capacitance */
export function depl(v, C0, V, M, FC) {
  if (!C0) return [0, 0];
  if (v < FC * V) { const a = 1 - v / V, s = a ** -M; return [V * C0 * (1 - a * s) / (1 - M), C0 * s]; }
  const f1 = V * (1 - (1 - FC) ** (1 - M)) / (1 - M), f2 = (1 - FC) ** (1 + M), f3 = 1 - FC * (1 + M), a = FC * V;
  return [C0 * (f1 + (f3 * (v - a) + M / (2 * V) * (v * v - a * a)) / f2), C0 / f2 * (f3 + M * v / V)];
}

/* ---------- models ---------- */
const DEF = {
  D: { IS: 1e-14, N: 1, ISR: 0, NR: 2, IKF: Infinity, RS: 0, BV: Infinity, IBV: 1e-10, NBV: 1, IBVL: 0, NBVL: 1, TT: 0, CJO: 0, VJ: 1, M: 0.5, FC: 0.5, EG: 1.11, XTI: 3, TIKF: 0, TBV1: 0, TBV2: 0, TRS1: 0, TRS2: 0, KF: 0, AF: 1 },
  NPN: { IS: 1e-16, BF: 100, NF: 1, VAF: Infinity, IKF: Infinity, ISE: 0, NE: 1.5, BR: 1, NR: 1, VAR: Infinity, IKR: Infinity, ISC: 0, NC: 2, NK: 0.5, RB: 0, RBM: null, RE: 0, RC: 0, CJE: 0, VJE: 0.75, MJE: 0.33, TF: 0, XTF: 0, VTF: Infinity, ITF: 0, PTF: 0, CJC: 0, VJC: 0.75, MJC: 0.33, XCJC: 1, TR: 0, CJS: 0, VJS: 0.75, MJS: 0, FC: 0.5, EG: 1.11, XTB: 0, XTI: 3, KF: 0, AF: 1, IRB: Infinity, ISS: 0 },
  NMOS: { LEVEL: 1, VTO: 0, KP: null, GAMMA: null, PHI: null, LAMBDA: 0, RD: 0, RS: 0, RDS: Infinity, RSH: 0, IS: 1e-14, JS: 0, PB: 0.8, CBD: 0, CBS: 0, CJ: 0, CJSW: 0, MJ: 0.5, MJSW: 0.33, FC: 0.5, CGSO: 0, CGDO: 0, CGBO: 0, TOX: null, UO: 600, NSUB: 0, LD: 0, WD: 0, L: null, W: null, N: 1, KF: 0, AF: 1, TT: 0, RG: 0, RB: 0 },
  NJF: { VTO: -2, BETA: 1e-4, LAMBDA: 0, IS: 1e-14, N: 1, RD: 0, RS: 0, CGS: 0, CGD: 0, PB: 1, M: 0.5, FC: 0.5, VTOTC: 0, BETATCE: 0, XTI: 3, EG: 1.11, KF: 0, AF: 1 },
  RES: { R: 1, TC1: 0, TC2: 0, TCE: 0 }, CAP: { C: 1, VC1: 0, VC2: 0, TC1: 0, TC2: 0 }, IND: { L: 1, IL1: 0, IL2: 0, TC1: 0, TC2: 0 },
  VSWITCH: { RON: 1, ROFF: 1e6, VON: 1, VOFF: 0 }, ISWITCH: { RON: 1, ROFF: 1e6, ION: 1e-3, IOFF: 0 },
};
const ALIAS = { PNP: 'NPN', LPNP: 'NPN', PMOS: 'NMOS', PJF: 'NJF', R: 'RES', C: 'CAP', L: 'IND', SW: 'VSWITCH', CSW: 'ISWITCH' };
const RENAME = { NPN: { PE: 'VJE', ME: 'MJE', PC: 'VJC', MC: 'MJC', PS: 'VJS', MS: 'MJS', VA: 'VAF', VB: 'VAR', IK: 'IKF', C2: 'ISE', JLE: 'ISE', JLC: 'ISC', CCS: 'CJS' }, D: { CJ0: 'CJO', PB: 'VJ', IK: 'IKF' }, NMOS: { VT0: 'VTO', U0: 'UO' }, NJF: { VT0: 'VTO' } };
const ZEROINF = { NPN: ['VAF', 'VAR', 'IKF', 'IKR', 'VTF', 'IRB'], D: ['IKF', 'BV'] };        // SPICE reads 0 here as "not given"
const LIMITED = { NPN: ['PTF', 'IRB', 'ISS'], NMOS: ['RDS', 'RG', 'RB'] };
export function makeModel(name, type, p, e) {
  const kind = ALIAS[type] || type, d = DEF[kind];
  if (!d) throw new SpiceError(`The model type ${type} (${name}) is not supported`, e.line);
  const m = { ...d }, rn = RENAME[kind] || {};
  for (const [k, v] of Object.entries(p)) m[rn[k] || k] = v;
  for (const k of ZEROINF[kind] || []) if (m[k] === 0) m[k] = Infinity;
  if (p.LEVEL !== undefined && kind === 'NMOS') {
    if (p.LEVEL > 3) throw new SpiceError(`${name}: MOSFET LEVEL=${p.LEVEL} (BSIM and later) is not available; use a LEVEL 1 model`, e.line);
    if (p.LEVEL > 1) e.warn(`${name}: the LEVEL ${p.LEVEL} MOSFET model is computed with the LEVEL 1 equations, so its currents will differ from PSpice's`);
  } else if (p.LEVEL > 1 && p.LEVEL !== undefined && kind !== 'NMOS') e.warn(`${name}: LEVEL=${p.LEVEL} is computed as LEVEL 1`);
  for (const k of LIMITED[kind] || []) if (p[k] && Number.isFinite(p[k])) e.warn(`${name}: the parameter ${k} is ignored`);
  if (kind === 'VSWITCH' && (p.VT !== undefined || p.VH !== undefined)) { m.VON = (p.VT || 0) + Math.abs(p.VH || 0); m.VOFF = (p.VT || 0) - Math.abs(p.VH || 0); if (m.VON === m.VOFF) { m.VON += 1e-3; m.VOFF -= 1e-3; } else e.warn(`${name}: the switch changes smoothly between VT−VH and VT+VH, without hysteresis`); }
  Object.assign(m, { name, type, kind, pol: /^(PNP|LPNP|PMOS|PJF)$/.test(type) ? -1 : 1, given: p });
  // temperature: the usual SPICE scaling laws from TNOM to the circuit's temperature
  const T = e.temp + 273.15, T0 = e.tnom + 273.15, r = T / T0, vt = vtAt(e.temp), dT = T - T0;
  m.vt = vt;
  const eg = t => 1.16 - 7.02e-4 * t * t / (t + 1108);
  const pot = V => V * r - 3 * vt * Math.log(r) - eg(T0) * r + eg(T), cj = (C, M, V, Vn) => C * (1 + M * (4e-4 * dT + 1 - Vn / V));
  if (dT) {
    const sat = (I, EG, N, X) => I * Math.exp((r - 1) * EG / (N * vt)) * r ** (X / N);
    if (kind === 'D') { m.IS = sat(m.IS, m.EG, m.N, m.XTI); m.ISR = sat(m.ISR, m.EG, m.NR, m.XTI); m.IKF *= 1 + m.TIKF * dT; m.BV *= 1 + dT * (m.TBV1 + dT * m.TBV2); m.RS *= 1 + dT * (m.TRS1 + dT * m.TRS2); const V = pot(m.VJ); m.CJO = cj(m.CJO, m.M, m.VJ, V); m.VJ = V; }
    if (kind === 'NPN') {
      const b = r ** m.XTB; m.IS = sat(m.IS, m.EG, 1, m.XTI); m.ISE = sat(m.ISE, m.EG, m.NE, m.XTI) / b; m.ISC = sat(m.ISC, m.EG, m.NC, m.XTI) / b; m.BF *= b; m.BR *= b;
      for (const [C, V, M] of [['CJE', 'VJE', 'MJE'], ['CJC', 'VJC', 'MJC'], ['CJS', 'VJS', 'MJS']]) { const W = pot(m[V]); m[C] = cj(m[C], m[M], m[V], W); m[V] = W; }
    }
    if (kind === 'NJF') { m.VTO += m.VTOTC * dT; m.BETA *= 1.01 ** (m.BETATCE * dT); m.IS = sat(m.IS, m.EG, m.N, m.XTI); const V = pot(m.PB); m.CGS = cj(m.CGS, m.M, m.PB, V); m.CGD = cj(m.CGD, m.M, m.PB, V); m.PB = V; }
  }
  if (kind === 'NMOS') {
    const cox = 3.9 * EPS0 / (m.TOX || 1e-7); m.COX = m.TOX ? cox : 0;
    const vt0 = vtAt(e.tnom);
    if (m.KP === null) m.KP = m.TOX ? m.UO * 1e-4 * cox : 2e-5;
    if (m.NSUB > 0) { const ns = m.NSUB * 1e6; if (m.PHI === null) m.PHI = Math.max(0.1, 2 * vt0 * Math.log(ns / 1.45e16)); if (m.GAMMA === null) m.GAMMA = Math.sqrt(2 * Qe * 11.7 * EPS0 * ns) / cox; }
    if (m.PHI === null) m.PHI = 0.6; if (m.GAMMA === null) m.GAMMA = 0;
    if (dT) { m.KP /= r ** 1.5; const ph = pot(m.PHI); m.VTO += m.pol * ((ph - m.PHI) / 2 + m.GAMMA * (Math.sqrt(m.PHI) - Math.sqrt(ph)) * -1) + (eg(T0) - eg(T)) / 2; m.PHI = ph; m.IS *= Math.exp(eg(T0) / vtAt(e.tnom) - eg(T) / vt); m.JS *= Math.exp(eg(T0) / vtAt(e.tnom) - eg(T) / vt); }
  }
  return m;
}

/* ---------- waveforms of independent sources ---------- */
function waveform(kind, a, X) {
  const d = (k, v) => (a[k] === undefined ? v : a[k]);
  if (kind === 'PULSE') {
    const v1 = d(0, 0), v2 = d(1, 0), td = d(2, 0), tr = d(3, 0) || X.tstep, tf = d(4, 0) || X.tstep, pw = d(5, X.tstop) || (a[5] === 0 ? 0 : X.tstop), per = d(6, 0) || X.tstop, one = d(6, 0) === 0;
    const edges = [0, tr, tr + pw, tr + pw + tf];
    return {
      at: t => { let s = t - td; if (s <= 0) return v1; if (!one) s -= per * Math.floor(s / per + 1e-12); if (s < 0) s = 0; return s < tr ? v1 + (v2 - v1) * s / tr : s <= tr + pw ? v2 : s < tr + pw + tf ? v2 + (v1 - v2) * (s - tr - pw) / tf : v1; },
      next: t => { const s = t - td, k0 = one || s < 0 ? 0 : Math.floor(s / per); for (let k = Math.max(0, k0 - 1); k <= k0 + 1; k++) { for (const e of edges) { const b = td + k * per + e; if (b > t * (1 + 1e-13) + 1e-9 * Math.min(tr, tf) && (one || e < per * (1 + 1e-9))) return b; } if (one) break; } return Infinity; }, maxstep: Infinity,
    };
  }
  if (kind === 'SIN' || kind === 'SINE') {
    const v0 = d(0, 0), va = d(1, 0), f = d(2, 0) || 1 / X.tstop, td = d(3, 0), th = d(4, 0), ph = d(5, 0) * Math.PI / 180;
    return { at: t => (t <= td ? v0 + va * Math.sin(ph) : v0 + va * Math.exp(-(t - td) * th) * Math.sin(2 * Math.PI * f * (t - td) + ph)), next: t => (t < td ? td : Infinity), maxstep: 1 / f / 40, f };
  }
  if (kind === 'EXP') {
    const v1 = d(0, 0), v2 = d(1, 0), t1 = d(2, 0), c1 = d(3, 0) || X.tstep, t2 = a[4] === undefined ? t1 + X.tstep : a[4], c2 = d(5, 0) || X.tstep;
    return { at: t => v1 + (t > t1 ? (v2 - v1) * (1 - Math.exp(-(t - t1) / c1)) : 0) + (t > t2 ? (v1 - v2) * (1 - Math.exp(-(t - t2) / c2)) : 0), next: t => (t < t1 ? t1 : t < t2 ? t2 : Infinity), maxstep: Infinity };
  }
  if (kind === 'SFFM') { const v0 = d(0, 0), va = d(1, 0), fc = d(2, 0) || 1 / X.tstop, m = d(3, 0), fs = d(4, 0) || 1 / X.tstop; return { at: t => v0 + va * Math.sin(2 * Math.PI * fc * t + m * Math.sin(2 * Math.PI * fs * t)), next: () => Infinity, maxstep: 1 / (fc * (1 + Math.abs(m) * fs / fc)) / 40 }; }
  if (kind === 'PWL') {
    const { rep } = X, T = a, n = T.length >> 1, P = T[2 * n - 2];
    const w = t => (rep && t > P ? t - P * Math.floor(t / P) : t);
    return { at: t => tableAt(w(t), T)[0], next: t => { const k0 = rep ? P * Math.floor(t / P + 1e-12) : 0, s = t - k0; for (let k = 0; k < n; k++) if (T[2 * k] > s + 1e-12 * Math.max(P, Math.abs(t))) return k0 + T[2 * k]; return rep ? k0 + P + (T[0] || 0) : Infinity; }, maxstep: Infinity };
  }
  throw new SpiceError(`The waveform ${kind} is not known`);
}
const WAVES = new Set(['PULSE', 'SIN', 'SINE', 'EXP', 'PWL', 'SFFM']);

/* ---------- elements ---------- */
export function makeDevice(e) {
  const { type, name, w, N, val } = e, need = (k, what) => { if (w.length < k) throw new SpiceError(`${name} needs ${what}`); };
  const eq = k => (w[k] === '=' ? k + 1 : k);                                  // skip an optional =
  const opt = key => { const k = w.findIndex((x, i) => up(x) === key && w[i + 1] === '='); return k < 0 ? undefined : w[k + 2]; };
  const cut = k => { const j = w.findIndex((x, i) => i > k && w[i + 1] === '='); return j < 0 ? w.length : j; };
  switch (type) {
    case 'R': {
      need(3, 'two nodes and a value'); let r, tc1 = 0, tc2 = 0; const end = cut(1); let k = 2;
      if (w[k][0] !== '{' && Number.isNaN(parseNum(w[k])) && end > 3) { const m = e.model(w[k]); if (m.kind !== 'RES') throw new SpiceError(`${m.name} is not a resistor model`); r = val(w[k + 1]) * m.R; tc1 = m.TC1; tc2 = m.TC2; if (m.TCE) r *= 1.01 ** (m.TCE * (e.temp - e.tnom)); } else r = val(w[eq(k)]);
      if (/^\d+(\.\d+)?(M|[Mm]ohms?)$/.test(w[k])) e.warn(`${name} = ${w[k]} is ${w[k].replace(/m.*/i, '')} milli-ohm. In SPICE, M is milli; mega is MEG.`);
      const tc = w.findIndex((x, i) => up(x) === 'TC' && w[i + 1] === '='); if (tc >= 0) { tc1 = val(w[tc + 2]); if (w[tc + 3] !== undefined && w[tc + 4] !== '=') tc2 = val(w[tc + 3]); }
      const dT = e.temp - e.tnom; r *= 1 + dT * (tc1 + dT * tc2); if (r === 0) throw new SpiceError(`${name} is zero ohms; PSpice does not allow that. Use a small value or a 0 V source`);
      const D = new Dev(name, [N(w[0]), N(w[1])]); D.linear = true; D.value = r; const g = 1 / r;
      D.eval = v => { const i = g * (v[0] - v[1]); D.I[0] = i; D.I[1] = -i; D.G[0] = D.G[3] = g; D.G[1] = D.G[2] = -g; };
      D.noise = () => [{ a: 0, b: 1, S: 4 * Kb * (e.temp + 273.15) * Math.abs(g), what: name }];
      return D;
    }
    case 'C': {
      need(3, 'two nodes and a value'); let c, m = null; const end = cut(1); let k = 2;
      if (w[k][0] !== '{' && Number.isNaN(parseNum(w[k])) && end > 3) { m = e.model(w[k]); if (m.kind !== 'CAP') throw new SpiceError(`${m.name} is not a capacitor model`); const dT = e.temp - e.tnom; c = val(w[k + 1]) * m.C * (1 + dT * (m.TC1 + dT * m.TC2)); } else c = val(w[eq(k)]);
      if (/^\d+(\.\d+)?(F|[Ff]arads?)$/.test(w[k])) e.warn(`${name} = ${w[k]} is ${w[k].replace(/f.*/i, '')} femtofarad. In SPICE, F is femto; write 1 for one farad.`);
      const D = new Dev(name, [N(w[0]), N(w[1])]); D.hasQ = true; D.linear = !m || (!m.VC1 && !m.VC2); D.value = c; const ic = opt('IC'); if (ic !== undefined) D.ic = val(ic);
      D.eval = v => { const u = v[0] - v[1]; D.clear(); if (D.linear) D.cap(0, 1, c * u, c); else D.cap(0, 1, c * u * (1 + u * (m.VC1 / 2 + u * m.VC2 / 3)), c * (1 + u * (m.VC1 + u * m.VC2))); };
      D.setIC = () => { const v = new Float64Array([D.ic || 0, 0]); D.eval(v); };
      return D;
    }
    case 'L': {
      need(3, 'two nodes and a value'); let L; const end = cut(1); const k = 2;
      if (w[k][0] !== '{' && Number.isNaN(parseNum(w[k])) && end > 3) { const m = e.model(w[k]); if (m.kind !== 'IND') throw new SpiceError(`${m.name} is not an inductor model`); L = val(w[k + 1]) * m.L; } else L = val(w[eq(k)]);
      const D = new Dev(name, [N(w[0]), N(w[1])], 1); D.hasQ = true; D.linear = true; D.value = L; D.branch = 2; const ic = opt('IC'); if (ic !== undefined) D.ic = val(ic);
      D.eval = v => { D.clear(); const { I, G, Q, C } = D; I[0] = v[2]; I[1] = -v[2]; G[2] = 1; G[5] = -1; I[2] = v[0] - v[1]; G[6] = 1; G[7] = -1; Q[2] = -L * v[2]; C[8] = -L; };
      D.setIC = () => D.eval(new Float64Array([0, 0, D.ic || 0]));
      return D;
    }
    case 'K': {
      let k = w.findIndex(x => x[0] === '{' || !Number.isNaN(parseNum(x))); if (k < 2) throw new SpiceError(`${name} needs two or more inductors and a coupling`);
      const Ls = w.slice(0, k).map(up), kc = val(w[k]); if (w.length > k + 1) throw new SpiceError(`${name}: magnetic core models are not supported, only linear coupling`);
      if (Math.abs(kc) > 1) throw new SpiceError(`${name}: the coupling must be between −1 and 1`);
      const D = new Dev(name, []); D.linear = true; D.hasQ = true; D.terms = [];
      D.link = ckt => {
        const L = Ls.map(n => { const d = ckt.byName.get(e.prefix + n); if (!d || d.type !== 'L') throw new SpiceError(`${name}: there is no inductor ${n}`, D.line); return d; }), n = L.length;
        D.n = L.map(d => d.n[2]); D.k = n; D.I = new Float64Array(n); D.G = new Float64Array(n * n); D.Q = new Float64Array(n); D.C = new Float64Array(n * n); D.h = new Float64Array(n); D.v = new Float64Array(n);
        const M = []; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (i !== j) M.push([i, j, kc * Math.sqrt(L[i].value * L[j].value)]);
        D.eval = v => { D.Q.fill(0); for (const [i, j, m] of M) { D.Q[i] -= m * v[j]; D.C[i * n + j] = -m; } };
        D.setIC = () => D.eval(Float64Array.from(L.map(d => d.ic || 0)));
      };
      return D;
    }
    case 'V': case 'I': {
      need(2, 'two nodes'); const V = type === 'V', D = new Dev(name, [N(w[0]), N(w[1])], V ? 1 : 0); D.linear = true; D.source = true; if (V) D.branch = 2;
      let k = 2, dc = null; D.acm = 0; D.acp = 0; let wave = null;
      while (k < w.length) {
        const u = up(w[k]);
        if (u === 'DC') { k = eq(k + 1); dc = val(w[k++]); }
        else if (u === 'AC') { k = eq(k + 1); D.acm = 1; if (k < w.length && !WAVES.has(up(w[k])) && !/^(DC|TRAN)$/i.test(w[k])) { D.acm = val(w[k++]); if (k < w.length && !WAVES.has(up(w[k])) && !/^(DC|TRAN)$/i.test(w[k])) D.acp = val(w[k++]); } }
        else if (u === 'TRAN' || u === '=') k++;
        else if (WAVES.has(u)) {
          k++; const a = []; let rep = false, ts = 1, vs = 1;
          while (k < w.length && !/^(DC|AC)$/i.test(w[k])) { const x = up(w[k]); if (u === 'PWL' && x === 'REPEAT') { rep = true; k++; if (/^FOREVER$/i.test(w[k])) k++; else throw new SpiceError(`${name}: only REPEAT FOREVER is supported`); continue; } if (x === 'ENDREPEAT') { k++; continue; } if (x === 'TIME_SCALE_FACTOR' || x === 'VALUE_SCALE_FACTOR') { const f = val(w[eq(k + 1)]); if (x[0] === 'T') ts = f; else vs = f; k = eq(k + 1) + 1; continue; } if (x === 'FILE') throw new SpiceError(`${name}: PWL FILE is not supported; put the points in the netlist`); a.push(val(w[k++])); }
          if (u === 'PWL') { if (a.length < 2 || a.length % 2) throw new SpiceError(`${name}: PWL needs pairs of time and value`); for (let j = 0; j < a.length; j += 2) { a[j] *= ts; a[j + 1] *= vs; if (j && a[j] < a[j - 2]) throw new SpiceError(`${name}: the times of PWL must increase`); if (j && a[j] === a[j - 2]) a[j] += 1e-12 * (a[a.length - 2] * ts || 1); } }
          wave = { kind: u, a, rep };
        } else if (dc === null) dc = val(w[k++]); else throw new SpiceError(`${name}: "${w[k]}" is not expected here`);
      }
      if (e.src !== undefined) dc = e.src;
      D.tranSetup = X => { D.wave = wave && e.src === undefined ? waveform(wave.kind, wave.a, { ...X, rep: wave.rep }) : null; };
      D.tranSetup({ tstep: 1e-9, tstop: 1 });
      // without a DC value the bias point uses the waveform at time 0
      D.dc = dc; D.dcv = () => (D.dc !== null ? D.dc : D.wave ? D.wave.at(0) : 0); D.time = ctx => (ctx.tran && D.wave ? D.wave.at(ctx.time) : D.dcv()) * ctx.src;
      if (V) D.eval = (v, ctx) => { const { I, G } = D; I[0] = v[2]; I[1] = -v[2]; G[2] = 1; G[5] = -1; I[2] = v[0] - v[1] - D.time(ctx); G[6] = 1; G[7] = -1; };
      else D.eval = (v, ctx) => { const i = D.time(ctx); D.I[0] = i; D.I[1] = -i; };
      return D;
    }
    case 'E': case 'G': case 'F': case 'H': case 'B': return controlled(e);
    case 'S': case 'W': {
      const S = type === 'S'; need(S ? 5 : 4, S ? 'four nodes and a model' : 'two nodes, a controlling source and a model');
      const m = e.model(w[S ? 4 : 3]); if (m.kind !== (S ? 'VSWITCH' : 'ISWITCH')) throw new SpiceError(`${m.name} is not a switch model`);
      const D = new Dev(name, S ? [N(w[0]), N(w[1]), N(w[2]), N(w[3])] : [N(w[0]), N(w[1])], 0), on = S ? m.VON : m.ION, off = S ? m.VOFF : m.IOFF;
      if (!S) D.link = ckt => { const c = branchOf(ckt, e.prefix + up(w[2]), name, D.line); D.n = [D.n[0], D.n[1], c]; grow(D, 3); };
      const Lm = Math.log(Math.sqrt(m.RON * m.ROFF)), Lr = Math.log(m.RON / m.ROFF), xm = (on + off) / 2, xd = on - off;
      D.eval = v => {
        const x = S ? v[2] - v[3] : v[2], s = (x - xm) / xd; let g, dg = 0;
        if (s >= 0.5) g = 1 / m.RON; else if (s <= -0.5) g = 1 / m.ROFF; else { g = Math.exp(-(Lm + Lr * (1.5 * s - 2 * s ** 3))); dg = -g * Lr * (1.5 - 6 * s * s) / xd; }
        const u = v[0] - v[1], { I, G, k } = D; G.fill(0); I[0] = g * u; I[1] = -g * u; D.g(0, 1, g); if (dg) { G[2] += dg * u; G[k + 2] -= dg * u; if (S) { G[3] -= dg * u; G[k + 3] += dg * u; } }
        D.op = { R: 1 / g };
      };
      return D;
    }
    case 'T': {
      need(4, 'four nodes'); const p = k => opt(k); const z = p('Z0') ?? p('ZO'); if (z === undefined) throw new SpiceError(`${name} needs Z0 and TD (or F); lossy lines are not supported`);
      const Z = val(z), td = p('TD') !== undefined ? val(p('TD')) : p('F') !== undefined ? (p('NL') !== undefined ? val(p('NL')) : 0.25) / val(p('F')) : NaN; if (!(td > 0)) throw new SpiceError(`${name} needs TD, or F and NL`);
      const D = new Dev(name, [N(w[0]), N(w[1]), N(w[2]), N(w[3])], 2); D.linear = true; D.TD = td; D.terms = ['A+', 'A-', 'B+', 'B-']; D.hist = [];
      const at = (t, j) => { const h = D.hist; if (!h.length) return 0; if (t <= h[0][0]) return h[0][j]; let lo = 0, hi = h.length - 1; if (t >= h[hi][0]) return h[hi][j]; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (h[m][0] <= t) lo = m; else hi = m; } const s = (t - h[lo][0]) / (h[hi][0] - h[lo][0]); return h[lo][j] + s * (h[hi][j] - h[lo][j]); };
      D.eval = (v, ctx) => {
        const { I, G } = D; I[0] = v[4]; I[1] = -v[4]; I[2] = v[5]; I[3] = -v[5]; G.fill(0); G[4] = 1; G[10] = -1; G[17] = 1; G[23] = -1;
        const a = 24, b = 30; G[a] = 1; G[a + 1] = -1; G[a + 4] = -Z; G[b + 2] = 1; G[b + 3] = -1; G[b + 5] = -Z; I[4] = v[0] - v[1] - Z * v[4]; I[5] = v[2] - v[3] - Z * v[5];
        if (ctx.tran && !ctx.t0) { I[4] -= at(ctx.time - td, 2); I[5] -= at(ctx.time - td, 1); }
        else if (!ctx.ac) { I[4] -= v[2] - v[3] + Z * v[5]; G[a + 2] = -1; G[a + 3] = 1; G[a + 5] = -Z; I[5] -= v[0] - v[1] + Z * v[4]; G[b] = -1; G[b + 1] = 1; G[b + 4] = -Z; }
      };
      D.push = t => { const v = D.v; D.hist.push([t, v[0] - v[1] + Z * v[4], v[2] - v[3] + Z * v[5]]); };
      D.acExtra = (w0, add) => { const c = -Math.cos(w0 * td), s = Math.sin(w0 * td); for (const [r, p1, p2, b] of [[4, 2, 3, 5], [5, 0, 1, 4]]) { add(r, p1, c, s); add(r, p2, -c, -s); add(r, b, Z * c, Z * s); } };
      return D;
    }
    case 'D': return diode(e);
    case 'Q': return bjt(e);
    case 'M': return mosfet(e);
    case 'J': return jfet(e);
  }
  throw new SpiceError(`${name}: elements of type ${type} are not supported${type === 'U' ? ' (digital parts)' : type === 'Z' ? ' (IGBTs)' : ''}`);
}
function grow(D, k) { D.k = k; D.I = new Float64Array(k); D.G = new Float64Array(k * k); D.Q = new Float64Array(k + D.rates); D.C = new Float64Array(k * k); D.h = new Float64Array(k + D.rates); D.v = new Float64Array(k); }
function branchOf(ckt, name, who, line) { const d = ckt.byName.get(name); if (!d || d.branch === undefined) throw new SpiceError(`${who}: the controlling current must flow through a voltage source, and there is no source ${name}`, line); return d.n[d.branch]; }

/** E, G, F, H with a gain, POLY, VALUE or TABLE, and B with V= or I=: one behavioural element */
function controlled(e) {
  const { type, name, w, N, val } = e; if (w.length < 3) throw new SpiceError(`${name} is incomplete`);
  let volt = type === 'E' || type === 'H'; const byI = type === 'F' || type === 'H';
  const num = x => ({ t: 'num', v: x }), mul = (a, b) => ({ t: 'bin', op: '*', a, b }), add = (a, b) => ({ t: 'bin', op: '+', a, b });
  let tree, gain = null; const k = 2, u = up(w[k]), ex = i => { const x = w[i]; if (x === undefined) throw new SpiceError(`${name}: an expression is missing`); return parseExpr(x[0] === '{' ? x.slice(1, -1) : x, 0); };
  if (type === 'B') { if (!/^[VI]$/.test(u) || w[k + 1] !== '=') throw new SpiceError(`${name} should be B… n+ n− V={expression} or I={expression}`); volt = u === 'V'; tree = ex(k + 2); }
  else if (u === 'VALUE') tree = ex(w[k + 1] === '=' ? k + 2 : k + 1);
  else if (u === 'TABLE') { let j = k + 1; if (w[j] === '=') j++; const x = ex(j++); if (w[j] === '=') j++; const T = w.slice(j).map(q => num(val(q))); if (T.length < 4 || T.length % 2) throw new SpiceError(`${name}: TABLE needs pairs of points`); tree = { t: 'call', f: 'TABLE', args: [x, ...T] }; }
  else if (u === 'LAPLACE' || u === 'FREQ' || u === 'CHEBYSHEV') throw new SpiceError(`${name}: ${u} sources are not supported yet`);
  else {
    let j = k, n = 1, poly = false; const m = /^POLY(\d*)$/.exec(u); if (m) { poly = true; j++; n = m[1] ? +m[1] : +w[j++]; }
    const X = []; for (let q = 0; q < n; q++) { if (byI) X.push({ t: 'out', f: 'I', args: [up(w[j++] || '')] }); else { X.push({ t: 'out', f: 'V', args: [up(w[j] || ''), up(w[j + 1] || '')] }); j += 2; } }
    const c = w.slice(j).filter(x => x !== '=').map(val); if (!c.length) throw new SpiceError(`${name} has no gain`);
    if (!poly) { gain = c[0]; tree = mul(num(c[0]), X[0]); } else {
      if (c.length === 1) c.unshift(0);                                         // a single coefficient is the linear one
      let idx = [[]], q = 0; tree = num(0);
      while (q < c.length) { for (const ix of idx) { if (q >= c.length) break; const cv = c[q++]; if (cv) tree = add(tree, ix.reduce((a, i) => mul(a, X[i]), num(cv))); } const nx = []; for (const ix of idx) for (let i = ix.length ? ix[ix.length - 1] : 0; i < n; i++) nx.push([...ix, i]); idx = nx; }
    }
  }
  const D = new Dev(name, [N(w[0]), N(w[1])], volt ? 1 : 0); if (volt) D.branch = 2; D.linear = gain !== null;
  const P = compileAD(tree, e.scope); const o0 = volt ? 3 : 2;
  const nodesOf = P.vars.map(q => { if (q.f === 'V' && q.args.length <= 2) return [N(q.args[0], true), q.args[1] !== undefined ? N(q.args[1], true) : -1]; if (q.f === 'I' && q.args.length === 1) return null; throw new SpiceError(`${name}: ${q.f}(${q.args}) cannot control a source; use V(node), V(a,b) or I(Vsource)`); });
  const x = new Float64Array(P.vars.length);
  D.link = ckt => { const loc = []; D.pos = nodesOf.map((q, i) => { if (q) { loc.push(q[0], q[1]); return [o0 + loc.length - 2, o0 + loc.length - 1]; } loc.push(branchOf(ckt, e.prefix + P.vars[i].args[0], name, D.line)); return [o0 + loc.length - 1, -1]; }); D.n = [...D.n.slice(0, o0), ...loc]; grow(D, o0 + loc.length); };
  D.eval = (v, ctx) => {
    const { I, G, k: n } = D; for (let i = 0; i < x.length; i++) { const [a, b] = D.pos[i]; x[i] = v[a] - (b >= 0 ? v[b] : 0); }
    const f = P.run(x, ctx.tran ? ctx.time : 0), s = D.linear ? 1 : ctx.src; I.fill(0); G.fill(0);
    if (volt) { I[0] = v[2]; I[1] = -v[2]; G[2] = 1; G[n + 2] = -1; I[2] = v[0] - v[1] - f * s; G[2 * n] = 1; G[2 * n + 1] = -1; } else { I[0] = f * s; I[1] = -f * s; }
    for (let i = 0; i < x.length; i++) { const g = P.grad[i] * s, [a, b] = D.pos[i]; for (const [row, sg] of volt ? [[2, -1]] : [[0, 1], [1, -1]]) { G[row * n + a] += sg * g; if (b >= 0) G[row * n + b] -= sg * g; } }
  };
  D.controls = true; return D;
}

function diode(e) {
  const { name, w, N, val } = e; if (w.length < 3) throw new SpiceError(`${name} needs two nodes and a model`);
  const m = e.model(w[2]); if (m.kind !== 'D') throw new SpiceError(`${m.name} is not a diode model`);
  const ar = w[3] !== undefined && w[4] !== '=' ? val(w[3]) : 1, rs = m.RS / ar, D = new Dev(name, [N(w[0]), N(w[1])], rs ? 1 : 0), A = rs ? 2 : 0, B = 1, vt = m.vt, nv = m.N * vt, IS = m.IS * ar, IKF = m.IKF * ar, vc = vcrit(nv, IS);
  D.hasQ = !!(m.CJO || m.TT); D.junction = true; let old = 0;
  D.eval = (v, ctx) => {
    let u = v[A] - v[B]; const u0 = u;
    if (ctx.first) u = vc; else if (Number.isFinite(m.BV) && u < Math.min(0, 10 * nv - m.BV)) { const nb = m.NBV * vt; const r = -(u + m.BV), ro = -(old + m.BV); u = -(m.BV + pnjlim(r, ro, nb, vcrit(nb, m.IBV * ar))); } else u = pnjlim(u, old, nv, vc);
    if (Math.abs(u - u0) > 1e-9 + 1e-6 * Math.abs(u)) ctx.limited++; old = u;
    const ex = xexp(u / nv), dex = Math.min(ex, xexp(230)) / nv; let i = IS * (ex - 1), g = IS * dex;
    if (Number.isFinite(IKF) && i > 0) { const kh = Math.sqrt(IKF / (IKF + i)); g *= kh * (1 - 0.5 * i / (IKF + i)); i *= kh; }
    if (m.ISR) { const x = xexp(u / (m.NR * vt)), ir = m.ISR * ar * (x - 1), b = 1 - u / m.VJ, kb = b * b + 0.005, K = kb ** (m.M / 2); i += ir * K; g += m.ISR * ar * x / (m.NR * vt) * K - ir * m.M * K / kb * b / m.VJ; }
    const fw = i, gf = g;
    if (Number.isFinite(m.BV)) { const nb = m.NBV * vt, x = m.IBV * ar * xexp(-(u + m.BV) / nb); i -= x; g += x / nb; if (m.IBVL) { const nl = m.NBVL * vt, y = m.IBVL * ar * xexp(-(u + m.BV) / nl); i -= y; g += y / nl; } }
    i += ctx.gmin * u; g += ctx.gmin;
    D.clear(); const di = i + g * (u0 - u); D.I[A] += di; D.I[B] -= di; D.g(A, B, g);
    if (rs) { const r = (v[0] - v[2]) / rs; D.I[0] += r; D.I[2] -= r; D.g(0, 2, 1 / rs); }
    if (D.hasQ) { const [q, c] = depl(u, m.CJO * ar, m.VJ, m.M, m.FC), Q = q + m.TT * fw, cc = c + m.TT * gf; D.cap(A, B, Q + cc * (u0 - u), cc); D.op = { ID: i, VD: v[0] - v[1], REQ: 1 / g, CAP: cc }; } else D.op = { ID: i, VD: v[0] - v[1], REQ: 1 / g, CAP: 0 };
  };
  D.model = m; D.noise = f => { const i = Math.abs(D.op.ID), o = [{ a: A, b: B, S: 2 * Qe * i + (m.KF ? m.KF * i ** m.AF / f : 0), what: `${name} (shot)` }]; if (rs) o.push({ a: 0, b: 2, S: 4 * Kb * (e.temp + 273.15) / rs, what: `${name} (RS)` }); return o; };
  D.terms = ['1', '2', 'A', 'K']; return D;
}

function bjt(e) {
  const { name, w, N, val } = e; if (w.length < 4) throw new SpiceError(`${name} needs three nodes and a model`);
  // the model name is the last word, or the one before the area; a fourth node is the substrate
  let end = w.length; for (let i = 3; i < w.length; i++) if (w[i + 1] === '=' || /^OFF$/i.test(w[i])) { end = i; break; }
  let mi = end - 1, ar = 1; if (mi > 3 && (w[mi][0] === '{' || !Number.isNaN(parseNum(w[mi])))) { let known = null; try { known = e.model(w[mi]); } catch { /* it is the area */ } if (!known) { ar = val(w[mi]); mi--; } }
  const m = e.model(w[mi]); if (m.kind !== 'NPN') throw new SpiceError(`${m.name} is not a bipolar transistor model`);
  const sub = mi === 4 ? N(w[3]) : -1, RC = m.RC / ar, RB = m.RB / ar, RE = m.RE / ar, RBM = (m.RBM === null ? m.RB : m.RBM) / ar, ext = [N(w[0]), N(w[1]), N(w[2]), sub]; let x = 4;
  const ci = RC ? x++ : 0, bi = RB ? x++ : 1, ei = RE ? x++ : 2, D = new Dev(name, ext, x - 4), s = m.pol, vt = m.vt;
  D.terms = ['C', 'B', 'E', 'S']; D.model = m; D.junction = true; D.hasQ = !!(m.CJE || m.CJC || m.TF || m.TR || m.CJS);
  const IS = m.IS * ar, nf = m.NF * vt, nr = m.NR * vt, ne = m.NE * vt, nc = m.NC * vt, ISE = m.ISE * ar, ISC = m.ISC * ar, IKF = m.IKF * ar, IKR = m.IKR * ar, ITF = m.ITF * ar, vcf = vcrit(nf, IS), vcr = vcrit(nr, IS); let ob = 0, oc = 0;
  D.eval = (v, ctx) => {
    const ube = s * (v[bi] - v[ei]), ubc = s * (v[bi] - v[ci]); let vbe, vbc;
    if (ctx.first) { vbe = vcf; vbc = 0; ctx.limited++; } else { vbe = pnjlim(ube, ob, nf, vcf); vbc = pnjlim(ubc, oc, nr, vcr); if (Math.abs(vbe - ube) > 1e-9 + 1e-6 * Math.abs(vbe) || Math.abs(vbc - ubc) > 1e-9 + 1e-6 * Math.abs(vbc)) ctx.limited++; }
    ob = vbe; oc = vbc;
    const xf = xexp(vbe / nf), xr = xexp(vbc / nr), cap = xexp(230); const cbe = IS * (xf - 1), gbe = IS * Math.min(xf, cap) / nf, cbc = IS * (xr - 1), gbc = IS * Math.min(xr, cap) / nr;
    let cen = 0, gen = 0, ccn = 0, gcn = 0; if (ISE) { const z = xexp(vbe / ne); cen = ISE * (z - 1); gen = ISE * z / ne; } if (ISC) { const z = xexp(vbc / nc); ccn = ISC * (z - 1); gcn = ISC * z / nc; }
    const q1 = 1 / Math.max(1e-6, 1 - vbc / m.VAF - vbe / m.VAR), q2 = cbe / IKF + cbc / IKR, arg = Math.max(1e-12, 1 + 4 * q2), sq = arg ** m.NK, qb = q1 * (1 + sq) / 2;
    const ds = q2 > -0.25 ? 4 * m.NK * sq / arg : 0, qe = q1 * qb / m.VAR + q1 / 2 * ds * gbe / IKF, qc = q1 * qb / m.VAF + q1 / 2 * ds * gbc / IKR;
    const it = (cbe - cbc) / qb, gte = (gbe - it * qe) / qb, gtc = (-gbc - it * qc) / qb;                // transport current and its derivatives
    const ib1 = cbe / m.BF + cen + ctx.gmin * vbe, g1 = gbe / m.BF + gen + ctx.gmin, ib2 = cbc / m.BR + ccn + ctx.gmin * vbc, g2 = gbc / m.BR + gcn + ctx.gmin;
    const db = ube - vbe, dc = ubc - vbc; D.clear(); const { I } = D;
    const iT = s * (it + gte * db + gtc * dc), iE = s * (ib1 + g1 * db), iC = s * (ib2 + g2 * dc);
    I[ci] += iT; I[ei] -= iT; D.t(ci, ei, bi, ei, gte); D.t(ci, ei, bi, ci, gtc);
    I[bi] += iE + iC; I[ei] -= iE; I[ci] -= iC; D.g(bi, ei, g1); D.g(bi, ci, g2);
    if (RC) { const i = (v[0] - v[ci]) / RC; I[0] += i; I[ci] -= i; D.g(0, ci, 1 / RC); } if (RE) { const i = (v[2] - v[ei]) / RE; I[2] += i; I[ei] -= i; D.g(2, ei, 1 / RE); }
    let rb = RB; if (RB) { rb = RBM + (RB - RBM) / qb; const i = (v[1] - v[bi]) / rb; I[1] += i; I[bi] -= i; D.g(1, bi, 1 / rb); }
    let cpi = 0, cmu = 0;
    if (D.hasQ) {
      let c = cbe, gc = gbe, xc = 0;                                             // forward transit charge with XTF, VTF, ITF
      if (m.TF && m.XTF && cbe > 0) { const o = Number.isFinite(m.VTF) ? Math.exp(Math.min(50, vbc / (1.44 * m.VTF))) : 1, z = ITF ? cbe / (cbe + ITF) : 1, A = m.XTF * o * z * z; c = cbe * (1 + A); gc = gbe * (1 + A * (ITF ? 3 - 2 * z : 1)); xc = Number.isFinite(m.VTF) ? cbe * A / (1.44 * m.VTF) : 0; }
      const qf = m.TF * c / qb, gqe = m.TF * (gc - c * qe / qb) / qb, gqc = m.TF * (xc - c * qc / qb) / qb;
      const [q3, c3] = depl(vbe, m.CJE * ar, m.VJE, m.MJE, m.FC), CJC = m.CJC * ar, [q4, c4] = depl(vbc, CJC * m.XCJC, m.VJC, m.MJC, m.FC);
      cpi = gqe + c3; cmu = m.TR * gbc + c4;
      const Qb = q3 + qf, Qc = q4 + m.TR * cbc, { Q } = D, a = s * (Qb + cpi * db + gqc * dc), b = s * (Qc + cmu * dc);
      Q[bi] += a + b; Q[ei] -= a; Q[ci] -= b; D.capx(bi, ei, bi, ei, cpi); D.capx(bi, ei, bi, ci, gqc); D.capx(bi, ci, bi, ci, cmu);
      if (m.XCJC < 1 && CJC) { const u = s * (v[1] - v[ci]), [q, cx] = depl(u, CJC * (1 - m.XCJC), m.VJC, m.MJC, m.FC); D.cap(1, ci, s * q, cx); }
      if (m.CJS) { const u = s * (v[3] - v[ci]), [q, cx] = depl(u, m.CJS * ar, m.VJS, m.MJS, 0); D.cap(3, ci, s * q, cx); }
    }
    const IC = it - ib2, IB = ib1 + ib2, gm = gte + gtc, go = -gtc; D.op = { IB: s * IB, IC: s * IC, VBE: v[1] - v[2], VBC: v[1] - v[0], VCE: v[0] - v[2], BETADC: IC / IB, GM: gm, RPI: 1 / g1, RX: rb, RO: 1 / go, CBE: cpi, CBC: cmu, BETAAC: gm / g1, FT: cpi + cmu ? gm / (2 * Math.PI * (cpi + cmu)) : 0 };
  };
  D.noise = f => { const k4 = 4 * Kb * (e.temp + 273.15), o = [{ a: ci, b: ei, S: 2 * Qe * Math.abs(D.op.IC), what: `${name} (IC shot)` }, { a: bi, b: ei, S: 2 * Qe * Math.abs(D.op.IB) + (m.KF ? m.KF * Math.abs(D.op.IB) ** m.AF / f : 0), what: `${name} (IB)` }]; if (RB) o.push({ a: 1, b: bi, S: k4 / D.op.RX, what: `${name} (RB)` }); if (RC) o.push({ a: 0, b: ci, S: k4 / RC, what: `${name} (RC)` }); if (RE) o.push({ a: 2, b: ei, S: k4 / RE, what: `${name} (RE)` }); return o; };
  return D;
}

const clampStep = (x, o) => { const L = 2 + Math.abs(o); return x > o + L ? o + L : x < o - L ? o - L : x; };
function mosfet(e) {
  const { name, w, N, val, options } = e; if (w.length < 5) throw new SpiceError(`${name} needs four nodes (drain, gate, source, bulk) and a model`);
  const m = e.model(w[4]); if (m.kind !== 'NMOS') throw new SpiceError(`${m.name} is not a MOSFET model`);
  const o = k => { const i = w.findIndex((x, j) => up(x) === k && w[j + 1] === '='); return i < 0 ? undefined : val(w[i + 2]); };
  const mult = o('M') ?? 1, W = ((o('W') ?? m.W ?? options.DEFW) - 2 * m.WD) * mult, L0 = o('L') ?? m.L ?? options.DEFL, L = L0 - 2 * m.LD; if (!(L > 0 && W > 0)) throw new SpiceError(`${name}: L and W must be positive (after 2·LD and 2·WD)`);
  const AD = (o('AD') ?? options.DEFAD) * mult, AS = (o('AS') ?? options.DEFAS) * mult, PD = (o('PD') ?? 0) * mult, PS = (o('PS') ?? 0) * mult, RD = m.RD ? m.RD / mult : m.RSH * (o('NRD') ?? 0) / mult, RS = m.RS ? m.RS / mult : m.RSH * (o('NRS') ?? 0) / mult;
  let x = 4; const di = RD ? x++ : 0, si = RS ? x++ : 2, cox = m.COX * W * L, D = new Dev(name, [N(w[0]), N(w[1]), N(w[2]), N(w[3])], x - 4, 3), s = m.pol, vt = m.vt * m.N, beta = m.KP * W / L, sp = Math.sqrt(m.PHI);
  D.terms = ['D', 'G', 'S', 'B']; D.model = m; D.junction = true;
  const isd = m.JS && AD ? m.JS * AD : m.IS * mult, iss = m.JS && AS ? m.JS * AS : m.IS * mult, cbd = m.CBD ? m.CBD * mult : m.CJ * AD, cbs = m.CBS ? m.CBS * mult : m.CJ * AS, csd = m.CJSW * PD, css = m.CJSW * PS, cgso = m.CGSO * W, cgdo = m.CGDO * W, cgbo = m.CGBO * L * mult;
  D.hasQ = !!(cox || cbd || cbs || csd || css || cgso || cgdo || cgbo); D.rs = [{ p: 1, n: si, c: 0 }, { p: 1, n: di, c: 0 }, { p: 1, n: 3, c: 0 }]; let og = 0, od = 0, obs = 0, obd = 0;
  D.eval = (v, ctx) => {
    let ugs = s * (v[1] - v[si]), uds = s * (v[di] - v[si]), ubs = s * (v[3] - v[si]); const u0 = [ugs, uds, ubs];
    if (ctx.first) { ugs = s * m.VTO + 0.1; uds = 0; ubs = 0; ctx.limited++; } else { ugs = clampStep(ugs, og); uds = clampStep(uds, od); if (uds >= 0) ubs = pnjlim(ubs, obs, vt, vcrit(vt, iss)); else ubs = pnjlim(ubs - uds, obd, vt, vcrit(vt, isd)) + uds; if (Math.abs(ugs - u0[0]) + Math.abs(uds - u0[1]) + Math.abs(ubs - u0[2]) > 1e-9 + 1e-6 * (Math.abs(ugs) + Math.abs(uds))) ctx.limited++; }
    og = ugs; od = uds; obs = ubs; obd = ubs - uds;
    const rev = uds < 0, vgs = rev ? ugs - uds : ugs, vds = Math.abs(uds), vbs = rev ? ubs - uds : ubs;           // work with vds ≥ 0; swap drain and source otherwise
    let sg, dsg; if (vbs <= 0) { sg = Math.sqrt(m.PHI - vbs); dsg = -0.5 / sg; } else { sg = sp / (1 + 0.5 * vbs / m.PHI); dsg = -sg * sg / (2 * m.PHI * sp); }
    const von = s * m.VTO + m.GAMMA * (sg - sp), vgst = vgs - von, vd = Math.max(0, vgst); let id = 0, gm = 0, gds = 0, gmb = 0; const B = beta * (1 + m.LAMBDA * vds);
    if (vgst > 0) { if (vds >= vgst) { id = 0.5 * B * vgst * vgst; gm = B * vgst; gds = 0.5 * beta * m.LAMBDA * vgst * vgst; } else { id = B * vds * (vgst - vds / 2); gm = B * vds; gds = B * (vgst - vds) + beta * m.LAMBDA * vds * (vgst - vds / 2); } gmb = -gm * m.GAMMA * dsg; }
    id += ctx.gmin * vds; gds += ctx.gmin;
    D.clear(); const { I, Q } = D, d = rev ? si : di, r = rev ? di : si, dv = [u0[0] - ugs, u0[1] - uds, u0[2] - ubs], w1 = rev ? [dv[0] - dv[1], -dv[1], dv[2] - dv[1]] : dv;
    const it = s * (id + gm * w1[0] + gds * w1[1] + gmb * w1[2]); I[d] += it; I[r] -= it; D.t(d, r, 1, r, gm); D.t(d, r, d, r, gds); D.t(d, r, 3, r, gmb);
    const bd = ubs - uds, xs = xexp(ubs / vt), xd = xexp(bd / vt), cp = xexp(230), i1 = iss * (xs - 1) + ctx.gmin * ubs, g1 = iss * Math.min(xs, cp) / vt + ctx.gmin, i2 = isd * (xd - 1) + ctx.gmin * bd, g2 = isd * Math.min(xd, cp) / vt + ctx.gmin;
    const j1 = s * (i1 + g1 * dv[2]), j2 = s * (i2 + g2 * (dv[2] - dv[1])); I[3] += j1 + j2; I[si] -= j1; I[di] -= j2; D.g(3, si, g1); D.g(3, di, g2);
    if (RD) { const i = (v[0] - v[di]) / RD; I[0] += i; I[di] -= i; D.g(0, di, 1 / RD); } if (RS) { const i = (v[2] - v[si]) / RS; I[2] += i; I[si] -= i; D.g(2, si, 1 / RS); }
    let cgs = 0, cgd = 0, cgb = 0;
    if (D.hasQ) {
      for (const [n, u, c0, c1] of [[si, ubs, cbs, css], [di, bd, cbd, csd]]) { const [q, c] = depl(u, c0, m.PB, m.MJ, m.FC), [q2, c2] = depl(u, c1, m.PB, m.MJSW, m.FC), du = s * (v[3] - v[n]) - u; if (c + c2) D.cap(3, n, s * (q + q2 + (c + c2) * du), c + c2); }
      if (cgso) D.cap(1, si, cgso * (v[1] - v[si]), cgso); if (cgdo) D.cap(1, di, cgdo * (v[1] - v[di]), cgdo); if (cgbo) D.cap(1, 3, cgbo * (v[1] - v[3]), cgbo);
      if (cox) {                                                                 // Meyer's gate capacitances, as in SPICE: currents C(v)·dv/dt
        const ph = m.PHI; if (vgst <= -ph) cgb = cox; else if (vgst <= -ph / 2) cgb = -vgst * cox / ph; else if (vgst <= 0) { cgb = -vgst * cox / ph; cgs = 4 * vgst * cox / (3 * ph) + 2 * cox / 3; } else if (vds >= vd) cgs = 2 * cox / 3; else { const a = 2 * vd - vds, b = vd - vds; cgd = 2 / 3 * cox * (1 - vd * vd / (a * a)); cgs = 2 / 3 * cox * (1 - b * b / (a * a)); }
        if (rev) [cgs, cgd] = [cgd, cgs];
        const K = D.k; [[si, cgs], [di, cgd], [3, cgb]].forEach(([n, c], j) => { D.rs[j].c = c; const u = v[1] - v[n]; Q[K + j] = u; const r2 = ctx.a0 * u + D.h[K + j]; I[1] += c * r2; I[n] -= c * r2; D.g(1, n, c * ctx.a0); });
      }
    }
    D.op = { ID: s * (rev ? -id : id), VGS: v[1] - v[2], VDS: v[0] - v[2], VBS: v[3] - v[2], VTH: s * von, VDSAT: s * vd, GM: gm, GDS: gds, GMB: gmb, CGS: cgs + cgso, CGD: cgd + cgdo, CGB: cgb + cgbo };
  };
  D.acRates = (() => D.rs.map(r => [r.p, r.n, r.c]));
  D.noise = f => { const k4 = 4 * Kb * (e.temp + 273.15), g = D.op.GM + D.op.GDS + D.op.GMB, S = [{ a: di, b: si, S: k4 * 2 / 3 * Math.abs(g) + (m.KF && m.COX ? m.KF * Math.abs(D.op.ID) ** m.AF / (f * m.COX * L * L) : 0), what: `${name} (channel)` }]; if (RD) S.push({ a: 0, b: di, S: k4 / RD, what: `${name} (RD)` }); if (RS) S.push({ a: 2, b: si, S: k4 / RS, what: `${name} (RS)` }); return S; };
  return D;
}

function jfet(e) {
  const { name, w, N, val } = e; if (w.length < 4) throw new SpiceError(`${name} needs three nodes (drain, gate, source) and a model`);
  const m = e.model(w[3]); if (m.kind !== 'NJF') throw new SpiceError(`${m.name} is not a JFET model`);
  const ar = w[4] !== undefined ? val(w[4]) : 1, RD = m.RD / ar, RS = m.RS / ar; let x = 3; const di = RD ? x++ : 0, si = RS ? x++ : 2, D = new Dev(name, [N(w[0]), N(w[1]), N(w[2])], x - 3), s = m.pol, vt = m.N * m.vt, IS = m.IS * ar, vc = vcrit(vt, IS), beta = m.BETA * ar;
  D.terms = ['D', 'G', 'S']; D.model = m; D.junction = true; D.hasQ = !!(m.CGS || m.CGD); let os = 0, od = 0;
  D.eval = (v, ctx) => {
    const u1 = s * (v[1] - v[si]), u2 = s * (v[1] - v[di]); let vgs, vgd; if (ctx.first) { vgs = -1; vgd = -1; ctx.limited++; } else { vgs = clampStep(pnjlim(u1, os, vt, vc), os); vgd = clampStep(pnjlim(u2, od, vt, vc), od); if (Math.abs(vgs - u1) + Math.abs(vgd - u2) > 1e-9 + 1e-6 * (Math.abs(vgs) + Math.abs(vgd))) ctx.limited++; }
    os = vgs; od = vgd; const a = u1 - vgs, b = u2 - vgd;
    const j = (u, n, du) => { const z = xexp(u / vt), i = IS * (z - 1) + ctx.gmin * u, g = IS * Math.min(z, xexp(230)) / vt + ctx.gmin, c = s * (i + g * du); D.I[1] += c; D.I[n] -= c; D.g(1, n, g); return i; };
    D.clear(); const ig = j(vgs, si, a) + j(vgd, di, b), rev = vgs < vgd, g1 = rev ? vgd : vgs, vds = Math.abs(vgs - vgd), vg = g1 - m.VTO; let id = 0, gm = 0, gds = 0; const B = beta * (1 + m.LAMBDA * vds);
    if (vg > 0) { if (vds >= vg) { id = B * vg * vg; gm = 2 * B * vg; gds = beta * m.LAMBDA * vg * vg; } else { id = B * vds * (2 * vg - vds); gm = 2 * B * vds; gds = 2 * B * (vg - vds) + beta * m.LAMBDA * vds * (2 * vg - vds); } } id += ctx.gmin * vds; gds += ctx.gmin;
    const d = rev ? si : di, r = rev ? di : si, dg = rev ? b : a, dd = rev ? a - b : b - a; void dd; const dvds = rev ? (b - a) : (a - b), it = s * (id + gm * dg + gds * dvds); D.I[d] += it; D.I[r] -= it; D.t(d, r, 1, r, gm); D.t(d, r, d, r, gds);
    if (RD) { const i = (v[0] - v[di]) / RD; D.I[0] += i; D.I[di] -= i; D.g(0, di, 1 / RD); } if (RS) { const i = (v[2] - v[si]) / RS; D.I[2] += i; D.I[si] -= i; D.g(2, si, 1 / RS); }
    if (D.hasQ) { const [q1, c1] = depl(vgs, m.CGS * ar, m.PB, m.M, m.FC), [q2, c2] = depl(vgd, m.CGD * ar, m.PB, m.M, m.FC); D.cap(1, si, s * (q1 + c1 * a), c1); D.cap(1, di, s * (q2 + c2 * b), c2); }
    D.op = { ID: s * (rev ? -id : id), IG: s * ig, VGS: v[1] - v[2], VDS: v[0] - v[2], GM: gm, GDS: gds };
  };
  D.noise = f => [{ a: di, b: si, S: 4 * Kb * (e.temp + 273.15) * 2 / 3 * Math.abs(D.op.GM) + (m.KF ? m.KF * Math.abs(D.op.ID) ** m.AF / f : 0), what: `${name} (channel)` }];
  return D;
}
