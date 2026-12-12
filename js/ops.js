// What each key does, by layer: '' (unshifted), 'f', 'g', 'h'.  Entry key = layer + ':' + key id.
// This is the one table later phases extend: import a function, wrap it with unary/binary, add a line.
import { D, E, PI, zero, done, getP, fullStr } from './core/precision.js';
import { S, hooks, setPrecision } from './core/state.js';
import * as St from './core/stack.js';
import * as El from './functions/elementary.js';
import * as Tr from './functions/trig.js';
import * as In from './functions/integer.js';
import * as Stat from './functions/statistics.js';
import { gamma, lnGamma, fact } from './functions/special/gamma.js';
import { erf } from './functions/special/erf.js';

const { unary, binary, pushC, finalize } = St;
const prefix = t => () => { finalize(); S.pend = { t }; };
const angle = a => () => { finalize(); S.ang = a; };

function percent() { finalize(); const x = S.x, y = S.y; const r = done(y.times(x).div(100)); S.last = x; S.x = r; S.lift = true; }
function dpercent() {
  finalize(); const x = S.x, y = S.y; if (y.isZero()) throw E(0);
  const r = done(x.minus(y).times(100).div(y)); S.last = x; S.x = r; S.lift = true;
}
/** Two-result conversions (→R, →P): f(first, second) → [newX, newY]. */
const pair = f => () => {
  finalize(); const [a, b] = f(S.x, S.y).map(done); S.last = S.x; S.x = a; S.y = b; S.lift = true;
};
/** RND: round X to what the display shows. */
function rnd(x) {
  const n = S.n;
  const shownSci = S.disp === 'FIX' && (x.abs().gte('1e10') || (!x.isZero() && x.toDecimalPlaces(Math.min(n, 9), D.ROUND_HALF_UP).isZero()));
  if (S.disp === 'FIX' && !shownSci) return x.toDecimalPlaces(n, D.ROUND_HALF_UP);
  return x.toSD(Math.min(n, 9) + 1, D.ROUND_HALF_UP);
}
function prec() {
  finalize(); const n = S.x.trunc().toNumber();
  if (!(n >= 10 && n <= 1000)) throw E(0);
  setPrecision(n); S.lift = true;
  hooks.temp(' PrEC ' + String(n).padStart(4), 1600);
  hooks.msg(`Working precision set to <b>${n}</b> significant digits.`);
}
function clearSigma() {
  S.entering = false; S.ent = null;
  for (let i = 2; i < 8; i++) S.R[i] = zero();
  S.x = S.y = S.z = S.t = zero(); S.lift = true;
  hooks.msg('Statistics registers R2–R7 and the stack cleared.');
}
function clearReg() { finalize(); S.R = S.R.map(zero); hooks.msg('All storage registers cleared.'); }
function clearPrefix() { // show the 10-digit mantissa of X
  finalize(); const d = S.x.abs().toSD(10).toExponential(9).split('e')[0].replace('.', '');
  hooks.temp(' ' + d, 1500);
}

export const OPS = {
  /* row 1 */
  ':sqrt': unary(El.sqrt), 'g:sqrt': unary(x => x.times(x)), 'h:sqrt': unary(x => x.cbrt()),
  ':exp': unary(x => x.exp()), 'g:exp': unary(El.ln), 'h:exp': unary(x => new D(2).pow(x)),
  ':tenx': unary(x => new D(10).pow(x)), 'g:tenx': unary(El.log10), 'h:tenx': unary(El.log2),
  ':yx': binary(El.powYX), 'g:yx': percent, 'h:yx': binary(El.rootYX),
  ':inv': unary(El.recip), 'g:inv': dpercent, 'h:inv': binary(In.mod),
  ':chs': St.chs, 'g:chs': unary(x => x.abs()), 'h:chs': unary(El.sign),
  'f:7': prefix('FIX'), 'f:8': prefix('SCI'), 'f:9': prefix('ENG'),
  'g:7': angle('DEG'), 'g:8': angle('RAD'), 'g:9': angle('GRD'),
  'h:7': prec, 'h:8': () => { finalize(); hooks.copy(fullStr(S.x)); },
  ':div': binary((y, x) => { if (x.isZero()) throw E(0); return y.div(x); }), 'h:div': binary(In.gcd),

  /* row 2 */
  'f:gto': prefix('HYP'), 'g:gto': prefix('AHYP'),
  ':sin': unary(x => Tr.trig('sin', x)), ':cos': unary(x => Tr.trig('cos', x)), ':tan': unary(x => Tr.trig('tan', x)),
  'g:sin': unary(Tr.asin), 'g:cos': unary(Tr.acos), 'g:tan': unary(Tr.atan),
  'h:sin': unary(gamma), 'h:cos': unary(lnGamma), 'h:tan': unary(erf),
  ':eex': St.eex, 'g:eex': pushC(() => PI()), 'h:eex': pushC(() => new D(1).exp()),
  ':mul': binary((y, x) => y.times(x)), 'h:mul': binary(In.lcm),

  /* row 3 */
  'f:gsb': clearSigma,
  ':rdn': St.rollDown, 'g:rdn': St.rollUp,
  ':xy': St.swap, 'f:xy': clearReg, 'g:xy': unary(rnd),
  ':bsp': St.bsp, 'f:bsp': clearPrefix, 'g:bsp': St.clx,
  ':enter': St.enter, 'f:enter': pushC(() => D.random(getP())), 'g:enter': St.lastX,
  'f:1': pair(Tr.rect), 'g:1': pair(Tr.polar),
  'f:2': unary(El.toHMS), 'g:2': unary(El.fromHMS),
  'f:3': unary(x => x.times(PI()).div(180)), 'g:3': unary(x => x.times(180).div(PI())),
  ':sub': binary((y, x) => y.minus(x)),

  /* row 4 */
  ':sto': prefix('STO'), ':rcl': prefix('RCL'),
  'f:sto': unary(El.frac), 'g:sto': unary(x => x.trunc()),
  'f:0': unary(fact), 'g:0': Stat.mean, 'f:dot': Stat.yhat, 'g:dot': Stat.sdev,
  ':sig': Stat.sigma(1), 'g:sig': Stat.sigma(-1), 'f:sig': Stat.linreg,
  ':add': binary((y, x) => y.plus(x)), 'f:add': binary(In.perm), 'g:add': binary(In.comb), 'h:add': binary((y, x) => D.hypot(x, y)),
};

/* Register arithmetic for STO/RCL + − × ÷ */
export const AR = {
  add: (a, b) => a.plus(b), sub: (a, b) => a.minus(b), mul: (a, b) => a.times(b),
  div: (a, b) => { if (b.isZero()) throw E(0); return a.div(b); },
};
export { Tr };
