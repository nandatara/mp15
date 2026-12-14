// The Symbolic tab: a text line for expressions, typeset results, and links to the calculator
// (evaluate on the stack values, or compile to a program label for SOLVE, ∫ and the other tabs).
// Typesetting uses KaTeX from the CDN when it loads, and plain text otherwise.
import { S } from '../core/state.js';
import { D, done, fullStr, getP } from '../core/precision.js';
const getPd = () => getP();
import { finalize, push } from '../core/stack.js';
import { isMat } from '../core/matref.js';
import { parse } from '../symbolic/parse.js';
import { simplify, expand, collect } from '../symbolic/simplify.js';
import { toText, toTeX } from '../symbolic/print.js';
import { evaluate } from '../symbolic/evaluate.js';
import { install } from '../symbolic/compile.js';
import { freeVars, sym, num, add, mul, isNum } from '../symbolic/expr.js';
import { diff, taylor } from '../symbolic/diff.js';
import { fourierSeries, legendreSeries } from '../symbolic/series.js';
import { factor, cancel, apart } from '../symbolic/poly.js';
import { solve, solveLinear, evalC } from '../symbolic/solve.js';
import { integrate, definite } from '../symbolic/integrate.js';

const KATEX = 'https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/';
const STORE = 'mp15-sym-history';
let katex = null, katexTried = false;
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function loadKatex(then) {
  if (katexTried) return; katexTried = true;
  const link = document.createElement('link'); link.rel = 'stylesheet'; link.href = KATEX + 'katex.min.css'; document.head.appendChild(link);
  import(KATEX + 'katex.mjs').then(m => { katex = m.default || m; then(); }).catch(() => {});
}
const typeset = tex => {
  if (katex) try { return katex.renderToString(tex, { displayMode: true, throwOnError: false }); } catch (e) { /* fall through */ }
  return null;
};

/** history entries: { op, input, out (text), tex } — newest first */
let hist = [];
try { hist = JSON.parse(localStorage.getItem(STORE)) || []; } catch (e) { hist = []; }
const keep = () => { try { localStorage.setItem(STORE, JSON.stringify(hist.slice(0, 40))); } catch (e) { /* storage unavailable */ } };
/** The previous result for %, or null (a solve result stands for its first exact root). */
const lastExpr = () => {
  const h = hist[0]; if (!h) return null;
  const t = h.use !== undefined ? h.use : h.out; if (t === null) return null;
  try { return parse(t); } catch (e) { return null; }
};

const SUP = n => String(n).split('').map(c => '⁰¹²³⁴⁵⁶⁷⁸⁹'[c]).join('');
const OPS = {
  simplify: { label: 'SIMPLIFY', hint: 'canonical form (Enter)', run: e => simplify(e), name: () => 'simplify' },
  expand: { label: 'EXPAND', hint: 'multiply out', run: e => expand(e), name: () => 'expand' },
  collect: { label: 'COLLECT', hint: 'by powers of the variable', run: (e, o) => collect(e, o.v), name: o => `collect in ${o.v}` },
  factor: { label: 'FACTOR', hint: 'over the rationals', run: (e, o) => factor(e, o.v), name: () => 'factor' },
  cancel: { label: 'CANCEL', hint: 'one fraction, reduced', run: (e, o) => cancel(e, o.v), name: () => 'cancel' },
  apart: { label: 'APART', hint: 'partial fractions', run: (e, o) => apart(e, o.v), name: () => 'apart' },
  diff: { label: 'd/dx', hint: 'derivative of order n', run: (e, o) => diff(e, o.v, o.n), name: o => (o.n === 1 ? `d/d${o.v}` : `d${SUP(o.n)}/d${o.v}${SUP(o.n)}`) },
  taylor: { label: 'TAYLOR', hint: 'series about a, order m', run: (e, o) => taylor(e, o.v, o.a, o.m), name: o => `taylor in ${o.v} about ${toText(o.a)}, order ${o.m}`,
    tex: (e, o) => { const h = isNum(o.a, 0) ? sym(o.v) : simplify(add(sym(o.v), mul(num(-1), o.a))); return `${toTeX(e)} + \\mathcal{O}\\left(${h.k === 'sym' ? toTeX(h) : `\\left(${toTeX(h)}\\right)`}^{${o.m + 1}}\\right)`; } },
  fourier: { label: 'FOURIER', hint: 'on [−L, L], m harmonics', run: (e, o) => fourierSeries(e, o.v, o.L, o.m), name: o => `fourier series on [−${toText(o.L)}, ${toText(o.L)}], ${o.m} harmonics` },
  legendre: { label: 'LEGENDRE', hint: 'Σ cₙPₙ, degree ≤ m', run: (e, o) => legendreSeries(e, o.v, o.m), name: o => `legendre series to degree ${o.m}` },
};

export function mountSymbolic(root, after) {
  root.innerHTML = `
    <div class="sym">
      <div class="symrow">
        <input id="symin" type="text" spellcheck="false" autocomplete="off" aria-label="Expression"
          placeholder="x^2*sin(x)/(1+x)   ·   (x+1)^5   ·   % = previous result">
      </div>
      <div class="symkeys">
        ${Object.entries(OPS).map(([id, o]) => `<button class="pk" data-op="${id}" title="${o.hint}"><b>${o.label}</b><small>${o.hint}</small></button>`).join('')}
        <label class="symvar">in <input id="symvar" value="x" aria-label="Variable for COLLECT, d/dx and TAYLOR" maxlength="12"></label>
        <label class="symvar">n <input id="symn" value="1" aria-label="Order of the derivative" inputmode="numeric" maxlength="2"></label>
        <label class="symvar">a <input id="syma" value="0" aria-label="Point for the Taylor series" maxlength="24"></label>
        <label class="symvar">m <input id="symm" value="6" aria-label="Order of the Taylor series; harmonics or degree of FOURIER and LEGENDRE" inputmode="numeric" maxlength="2"></label>
        <label class="symvar">L <input id="symL" value="pi" aria-label="Half period for FOURIER" maxlength="24"></label>
        <button class="pk" data-act="int" title="Antiderivative; with limits, the definite integral checked by tanh–sinh quadrature"><b>∫ dx</b><small>indefinite or a…b</small></button>
        <label class="symvar">from <input id="symlo" aria-label="Lower limit (empty for indefinite)" maxlength="24"></label>
        <label class="symvar">to <input id="symhi" aria-label="Upper limit (empty for indefinite)" maxlength="24"></label>
        <button class="pk" data-act="solve" title="f = 0, or lhs = rhs; several linear equations separated by ;"><b>SOLVE</b><small>exact roots, = and ;</small></button>
        <button class="pk" data-act="eval" title="x, y, z, t from the stack; x1…x9 from R.1…R.9"><b>EVAL → X</b><small>value at P digits</small></button>
        <button class="pk" data-act="prog" title="LBL · RAD if trig · STO .0 · … · RTN"><b>→ PROGRAM</b><small>for SOLVE, ∫, Roots</small></button>
        <label class="symvar">LBL <select id="symlab" aria-label="Program label">${'ABCDE0123456789'.split('').map(l => `<option>${l}</option>`).join('')}</select></label>
      </div>
      <p class="padnote" id="symmsg">Functions: sin cos tan asin … sinh … exp ln log sqrt cbrt abs gamma lngamma psi erf erfc zeta Ei Si Ci besselj(ν,x) legendrep(n,x) …; constants pi, e; n! = Γ(n+1). Trig is in radians. d/dx uses the variable and n; TAYLOR uses the variable, the point a and the order m; FOURIER uses L and m harmonics (abs(x) and sign(x) allowed); LEGENDRE goes to degree m on [−1, 1].</p>
      <ol class="symhist" id="symhist"></ol>
    </div>`;
  const $ = s => root.querySelector(s), inp = $('#symin'), msg = $('#symmsg');
  const say = (html, bad) => { msg.innerHTML = html; msg.classList.toggle('bad', !!bad); };
  const fail = e => {
    if (e && e.sym) return say(esc(e.message), true);
    if (e && e.calcErr !== undefined) return say(`Error ${e.calcErr}: the value isn't defined there (or isn't real).`, true);
    console.error(e); say('Something went wrong with that expression.', true);
  };

  function draw() {
    $('#symhist').innerHTML = hist.map((h, i) => {
      const t = typeset(h.tex);
      return `<li><div class="symin"><span>${esc(h.op)}</span> ${esc(h.input)}</div>
        <div class="symout">${t || `<code>${esc(h.out)}</code>`}</div>${h.note ? `<div class="symnote">${esc(h.note)}</div>` : ''}
        <div class="symact">${h.use === null ? '' : `<button class="btn" data-use="${i}">Use</button>`}<button class="btn" data-copy="${i}" data-kind="text">Copy text</button><button class="btn" data-copy="${i}" data-kind="tex">Copy LaTeX</button></div></li>`;
    }).join('');
  }
  function run(id) {
    try {
      const text = inp.value.trim() || (hist[0] && hist[0].out) || '';
      const o = { v: $('#symvar').value.trim() || 'x', n: parseInt($('#symn').value, 10), m: parseInt($('#symm').value, 10), a: parse($('#syma').value.trim() || '0'), L: parse($('#symL').value.trim() || 'pi') };
      if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(o.v)) return say('The variable must be a name such as x or t.', true);
      if (id === 'diff' && !(o.n >= 0)) return say('n, the order of the derivative, must be a whole number.', true);
      if ((id === 'taylor' || id === 'fourier' || id === 'legendre') && !(o.m >= 0)) return say('m, the order of the series, must be a whole number.', true);
      const op = OPS[id], e = op.run(parse(text, lastExpr()), o);
      hist.unshift({ op: op.name(o), input: text, out: toText(e), tex: op.tex ? op.tex(e, o) : toTeX(e) });
      keep(); draw(); inp.value = ''; say('');
    } catch (err) { fail(err); }
  }
  /** "lhs = rhs" → lhs − rhs */
  const equation = (t, last) => {
    const parts = t.split('=');
    if (parts.length > 2) throw Object.assign(new Error('Use one = per equation.'), { sym: true });
    const l = parse(parts[0], last);
    return parts.length === 2 ? simplify(add(l, mul(num(-1), parse(parts[1], last)))) : l;
  };
  const approx = z => {
    const f = v => { const s = v.toSD(12).toString(); return s; };
    return z.im.isZero() ? f(z.re) : `${f(z.re)} ${z.im.isNeg() ? '−' : '+'} ${f(z.im.abs())}i`;
  };
  function doSolve() {
    try {
      const text = inp.value.trim() || (hist[0] && hist[0].out); if (!text) return say('Type an equation.', true);
      const v = $('#symvar').value.trim() || 'x', last = lastExpr();
      const eqs = text.split(';').map(s => s.trim()).filter(Boolean);
      if (eqs.length > 1 || (eqs.length === 1 && freeVars(equation(eqs[0], last)).size > 1 && !text.includes(v))) {
        const r = solveLinear(eqs.map(t => equation(t, last)));
        if (r.none) { hist.unshift({ op: 'solve', input: text, out: 'no solution', tex: '\\text{no solution}', use: null }); keep(); draw(); return say('The equations are inconsistent: there is no solution.'); }
        const lines = r.sol.map(([u, e]) => [u, e]);
        hist.unshift({ op: 'solve (linear system)', input: text, out: lines.map(([u, e]) => `${u} = ${toText(e)}`).join('; '),
          tex: `\\begin{aligned}${lines.map(([u, e]) => `${toTeX(sym(u))} &= ${toTeX(e)}`).join('\\\\')}\\end{aligned}`, use: null });
        keep(); draw(); inp.value = '';
        return say(r.free.length ? `Infinitely many solutions: ${r.free.join(', ')} can take any value.` : '');
      }
      const r = solve(equation(eqs[0], last), v);
      if (r.all) return say('Every value is a solution (the equation is an identity).');
      if (r.none) return say('There is no solution.');
      const w = r.v, rows = r.roots.map(o => {
        const z = o.root ? evalC(o.root) : o.value, m = o.mult > 1 ? ` (multiplicity ${o.mult})` : '';
        return { text: o.root ? toText(o.root) : approx(z), tex: o.root ? toTeX(o.root) : `\\approx ${approx(z).replace('−', '-')}`, z, exact: !!o.root, m };
      });
      hist.unshift({ op: `solve for ${w}`, input: text, out: rows.map(o => `${w} ${o.exact ? '=' : '≈'} ${o.text}${o.m}`).join('; '),
        tex: `\\begin{aligned}${rows.map(o => `${toTeX(sym(w))} &= ${o.tex}${o.exact && !/^-?\d+(\/\d+)?$/.test(o.text) ? ` \\approx ${approx(o.z).replace('−', '-')}` : ''}${o.m ? `\\quad\\text{${o.m.trim()}}` : ''}`).join('\\\\')}\\end{aligned}`,
        use: rows.find(o => o.exact) ? rows.find(o => o.exact).text : null });
      keep(); draw(); inp.value = '';
      say(rows.some(o => !o.exact) ? 'Factors of degree 5 or more have no general formula in radicals; their roots are shown to P digits.' : '');
    } catch (err) { fail(err); }
  }
  function doIntegrate() {
    try {
      const text = inp.value.trim() || (hist[0] && hist[0].out); if (!text) return say('Type an expression to integrate.', true);
      const f = simplify(parse(text, lastExpr())), vs = [...freeVars(f)], box = $('#symvar').value.trim() || 'x';
      const v = vs.includes(box) || !vs.length ? box : vs.length === 1 ? vs[0] : box;
      const lo = $('#symlo').value.trim(), hi = $('#symhi').value.trim(), dx = `\\,d${toTeX(sym(v))}`;
      const how = (steps, refs) => [steps.join('; '), refs.length ? refs.join(', ') : ''].filter(Boolean).join(' · ');
      if (!lo && !hi) {
        const r = integrate(f, v);
        hist.unshift({ op: `∫ d${v}`, input: text, out: toText(r.F), tex: `\\int ${toTeX(f)}${dx} = ${toTeX(r.F)} + C`,
          note: `${how(r.steps, r.refs)}${how(r.steps, r.refs) ? ' · ' : ''}checked: the derivative matches the integrand` });
        keep(); draw(); inp.value = ''; return say('');
      }
      if (!lo || !hi) return say('Give both limits for a definite integral, or neither for the antiderivative.', true);
      const a = parse(lo), b = parse(hi), r = definite(f, v, a, b), lim = `\\int_{${toTeX(simplify(a))}}^{${toTeX(simplify(b))}}`;
      if (r.agree) {
        const exactTex = toTeX(r.exact), num = r.value.toSD(Math.min(getPd(), 30)).toString();
        hist.unshift({ op: `∫ from ${lo} to ${hi}`, input: text, out: toText(r.exact), tex: `${lim} ${toTeX(f)}${dx} = ${exactTex}${/^-?\d+$/.test(toText(r.exact)) ? '' : ` \\approx ${num}`}`,
          note: `F(${v}) = ${toText(r.F)} · ${how(r.steps, r.refs)} · tanh–sinh quadrature agrees to ${getPd()} digits` });
        keep(); draw(); inp.value = ''; return say('');
      }
      hist.unshift({ op: `∫ from ${lo} to ${hi}`, input: text, out: r.quad ? fullStr(r.quad) : 'undefined', tex: r.quad ? `${lim} ${toTeX(f)}${dx} \\approx ${r.quad.toSD(20)}` : `\\text{no value}`, use: r.quad ? undefined : null,
        note: `F(${v}) = ${toText(r.F)}, but F(${hi}) − F(${lo})${r.formal ? ` = ${toText(r.formal)}` : ''} is not the answer: ${r.quad ? 'it disagrees with quadrature, so F is not continuous on the interval' : 'the integrand is singular inside the interval, so the integral diverges or needs a principal value'}.` });
      keep(); draw(); inp.value = '';
      say(r.quad ? 'The antiderivative jumps inside the interval; the value shown is from quadrature.' : 'The integrand is singular inside the interval.', !r.quad);
    } catch (err) { fail(err); }
  }
  function evalOnStack() {
    try {
      const text = inp.value.trim() || (hist[0] && hist[0].out); if (!text) return say('Type an expression.', true);
      const e = simplify(parse(text, lastExpr())), env = {};
      finalize();
      ['x', 'y', 'z', 't'].forEach(k => { if (!isMat(S[k])) env[k] = S[k]; });
      for (let j = 1; j <= 9; j++) env['x' + j] = S.R[10 + j];
      const used = [...freeVars(e)].filter(v => env[v] !== undefined);
      const v = done(evaluate(e, env));
      push(v); after();
      say(`${esc(toText(e))} = <b>${esc(fullStr(v))}</b>${used.length ? ` with ${used.map(u => `${u} = ${esc(fullStr(env[u]))}`).join(', ')}` : ''}, now in X.`);
    } catch (err) { fail(err); }
  }
  function toProgram() {
    try {
      const text = inp.value.trim() || (hist[0] && hist[0].out); if (!text) return say('Type an expression.', true);
      const e = simplify(parse(text, lastExpr())), lab = $('#symlab').value;
      const r = install(e, lab); after();
      say(`Wrote <b>LBL ${lab}</b>: ${r.lines} lines for ${esc(toText(e))}. x is kept in R.0${r.usesTrig ? '; the program sets RAD' : ''}${r.scratch.length ? `; scratch registers R${r.scratch.join(', R')}` : ''}. Try it with SOLVE (f ÷ ${lab}), ∫ (f × ${lab}) or the Roots tab.`);
    } catch (err) { fail(err); }
  }

  root.onclick = ev => {
    const b = ev.target.closest('button'); if (!b) return;
    if (b.dataset.op) return run(b.dataset.op);
    if (b.dataset.act === 'eval') return evalOnStack();
    if (b.dataset.act === 'prog') return toProgram();
    if (b.dataset.act === 'solve') return doSolve();
    if (b.dataset.act === 'int') return doIntegrate();
    if (b.dataset.use !== undefined) { const h = hist[+b.dataset.use]; inp.value = h.use !== undefined ? h.use : h.out; inp.focus(); return; }
    if (b.dataset.copy !== undefined) {
      const h = hist[+b.dataset.copy], s = b.dataset.kind === 'tex' ? h.tex : h.out;
      navigator.clipboard.writeText(s).then(() => say('Copied.'), () => say('The browser blocked clipboard access.', true));
    }
  };
  inp.addEventListener('keydown', ev => { if (ev.key === 'Enter') { ev.preventDefault(); run('simplify'); } });
  try { const p = localStorage.getItem('mp15-sym-pending'); if (p) { inp.value = p; localStorage.removeItem('mp15-sym-pending'); say('Loaded from the Library. Choose an operation.'); } } catch (e) { /* ignore */ }
  draw();
  loadKatex(draw);
}
