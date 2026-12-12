// 15C two-variable statistics. Sums live in R2–R7: n, Σx, Σx², Σy, Σy², Σxy.
// Σ+ / Σ− also keep the points themselves in S.data, for medians and curve fits (statistics pad).
import { E, done } from '../core/precision.js';
import { S } from '../core/state.js';
import { finalize, push } from '../core/stack.js';

/** Σ+ (sg = 1) or Σ− (sg = −1). */
export const sigma = sg => () => {
  finalize();
  const x = S.x, y = S.y, R = S.R;
  const acc = (i, v) => { R[i] = done(sg > 0 ? R[i].plus(v) : R[i].minus(v)); };
  acc(2, 1); acc(3, x); acc(4, x.times(x)); acc(5, y); acc(6, y.times(y)); acc(7, x.times(y));
  if (sg > 0) S.data.push([x, y]);
  else { for (let i = S.data.length - 1; i >= 0; i--) if (S.data[i][0].eq(x) && S.data[i][1].eq(y)) { S.data.splice(i, 1); break; } }
  S.last = x; S.x = R[2]; S.lift = false;
};

export function sums(min) {
  const [n, sx, sx2, sy, sy2, sxy] = S.R.slice(2, 8);
  if (n.lt(min)) throw E(2);
  return {
    n, sx, sx2, sy, sxy,
    M: n.times(sx2).minus(sx.times(sx)),
    N: n.times(sy2).minus(sy.times(sy)),
    Pq: n.times(sxy).minus(sx.times(sy)),
  };
}

/** x̄ to X, ȳ to Y */
export function mean() { finalize(); const { n, sx, sy } = sums(1); const a = done(sy.div(n)), b = done(sx.div(n)); push(a); push(b); }
/** sx to X, sy to Y */
export function sdev() {
  finalize(); const { n, M, N } = sums(2); if (M.isNeg() || N.isNeg()) throw E(2);
  const d = n.times(n.minus(1)); const a = done(N.div(d).sqrt()), b = done(M.div(d).sqrt()); push(a); push(b);
}
/** L.R.: intercept to X, slope to Y */
export function linreg() {
  finalize(); const { sx, sx2, sy, sxy, M, Pq } = sums(2); if (M.isZero()) throw E(2);
  const A = done(Pq.div(M)), B = done(sy.times(sx2).minus(sx.times(sxy)).div(M)); push(A); push(B);
}
/** ŷ,r: estimate for X to X, correlation to Y */
export function yhat() {
  finalize(); const { n, sx, sy, M, N, Pq } = sums(2);
  if (M.isZero() || N.isZero() || M.times(N).isNeg()) throw E(2);
  const x = S.x, r = done(Pq.div(M.times(N).sqrt()));
  const yh = done(M.times(sy).plus(Pq.times(n.times(x).minus(sx))).div(n.times(M)));
  S.last = x; S.t = S.z; S.z = S.y; S.y = r; S.x = yh; S.lift = true;
}
