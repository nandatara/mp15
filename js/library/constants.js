// Constants. Mathematical constants are computed at the working precision; physical constants are
// the CODATA 2018 recommended values (the seven SI defining constants are exact since 2019).
import { D, PI, withPrec } from '../core/precision.js';
import { eulerGamma } from '../functions/special/constants.js';
import { agm } from '../functions/special/elliptic.js';
import { gamma } from '../functions/special/gamma.js';

const one = () => new D(1);
const tiny = () => new D(10).pow(-(D.precision - 2));
/** Sum terms t(k) for k = 0, 1, … until they fall below the working precision. */
function series(t) { let s = new D(0); for (let k = 0; k < 100000; k++) { const v = t(k); s = s.plus(v); if (v.abs().lt(tiny().times(s.abs().plus(1)))) break; } return s; }
/** Newton's method for g(x) = 0 with derivative dg. */
function newton(g, dg, x) { for (let i = 0; i < 200; i++) { const dx = g(x).div(dg(x)); x = x.minus(dx); if (dx.abs().lt(tiny())) break; } return x; }

/** ζ(3) by Apéry's series ζ(3) = (5/2) Σ (−1)ᵏ⁺¹ / (k³ C(2k, k)). */
function apery() {
  let c = new D(2);                                                  // C(2k, k) for k = 1
  return series(k => { const n = k + 1; if (k) c = c.times(2 * (2 * n - 1)).div(n); return new D(n % 2 ? 1 : -1).div(new D(n).pow(3).times(c)); }).times('2.5');
}
/** Catalan's constant G = (π/8) ln(2 + √3) + (3/8) Σ (k!)² / ((2k)! (2k+1)²)  (Ramanujan). */
function catalan() {
  let r = one();                                                     // (k!)²/(2k)!
  const s = series(k => { if (k) r = r.times(k).div(2 * (2 * k - 1)); return r.div(new D(2 * k + 1).pow(2)); });
  return PI().div(8).times(new D(3).sqrt().plus(2).ln()).plus(s.times(3).div(8));
}

/** id → { name, sym, value() (Decimal), about } */
export const MATH_CONSTANTS = {
  pi: { name: 'pi', sym: 'π', value: () => PI(), about: 'circumference / diameter' },
  e: { name: 'e', sym: 'e', value: () => one().exp(), about: 'base of natural logarithms' },
  gamma: { name: 'Euler–Mascheroni', sym: 'γ', value: () => eulerGamma(), about: 'lim (1 + ½ + … + 1/n − ln n)' },
  phi: { name: 'golden ratio', sym: 'φ', value: () => new D(5).sqrt().plus(1).div(2), about: '(1 + √5)/2' },
  sqrt2: { name: 'Pythagoras', sym: '√2', value: () => new D(2).sqrt(), about: '' },
  sqrt3: { name: 'Theodorus', sym: '√3', value: () => new D(3).sqrt(), about: '' },
  ln2: { name: 'ln 2', sym: 'ln 2', value: () => new D(2).ln(), about: '' },
  ln10: { name: 'ln 10', sym: 'ln 10', value: () => new D(10).ln(), about: '' },
  catalan: { name: 'Catalan', sym: 'G', value: catalan, about: '1 − 1/3² + 1/5² − 1/7² + …' },
  apery: { name: 'Apéry', sym: 'ζ(3)', value: apery, about: '1 + 1/2³ + 1/3³ + … (irrational, Apéry 1978)' },
  gauss: { name: 'Gauss', sym: 'g', value: () => one().div(agm(one(), new D(2).sqrt())), about: '1/agm(1, √2)' },
  lemniscate: { name: 'lemniscate', sym: 'ϖ', value: () => PI().div(agm(one(), new D(2).sqrt())), about: 'half the perimeter of the lemniscate r² = cos 2θ' },
  omega: { name: 'omega', sym: 'Ω', value: () => newton(x => x.times(x.exp()).minus(1), x => x.plus(1).times(x.exp()), new D('0.5')), about: 'Ω eᴼ = 1, Lambert W(1)' },
  dottie: { name: 'Dottie number', sym: 'd', value: () => newton(x => D.cos(x).minus(x), x => D.sin(x).neg().minus(1), new D('0.7')), about: 'cos d = d (radians)' },
  plastic: { name: 'plastic number', sym: 'ρ', value: () => newton(x => x.pow(3).minus(x).minus(1), x => x.times(x).times(3).minus(1), new D('1.3')), about: 'real root of x³ = x + 1' },
  gamma14: { name: 'Γ(1/4)', sym: 'Γ(¼)', value: () => gamma(new D('0.25')), about: '' },
  epi: { name: 'Gelfond', sym: 'eᵖ', value: () => PI().exp(), about: 'e^π (transcendental, Gelfond 1934)' },
};

/** CODATA 2018. unc: standard uncertainty in the last digits, or 'exact'. */
export const PHYS_CONSTANTS = {
  c: { name: 'speed of light in vacuum', sym: 'c', v: '299792458', unit: 'm s⁻¹', unc: 'exact' },
  h: { name: 'Planck constant', sym: 'h', v: '6.62607015e-34', unit: 'J Hz⁻¹', unc: 'exact' },
  hbar: { name: 'reduced Planck constant', sym: 'ħ', v: () => new D('6.62607015e-34').div(PI().times(2)), unit: 'J s', unc: 'exact' },
  qe: { name: 'elementary charge', sym: 'e', v: '1.602176634e-19', unit: 'C', unc: 'exact' },
  k: { name: 'Boltzmann constant', sym: 'k', v: '1.380649e-23', unit: 'J K⁻¹', unc: 'exact' },
  NA: { name: 'Avogadro constant', sym: 'N_A', v: '6.02214076e23', unit: 'mol⁻¹', unc: 'exact' },
  R: { name: 'molar gas constant', sym: 'R', v: () => new D('6.02214076e23').times('1.380649e-23'), unit: 'J mol⁻¹ K⁻¹', unc: 'exact' },
  F: { name: 'Faraday constant', sym: 'F', v: () => new D('6.02214076e23').times('1.602176634e-19'), unit: 'C mol⁻¹', unc: 'exact' },
  sigma: { name: 'Stefan–Boltzmann constant', sym: 'σ', v: () => PI().pow(5).times(2).times(new D('1.380649e-23').pow(4)).div(new D(15).times(new D('6.62607015e-34').pow(3)).times(new D(299792458).pow(2))), unit: 'W m⁻² K⁻⁴', unc: 'exact' },
  G: { name: 'Newtonian constant of gravitation', sym: 'G', v: '6.67430e-11', unit: 'm³ kg⁻¹ s⁻²', unc: '(15)' },
  gn: { name: 'standard acceleration of gravity', sym: 'g_n', v: '9.80665', unit: 'm s⁻²', unc: 'exact' },
  me: { name: 'electron mass', sym: 'm_e', v: '9.1093837015e-31', unit: 'kg', unc: '(28)' },
  mp: { name: 'proton mass', sym: 'm_p', v: '1.67262192369e-27', unit: 'kg', unc: '(51)' },
  mn: { name: 'neutron mass', sym: 'm_n', v: '1.67492749804e-27', unit: 'kg', unc: '(95)' },
  u: { name: 'atomic mass constant', sym: 'm_u', v: '1.66053906660e-27', unit: 'kg', unc: '(50)' },
  alpha: { name: 'fine-structure constant', sym: 'α', v: '7.2973525693e-3', unit: '', unc: '(11)' },
  Rinf: { name: 'Rydberg constant', sym: 'R∞', v: '10973731.568160', unit: 'm⁻¹', unc: '(21)' },
  a0: { name: 'Bohr radius', sym: 'a₀', v: '5.29177210903e-11', unit: 'm', unc: '(80)' },
  mu0: { name: 'vacuum magnetic permeability', sym: 'μ₀', v: '1.25663706212e-6', unit: 'N A⁻²', unc: '(19)' },
  eps0: { name: 'vacuum electric permittivity', sym: 'ε₀', v: '8.8541878128e-12', unit: 'F m⁻¹', unc: '(13)' },
  eV: { name: 'electron volt', sym: 'eV', v: '1.602176634e-19', unit: 'J', unc: 'exact' },
};
/** Value of a physical constant as a Decimal. */
export const physValue = c => (typeof c.v === 'function' ? c.v() : new D(c.v));
export { withPrec };
