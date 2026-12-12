// Mathematical constants at the current precision.
import { D } from '../../core/precision.js';

const gammaCache = {};
/**
 * Euler's constant γ by the Brent–McMillan algorithm (B1): with n ≈ digits·ln10/4,
 * γ ≈ U/V where A₀ = −ln n, B₀ = 1, B_k = B_{k−1}·n²/k², A_k = (A_{k−1}·n²/k + B_k)/k, U = ΣA_k, V = ΣB_k.
 */
export function eulerGamma() {
  const p = D.precision;
  if (gammaCache[p]) return gammaCache[p];
  const old = D.precision; D.set({ precision: p + 10 });
  try {
    const n = Math.ceil((p + 10) * Math.LN10 / 4) + 1, N2 = new D(n * n), eps = new D(10).pow(-(p + 12));
    let A = new D(n).ln().neg(), B = new D(1), U = A, V = B;
    for (let k = 1; ; k++) {
      B = B.times(N2).div(k * k);
      A = A.times(N2).div(k).plus(B).div(k);
      U = U.plus(A); V = V.plus(B);
      if (k > n && B.lt(V.times(eps)) && A.abs().lt(U.abs().times(eps))) break;
    }
    return (gammaCache[p] = U.div(V));
  } finally { D.set({ precision: old }); }
}
