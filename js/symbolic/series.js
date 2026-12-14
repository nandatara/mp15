// Exact Fourier and Legendre series on the Symbolic tab.
//   fourierSeries(f, x, L, N): a₀/2 + Σₙ₌₁ᴺ aₙ cos(nπx/L) + bₙ sin(nπx/L) on [−L, L]
//   legendreSeries(f, x, N):   Σₙ₌₀ᴺ cₙ Pₙ(x) on [−1, 1]
// Each coefficient is an exact definite integral, F(b) − F(a), from the symbolic integrator. abs(x) and
// sign(x) are allowed: the interval is split at 0, where they become ±x and ±1. Every coefficient is
// checked against tanh–sinh quadrature, so a wrong antiderivative cannot slip through.
import { D } from '../core/precision.js';
import { num, sym, add, mul, pow, fn, isNum, has } from './expr.js';
import { simplify } from './simplify.js';
import { SymError } from './rational.js';
import { subst } from './diff.js';
import { evaluate } from './evaluate.js';
import { integrate } from './integrate.js';
import { tanhSinh } from '../programming/integrate.js';

const PI = sym('pi');
const fail = m => { throw new SymError(m); };

/** Replace abs(v) by s·v and sign(v) by s (s = ±1); any other abs or sign of v is not allowed. */
function half(e, v, s) {
  if (e.k === 'fn' && (e.f === 'abs' || e.f === 'sign') && has(e, v)) {
    const a = e.a[0];
    if (!(a.k === 'sym' && a.name === v)) fail(`abs and sign are allowed only of ${v} itself, e.g. abs(${v}).`);
    return e.f === 'abs' ? mul(num(s), sym(v)) : num(s);
  }
  if (e.k === 'add' || e.k === 'mul') return { ...e, a: e.a.map(t => half(t, v, s)) };
  if (e.k === 'pow') return { ...e, b: half(e.b, v, s), e: half(e.e, v, s) };
  if (e.k === 'fn') return { ...e, a: e.a.map(t => half(t, v, s)) };
  return e;
}
const kids = e => (e.k === 'add' || e.k === 'mul' || e.k === 'fn' ? e.a : e.k === 'pow' ? [e.b, e.e] : []);
const piecewise = e => (e.k === 'fn' && (e.f === 'abs' || e.f === 'sign')) || kids(e).some(piecewise);

/** Antiderivatives built from these can jump where a branch is crossed; all others are continuous. */
const JUMPY = new Set(['atan', 'acot', 'ln', 'log', 'asin', 'acos', 'abs', 'sign', 'atanh', 'acoth']);
const jumpy = e => (e.k === 'fn' && JUMPY.has(e.f)) || kids(e).some(jumpy);

/** Exact ∫ₐᵇ g dv, checked by quadrature when the antiderivative could jump. */
function exactIntegral(g, v, a, b) {
  let F;
  try { F = integrate(g, v).F; } catch (e) { if (e.sym) fail('One of the coefficient integrals has no exact form here. The Series tab computes the coefficients numerically.'); throw e; }
  const val = simplify(add(subst(F, v, b), mul(num(-1), subst(F, v, a))));
  if (!jumpy(F)) return val;
  const q = tanhSinh(x => evaluate(g, { [v]: x }), evaluate(a), evaluate(b), 16).I, x = evaluate(val);
  if (x.minus(q).abs().gt(new D('1e-12').times(D.max(1, q.abs())))) fail('An exact coefficient failed its numerical check (the antiderivative jumps inside the interval). Use the Series tab.');
  return val;
}

/** ∫₋ₗᴸ g with splitting at 0 if needed */
function integral(g, v, lo, hi) {
  if (!piecewise(g)) return exactIntegral(g, v, lo, hi);
  return simplify(add(exactIntegral(half(g, v, -1), v, lo, num(0)), exactIntegral(half(g, v, 1), v, num(0), hi)));
}

export function fourierSeries(f, v, Lx, N) {
  if (!(N >= 1 && N <= 30)) fail('N, the number of harmonics, must be from 1 to 30.');
  const L = simplify(Lx); let Lv;
  try { Lv = evaluate(L); } catch (e) { fail('L must be a number, such as pi or 2.'); }
  if (!Lv.gt(0)) fail('L must be positive.');
  // pieces of f on [−L, 0] and [0, L] (abs and sign resolved), then on [−π, π] in t = πx/L, where the
  // integrator knows ∫ tᵏ cos nt, eᵗ sin nt, …
  const isPi = evaluate(simplify(add(L, mul(num(-1), PI)))).isZero(), t = isPi ? v : '_t';
  const scale = g => (isPi ? g : subst(g, v, simplify(mul(L, sym('_t'), pow(PI, num(-1))))));
  const pieces = piecewise(f) ? [[scale(half(f, v, -1)), mul(num(-1), PI), num(0)], [scale(half(f, v, 1)), num(0), PI]] : [[scale(f), mul(num(-1), PI), PI]];
  const coef = w => simplify(mul(add(...pieces.map(([g, a, b]) => exactIntegral(simplify(w ? mul(g, w) : g), t, a, b))), pow(PI, num(-1))));
  const terms = [];
  const a0 = simplify(mul(coef(null), pow(num(2), num(-1))));
  if (!isNum(a0, 0)) terms.push(a0);
  for (let n = 1; n <= N; n++) {
    const arg = simplify(mul(num(n), PI, sym(v), pow(L, num(-1))));
    const an = coef(fn('cos', mul(num(n), sym(t)))), bn = coef(fn('sin', mul(num(n), sym(t))));
    if (!isNum(an, 0)) terms.push(simplify(mul(an, fn('cos', arg))));
    if (!isNum(bn, 0)) terms.push(simplify(mul(bn, fn('sin', arg))));
  }
  return terms.length === 0 ? num(0) : terms.length === 1 ? terms[0] : add(...terms);   // in harmonic order
}

export function legendreSeries(f, v, N) {
  if (!(N >= 0 && N <= 30)) fail('N, the highest degree, must be from 0 to 30.');
  const terms = [];
  for (let n = 0; n <= N; n++) {
    const Pn = simplify(fn('legendrep', num(n), sym(v)));
    const cn = simplify(mul(num(2 * n + 1), pow(num(2), num(-1)), integral(simplify(mul(f, Pn)), v, num(-1), num(1))));
    if (!isNum(cn, 0)) terms.push(n === 0 ? cn : mul(cn, fn('legendrep', num(n), sym(v))));   // keep Pₙ(x) unexpanded
  }
  return terms.length === 0 ? num(0) : terms.length === 1 ? terms[0] : add(...terms);
}
