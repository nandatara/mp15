// Exact solving.
//   solve(f, x):  roots of a polynomial (or of the numerator of a rational function) in radicals.
//                 The polynomial is factored over ℚ first; each irreducible factor of degree 1–4 is
//                 solved by formula (linear, quadratic, Cardano — in trigonometric form when all three
//                 roots are real — and Ferrari), and factors of degree 5 and up numerically at P digits.
//   solveLinear(eqs): a linear system by Gauss–Jordan elimination with exact fractions, including
//                 the parametric solution when there are free variables.
//   evalC(x):     complex value of an expression (used to show and check roots).
import { D, PI, done } from '../core/precision.js';
import * as Cx from '../functions/complex.js';
import { num, sym, add, mul, pow, fn, freeVars, isNum } from './expr.js';
import { simplify, sAdd, sMul, sPow, expand } from './simplify.js';
import { Q, ZERO, ONE, HALF, SymError } from './rational.js';
import { FN } from './functions.js';
import { toPoly, ratFn, factorPoly, deg, trim, primitive } from './poly.js';
import { laguerreRoots } from '../numerics/polyroots.js';

const n_ = v => num(v), I = sym('i');
const S = x => simplify(x);
const sqrt = x => S(pow(x, n_(HALF)));
const cbrt = x => S(pow(x, n_(new Q(1n, 3n))));

/* ---------- complex evaluation ---------- */
const CFN = { sin: Cx.sin, cos: Cx.cos, tan: Cx.tan, asin: Cx.asin, acos: Cx.acos, atan: Cx.atan, sinh: Cx.sinh, cosh: Cx.cosh, tanh: Cx.tanh, asinh: Cx.asinh, acosh: Cx.acosh, atanh: Cx.atanh, ln: Cx.ln, abs: z => Cx.C(Cx.abs(z)) };
export function evalC(x) {
  switch (x.k) {
    case 'num': return Cx.C(x.q.toDecimal(D));
    case 'sym':
      if (x.name === 'pi') return Cx.C(PI());
      if (x.name === 'e') return Cx.C(new D(1).exp());
      if (x.name === 'i') return Cx.C(0, 1);
      throw new SymError(`No value for ${x.name}.`);
    case 'add': return x.a.reduce((s, t) => Cx.add(s, evalC(t)), Cx.C(0));
    case 'mul': return x.a.reduce((s, t) => Cx.mul(s, evalC(t)), Cx.C(1));
    case 'pow': {
      if (x.b.k === 'sym' && x.b.name === 'e') return Cx.exp(evalC(x.e));
      const b = evalC(x.b);
      if (x.e.k === 'num') {
        const q = x.e.q;
        if (q.isInt()) { let r = Cx.C(1), p = q.sign < 0 ? Cx.recip(b) : b; for (let k = q.abs().n; k > 0n; k--) r = Cx.mul(r, p); return r; }
        if (b.im.isZero() && q.d % 2n === 1n) {                       // odd root of a real number: the real root
          const r = b.re.abs().pow(q.toDecimal(D).abs()), v = b.re.isNeg() && q.n % 2n !== 0n ? r.neg() : r;
          return q.sign < 0 ? Cx.C(new D(1).div(v)) : Cx.C(v);
        }
      }
      return Cx.pow(b, evalC(x.e));
    }
    case 'fn': {
      const a = x.a.map(evalC);
      if (CFN[x.f]) return CFN[x.f](a[0]);
      if (a.every(z => z.im.isZero()) && FN[x.f]) return Cx.C(FN[x.f].ev(...a.map(z => z.re)));
      throw new SymError(`Can't evaluate ${x.f} at a complex point.`);
    }
  }
}

/* ---------- formulas ---------- */
const P = (p, i) => num(p[i] || ZERO);
function quadratic(p) {                                   // a x² + b x + c
  const [c, b, a] = [P(p, 0), P(p, 1), P(p, 2)];
  const disc = S(add(mul(b, b), mul(n_(-4), a, c))), r = sqrt(disc), den = S(mul(n_(2), a));
  return [1, -1].map(s => S(mul(add(mul(n_(-1), b), mul(n_(s), r)), pow(den, n_(-1)))));
}
/** Depressed cubic t³ + p t + q: roots in radicals (one real root) or trigonometric form (three real roots). */
function depressedCubic(p, q) {
  const disc = p.pow(3).mul(new Q(4n)).add(q.mul(q).mul(new Q(27n)));      // 4p³ + 27q² (sign of −Δ)
  if (disc.sign > 0) {                                                     // one real root: Cardano
    const s = sqrt(n_(q.mul(q).div(new Q(4n)).add(p.pow(3).div(new Q(27n)))));
    const u = cbrt(add(n_(q.neg().div(new Q(2n))), s)), v = cbrt(add(n_(q.neg().div(new Q(2n))), mul(n_(-1), s)));
    const sum = S(add(u, v)), dif = S(add(u, mul(n_(-1), v)));
    const re = S(mul(n_(new Q(-1n, 2n)), sum)), im = S(mul(n_(HALF), sqrt(n_(3)), dif, I));
    return [sum, S(add(re, im)), S(add(re, mul(n_(-1), im)))];
  }
  // three real roots: t_k = 2√(−p/3) cos(⅓ arccos((3q/2p)√(−3/p)) − 2πk/3)
  const amp = S(mul(n_(2), sqrt(n_(p.neg().div(new Q(3n))))));
  const arg = S(fn('acos', mul(n_(q.mul(new Q(3n)).div(p.mul(new Q(2n)))), sqrt(n_(new Q(-3n).div(p))))));
  return [0, 1, 2].map(k => S(mul(amp, fn('cos', add(mul(n_(new Q(1n, 3n)), arg), mul(n_(new Q(BigInt(-2 * k), 3n)), sym('pi')))))));
}
function cubic(p) {                                        // a x³ + b x² + c x + d
  const [d, c, b, a] = [0, 1, 2, 3].map(i => p[i] || ZERO);
  const pp = a.mul(c).mul(new Q(3n)).sub(b.mul(b)).div(a.mul(a).mul(new Q(3n)));
  const qq = b.pow(3).mul(new Q(2n)).sub(a.mul(b).mul(c).mul(new Q(9n))).add(a.mul(a).mul(d).mul(new Q(27n))).div(a.pow(3).mul(new Q(27n)));
  const shift = n_(b.div(a.mul(new Q(3n))).neg());
  return depressedCubic(pp, qq).map(t => S(add(t, shift)));
}
function quartic(poly) {                                   // monic after dividing by a
  const a = poly[4], [e, d, c, b] = [0, 1, 2, 3].map(i => (poly[i] || ZERO).div(a));
  const p = c.sub(b.mul(b).mul(new Q(3n, 8n)));
  const q = d.sub(b.mul(c).div(new Q(2n))).add(b.pow(3).div(new Q(8n)));
  const r = e.sub(b.mul(d).div(new Q(4n))).add(b.mul(b).mul(c).div(new Q(16n))).sub(b.pow(4).mul(new Q(3n, 256n)));
  const shift = n_(b.div(new Q(4n)).neg());
  let ts;
  if (q.isZero()) {                                        // biquadratic: t² = (−p ± √(p² − 4r))/2
    const s = sqrt(n_(p.mul(p).sub(r.mul(new Q(4n)))));
    ts = [];
    for (const sg of [1, -1]) { const t2 = S(mul(n_(HALF), add(n_(p.neg()), mul(n_(sg), s)))); const t = sqrt(t2); ts.push(t, S(mul(n_(-1), t))); }
  } else {
    // resolvent cubic 8m³ + 8p m² + (2p² − 8r) m − q² = 0; any m > 0
    const res = [q.mul(q).neg(), p.mul(p).mul(new Q(2n)).sub(r.mul(new Q(8n))), p.mul(new Q(8n)), new Q(8n)];
    let m = null;
    for (const [g] of factorPoly(res).f) if (deg(g) === 1) { const root = g[0].neg().div(g[1]); if (root.sign > 0) { m = n_(root); break; } }
    if (!m) {                                              // largest real root of the resolvent
      const roots = cubic(res).filter(z => evalC(z).im.abs().lt('1e-30'));
      roots.sort((u, v) => evalC(v).re.cmp(evalC(u).re));
      m = roots[0];
    }
    const s2m = sqrt(S(mul(n_(2), m)));
    ts = [];
    for (const s1 of [1, -1]) {
      const inner = sqrt(S(mul(n_(-1), add(n_(p.mul(new Q(2n))), mul(n_(2), m), mul(n_(s1), sqrt(n_(2)), n_(q), pow(sqrt(m), n_(-1)))))));
      for (const s2 of [1, -1]) ts.push(S(mul(n_(HALF), add(mul(n_(s1), s2m), mul(n_(s2), inner)))));
    }
  }
  return ts.map(t => S(add(t, shift)));
}
/** Roots of a degree ≥ 5 factor at P digits: { re, im } Decimals (no formula in radicals in general). */
function numericRoots(g) {
  const { roots } = laguerreRoots(g.map(c => c.toDecimal(D)));
  const tiny = new D(10).pow(-(D.precision - 8));
  return roots.map(([re, im]) => ({ re: done(re), im: im.abs().lte(tiny) ? new D(0) : done(im) }));
}

/** Roots of f = 0 in v: [{ root, mult, approx }]. f may be "lhs - rhs" already. */
export function solve(x, v) {
  const s = simplify(x), vs = [...freeVars(s)];
  const w = v && vs.includes(v) ? v : vs.length === 1 ? vs[0] : null;
  if (!w) throw new SymError(vs.length ? `Solve for which variable? (${vs.join(', ')}) Set it in the variable box.` : 'There is no variable to solve for.');
  let p = toPoly(s, w);
  if (!p) { const r = ratFn(s, w); if (!r) throw new SymError('SOLVE handles polynomial and rational equations in one variable.'); p = r.n; }
  p = trim(p);
  if (!p.length) return { all: true };
  if (deg(p) < 1) return { none: true };
  const out = [];
  for (const [g, mult] of factorPoly(p).f) {
    const d = deg(g);
    if (d > 4) { for (const z of numericRoots(g)) out.push({ root: null, value: z, mult, approx: true }); continue; }
    const roots = d === 1 ? [n_(g[0].neg().div(g[1]))] : d === 2 ? quadratic(g) : d === 3 ? cubic(g) : quartic(g);
    for (const root of roots) out.push({ root, mult, approx: false });
  }
  return { roots: out, v: w };
}

/* ---------- linear systems ---------- */
/** Solve linear equations (each an expression = 0). Returns { sol: [[var, expr]], free: [vars] } or { none }. */
export function solveLinear(eqs, varsWanted) {
  const vars = varsWanted && varsWanted.length ? varsWanted : [...new Set(eqs.flatMap(e => [...freeVars(e)]))].sort();
  if (!vars.length) throw new SymError('There are no unknowns.');
  const rows = eqs.map(e => {
    const x = expand(e), row = vars.map(() => ZERO); let c = ZERO;
    for (const t of x.k === 'add' ? x.a : [x]) {
      if (t.k === 'num') { c = c.add(t.q); continue; }
      const fs = t.k === 'mul' ? t.a : [t], coef = fs[0].k === 'num' ? fs[0].q : ONE, rest = fs.filter(f => f.k !== 'num');
      const j = rest.length === 1 && rest[0].k === 'sym' ? vars.indexOf(rest[0].name) : -1;
      if (j < 0) throw new SymError('These equations aren\'t linear in the unknowns.');
      row[j] = row[j].add(coef);
    }
    return [...row, c.neg()];
  });
  // Gauss–Jordan with exact fractions
  const m = rows.length, n = vars.length, piv = [];
  let r = 0;
  for (let j = 0; j < n && r < m; j++) {
    const k = rows.findIndex((row, i) => i >= r && !row[j].isZero());
    if (k < 0) continue;
    [rows[r], rows[k]] = [rows[k], rows[r]];
    const inv = ONE.div(rows[r][j]);
    rows[r] = rows[r].map(c => c.mul(inv));
    for (let i = 0; i < m; i++) if (i !== r && !rows[i][j].isZero()) { const f = rows[i][j]; rows[i] = rows[i].map((c, jj) => c.sub(f.mul(rows[r][jj]))); }
    piv.push(j); r++;
  }
  if (rows.some((row, i) => i >= r && !row[n].isZero())) return { none: true, vars };
  const free = vars.filter((_, j) => !piv.includes(j));
  const sol = piv.map((j, i) => [vars[j], sAdd([num(rows[i][n]), ...vars.map((u, jj) => (piv.includes(jj) ? null : sMul([num(rows[i][jj].neg()), sym(u)]))).filter(Boolean)])]);
  return { sol, free, vars };
}

export { primitive };
