// Canonical simplification, expansion and collection.
//   simplify: flatten, add numbers, combine like terms (2x + 3x = 5x) and like factors (x·x² = x³),
//             exact radicals (√8 = 2√2, 8^(1/3) = 2), exact values (sin(π/6) = 1/2, ζ(2) = π²/6),
//             symmetry (cos(−x) = cos x), e^(ln x) = x, ln(e^x) = x. Never distributes.
//   expand:   distribute products and positive integer powers of sums.
//   collect:  expand, then group the terms by powers of one variable.
import { num, sym, add, mul, pow, fn, key, isNum, isConst, cmpFactor, cmpTerm, coefOf, stripCoef, has } from './expr.js';
import { Q, ONE, ZERO, MINUS1, HALF, extractPower, SymError } from './rational.js';
import { FN } from './functions.js';

export function simplify(x) {
  switch (x.k) {
    case 'num': case 'sym': return x;
    case 'add': return sAdd(x.a.map(simplify));
    case 'mul': return sMul(x.a.map(simplify));
    case 'pow': return sPow(simplify(x.b), simplify(x.e));
    case 'fn': return sFn(x.f, x.a.map(simplify));
  }
  throw new SymError('Bad expression.');
}

/** Build c·factors from a coefficient and canonical, sorted factors (no further simplification). */
function product(c, fs) {
  if (c.isZero()) return num(0);
  if (!fs.length) return num(c);
  if (c.isOne() && fs.length === 1) return fs[0];
  return c.isOne() ? mul(...fs) : mul(num(c), ...fs);
}

/** Sum of simplified terms. */
export function sAdd(terms) {
  const flat = [];
  for (const t of terms) if (t.k === 'add') flat.push(...t.a); else flat.push(t);
  let c = ZERO; const groups = new Map();
  for (const t of flat) {
    if (t.k === 'num') { c = c.add(t.q); continue; }
    const rest = stripCoef(t), k = key(rest), g = groups.get(k);
    if (g) g.c = g.c.add(coefOf(t)); else groups.set(k, { c: coefOf(t), rest });
  }
  const out = [];
  for (const { c: gc, rest } of groups.values()) {
    if (gc.isZero()) continue;
    out.push(gc.isOne() ? rest : rest.k === 'mul' ? mul(num(gc), ...rest.a) : mul(num(gc), rest));
  }
  if (!c.isZero()) out.push(num(c));
  if (!out.length) return num(0);
  if (out.length === 1) return out[0];
  return add(...out.sort(cmpTerm));
}

/** Product of simplified factors. */
export function sMul(factors) {
  const flat = [];
  for (const f of factors) if (f.k === 'mul') flat.push(...f.a); else flat.push(f);
  let c = ONE; const groups = new Map();
  for (const f of flat) {
    if (f.k === 'num') { c = c.mul(f.q); continue; }
    const b = f.k === 'pow' ? f.b : f, e = f.k === 'pow' ? f.e : num(1), k = key(b), g = groups.get(k);
    if (g) g.e.push(e); else groups.set(k, { b, e: [e] });
  }
  if (c.isZero()) return num(0);
  const out = [];
  for (const { b, e } of groups.values()) {
    const p = sPow(b, e.length === 1 ? e[0] : sAdd(e));
    if (p.k === 'num') c = c.mul(p.q);
    else if (p.k === 'mul') for (const f of p.a) { if (f.k === 'num') c = c.mul(f.q); else out.push(f); }
    else out.push(p);
  }
  if (out.length === 1 && out[0].k === 'add' && !c.isOne()) return sAdd(out[0].a.map(t => sMul([num(c), t])));   // 2(x + 1) = 2x + 2
  return product(c, out.sort(cmpFactor));
}

/** Exact value of a rational to a rational power: integer part times a reduced radical. */
function ratPow(r, e) {
  if (e.isInt()) return num(r.pow(e.n));
  if (r.isZero()) { if (e.sign > 0) return num(0); throw new SymError('Division by zero.'); }
  if (r.sign < 0) {
    if (e.d === 2n) return sMul([sPow(sym('i'), num(e.n)), ratPow(r.neg(), e)]);   // √−3 = i√3
    if (e.d % 2n === 0n) return pow(num(r), num(e));            // other even roots of a negative: leave them
    const p = ratPow(r.neg(), e);                                 // odd root: (−r)^(p/q) = ±r^(p/q)
    return e.n % 2n === 0n ? p : sMul([num(-1), p]);
  }
  const q = Number(e.d), out = [];
  let c = ONE;
  for (const [m, ex] of [[r.n, e], [r.d, e.neg()]]) {             // n^(p/q) · d^(−p/q)
    if (m === 1n) continue;
    const a = ex.floor(), s = ex.n - a * ex.d;                     // ex = a + s/q, 0 ≤ s < q
    c = c.mul(new Q(m).pow(a));
    if (s === 0n) continue;
    const [k, rest] = extractPower(m, q);                          // m = k^q · rest
    c = c.mul(new Q(k).pow(s));
    if (rest !== 1n) out.push(pow(num(rest), num(new Q(s, ex.d))));
  }
  return product(c, out.sort(cmpFactor));
}

export function sPow(b, e) {
  if (isNum(e, 0)) return num(1);
  if (isNum(e, 1)) return b;
  if (b.k === 'num') {
    if (b.q.isOne()) return num(1);
    if (e.k === 'num') return ratPow(b.q, e.q);
    if (b.q.isZero()) return num(0);
    return pow(b, e);
  }
  if (b.k === 'sym' && b.name === 'i' && e.k === 'num' && e.q.isInt()) {                    // i² = −1
    const m = Number(((e.q.n % 4n) + 4n) % 4n);
    return [num(1), b, num(-1), sMul([num(-1), b])][m];
  }
  if (b.k === 'sym' && b.name === 'e') {                            // e^(ln x) = x, e^(k ln x) = x^k
    if (e.k === 'fn' && e.f === 'ln') return e.a[0];
    if (e.k === 'mul' && e.a.length === 2 && e.a[0].k === 'num' && e.a[1].k === 'fn' && e.a[1].f === 'ln') return sPow(e.a[1].a[0], e.a[0]);
  }
  if (e.k === 'num' && e.q.isInt()) {
    if (b.k === 'pow') return sPow(b.b, sMul([b.e, e]));          // (x^a)^n = x^(an)
    if (b.k === 'mul') return sMul(b.a.map(f => sPow(f, e)));     // (xy)^n = xⁿyⁿ
  }
  if (b.k === 'pow' && b.e.k === 'num' && e.k === 'num' && b.e.q.isInt() && b.e.q.n % 2n === 1n)
    return sPow(b.b, num(b.e.q.mul(e.q)));                        // (x^odd)^(p/q) is single-valued over the reals
  return pow(b, e);
}

/* ---- exact function values ---- */
const PI = sym('pi');
/** a = k·π (k rational) → k, else null */
function piMultiple(a) {
  if (isNum(a, 0)) return ZERO;
  if (a.k === 'sym' && a.name === 'pi') return ONE;
  if (a.k === 'mul' && a.a.length === 2 && a.a[0].k === 'num' && a.a[1].k === 'sym' && a.a[1].name === 'pi') return a.a[0].q;
  return null;
}
const SQ = n => pow(num(n), num(HALF));
/** sin(kπ) for k in [0, 1/2] with denominator 1, 2, 3, 4 or 6 */
const SIN_TABLE = { '0': () => num(0), '1/6': () => num(HALF), '1/4': () => sMul([num(HALF), SQ(2)]), '1/3': () => sMul([num(HALF), SQ(3)]), '1/2': () => num(1) };
function sinPi(k) {
  let r = k.sub(new Q(2n * k.div(new Q(2n)).floor()));            // k mod 2, in [0, 2)
  let s = 1;
  if (r.cmp(ONE) >= 0) { r = r.sub(ONE); s = -1; }                 // sin(π + θ) = −sin θ
  if (r.cmp(HALF) > 0) r = ONE.sub(r);                              // sin(π − θ) = sin θ
  const v = SIN_TABLE[r.toString()];
  return v ? (s < 0 ? sMul([num(-1), v()]) : v()) : null;
}
/** Exact Bernoulli number B_n (Akiyama–Tanigawa). */
function bernoulliQ(n) {
  const a = [];
  for (let m = 0; m <= n; m++) {
    a[m] = new Q(1n, BigInt(m + 1));
    for (let j = m; j >= 1; j--) a[j - 1] = a[j - 1].sub(a[j]).mul(new Q(BigInt(j)));
  }
  return a[0];
}
const factQ = n => { let r = 1n; for (let i = 2n; i <= BigInt(n); i++) r *= i; return new Q(r); };
/** Leading coefficient negative? (for odd/even symmetry) */
const looksNegative = a => (a.k === 'num' ? a.q.sign < 0 : a.k === 'mul' ? a.a[0].k === 'num' && a.a[0].q.sign < 0 : a.k === 'add' ? looksNegative(a.a[0]) : false);
const negate = a => (a.k === 'add' ? sAdd(a.a.map(t => sMul([num(-1), t]))) : sMul([num(-1), a]));

export function sFn(f, args) {
  const a = args[0], F = FN[f];
  if (F && args.length === 1 && looksNegative(a)) {
    if (F.odd) return sMul([num(-1), sFn(f, [negate(a)])]);
    if (F.even) return sFn(f, [negate(a)]);
  }
  const k = args.length === 1 ? piMultiple(a) : null;
  if (args.length === 2 && ORTHO[f] && a.k === 'num' && a.q.isInt() && a.q.sign >= 0 && a.q.n <= 60n) return orthoPoly(f, Number(a.q.n), args[1]);
  if (args.length === 2 && (f === 'besselj' || f === 'besseli') && isNum(args[1], 0) && a.k === 'num' && a.q.isInt()) return num(a.q.isZero() ? 1 : 0);   // Jₙ(0), Iₙ(0)
  if (args.length === 2 && ['besselj', 'bessely', 'besseli', 'besselk'].includes(f) && a.k === 'num' && a.q.isInt() && a.q.sign < 0) {
    const m = a.q.neg(), odd = m.n % 2n === 1n, flip = odd && (f === 'besselj' || f === 'bessely');   // J₋ₙ = (−1)ⁿJₙ, I₋ₙ = Iₙ, K₋ₙ = Kₙ
    const r = fn(f, num(m), args[1]);
    return flip ? sMul([num(-1), r]) : r;
  }
  switch (f) {
    case 'sin': if (k) { const v = sinPi(k); if (v) return v; } break;
    case 'cos': if (k) { const v = sinPi(k.add(HALF)); if (v) return v; } break;
    case 'tan': if (k) { const s = sinPi(k), c = sinPi(k.add(HALF)); if (s && c && !isNum(c, 0)) return simplify(mul(s, pow(c, num(-1)))); } break;
    case 'asin': if (isNum(a, 0)) return num(0); if (isNum(a, 1)) return sMul([num(HALF), PI]); if (isNum(a, '0.5')) return sMul([num(new Q(1n, 6n)), PI]); break;
    case 'acos': if (isNum(a, 1)) return num(0); if (isNum(a, 0)) return sMul([num(HALF), PI]); if (isNum(a, '0.5')) return sMul([num(new Q(1n, 3n)), PI]);
      if (isNum(a, -1)) return PI; if (isNum(a, '-0.5')) return sMul([num(new Q(2n, 3n)), PI]); break;
    case 'atan': if (isNum(a, 0)) return num(0); if (isNum(a, 1)) return sMul([num(new Q(1n, 4n)), PI]); break;
    case 'sinh': case 'tanh': case 'asinh': case 'atanh': case 'erf': case 'si': if (isNum(a, 0)) return num(0); break;
    case 'cosh': if (isNum(a, 0)) return num(1); break;
    case 'acosh': if (isNum(a, 1)) return num(0); break;
    case 'ln':
      if (isNum(a, 1)) return num(0);
      if (a.k === 'sym' && a.name === 'e') return num(1);
      if (a.k === 'pow' && a.b.k === 'sym' && a.b.name === 'e') return a.e;
      break;
    case 'log':
      if (a.k === 'num' && a.q.sign > 0) { const t = log10Exact(a.q); if (t !== null) return num(t); }
      break;
    case 'abs': if (a.k === 'num') return num(a.q.abs()); if (isConst(a)) return a; break;
    case 'sign': if (a.k === 'num') return num(a.q.sign); if (isConst(a)) return num(1); break;
    case 'gamma':
      if (a.k === 'num' && a.q.isInt() && a.q.sign > 0 && a.q.n <= 1000n) return num(factQ(a.q.n - 1n));
      if (a.k === 'num' && a.q.d === 2n && a.q.sign > 0 && a.q.n < 400n) {   // Γ(n + 1/2) = (2n)! √π / (4ⁿ n!)
        const n = (a.q.n - 1n) / 2n;
        return sMul([num(factQ(2n * n).div(new Q(4n ** n).mul(factQ(n)))), pow(PI, num(HALF))]);
      }
      break;
    case 'zeta':
      if (a.k === 'num' && a.q.isInt()) {
        const n = a.q.n;
        if (n === 0n) return num(HALF.neg());
        if (n > 0n && n % 2n === 0n && n <= 200n) {                  // ζ(2m) = (−1)^(m+1) B₂ₘ (2π)^(2m) / (2 (2m)!)
          const m = Number(n), B = bernoulliQ(m), c = B.mul(new Q(2n ** n)).div(factQ(n).mul(new Q(2n)));
          return sMul([num((m / 2) % 2 ? c : c.neg()), pow(PI, num(n))]);
        }
        if (n < 0n) { const m = Number(-n); return num(bernoulliQ(m + 1).neg().div(new Q(BigInt(m + 1)))); }   // ζ(−m) = −B_{m+1}/(m+1)
      }
      break;
  }
  return fn(f, ...args);
}
/* ---- orthogonal polynomials of integer degree, by their recurrences (A&S 22.7) ---- */
const P = {                                                     // coefficient arrays, lowest power first
  add: (a, b) => Array.from({ length: Math.max(a.length, b.length) }, (_, i) => (a[i] || ZERO).add(b[i] || ZERO)),
  scale: (a, c) => a.map(t => t.mul(c)),
  x: a => [ZERO, ...a],
};
const q = n => new Q(BigInt(n));
const ORTHO = {
  legendrep: [[ONE], [ZERO, ONE], (k, pk, pk1) => P.scale(P.add(P.scale(P.x(pk), q(2 * k + 1)), P.scale(pk1, q(-k))), new Q(1n, BigInt(k + 1)))],
  chebyshevt: [[ONE], [ZERO, ONE], (k, pk, pk1) => P.add(P.scale(P.x(pk), q(2)), P.scale(pk1, MINUS1))],
  hermiteh: [[ONE], [ZERO, q(2)], (k, pk, pk1) => P.add(P.scale(P.x(pk), q(2)), P.scale(pk1, q(-2 * k)))],
  laguerrel: [[ONE], [ONE, MINUS1], (k, pk, pk1) => P.scale(P.add(P.add(P.scale(pk, q(2 * k + 1)), P.scale(P.x(pk), MINUS1)), P.scale(pk1, q(-k))), new Q(1n, BigInt(k + 1)))],
};
function orthoPoly(f, n, x) {
  const [p0, p1, step] = ORTHO[f];
  let a = p0, b = p1;
  if (n === 0) b = p0;
  for (let k = 1; k < n; k++) [a, b] = [b, step(k, b, a)];
  return sAdd(b.map((c, i) => sMul([num(c), sPow(x, num(i))])));
}

/** log₁₀ of a positive rational if it is an integer power of 10. */
function log10Exact(q) {
  const pow10 = m => { let k = 0; while (m > 1n && m % 10n === 0n) { m /= 10n; k++; } return m === 1n ? k : null; };
  if (q.d === 1n) { const k = pow10(q.n); return k === null ? null : k; }
  if (q.n === 1n) { const k = pow10(q.d); return k === null ? null : -k; }
  return null;
}

/* ---- expand ---- */
const termsOf = x => (x.k === 'add' ? x.a : [x]);
function mul2(x, y) {
  const out = [];
  for (const s of termsOf(x)) for (const t of termsOf(y)) out.push(sMul([s, t]));
  return sAdd(out);
}
function ex(x) {
  switch (x.k) {
    case 'add': return sAdd(x.a.map(ex));
    case 'mul': return x.a.map(ex).reduce(mul2);
    case 'pow': {
      const b = ex(x.b), e = ex(x.e);
      if (b.k === 'add' && e.k === 'num' && e.q.isInt()) {
        const n = e.q.n < 0n ? -e.q.n : e.q.n;
        if (n > 2000n) throw new SymError('That power is too large to expand.');
        let r = num(1), p = b, k = n;
        while (k > 0n) { if (k & 1n) r = mul2(r, p); k >>= 1n; if (k) p = mul2(p, p); }
        return e.q.sign < 0 ? sPow(r, num(-1)) : r;
      }
      if (e.k === 'add' && b.k !== 'num') return sMul(e.a.map(t => sPow(b, t)));    // x^(a+b) = x^a x^b
      return sPow(b, e);
    }
    case 'fn': return sFn(x.f, x.a.map(ex));
    default: return x;
  }
}
export const expand = x => ex(simplify(x));

/* ---- collect ---- */
/** Split a term into [power of v, coefficient]. */
function splitPower(t, v) {
  const fs = t.k === 'mul' ? t.a : [t];
  let d = ZERO; const rest = [];
  for (const f of fs) {
    if (f.k === 'sym' && f.name === v) d = d.add(ONE);
    else if (f.k === 'pow' && f.b.k === 'sym' && f.b.name === v && f.e.k === 'num') d = d.add(f.e.q);
    else rest.push(f);
  }
  return [d, sMul(rest)];
}
/** Group the terms of the expanded x by powers of v, highest first. */
export function collect(x, v = 'x') {
  const e = expand(x), groups = new Map();
  for (const t of termsOf(e)) {
    const [d, c] = splitPower(t, v), k = d.toString(), g = groups.get(k);
    if (g) g.c.push(c); else groups.set(k, { d, c: [c] });
  }
  const parts = [...groups.values()].sort((a, b) => b.d.cmp(a.d)).map(({ d, c }) => {
    const coef = sAdd(c), xv = sPow(sym(v), num(d));
    if (isNum(coef, 0)) return null;
    if (coef.k === 'add') return mul(coef, xv.k === 'num' ? num(1) : xv);          // keep (a + b)·xⁿ together
    return sMul([coef, xv]);
  }).filter(Boolean).map(t => (t.k === 'mul' && isNum(t.a[1] || num(0), 1) ? t.a[0] : t));
  if (!parts.length) return num(0);
  return parts.length === 1 ? parts[0] : add(...parts);                 // already in order: don't re-sort
}

export { has, MINUS1 };
