// Machine state: stack, registers, modes, program memory and the keystroke state machine.
// No DOM here. The UI listens through `hooks`.
import { D, zero, getP, setP } from './precision.js';

export const NREG = 21;                  // R0–R9, R.0–R.9 (10–19), I (20)
export const REG_I = 20;

const fresh = () => ({
  x: zero(), y: zero(), z: zero(), t: zero(), last: zero(),
  R: Array.from({ length: NREG }, zero),
  disp: 'FIX', n: 4, ang: 'DEG',
  lift: true, on: true, user: false,
  flags: Array(10).fill(false),
  // program memory: each step is an instruction { op, a, keys }
  prog: [], pc: 0, rets: [], prgm: false, running: false, paused: false, busy: null,
  // transient keystroke state
  entering: false, ent: null, shift: null, pend: null, error: null,
});

export const S = fresh();

/** The UI replaces these; the engine calls them to talk to the outside world. */
export const hooks = {
  msg: () => {},          // status line text (HTML allowed)
  temp: () => {},         // temporary LCD text (text, ms)
  copy: () => {},         // copy text to clipboard
  precChanged: () => {},  // precision changed
  run: null,              // start running a program; set below to run synchronously (tests)
  pause: () => {},        // PSE inside a running program
};

export function setPrecision(n) {
  setP(n);
  for (const k of ['x', 'y', 'z', 't', 'last']) S[k] = S[k].toSD(n);
  S.R = S.R.map(v => v.toSD(n));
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
    localStorage.setItem(KEY, JSON.stringify({
      P: getP(), x: S.x + '', y: S.y + '', z: S.z + '', t: S.t + '', last: S.last + '',
      R: S.R.map(String), disp: S.disp, n: S.n, ang: S.ang, lift: S.lift, on: S.on,
      user: S.user, flags: S.flags, prog: S.prog.map(({ op, a, keys }) => ({ op, a, keys })),
    }));
  } catch (e) { /* storage unavailable */ }
}
export function load() {
  try {
    const o = JSON.parse(localStorage.getItem(KEY)); if (!o) return;
    setP(o.P || 50);
    for (const k of ['x', 'y', 'z', 't', 'last']) S[k] = new D(o[k]);
    S.R = o.R.map(v => new D(v));
    while (S.R.length < NREG) S.R.push(zero());          // phase-1 saves had 20 registers
    Object.assign(S, { disp: o.disp, n: o.n, ang: o.ang, lift: o.lift, on: o.on !== false, user: !!o.user });
    if (Array.isArray(o.flags)) S.flags = o.flags;
    if (Array.isArray(o.prog)) S.prog = o.prog;
  } catch (e) { /* missing or corrupt: keep defaults */ }
}
