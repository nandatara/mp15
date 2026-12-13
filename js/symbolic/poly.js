// Polynomials in one variable with rational coefficients (arrays of Q, lowest power first), and the
// algebra built on them: division, GCD, square-free and complete factorization over ℚ, rational
// functions (cancel), and partial fractions (apart).
//
// Factorization: content and powers of x come out first, then Yun's square-free decomposition. Each
// square-free part loses its rational roots (rational root theorem), and what is left is split by
// finding all its complex roots to high precision and trying products of them (conjugate pairs kept
// together): lc·Π(x − rᵢ) over a true factor has integer coefficients, so a candidate is rounded and
// checked by exact division. The answer is always verified exactly; precision only proposes factors.
import { D, withPrec } from '../core/precision.js';
import { num, sym, add, mul, pow, freeVars, isNum } from './expr.js';
import { simplify, sAdd, sMul, sPow, expand } from './simplify.js';
import { Q, ZERO, ONE, gcd as igcd, SymError } from './rational.js';
import { laguerreRoots } from '../numerics/polyroots.js';

/* ---------- basic arithmetic ---------- */
export const trim = p => { let n = p.length; while (n > 0 && p[n - 1].isZero()) n--; return p.slice(0, n); };
export const deg = p => trim(p).length - 1;                       // deg 0 = −1
export const lc = p => { const t = trim(p); return t.length ? t[t.length - 1] : ZERO; };
const pAdd = (a, b) => trim(Array.from({ length: Math.max(a.length, b.length) }, (_, i) => (a[i] || ZERO).add(b[i] || ZERO)));
const pScale = (a, c) => trim(a.map(t => t.mul(c)));
export const pSub = (a, b) => pAdd(a, pScale(b, new Q(-1n)));
export function pMul(a, b) {
  if (!a.length || !b.length) return [];
  const r = Array.from({ length: a.length + b.length - 1 }, () => ZERO);
  a.forEach((x, i) => { if (!x.isZero()) b.forEach((y, j) => { r[i + j] = r[i + j].add(x.mul(y)); }); });
  return trim(r);
}
export function pDivmod(a, b) {
  a = trim(a); b = trim(b);
  if (!b.length) throw new SymError('Division by zero.');
  let r = a.slice(); const q = Array.from({ length: Math.max(0, a.length - b.length + 1) }, () => ZERO), L = lc(b);
  while (r.length >= b.length && r.length) {
    const k = r.length - b.length, c = lc(r).div(L);
    q[k] = c;
    for (let i = 0; i < b.length; i++) r[i + k] = r[i + k].sub(c.mul(b[i]));
    r = trim(r);
  }
  return [trim(q), r];
}
export const monic = p => (trim(p).length ? pScale(p, ONE.div(lc(p))) : []);
export function pGcd(a, b) {
  a = trim(a); b = trim(b);
  while (b.length) [a, b] = [b, pDivmod(a, b)[1]];
  return monic(a);
}
export const pDeriv = p => trim(p.slice(1).map((c, i) => c.mul(new Q(BigInt(i + 1)))));
const pPow = (p, k) => { let r = [ONE]; for (let i = 0; i < k; i++) r = pMul(r, p); return r; };

/** Primitive integer polynomial: p = content · prim, prim with integer coefficients, gcd 1, leading coefficient > 0. */
export function primitive(p) {
  p = trim(p); if (!p.length) return [ZERO, []];
  let L = 1n; for (const c of p) L = L / igcd(L, c.d) * c.d;          // lcm of denominators
  const ints = p.map(c => c.n * (L / c.d));
  let g = 0n; for (const c of ints) g = igcd(g, c);
  if (ints[ints.length - 1] < 0n) g = -g;
  return [new Q(g, L), ints.map(c => new Q(c / g))];
}

/* ---------- expressions ⇄ polynomials ---------- */
/** Polynomial in v with rational coefficients, or null. */
export function toPoly(x, v) {
  const e = expand(x), out = [];
  for (const t of e.k === 'add' ? e.a : [e]) {
    let c = ONE, k = 0;
    for (const f of t.k === 'mul' ? t.a : [t]) {
      if (f.k === 'num') c = c.mul(f.q);
      else if (f.k === 'sym' && f.name === v) k += 1;
      else if (f.k === 'pow' && f.b.k === 'sym' && f.b.name === v && f.e.k === 'num' && f.e.q.isInt() && f.e.q.sign > 0) k += Number(f.e.q.n);
      else return null;
    }
    while (out.length <= k) out.push(ZERO);
    out[k] = out[k].add(c);
  }
  return trim(out);
}
export const fromPoly = (p, v) => sAdd(trim(p).map((c, i) => sMul([num(c), sPow(sym(v), num(i))])));

/* ---------- square-free decomposition (Yun) ---------- */
/** p (monic part) = Π fᵢ^i; returns [[f, i], …] with each f monic and square-free. */
export function squarefree(p) {
  p = monic(p); const out = [];
  if (deg(p) < 1) return out;
  let a = pGcd(p, pDeriv(p)), b = pDivmod(p, a)[0], c = pDivmod(pDeriv(p), a)[0], d = pSub(c, pDeriv(b)), i = 1;
  while (deg(b) > 0) {
    const g = pGcd(b, d);
    if (deg(g) > 0) out.push([g, i]);
    b = pDivmod(b, g)[0]; c = pDivmod(d, g)[0]; d = pSub(c, pDeriv(b)); i++;
  }
  return out;
}

/* ---------- factoring a square-free polynomial ---------- */
function divisors(n, limit = 20000) {
  n = n < 0n ? -n : n; if (n === 0n) return [1n];
  const small = [], big = [];
  for (let d = 1n; d * d <= n; d++) {
    if (n % d === 0n) { small.push(d); if (d * d !== n) big.push(n / d); }
    if (small.length > limit) return null;                            // too many to try
  }
  return [...small, ...big.reverse()];
}
/** Rational roots of an integer polynomial (rational root theorem); returns [roots as Q, remaining polynomial]. */
function rationalRoots(p) {
  const roots = []; let rest = p;
  for (;;) {
    if (deg(rest) < 1) break;
    if (rest[0].isZero()) { roots.push(ZERO); rest = rest.slice(1); continue; }
    const [, prim] = primitive(rest), a0 = prim[0].n, an = lc(prim).n;
    const ps = divisors(a0), qs = divisors(an);
    if (!ps || !qs || ps.length * qs.length > 200000) break;
    let found = null;
    outer: for (const q of qs) for (const pp of ps) for (const s of [1n, -1n]) {
      const r = new Q(s * pp, q);
      let v = ZERO; for (let i = prim.length - 1; i >= 0; i--) v = v.mul(r).add(prim[i]);
      if (v.isZero()) { found = r; break outer; }
    }
    if (!found) break;
    roots.push(found);
    rest = pDivmod(rest, [found.neg(), ONE])[0];
  }
  return [roots, rest];
}
/** Split a square-free integer polynomial with no rational roots into irreducible factors over ℚ. */
function splitByRoots(p) {
  const n = deg(p);
  if (n < 4) return [p];                                    // degree 2 or 3 with no rational root is irreducible
  const [, prim] = primitive(p), L = lc(prim);
  const bits = prim.reduce((m, c) => Math.max(m, (c.n < 0n ? -c.n : c.n).toString().length), 1);
  const extra = 30 + 3 * bits + 2 * n;
  return withPrec(extra, () => {
    const { roots } = laguerreRoots(prim.map(c => new D(c.n.toString())));
    const tol = new D(10).pow(-Math.floor(extra / 3));
    // group into units: a real root, or a conjugate pair
    const units = [], used = new Set();
    roots.forEach(([re, im], i) => {
      if (used.has(i)) return;
      if (im.abs().lte(tol)) { units.push([[re, new D(0)]]); used.add(i); return; }
      const j = roots.findIndex(([r2, i2], k) => k !== i && !used.has(k) && r2.minus(re).abs().lte(tol) && i2.plus(im).abs().lte(tol));
      used.add(i); if (j >= 0) used.add(j);
      units.push(j >= 0 ? [[re, im], [re, im.neg()]] : [[re, im]]);
    });
    if (units.length > 22) return [p];                      // too many combinations: leave unsplit
    const factors = []; let rest = prim, left = units.map((u, i) => i);
    const tryCombos = (size) => {
      const idx = [];
      const rec = (start) => {
        if (idx.reduce((s, i) => s + units[i].length, 0) === size) return candidate(idx.slice());
        for (let k = start; k < left.length; k++) {
          const u = left[k]; if (idx.reduce((s, i) => s + units[i].length, 0) + units[u].length > size) continue;
          idx.push(u); const r = rec(k + 1); idx.pop(); if (r) return r;
        }
        return null;
      };
      return rec(0);
    };
    const candidate = (idx) => {
      // L · Π (x − r) with complex arithmetic, then round to integers
      let re = [new D(L.n.toString())], im = [new D(0)];
      for (const i of idx) for (const [ar, ai] of units[i]) {
        const nr = Array.from({ length: re.length + 1 }, () => new D(0)), ni = nr.map(() => new D(0));
        for (let k = 0; k < re.length; k++) {
          nr[k + 1] = nr[k + 1].plus(re[k]); ni[k + 1] = ni[k + 1].plus(im[k]);
          nr[k] = nr[k].minus(re[k].times(ar).minus(im[k].times(ai))); ni[k] = ni[k].minus(re[k].times(ai).plus(im[k].times(ar)));
        }
        re = nr; im = ni;
      }
      const cand = re.map(c => new Q(BigInt(c.round().toFixed(0))));
      const [, g] = primitive(cand);
      if (deg(g) < 1) return null;
      const [qq, r] = pDivmod(rest, g);
      if (r.length) return null;
      return [g, qq, idx];
    };
    for (let size = 2; size * 2 <= deg(rest); size++) {
      for (;;) {
        const hit = tryCombos(size);
        if (!hit) break;
        const [g, qq, idx] = hit;
        factors.push(g); rest = qq; left = left.filter(u => !idx.includes(u));
        if (size * 2 > deg(rest)) break;
      }
    }
    if (deg(rest) > 0) factors.push(primitive(rest)[1]);
    return factors;
  });
}

/** Complete factorization over ℚ: { c: Q, f: [[primitive integer poly, multiplicity], …] } with c·Π f^m = p. */
export function factorPoly(p) {
  p = trim(p);
  if (!p.length) return { c: ZERO, f: [] };
  const [content, prim] = primitive(p);
  const out = [];
  for (const [sf, m] of squarefree(prim)) {
    const [roots, rest] = rationalRoots(primitive(sf)[1]);
    for (const r of roots) out.push([primitive([r.neg(), ONE])[1], m]);
    if (deg(rest) > 0) for (const g of splitByRoots(primitive(rest)[1])) out.push([primitive(g)[1], m]);
  }
  // fix the constant so that c · Π f^m equals p exactly
  let prod = [ONE]; for (const [f, m] of out) prod = pMul(prod, pPow(f, m));
  const c = lc(p).div(lc(prod));
  out.sort((a, b) => deg(a[0]) - deg(b[0]) || a[0].map(String).join().localeCompare(b[0].map(String).join()));
  return { c, f: out };
}

/* ---------- expressions: factor, cancel, apart ---------- */
const mainVar = (x, v) => {
  const vs = [...freeVars(x)];
  if (v && vs.includes(v)) return v;
  if (vs.length === 1) return vs[0];
  if (!vs.length) return v || 'x';
  return null;
};
/** Product form of a factorization, as an expression (not re-simplified, so the factors stay whole). */
function factoredExpr({ c, f }, v) {
  const parts = f.map(([g, m]) => (m === 1 ? fromPoly(g, v) : pow(fromPoly(g, v), num(m))));
  if (!parts.length) return num(c);
  if (c.isOne()) return parts.length === 1 ? parts[0] : mul(...parts);
  return mul(num(c), ...parts);
}
/** Is every term of the polynomial of the same total degree in exactly two variables? */
function homogeneous2(x) {
  const vs = [...freeVars(x)]; if (vs.length !== 2) return null;
  const e = expand(x); let total = null;
  for (const t of e.k === 'add' ? e.a : [e]) {
    let dsum = 0;
    for (const f of t.k === 'mul' ? t.a : [t]) {
      if (f.k === 'num') continue;
      if (f.k === 'sym') dsum += 1;
      else if (f.k === 'pow' && f.b.k === 'sym' && f.e.k === 'num' && f.e.q.isInt() && f.e.q.sign > 0) dsum += Number(f.e.q.n);
      else return null;
    }
    if (total === null) total = dsum; else if (dsum !== total) return null;
  }
  return { vs, total };
}

/** Factor a polynomial over ℚ (one variable, or homogeneous in two such as x² − y²). */
export function factor(x, v) {
  const s = simplify(x);
  const h = homogeneous2(s);
  if (h) {                                                  // f(x, y) = yⁿ f(x/y, 1)
    const [a, b] = h.vs, t = '__t';
    const p = toPoly(simplify(subst2(s, a, b, t)), t);
    const { c, f } = factorPoly(p);
    const parts = f.map(([g, m]) => {
      const gx = sAdd(g.map((ci, i) => sMul([num(ci), sPow(sym(a), num(i)), sPow(sym(b), num(g.length - 1 - i))])));
      return m === 1 ? gx : pow(gx, num(m));
    });
    const lowDeg = h.total - f.reduce((s2, [g, m]) => s2 + deg(g) * m, 0);   // leftover power of b
    if (lowDeg > 0) parts.push(lowDeg === 1 ? sym(b) : pow(sym(b), num(lowDeg)));
    return c.isOne() ? (parts.length === 1 ? parts[0] : mul(...parts)) : mul(num(c), ...parts);
  }
  const w = mainVar(s, v);
  if (!w) throw new SymError('FACTOR works on polynomials in one variable, or homogeneous ones in two (like x^2 - y^2).');
  const p = toPoly(s, w);
  if (!p) {
    const r = ratFn(s, w);                                 // a fraction: factor top and bottom
    if (!r || deg(r.d) < 1) throw new SymError('FACTOR needs a polynomial (or a ratio of polynomials) with rational coefficients.');
    const top = factorPoly(r.n), bot = factorPoly(r.d);
    return mul(factoredExpr({ c: top.c.div(bot.c), f: top.f }, w), pow(factoredExpr({ c: ONE, f: bot.f }, w), num(-1)));
  }
  return factoredExpr(factorPoly(p), w);
}
/** Substitute a → t·b, b → 1 (dehomogenize). */
function subst2(x, a, b, t) {
  const go = y => {
    if (y.k === 'sym') return y.name === a ? sym(t) : y.name === b ? num(1) : y;
    if (y.k === 'pow') return pow(go(y.b), go(y.e));
    if (y.a) return { ...y, a: y.a.map(go) };
    return y;
  };
  return go(x);
}

/** Rational function in v: { n, d } with gcd 1 and monic denominator, or null. */
export function ratFn(x, v) {
  const go = y => {
    switch (y.k) {
      case 'num': return { n: [y.q], d: [ONE] };
      case 'sym': return y.name === v ? { n: [ZERO, ONE], d: [ONE] } : null;
      case 'add': {
        let r = { n: [], d: [ONE] };
        for (const t of y.a) { const s = go(t); if (!s) return null; r = { n: pAdd(pMul(r.n, s.d), pMul(s.n, r.d)), d: pMul(r.d, s.d) }; r = reduce(r); }
        return r;
      }
      case 'mul': {
        let r = { n: [ONE], d: [ONE] };
        for (const t of y.a) { const s = go(t); if (!s) return null; r = reduce({ n: pMul(r.n, s.n), d: pMul(r.d, s.d) }); }
        return r;
      }
      case 'pow': {
        if (y.e.k !== 'num' || !y.e.q.isInt()) return null;
        const s = go(y.b); if (!s) return null;
        const k = Number(y.e.q.n); if (Math.abs(k) > 200) return null;
        const r = k >= 0 ? { n: pPow(s.n, k), d: pPow(s.d, k) } : { n: pPow(s.d, -k), d: pPow(s.n, -k) };
        if (!trim(r.d).length) throw new SymError('Division by zero.');
        return reduce(r);
      }
      default: return null;
    }
  };
  return go(simplify(x));
}
function reduce({ n, d }) {
  n = trim(n); d = trim(d);
  if (!d.length) throw new SymError('Division by zero.');
  if (!n.length) return { n: [], d: [ONE] };
  const g = pGcd(n, d);
  n = pDivmod(n, g)[0]; d = pDivmod(d, g)[0];
  const L = lc(d);
  return { n: pScale(n, ONE.div(L)), d: pScale(d, ONE.div(L)) };
}
/** Integer-coefficient form for printing: c · P/Q with P, Q primitive. */
function ratExpr({ n, d }, v) {
  if (!n.length) return num(0);
  const [cn, pn] = primitive(n), [cd, pd] = primitive(d);
  const top = fromPoly(pn, v), c = cn.div(cd);
  if (deg(pd) < 1) return sMul([num(c.div(pd[0] || ONE)), top]);
  return mul(...(c.isOne() ? [] : [num(c)]), top, pow(fromPoly(pd, v), num(-1)));
}
/** Combine into one fraction and cancel common factors. */
export function cancel(x, v) {
  const s = simplify(x), w = mainVar(s, v);
  if (!w) throw new SymError('CANCEL works on rational functions of one variable.');
  const r = ratFn(s, w);
  if (!r) throw new SymError('CANCEL needs a ratio of polynomials with rational coefficients.');
  return ratExpr(r, w);
}

/** Partial-fraction pieces of a reduced rational function { n, d }:
 *  { q: polynomial part, pieces: [{ num, f, k }] } with N/D = q + Σ num/fᵏ, f irreducible and primitive, deg num < deg f. */
export function apartPieces(r) {
  const [q, rem] = pDivmod(r.n, r.d), pieces = [];
  if (rem.length) {
    const fac = factorPoly(r.d);                                 // d = c · Π fᵢ^mᵢ
    const powers = fac.f.map(([f, m]) => pPow(f, m));
    let N = pScale(rem, ONE.div(fac.c));
    for (let i = 0; i < powers.length; i++) {
      const A = powers[i], B = powers.slice(i + 1).reduce(pMul, [ONE]);
      // N/(A·B) = nA/A + nB/B, from s·A + t·B = 1: nA = N·t mod A, nB = (N − nA·B)/A
      let nA, nB;
      if (deg(B) < 1) { nA = pScale(N, ONE.div(B[0])); nB = []; }
      else {
        const [, tC] = extEuclid(A, B);
        nA = pDivmod(pMul(N, tC), A)[1];
        nB = pDivmod(pSub(N, pMul(nA, B)), A)[0];
      }
      const [f, m] = fac.f[i];                                   // nA/fᵐ in powers of f
      let top = nA;
      for (let k = m; k >= 1 && top.length; k--) {
        const [qq, rr] = pDivmod(top, f);
        if (rr.length) pieces.push({ num: rr, f, k });
        top = qq;
      }
      N = nB;
    }
  }
  return { q, pieces };
}

/** Partial fractions over ℚ: polynomial part + Σ Aₖ(x)/fᵏ with deg Aₖ < deg f, f irreducible. */
export function apart(x, v) {
  const s = simplify(x), w = mainVar(s, v);
  if (!w) throw new SymError('APART works on rational functions of one variable.');
  const r = ratFn(s, w);
  if (!r) throw new SymError('APART needs a ratio of polynomials with rational coefficients.');
  const { q, pieces } = apartPieces(r), terms = [];
  if (q.length) { const qe = fromPoly(q, w); terms.push(...(qe.k === 'add' ? qe.a : [qe])); }
  for (const { num: rr, f, k } of pieces) {                     // rr/fᵏ, keeping fᵏ as a power
    const [cn, pn] = primitive(rr), [cf, pf] = primitive(f), c = cn.div(cf.pow(k));
    const den = pow(fromPoly(pf, w), num(-k));
    terms.push(deg(pn) < 1 ? sMul([num(c.mul(pn[0])), den]) : sMul([num(c), fromPoly(pn, w), den]));
  }
  if (!terms.length) return num(0);
  return terms.length === 1 ? terms[0] : add(...terms);
}
/** s, t with s·a + t·b = 1 (a, b coprime). */
function extEuclid(a, b) {
  let [r0, r1, s0, s1, t0, t1] = [trim(a), trim(b), [ONE], [], [], [ONE]];
  while (r1.length) {
    const [q, r] = pDivmod(r0, r1);
    [r0, r1] = [r1, r];
    [s0, s1] = [s1, pSub(s0, pMul(q, s1))];
    [t0, t1] = [t1, pSub(t0, pMul(q, t1))];
  }
  const L = ONE.div(r0[0]);                                     // gcd is a constant
  return [pScale(s0, L), pScale(t0, L)];
}

export { isNum };
