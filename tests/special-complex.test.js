// Phase 3b tests: special functions of a complex argument. A complex X is keyed as  re ENTER im f I
// (f I = 'f tan'). Bessel order ν goes in Y first:  ν ENTER re ENTER im f I  then the key.
// 16-digit references: SciPy, and an independent Euler–Maclaurin sum for ζ. Full precision: exact identities.
import test from 'node:test';
// Each test has a 2-minute limit, so a slow test fails with its name instead of hanging the run.
import assert from 'node:assert/strict';
import { S, resetAll, isCx } from '../js/core/state.js';
import { keys } from '../js/core/dispatch.js';
import { fullStr, D } from '../js/core/precision.js';

const num = n => String(n).replace('-', '').split('').map(c => (c === '.' ? 'dot' : c)).join(' ') + (String(n).startsWith('-') ? ' chs' : '');
const run = seq => keys(seq.replace(/@(\w+)/g, (_, id) => 'p:spec.' + id).replace(/#(-?[\d.]+)/g, (_, n) => num(n)));
const cplx = (re, im) => `#${re} enter #${im} f tan`;
/** Check X = re + i·im against a reference, relative to |reference|. */
function nearC(re, im, tol = 1e-12) {
  assert.equal(S.error, null, `Error ${S.error}`);
  const gr = Number(fullStr(S.x)), gi = Number(fullStr(S.xi)), m = Math.hypot(re, im);
  assert.ok(Math.hypot(gr - re, gi - im) <= tol * m, `${fullStr(S.x)} + ${fullStr(S.xi)}i ≠ ${re} + ${im}i`);
}
const L = { timeout: 120000 };

test('Γ, ln Γ and ψ of complex arguments', L, () => {
  resetAll(); run(`${cplx(1, 2)} @gam`); nearC(0.1519040026700362, 0.019804880161854988);
  resetAll(); run(`${cplx(-1.5, 0.5)} @gam`); nearC(0.9379166627878845, 0.34920566814780524);
  resetAll(); run(`${cplx(0, 1)} h sin`); nearC(-0.15494982830181092, -0.4980156681183575);       // h-layer Γ
  resetAll(); run(`${cplx(3, -4)} @lgam`); nearC(-1.7566267846037809, -4.7426644380346605);
  resetAll(); run(`${cplx(-2.5, 1)} @lgam`); nearC(-2.3441906524655938, -8.304127986657925);       // principal branch
  resetAll(); run(`${cplx(0.5, 20)} @lgam`); nearC(-30.496988002693257, 39.91672910847333);
  resetAll(); run(`${cplx(1, 1)} @psi`); nearC(0.09465032062247702, 1.0766740474685812);
  resetAll(); run(`${cplx(-2.5, 0.5)} @psi`); nearC(1.1165080219699068, 2.7175825969005913);
});

test('erf and erfc of complex arguments', L, () => {
  resetAll(); run(`${cplx(1, 1)} @erf`); nearC(1.3161512816979477, 0.19045346923783463);
  resetAll(); run(`${cplx(2, -1)} @erfc`); nearC(-0.00360634272565175, -0.011259006028815024);
  resetAll(); run(`${cplx(9, 0.5)} @erfc`); nearC(-4.945328428013696e-37, -1.9177759463678282e-37, 1e-10);   // continued fraction
  resetAll(); run(`${cplx(-0.5, 2)} @erf`); nearC(-13.839985667741283, -1.0429925008314214);
});

test('ζ of complex arguments', L, () => {
  resetAll(); run(`${cplx(2, 3)} @zeta`); nearC(0.7980219851462759, -0.1137443080529385, 1e-11);
  resetAll(); run(`${cplx(0.5, 10)} @zeta`); nearC(1.544895220296754, -0.11533646527127041, 1e-11);
  resetAll(); run(`${cplx(0.25, -2)} @zeta`); nearC(0.37249771441477575, 0.2744999897857697, 1e-11);
  resetAll(); run(`${cplx(-1.5, 2)} @zeta`); nearC(0.12424726557777496, -0.015707749528273352, 1e-10);   // functional equation
});

test('Bessel functions of complex argument', L, () => {
  resetAll(); run(`#0 enter ${cplx(1, 2)} @bj`); nearC(1.5862594502023712, -1.391602452327336);
  resetAll(); run(`#1.5 enter ${cplx(3, -1)} @bj`); nearC(0.6392499139186442, 0.1969028063415076);
  resetAll(); run(`#1 enter ${cplx(100, 10)} @bj`); nearC(-835.0063942214229, 265.6205757007115, 1e-11);      // Hankel
  resetAll(); run(`#1 enter ${cplx(2, 1)} @by`); nearC(-0.016315437820472567, 0.5994068417668537);
  resetAll(); run(`#0.5 enter ${cplx(1, 1)} @by`); nearC(-0.26289463856490675, 0.8270501820405628);
  resetAll(); run(`#0.5 enter ${cplx(1, 1)} @bi`); nearC(0.7269806459635555, 0.6418384753379867);
  resetAll(); run(`#2 enter ${cplx(3, -2)} @bi`); nearC(-1.2576745919705106, -2.3187713685056828);
  resetAll(); run(`#0 enter ${cplx(1, 1)} @bk`); nearC(0.08019772694651779, -0.35727745928533017);
  resetAll(); run(`#1.3 enter ${cplx(2, -1)} @bk`); nearC(0.03403243857645552, 0.14163526374076754);
  resetAll(); run(`#2 enter ${cplx(90, 5)} @bk`); nearC(3.436937320524265e-41, 1.0494109636779978e-40, 1e-11); // Hankel
});

test('AUTO C: Y₀(−1) gives the complex value', L, () => {
  resetAll(); run('h 9 #0 enter #-1 @by');
  assert.equal(isCx(), true); nearC(0.088256964215677, 1.5303953731159328);   // Y₀(1) + 2i·J₀(1)
});

/* ---------- full precision (50 digits): exact identities ---------- */
const val = seq => { resetAll(); run(seq); assert.equal(S.error, null); return S; };
const same = (a, b, n) => assert.equal(fullStr(a).slice(0, n), fullStr(b).slice(0, n), `${fullStr(a)} vs ${fullStr(b)}`);

test('|Γ(i)|² = π/sinh π and |Γ(½+i)|² = π/cosh π to 45 digits', L, () => {
  const a = val(`${cplx(0, 1)} @gam g chs g sqrt`).x;                     // ABS, then x²
  const b = val('g eex g eex f gto sin div').x;                            // π / sinh π
  same(a, b, 45);
  const c = val(`${cplx(0.5, 1)} @gam g chs g sqrt`).x;
  const d = val('g eex g eex f gto cos div').x;                            // π / cosh π
  same(c, d, 45);
});

test('Im ψ(i) = ½ + (π/2)·coth π to 45 digits', L, () => {
  const a = val(`${cplx(0, 1)} @psi`).xi;
  const b = val('g eex f gto cos g eex f gto sin div g eex mul #2 div #0.5 add').x;
  same(a, b, 45);
});

test('erf(i) = i·erfi(1) and J₀(i) = I₀(1) to 45 digits', L, () => {
  const s = val(`${cplx(0, 1)} @erf`);
  assert.ok(new D(fullStr(s.x)).abs().lt('1e-48'));
  assert.equal(fullStr(s.xi).slice(0, 46), '1.65042575879754287602533772956136244389567987');
  const j = val(`#0 enter ${cplx(0, 1)} @bj`).x;
  const i0 = val('#0 enter #1 @bi').x;
  same(j, i0, 45);
});

test('ζ vanishes at the first Riemann zero ½ + 14.1347…i (|ζ| < 10⁻⁴⁵)', L, () => {
  const t = '14.134725141734693790457251983562470270784257115699';     // 50 significant digits
  const s = val(`${cplx(0.5, t)} @zeta`);
  const m = new D(fullStr(s.x)).abs().plus(new D(fullStr(s.xi)).abs());
  assert.ok(m.lt('1e-45'), `|ζ| ≈ ${fullStr(m)}`);
});
