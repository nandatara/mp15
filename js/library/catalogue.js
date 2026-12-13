// The example catalogue: every entry is a worked example with exact keystrokes and the expected
// result in X (its first digits). The test suite runs every entry, so the examples in the Library
// tab, and in the handbooks built from them, are known to work.
//   keys:   key ids as the calculator uses them ('2 sqrt', 'g exp', 'p:spec.bj')
//   setup:  optional { keys, matrix: [id, A–E, n], data: [[x, y], …] } applied first
//   expect: the first digits of X (or of Y with `in: 'y'`)
import { KM } from '../keys.js';
import { PADKEYS } from '../pad/index.js';

// programs used by several examples
const PROG_WALLIS = 'g rs f sst sqrt enter enter g sqrt mul xy 2 mul sub 5 sub g gsb g rs';   // A: x³ − 2x − 5
const PROG_GAUSS = 'g rs f sst exp g sqrt chs exp g gsb g rs';                                 // B: e^(−x²)

export const CATALOGUE = [
  // ---------- the keyboard ----------
  { sec: 'Arithmetic and the stack', title: '(3 + 4) × 5 — no parentheses needed in RPN', keys: '3 enter 4 add 5 mul', expect: '35' },
  { sec: 'Arithmetic and the stack', title: '1/7 to the full precision', keys: '7 inv', expect: '0.14285714285714285714285714285714285714' },
  { sec: 'Arithmetic and the stack', title: 'Reuse the last x: 3 × 3 + 3 with LSTx', keys: '3 enter mul g enter add', expect: '12' },
  { sec: 'Elementary functions (A&S 4)', title: '√2', keys: '2 sqrt', expect: '1.4142135623730950488016887242096980785696' },
  { sec: 'Elementary functions (A&S 4)', title: 'e = e¹', keys: '1 exp', expect: '2.7182818284590452353602874713526624977572' },
  { sec: 'Elementary functions (A&S 4)', title: 'ln 10', keys: '1 0 g exp', expect: '2.3025850929940456840179914546843642076011' },
  { sec: 'Elementary functions (A&S 4)', title: '2^0.5 with yˣ (base in Y, exponent in X)', keys: '2 enter 0 dot 5 yx', expect: '1.4142135623730950488016887242096980785696' },
  { sec: 'Elementary functions (A&S 4)', title: 'Cube root of 27', keys: '2 7 h sqrt', expect: '3' },
  { sec: 'Elementary functions (A&S 4)', title: 'log₂ 1024', keys: '1 0 2 4 h tenx', expect: '10' },
  { sec: 'Trigonometric functions (A&S 4.3)', title: 'sin 30° in DEG mode', keys: 'g 7 3 0 sin', expect: '0.5' },
  { sec: 'Trigonometric functions (A&S 4.3)', title: 'sin 1 (radian) in RAD mode', keys: 'g 8 1 sin', expect: '0.84147098480789650665250232163029899962256' },
  { sec: 'Trigonometric functions (A&S 4.3)', title: 'arctan 1 in degrees', keys: 'g 7 1 g tan', expect: '45' },
  { sec: 'Hyperbolic functions (A&S 4.5)', title: 'sinh 1 with HYP SIN', keys: '1 f gto sin', expect: '1.1752011936438014568823818505956008151557' },
  { sec: 'Combinatorics', title: '5!', keys: '5 f 0', expect: '120' },
  { sec: 'Combinatorics', title: 'C(52, 5): poker hands', keys: '5 2 enter 5 g add', expect: '2598960' },
  { sec: 'Combinatorics', title: 'P(10, 3)', keys: '1 0 enter 3 f add', expect: '720' },
  { sec: 'Combinatorics', title: 'gcd(1071, 462) — Euclid’s own example', keys: '1 0 7 1 enter 4 6 2 h div', expect: '21' },
  { sec: 'Gamma and error functions (A&S 6, 7)', title: 'Γ(½) = √π', keys: '0 dot 5 h sin', expect: '1.7724538509055160272981674833411451827975' },
  { sec: 'Gamma and error functions (A&S 6, 7)', title: 'ln Γ(100) = ln 99!', keys: '1 0 0 h cos', expect: '359.13420536957539877604401046028690961' },
  { sec: 'Gamma and error functions (A&S 6, 7)', title: 'erf 1', keys: '1 h tan', expect: '0.84270079294971486934122063508260925929606' },
  { sec: 'Complex numbers', title: '(1 + 2i)(3 + 4i) = −5 + 10i (real part in X; f (i) shows the imaginary part)', keys: '1 enter 2 f tan 3 enter 4 f tan mul', expect: '-5' },
  { sec: 'Statistics on the keyboard', title: 'Mean of 2, 4, 4, 4, 5, 5, 7, 9', keys: '2 sig 4 sig 4 sig 4 sig 5 sig 5 sig 7 sig 9 sig g 0', expect: '5' },
  { sec: 'Statistics on the keyboard', title: 'Sample standard deviation of the same data', keys: '2 sig 4 sig 4 sig 4 sig 5 sig 5 sig 7 sig 9 sig g dot', expect: '2.1380899352993950' },
  { sec: 'Matrices', title: 'det of the 4×4 Hilbert matrix = 1/6048000', setup: { matrix: ['hilbert', 'A', 4] }, keys: 'rcl chs sqrt f chs 9', expect: '0.00000016534391534391534391534391534' },
  { sec: 'Programming, SOLVE and ∫', title: 'SOLVE x³ − 2x − 5 = 0 (Wallis 1685), program at LBL A, guesses 2 and 3', setup: { keys: PROG_WALLIS }, keys: '2 enter 3 f div sqrt', expect: '2.0945514815423265914823865405793029638573' },
  { sec: 'Programming, SOLVE and ∫', title: '∫₀¹ e^(−x²) dx, program at LBL B', setup: { keys: PROG_GAUSS }, keys: '0 enter 1 f mul exp', expect: '0.74682413281242702539946743613185300535' },

  // ---------- the tabs ----------
  { sec: 'Statistics tab', title: 'Φ(1.96): standard normal CDF', keys: '1 dot 9 6 p:stat.ncdf', expect: '0.97500210485177956586341573095916280997' },
  { sec: 'Statistics tab', title: 'Binomial P(X = 3), n = 10, p = 0.5', keys: '1 0 enter 0 dot 5 enter 3 p:stat.bpmf', expect: '0.1171875' },
  { sec: 'Finance tab', title: 'Monthly payment: $200 000 over 30 years at 6 % a year', keys: 'p:fin.clr 3 0 p:fin.x12 6 p:fin.d12 2 0 0 0 0 0 p:fin.pv 0 p:fin.fv p:fin.pmt', expect: '-1199.10' },
  { sec: 'Special functions tab (A&S 9–23)', title: 'Bessel J₀(1) (order in Y, x in X)', keys: '0 enter 1 p:spec.bj', expect: '0.76519768655796655144971752610266322090927' },
  { sec: 'Special functions tab (A&S 9–23)', title: 'ζ(2) = π²/6', keys: '2 p:spec.zeta', expect: '1.6449340668482264364724151666460251892189' },
  { sec: 'Special functions tab (A&S 9–23)', title: 'Si(1): sine integral', keys: '1 p:spec.si', expect: '0.94608307036718301494135331382317965781233' },
  { sec: 'Special functions tab (A&S 9–23)', title: 'Ei(1): exponential integral', keys: '1 p:spec.ei', expect: '1.8951178163559367554665209343316342690170' },
  { sec: 'Special functions tab (A&S 9–23)', title: 'K(½): complete elliptic integral, m = k²', keys: '0 dot 5 p:spec.ek', expect: '1.8540746773013719184338503471952600462175' },
  { sec: 'Special functions tab (A&S 9–23)', title: 'Legendre P₅(0.3)', keys: '5 enter 0 dot 3 p:spec.pn', expect: '0.34538625' },
  { sec: 'Numerical analysis tab', title: 'Romberg ∫₀¹ e^(−x²) dx (LBL B)', setup: { keys: PROG_GAUSS }, keys: '0 enter 1 p:num.romb exp', expect: '0.746824132812427025399467436131853005' },
  { sec: 'Numerical analysis tab', title: 'f′(1) for x³ − 2x − 5 (LBL A): exactly 1', setup: { keys: PROG_WALLIS }, keys: '1 p:num.d1 sqrt', expect: '1' },
  { sec: 'Roots tab', title: 'Brent’s method on [2, 3] (LBL A); Z holds the function evaluations', setup: { keys: PROG_WALLIS }, keys: '2 enter 3 p:rt.brent sqrt', expect: '2.0945514815423265914823865405793029638573' },
  { sec: 'Roots tab', title: 'Regula falsi needs 116 iterations for the same root', setup: { keys: PROG_WALLIS }, keys: '2 enter 3 p:rt.rf sqrt', expect: '116', in: 'y' },
  { sec: 'Linear algebra tab', title: 'Largest singular value of the Pascal matrix P₅ (‖A‖₂)', setup: { matrix: ['pascal', 'A', 5] }, keys: 'rcl chs sqrt p:la.norm2', expect: '92.290434830153136620066179221469291923' },
  { sec: 'Interpolation tab', title: 'Newton forward formula, data y = x⁴ − 3x + 2 at x = 1 … 7, value at 3.4', setup: { data: [[1, 0], [2, 12], [3, 74], [4, 246], [5, 612], [6, 1280], [7, 2382]] }, keys: '3 dot 4 enter 1 chs p:ip.nf', expect: '125.4336' },
  { sec: 'Number theory tab', title: 'Next prime after 10¹²', keys: '1 eex 1 2 p:nt.np', expect: '1000000000039' },
  { sec: 'Number theory tab', title: 'φ(36): Euler’s totient', keys: '3 6 p:nt.phi', expect: '12' },
  { sec: 'Number theory tab', title: '2^(10¹⁸) mod (10⁹ + 7)', keys: '2 enter 1 eex 1 8 enter 1 0 0 0 0 0 0 0 0 7 p:nt.pm', expect: '719476260' },
  { sec: 'Number theory tab', title: 'Pell x² − 61y² = 1: Fermat’s 1657 challenge', keys: '6 1 p:nt.pell', expect: '1766319049' },
  { sec: 'Number theory tab', title: 'F₁₀₀, the 100th Fibonacci number', keys: '1 0 0 p:nt.fib', expect: '354224848179261915075' },
];

const LABEL_KEYS = { sqrt: 'A', exp: 'B', tenx: 'C', yx: 'D', inv: 'E' };
/** Keystrokes as key-cap tokens: ["2", "ENTER", "3", "yˣ"], ["g LN"], ["[Jν(x)]"]; A–E after a label prefix. */
export function keyTokens(keys) {
  const out = [], t = keys.trim().split(/\s+/);
  let ctx = null;                        // 'label', 'reg' (after STO/RCL) or 'mat' (a matrix name expected)
  for (let i = 0; i < t.length; i++) {
    const k = t[i];
    if ((ctx === 'label' || ctx === 'mat' || ctx === 'reg') && LABEL_KEYS[k]) { out.push(LABEL_KEYS[k]); ctx = null; continue; }
    if (ctx === 'reg' && k === 'chs') { out.push('MATRIX'); ctx = 'mat'; continue; }
    if (ctx === 'reg' && k === 'sin') { out.push('DIM'); ctx = 'mat'; continue; }
    if (ctx === 'reg' && k === 'tan') { out.push('I'); ctx = null; continue; }
    if (ctx === 'reg' && k === 'cos') { out.push('(i)'); ctx = null; continue; }
    if (ctx === 'reg' && k === 'g' && LABEL_KEYS[t[i + 1]]) { out.push(`g ${LABEL_KEYS[t[i + 1]]}`); i++; ctx = null; continue; }
    if (ctx === 'reg' && ['add', 'sub', 'mul', 'div', 'dot'].includes(k)) { out.push(k === 'dot' ? '.' : KM[k].main); continue; }
    ctx = null;
    if (k.startsWith('p:')) { out.push(`[${PADKEYS[k] ? PADKEYS[k].label : k}]`); if (PADKEYS[k] && PADKEYS[k].arg) ctx = 'label'; continue; }
    if ((k === 'f' || k === 'g' || k === 'h') && t[i + 1] && KM[t[i + 1]]) {
      const nx = t[i + 1]; out.push(`${k} ${KM[nx][k] || KM[nx].main}`); i++;
      if (k === 'f' && ['sst', 'div', 'mul'].includes(nx)) ctx = 'label';
      if (k === 'f' && ['sin', 'eex'].includes(nx)) ctx = 'mat';
      continue;
    }
    if (k === 'gsb' || k === 'gto') { out.push(KM[k].main); ctx = 'label'; continue; }
    if (k === 'sto' || k === 'rcl') { out.push(KM[k].main); ctx = 'reg'; continue; }
    if (k === 'dot') { out.push('.'); continue; }
    out.push(KM[k] ? KM[k].main : k);
  }
  const merged = [];                                                       // digits typed in a row: 1 0 0 → 100
  for (const tok of out) {
    if (/^[\d.]$/.test(tok) && merged.length && /^[\d.]+$/.test(merged[merged.length - 1])) merged[merged.length - 1] += tok;
    else merged.push(tok);
  }
  return merged;
}
/** Readable keystrokes: "2 ENTER 3 yˣ", "g LN", "[Jν(x)]". */
export const keyText = keys => keyTokens(keys).join(' ');
