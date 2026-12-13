// Expression trees. Every node is a plain object:
//   { k: 'num', q: Q }            exact rational
//   { k: 'sym', name }            variable or constant (pi, e)
//   { k: 'add', a: [...] }        sum
//   { k: 'mul', a: [...] }        product (division is a negative power)
//   { k: 'pow', b, e }            power (exp(x) is e^x, sqrt(x) is x^(1/2))
//   { k: 'fn', f, a: [...] }      function call, f a lowercase name from functions.js
// simplify() puts trees in canonical form, so equal expressions get equal keys.
import { Q } from './rational.js';

export const num = v => ({ k: 'num', q: Q.from(v) });
export const sym = name => ({ k: 'sym', name });
export const add = (...a) => ({ k: 'add', a });
export const mul = (...a) => ({ k: 'mul', a });
export const pow = (b, e) => ({ k: 'pow', b, e });
export const fn = (f, ...a) => ({ k: 'fn', f, a });
export const neg = x => mul(num(-1), x);
export const div = (x, y) => mul(x, pow(y, num(-1)));
export const sub = (x, y) => add(x, neg(y));

export const CONSTS = new Set(['pi', 'e', 'i']);               // i = √−1
export const isNum = (x, v) => x.k === 'num' && (v === undefined || x.q.eq(Q.from(v)));
export const isConst = x => x.k === 'sym' && CONSTS.has(x.name);

/** Canonical string key: equal keys ⇔ structurally equal trees. */
export function key(x) {
  switch (x.k) {
    case 'num': return x.q.toString();
    case 'sym': return x.name;
    case 'add': return '+(' + x.a.map(key).join(',') + ')';
    case 'mul': return '*(' + x.a.map(key).join(',') + ')';
    case 'pow': return '^(' + key(x.b) + ',' + key(x.e) + ')';
    case 'fn': return x.f + '(' + x.a.map(key).join(',') + ')';
  }
}
export const equal = (x, y) => key(x) === key(y);

/** Free variables (constants excluded), sorted. */
export function freeVars(x, out = new Set()) {
  if (x.k === 'sym') { if (!CONSTS.has(x.name)) out.add(x.name); }
  else if (x.k === 'pow') { freeVars(x.b, out); freeVars(x.e, out); }
  else if (x.a) x.a.forEach(y => freeVars(y, out));
  return out;
}
/** Does x contain variable v? */
export const has = (x, v) => freeVars(x).has(v);

/** Polynomial-style degree used to order the terms of a sum (highest first). */
export function degree(x) {
  switch (x.k) {
    case 'sym': return CONSTS.has(x.name) ? 0 : 1;
    case 'pow': return x.e.k === 'num' ? degree(x.b) * Number(x.e.q.n) / Number(x.e.q.d) : degree(x.b);
    case 'mul': return x.a.reduce((s, y) => s + degree(y), 0);
    case 'add': return Math.max(...x.a.map(degree));
    default: return 0;
  }
}

/* ---- canonical ordering ---- */
const rank = x => {
  const b = x.k === 'pow' ? x.b : x;
  if (b.k === 'num') return 0;
  if (b.k === 'add') return 1;
  if (isConst(b)) return 2;
  if (b.k === 'sym') return 3;
  if (b.k === 'fn') return 4;
  return 5;
};
const baseOf = x => (x.k === 'pow' ? x.b : x);
const expOf = x => (x.k === 'pow' ? x.e : num(1));
const cmpStr = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
/** Order of factors in a product: number, sums, constants, variables (alphabetical), functions. */
export function cmpFactor(x, y) {
  return rank(x) - rank(y) || cmpStr(key(baseOf(x)), key(baseOf(y))) || cmpStr(key(expOf(x)), key(expOf(y)));
}
/** Order of terms in a sum: higher degree first, numbers last. */
export function cmpTerm(x, y) {
  const nx = x.k === 'num', ny = y.k === 'num';
  if (nx !== ny) return nx ? 1 : -1;
  return degree(y) - degree(x) || cmpMonomial(x, y) || cmpStr(key(stripCoef(x)), key(stripCoef(y)));
}
/** Exponents of the variables in a term. */
function powers(x) {
  const m = new Map();
  for (const f of x.k === 'mul' ? x.a : [x]) {
    if (f.k === 'sym' && !CONSTS.has(f.name)) m.set(f.name, (m.get(f.name) || 0) + 1);
    else if (f.k === 'pow' && f.b.k === 'sym' && !CONSTS.has(f.b.name) && f.e.k === 'num') m.set(f.b.name, (m.get(f.b.name) || 0) + Number(f.e.q.n) / Number(f.e.q.d));
  }
  return m;
}
/** Graded lexicographic tie-break: x³ before x²y before xy² before y³. */
function cmpMonomial(x, y) {
  const a = powers(x), b = powers(y);
  for (const v of [...new Set([...a.keys(), ...b.keys()])].sort()) {
    const d = (b.get(v) || 0) - (a.get(v) || 0);
    if (d) return d;
  }
  return 0;
}
/** A term without its numeric coefficient. */
export function stripCoef(x) {
  if (x.k === 'mul' && x.a[0].k === 'num') return x.a.length === 2 ? x.a[1] : mul(...x.a.slice(1));
  return x;
}
/** Numeric coefficient of a term. */
export const coefOf = x => (x.k === 'num' ? x.q : x.k === 'mul' && x.a[0].k === 'num' ? x.a[0].q : Q.from(1));
/** Is the term written with a leading minus? */
export const isNegTerm = x => coefOf(x).sign < 0;
