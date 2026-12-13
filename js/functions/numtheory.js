// Number theory on exact integers (BigInt). Stack values are converted exactly; a non-integer is Error 0.
import { D, E, getP } from '../core/precision.js';

/* ---------- conversion ---------- */
/** Decimal → BigInt (must be an integer). */
export function big(v) {
  if (!v.isInteger()) throw E(0);
  return BigInt(v.toFixed(0));
}
export const dec = n => new D(n.toString());
const abs = a => (a < 0n ? -a : a);
const mod = (a, m) => ((a % m) + m) % m;

/* ---------- divisibility ---------- */
export function gcd(a, b) { a = abs(a); b = abs(b); while (b) [a, b] = [b, a % b]; return a; }
/** Extended Euclid: { g, x, y, steps } with a·x + b·y = g = gcd(a, b) ≥ 0. */
export function egcd(a, b) {
  let [r0, r1, s0, s1, t0, t1, steps] = [a, b, 1n, 0n, 0n, 1n, 0];
  while (r1) { const q = r0 / r1; [r0, r1] = [r1, r0 - q * r1]; [s0, s1] = [s1, s0 - q * s1]; [t0, t1] = [t1, t0 - q * t1]; steps++; }
  if (r0 < 0n) { r0 = -r0; s0 = -s0; t0 = -t0; }
  return { g: r0, x: s0, y: t0, steps };
}

/* ---------- modular arithmetic ---------- */
export function powmod(b, e, m) {
  if (m === 1n) return 0n;
  if (e < 0n) { b = invmod(b, m); e = -e; }
  let r = 1n; b = mod(b, m);
  while (e > 0n) { if (e & 1n) r = r * b % m; b = b * b % m; e >>= 1n; }
  return r;
}
export function invmod(a, m) {
  if (m <= 0n) throw E(0);
  const { g, x } = egcd(mod(a, m), m);
  if (g !== 1n) throw E(0);                                   // no inverse unless gcd(a, m) = 1
  return mod(x, m);
}
/** Chinese remainder theorem for x ≡ aᵢ (mod mᵢ), moduli not necessarily coprime: { x, M }. */
export function crt(pairs) {
  let x = 0n, M = 1n;
  for (const [a, m] of pairs) {
    if (m <= 0n) throw E(0);
    const { g, x: p } = egcd(M, m);
    if ((a - x) % g !== 0n) throw E(0);                       // inconsistent congruences
    const l = M / g * m;
    x = mod(x + (a - x) / g * p % (m / g) * M, l);
    M = l;
  }
  return { x, M };
}
/** Jacobi symbol (a/n), n odd positive (the Legendre symbol when n is prime). */
export function jacobi(a, n) {
  if (n <= 0n || n % 2n === 0n) throw E(0);
  a = mod(a, n); let t = 1n;
  while (a) {
    while (a % 2n === 0n) { a /= 2n; const r = n % 8n; if (r === 3n || r === 5n) t = -t; }
    [a, n] = [n, a];
    if (a % 4n === 3n && n % 4n === 3n) t = -t;
    a %= n;
  }
  return n === 1n ? t : 0n;
}
/** Multiplicative order of a modulo n. */
export function order(a, n) {
  if (gcd(a, n) !== 1n || n < 2n) throw E(0);
  const lam = carmichael(n);
  let k = lam;
  for (const [p] of factor(lam)) while (k % p === 0n && powmod(a, k / p, n) === 1n) k /= p;
  return k;
}
/** Smallest primitive root modulo n (n = 2, 4, pᵏ, 2pᵏ), else Error 0. */
export function primitiveRoot(n) {
  const ph = phi(n);
  if (carmichael(n) !== ph) throw E(0);                       // no primitive root
  const ps = factor(ph).map(([p]) => p);
  for (let g = 1n; g < n; g++) if (gcd(g, n) === 1n && ps.every(p => powmod(g, ph / p, n) !== 1n)) return g;
  throw E(0);
}
/** Square root of a modulo an odd prime p (Tonelli–Shanks): the root ≤ p/2. */
export function sqrtmod(a, p) {
  a = mod(a, p);
  if (a === 0n) return 0n;
  if (p === 2n) return a;
  if (!isPrime(p) || jacobi(a, p) !== 1n) throw E(0);         // a must be a quadratic residue
  let q = p - 1n, s = 0n; while (q % 2n === 0n) { q /= 2n; s++; }
  let z = 2n; while (jacobi(z, p) !== -1n) z++;
  let m = s, c = powmod(z, q, p), t = powmod(a, q, p), r = powmod(a, (q + 1n) / 2n, p);
  while (t !== 1n) {
    let i = 0n, t2 = t; while (t2 !== 1n) { t2 = t2 * t2 % p; i++; }
    const b = powmod(c, 1n << (m - i - 1n), p);
    m = i; c = b * b % p; t = t * c % p; r = r * b % p;
  }
  return r <= p - r ? r : p - r;
}
/** Discrete logarithm: smallest x ≥ 0 with gˣ ≡ h (mod n), baby-step giant-step (n up to about 10¹⁴). */
export function dlog(g, h, n) {
  if (n < 2n) throw E(0);
  g = mod(g, n); h = mod(h, n);
  const m = BigInt(Math.ceil(Math.sqrt(Number(n)))) + 1n;
  if (m > 20000000n) throw E(0);
  const table = new Map(); let e = 1n % n;
  for (let j = 0n; j < m; j++) { if (!table.has(e)) table.set(e, j); e = e * g % n; }
  const step = powmod(g, m, n); let inv; try { inv = invmod(step, n); } catch (er) { throw E(0); }
  let y = h;
  for (let i = 0n; i <= m; i++) { if (table.has(y)) { const x = i * m + table.get(y); if (powmod(g, x, n) === h) return x; } y = y * inv % n; }
  throw E(0);                                                 // h is not a power of g
}

/* ---------- primes ---------- */
const SMALL = [2n, 3n, 5n, 7n, 11n, 13n, 17n, 19n, 23n, 29n, 31n, 37n, 41n, 43n, 47n, 53n, 59n, 61n, 67n, 71n];
/** Miller–Rabin with the first 12 primes as bases: deterministic below 3.3·10²⁴; above that, 20 bases (probable prime). */
export function isPrime(n) {
  if (n < 2n) return false;
  for (const p of SMALL) { if (n === p) return true; if (n % p === 0n) return false; }
  let d = n - 1n, s = 0; while (d % 2n === 0n) { d /= 2n; s++; }
  const bases = n < 3317044064679887385961981n ? SMALL.slice(0, 12) : SMALL;
  outer: for (const a of bases) {
    let x = powmod(a, d, n);
    if (x === 1n || x === n - 1n) continue;
    for (let r = 1; r < s; r++) { x = x * x % n; if (x === n - 1n) continue outer; }
    return false;
  }
  return true;
}
export const provenPrime = n => n < 3317044064679887385961981n;
export function nextPrime(n) { let k = n < 2n ? 2n : n + 1n; while (!isPrime(k)) k++; return k; }
export function prevPrime(n) { if (n <= 2n) throw E(0); let k = n - 1n; while (!isPrime(k)) k--; return k; }

let sieveCache = null;
/** Primes up to N (sieve of Eratosthenes), N ≤ 10⁸. */
function sieve(N) {
  if (sieveCache && sieveCache.N >= N) return sieveCache;
  const s = new Uint8Array(N + 1); s[0] = s[1] = 1;
  for (let i = 2; i * i <= N; i++) if (!s[i]) for (let j = i * i; j <= N; j += i) s[j] = 1;
  sieveCache = { N, s };
  return sieveCache;
}
/** π(x): the number of primes ≤ x (x ≤ 10⁸). */
export function primePi(x) {
  if (x < 2n) return 0n;
  if (x > 100000000n) throw E(0);
  const N = Number(x), { s } = sieve(N); let c = 0;
  for (let i = 2; i <= N; i++) if (!s[i]) c++;
  return BigInt(c);
}
/** pₙ: the nth prime (n ≤ 5 761 455, i.e. pₙ ≤ 10⁸). */
export function nthPrime(n) {
  if (n < 1n || n > 5761455n) throw E(0);
  const k = Number(n), N = k < 6 ? 15 : Math.ceil(k * (Math.log(k) + Math.log(Math.log(k)))) + 10;
  const { s } = sieve(Math.min(N, 100000000)); let c = 0;
  for (let i = 2; ; i++) if (!s[i] && ++c === k) return BigInt(i);
}

/* ---------- factorization ---------- */
/** One non-trivial factor of composite n (Pollard–Brent ρ), or null if the iteration limit is reached. */
function rho(n) {
  if (n % 2n === 0n) return 2n;
  for (let c = 1n; c < 20n; c++) {
    let y = 2n, r = 1n, q = 1n, g = 1n, x = 0n, ys = 0n;
    const f = v => (v * v + c) % n;
    let iter = 0;
    while (g === 1n) {
      x = y;
      for (let i = 0n; i < r; i++) y = f(y);
      let k = 0n;
      while (k < r && g === 1n) {
        ys = y;
        const lim = r - k < 128n ? r - k : 128n;
        for (let i = 0n; i < lim; i++) { y = f(y); q = q * abs(x - y) % n; }
        g = gcd(q, n); k += 128n;
      }
      r *= 2n;
      if ((iter += Number(r)) > 4000000) return null;        // give up: too slow for this n
    }
    if (g === n) { do { ys = f(ys); g = gcd(abs(x - ys), n); } while (g === 1n); }
    if (g !== n) return g;
  }
  return null;
}
/** Prime factorization: [[p, e], …] sorted; an unsplit composite is flagged { composite: true }. */
export function factor(n) {
  n = abs(n);
  if (n === 0n) throw E(0);
  const out = new Map(), add = (p, e = 1) => out.set(p, (out.get(p) || 0) + e);
  for (let p = 2n; p < 10000n && p * p <= n; p += p === 2n ? 1n : 2n) while (n % p === 0n) { add(p); n /= p; }
  const stack = n > 1n ? [n] : [], unsplit = [];
  while (stack.length) {
    const m = stack.pop();
    if (isPrime(m)) { add(m); continue; }
    const d = rho(m);
    if (!d) { unsplit.push(m); add(m); continue; }
    stack.push(d, m / d);
  }
  const r = [...out.entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([p, e]) => [p, BigInt(e)]);
  r.unsplit = unsplit;
  return r;
}

/* ---------- arithmetic functions ---------- */
const fac = n => { if (n < 1n) throw E(0); return factor(n); };
export const phi = n => fac(n).reduce((r, [p, e]) => r * (p - 1n) * p ** (e - 1n), 1n);
export const sigma = n => fac(n).reduce((r, [p, e]) => r * (p ** (e + 1n) - 1n) / (p - 1n), 1n);
export const tau = n => fac(n).reduce((r, [, e]) => r * (e + 1n), 1n);
export const mobius = n => { const f = fac(n); return f.some(([, e]) => e > 1n) ? 0n : f.length % 2 ? -1n : 1n; };
export const omega = n => BigInt(fac(n).length);
/** Carmichael λ(n): the exponent of the group of units mod n. */
export function carmichael(n) {
  const lcm = (a, b) => a / gcd(a, b) * b;
  return fac(n).reduce((r, [p, e]) => lcm(r, p === 2n && e >= 3n ? 2n ** (e - 2n) : (p - 1n) * p ** (e - 1n)), 1n);
}
export function divisors(n) {
  let ds = [1n];
  for (const [p, e] of fac(n)) { const next = []; for (const d of ds) { let pk = 1n; for (let k = 0n; k <= e; k++) { next.push(d * pk); pk *= p; } } ds = next; }
  if (ds.length > 10000) throw E(10);
  return ds.sort((a, b) => (a < b ? -1 : 1));
}

/* ---------- sequences ---------- */
/** Fibonacci Fₙ by fast doubling (n may be negative: F₋ₙ = (−1)ⁿ⁺¹Fₙ). */
export function fib(n) {
  if (n < 0n) { const f = fib(-n); return (-n) % 2n === 0n ? -f : f; }
  const go = k => {
    if (k === 0n) return [0n, 1n];
    const [a, b] = go(k / 2n), c = a * (2n * b - a), d = a * a + b * b;
    return k % 2n ? [d, c + d] : [c, d];
  };
  return go(n)[0];
}
/** Partition number p(n), by Euler's pentagonal-number recurrence (n ≤ 20 000). */
export function partitions(n) {
  if (n < 0n) return 0n;
  if (n > 20000n) throw E(0);
  const N = Number(n), p = [1n];
  for (let m = 1; m <= N; m++) {
    let s = 0n;
    for (let k = 1; ; k++) {
      const g1 = k * (3 * k - 1) / 2, g2 = k * (3 * k + 1) / 2, sg = k % 2 ? 1n : -1n;
      if (g1 > m) break;
      s += sg * p[m - g1]; if (g2 <= m) s += sg * p[m - g2];
    }
    p.push(s);
  }
  return p[N];
}

/* ---------- continued fractions and Diophantine equations ---------- */
/** Continued fraction of a Decimal x: up to n terms, with convergents pₖ/qₖ. Rows [aₖ, pₖ, qₖ]. */
export function contFrac(x, n) {
  const rows = []; let p0 = 0n, p1 = 1n, q0 = 1n, q1 = 0n;
  const tiny = new D(10).pow(-(getP() - 5));
  for (let k = 0; k < n; k++) {
    const a = x.floor(), ab = BigInt(a.toFixed(0));
    [p0, p1] = [p1, ab * p1 + p0]; [q0, q1] = [q1, ab * q1 + q0];
    rows.push([ab, p1, q1]);
    const r = x.minus(a);
    if (r.lte(tiny.times(D.max(1, x.abs())))) break;          // exact (rational) expansion ends
    x = new D(1).div(r);
  }
  return rows;
}
/** Best rational approximation p/q to x with q ≤ qmax (convergents and semiconvergents). */
export function bestRational(x, qmax) {
  let [p0, q0, p1, q1] = [0n, 1n, 1n, 0n], y = x;
  for (let k = 0; k < 400; k++) {
    const a = BigInt(y.floor().toFixed(0));
    const q2 = a * q1 + q0;
    if (q2 > qmax) {                                          // best semiconvergent, if it beats the last convergent
      const t = (qmax - q0) / q1, ps = t * p1 + p0, qs = t * q1 + q0;
      const err = (p, q) => x.minus(dec(p).div(dec(q))).abs();
      return t > 0n && err(ps, qs).lt(err(p1, q1)) ? [ps, qs] : [p1, q1];
    }
    [p0, q0, p1, q1] = [p1, q1, a * p1 + p0, q2];
    const r = y.minus(y.floor());
    if (r.isZero()) break;
    y = new D(1).div(r);
  }
  return [p1, q1];
}
/** Fundamental solution of Pell's equation x² − d y² = 1 (d > 0 not a square), from the period of √d. */
export function pell(d) {
  if (d <= 0n) throw E(0);
  const a0 = BigInt(Math.floor(Math.sqrt(Number(d))));
  let r = a0; while (r * r > d) r--; while ((r + 1n) * (r + 1n) <= d) r++;
  if (r * r === d) throw E(0);                                // d is a perfect square
  let m = 0n, q = 1n, a = r, [p0, p1, q0, q1] = [1n, r, 0n, 1n];
  for (let k = 0; k < 100000; k++) {
    if (p1 * p1 - d * q1 * q1 === 1n) return [p1, q1];
    m = q * a - m; q = (d - m * m) / q; a = (r + m) / q;
    [p0, p1] = [p1, a * p1 + p0]; [q0, q1] = [q1, a * q1 + q0];
  }
  throw E(0);
}
/** Text of a factorization: 2^3 · 3 · 7. */
export const factorText = f => f.map(([p, e]) => (e > 1n ? `${p}^${e}` : `${p}`)).join(' · ');
