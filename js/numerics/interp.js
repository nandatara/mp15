// Interpolation from tables: finite differences and the classical formulas, divided differences,
// Neville's scheme and Hermite (osculating) interpolation.
//
// Equally spaced data x₀, x₀ + h, …, s = (x − x_base)/h, C(s, j) = s(s−1)…(s−j+1)/j!:
//   Newton forward   P = Σ C(s, j) Δʲy₀                         (base: first point)
//   Newton backward  P = Σ C(s+j−1, j) ∇ʲyₙ,  ∇ʲyₙ = Δʲyₙ₋ⱼ     (base: last point)
//   Gauss forward    P = Σ C(s+⌊(j−1)/2⌋, j) Δʲy₋⌊ʲᐟ²⌋          (base: x₀ with 0 ≤ s < 1)
//   Gauss backward   P = Σ C(s+⌊j/2⌋, j) Δʲy₋⌈ʲᐟ²⌉              (base: nearest x₀)
//   Stirling         mean of Gauss forward and backward         (base: nearest x₀, |s| ≤ ½)
//   Bessel           mean of Gauss forward at x₀ and Gauss backward at x₁ (0 ≤ s ≤ 1)
// Each formula can be cut off at degree k, which is how the classic texts study truncation; the
// derivative of the same truncated polynomial gives the numerical-differentiation formulas.
import { D, E } from '../core/precision.js';
import { S } from '../core/state.js';
import { isMat } from '../core/matref.js';
import { M } from '../functions/matrix.js';

const Z = () => new D(0), ONE = () => new D(1);

/** Σ+ points sorted by x (distinct x). */
export function points(min = 2) {
  const p = S.data.slice().sort((a, b) => a[0].cmp(b[0]));
  if (p.length < min) throw E(2);
  for (let i = 1; i < p.length; i++) if (p[i][0].eq(p[i - 1][0])) throw E(2);
  return p;
}
/** Equally spaced points: { x0, h, y, n }. */
function equal() {
  const p = points(2), n = p.length, h = p[1][0].minus(p[0][0]);
  const tol = h.abs().times(new D(10).pow(-(D.precision - 15)));
  for (let i = 1; i < n; i++) if (p[i][0].minus(p[i - 1][0]).minus(h).abs().gt(tol)) throw E(2);   // spacing must be uniform
  return { x0: p[0][0], h, y: p.map(q => q[1]), n };
}
/** Δʲyᵢ for all i, j: d[j][i]. */
function differences(y) {
  const d = [y.slice()];
  for (let j = 1; j < y.length; j++) d.push(d[j - 1].slice(1).map((v, i) => v.minus(d[j - 1][i])));
  return d;
}

/* ---- polynomials in s (coefficient arrays, lowest first) for value and derivative ---- */
const pmul = (a, b) => { const r = Array.from({ length: a.length + b.length - 1 }, Z); a.forEach((x, i) => b.forEach((y, j) => { r[i + j] = r[i + j].plus(x.times(y)); })); return r; };
/** C(s + c, j) as a polynomial in s. */
function binomS(c, j) {
  let p = [ONE()];
  for (let i = 0; i < j; i++) p = pmul(p, [new D(c - i), ONE()]);
  let f = ONE(); for (let i = 2; i <= j; i++) f = f.times(i);
  return p.map(t => t.div(f));
}
const pval = (p, s) => p.reduceRight((v, c) => v.times(s).plus(c), Z());
const pder = (p, s) => p.slice(1).reduceRight((v, c, i) => v.times(s).plus(c.times(i + 1)), Z());

/** Evaluate Σ terms [binom shift c, difference value] at s: [value, d/ds]. */
function sumTerms(terms, s) {
  let v = Z(), dv = Z();
  for (const [c, j, delta] of terms) { const b = binomS(c, j); v = v.plus(pval(b, s).times(delta)); dv = dv.plus(pder(b, s).times(delta)); }
  return [v, dv];
}

/** Classical difference formula at x, truncated at degree k (null: as high as the table allows).
 *  Returns { value, deriv, degree }. */
export function diffFormula(kind, x, k) {
  const { x0, h, y, n } = equal(), d = differences(y);
  const has = (j, i) => i >= 0 && i + j <= n - 1;
  const maxK = k === null || k === undefined ? n - 1 : Math.max(0, Math.min(n - 1, k));
  const t = x.minus(x0).div(h);                                         // position in steps from x₀
  const build = (base, shiftOf, indexOf) => {                          // terms until the table runs out or k is reached
    const terms = [[0, 0, y[base]]]; let j = 1;
    for (; j <= maxK; j++) { const i = base + indexOf(j); if (!has(j, i)) break; terms.push([shiftOf(j), j, d[j][i]]); }
    return { terms, degree: j - 1 };
  };
  const gaussF = base => build(base, j => Math.floor((j - 1) / 2), j => -Math.floor(j / 2));
  const gaussB = base => build(base, j => Math.floor(j / 2), j => -Math.ceil(j / 2));
  const clamp = (m, lo, hi) => Math.max(lo, Math.min(hi, m));
  let res;
  switch (kind) {
    case 'nf': { const B = build(0, () => 0, () => 0); res = [B, t]; break; }
    case 'nb': { const B = build(n - 1, j => j - 1, j => -j); res = [B, t.minus(n - 1)]; break; }
    case 'gf': { const m = clamp(t.floor().toNumber(), 0, n - 1); res = [gaussF(m), t.minus(m)]; break; }
    case 'gb': { const m = clamp(t.round().toNumber(), 0, n - 1); res = [gaussB(m), t.minus(m)]; break; }
    case 'st': {
      const m = clamp(t.round().toNumber(), 0, n - 1), s = t.minus(m), F = gaussF(m), G = gaussB(m), deg = Math.min(F.degree, G.degree);
      const [v1, d1] = sumTerms(F.terms.slice(0, deg + 1), s), [v2, d2] = sumTerms(G.terms.slice(0, deg + 1), s);
      return { value: v1.plus(v2).div(2), deriv: d1.plus(d2).div(2).div(h), degree: deg };
    }
    case 'be': {
      const m = clamp(t.floor().toNumber(), 0, n - 2), s = t.minus(m), F = gaussF(m), G = gaussB(m + 1), deg = Math.min(F.degree, G.degree);
      const [v1, d1] = sumTerms(F.terms.slice(0, deg + 1), s), [v2, d2] = sumTerms(G.terms.slice(0, deg + 1), s.minus(1));
      return { value: v1.plus(v2).div(2), deriv: d1.plus(d2).div(2).div(h), degree: deg };
    }
    default: throw E(0);
  }
  const [{ terms, degree }, s] = res, [v, dv] = sumTerms(terms, s);
  return { value: v, deriv: dv.div(h), degree };
}

/** Forward-difference table: rows [x, y, Δy, Δ²y, …] (zeros where the table ends). */
export function diffTable() {
  const { x0, h, y, n } = equal(), d = differences(y);
  return Array.from({ length: n }, (_, i) => [x0.plus(h.times(i)), ...Array.from({ length: n }, (_, j) => (i + j <= n - 1 ? d[j][i] : Z()))]);
}

/** Newton divided-difference table for nodes z with values (repeated nodes take derivatives/j!). */
function divided(z, val) {
  const n = z.length, t = [val.map(v => v[0])];                      // val[i] = [f, f′, f″, …] at z[i]
  let fact = ONE();
  for (let j = 1; j < n; j++) {
    fact = fact.times(j);
    t.push(t[j - 1].slice(1).map((v, i) => {
      if (z[i + j].eq(z[i])) { const dv = val[i][j]; if (dv === undefined) throw E(2); return dv.div(fact); }
      return v.minus(t[j - 1][i]).div(z[i + j].minus(z[i]));
    }));
  }
  return t;                                                           // t[j][i] = f[zᵢ … zᵢ₊ⱼ]
}
/** Divided-difference table of the Σ+ data: rows [x, f[xᵢ], f[xᵢ,xᵢ₊₁], …]. */
export function ddTable() {
  const p = points(1), z = p.map(q => q[0]), t = divided(z, p.map(q => [q[1]])), n = z.length;
  return Array.from({ length: n }, (_, i) => [z[i], ...Array.from({ length: n }, (_, j) => (i + j <= n - 1 ? t[j][i] : Z()))]);
}

/** Neville–Aitken: value at x and the last correction (an error estimate). */
export function neville(x) {
  const p = points(1), n = p.length, P = p.map(q => q[1]);
  let corr = Z();
  for (let m = 1; m < n; m++) for (let i = n - 1; i >= m; i--) {
    const xi = p[i][0], xim = p[i - m][0], next = x.minus(xim).times(P[i]).minus(x.minus(xi).times(P[i - 1])).div(xi.minus(xim));
    if (i === n - 1) corr = next.minus(P[i]);
    P[i] = next;
  }
  return [P[n - 1], corr.abs()];
}

/** Coefficients (lowest power first) of the Newton form Σ cⱼ Π(x − zᵢ). */
function newtonToPower(c, z) {
  let poly = [c[c.length - 1]];
  for (let j = c.length - 2; j >= 0; j--) {                          // poly = poly·(x − zⱼ) + cⱼ
    const r = [Z(), ...poly];
    for (let i = 0; i < poly.length; i++) r[i] = r[i].minus(poly[i].times(z[j]));
    r[0] = r[0].plus(c[j]); poly = r;
  }
  return poly;
}
/** Coefficients of the polynomial through the Σ+ points (as an n×1 column). */
export function interpCoeffs() {
  const p = points(1), z = p.map(q => q[0]), t = divided(z, p.map(q => [q[1]]));
  return newtonToPower(t.map(col => col[0]), z);
}

/* ---- Hermite: a matrix with rows [x, f(x), f′(x), f″(x), …] ---- */
function hermiteData(ref) {
  if (!isMat(ref)) throw E(1);
  const A = M(ref); if (A.c < 2 || A.r < 1) throw E(11);
  const rows = Array.from({ length: A.r }, (_, i) => A.v.slice(i * A.c, (i + 1) * A.c));
  rows.sort((a, b) => a[0].cmp(b[0]));
  for (let i = 1; i < rows.length; i++) if (rows[i][0].eq(rows[i - 1][0])) throw E(2);
  const z = [], val = [];
  for (const r of rows) for (let k = 0; k < A.c - 1; k++) { z.push(r[0]); val.push(r.slice(1)); }   // node repeated once per known value; each copy carries [f, f′, …]
  return { z, val, rows };
}
/** Hermite divided differences with repeated nodes: rows [z, f[zᵢ], f[zᵢ,zᵢ₊₁], …]. */
export function hermiteTable(ref) {
  const { z, val } = hermiteData(ref), t = divided(z, val), n = z.length;
  return Array.from({ length: n }, (_, i) => [z[i], ...Array.from({ length: n }, (_, j) => (i + j <= n - 1 ? t[j][i] : Z()))]);
}
/** Hermite polynomial coefficients, lowest power first. */
export function hermiteCoeffs(ref) {
  const { z, val } = hermiteData(ref), t = divided(z, val);
  return newtonToPower(t.map(col => col[0]), z);
}
/** Hermite polynomial value and derivative at x. */
export function hermite(ref, x) {
  const c = hermiteCoeffs(ref);
  return [pval(c, x), pder(c, x)];
}
