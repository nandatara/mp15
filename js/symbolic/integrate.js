// Symbolic integration: a table in the style of Gradshteyn & Ryzhik plus the classical methods.
//
// integrate(f, x) tries, in order, on each piece of f:
//   1. constants and linearity            ∫(af + bg) = a∫f + b∫g
//   2. rational functions                 polynomial part + partial fractions → ln, arctan, reduction (G&R 2.1)
//   3. the table of basic forms           xⁿ, eˣ, aˣ, ln, trig, hyperbolic, inverse trig (G&R 2.01)
//   4. linear substitution                f(ax + b): integrate f(u), divide by a
//   5. trigonometric powers               reduction formulas, sinᵐcosⁿ by substitution (G&R 2.51–2.53)
//   6. eᵃˣ·sin bx, eᵃˣ·cos bx             (G&R 2.66)
//   7. quadratic radicals                 √(ax² + bx + c) and its reciprocal (G&R 2.26)
//   8. substitution u = g(x)              when f/g′ is a function of g alone ("derivative divides")
//   9. integration by parts               polynomial × eˣ, sin, cos, sinh, cosh; × ln, arctan, arcsin, … (G&R 2.7, 2.8)
//  10. special functions                  e^(quadratic) → erf (G&R 8.25); sin x/x → Si, cos x/x → Ci (8.23); eˣ/x → Ei (8.21)
//  11. Weierstrass t = tan(x/2)           any rational function of sin x and cos x (G&R 2.5)
// Every answer is differentiated and compared with f at several points before it is returned.
// References are to sections of Gradshteyn & Ryzhik, Table of Integrals, Series, and Products.
import { D, getP } from '../core/precision.js';
import { num, sym, add, mul, pow, fn, key, has, isNum, freeVars } from './expr.js';
import { simplify, sAdd, sMul, sPow, expand } from './simplify.js';
import { Q, HALF, SymError } from './rational.js';
import { diff, subst } from './diff.js';
import { evaluate } from './evaluate.js';
import { toPoly, ratFn, apartPieces, primitive, fromPoly, deg } from './poly.js';
import { tanhSinh } from '../programming/integrate.js';
import { toText } from './print.js';

const S = simplify, M1 = num(-1), ONE = num(1);
const q = (n, d = 1n) => num(new Q(BigInt(n), BigInt(d)));
const recip = x => pow(x, M1);
const sqrtE = x => pow(x, num(HALF));
const lnAbs = x => fn('ln', fn('abs', x));
const MAXDEPTH = 14;

/** Replace every occurrence of subtree s by r. */
function replace(x, s, r) {
  if (key(x) === key(s)) return r;
  if (x.k === 'pow') return pow(replace(x.b, s, r), replace(x.e, s, r));
  if (x.a) return { ...x, a: x.a.map(y => replace(y, s, r)) };
  return x;
}
/** u = a·v + b with rational a ≠ 0, b → { a, b } (Q), else null. */
function linear(u, v) {
  const p = toPoly(u, v);
  return p && deg(p) === 1 ? { a: p[1], b: p[0] || new Q(0n) } : null;
}
/** Split a product into [factor free of v, factor with v]. */
function splitConst(g, v) {
  if (g.k !== 'mul') return has(g, v) ? [ONE, g] : [g, ONE];
  const c = g.a.filter(f => !has(f, v)), d = g.a.filter(f => has(f, v));
  return [c.length ? sMul(c) : ONE, d.length ? sMul(d) : ONE];
}
const factorsOf = g => (g.k === 'mul' ? g.a : [g]);
const isTrigOf = (f, v, names) => f.k === 'fn' && names.includes(f.f) && f.a.length === 1 && f.a[0].k === 'sym' && f.a[0].name === v;

class Ctx { constructor() { this.steps = []; this.refs = new Set(); } note(step, ref) { if (step && !this.steps.includes(step)) this.steps.push(step); if (ref) this.refs.add(ref); } }

/* ---------- 2. rational functions ---------- */
function intRational(g, v, cx) {
  const r = ratFn(g, v); if (!r) return null;
  const { q: poly, pieces } = apartPieces(r), x = sym(v), out = [];
  if (poly.length) out.push(...poly.map((c, i) => sMul([num(c.div(new Q(BigInt(i + 1)))), sPow(x, q(i + 1))])));
  if (pieces.length) cx.note(pieces.length > 1 || pieces[0].k > 1 || deg(pieces[0].f) > 1 ? 'partial fractions' : null, 'G&R 2.1');
  for (const { num: N, f: f0, k } of pieces) {
    const [cf, f] = primitive(f0), Nq = N.map(c => c.div(cf.pow(k)));      // N/f0ᵏ = (N/cfᵏ)/fᵏ
    const fe = fromPoly(f, v);
    if (deg(f) === 1) {                                                     // c/(ax + b)ᵏ
      const a = f[1], c = Nq[0];
      out.push(k === 1 ? sMul([num(c.div(a)), S(lnAbs(fe))]) : sMul([num(c.div(a.mul(new Q(BigInt(1 - k))))), sPow(fe, q(1 - k))]));
      continue;
    }
    if (deg(f) !== 2) return null;                                          // irreducible cubic or higher: no closed form here
    const [c0, b, a] = f, p = Nq[1] || new Q(0n), qq = Nq[0] || new Q(0n);
    const Dl = a.mul(c0).mul(new Q(4n)).sub(b.mul(b));                      // Δ = 4ac − b²
    // (p x + q)/fᵏ = p/(2a)·f′/fᵏ + (q − p b/(2a))/fᵏ
    const A = p.div(a.mul(new Q(2n))), B = qq.sub(p.mul(b).div(a.mul(new Q(2n))));
    if (!A.isZero()) out.push(sMul([num(A), k === 1 ? S(Dl.sign > 0 && a.sign > 0 ? fn('ln', fe) : lnAbs(fe)) : sMul([q(1, 1), num(new Q(1n).div(new Q(BigInt(1 - k)))), sPow(fe, q(1 - k))])]));
    if (!B.isZero()) out.push(sMul([num(B), Jk(a, b, c0, Dl, fe, x, k)]));
  }
  return sAdd(out);
}
/** ∫ dx/fᵏ, f = ax² + bx + c irreducible over ℚ, Δ = 4ac − b² (reduction formula, G&R 2.17). */
function Jk(a, b, c, Dl, fe, x, k) {
  const lin = S(add(mul(num(a.mul(new Q(2n))), x), num(b)));               // 2ax + b
  if (k === 1) {
    if (Dl.sign > 0) { const r = S(sqrtE(num(Dl))); return S(mul(q(2), recip(r), fn('atan', mul(lin, recip(r))))); }
    const r = S(sqrtE(num(Dl.neg()))), a2 = num(a.mul(new Q(2n)));       // real irrational roots x = (−b ± r)/(2a)
    const lo = S(add(x, mul(add(num(b), mul(M1, r)), recip(a2)))), hi = S(add(x, mul(add(num(b), r), recip(a2))));
    return S(mul(recip(r), lnAbs(mul(lo, recip(hi)))));
  }
  const K = new Q(BigInt(k - 1));
  return sAdd([sMul([lin, num(new Q(1n).div(K.mul(Dl))), sPow(fe, q(1 - k))]), sMul([num(new Q(BigInt(2 * (2 * k - 3))).mul(a).div(K.mul(Dl))), Jk(a, b, c, Dl, fe, x, k - 1)])]);
}

/* ---------- 3. table of basic forms (argument exactly v) ---------- */
function table(g, v, cx) {
  const x = sym(v);
  if (g.k === 'sym' && g.name === v) return cx.note(null, 'G&R 2.01'), S(mul(q(1, 2), pow(x, q(2))));
  if (g.k === 'pow' && g.b.k === 'sym' && g.b.name === v && !has(g.e, v)) {          // xⁿ
    if (isNum(g.e, -1)) { cx.note(null, 'G&R 2.01'); return S(lnAbs(x)); }
    cx.note(null, 'G&R 2.01'); return S(mul(pow(x, add(g.e, ONE)), recip(add(g.e, ONE))));
  }
  if (g.k === 'pow' && !has(g.b, v) && g.e.k === 'sym' && g.e.name === v) {         // eˣ, aˣ
    cx.note(null, 'G&R 2.31');
    return g.b.k === 'sym' && g.b.name === 'e' ? g : S(mul(g, recip(fn('ln', g.b))));
  }
  if (g.k === 'pow' && g.e.k === 'num' && g.e.q.isInt() && g.e.q.n === -2n && g.b.k === 'fn' && g.b.a[0].k === 'sym' && g.b.a[0].name === v) {
    if (g.b.f === 'cos') return cx.note(null, 'G&R 2.01'), fn('tan', x);                  // sec²
    if (g.b.f === 'sin') return cx.note(null, 'G&R 2.01'), S(mul(M1, recip(fn('tan', x)))); // csc²
    if (g.b.f === 'cosh') return cx.note(null, 'G&R 2.01'), fn('tanh', x);
  }
  if (g.k !== 'fn' || g.a.length !== 1 || g.a[0].k !== 'sym' || g.a[0].name !== v) return null;
  cx.note(null, 'G&R 2.01');
  switch (g.f) {
    case 'sin': return S(mul(M1, fn('cos', x)));
    case 'cos': return fn('sin', x);
    case 'tan': return S(mul(M1, lnAbs(fn('cos', x))));
    case 'sinh': return fn('cosh', x);
    case 'cosh': return fn('sinh', x);
    case 'tanh': return fn('ln', fn('cosh', x));
    case 'ln': cx.note('by parts: u = ln x, dv = dx', 'G&R 2.71'); return S(add(mul(x, fn('ln', x)), mul(M1, x)));
    case 'log': return S(mul(add(mul(x, fn('ln', x)), mul(M1, x)), recip(fn('ln', num(10)))));
    case 'atan': cx.note('by parts', 'G&R 2.82'); return S(add(mul(x, fn('atan', x)), mul(q(-1, 2), fn('ln', add(pow(x, q(2)), ONE)))));
    case 'asin': cx.note('by parts', 'G&R 2.81'); return S(add(mul(x, fn('asin', x)), sqrtE(add(ONE, mul(M1, pow(x, q(2)))))));
    case 'acos': cx.note('by parts', 'G&R 2.81'); return S(add(mul(x, fn('acos', x)), mul(M1, sqrtE(add(ONE, mul(M1, pow(x, q(2))))))));
    case 'asinh': return S(add(mul(x, fn('asinh', x)), mul(M1, sqrtE(add(pow(x, q(2)), ONE)))));
    case 'acosh': return S(add(mul(x, fn('acosh', x)), mul(M1, sqrtE(add(pow(x, q(2)), M1)))));
    case 'atanh': return S(add(mul(x, fn('atanh', x)), mul(q(1, 2), fn('ln', add(ONE, mul(M1, pow(x, q(2))))))));
    case 'erf': return S(add(mul(x, fn('erf', x)), mul(recip(sqrtE(sym('pi'))), pow(sym('e'), mul(M1, pow(x, q(2)))))));
  }
  return null;
}

/* ---------- 4. linear substitution ---------- */
function linearSub(g, v, cx, depth) {
  const cands = [];
  const walk = y => {
    if (y.k === 'fn') y.a.forEach(a => { cands.push(a); walk(a); });
    else if (y.k === 'pow') { cands.push(y.b, y.e); walk(y.b); walk(y.e); }
    else if (y.a) y.a.forEach(walk);
  };
  walk(g);
  for (const u of cands) {
    if (u.k === 'sym' || !has(u, v)) continue;
    const L = linear(u, v); if (!L) continue;
    const t = '__u' + depth, gt = S(replace(g, u, sym(t)));
    if (has(gt, v)) continue;
    const r = int(gt, t, cx, depth + 1);
    if (r) { cx.note(`linear substitution u = ${show(u)}`); return S(mul(num(new Q(1n).div(L.a)), subst(r, t, u))); }
  }
  return null;
}

/* ---------- 5. trigonometric powers ---------- */
function trigPowers(g, v, cx, depth) {
  const x = sym(v), fs = factorsOf(g);
  let m = 0, n = 0, other = false, tanN = 0;
  for (const f of fs) {
    const b = f.k === 'pow' ? f.b : f, e = f.k === 'pow' ? f.e : ONE;
    if (!(e.k === 'num' && e.q.isInt())) { other = true; break; }
    const k = Number(e.q.n);
    if (isTrigOf(b, v, ['sin'])) m += k; else if (isTrigOf(b, v, ['cos'])) n += k; else if (isTrigOf(b, v, ['tan'])) tanN += k; else { other = true; break; }
  }
  if (other) return null;
  if (tanN && !m && !n && tanN >= 2) {                                    // ∫tanⁿ = tanⁿ⁻¹/(n−1) − ∫tanⁿ⁻²
    const rest = int(S(pow(fn('tan', x), q(tanN - 2))), v, cx, depth + 1); if (!rest) return null;
    cx.note('reduction formula for tanⁿ', 'G&R 2.53');
    return sAdd([S(mul(pow(fn('tan', x), q(tanN - 1)), q(1, tanN - 1))), sMul([M1, rest])]);
  }
  if (tanN) return null;
  if (m === 0 && n >= 2 || n === 0 && m >= 2) {                           // reduction: ∫sinⁿ = −sinⁿ⁻¹cos/n + (n−1)/n ∫sinⁿ⁻²
    const s = m ? 'sin' : 'cos', k = m || n, other2 = m ? 'cos' : 'sin';
    const rest = k === 2 ? x : int(S(pow(fn(s, x), q(k - 2))), v, cx, depth + 1); if (!rest) return null;
    cx.note(`reduction formula for ${s}ⁿ`, 'G&R 2.51');
    const head = S(mul(q(m ? -1 : 1, k), pow(fn(s, x), q(k - 1)), fn(other2, x)));
    return sAdd([head, sMul([q(k - 1, k), rest])]);
  }
  if (m > 0 && n > 0 || m < 0 || n < 0) {
    // odd positive power of one: peel it off and write the rest in terms of the other, then substitute
    const t = '__t' + depth, T = sym(t);
    if (m > 0 && m % 2 === 1) {                                           // sinᵐcosⁿ = −(1 − c²)^((m−1)/2) cⁿ · (−sin)
      const h = S(mul(M1, pow(add(ONE, mul(M1, pow(T, q(2)))), q((m - 1) / 2)), pow(T, q(n))));
      const r = int(expand(h), t, cx, depth + 1); if (!r) return null;
      cx.note('substitution u = cos x', 'G&R 2.51'); return subst(r, t, fn('cos', x));
    }
    if (n > 0 && n % 2 === 1) {
      const h = S(mul(pow(add(ONE, mul(M1, pow(T, q(2)))), q((n - 1) / 2)), pow(T, q(m))));
      const r = int(expand(h), t, cx, depth + 1); if (!r) return null;
      cx.note('substitution u = sin x', 'G&R 2.51'); return subst(r, t, fn('sin', x));
    }
    if (m > 0 && n > 0 && m % 2 === 0 && n % 2 === 0) {                 // both even: sin² = 1 − cos², then reduce
      const h = expand(S(mul(pow(add(ONE, mul(M1, pow(fn('cos', x), q(2)))), q(m / 2)), pow(fn('cos', x), q(n)))));
      const r = int(h, v, cx, depth + 1); if (r) cx.note('sin²x = 1 − cos²x', 'G&R 2.51');
      return r;
    }
  }
  return null;
}

/* ---------- 6. exponential × sine or cosine ---------- */
function expTrig(g, v, cx) {
  const fs = factorsOf(g); if (fs.length !== 2) return null;
  const E = fs.find(f => f.k === 'pow' && f.b.k === 'sym' && f.b.name === 'e'), T = fs.find(f => f.k === 'fn' && (f.f === 'sin' || f.f === 'cos'));
  if (!E || !T) return null;
  const Lu = linear(E.e, v), Lw = linear(T.a[0], v); if (!Lu || !Lw) return null;
  const a = num(Lu.a), c = num(Lw.a), w = T.a[0], den = S(add(mul(a, a), mul(c, c)));
  cx.note('two integrations by parts', 'G&R 2.66');
  const body = T.f === 'sin' ? add(mul(a, fn('sin', w)), mul(M1, c, fn('cos', w))) : add(mul(a, fn('cos', w)), mul(c, fn('sin', w)));
  return S(mul(E, body, recip(den)));
}

/* ---------- 7. quadratic radicals ---------- */
function radicals(g, v, cx) {
  const x = sym(v);
  const [P, R, e] = (() => {                                              // g = P(x) · R^e, R quadratic, e = ±1/2 or −3/2
    let Rf = null; const rest = [];
    for (const f of factorsOf(g)) {
      if (!Rf && f.k === 'pow' && f.e.k === 'num' && f.e.q.d === 2n) { const p = toPoly(f.b, v); if (p && deg(p) === 2) { Rf = [p, f.e.q]; continue; } }
      rest.push(f);
    }
    return Rf ? [rest.length ? toPoly(sMul(rest), v) : [new Q(1n)], Rf[0], Rf[1]] : [null, null, null];
  })();
  if (!R || !P || deg(P) > 1) return null;
  const [c, b, a] = R, Re = fromPoly(R, v), lin = S(add(mul(num(a.mul(new Q(2n))), x), num(b)));
  const disc = b.mul(b).sub(a.mul(c).mul(new Q(4n)));                     // b² − 4ac
  const I0 = () => {                                                      // ∫ dx/√R
    if (a.sign > 0) {
      if (b.isZero() && c.sign > 0) return S(mul(recip(sqrtE(num(a))), fn('asinh', mul(x, sqrtE(num(a.div(c)))))));
      if (b.isZero() && c.sign < 0) return S(mul(recip(sqrtE(num(a))), fn('acosh', mul(x, sqrtE(num(a.div(c.neg())))))));
      return S(mul(recip(sqrtE(num(a))), lnAbs(add(mul(q(2), sqrtE(mul(num(a), Re))), lin))));
    }
    if (disc.sign <= 0) return null;                                      // R < 0 everywhere
    return S(mul(M1, recip(sqrtE(num(a.neg()))), fn('asin', mul(lin, recip(sqrtE(num(disc)))))));
  };
  cx.note(null, 'G&R 2.26');
  const p1 = P[1] || new Q(0n), p0 = P[0] || new Q(0n);
  const parts = [];
  if (e.eq(new Q(-1n, 2n))) {                                             // (p1 x + p0)/√R = p1/(2a)·R′/√R + (p0 − p1 b/(2a))/√R
    if (!p1.isZero()) parts.push(S(mul(num(p1.div(a)), sqrtE(Re))));
    const k = p0.sub(p1.mul(b).div(a.mul(new Q(2n))));
    if (!k.isZero()) { const i0 = I0(); if (!i0) return null; parts.push(sMul([num(k), i0])); }
  } else if (e.eq(HALF)) {
    if (!p1.isZero()) parts.push(S(mul(num(p1.div(a.mul(new Q(3n)))), pow(Re, q(3, 2)))));   // x√R part via R^(3/2)
    const k = p0.sub(p1.mul(b).div(a.mul(new Q(2n))));
    if (!k.isZero()) {                                                    // ∫√R = (2ax + b)√R/(4a) + (4ac − b²)/(8a) ∫dx/√R
      const i0 = I0(); if (!i0) return null;
      parts.push(sMul([num(k), sAdd([S(mul(lin, sqrtE(Re), recip(num(a.mul(new Q(4n)))))), sMul([num(disc.neg().div(a.mul(new Q(8n)))), i0])])]));
    }
  } else if (e.eq(new Q(-3n, 2n)) && p1.isZero()) {                       // ∫ dx/R^(3/2) = 2(2ax + b)/((4ac − b²)√R)
    parts.push(S(mul(num(p0), q(2), lin, recip(mul(num(disc.neg()), sqrtE(Re))))));
  } else return null;
  return sAdd(parts);
}

/* ---------- 8. substitution: f = h(u)·u′ ---------- */
function substitution(g, v, cx, depth) {
  const seen = new Set(), cands = [];
  const walk = y => {
    if (!has(y, v) || (y.k === 'sym')) return;
    const k = key(y);
    if (!seen.has(k) && key(y) !== key(g)) { seen.add(k); cands.push(y); }
    if (y.k === 'pow') { walk(y.b); walk(y.e); } else if (y.a) y.a.forEach(walk);
  };
  walk(g);
  cands.sort((p, r) => key(r).length - key(p).length);                   // try bigger pieces first
  for (const u of cands) {
    if (linear(u, v)) continue;
    let du; try { du = diff(u, v); } catch (e) { continue; }
    if (isNum(du, 0)) continue;
    const t = '__s' + depth, h = S(replace(S(mul(g, recip(du))), u, sym(t)));
    if (has(h, v)) continue;
    const r = int(h, t, cx, depth + 1);
    if (r) { cx.note(`substitution u = ${show(u)}`); return subst(r, t, u); }
  }
  return null;
}

/* ---------- 9. integration by parts ---------- */
const LOGLIKE = ['ln', 'log', 'atan', 'asin', 'acos', 'asinh', 'acosh', 'atanh'];
function byParts(g, v, cx, depth) {
  const fs = factorsOf(g);
  // u = polynomial, dv = eˣ, sin, cos, sinh, cosh of a linear argument
  const T = fs.find(f => (f.k === 'pow' && f.b.k === 'sym' && f.b.name === 'e' && linear(f.e, v)) || (f.k === 'fn' && ['sin', 'cos', 'sinh', 'cosh'].includes(f.f) && linear(f.a[0], v)));
  if (T) {
    const rest = fs.filter(f => f !== T), P = rest.length ? toPoly(sMul(rest), v) : null;
    if (P && deg(P) >= 1) {
      const u = fromPoly(P, v), V = int(T, v, cx, depth + 1); if (!V) return null;
      const r = int(S(mul(diff(u, v), V)), v, cx, depth + 1); if (!r) return null;
      cx.note('integration by parts: u = polynomial', 'G&R 2.32');
      return sAdd([S(mul(u, V)), sMul([M1, r])]);
    }
  }
  // u = ln, arctan, …, dv = polynomial
  const Lf = fs.find(f => (f.k === 'fn' && LOGLIKE.includes(f.f)) || (f.k === 'pow' && f.b.k === 'fn' && f.b.f === 'ln' && f.e.k === 'num' && f.e.q.isInt() && f.e.q.sign > 0));
  if (Lf) {
    const rest = fs.filter(f => f !== Lf), dv = rest.length ? sMul(rest) : ONE;
    if (has(dv, v) && !toPoly(dv, v) && !(dv.k === 'pow' && dv.b.k === 'sym' && dv.b.name === v && !has(dv.e, v))) return null;
    const V = int(dv, v, cx, depth + 1); if (!V) return null;
    const r = int(S(mul(diff(Lf, v), V)), v, cx, depth + 1); if (!r) return null;
    cx.note(`integration by parts: u = ${show(Lf)}`, Lf.k === 'fn' && Lf.f !== 'ln' && Lf.f !== 'log' ? 'G&R 2.8' : 'G&R 2.72');
    return sAdd([S(mul(Lf, V)), sMul([M1, r])]);
  }
  return null;
}

/* ---------- 10. special functions ---------- */
function special(g, v, cx) {
  const x = sym(v), fs = factorsOf(g);
  if (g.k === 'pow' && g.b.k === 'sym' && g.b.name === 'e') {             // e^(ax² + bx + c), a < 0 → erf
    const p = toPoly(g.e, v);
    if (p && deg(p) === 2 && p[2].sign < 0) {
      const [c, b, a] = [p[0] || new Q(0n), p[1] || new Q(0n), p[2]], na = a.neg();
      const h = b.div(a.mul(new Q(2n))), k = c.sub(b.mul(b).div(a.mul(new Q(4n))));   // a(x + h)² + k
      cx.note('complete the square', 'G&R 8.25');
      return S(mul(pow(sym('e'), num(k)), sqrtE(sym('pi')), recip(mul(q(2), sqrtE(num(na)))), fn('erf', mul(sqrtE(num(na)), add(x, num(h))))));
    }
  }
  if (fs.length === 2) {                                                  // sin(ax)/x, cos(ax)/x, e^(ax)/x
    const inv = fs.find(f => f.k === 'pow' && f.b.k === 'sym' && f.b.name === v && isNum(f.e, -1)), other = fs.find(f => f !== inv);
    if (inv && other) {
      const arg = other.k === 'fn' ? other.a[0] : other.k === 'pow' && other.b.k === 'sym' && other.b.name === 'e' ? other.e : null;
      const L = arg && linear(arg, v);
      if (L && L.b.isZero()) {
        if (other.k === 'fn' && other.f === 'sin') return cx.note(null, 'G&R 8.23'), fn('si', arg);
        if (other.k === 'fn' && other.f === 'cos') return cx.note(null, 'G&R 8.23'), fn('ci', arg);
        if (other.k === 'fn' && other.f === 'sinh') return null;
        if (other.k === 'pow') return cx.note(null, 'G&R 8.21'), fn('ei', arg);
      }
    }
  }
  if (g.k === 'pow' && isNum(g.e, -1) && g.b.k === 'fn' && g.b.f === 'ln' && g.b.a[0].k === 'sym' && g.b.a[0].name === v)   // 1/ln x = li x
    return cx.note('logarithmic integral li(x) = Ei(ln x)', 'G&R 8.21'), fn('ei', fn('ln', x));
  return null;
}

/* ---------- 11. Weierstrass substitution ---------- */
function weierstrass(g, v, cx, depth) {
  const x = sym(v), t = '__w' + depth, T = sym(t);
  let ok = true;
  const go = y => {
    if (y.k === 'sym' && y.name === v) { ok = false; return y; }
    if (isTrigOf(y, v, ['sin'])) return mul(q(2), T, recip(add(ONE, pow(T, q(2)))));
    if (isTrigOf(y, v, ['cos'])) return mul(add(ONE, mul(M1, pow(T, q(2)))), recip(add(ONE, pow(T, q(2)))));
    if (isTrigOf(y, v, ['tan'])) return mul(q(2), T, recip(add(ONE, mul(M1, pow(T, q(2))))));
    if (y.k === 'pow') return pow(go(y.b), go(y.e));
    if (y.a) return { ...y, a: y.a.map(go) };
    return y;
  };
  const h0 = go(g); if (!ok) return null;
  const h = S(mul(h0, q(2), recip(add(ONE, pow(T, q(2))))));
  if (!ratFn(h, t)) return null;
  const cx2 = new Ctx(), r = intRational(h, t, cx2); if (!r) return null;
  cx.note('Weierstrass substitution t = tan(x/2)', 'G&R 2.5');
  return subst(r, t, fn('tan', mul(q(1, 2), x)));
}

/* ---------- driver ---------- */
const show = u => toText(u).replace(/__\w+/g, 'u');

function int(g, v, cx, depth) {
  if (depth > MAXDEPTH) return null;
  g = S(g);
  if (!has(g, v)) return S(mul(g, sym(v)));
  if (g.k === 'add') {
    const parts = [];
    for (const t of g.a) { const r = int(t, v, cx, depth + 1); if (!r) return null; parts.push(r); }
    if (depth === 0) cx.note('linearity');
    return sAdd(parts);
  }
  const [c, h] = splitConst(g, v);
  if (!isNum(c, 1)) { const r = int(h, v, cx, depth + 1); return r && sMul([c, r]); }
  const methods = [
    () => (toPoly(h, v) || ratFn(h, v)) ? intRational(h, v, cx) : null,
    () => table(h, v, cx),
    () => linearSub(h, v, cx, depth),
    () => trigPowers(h, v, cx, depth),
    () => expTrig(h, v, cx),
    () => radicals(h, v, cx),
    () => special(h, v, cx),
    () => substitution(h, v, cx, depth),
    () => byParts(h, v, cx, depth),
    () => {                                                       // expand products and powers of sums, then retry
      const e = expand(h); return e.k === 'add' && key(e) !== key(h) ? int(e, v, cx, depth + 1) : null;
    },
    () => weierstrass(h, v, cx, depth),
  ];
  for (const m of methods) { const r = m(); if (r) return r; }
  return null;
}

/** Points where F′ and f are compared. */
const PTS = ['0.37', '0.81', '1.43', '2.29', '0.13', '-0.57', '3.7', '-1.9'];
function check(F, f, v) {
  const dF = diff(F, v), tol = new D(10).pow(-Math.floor(getP() / 2));
  let good = 0;
  for (const p of PTS) {
    let a, b;
    try { a = evaluate(dF, { [v]: new D(p) }); b = evaluate(f, { [v]: new D(p) }); } catch (e) { continue; }
    if (a.minus(b).abs().gt(tol.times(D.max(1, b.abs())))) return false;
    if (++good >= 4) break;
  }
  return good >= 2;
}

/** Antiderivative of f in v: { F, steps, refs }. Throws if no method applies. */
export function integrate(f, v) {
  const g = S(f);
  const vs = [...freeVars(g)];
  if (!v) v = vs.length === 1 ? vs[0] : 'x';
  const cx = new Ctx();
  let F;
  try { F = int(g, v, cx, 0); } catch (e) { if (e.sym || e.calcErr !== undefined) F = null; else throw e; }
  if (!F) throw new SymError(`No antiderivative found in elementary or tabulated functions. (∫ on the keyboard can still do the definite integral numerically.)`);
  if (!check(F, g, v)) throw new SymError('An internal check failed: the derivative of the answer did not match the integrand. Please report this expression.');
  return { F: S(F), steps: cx.steps, refs: [...cx.refs].sort(), v };
}

/** Definite integral: exact F(b) − F(a) and the tanh–sinh value at P digits. */
export function definite(f, v, a, b) {
  const { F, steps, refs } = integrate(f, v);
  const g = S(f), A = S(a), B = S(b);
  let quad = null;
  try { quad = tanhSinh(x => evaluate(g, { [v]: x }), evaluate(A), evaluate(B)); } catch (e) { if (!e.sym && e.calcErr === undefined) throw e; }
  let exact = null, value = null;
  try { exact = S(add(subst(F, v, B), mul(M1, subst(F, v, A)))); value = evaluate(exact); } catch (e) { exact = null; value = null; }
  const agree = !!quad && value !== null && value.minus(quad.I).abs().lte(new D(10).pow(-Math.floor(getP() / 2)).times(D.max(1, quad.I.abs())));
  // F(b) − F(a) is only the answer when F is continuous on [a, b]: trust it only if quadrature agrees
  return { F, exact: agree ? exact : null, value: agree ? value : null, formal: exact, quad: quad && quad.I, err: quad && quad.err, agree, steps, refs };
}
