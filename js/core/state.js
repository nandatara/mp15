// Machine state: stack (real and imaginary), registers, matrices, modes, program memory
// and the keystroke state machine. No DOM here. The UI listens through `hooks`.
import { D, zero, getP, setP } from './precision.js';
import { isMat, revive } from './matref.js';

export const NREG = 21;                  // R0–R9, R.0–R.9 (10–19), I (20)
export const REG_I = 20;
export const CX_FLAG = 8;                // flag 8 = complex mode, as on the 15C
export const MATS = ['A', 'B', 'C', 'D', 'E'];
const STK = ['x', 'y', 'z', 't', 'last'];
const IMG = ['xi', 'yi', 'zi', 'ti', 'lasti'];

const freshFin = () => ({ n: zero(), i: zero(), pv: zero(), pmt: zero(), fv: zero(), begin: false, dmy: false, cf: [] });
const FINREG = ['n', 'i', 'pv', 'pmt', 'fv'];
const emptyMats = () => Object.fromEntries(MATS.map(n => [n, { r: 0, c: 0, v: [] }]));
const fresh = () => ({
  x: zero(), y: zero(), z: zero(), t: zero(), last: zero(),
  xi: zero(), yi: zero(), zi: zero(), ti: zero(), lasti: zero(),   // imaginary stack (complex mode)
  R: Array.from({ length: NREG }, zero),
  M: emptyMats(), result: 'C',                                    // matrices A–E and the RESULT matrix
  data: [], fit: 'LIN',                                           // Σ+ data points [x, y] and the curve-fit model
  fin: freshFin(), finFresh: true,                                // financial registers; finFresh: a number was keyed or calculated
  disp: 'FIX', n: 4, ang: 'DEG',
  lift: true, on: true, user: false,
  autoCx: false,                                                  // h AUTO C: switch to complex instead of Error 0
  flags: Array(10).fill(false),
  // program memory: each step is an instruction { op, a, keys }
  symDefs: {},                                                    // labels whose programs the Symbolic tab wrote
  prog: [], pc: 0, rets: [], prgm: false, running: false, paused: false, busy: null,
  // transient keystroke state
  entering: false, ent: null, shift: null, pend: null, error: null,
});

export const S = fresh();
export const isCx = () => S.flags[CX_FLAG];
/** Leave complex mode: clear the imaginary stack. */
export function clearCx() { S.flags[CX_FLAG] = false; for (const k of IMG) S[k] = zero(); }

/** The UI replaces these; the engine calls them to talk to the outside world. */
export const hooks = {
  msg: () => {},          // status line text (HTML allowed)
  temp: () => {},         // temporary LCD text (text, ms)
  showImag: () => {},     // f (i): show the imaginary part of X
  copy: () => {},         // copy text to clipboard
  precChanged: () => {},  // precision changed
  run: null,              // start running a program; set in runner.js to run synchronously (tests)
  pause: () => {},        // PSE inside a running program
};

const sd = (v, n) => isMat(v) ? v : v.toSD(n);
export function setPrecision(n) {
  setP(n);
  for (const k of [...STK, ...IMG]) S[k] = sd(S[k], n);
  S.R = S.R.map(v => sd(v, n));
  for (const m of Object.values(S.M)) m.v = m.v.map(v => v.toSD(n));
  S.data = S.data.map(([x, y]) => [x.toSD(n), y.toSD(n)]);
  for (const k of FINREG) S.fin[k] = S.fin[k].toSD(n);
  S.fin.cf = S.fin.cf.map(c => ({ v: c.v.toSD(n), nj: c.nj }));
  hooks.precChanged(n);
}

export function resetAll() {
  Object.assign(S, fresh());
  setPrecision(50);
}

/* ---- continuous memory (browser only; silently skipped elsewhere) ---- */
const KEY = 'mp15-state-v1';
export function save() {
  try {
    const o = { P: getP(), R: S.R.map(String), disp: S.disp, n: S.n, ang: S.ang, lift: S.lift, on: S.on,
      user: S.user, autoCx: S.autoCx, flags: S.flags, prog: S.prog.map(({ op, a, keys }) => ({ op, a, keys })), symDefs: S.symDefs, result: S.result,
      data: S.data.map(p => p.map(String)), fit: S.fit,
      fin: { ...Object.fromEntries(FINREG.map(k => [k, String(S.fin[k])])), begin: S.fin.begin, dmy: S.fin.dmy, cf: S.fin.cf.map(c => [String(c.v), String(c.nj)]) },
      M: Object.fromEntries(MATS.map(n => [n, { r: S.M[n].r, c: S.M[n].c, v: S.M[n].v.map(String), cx: S.M[n].cx }])) };
    for (const k of [...STK, ...IMG]) o[k] = String(S[k]);
    localStorage.setItem(KEY, JSON.stringify(o));
  } catch (e) { /* storage unavailable */ }
}
export function load() {
  try {
    const o = JSON.parse(localStorage.getItem(KEY)); if (!o) return;
    setP(o.P || 50);
    for (const k of STK) S[k] = revive(D, o[k]);
    for (const k of IMG) if (o[k]) S[k] = new D(o[k]);
    S.R = o.R.map(v => revive(D, v));
    while (S.R.length < NREG) S.R.push(zero());          // phase-1 saves had 20 registers
    Object.assign(S, { disp: o.disp, n: o.n, ang: o.ang, lift: o.lift, on: o.on !== false, user: !!o.user, autoCx: !!o.autoCx });
    if (Array.isArray(o.flags)) S.flags = o.flags;
    if (Array.isArray(o.prog)) S.prog = o.prog;
    if (o.symDefs) S.symDefs = o.symDefs;
    if (o.M) for (const n of MATS) if (o.M[n]) S.M[n] = { r: o.M[n].r, c: o.M[n].c, v: o.M[n].v.map(v => new D(v)), cx: !!o.M[n].cx };
    if (o.result) S.result = o.result;
    if (Array.isArray(o.data)) S.data = o.data.map(([x, y]) => [new D(x), new D(y)]);
    if (o.fit) S.fit = o.fit;
    if (o.fin) {
      for (const k of FINREG) S.fin[k] = new D(o.fin[k] || 0);
      Object.assign(S.fin, { begin: !!o.fin.begin, dmy: !!o.fin.dmy, cf: (o.fin.cf || []).map(([v, nj]) => ({ v: new D(v), nj: new D(nj) })) });
    }
  } catch (e) { /* missing or corrupt: keep defaults */ }
}
