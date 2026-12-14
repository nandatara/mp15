// Series in orthogonal functions: Fourier (full range, cosine, sine), Legendre, Chebyshev, Hermite,
// Laguerre and Fourier–Bessel. f is any function (a program); its coefficients are the inner products
//   cₙ = ⟨f, φₙ⟩ / ⟨φₙ, φₙ⟩
// computed by quadrature, with f evaluated once per node and every coefficient accumulated from the same
// evaluations. Also: zeros of Jν and J′ν, needed for Fourier–Bessel series, waveguides and cavities.
//
// Conventions (as in the textbooks):
//   Fourier on [−L, L]:  f ~ a₀/2 + Σ aₙ cos(nπx/L) + bₙ sin(nπx/L),  aₙ = (1/L)∫ f cos, bₙ = (1/L)∫ f sin
//   cosine on [0, L]:    f ~ a₀/2 + Σ aₙ cos(nπx/L),                  aₙ = (2/L)∫₀ᴸ f cos
//   sine on [0, L]:      f ~ Σ bₙ sin(nπx/L),                         bₙ = (2/L)∫₀ᴸ f sin
//   Legendre on [−1, 1]: f ~ Σ cₙ Pₙ(x),        cₙ = (2n+1)/2 ∫ f Pₙ
//   Chebyshev:           f ~ c₀/2 + Σ cₙ Tₙ(x), cₙ = (2/π)∫₀^π f(cos θ) cos nθ dθ
//   Hermite on ℝ:        f ~ Σ cₙ Hₙ(x),        cₙ = ∫ f Hₙ e^(−x²) dx / (√π 2ⁿ n!)
//   Laguerre on [0, ∞):  f ~ Σ cₙ Lₙ(x),        cₙ = ∫ f Lₙ e^(−x) dx
//   Fourier–Bessel:      f(r) ~ Σ cₖ Jν(jν,ₖ r/a) on [0, a],  cₖ = 2/(a² Jν₊₁(jν,ₖ)²) ∫₀ᵃ r f Jν(jν,ₖ r/a) dr
import { D, E, PI, getP, setP, zero } from '../core/precision.js';
import { besselJ } from '../functions/special/bessel.js';
import { uMax } from '../programming/integrate.js';
import { gaussNodes } from './calculus.js';

const one = () => new D(1);
const int = (v, lo, hi) => { if (!v.isInteger() || v.lt(lo) || v.gt(hi)) throw E(0); return v.toNumber(); };

/* ---------- basis vectors at one point, by recurrence ---------- */
function trig(t, N) {               // [cos 0t … cos Nt], [sin 0t … sin Nt]
  const c1 = D.cos(t), s1 = D.sin(t), c = [one()], s = [zero()];
  for (let n = 1; n <= N; n++) { c.push(c[n - 1].times(c1).minus(s[n - 1].times(s1))); s.push(s[n - 1].times(c1).plus(c[n - 1].times(s1))); }
  return [c, s];
}
function threeTerm(N, p0, p1, step) { const v = [p0]; if (N >= 1) v.push(p1); for (let k = 1; k < N; k++) v.push(step(k, v[k], v[k - 1])); return v; }
const legendreVec = (x, N) => threeTerm(N, one(), x, (k, p, q) => p.times(x).times(2 * k + 1).minus(q.times(k)).div(k + 1));
const chebVec = (x, N) => threeTerm(N, one(), x, (k, p, q) => p.times(x).times(2).minus(q));
const hermiteVec = (x, N) => threeTerm(N, one(), x.times(2), (k, p, q) => p.times(x).times(2).minus(q.times(2 * k)));
const laguerreVec = (x, N) => threeTerm(N, one(), one().minus(x), (k, p, q) => p.times(new D(2 * k + 1).minus(x)).minus(q.times(k)).div(k + 1));

/** Rounding noise reached: the change no longer shrinks, though it is already far below the coefficients. */
const stalled = (err, prev, scale) => prev !== null && err.gt(prev.div(4)) && err.lte(new D(10).pow(-Math.floor(getP() / 2)).times(scale));

/* ---------- vector tanh–sinh quadrature over panels ----------
 * g(x) returns an array of m values; the result is ∫ g over the union of the panels, component by component.
 * Each level halves the step and adds only the new nodes, so g is evaluated once per node.
 * Converged when every component changes by less than 10^−(P−2) of the largest. */
function vquad(panels, g, m) {
  const P = getP(), um = uMax(P), pi2 = PI().div(2);
  const sums = panels.map(() => Array(m).fill(null).map(zero));
  const addNodes = (pi, u) => {
    const [a, b] = panels[pi], half = b.minus(a).div(2), acc = sums[pi];
    const put = (x, w) => { const v = g(x); for (let i = 0; i < m; i++) acc[i] = acc[i].plus(v[i].times(w)); };
    if (u.isZero()) { put(a.plus(half), pi2); return; }
    const s = pi2.times(D.sinh(u)), cs = D.cosh(s), w = pi2.times(D.cosh(u)).div(cs.times(cs));
    const em = s.times(-2).exp(), d = half.times(em.times(2).div(em.plus(1)));
    if (d.isZero()) return;
    put(b.minus(d), w); put(a.plus(d), w);
  };
  const total = h => { const I = Array(m).fill(null).map(zero); panels.forEach(([a, b], pi) => { const f = b.minus(a).div(2).times(h); for (let i = 0; i < m; i++) I[i] = I[i].plus(sums[pi][i].times(f)); }); return I; };
  panels.forEach((_, pi) => { for (let j = 0; j <= um; j++) addNodes(pi, new D(j)); });
  let I = total(one()), err = null, errs = I.map(zero);
  const tol = new D(10).pow(-(P - 2)), maxLev = Math.ceil(Math.log2(P)) + 5;
  for (let k = 1; k <= maxLev; k++) {
    const h = new D(1).div(2 ** k);
    panels.forEach((_, pi) => { for (let j = 1; j * 2 ** -k <= um; j += 2) addNodes(pi, h.times(j)); });
    const In = total(h);
    let scale = new D(10).pow(-P); for (const v of In) if (v.abs().gt(scale)) scale = v.abs();
    const prev = err; err = zero(); errs = In.map((v, i) => v.minus(I[i]).abs()); for (const e of errs) if (e.gt(err)) err = e;
    I = In;
    if (k >= 3 && (err.lte(tol.times(scale)) || stalled(err, prev, scale))) break;
  }
  return { I, err, errs };
}

/** Nested trapezoidal rule on [a, b] for integrands that vanish (to working precision) at both ends, such as
 *  e^(−x²)·polynomial: for these it converges exponentially fast as the step halves. */
function vtrap(a, b, g, m) {
  const P = getP(), acc = Array(m).fill(null).map(zero);
  const put = x => { const v = g(x); for (let i = 0; i < m; i++) acc[i] = acc[i].plus(v[i]); };
  let n = 16, h = b.minus(a).div(n);
  for (let i = 1; i < n; i++) put(a.plus(h.times(i)));
  let I = acc.map(v => v.times(h)), err = null, errs = I.map(zero);
  const tol = new D(10).pow(-(P - 2));
  for (let k = 1; k <= 10; k++) {
    h = h.div(2); n *= 2;
    for (let i = 1; i < n; i += 2) put(a.plus(h.times(i)));
    const In = acc.map(v => v.times(h));
    let scale = new D(10).pow(-P); for (const v of In) if (v.abs().gt(scale)) scale = v.abs();
    const prev = err; err = zero(); errs = In.map((v, i) => v.minus(I[i]).abs()); for (const e of errs) if (e.gt(err)) err = e;
    I = In;
    if (k >= 2 && (err.lte(tol.times(scale)) || stalled(err, prev, scale))) break;
  }
  return { I, err, errs };
}

/* ---------- Bessel zeros ---------- */
const dJ = (nu, x) => nu.div(x).times(besselJ(nu, x)).minus(besselJ(nu.plus(1), x));   // J′ν = (ν/x)Jν − Jν₊₁
/** k-th positive zero of Jν (deriv false) or of J′ν (deriv true; x = 0 is not counted). ν ≥ 0. */
export function besselZero(nu, kk, deriv = false) {
  if (nu.isNeg()) throw E(0);
  const k = int(kk, 1, 1000), f = x => (deriv ? dJ(nu, x) : besselJ(nu, x));
  // find the bracket at low precision, stepping by 1/4 (zeros are at least ~2.4 apart)
  const Pw = getP(); let lo, hi;
  setP(16);
  try {
    let x = D.max(nu, new D('0.05')), fx = f(x), seen = 0;
    for (let it = 0; it < 40000; it++) {
      const xn = x.plus('0.25'), fn = f(xn);
      if (fx.isZero() || fx.isNeg() !== fn.isNeg()) { if (++seen === k) { lo = x; hi = xn; break; } }
      x = xn; fx = fn;
    }
  } finally { setP(Pw); }
  if (!lo) throw E(0);
  // refine at full precision: Illinois (regula falsi with halving)
  let a = new D(lo), b = new D(hi), fa = f(a), fb = f(b), side = 0;
  const tol = new D(10).pow(-(Pw + 4));
  for (let it = 0; it < 400; it++) {
    const c = a.times(fb).minus(b.times(fa)).div(fb.minus(fa)), fc = f(c);
    if (fc.isZero() || b.minus(a).abs().lte(tol.times(c.abs()))) return c;
    if (fc.isNeg() === fb.isNeg()) { b = c; fb = fc; if (side === -1) fa = fa.div(2); side = -1; }
    else { a = c; fa = fc; if (side === 1) fb = fb.div(2); side = 1; }
  }
  return a.plus(b).div(2);
}

/* ---------- the expansions ---------- */
let last = null;                      // the most recent series: { kind, N, coef, … } for Σ(x)
export const lastSeries = () => last;

function hermiteX(N) { return new D(Math.sqrt((getP() + 10) * Math.LN10) + Math.sqrt(2 * N) + 1); }
function laguerreX(N) { return new D(Math.ceil((getP() + 10) * Math.LN10 + 4 * N + 10)); }

/**
 * Coefficients of f in the basis `kind`. p holds L (Fourier), or a and ν (Fourier–Bessel).
 * Returns { rows, cols, v (row-major, for RESULT), err }.
 */
export function expand(kind, f, Nd, p = {}) {
  const N = int(Nd, kind === 'fbessel' || kind === 'sin' ? 1 : 0, kind === 'fbessel' ? 60 : 200);
  let I, err, errs, coef;
  const maxOf = a => a.reduce((m, v) => (v.gt(m) ? v : m), zero());
  if (kind === 'fourier' || kind === 'cos' || kind === 'sin') {
    const L = p.L; if (!L.gt(0)) throw E(0);
    const k = PI().div(L), panels = kind === 'fourier' ? [[L.neg(), zero()], [zero(), L]] : [[zero(), L.div(2)], [L.div(2), L]];
    ({ I, err } = vquad(panels, x => { const fx = f(x), [c, s] = trig(x.times(k), N); return kind === 'fourier' ? [...c.map(v => v.times(fx)), ...s.map(v => v.times(fx))] : (kind === 'cos' ? c : s).map(v => v.times(fx)); }, kind === 'fourier' ? 2 * N + 2 : N + 1));
    const sc = kind === 'fourier' ? one().div(L) : new D(2).div(L);
    I = I.map(v => v.times(sc)); err = err.times(sc);
    if (kind === 'fourier') coef = { a: I.slice(0, N + 1), b: I.slice(N + 1) };
    else if (kind === 'cos') coef = { a: I };
    else coef = { b: I };
    chop(Object.values(coef));
    last = { kind, N, L, coef };
    if (kind === 'fourier') return { rows: N + 1, cols: 2, v: coef.a.flatMap((a, n) => [a, coef.b[n]]), err };
    if (kind === 'cos') return { rows: N + 1, cols: 1, v: coef.a, err };
    return { rows: N, cols: 1, v: coef.b.slice(1), err };
  }
  if (kind === 'legendre') {
    ({ I, errs } = vquad([[one().neg(), zero()], [zero(), one()]], x => { const fx = f(x); return legendreVec(x, N).map(v => v.times(fx)); }, N + 1));
    coef = I.map((v, n) => v.times(2 * n + 1).div(2)); err = maxOf(errs.map((e, n) => e.times(2 * n + 1).div(2)));
  } else if (kind === 'chebyshev') {
    const pi = PI();
    ({ I, err } = vquad([[zero(), pi.div(2)], [pi.div(2), pi]], t => { const fx = f(D.cos(t)); return trig(t, N)[0].map(v => v.times(fx)); }, N + 1));
    coef = I.map(v => v.times(2).div(pi)); err = err.times(2).div(pi);
  } else if (kind === 'hermite') {
    const X = hermiteX(N);
    ({ I, errs } = vtrap(X.neg(), X, x => { const fx = f(x).times(x.times(x).neg().exp()); return hermiteVec(x, N).map(v => v.times(fx)); }, N + 1));
    const norms = []; let norm = PI().sqrt(); for (let n = 0; n <= N; n++) { if (n > 0) norm = norm.times(2 * n); norms.push(norm); }
    coef = I.map((v, n) => v.div(norms[n])); err = maxOf(errs.map((e, n) => e.div(norms[n])));
  } else if (kind === 'laguerre') {
    const X = laguerreX(N), m = new D(4 * N + 10);
    ({ I, err } = vquad([[zero(), m], [m, X]], x => { const fx = f(x).times(x.neg().exp()); return laguerreVec(x, N).map(v => v.times(fx)); }, N + 1));
    coef = I;
  } else if (kind === 'fbessel') {
    const a = p.a, nu = p.nu; if (!a.gt(0) || nu.isNeg()) throw E(0);
    const zeros = []; for (let k = 1; k <= N; k++) zeros.push(besselZero(nu, new D(k)));
    // Gauss–Legendre on [0, a/2] and [a/2, a]: f is evaluated at few points, but each needs N Bessel values
    const gl = M => {
      const S = Array(N).fill(null).map(zero), nodes = gaussNodes(M);
      for (const [lo, hi] of [[zero(), a.div(2)], [a.div(2), a]]) {
        const half = hi.minus(lo).div(2), mid = lo.plus(hi).div(2);
        for (const [t, w] of nodes) {
          const r = mid.plus(half.times(t)), fr = f(r).times(r).times(w).times(half);
          for (let k = 0; k < N; k++) S[k] = S[k].plus(fr.times(besselJ(nu, zeros[k].times(r).div(a))));
        }
      }
      return S;
    };
    const M1 = Math.ceil(getP() / 2) + 2 * N + 8, A = gl(M1), B = gl(M1 + Math.ceil(M1 / 2));
    coef = B.map((v, k) => { const j1 = besselJ(nu.plus(1), zeros[k]); return v.times(2).div(a.times(a).times(j1.times(j1))); });
    err = zero(); A.forEach((v, k) => { const j1 = besselJ(nu.plus(1), zeros[k]), e = v.minus(B[k]).abs().times(2).div(a.times(a).times(j1.times(j1))); if (e.gt(err)) err = e; });
    chop([coef]); last = { kind, N, a, nu, coef, zeros };
    return { rows: N, cols: 2, v: coef.flatMap((c, k) => [c, zeros[k]]), err };
  } else throw E(0);
  chop([coef]); last = { kind, N, coef };
  return { rows: N + 1, cols: 1, v: coef, err };
}

/** Coefficients below the working precision, relative to the largest, are rounding noise: make them 0. */
function chop(arrs) {
  let big = zero(); for (const a of arrs) for (const v of a) if (v.abs().gt(big)) big = v.abs();
  const tiny = big.times(new D(10).pow(-(getP() + 2)));
  for (const a of arrs) for (let i = 0; i < a.length; i++) if (a[i].abs().lte(tiny)) a[i] = zero();
}

/** Partial sum of the most recent series at x, through order n (default: all terms). */
export function partialSum(x, nd) {
  if (!last) throw E(0);
  const { kind, coef } = last, N = nd === undefined ? last.N : Math.min(last.N, int(nd, 0, 100000));
  const dot = (c, v, from = 0) => { let s = zero(); for (let n = from; n <= N && n < c.length; n++) s = s.plus(c[n].times(v[n])); return s; };
  switch (kind) {
    case 'fourier': case 'cos': case 'sin': {
      const [c, s] = trig(x.times(PI()).div(last.L), N);
      let r = zero();
      if (coef.a) r = r.plus(coef.a[0].div(2)).plus(dot(coef.a, c, 1));
      if (coef.b) r = r.plus(dot(coef.b, s, 1));
      return r;
    }
    case 'legendre': return dot(coef, legendreVec(x, N));
    case 'chebyshev': {
      if (x.abs().gt(1)) throw E(0);
      return dot(coef, chebVec(x, N), 1).plus(coef[0].div(2));
    }
    case 'hermite': return dot(coef, hermiteVec(x, N));
    case 'laguerre': return dot(coef, laguerreVec(x, N));
    case 'fbessel': {
      let r = zero(); const K = nd === undefined ? last.N : Math.min(last.N, int(nd, 1, 1000));
      for (let k = 0; k < K; k++) r = r.plus(coef[k].times(besselJ(last.nu, last.zeros[k].times(x).div(last.a))));
      return r;
    }
  }
  throw E(0);
}
