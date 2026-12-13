// The Symbolic tab: a text line for expressions, typeset results, and links to the calculator
// (evaluate on the stack values, or compile to a program label for SOLVE, ∫ and the other tabs).
// Typesetting uses KaTeX from the CDN when it loads, and plain text otherwise.
import { S } from '../core/state.js';
import { D, done, fullStr } from '../core/precision.js';
import { finalize, push } from '../core/stack.js';
import { isMat } from '../core/matref.js';
import { parse } from '../symbolic/parse.js';
import { simplify, expand, collect } from '../symbolic/simplify.js';
import { toText, toTeX } from '../symbolic/print.js';
import { evaluate } from '../symbolic/evaluate.js';
import { install } from '../symbolic/compile.js';
import { freeVars, sym, num, add, mul, isNum } from '../symbolic/expr.js';
import { diff, taylor } from '../symbolic/diff.js';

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
const lastExpr = () => (hist.length ? parse(hist[0].out) : null);

const SUP = n => String(n).split('').map(c => '⁰¹²³⁴⁵⁶⁷⁸⁹'[c]).join('');
const OPS = {
  simplify: { label: 'SIMPLIFY', hint: 'canonical form (Enter)', run: e => simplify(e), name: () => 'simplify' },
  expand: { label: 'EXPAND', hint: 'multiply out', run: e => expand(e), name: () => 'expand' },
  collect: { label: 'COLLECT', hint: 'by powers of the variable', run: (e, o) => collect(e, o.v), name: o => `collect in ${o.v}` },
  diff: { label: 'd/dx', hint: 'derivative of order n', run: (e, o) => diff(e, o.v, o.n), name: o => (o.n === 1 ? `d/d${o.v}` : `d${SUP(o.n)}/d${o.v}${SUP(o.n)}`) },
  taylor: { label: 'TAYLOR', hint: 'series about a, order m', run: (e, o) => taylor(e, o.v, o.a, o.m), name: o => `taylor in ${o.v} about ${toText(o.a)}, order ${o.m}`,
    tex: (e, o) => { const h = isNum(o.a, 0) ? sym(o.v) : simplify(add(sym(o.v), mul(num(-1), o.a))); return `${toTeX(e)} + \\mathcal{O}\\left(${h.k === 'sym' ? toTeX(h) : `\\left(${toTeX(h)}\\right)`}^{${o.m + 1}}\\right)`; } },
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
        <label class="symvar">m <input id="symm" value="6" aria-label="Order of the Taylor series" inputmode="numeric" maxlength="2"></label>
        <button class="pk" data-act="eval" title="x, y, z, t from the stack; x1…x9 from R.1…R.9"><b>EVAL → X</b><small>value at P digits</small></button>
        <button class="pk" data-act="prog" title="LBL · RAD if trig · STO .0 · … · RTN"><b>→ PROGRAM</b><small>for SOLVE, ∫, Roots</small></button>
        <label class="symvar">LBL <select id="symlab" aria-label="Program label">${'ABCDE0123456789'.split('').map(l => `<option>${l}</option>`).join('')}</select></label>
      </div>
      <p class="padnote" id="symmsg">Functions: sin cos tan asin … sinh … exp ln log sqrt cbrt abs gamma lngamma psi erf erfc zeta Ei Si Ci besselj(ν,x) legendrep(n,x) …; constants pi, e; n! = Γ(n+1). Trig is in radians. d/dx uses the variable and n; TAYLOR uses the variable, the point a and the order m.</p>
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
        <div class="symout">${t || `<code>${esc(h.out)}</code>`}</div>
        <div class="symact"><button class="btn" data-use="${i}">Use</button><button class="btn" data-copy="${i}" data-kind="text">Copy text</button><button class="btn" data-copy="${i}" data-kind="tex">Copy LaTeX</button></div></li>`;
    }).join('');
  }
  function run(id) {
    try {
      const text = inp.value.trim() || (hist[0] && hist[0].out) || '';
      const o = { v: $('#symvar').value.trim() || 'x', n: parseInt($('#symn').value, 10), m: parseInt($('#symm').value, 10), a: parse($('#syma').value.trim() || '0') };
      if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(o.v)) return say('The variable must be a name such as x or t.', true);
      if (id === 'diff' && !(o.n >= 0)) return say('n, the order of the derivative, must be a whole number.', true);
      if (id === 'taylor' && !(o.m >= 0)) return say('m, the order of the series, must be a whole number.', true);
      const op = OPS[id], e = op.run(parse(text, lastExpr()), o);
      hist.unshift({ op: op.name(o), input: text, out: toText(e), tex: op.tex ? op.tex(e, o) : toTeX(e) });
      keep(); draw(); inp.value = ''; say('');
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
    if (b.dataset.use !== undefined) { inp.value = hist[+b.dataset.use].out; inp.focus(); return; }
    if (b.dataset.copy !== undefined) {
      const h = hist[+b.dataset.copy], s = b.dataset.kind === 'tex' ? h.tex : h.out;
      navigator.clipboard.writeText(s).then(() => say('Copied.'), () => say('The browser blocked clipboard access.', true));
    }
  };
  inp.addEventListener('keydown', ev => { if (ev.key === 'Enter') { ev.preventDefault(); run('simplify'); } });
  draw();
  loadKatex(draw);
}
