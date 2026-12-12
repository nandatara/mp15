// RPN stack primitives, number entry and the unary/binary wrappers every function uses.
import { D, zero, done, getP } from './precision.js';
import { S } from './state.js';

function parseEnt() {
  const e = S.ent, m = e.m || '0';
  return new D((e.neg ? '-' : '') + m + (e.exp !== null ? 'e' + (e.eneg ? '-' : '') + (e.exp || '0') : ''));
}
/** End number entry, so X holds the typed value. */
export function finalize() { if (S.entering) { S.x = parseEnt().toSD(getP()); S.entering = false; S.ent = null; } }
export function liftStack() { S.t = S.z; S.z = S.y; S.y = S.x; }
/** Put v in X, lifting the stack if stack lift is enabled. */
export function push(v) { if (S.lift) liftStack(); S.x = v; S.lift = true; }

/** Wrap f(x) as a keystroke: saves LSTx, replaces X. */
export const unary = fn => () => { finalize(); const x = S.x; const r = done(fn(x)); S.last = x; S.x = r; S.lift = true; };
/** Wrap f(y, x) as a keystroke: saves LSTx, drops the stack. */
export const binary = fn => () => {
  finalize(); const x = S.x, y = S.y; const r = done(fn(y, x));
  S.last = x; S.x = r; S.y = S.z; S.z = S.t; S.lift = true;
};
/** Wrap a constant or generator as a keystroke that pushes its value. */
export const pushC = f => () => { finalize(); push(done(f())); };

/* ---- number entry ---- */
export function digit(ch) {
  if (!S.entering) {
    if (S.lift) liftStack();
    S.entering = true; S.ent = { neg: false, m: '', exp: null, eneg: false }; S.lift = true;
  }
  const e = S.ent;
  if (e.exp !== null) { if (ch === '.') return; e.exp = (e.exp + ch).slice(-2); }
  else if (ch === '.') { if (e.m.includes('.')) return; e.m += e.m === '' ? '0.' : '.'; }
  else { if (e.m.replace('.', '').length >= Math.max(10, getP())) return; e.m = e.m === '0' ? ch : e.m + ch; }
  S.x = parseEnt();
}
export function eex() {
  if (!S.entering) { digit('1'); S.ent.exp = ''; }
  else if (S.ent.exp === null) { if (S.ent.m === '' || /^0\.?0*$/.test(S.ent.m)) S.ent.m = '1'; S.ent.exp = ''; }
  S.x = parseEnt();
}
export function chs() {
  if (S.entering) { const e = S.ent; if (e.exp !== null) e.eneg = !e.eneg; else e.neg = !e.neg; S.x = parseEnt(); }
  else S.x = S.x.neg();
}
export function clx() { S.entering = false; S.ent = null; S.x = zero(); S.lift = false; }
export function bsp() {
  if (!S.entering) return clx();
  const e = S.ent;
  if (e.exp !== null) { if (e.exp !== '') e.exp = e.exp.slice(0, -1); else { e.exp = null; e.eneg = false; } }
  else { e.m = e.m.slice(0, -1); if (e.m === '' || e.m === '0') return clx(); }
  S.x = parseEnt();
}

/* ---- stack moves ---- */
export function enter() { finalize(); liftStack(); S.lift = false; }
export function swap() { finalize(); [S.x, S.y] = [S.y, S.x]; S.lift = true; }
export function rollDown() { finalize(); const x = S.x; S.x = S.y; S.y = S.z; S.z = S.t; S.t = x; S.lift = true; }
export function rollUp() { finalize(); const x = S.x; S.x = S.t; S.t = S.z; S.z = S.y; S.y = x; S.lift = true; }
export function lastX() { finalize(); push(S.last); }
