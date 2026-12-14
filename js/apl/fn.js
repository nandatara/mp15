// Function values and the shared system settings (⎕IO, ⎕CT, ⎕PP, ⎕RL …).
import { err } from './array.js';

export const sys = { IO: 1, ML: 1, CT: 1e-14, PP: 10, RL: 16807, DIV: 0 };

/**
 * A function value. m(w) is the monadic case, d(a, w) the dyadic case (either may be null).
 * Arguments and results are Arr. `axis` is set on a function derived with [k].
 */
export class Fn {
  constructor(name, m, d, opts = {}) { this.name = name; this.m = m; this.d = d; Object.assign(this, opts); }
  monad(w) { if (!this.m) err(2, `SYNTAX ERROR: ${this.name} has no monadic form`); return this.m(w); }
  dyad(a, w) { if (!this.d) err(2, `SYNTAX ERROR: ${this.name} has no dyadic form`); return this.d(a, w); }
  call(a, w) { return a === undefined ? this.monad(w) : this.dyad(a, w); }
}

/** Seeded random numbers (Lehmer, as ⎕RL) so tests are repeatable */
export function rand() { sys.RL = (sys.RL * 16807) % 2147483647; return sys.RL / 2147483647; }
