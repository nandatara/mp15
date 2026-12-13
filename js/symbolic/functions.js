// The functions the symbolic engine knows: arity, numeric value, keystrokes for compiled programs,
// LaTeX, and symmetry (odd: f(−x) = −f(x); even: f(−x) = f(x)). Trig functions take radians.
import { D, E } from '../core/precision.js';
import * as El from '../functions/elementary.js';
import { gamma, lnGamma, digamma, betaFn } from '../functions/special/gamma.js';
import { erf } from '../functions/special/erf.js';
import { erfc, E1, Ei, Si, Ci } from '../functions/special/expint.js';
import { zeta } from '../functions/special/zeta.js';
import { besselJ, besselY, besselI, besselK, airy } from '../functions/special/bessel.js';
import { ellipK, ellipE } from '../functions/special/elliptic.js';
import { legendreP, chebyshevT, hermiteH, laguerreL } from '../functions/special/orthopoly.js';

const unit = x => { if (x.abs().gt(1)) throw E(0); return x; };
const op = (s, n = 1) => ({ n, keys: s });
const pad = (id, n = 1) => ({ n, keys: 'p:spec.' + id });
const name = s => `\\operatorname{${s}}`;
const int = v => v.trunc().toNumber();

/** name → { n: arity, ev(...Decimal), keys, tex, odd?, even? } */
export const FN = {
  sin: { ...op('sin'), ev: x => D.sin(x), tex: '\\sin', odd: true },
  cos: { ...op('cos'), ev: x => D.cos(x), tex: '\\cos', even: true },
  tan: { ...op('tan'), ev: x => D.tan(x), tex: '\\tan', odd: true },
  asin: { ...op('g sin'), ev: x => D.asin(unit(x)), tex: '\\arcsin', odd: true },
  acos: { ...op('g cos'), ev: x => D.acos(unit(x)), tex: '\\arccos' },
  atan: { ...op('g tan'), ev: x => D.atan(x), tex: '\\arctan', odd: true },
  sinh: { ...op('f gto sin'), ev: x => D.sinh(x), tex: '\\sinh', odd: true },
  cosh: { ...op('f gto cos'), ev: x => D.cosh(x), tex: '\\cosh', even: true },
  tanh: { ...op('f gto tan'), ev: x => D.tanh(x), tex: '\\tanh', odd: true },
  asinh: { ...op('g gto sin'), ev: x => D.asinh(x), tex: '\\operatorname{arsinh}', odd: true },
  acosh: { ...op('g gto cos'), ev: x => { if (x.lt(1)) throw E(0); return D.acosh(x); }, tex: '\\operatorname{arcosh}' },
  atanh: { ...op('g gto tan'), ev: x => { if (x.abs().gte(1)) throw E(0); return D.atanh(x); }, tex: '\\operatorname{artanh}', odd: true },
  ln: { ...op('g exp'), ev: El.ln, tex: '\\ln' },
  log: { ...op('g tenx'), ev: El.log10, tex: '\\log_{10}' },
  log2: { ...op('h tenx'), ev: El.log2, tex: '\\log_{2}' },
  abs: { ...op('g chs'), ev: x => x.abs(), tex: null, even: true },
  sign: { ...op('h chs'), ev: El.sign, tex: '\\operatorname{sgn}', odd: true },
  gamma: { ...op('h sin'), ev: gamma, tex: '\\Gamma' },
  lngamma: { ...op('h cos'), ev: lnGamma, tex: '\\ln\\Gamma' },
  psi: { ...pad('psi'), ev: digamma, tex: '\\psi' },
  erf: { ...op('h tan'), ev: erf, tex: name('erf'), odd: true },
  erfc: { ...pad('erfc'), ev: erfc, tex: name('erfc') },
  e1: { ...pad('e1'), ev: E1, tex: 'E_1' },
  ei: { ...pad('ei'), ev: Ei, tex: name('Ei') },
  si: { ...pad('si'), ev: Si, tex: name('Si'), odd: true },
  ci: { ...pad('ci'), ev: Ci, tex: name('Ci') },
  zeta: { ...pad('zeta'), ev: zeta, tex: '\\zeta' },
  ai: { ...pad('ai'), ev: x => airy(x, 'Ai'), tex: name('Ai') },
  bi: { ...pad('bia'), ev: x => airy(x, 'Bi'), tex: name('Bi') },
  ellipk: { ...pad('ek'), ev: ellipK, tex: 'K' },
  ellipe: { ...pad('ee'), ev: ellipE, tex: 'E' },
  beta: { ...pad('beta', 2), ev: betaFn, tex: '\\mathrm{B}' },
  besselj: { ...pad('bj', 2), ev: besselJ, tex: 'J', sub: true },
  bessely: { ...pad('by', 2), ev: besselY, tex: 'Y', sub: true },
  besseli: { ...pad('bi', 2), ev: besselI, tex: 'I', sub: true },
  besselk: { ...pad('bk', 2), ev: besselK, tex: 'K', sub: true },
  legendrep: { ...pad('pn', 2), ev: (n, x) => legendreP(int(n), x), tex: 'P', sub: true },
  chebyshevt: { ...pad('tn', 2), ev: (n, x) => chebyshevT(int(n), x), tex: 'T', sub: true },
  hermiteh: { ...pad('hn', 2), ev: (n, x) => hermiteH(int(n), x), tex: 'H', sub: true },
  laguerrel: { ...pad('ln', 2), ev: (n, x) => laguerreL(int(n), x), tex: 'L', sub: true },
};
/** Other spellings accepted by the parser. exp, sqrt and cbrt become powers. */
export const ALIAS = {
  arcsin: 'asin', arccos: 'acos', arctan: 'atan', arsinh: 'asinh', arcosh: 'acosh', artanh: 'atanh',
  arcsinh: 'asinh', arccosh: 'acosh', arctanh: 'atanh', log10: 'log', lgamma: 'lngamma', loggamma: 'lngamma',
  digamma: 'psi', sgn: 'sign',
};
