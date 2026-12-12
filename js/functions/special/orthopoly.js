// Orthogonal polynomials by their three-term recurrences (A&S 22.7): Legendre Pₙ, Chebyshev Tₙ,
// Hermite Hₙ (physicists'), Laguerre Lₙ. Order n is a whole number from 0 to 100000.
import { D, E, withPrec } from '../../core/precision.js';

function order(n) { if (!n.isInteger() || n.isNeg() || n.gt(100000)) throw E(0); return n.toNumber(); }
function recur(n, x, p0, p1, step) {
  const m = order(n);
  return withPrec(15, () => {
    let a = p0, b = p1(x);
    if (m === 0) return a;
    for (let k = 1; k < m; k++) [a, b] = [b, step(k, x, b, a)];
    return b;
  });
}
const one = () => new D(1);
export const legendreP = (n, x) => recur(n, x, one(), x => x, (k, x, pk, pk1) => pk.times(x).times(2 * k + 1).minus(pk1.times(k)).div(k + 1));
export const chebyshevT = (n, x) => recur(n, x, one(), x => x, (k, x, pk, pk1) => pk.times(x).times(2).minus(pk1));
export const hermiteH = (n, x) => recur(n, x, one(), x => x.times(2), (k, x, pk, pk1) => pk.times(x).times(2).minus(pk1.times(2 * k)));
export const laguerreL = (n, x) => recur(n, x, one(), x => one().minus(x), (k, x, pk, pk1) => pk.times(new D(2 * k + 1).minus(x)).minus(pk1.times(k)).div(k + 1));
