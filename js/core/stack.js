// RPN stack primitives, number entry and the unary/binary wrappers every function uses.
// Each stack register has an imaginary twin (xi, yi, …) that moves with it; outside complex mode it stays 0.
import { D, E, zero, done, getP } from './precision.js';
import { S, isCx, CX_FLAG } from './state.js';
import { isMat } from './matref.js';

const C = (re, im) => ({ re, im });

function parseEnt() {
  const e = S.ent, m = e.m || '0';
  return new D((e.neg ? '-' : '') + m + (e.exp !== null ? 'e' + (e.eneg ? '-' : '') + (e.exp || '0') : ''));
}
/** End number entry, so X holds the typed value. */
export function finalize() { if (S.entering) { S.x = parseEnt().toSD(getP()); S.entering = false; S.ent = null; } }
export function liftStack() { S.t = S.z; S.z = S.y; S.y = S.x; S.ti = S.zi; S.zi = S.yi; S.yi = S.xi; }
export function dropStack() { S.y = S.z; S.z = S.t; S.yi = S.zi; S.zi = S.ti; }
/** Put v (+ vi·i) in X, lifting the stack if stack lift is enabled. */
export function push(v, vi = zero()) { if (S.lift) liftStack(); S.x = v; S.xi = vi; S.lift = true; }

const fin = r => isMat(r) ? r : done(r);

/** Real result, or — with AUTO C on and a complex version available — the complex result
 *  when the real function fails only because the answer isn't real (√−1, ln −1, asin 2 …). */
function realOrAuto(real, complex, o) {
  try { return [done(real()), null]; }
  catch (e) {
    if (!(S.autoCx && o.cx && e && e.calcErr === 0)) throw e;
    let r; try { r = complex(); } catch (e2) { throw e; }     // e.g. 1/0: still Error 0
    S.flags[CX_FLAG] = true;
    return [done(r.re), done(r.im)];
  }
}

/**
 * Wrap f(x) as a keystroke: saves LSTx, replaces X.
 * Options: o.cx(z) — complex version, used in complex mode;
 *          o.mat(X) — matrix version, used when X holds a matrix descriptor (otherwise Error 1).
 * A real-only function in complex mode acts on the real part and leaves the imaginary part alone.
 */
export const unary = (fn, o = {}) => () => {
  finalize(); const x = S.x, xi = S.xi; let re, im = xi;
  if (isMat(x)) { if (!o.mat) throw E(1); re = fin(o.mat(x)); im = zero(); }
  else if (isCx() && o.cx) { const r = o.cx(C(x, xi)); re = done(r.re); im = done(r.im); }
  else { const [a, b] = realOrAuto(() => fn(x), () => o.cx(C(x, xi)), o); re = a; if (b) im = b; }
  S.last = x; S.lasti = xi; S.x = re; S.xi = im; S.lift = true;
};
/** Wrap f(y, x) as a keystroke: saves LSTx, drops the stack. Same options as unary. */
export const binary = (fn, o = {}) => () => {
  finalize(); const x = S.x, y = S.y, xi = S.xi, yi = S.yi; let re, im = zero();
  if (isMat(x) || isMat(y)) { if (!o.mat) throw E(1); re = fin(o.mat(y, x)); }
  else if (isCx() && o.cx) { const r = o.cx(C(y, yi), C(x, xi)); re = done(r.re); im = done(r.im); }
  else { const [a, b] = realOrAuto(() => fn(y, x), () => o.cx(C(y, yi), C(x, xi)), o); re = a; if (b) im = b; }
  S.last = x; S.lasti = xi; S.x = re; S.xi = im; dropStack(); S.lift = true;
};
/** Wrap f(z, y, x) as a keystroke: three arguments in, one result in X; T fills Y and Z. */
export const ternary = fn => () => {
  finalize(); const x = S.x, y = S.y, z = S.z;
  if ([x, y, z].some(isMat)) throw E(1);
  const r = done(fn(z, y, x));
  S.last = x; S.lasti = S.xi; S.x = r; S.xi = zero(); S.y = S.t; S.yi = S.ti; S.z = S.t; S.zi = S.ti; S.lift = true;
};
/** Wrap f(t, z, y, x) as a keystroke: all four stack registers in, one result in X (Y, Z, T get the old T). */
export const quaternary = fn => () => {
  finalize(); const x = S.x, y = S.y, z = S.z, t = S.t;
  if ([x, y, z, t].some(isMat)) throw E(1);
  const r = done(fn(t, z, y, x));
  S.last = x; S.lasti = S.xi; S.x = r; S.xi = zero(); S.y = S.z = t; S.yi = S.zi = S.ti; S.lift = true;
};
/** Push two results: b to Y, a to X (like x̄ and s). */
export const push2 = (a, b) => { push(done(b)); push(done(a)); };
/** Wrap a constant or generator as a keystroke that pushes its value. */
export const pushC = f => () => { finalize(); push(done(f())); };

/* ---- number entry ---- */
export function digit(ch) {
  if (!S.entering) {
    if (S.lift) liftStack();
    S.xi = zero();                                     // a typed number is real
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
export function clx() { S.entering = false; S.ent = null; S.x = zero(); S.lift = false; }   // real part only, as on the 15C
export function bsp() {
  if (!S.entering) return clx();
  const e = S.ent;
  if (e.exp !== null) { if (e.exp !== '') e.exp = e.exp.slice(0, -1); else { e.exp = null; e.eneg = false; } }
  else { e.m = e.m.slice(0, -1); if (e.m === '' || e.m === '0') return clx(); }
  S.x = parseEnt();
}

/* ---- stack moves ---- */
export function enter() { finalize(); liftStack(); S.lift = false; }
export function swap() { finalize(); [S.x, S.y, S.xi, S.yi] = [S.y, S.x, S.yi, S.xi]; S.lift = true; }
export function rollDown() {
  finalize(); const x = S.x, xi = S.xi;
  S.x = S.y; S.y = S.z; S.z = S.t; S.t = x; S.xi = S.yi; S.yi = S.zi; S.zi = S.ti; S.ti = xi; S.lift = true;
}
export function rollUp() {
  finalize(); const x = S.x, xi = S.xi;
  S.x = S.t; S.t = S.z; S.z = S.y; S.y = x; S.xi = S.ti; S.ti = S.zi; S.zi = S.yi; S.yi = xi; S.lift = true;
}
export function lastX() { finalize(); push(S.last, S.lasti); }
