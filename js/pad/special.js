// The Special functions pad: functions of mathematical physics from Abramowitz & Stegun, at working precision.
// Arguments come from the stack, with the last one in X; e.g. for Jν put ν in Y and x in X.
import { finalize, unary, binary, ternary, quaternary, push } from '../core/stack.js';
import { done } from '../core/precision.js';
import { gamma, lnGamma, digamma, betaFn } from '../functions/special/gamma.js';
import { gammaP, gammaQ, betaI } from '../functions/special/incomplete.js';
import { eulerGamma } from '../functions/special/constants.js';
import { erf } from '../functions/special/erf.js';
import { E1, Ei, Si, Ci, erfc, fresnel } from '../functions/special/expint.js';
import { besselJ, besselY, besselI, besselK, sphJ, sphY, airy } from '../functions/special/bessel.js';
import { agm, ellipK, ellipE } from '../functions/special/elliptic.js';
import { legendreP, chebyshevT, hermiteH, laguerreL, assocLegendre } from '../functions/special/orthopoly.js';
import { besselZero } from '../numerics/series.js';
import { zeta, bernoulli, eulerNum } from '../functions/special/zeta.js';
import { hyp2f1, hyp1f1 } from '../functions/special/hypergeometric.js';
import * as CS from '../functions/special/complex-special.js';

const b = f => binary(f);
export const SPECIAL = {
  id: 'spec', code: 53, title: 'Special functions',
  groups: [
    { name: 'Gamma family (A&S 6)', keys: [
      { id: 'gam', label: 'Γ(x)', hint: 'x → Γ(x)', op: unary(gamma, { cx: CS.gammaC }) },
      { id: 'lgam', label: 'ln Γ', hint: 'x → ln|Γ(x)|', op: unary(lnGamma, { cx: CS.lnGammaC }) },
      { id: 'psi', label: 'ψ(x)', hint: 'x → digamma', op: unary(digamma, { cx: CS.digammaC }) },
      { id: 'beta', label: 'B(a,b)', hint: 'a, b → beta', op: b(betaFn) },
      { id: 'gp', label: 'P(a,x)', hint: 'a, x → γ(a,x)/Γ(a)', op: b((a, x) => gammaP(a, x)) },
      { id: 'gq', label: 'Q(a,x)', hint: 'a, x → Γ(a,x)/Γ(a)', op: b((a, x) => gammaQ(a, x)) },
      { id: 'ib', label: 'Iₓ(a,b)', hint: 'a, b, x → incomplete beta', op: ternary((a, bb, x) => betaI(x, a, bb)) },
    ] },
    { name: 'Exponential & trig integrals (A&S 5)', keys: [
      { id: 'e1', label: 'E₁(x)', hint: 'x > 0 → E₁', op: unary(E1) },
      { id: 'ei', label: 'Ei(x)', hint: 'x → Ei', op: unary(Ei) },
      { id: 'si', label: 'Si(x)', hint: 'x → sine integral', op: unary(Si) },
      { id: 'ci', label: 'Ci(x)', hint: 'x > 0 → cosine integral', op: unary(Ci) },
      { id: 'egam', label: 'γ', hint: '→ Euler\'s constant', op: () => { finalize(); push(done(eulerGamma())); } },
    ] },
    { name: 'Error functions (A&S 7)', keys: [
      { id: 'erf', label: 'erf', hint: 'x → erf x', op: unary(erf, { cx: CS.erfC }) },
      { id: 'erfc', label: 'erfc', hint: 'x → 1 − erf x', op: unary(erfc, { cx: CS.erfcC }) },
      { id: 'fs', label: 'S(x)', hint: 'x → Fresnel sine', op: unary(x => fresnel(x, 'S')) },
      { id: 'fc', label: 'C(x)', hint: 'x → Fresnel cosine', op: unary(x => fresnel(x, 'C')) },
    ] },
    { name: 'Bessel (A&S 9–10)', keys: [
      { id: 'bj', label: 'Jν(x)', hint: 'ν, x → J', op: binary(besselJ, { cx: CS.besselJC }) },
      { id: 'by', label: 'Yν(x)', hint: 'ν, x → Y', op: binary(besselY, { cx: CS.besselYC }) },
      { id: 'bi', label: 'Iν(x)', hint: 'ν, x → I', op: binary(besselI, { cx: CS.besselIC }) },
      { id: 'bk', label: 'Kν(x)', hint: 'ν, x → K', op: binary(besselK, { cx: CS.besselKC }) },
      { id: 'sj', label: 'jₙ(x)', hint: 'n, x → spherical j', op: b(sphJ) },
      { id: 'sy', label: 'yₙ(x)', hint: 'n, x → spherical y', op: b(sphY) },
    ] },
    { name: 'Airy (A&S 10.4)', keys: [
      { id: 'ai', label: 'Ai(x)', hint: 'x → Ai', op: unary(x => airy(x, 'Ai')) },
      { id: 'bia', label: 'Bi(x)', hint: 'x → Bi', op: unary(x => airy(x, 'Bi')) },
    ] },
    { name: 'Elliptic (A&S 17)', keys: [
      { id: 'ek', label: 'K(m)', hint: 'm = k² → K', op: unary(ellipK) },
      { id: 'ee', label: 'E(m)', hint: 'm = k² → E', op: unary(ellipE) },
      { id: 'agm', label: 'AGM', hint: 'a, b → AGM', op: b(agm) },
    ] },
    { name: 'Orthogonal polynomials (A&S 22)', keys: [
      { id: 'pn', label: 'Pₙ(x)', hint: 'n, x → Legendre', op: b(legendreP) },
      { id: 'tn', label: 'Tₙ(x)', hint: 'n, x → Chebyshev', op: b(chebyshevT) },
      { id: 'hn', label: 'Hₙ(x)', hint: 'n, x → Hermite', op: b(hermiteH) },
      { id: 'ln', label: 'Lₙ(x)', hint: 'n, x → Laguerre', op: b(laguerreL) },
    ] },
    { name: 'Zeta & numbers (A&S 23)', keys: [
      { id: 'zeta', label: 'ζ(s)', hint: 's → Riemann zeta', op: unary(zeta, { cx: CS.zetaC }) },
      { id: 'bern', label: 'Bₙ', hint: 'n → Bernoulli number', op: unary(bernoulli) },
      { id: 'eul', label: 'Eₙ', hint: 'n → Euler number', op: unary(eulerNum) },
    ] },
    { name: 'Hypergeometric (A&S 13, 15)', keys: [
      { id: 'f21', label: '₂F₁', hint: 'a, b, c, x (T, Z, Y, X)', op: quaternary(hyp2f1) },
      { id: 'f11', label: '₁F₁', hint: 'a, b, x → Kummer M', op: ternary(hyp1f1) },
    ] },
    { name: 'Bessel zeros & associated Legendre (A&S 9.5, 8.6)', keys: [
      { id: 'jz', label: 'jν,k', hint: 'ν, k → k-th zero of Jν', op: b((nu, k) => besselZero(nu, k)) },
      { id: 'jdz', label: 'j′ν,k', hint: 'ν, k → k-th zero of J′ν', op: b((nu, k) => besselZero(nu, k, true)) },
      { id: 'plm', label: 'Pₗᵐ(x)', hint: 'l, m, x → associated Legendre', op: ternary(assocLegendre) },
    ] },
  ],
};
