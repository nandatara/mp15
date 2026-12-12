// Machine state: stack, registers, modes and the keystroke state machine.
// No DOM here. The UI listens through `hooks`.
import { D, zero, getP, setP } from './precision.js';

export const S = {
  x: zero(), y: zero(), z: zero(), t: zero(), last: zero(),
  R: Array.from({ length: 20 }, zero),   // R0–R9, R.0–R.9 (index 10–19)
  disp: 'FIX', n: 4, ang: 'DEG',
  lift: true, on: true,
  // transient keystroke state
  entering: false, ent: null, shift: null, pend: null, error: null,
};

/** The UI replaces these; the engine calls them to talk to the outside world. */
export const hooks = {
  msg: () => {},          // status line text (HTML allowed)
  temp: () => {},         // temporary LCD text (text, ms)
  copy: () => {},         // copy text to clipboard
  precChanged: () => {},  // precision changed
};

export function setPrecision(n) {
  setP(n);
  for (const k of ['x', 'y', 'z', 't', 'last']) S[k] = S[k].toSD(n);
  S.R = S.R.map(v => v.toSD(n));
  hooks.precChanged(n);
}

export function resetAll() {
  Object.assign(S, {
    x: zero(), y: zero(), z: zero(), t: zero(), last: zero(), R: Array.from({ length: 20 }, zero),
    disp: 'FIX', n: 4, ang: 'DEG', lift: true, on: true,
    entering: false, ent: null, shift: null, pend: null, error: null,
  });
  setPrecision(50);
}

/* ---- continuous memory (browser only; silently skipped elsewhere) ---- */
const KEY = 'mp15-state-v1';
export function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify({
      P: getP(), x: S.x + '', y: S.y + '', z: S.z + '', t: S.t + '', last: S.last + '',
      R: S.R.map(String), disp: S.disp, n: S.n, ang: S.ang, lift: S.lift, on: S.on,
    }));
  } catch (e) { /* storage unavailable */ }
}
export function load() {
  try {
    const o = JSON.parse(localStorage.getItem(KEY)); if (!o) return;
    setP(o.P || 50);
    for (const k of ['x', 'y', 'z', 't', 'last']) S[k] = new D(o[k]);
    S.R = o.R.map(v => new D(v));
    Object.assign(S, { disp: o.disp, n: o.n, ang: o.ang, lift: o.lift, on: o.on !== false });
  } catch (e) { /* missing or corrupt: keep defaults */ }
}
