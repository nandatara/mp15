// Finance in the style of the HP-12C, at working precision.
// TVM registers n, i (% per period), PV, PMT, FV; cash flows CF₀, CFj, Nj; money paid out is negative.
// Errors: 5 = no financial solution or invalid input, 8 = invalid date.
import { D, E, zero, isInt, getP } from '../core/precision.js';
import { S } from '../core/state.js';

const one = () => new D(1), F = () => S.fin;
const pct = v => v.div(100);

/* ---------- a root finder for i, IRR and YTM ---------- */
/** Illinois method on [a, b] with f(a), f(b) of opposite sign, to full precision. */
function illinois(f, a, b) {
  let fa = f(a), fb = f(b), ga = fa;
  if (fa.isZero()) return a; if (fb.isZero()) return b;
  const tol = new D(10).pow(-(getP() - 2));
  for (let it = 0; it < 500; it++) {
    const c = b.minus(fb.times(b.minus(a)).div(fb.minus(ga)));
    if (c.eq(a) || c.eq(b) || b.minus(a).abs().lte(tol.times(D.max(1, c.abs())))) return c;
    const fc = f(c);
    if (fc.isZero()) return c;
    if (fc.s !== fb.s) { a = b; fa = fb; ga = fb; } else ga = ga.div(2);
    b = c; fb = fc;
  }
  throw E(5);
}
/** Scan a list of trial points for a sign change; prefer the one nearest zero. */
function bracketSolve(f, points) {
  const vals = points.map(p => { try { return f(new D(p)); } catch (e) { return null; } });
  let best = null;
  for (let k = 0; k + 1 < points.length; k++) {
    const u = vals[k], v = vals[k + 1];
    if (!u || !v) continue;
    if (u.isZero()) return new D(points[k]);
    if (u.s !== v.s) {
      const d = Math.min(Math.abs(points[k]), Math.abs(points[k + 1]));
      if (!best || d < best.d) best = { a: new D(points[k]), b: new D(points[k + 1]), d };
    }
  }
  if (!best) throw E(5);
  return illinois(f, best.a, best.b);
}
const RATE_SCAN = [-99, -90, -50, -20, -10, -5, -2, -1, -0.1, 1e-9, 0.1, 1, 2, 5, 10, 20, 50, 100, 200, 500, 1000];

/* ---------- time value of money ---------- */
// PV·(1+r)ⁿ + PMT·(1 + r·b)·((1+r)ⁿ − 1)/r + FV = 0, with b = 1 in BEGIN mode
function tvm(n, i, pv, pmt, fv) {
  const r = pct(i), b = F().begin ? 1 : 0;
  if (r.lte(-1)) throw E(5);
  if (r.isZero()) return pv.plus(pmt.times(n)).plus(fv);
  const g = one().plus(r).pow(n);
  return pv.times(g).plus(pmt.times(one().plus(r.times(b))).times(g.minus(1)).div(r)).plus(fv);
}
export function solveTVM(name) {
  const { n, i, pv, pmt, fv } = F(), r = pct(i), b = F().begin ? 1 : 0;
  if (r.lte(-1)) throw E(5);
  const g = () => one().plus(r).pow(n), k = one().plus(r.times(b));   // growth, BEGIN factor
  switch (name) {
    case 'fv': return tvm(n, i, pv, pmt, zero()).neg();
    case 'pv':
      if (r.isZero()) return pmt.times(n).plus(fv).neg();
      return fv.plus(pmt.times(k).times(g().minus(1)).div(r)).div(g()).neg();
    case 'pmt': {
      if (r.isZero()) { if (n.isZero()) throw E(5); return pv.plus(fv).div(n).neg(); }
      const d = k.times(g().minus(1)); if (d.isZero()) throw E(5);
      return pv.times(g()).plus(fv).times(r).div(d).neg();
    }
    case 'n': {
      if (r.isZero()) { if (pmt.isZero()) throw E(5); return pv.plus(fv).div(pmt).neg(); }
      const num = pmt.times(k).minus(fv.times(r)), den = pmt.times(k).plus(pv.times(r));
      if (den.isZero() || num.div(den).lte(0)) throw E(5);
      return num.div(den).ln().div(one().plus(r).ln());
    }
    case 'i': {
      if (n.lte(0)) throw E(5);
      if (pmt.isZero()) {                                     // (1+r)ⁿ = −FV/PV
        if (pv.isZero() || fv.div(pv).gte(0)) throw E(5);
        return fv.neg().div(pv).pow(one().div(n)).minus(1).times(100);
      }
      return bracketSolve(x => tvm(n, x, pv, pmt, fv), RATE_SCAN);
    }
  }
}

/** AMORT: amortize k payments. Each period's interest is rounded to the display (FIX) setting, as on the 12C.
 *  Updates PV (balance) and n. Returns [total interest, total principal]. */
export function amortize(k) {
  if (!isInt(k) || k.lt(1)) throw E(5);
  const f = F(), r = pct(f.i);
  const round = v => S.disp === 'FIX' ? v.toDecimalPlaces(S.n, D.ROUND_HALF_UP) : v;
  let bal = f.pv, ti = zero(), tp = zero(), cnt = f.n;
  for (let j = 0; j < k.toNumber(); j++) {
    const int = f.begin && cnt.isZero() ? zero() : round(bal.times(r)).neg();
    const prin = f.pmt.minus(int);
    bal = bal.plus(prin); ti = ti.plus(int); tp = tp.plus(prin); cnt = cnt.plus(1);
  }
  f.pv = bal; f.n = cnt;
  return [ti, tp];
}

/* ---------- cash flows ---------- */
export function npv(i = F().i) {
  const cf = F().cf; if (!cf.length) throw E(5);
  const r = pct(i); if (r.lte(-1)) throw E(5);
  const v = one().div(one().plus(r));
  let t = 0, sum = zero();
  for (const { v: amt, nj } of cf) {
    const m = nj.toNumber();
    if (r.isZero()) sum = sum.plus(amt.times(m));
    else sum = sum.plus(amt.times(v.pow(t)).times(one().minus(v.pow(m))).div(one().minus(v)));
    t += m;
  }
  return sum;
}
export const irr = () => bracketSolve(x => npv(x), RATE_SCAN);

/* ---------- interest rate conversions (percent) ---------- */
export const nomToEff = (m, nom) => { if (m.lte(0)) throw E(5); return one().plus(nom.div(m.times(100))).pow(m).minus(1).times(100); };
export const effToNom = (m, eff) => { if (m.lte(0)) throw E(5); return one().plus(pct(eff)).pow(one().div(m)).minus(1).times(m).times(100); };
export const contToEff = nom => pct(nom).exp().minus(1).times(100);

/* ---------- depreciation: cost = PV, salvage = FV, life = n, DB factor = i (%) ---------- */
function depArgs(k) {
  const { pv: cost, fv: salvage, n: life } = F();
  if (life.lte(0) || !isInt(k) || k.lt(1) || k.gt(life)) throw E(5);
  return { cost, salvage, life, base: cost.minus(salvage) };
}
/** Each returns [depreciation in year k, remaining depreciable value]. */
export function depSL(k) {
  const { base, life } = depArgs(k), d = base.div(life);
  return [d, base.minus(d.times(k))];
}
export function depSOYD(k) {
  const { base, life } = depArgs(k), syd = life.times(life.plus(1)).div(2);
  const d = base.times(life.minus(k).plus(1)).div(syd);
  const used = base.times(k.times(life).minus(k.times(k.minus(1)).div(2))).div(syd);   // Σ (life − j + 1), j = 1..k
  return [d, base.minus(used)];
}
export function depDB(k) {
  const { cost, salvage, life } = depArgs(k), rate = pct(F().i).div(life);
  let book = cost, d = zero();
  for (let j = 1; j <= k.toNumber(); j++) {
    d = D.max(zero(), D.min(book.times(rate), book.minus(salvage)));
    book = book.minus(d);
  }
  return [d, D.max(zero(), book.minus(salvage))];
}

/* ---------- dates: M.DDYYYY, or D.MMYYYY in D.MY mode ---------- */
const dim = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate();
export function parseDate(v) {
  if (v.isNeg()) throw E(8);
  const [a, f] = v.toFixed(6).split('.');
  const p = +a, q = +f.slice(0, 2), y = +f.slice(2, 6);
  const [m, d] = F().dmy ? [q, p] : [p, q];
  if (y < 1582 || m < 1 || m > 12 || d < 1 || d > dim(y, m)) throw E(8);
  return { y, m, d };
}
const dayNo = ({ y, m, d }) => Date.UTC(y, m - 1, d) / 86400000;
const fromDayNo = n => { const t = new Date(n * 86400000); return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate() }; };
export function formatDate({ y, m, d }) {
  const [a, b] = F().dmy ? [d, m] : [m, d];
  return new D(`${a}.${String(b).padStart(2, '0')}${String(y).padStart(4, '0')}`);
}
export const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const weekday = dt => WEEKDAYS[new Date(dayNo(dt) * 86400000).getUTCDay()];

/** ΔDAYS: [actual days, 30/360 days] from date1 to date2. */
export function deltaDays(v1, v2) {
  const a = parseDate(v1), b = parseDate(v2);
  let d1 = a.d, d2 = b.d;
  if (d1 === 31) d1 = 30;
  if (d2 === 31 && d1 === 30) d2 = 30;
  return [new D(dayNo(b) - dayNo(a)), new D((b.y - a.y) * 360 + (b.m - a.m) * 30 + (d2 - d1))];
}
/** DATE: the date k days after (or before) a date. */
export function addDays(v, k) {
  if (!isInt(k)) throw E(8);
  const dt = fromDayNo(dayNo(parseDate(v)) + k.toNumber());
  if (dt.y < 1582 || dt.y > 9999) throw E(8);
  return dt;
}

/* ---------- bonds: semiannual coupons, actual/actual (US Treasury), redemption 100 ---------- */
function addMonths({ y, m, d }, k) {
  const t = (y * 12 + (m - 1)) + k, yy = Math.floor(t / 12), mm = t - yy * 12 + 1;
  return { y: yy, m: mm, d: Math.min(d, dim(yy, mm)) };
}
function bondParts(settle, mat) {
  const s = dayNo(settle);
  if (s >= dayNo(mat)) throw E(8);
  let k = 0; while (dayNo(addMonths(mat, -6 * (k + 1))) > s) k++;
  const N = k + 1, prev = addMonths(mat, -6 * N), next = addMonths(mat, -6 * k);
  const E_ = new D(dayNo(next) - dayNo(prev)), A = new D(s - dayNo(prev));
  return { N, E: E_, A, DSC: E_.minus(A) };
}
/** Clean price per 100 and accrued interest, for yield and coupon in percent. */
export function bondPrice(settleV, matV, cpn, yld) {
  const { N, E: e, A, DSC } = bondParts(parseDate(settleV), parseDate(matV));
  const c = cpn.div(2), y = yld.div(200), w = DSC.div(e), acc = c.times(A).div(e);
  let price;
  if (N === 1) price = c.plus(100).div(one().plus(w.times(y))).minus(acc);
  else {
    if (y.lte(-1)) throw E(5);
    const v = one().div(one().plus(y));
    const coupons = y.isZero() ? c.times(N) : c.times(v.pow(w)).times(one().minus(v.pow(N))).div(one().minus(v));
    price = coupons.plus(new D(100).times(v.pow(new D(N - 1).plus(w)))).minus(acc);
  }
  return [price, acc];
}
/** Yield (percent) that gives the quoted clean price. */
export function bondYield(settleV, matV, cpn, price) {
  return bracketSolve(y => bondPrice(settleV, matV, cpn, y)[0].minus(price), [-50, -10, -1, 0, 1, 2, 5, 10, 20, 50, 100, 500]);
}
