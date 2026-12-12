// The Statistics pad. Each key: id, label (on the key), hint (stack in → out), and op (what it does).
// Arguments come from the stack like the 15C's: the last argument is in X.
import { S, hooks } from '../core/state.js';
import { unary, binary, ternary, push, push2, finalize } from '../core/stack.js';
import { done, zero } from '../core/precision.js';
import * as Ds from '../functions/distributions.js';
import * as Rg from '../functions/regression.js';

/** Replace X (an input such as a level or μ₀) with `low`, then push `high`: X = high, Y = low. */
const replace2 = (high, low) => { S.last = S.x; S.x = done(low); S.xi = zero(); S.lift = true; push(done(high)); };
const setFit = name => () => { finalize(); S.fit = name; hooks.msg(`Curve fit: <b>${name}</b>.`); };

export const STATS = {
  id: 'stat', code: 51, title: 'Statistics',
  groups: [
    { name: 'Normal', keys: [
      { id: 'ncdf', label: 'Φ(x)', hint: 'x → P(Z ≤ x)', op: unary(Ds.normCdf) },
      { id: 'nup', label: 'Q(x)', hint: 'x → P(Z > x)', op: unary(Ds.normUpper) },
      { id: 'ninv', label: 'Φ⁻¹', hint: 'p → z', op: unary(Ds.normInv) },
      { id: 'npdf', label: 'φ(x)', hint: 'x → density', op: unary(Ds.normPdf) },
    ] },
    { name: 'Student t', keys: [
      { id: 'tcdf', label: 't CDF', hint: 'ν, t → P(T ≤ t)', op: binary((nu, t) => Ds.tCdf(t, nu)) },
      { id: 'tinv', label: 't⁻¹', hint: 'ν, p → t', op: binary((nu, p) => Ds.tInv(p, nu)) },
      { id: 'tpdf', label: 't PDF', hint: 'ν, t → density', op: binary((nu, t) => Ds.tPdf(t, nu)) },
    ] },
    { name: 'Chi-square', keys: [
      { id: 'ccdf', label: 'χ² CDF', hint: 'k, x → P(χ² ≤ x)', op: binary((k, x) => Ds.chiCdf(x, k)) },
      { id: 'cinv', label: 'χ²⁻¹', hint: 'k, p → x', op: binary((k, p) => Ds.chiInv(p, k)) },
      { id: 'cpdf', label: 'χ² PDF', hint: 'k, x → density', op: binary((k, x) => Ds.chiPdf(x, k)) },
    ] },
    { name: 'F', keys: [
      { id: 'fcdf', label: 'F CDF', hint: 'd₁, d₂, x → P(F ≤ x)', op: ternary((d1, d2, x) => Ds.fCdf(x, d1, d2)) },
      { id: 'finv', label: 'F⁻¹', hint: 'd₁, d₂, p → x', op: ternary((d1, d2, p) => Ds.fInv(p, d1, d2)) },
      { id: 'fpdf', label: 'F PDF', hint: 'd₁, d₂, x → density', op: ternary((d1, d2, x) => Ds.fPdf(x, d1, d2)) },
    ] },
    { name: 'Binomial', keys: [
      { id: 'bpmf', label: 'BIN P', hint: 'n, p, k → P(X = k)', op: ternary((n, p, k) => Ds.binomPmf(k, n, p)) },
      { id: 'bcdf', label: 'BIN ≤', hint: 'n, p, k → P(X ≤ k)', op: ternary((n, p, k) => Ds.binomCdf(k, n, p)) },
    ] },
    { name: 'Poisson', keys: [
      { id: 'ppmf', label: 'POI P', hint: 'λ, k → P(X = k)', op: binary((lam, k) => Ds.poisPmf(k, lam)) },
      { id: 'pcdf', label: 'POI ≤', hint: 'λ, k → P(X ≤ k)', op: binary((lam, k) => Ds.poisCdf(k, lam)) },
    ] },
    { name: 'Inference (Σ+ data)', keys: [
      { id: 'tci', label: 't CI', hint: 'level → upper, lower', op: () => { finalize(); const [u, l] = Rg.tCI(S.x); replace2(u, l); } },
      { id: 'ttest', label: 't TEST', hint: 'μ₀ → p, t', op: () => { finalize(); const [p, t] = Rg.tTest(S.x); replace2(p, t); } },
    ] },
    { name: 'Describe (Σ+ data)', keys: [
      { id: 'med', label: 'MEDIAN', hint: '→ x̃, ỹ', op: () => { finalize(); const [mx, my] = Rg.medians(); push2(mx, my); } },
      { id: 'psd', label: 'σ', hint: '→ σx, σy (population)', op: () => { finalize(); const [a, b] = Rg.popSd(); push2(a, b); } },
    ] },
    { name: 'Curve fit (Σ+ data)', keys: [
      { id: 'lin', label: 'LIN', hint: 'y = a + bx', op: setFit('LIN') },
      { id: 'exp', label: 'EXP', hint: 'y = a·e^(bx)', op: setFit('EXP') },
      { id: 'log', label: 'LOG', hint: 'y = a + b·ln x', op: setFit('LOG') },
      { id: 'pwr', label: 'PWR', hint: 'y = a·x^b', op: setFit('PWR') },
      { id: 'best', label: 'BEST', hint: 'pick largest |r|', op: () => { finalize(); S.fit = Rg.bestModel(); hooks.msg(`Best curve fit: <b>${S.fit}</b>.`); } },
      { id: 'ab', label: 'a, b', hint: '→ a, b', op: () => { finalize(); const { a, b } = Rg.fit(); push2(a, b); } },
      { id: 'yhat', label: 'ŷ', hint: 'x → ŷ', op: unary(Rg.estimateY) },
      { id: 'xhat', label: 'x̂', hint: 'y → x̂', op: unary(Rg.estimateX) },
      { id: 'r', label: 'r', hint: '→ correlation', op: () => { finalize(); push(done(Rg.fit().r)); } },
    ] },
  ],
};
