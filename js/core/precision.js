// Multiprecision core: the Decimal class, working precision and shared helpers.
// Every module that computes imports from here, so precision lives in one place.
import Decimal from 'decimal.js';
import { isMat } from './matref.js';

export const D = Decimal;

let P = 50;                       // working precision in significant digits
export const getP = () => P;
export function setP(n) { P = n; configure(); }

export function configure() {
  // P + 12 guard digits for intermediate work; results are rounded back to P by done().
  D.set({ precision: P + 12, rounding: D.ROUND_HALF_EVEN, toExpNeg: -30, toExpPos: 60, maxE: 9e15, minE: -9e15 });
}
configure();

/** Throw E(n) to show "Error n" (15C codes: 0 math, 2 statistics, 3 register). */
export const E = code => ({ calcErr: code });
export const zero = () => new D(0);
export const isInt = x => x.isInteger();
export const big = x => BigInt(x.toFixed(0));

const piCache = {};
export function PI() { const p = D.precision; return piCache[p] || (piCache[p] = D.acos(-1)); }

/** Round a result to working precision; overflow or NaN is Error 0. */
export function done(r) { r = new D(r); if (!r.isFinite()) throw E(0); return r.toSD(P); }

/** Run f with `extra` guard digits above P, then restore. */
export function withPrec(extra, f) {
  const old = D.precision; D.set({ precision: P + extra });
  try { return f(); } finally { D.set({ precision: old }); }
}

/** Full-precision text for panels and copying. */
export function fullStr(x) {
  if (isMat(x)) return 'matrix ' + x.mat;
  const r = x.toSD(P); if (r.isZero()) return '0';
  const e = r.e; return (e >= -7 && e < P) ? r.toFixed() : r.toExponential().replace('e+', 'e');
}
