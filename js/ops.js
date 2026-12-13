// What each key does, by layer: '' (unshifted), 'f', 'g', 'h'.  Entry key = layer + ':' + key id.
// This is the one table later phases extend: import a function, wrap it with unary/binary, add a line.
// Keys that take an argument (STO n, FIX n, LBL A …) are in programming/assembler.js and core/exec.js;
// flow control (GTO, GSB, tests, SOLVE, ∫) is in programming/runner.js.
import { D, E, PI, zero, done, getP, fullStr } from './core/precision.js';
import { S, hooks, setPrecision } from './core/state.js';
import * as St from './core/stack.js';
import * as El from './functions/elementary.js';
import * as Tr from './functions/trig.js';
import * as In from './functions/integer.js';
import * as Stat from './functions/statistics.js';
import { gamma, lnGamma, fact } from './functions/special/gamma.js';
import { erf } from './functions/special/erf.js';
import * as Cx from './functions/complex.js';
import * as Mx from './functions/matrix.js';
import { isCx, CX_FLAG } from './core/state.js';
import { isMat } from './core/matref.js';
import { padOps } from './pad/index.js';
import * as CS from './functions/special/complex-special.js';

const { unary, binary, pushC, finalize } = St;
const angle = a => () => { finalize(); S.ang = a; };

function percent() { finalize(); const x = S.x, y = S.y; const r = done(y.times(x).div(100)); S.last = x; S.x = r; S.lift = true; }
function dpercent() {
  finalize(); const x = S.x, y = S.y; if (y.isZero()) throw E(0);
  const r = done(x.minus(y).times(100).div(y)); S.last = x; S.x = r; S.lift = true;
}
/** →R / →P. Real mode: X and Y hold the pair. Complex mode: X's real and imaginary parts do. */
const pair = f => () => {
  finalize(); const x = S.x, xi = S.xi;
  if (isCx()) { const [a, b] = f(x, xi).map(done); S.x = a; S.xi = b; }
  else { const [a, b] = f(x, S.y).map(done); S.x = a; S.y = b; }
  S.last = x; S.lasti = xi; S.lift = true;
};
/** f I: Y + iX becomes a complex X (stack drops) and complex mode turns on. */
function makeComplex() {
  finalize(); const re = S.y, im = S.x;
  S.last = S.x; S.lasti = S.xi; S.x = re; S.xi = im; St.dropStack(); S.flags[CX_FLAG] = true; S.lift = true;
}
/** Re⇄Im swaps the parts of X and turns complex mode on. */
function reIm() { finalize(); [S.x, S.xi] = [S.xi, S.x]; S.flags[CX_FLAG] = true; S.lift = true; }
const chs = () => { if (!S.entering && isMat(S.x)) { Mx.negate(S.x); S.lift = true; } else St.chs(); };
const cx = f => ({ cx: f });                           // complex version only
/** Complex trig takes radians; inverse trig results are radians too. */
const { C } = Cx;
export const HYP_CX = { sin: Cx.sinh, cos: Cx.cosh, tan: Cx.tanh };
export const AHYP_CX = { sin: Cx.asinh, cos: Cx.acosh, tan: Cx.atanh };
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
  S.data = [];
  S.x = S.y = S.z = S.t = zero(); S.lift = true;
  hooks.msg('Statistics registers R2–R7, the data points and the stack cleared.');
}
function clearReg() { finalize(); S.R = S.R.map(zero); hooks.msg('All storage registers cleared.'); }
export function clearPrefix() { // show the 10-digit mantissa of X
  finalize(); if (isMat(S.x)) return; const d = S.x.abs().toSD(10).toExponential(9).split('e')[0].replace('.', '');
  hooks.temp(' ' + d, 1500);
}

export const OPS = {
  /* row 1 */
  ':sqrt': unary(El.sqrt, cx(Cx.sqrt)), 'g:sqrt': unary(x => x.times(x), cx(Cx.sq)), 'h:sqrt': unary(x => x.cbrt(), cx(z => Cx.root(z, C(3)))),
  ':exp': unary(x => x.exp(), cx(Cx.exp)), 'g:exp': unary(El.ln, cx(Cx.ln)), 'h:exp': unary(x => new D(2).pow(x), cx(z => Cx.pow(C(2), z))),
  ':tenx': unary(x => new D(10).pow(x), cx(z => Cx.pow(C(10), z))), 'g:tenx': unary(El.log10, cx(z => Cx.logb(z, 10))), 'h:tenx': unary(El.log2, cx(z => Cx.logb(z, 2))),
  ':yx': binary(El.powYX, cx(Cx.pow)), 'g:yx': percent, 'h:yx': binary(El.rootYX, cx(Cx.root)),
  ':inv': unary(El.recip, { cx: Cx.recip, mat: Mx.inverse }), 'g:inv': dpercent, 'h:inv': binary(In.mod),
  ':chs': chs, 'g:chs': unary(x => x.abs(), cx(z => C(Cx.abs(z)))), 'h:chs': unary(El.sign),
  'g:7': angle('DEG'), 'g:8': angle('RAD'), 'g:9': angle('GRD'),
  'h:7': prec,
  ':div': binary((y, x) => { if (x.isZero()) throw E(0); return y.div(x); }, { cx: Cx.div, mat: Mx.div }), 'h:div': binary(In.gcd),

  /* row 2 */
  ':sin': unary(x => Tr.trig('sin', x), cx(Cx.sin)), ':cos': unary(x => Tr.trig('cos', x), cx(Cx.cos)), ':tan': unary(x => Tr.trig('tan', x), cx(Cx.tan)),
  'g:sin': unary(Tr.asin, cx(Cx.asin)), 'g:cos': unary(Tr.acos, cx(Cx.acos)), 'g:tan': unary(Tr.atan, cx(Cx.atan)),
  'f:tan': makeComplex,
  'h:sin': unary(gamma, cx(CS.gammaC)), 'h:cos': unary(lnGamma, cx(CS.lnGammaC)), 'h:tan': unary(erf, cx(CS.erfC)),
  ':eex': St.eex, 'g:eex': pushC(() => PI()), 'h:eex': pushC(() => new D(1).exp()),
  ':mul': binary((y, x) => y.times(x), { cx: Cx.mul, mat: Mx.mul }), 'h:mul': binary(In.lcm),

  /* row 3 */
  'f:gsb': clearSigma,
  ':rdn': St.rollDown, 'g:rdn': St.rollUp,
  ':xy': St.swap, 'f:xy': clearReg, 'g:xy': unary(rnd),
  ':bsp': St.bsp, 'g:bsp': St.clx,
  ':enter': St.enter, 'f:enter': pushC(() => D.random(getP())), 'g:enter': St.lastX,
  'f:1': pair(Tr.rect), 'g:1': pair(Tr.polar),
  'f:2': unary(El.toHMS), 'g:2': unary(El.fromHMS),
  'f:3': unary(x => x.times(PI()).div(180)), 'g:3': unary(x => x.times(180).div(PI())),
  ':sub': binary((y, x) => y.minus(x), { cx: Cx.sub, mat: Mx.sub }), 'f:sub': reIm,

  /* row 4 */
  'f:sto': unary(El.frac), 'g:sto': unary(x => x.trunc()),
  'f:0': unary(fact), 'g:0': Stat.mean, 'f:dot': Stat.yhat, 'g:dot': Stat.sdev,
  ':sig': Stat.sigma(1), 'g:sig': Stat.sigma(-1), 'f:sig': Stat.linreg,
  ':add': binary((y, x) => y.plus(x), { cx: Cx.add, mat: Mx.add }), 'f:add': binary(In.perm), 'g:add': binary(In.comb), 'h:add': binary((y, x) => D.hypot(x, y)),
};

Object.assign(OPS, padOps());                          // extension keypad instructions

/* Register arithmetic for STO/RCL + − × ÷ */
export const AR = {
  add: (a, b) => a.plus(b), sub: (a, b) => a.minus(b), mul: (a, b) => a.times(b),
  div: (a, b) => { if (b.isZero()) throw E(0); return a.div(b); },
};
