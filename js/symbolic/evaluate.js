// Numeric evaluation of an expression at the working precision (P + guard digits).
// env maps variable names to Decimals. Real arithmetic: odd roots of negatives are real; anything
// else that isn't real is Error 0, as on the keyboard.
import { D, E, PI, done } from '../core/precision.js';
import { SymError } from './rational.js';
import { FN } from './functions.js';

function powD(b, e, eq) {
  if (eq && eq.isInt()) { if (b.isZero() && eq.sign < 0) throw E(0); return b.pow(e); }
  if (b.isZero()) { if (e.gt(0)) return b; throw E(0); }
  if (b.isNeg()) {
    if (eq && eq.d % 2n === 1n) { const r = b.neg().pow(e); return eq.n % 2n === 0n ? r : r.neg(); }   // odd root
    throw E(0);
  }
  return b.pow(e);
}

/** Value of x as an unrounded Decimal. */
export function evaluate(x, env = {}) {
  switch (x.k) {
    case 'num': return x.q.toDecimal(D);
    case 'sym':
      if (x.name === 'pi') return PI();
      if (x.name === 'e') return new D(1).exp();
      if (x.name === 'i') throw new SymError('That value is complex; EVAL works with real numbers.');
      if (env[x.name] !== undefined) return env[x.name];
      throw new SymError(`No value for ${x.name}.`);
    case 'add': return x.a.reduce((s, t) => s.plus(evaluate(t, env)), new D(0));
    case 'mul': return x.a.reduce((s, t) => s.times(evaluate(t, env)), new D(1));
    case 'pow':
      if (x.b.k === 'sym' && x.b.name === 'e') return evaluate(x.e, env).exp();
      return powD(evaluate(x.b, env), evaluate(x.e, env), x.e.k === 'num' ? x.e.q : null);
    case 'fn': {
      const F = FN[x.f]; if (!F) throw new SymError(`Unknown function ${x.f}.`);
      const v = F.ev(...x.a.map(a => evaluate(a, env)));
      if (!v.isFinite()) throw E(0);
      return v;
    }
  }
}
/** Value rounded to P digits. */
export const evalP = (x, env) => done(evaluate(x, env));
