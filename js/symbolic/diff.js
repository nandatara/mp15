// Differentiation, substitution and Taylor series.
//   diff(f, x, n)        nth derivative by the sum, product, power and chain rules, then simplified
//   subst(f, x, a)       replace x by a and simplify
//   taylor(f, x, a, n)   Σₖ f⁽ᵏ⁾(a)/k! (x − a)ᵏ, k = 0 … n, from exact derivatives
import { num, sym, add, mul, pow, fn, has, isNum } from './expr.js';
import { simplify, sAdd, sMul, sPow } from './simplify.js';
import { Q, HALF, SymError } from './rational.js';

const ONE = num(1), M1 = num(-1);
const recip = x => pow(x, M1);
const sqrtOf = x => pow(x, num(HALF));
const E = sym('e'), PI = sym('pi');

/** d/dv of fn(a) with respect to its (last) argument, times nothing: the outer derivative. */
function outer(f, args) {
  const a = args[args.length - 1], n = args.length === 2 ? args[0] : null;
  switch (f) {
    case 'sin': return fn('cos', a);
    case 'cos': return mul(M1, fn('sin', a));
    case 'tan': return pow(fn('cos', a), num(-2));
    case 'asin': return recip(sqrtOf(add(ONE, mul(M1, pow(a, num(2))))));
    case 'acos': return mul(M1, recip(sqrtOf(add(ONE, mul(M1, pow(a, num(2)))))));
    case 'atan': return recip(add(ONE, pow(a, num(2))));
    case 'sinh': return fn('cosh', a);
    case 'cosh': return fn('sinh', a);
    case 'tanh': return pow(fn('cosh', a), num(-2));
    case 'asinh': return recip(sqrtOf(add(pow(a, num(2)), ONE)));
    case 'acosh': return recip(sqrtOf(add(pow(a, num(2)), M1)));
    case 'atanh': return recip(add(ONE, mul(M1, pow(a, num(2)))));
    case 'ln': return recip(a);
    case 'log': return recip(mul(a, fn('ln', num(10))));
    case 'log2': return recip(mul(a, fn('ln', num(2))));
    case 'abs': return fn('sign', a);
    case 'sign': return num(0);
    case 'gamma': return mul(fn('gamma', a), fn('psi', a));
    case 'lngamma': return fn('psi', a);
    case 'erf': return mul(num(2), recip(sqrtOf(PI)), pow(E, mul(M1, pow(a, num(2)))));
    case 'erfc': return mul(num(-2), recip(sqrtOf(PI)), pow(E, mul(M1, pow(a, num(2)))));
    case 'ei': return mul(pow(E, a), recip(a));
    case 'e1': return mul(M1, pow(E, mul(M1, a)), recip(a));
    case 'si': return mul(fn('sin', a), recip(a));
    case 'ci': return mul(fn('cos', a), recip(a));
    case 'ellipk': return add(mul(fn('ellipe', a), recip(mul(num(2), a, add(ONE, mul(M1, a))))), mul(num(new Q(-1n, 2n)), fn('ellipk', a), recip(a)));
    case 'ellipe': return mul(num(HALF), add(fn('ellipe', a), mul(M1, fn('ellipk', a))), recip(a));
    // Bessel functions, A&S 9.1.27 and 9.6.26
    case 'besselj': return mul(num(HALF), add(fn('besselj', add(n, M1), a), mul(M1, fn('besselj', add(n, ONE), a))));
    case 'bessely': return mul(num(HALF), add(fn('bessely', add(n, M1), a), mul(M1, fn('bessely', add(n, ONE), a))));
    case 'besseli': return mul(num(HALF), add(fn('besseli', add(n, M1), a), fn('besseli', add(n, ONE), a)));
    case 'besselk': return mul(num(new Q(-1n, 2n)), add(fn('besselk', add(n, M1), a), fn('besselk', add(n, ONE), a)));
    // orthogonal polynomials, A&S 22.8
    case 'legendrep': return mul(n, add(mul(a, fn('legendrep', n, a)), mul(M1, fn('legendrep', add(n, M1), a))), recip(add(pow(a, num(2)), M1)));
    case 'chebyshevt': return mul(n, add(fn('chebyshevt', add(n, M1), a), mul(M1, a, fn('chebyshevt', n, a))), recip(add(ONE, mul(M1, pow(a, num(2))))));
    case 'hermiteh': return mul(num(2), n, fn('hermiteh', add(n, M1), a));
    case 'laguerrel': return mul(n, add(fn('laguerrel', n, a), mul(M1, fn('laguerrel', add(n, M1), a))), recip(a));
  }
  return null;
}

function d(x, v) {
  if (!has(x, v)) return num(0);
  switch (x.k) {
    case 'sym': return num(1);
    case 'add': return sAdd(x.a.map(t => d(t, v)));
    case 'mul': return sAdd(x.a.map((f, i) => sMul([...x.a.slice(0, i), d(f, v), ...x.a.slice(i + 1)])));   // product rule
    case 'pow': {
      const b = x.b, e = x.e;
      if (!has(e, v)) return sMul([e, sPow(b, sAdd([e, M1])), d(b, v)]);                    // (bⁿ)' = n bⁿ⁻¹ b'
      if (!has(b, v)) return sMul([x, simplify(fn('ln', b)), d(e, v)]);                     // (aᵉ)' = aᵉ ln a · e'
      return sMul([x, sAdd([sMul([d(e, v), simplify(fn('ln', b))]), sMul([e, d(b, v), sPow(b, M1)])])]);   // general
    }
    case 'fn': {
      if (x.a.length === 2) {
        if (has(x.a[0], v)) {
          if (x.f === 'beta') {                                                              // ∂B/∂a = B (ψ(a) − ψ(a+b))
            const [p, q] = x.a, s = add(p, q);
            const da = simplify(mul(x, add(fn('psi', p), mul(M1, fn('psi', s)))));
            const db = simplify(mul(x, add(fn('psi', q), mul(M1, fn('psi', s)))));
            return sAdd([sMul([da, d(p, v)]), sMul([db, d(q, v)])]);
          }
          throw new SymError(`Can't differentiate ${x.f} with respect to its order or first argument.`);
        }
        if (x.f === 'beta') { const [p, q] = x.a; return sMul([simplify(mul(x, add(fn('psi', q), mul(M1, fn('psi', add(p, q)))))), d(q, v)]); }
      }
      const o = outer(x.f, x.a);
      if (!o) throw new SymError(`No derivative rule for ${x.f}.`);
      return sMul([simplify(o), d(x.a[x.a.length - 1], v)]);                               // chain rule
    }
  }
  return num(0);
}

/** nth derivative of x with respect to v. */
export function diff(x, v = 'x', n = 1) {
  if (!Number.isInteger(n) || n < 0 || n > 50) throw new SymError('The order of the derivative must be 0 … 50.');
  let r = simplify(x);
  for (let k = 0; k < n; k++) r = d(r, v);
  return r;
}

/** Replace variable v by the expression a. */
export function subst(x, v, a) {
  const go = y => {
    switch (y.k) {
      case 'sym': return y.name === v ? a : y;
      case 'pow': return pow(go(y.b), go(y.e));
      case 'add': return add(...y.a.map(go));
      case 'mul': return mul(...y.a.map(go));
      case 'fn': return fn(y.f, ...y.a.map(go));
      default: return y;
    }
  };
  return simplify(go(x));
}

/** Taylor polynomial of degree n about v = a, lowest power first. */
export function taylor(x, v = 'x', a = num(0), n = 6) {
  if (!Number.isInteger(n) || n < 0 || n > 30) throw new SymError('The order of the series must be 0 … 30.');
  a = simplify(a);
  const h = isNum(a, 0) ? sym(v) : simplify(add(sym(v), mul(M1, a)));
  let f = simplify(x), fact = new Q(1n);
  const terms = [];
  for (let k = 0; k <= n; k++) {
    if (k) { f = d(f, v); fact = fact.mul(new Q(BigInt(k))); }
    let c;
    try { c = subst(f, v, a); }
    catch (e) {
      if (!e.sym) throw e;
      throw new SymError(`${k ? `The ${ordinal(k)} derivative` : 'The function'} isn't defined at ${v} = ${a.k === 'num' ? a.q : 'that point'}, so there is no Taylor series there.`);
    }
    if (has(c, v)) throw new SymError('Could not evaluate the derivatives at that point.');
    if (isNum(c, 0)) continue;
    const cc = sMul([c, num(fact.pow(-1))]);
    if (!k) { terms.push(cc); continue; }
    const hk = k === 1 ? h : pow(h, num(k));
    if (h.k !== 'add') terms.push(sMul([cc, hk]));
    else terms.push(isNum(cc, 1) ? hk : cc.k === 'mul' ? mul(...cc.a, hk) : mul(cc, hk));   // keep (x − a)ᵏ whole
  }
  if (!terms.length) return num(0);
  return terms.length === 1 ? terms[0] : add(...terms);                          // ascending order, as written
}
const ordinal = k => (k === 1 ? '1st' : k === 2 ? '2nd' : k === 3 ? '3rd' : `${k}th`);
