
## numtheory.js (Phase 6b)

Exact integer arithmetic on BigInt for the Number theory tab. A stack value must be an integer (else Error 0); results longer than P digits are rounded on the stack but shown exactly in the status line.

- Primality: Miller–Rabin with the first 12 primes as bases is a proof below 3.3·10²⁴; above that 20 bases are used and the result is reported as a *probable* prime.
- Factorization: trial division to 10⁴, then Pollard's ρ with Brent's cycle finding. A composite that resists 4·10⁶ steps is left unsplit and reported.
- π(x) and pₙ use a sieve of Eratosthenes up to 10⁸.
- CRT accepts moduli that are not coprime, checking consistency; DLOG is baby-step giant-step (moduli up to about 10¹⁴); √ MOD is Tonelli–Shanks.
- Continued fractions are computed from the Decimal value at the working precision, so with P = 50 about 45 partial quotients of an irrational number are reliable. PELL uses the periodic continued fraction of √d with exact integers.
