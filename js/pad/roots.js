// The Roots pad: root finders from the classic texts, side by side.
// Scalar methods are followed by a program label (f at that label) and return: X = root, Y = iterations,
// Z = function evaluations. Systems: f₁ … fₙ at consecutive labels; the method puts x₁ … xₙ in R.1 … R.n
// (and x₁ in X) before each call; the initial guess is an n×1 matrix. Polynomials: an ascending
// coefficient vector c₀ … cₙ (as LSQ makes); all roots go to RESULT as an n×2 table (re, im).
import { D, E, done, zero } from '../core/precision.js';
import { S, isCx } from '../core/state.js';
import { finalize } from '../core/stack.js';
import { isMat } from '../core/matref.js';
import { callFn, callFnC, nextLabel } from '../programming/runner.js';
import * as Cx from '../functions/complex.js';
import { rows, store, column } from '../linalg/base.js';
import * as Rf from '../numerics/rootfinding.js';
import * as Pr from '../numerics/polyroots.js';

const num = v => { if (isMat(v)) throw E(1); return v; };
/** Replace k stack arguments with results (first in X); restore the stack if the method fails. */
function give(k, body) {
  return ins => {
    finalize();
    const snap = [S.x, S.y, S.z, S.t], snapI = [S.xi, S.yi, S.zi, S.ti], lift = S.lift;
    let out;
    try { out = body(snap.slice(0, k).reverse(), snapI.slice(0, k).reverse(), ins); }
    catch (e) { [S.x, S.y, S.z, S.t] = snap; [S.xi, S.yi, S.zi, S.ti] = snapI; S.lift = lift; throw e; }
    const rest = snap.slice(k), restI = snapI.slice(k);
    const st = [...out.map(v => (isMat(v) || v.re ? v : done(v))), ...rest];
    const stI = [...out.map(v => (v && v.re ? done(v.im) : zero())), ...restI];
    while (st.length < 4) { st.push(st[st.length - 1]); stI.push(stI[stI.length - 1]); }
    S.last = snap[0]; S.lasti = snapI[0];
    [S.x, S.y, S.z, S.t] = st.slice(0, 4).map(v => (v && v.re ? done(v.re) : v));
    [S.xi, S.yi, S.zi, S.ti] = stI.slice(0, 4); S.lift = true;
  };
}
/** f from the label after the key, counting evaluations. */
const counted = lab => { const c = { n: 0 }; c.f = x => { c.n++; return callFn(lab, x); }; return c; };
const scalar = (k, method) => give(k, (a, _ai, ins) => {
  const c = counted(ins.a.lab), r = method(c.f, ...a.map(num));
  return [r.root, r.iterations, c.n];
});
const L = 'label';

/** Müller: complex points in complex mode, real points otherwise. */
const mullerKey = give(3, (a, ai, ins) => {
  const lab = ins.a.lab, c = { n: 0 }, cx = isCx();
  const f = z => {
    c.n++;
    if (cx) return callFnC(lab, z);
    if (!z.im.isZero()) throw E(8);                            // left the real line: switch on complex mode
    return Cx.C(callFn(lab, z.re));
  };
  const pts = a.map((v, i) => Cx.C(num(v), cx ? ai[i] : 0));
  const r = Rf.muller(f, ...pts);
  return [cx ? r.root : r.root.re, r.iterations, c.n];
});
/** Systems: f₁…fₙ at consecutive labels, x in R.1…R.n. */
const systemKey = method => give(1, ([g], _ai, ins) => {
  if (!isMat(g)) throw E(1);
  const x0 = rows(g).map(r => r[0]), n = x0.length;
  if (n < 1 || n > 9) throw E(11);
  const labs = Array.from({ length: n }, (_, i) => nextLabel(ins.a.lab, i));
  const F = x => { x.forEach((v, j) => { S.R[11 + j] = done(v); }); return labs.map(l => callFn(l, x[0])); };
  const r = method(F, x0);
  return [store(column(r.x))[0], r.iterations];
});
/** Polynomials: coefficient vector → roots table. */
const polyKey = method => give(1, ([cv]) => {
  if (!isMat(cv)) throw E(1);
  const r = method(rows(cv).flat());
  return [store(r.roots)[0], r.iterations];
});

export const ROOTS = {
  id: 'rt', code: 56, title: 'Roots',
  groups: [
    { name: 'Bracketing: a, b (then a label) → root, iterations, evaluations', keys: [
      { id: 'rf', label: 'REG FALSI', hint: 'classical false position', arg: L, op: scalar(2, (f, a, b) => Rf.falsePosition(f, a, b, 'plain')) },
      { id: 'ill', label: 'ILLINOIS', hint: 'halve the stale end (1971)', arg: L, op: scalar(2, (f, a, b) => Rf.falsePosition(f, a, b, 'illinois')) },
      { id: 'peg', label: 'PEGASUS', hint: 'Dowell–Jarratt (1972)', arg: L, op: scalar(2, (f, a, b) => Rf.falsePosition(f, a, b, 'pegasus')) },
      { id: 'ab', label: 'AND-BJÖRCK', hint: 'Anderson–Björck (1973)', arg: L, op: scalar(2, (f, a, b) => Rf.falsePosition(f, a, b, 'ab')) },
      { id: 'rid', label: 'RIDDERS', hint: 'exponential fit (1979)', arg: L, op: scalar(2, Rf.ridders) },
      { id: 'dek', label: 'DEKKER', hint: 'secant + bisection (1969)', arg: L, op: scalar(2, Rf.dekker) },
      { id: 'brent', label: 'BRENT', hint: 'zeroin (1973)', arg: L, op: scalar(2, Rf.brent) },
    ] },
    { name: 'Open methods (then a label)', keys: [
      { id: 'newt', label: 'NEWTON', hint: 'x₀ → quadratic', arg: L, op: scalar(1, Rf.newton) },
      { id: 'sec', label: 'SECANT', hint: 'x₀, x₁ → order 1.618', arg: L, op: scalar(2, Rf.secant) },
      { id: 'stef', label: 'STEFFENSEN', hint: 'x₀ → quadratic, no f′', arg: L, op: scalar(1, Rf.steffensen) },
      { id: 'hal', label: 'HALLEY', hint: 'x₀ → cubic', arg: L, op: scalar(1, Rf.halley) },
      { id: 'mul', label: 'MÜLLER', hint: 'x₀, x₁, x₂ → complex in C mode', arg: L, op: mullerKey },
    ] },
    { name: 'Polynomials: coefficients c₀…cₙ → all roots (RESULT, n×2), iterations', keys: [
      { id: 'lag', label: 'LAGUERRE', hint: 'deflate + polish', op: polyKey(Pr.laguerreRoots) },
      { id: 'bair', label: 'BAIRSTOW', hint: 'real quadratic factors', op: polyKey(Pr.bairstowRoots) },
      { id: 'dk', label: 'DURAND-K', hint: 'Weierstrass, all at once', op: polyKey(Pr.durandKerner) },
      { id: 'comp', label: 'COMPANION', hint: 'eigenvalues, Francis QR', op: polyKey(Pr.companionRoots) },
    ] },
    { name: 'Systems: x₀ (n×1), then the label of f₁ (f₂, f₃ … follow; x in R.1…R.n)', keys: [
      { id: 'nsys', label: 'NEWTON SYS', hint: 'x₀ → x (RESULT), iterations', arg: L, op: systemKey(Rf.newtonSystem) },
      { id: 'broy', label: 'BROYDEN', hint: 'x₀ → x (RESULT), iterations', arg: L, op: systemKey(Rf.broyden) },
    ] },
  ],
};
