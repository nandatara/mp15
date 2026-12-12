// Phase 3a tests: the Special functions pad. "@bj" presses p:spec.bj; "#2.5" keys in 2.5.
// 16-digit references are from SciPy; the 30–50-digit ones are known constants and closed forms.
import test from 'node:test';
// Each test has a 2-minute limit, so a slow test fails with its name instead of hanging the run.
import assert from 'node:assert/strict';
import { S, resetAll } from '../js/core/state.js';
import { keys } from '../js/core/dispatch.js';
import { fullStr } from '../js/core/precision.js';

const num = n => String(n).replace('-', '').split('').map(c => (c === '.' ? 'dot' : c)).join(' ') + (String(n).startsWith('-') ? ' chs' : '');
const run = seq => keys(seq.replace(/@(\w+)/g, (_, id) => 'p:spec.' + id).replace(/#(-?[\d.]+)/g, (_, n) => num(n)));
const near = (got, want, tol = 1e-9) => { const g = Number(fullStr(got)); assert.ok(Math.abs(g - want) <= tol * Math.max(1e-300, Math.abs(want)), `${fullStr(got)} ≠ ${want}`); };
const digits = (got, want, n) => assert.equal(fullStr(got).slice(0, n ?? want.length), want.slice(0, n ?? want.length));
/** Run "args @key" and check X against the SciPy value. */
const chk = (seq, want, tol) => { resetAll(); run(seq); assert.equal(S.error, null, `${seq}: Error ${S.error}`); near(S.x, want, tol); };

test('gamma family', { timeout: 120000 }, () => {
  chk('#2.5 @gam', 1.329340388179137); chk('#-1.5 @gam', 2.363271801207355); chk('#0.5 @lgam', 0.5723649429247);
  chk('#1 @psi', -0.5772156649015329); chk('#2.5 @psi', 0.7031566406452432); chk('#-0.5 @psi', 0.03648997397857651);
  chk('#2.5 enter #1.5 @beta', 0.19634954084936204);
  chk('#2.5 enter #1.5 @gp', 0.3000141641213724); chk('#2.5 enter #1.5 @gq', 0.6999858358786276);
  chk('#2 enter #3 enter #0.3 @ib', 0.3483);
});

test('exponential and trigonometric integrals', { timeout: 120000 }, () => {
  chk('#0.5 @e1', 0.5597735947761608); chk('#10 @e1', 4.156968929685325e-06);
  chk('#2 @ei', 4.954234356001891); chk('#-1 @ei', -0.2193839343955205); chk('#150 @ei', 9.354182728265378e+62);
  chk('#5 @si', 1.549931244944674); chk('#5 @ci', -0.1900297496566439);
  chk('#200 @si', 1.5683823393394698); chk('#200 @ci', -0.004378446093027826);            // asymptotic branch
});

test('error functions and Fresnel integrals', { timeout: 120000 }, () => {
  chk('#3 @erfc', 2.2090496998585445e-05); chk('#10 @erfc', 2.0884875837625446e-45); chk('#-1 @erfc', 1.8427007929497148);
  chk('#1.5 @fs', 0.697504960082093); chk('#1.5 @fc', 0.44526117603982157);
  chk('#12 @fs', 0.47347456491993545); chk('#12 @fc', 0.4999413693520114);                 // asymptotic branch
});

test('Bessel functions', { timeout: 120000 }, () => {
  chk('#0 enter #10 @bj', -0.24593576445134832); chk('#2.5 enter #3 @bj', 0.4127100322097165);
  chk('#-1.3 enter #2 @bj', -0.5496521412457278); chk('#1 enter #150 @bj', -0.06514516365772735);
  chk('#0 enter #1 @by', 0.088256964215677); chk('#3 enter #7 @by', 0.26808060304231507);
  chk('#0.5 enter #2 @by', 0.2347857104062486); chk('#2 enter #200 @by', 0.054418793495621835);
  chk('#1 enter #2 @bi', 1.590636854637329); chk('#0.5 enter #4 @bi', 10.887101798588422);
  chk('#0 enter #1 @bk', 0.42102443824070834); chk('#2 enter #5 @bk', 0.00530894371222346); chk('#0.3 enter #2 @bk', 0.11603697434812504);
  chk('#2 enter #3 @sj', 0.29863749707573356); chk('#1 enter #2 @sy', -0.35061200427605527);
});

test('Airy and elliptic', { timeout: 120000 }, () => {
  chk('#1.5 @ai', 0.07174949700810529); chk('#1.5 @bia', 1.8789415037478943);
  chk('#-3 @ai', -0.37881429367765806); chk('#-3 @bia', -0.19828962637492664);
  chk('#0 @ai', 0.3550280538878172); chk('#0 @bia', 0.6149266274460007);
  chk('#0.5 @ek', 1.8540746773013719); chk('#0.5 @ee', 1.3506438810476755);
  chk('#-1 @ek', 1.3110287771460598); chk('#0.9 @ee', 1.1047747327040733);
});

test('orthogonal polynomials', { timeout: 120000 }, () => {
  chk('#5 enter #0.3 @pn', 0.34538625); chk('#7 enter #0.6 @tn', 0.9784704);
  chk('#6 enter #1.2 @hn', 112.574976); chk('#4 enter #2.5 @ln', 0.9609375);
});

test('zeta, Bernoulli and Euler numbers', { timeout: 120000 }, () => {
  chk('#3 @zeta', 1.2020569031595942); chk('#0.5 @zeta', -1.4603545088095866); chk('#1.5 @zeta', 2.612375348685488);
  chk('#-2.5 @zeta', 0.00851692877785033);
  resetAll(); run('#-1 @zeta'); assert.ok(Math.abs(Number(fullStr(S.x)) + 1 / 12) < 1e-15);
  resetAll(); run('#-4 @zeta'); assert.equal(fullStr(S.x), '0');                        // trivial zero
  resetAll(); run('#1 @zeta'); assert.equal(S.error, 0);                                 // pole
  resetAll(); run('#20 @bern'); near(S.x, -174611 / 330, 1e-14);
  resetAll(); run('#10 @eul'); assert.equal(fullStr(S.x), '-50521');
  resetAll(); run('#7 @eul'); assert.equal(fullStr(S.x), '0');
});

test('hypergeometric functions', { timeout: 120000 }, () => {
  chk('#1 enter #1 enter #2 enter #-0.5 @f21', 0.8109302162163285);                     // ln(1.5)/0.5
  chk('#0.5 enter #1.5 enter #2.5 enter #0.3 @f21', 1.1080625510569324);
  chk('#1 enter #2 enter #3.5 enter #-3 @f21', 0.39942333949842257);                     // Pfaff branch
  chk('#0.5 enter #0.5 enter #2 enter #1 @f21', 1.2732395447351625);                     // Gauss: 4/π
  chk('#0.5 enter #1.5 enter #2 @f11', 2.3644538928052086); chk('#1 enter #2 enter #-5 @f11', 0.1986524106001829);
});

/* ---------- full precision (50 digits) ---------- */
test('30–50-digit checks against known constants', { timeout: 120000 }, () => {
  resetAll(); run('@egam');          digits(S.x, '0.57721566490153286060651209008240243104215933593992', 50);
  resetAll(); run('#1 @psi');        digits(S.x, '-0.57721566490153286060651209008240243104215933593992', 50);
  resetAll(); run('#2 @zeta');       digits(S.x, '1.6449340668482264364724151666460251892189499012068', 50);
  resetAll(); run('#3 @zeta');       digits(S.x, '1.2020569031595942853997381615114499907649862923405', 50);
  resetAll(); run('#1 enter #2 sqrt @agm'); digits(S.x, '1.198140234735592207439922492280', 30);
  resetAll(); run('#0 @ai');         digits(S.x, '0.355028053887817239260063186004', 30);
  resetAll(); run('#0 enter #1 @sj'); digits(S.x, '0.84147098480789650665250232163029899962256306079837', 50);   // sin 1
  resetAll(); run('#0 @ek');         digits(S.x, '1.5707963267948966192313216916397514420985846996875', 50);   // π/2
  resetAll(); run('#20 @bern');      digits(S.x, '-529.12424242424242424242424242424242424242424242', 48);
});
