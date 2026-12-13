// Exact rational numbers on BigInt: the number type of the symbolic engine.
// Always normalized: d > 0 and gcd(n, d) = 1.

export const gcd = (a, b) => { if (a < 0n) a = -a; if (b < 0n) b = -b; while (b) [a, b] = [b, a % b]; return a; };
const abs = a => (a < 0n ? -a : a);

export class Q {
  constructor(n, d = 1n) {
    if (d === 0n) throw new SymError('Division by zero.');
    if (d < 0n) { n = -n; d = -d; }
    const g = gcd(n, d) || 1n;
    this.n = n / g; this.d = d / g;
  }
  /** From a JS integer, BigInt, Q or decimal string ("0.25", "1.5e-3"). */
  static from(v) {
    if (v instanceof Q) return v;
    if (typeof v === 'bigint') return new Q(v);
    if (typeof v === 'number') { if (!Number.isInteger(v)) return Q.from(String(v)); return new Q(BigInt(v)); }
    const m = /^([+-]?)(\d*)(?:\.(\d*))?(?:[eE]([+-]?\d+))?$/.exec(String(v).trim());
    if (!m || (m[2] === '' && !m[3])) throw new SymError(`Not a number: ${v}`);
    const frac = m[3] || '', ex = Number(m[4] || 0);
    let n = BigInt((m[2] || '0') + frac), d = 10n ** BigInt(frac.length);
    if (ex > 0) n *= 10n ** BigInt(ex); else if (ex < 0) d *= 10n ** BigInt(-ex);
    return new Q(m[1] === '-' ? -n : n, d);
  }
  add(b) { return new Q(this.n * b.d + b.n * this.d, this.d * b.d); }
  sub(b) { return new Q(this.n * b.d - b.n * this.d, this.d * b.d); }
  mul(b) { return new Q(this.n * b.n, this.d * b.d); }
  div(b) { if (b.n === 0n) throw new SymError('Division by zero.'); return new Q(this.n * b.d, this.d * b.n); }
  neg() { return new Q(-this.n, this.d); }
  /** Integer power (BigInt or number exponent). */
  pow(k) {
    k = BigInt(k);
    if (k < 0n) { if (this.n === 0n) throw new SymError('Division by zero.'); return new Q(this.d ** -k, this.n ** -k); }
    if (k > 100000n) throw new SymError('Exponent too large.');
    return new Q(this.n ** k, this.d ** k);
  }
  cmp(b) { const t = this.n * b.d - b.n * this.d; return t < 0n ? -1 : t > 0n ? 1 : 0; }
  get sign() { return this.n < 0n ? -1 : this.n > 0n ? 1 : 0; }
  isZero() { return this.n === 0n; }
  isOne() { return this.n === 1n && this.d === 1n; }
  isInt() { return this.d === 1n; }
  abs() { return new Q(abs(this.n), this.d); }
  /** floor(n/d) as BigInt */
  floor() { const q = this.n / this.d; return (this.n < 0n && q * this.d !== this.n) ? q - 1n : q; }
  eq(b) { return this.n === b.n && this.d === b.d; }
  toString() { return this.d === 1n ? String(this.n) : `${this.n}/${this.d}`; }
  /** As a Decimal of the given class (exact division at the working precision). */
  toDecimal(D) { const n = new D(this.n.toString()); return this.d === 1n ? n : n.div(new D(this.d.toString())); }
}

export const ZERO = new Q(0n), ONE = new Q(1n), MINUS1 = new Q(-1n), HALF = new Q(1n, 2n);

/** Integer k-th root of a non-negative BigInt, or null if it isn't a perfect k-th power. */
export function exactRoot(m, k) {
  if (m < 2n) return m;
  let x = BigInt(Math.round(Number(m) ** (1 / k))) || 1n;              // close start, then Newton
  if (x ** BigInt(k) === m) return x;
  const K = BigInt(k);
  x = 1n << BigInt(Math.ceil(m.toString(2).length / k) + 1);
  for (;;) { const y = ((K - 1n) * x + m / x ** (K - 1n)) / K; if (y >= x) break; x = y; }
  for (const c of [x - 1n, x, x + 1n]) if (c >= 0n && c ** K === m) return c;
  return null;
}

/** m = c^k · r with r free of k-th powers (trial division to 10⁵, then a perfect-power test). Returns [c, r]. */
export function extractPower(m, k) {
  const K = BigInt(k); let c = 1n, r = 1n;
  for (let p = 2n; p <= 100000n && p * p <= m; p += (p === 2n ? 1n : 2n)) {
    let e = 0n; while (m % p === 0n) { m /= p; e++; }
    if (e) { c *= p ** (e / K); r *= p ** (e % K); }
  }
  const t = exactRoot(m, k);
  if (t !== null) c *= t; else r *= m;
  return [c, r];
}

/** Error with a message for the user (not a calculator Error n). */
export class SymError extends Error { constructor(msg, pos) { super(msg); this.sym = true; this.pos = pos; } }
