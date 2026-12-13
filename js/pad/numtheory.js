// The Number theory pad. Arguments are exact integers from the stack (…, Z, Y, X); results replace them,
// first result in X. Results with more than P digits are also shown exactly in the status line.
import { D, E, done, zero, getP } from '../core/precision.js';
import { S, hooks } from '../core/state.js';
import { finalize } from '../core/stack.js';
import { isMat } from '../core/matref.js';
import { M } from '../functions/matrix.js';
import { store } from '../linalg/base.js';
import * as N from '../functions/numtheory.js';

const num = v => { if (isMat(v)) throw E(1); return v; };
const int = v => N.big(num(v));
/** k arguments → results; messages collect exact text for long integers. */
function op(k, body) {
  return () => {
    finalize();
    const snap = [S.x, S.y, S.z, S.t], a = snap.slice(0, k).reverse(), notes = [];
    const out = body(a, notes).map(v => {
      if (typeof v === 'bigint') { if (v.toString().replace('-', '').length > getP()) notes.push(`exact: ${v}`); return N.dec(v); }
      return v;
    });
    const st = [...out.map(v => (isMat(v) ? v : done(v))), ...snap.slice(k)];
    while (st.length < 4) st.push(st[st.length - 1]);
    S.last = snap[0]; S.lasti = zero();
    [S.x, S.y, S.z, S.t] = st.slice(0, 4); S.xi = S.yi = S.zi = S.ti = zero(); S.lift = true;
    if (notes.length) hooks.msg(notes.join(' · '));
  };
}
const un = f => op(1, ([n]) => [f(int(n))]);
const bin = f => op(2, ([a, b]) => [f(int(a), int(b))]);

export const NUMTHEORY = {
  id: 'nt', code: 59, title: 'Number theory',
  groups: [
    { name: 'Divisibility and primes', keys: [
      { id: 'eg', label: 'EXT GCD', hint: 'a, b → g, x, y: ax + by = g', op: op(2, ([a, b], notes) => { const r = N.egcd(int(a), int(b)); notes.push(`${r.steps} division steps`); return [r.g, r.x, r.y]; }) },
      { id: 'pr', label: 'PRIME?', hint: 'n → 1 if prime, else 0', op: op(1, ([n], notes) => { const m = int(n), p = N.isPrime(m); notes.push(`${m} is ${p ? (N.provenPrime(m) ? 'prime' : 'a probable prime (Miller–Rabin, 20 bases)') : 'composite'}`); return [p ? 1n : 0n]; }) },
      { id: 'np', label: 'NEXT P', hint: 'n → next prime > n', op: un(N.nextPrime) },
      { id: 'pp', label: 'PREV P', hint: 'n → largest prime < n', op: un(N.prevPrime) },
      { id: 'pi', label: 'π(x)', hint: 'x ≤ 10⁸ → primes ≤ x', op: un(N.primePi) },
      { id: 'pn', label: 'pₙ', hint: 'n → nth prime', op: un(N.nthPrime) },
      { id: 'fa', label: 'FACTOR', hint: 'n → [p, e] (RESULT), # primes', op: op(1, ([n], notes) => {
        const f = N.factor(int(n));
        notes.push(`${N.big(num(n))} = ${N.factorText(f)}${f.unsplit.length ? ` (not split: ${f.unsplit.join(', ')} is composite)` : ''}`);
        return [store(f.map(([p, e]) => [N.dec(p), N.dec(e)]))[0], BigInt(f.length)];
      }) },
      { id: 'dv', label: 'DIVISORS', hint: 'n → divisors (RESULT), count', op: op(1, ([n]) => { const d = N.divisors(int(n)); return [store(d.map(v => [N.dec(v)]))[0], BigInt(d.length)]; }) },
    ] },
    { name: 'Arithmetic functions: n →', keys: [
      { id: 'phi', label: 'φ(n)', hint: 'Euler totient', op: un(N.phi) },
      { id: 'sig', label: 'σ(n)', hint: 'sum of divisors', op: un(N.sigma) },
      { id: 'tau', label: 'τ(n)', hint: 'number of divisors', op: un(N.tau) },
      { id: 'mu', label: 'μ(n)', hint: 'Möbius', op: un(N.mobius) },
      { id: 'lam', label: 'λ(n)', hint: 'Carmichael', op: un(N.carmichael) },
      { id: 'om', label: 'ω(n)', hint: 'distinct prime factors', op: un(N.omega) },
    ] },
    { name: 'Modular arithmetic', keys: [
      { id: 'inv', label: 'INV MOD', hint: 'a, n → a⁻¹ mod n', op: bin(N.invmod) },
      { id: 'pm', label: 'POW MOD', hint: 'a, b, n → aᵇ mod n', op: op(3, ([a, b, n]) => [N.powmod(int(a), int(b), int(n))]) },
      { id: 'crt', label: 'CRT', hint: 'matrix rows aᵢ, mᵢ → x, M', op: op(1, ([m]) => {
        if (!isMat(m)) throw E(1); const A = M(m); if (A.c !== 2) throw E(11);
        const r = N.crt(Array.from({ length: A.r }, (_, i) => [N.big(A.v[2 * i]), N.big(A.v[2 * i + 1])]));
        return [r.x, r.M];
      }) },
      { id: 'jac', label: 'JACOBI', hint: 'a, n → (a/n)', op: bin(N.jacobi) },
      { id: 'ord', label: 'ORDER', hint: 'a, n → ordₙ(a)', op: bin(N.order) },
      { id: 'prt', label: 'PRIM ROOT', hint: 'n → least primitive root', op: un(N.primitiveRoot) },
      { id: 'sq', label: '√ MOD', hint: 'a, p → x² ≡ a (Tonelli–Shanks)', op: bin(N.sqrtmod) },
      { id: 'dl', label: 'DLOG', hint: 'g, h, n → x: gˣ ≡ h', op: op(3, ([g, h, n]) => [N.dlog(int(g), int(h), int(n))]) },
    ] },
    { name: 'Sequences, continued fractions, Diophantine', keys: [
      { id: 'fib', label: 'FIB', hint: 'n → Fₙ', op: un(N.fib) },
      { id: 'part', label: 'p(n)', hint: 'partitions of n', op: un(N.partitions) },
      { id: 'cf', label: 'CONT FRAC', hint: 'x, n → [aₖ, pₖ, qₖ] (RESULT), terms', op: op(2, ([x, n]) => {
        const k = int(n); if (k < 1n || k > 1000n) throw E(0);
        const rows = N.contFrac(num(x), Number(k));
        return [store(rows.map(r => r.map(N.dec)))[0], BigInt(rows.length)];
      }) },
      { id: 'br', label: 'BEST p/q', hint: 'x, qmax → p, q', op: op(2, ([x, q], notes) => {
        const [p, qq] = N.bestRational(num(x), int(q));
        notes.push(`${p}/${qq}, error ${N.dec(p).div(N.dec(qq)).minus(num(x)).toSD(3)}`);
        return [p, qq];
      }) },
      { id: 'pell', label: 'PELL', hint: 'd → x, y: x² − dy² = 1', op: op(1, ([d]) => N.pell(int(d))) },
    ] },
  ],
};
