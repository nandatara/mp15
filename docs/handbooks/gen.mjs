// Generates the keystroke tables of the handbooks by running every example on the calculator engine.
// For each step it records what the LCD shows, so the printed displays are exactly what the MP-15 does.
// A step may state what the display (or full-precision X) must be; any mismatch stops the build.
//
//   node docs/handbooks/gen.mjs            (from the repository root; writes docs/handbooks/generated/*.tex)
import { writeFileSync, readdirSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { S, hooks, resetAll } from '../../js/core/state.js';
import { press } from '../../js/core/dispatch.js';
import { fullStr, D } from '../../js/core/precision.js';
import { lcdText, valueCells } from '../../js/ui/display.js';
import { isMat } from '../../js/core/matref.js';
import { KM } from '../../js/keys.js';
import { PADKEYS } from '../../js/pad/index.js';
import { loadMatrix } from '../../js/library/matrices.js';
import { KEYS } from '../../js/keys.js';
import { PADS } from '../../js/pad/index.js';
import { parse } from '../../js/symbolic/parse.js';
import { simplify, expand, collect } from '../../js/symbolic/simplify.js';
import { toTeX } from '../../js/symbolic/print.js';
import { diff, taylor } from '../../js/symbolic/diff.js';
import { fourierSeries, legendreSeries } from '../../js/symbolic/series.js';
import { factor, cancel, apart } from '../../js/symbolic/poly.js';
import { solve, solveLinear } from '../../js/symbolic/solve.js';
import { integrate, definite } from '../../js/symbolic/integrate.js';
import { sym, add, mul, num } from '../../js/symbolic/expr.js';

const here = dirname(fileURLToPath(import.meta.url)), out = join(here, 'generated');
mkdirSync(out, { recursive: true });

const LABEL_KEYS = { sqrt: 'A', exp: 'B', tenx: 'C', yx: 'D', inv: 'E' };
const tex = s => String(s).replace(/\\/g, '\\textbackslash{}').replace(/([#$%&_{}])/g, '\\$1').replace(/\^/g, '\\^{}').replace(/~/g, '\\~{}');
/** Key ids → TeX key caps, coloured by layer; digits typed in a row become one cap. */
function caps(keys) {
  const t = keys.trim().split(/\s+/), out = [];
  let ctx = null, sealed = -1;                       // 'label': next A–E key is a label; 'reg': after STO/RCL; 'mat': a matrix name is expected
  const cap = (txt) => out.push(`\\Key{${tex(txt)}}`);
  for (let i = 0; i < t.length; i++) {
    const k = t[i];
    if ((ctx === 'label' || ctx === 'mat' || ctx === 'reg') && LABEL_KEYS[k]) { cap(LABEL_KEYS[k]); ctx = null; continue; }
    if (ctx === 'reg' && k === 'chs') { cap('MATRIX'); ctx = 'mat'; continue; }
    if (ctx === 'reg' && k === 'sin') { cap('DIM'); ctx = 'mat'; continue; }
    if (ctx === 'reg' && k === 'tan') { cap('I'); ctx = null; continue; }
    if (ctx === 'reg' && k === 'cos') { cap('(i)'); ctx = null; continue; }
    if (ctx === 'reg' && k === 'g' && LABEL_KEYS[t[i + 1]]) { out.push('\\gPre'); cap(LABEL_KEYS[t[i + 1]]); i++; ctx = null; continue; }
    if (ctx === 'reg' && ['add', 'sub', 'mul', 'div', 'dot'].includes(k)) { cap(k === 'dot' ? '·' : KM[k].main); continue; }
    if (ctx === 'reg' && /^\d$/.test(k)) { out.push(`\\Digits{${k}}`); ctx = null; sealed = out.length; continue; }   // a register digit stands alone
    ctx = null;
    if (k.startsWith('p:')) { out.push(`\\PadKey{${tex(PADKEYS[k] ? PADKEYS[k].label : k)}}`); if (PADKEYS[k] && PADKEYS[k].arg) ctx = 'label'; continue; }
    if ((k === 'f' || k === 'g' || k === 'h') && t[i + 1] && KM[t[i + 1]]) {
      const nx = t[i + 1], lab = KM[nx][k] || KM[nx].main; i++;
      out.push(`\\${k}Key{${tex(lab)}}`);
      if (k === 'f' && ['sst', 'div', 'mul'].includes(nx)) ctx = 'label';          // LBL, SOLVE, ∫
      if (k === 'f' && ['sin', 'eex'].includes(nx)) ctx = 'mat';                   // DIM, RESULT
      continue;
    }
    if (k === 'f' || k === 'g' || k === 'h') { out.push(`\\${k}Pre`); continue; }
    if (k === 'gsb' || k === 'gto') { cap(KM[k].main); ctx = 'label'; continue; }
    if (k === 'sto' || k === 'rcl') { cap(KM[k].main); ctx = 'reg'; continue; }
    if (/^\d$/.test(k) || k === 'dot') {
      const ch = k === 'dot' ? '.' : k, prev = out[out.length - 1];
      if (prev && prev.startsWith('\\Digits{') && sealed !== out.length) out[out.length - 1] = prev.slice(0, -1) + ch + '}'; else out.push(`\\Digits{${ch}}`);
      continue;
    }
    cap(KM[k] ? KM[k].main : k);
  }
  return out.join('\\hskip 1.6pt plus 1pt\\relax ');
}

/** Long numbers in groups of ten digits after the point, with break points: 1.4142135623 7309504880 … */
function grouped(v) {
  const m = /^(-?\d*\.)(\d+)(.*)$/.exec(v);
  if (!m || m[2].length <= 12) return tex(v);
  return tex(m[1]) + m[2].match(/.{1,10}/g).join('\\hskip 0.35em plus 0.1em\\allowbreak ') + tex(m[3]);
}

let temp = null;
hooks.temp = t => { temp = t; };
hooks.msg = () => {};
hooks.showImag = () => { if (!isMat(S.x)) temp = valueCells(S.xi); };

function run(id, ex) {
  resetAll(); S.data = []; temp = null;
  if (ex.setup?.matrix) for (const [mid, name, n] of ex.setup.matrix) loadMatrix(mid, n, name);
  if (ex.setup?.data) S.data = ex.setup.data.map(([x, y]) => [new D(x), new D(y)]);
  if (ex.setup?.mat) for (const [name, rows] of Object.entries(ex.setup.mat)) S.M[name] = { r: rows.length, c: rows[0].length, v: rows.flat().map(v => new D(String(v))) };
  if (ex.setup?.keys) for (const k of ex.setup.keys.split(/\s+/)) press(k);
  const rows = [];
  for (const st of ex.steps) {
    temp = null;
    if (st.k) for (const k of st.k.split(/\s+/)) { temp = null; press(k); }
    const lcd = lcdText(temp).replace(/\s+$/, '');
    const norm = v => v.trim().replace(/\s+/g, ' ');
    if (st.lcd !== undefined && norm(lcd) !== norm(st.lcd)) problems.push(`${id}: after "${st.k}" the display is "${lcd}", expected "${st.lcd}"`);
    if (st.x !== undefined && !fullStr(S.x).startsWith(st.x)) problems.push(`${id}: after "${st.k}" X is ${fullStr(S.x)}, expected ${st.x}…`);
    rows.push(`\\kstep{${st.k ? caps(st.k) : ''}}{${st.show === false ? '' : tex(lcd).replace(/ /g, '~')}}{${st.n || ''}}`);
    if (st.full) rows.push(`\\kfull{${grouped(fullStr(S.x))}}`);
    if (st.stack) { const cell = v => tex(isMat(v) ? `matrix ${v.mat}` : valueCells(v).map(o => o.c + (o.m || '')).join('').trim()); rows.push(`\\kstack{${cell(S.t)}}{${cell(S.z)}}{${cell(S.y)}}{${cell(S.x)}}`); }
  }
  writeFileSync(join(out, `${id}.tex`), `% generated by gen.mjs from examples — do not edit\n\\begin{keystrokes}\n${rows.join('\n')}\n\\end{keystrokes}\n`);
}

/* ---- symbolic examples: input → result, typeset by the engine's own LaTeX printer ---- */
const OPS = {
  simplify: (e) => toTeX(simplify(e)), expand: (e) => toTeX(expand(e)), collect: (e, o) => toTeX(collect(e, o.v || 'x')),
  factor: (e) => toTeX(factor(e)), cancel: (e) => toTeX(cancel(e)), apart: (e) => toTeX(apart(e)),
  diff: (e, o) => toTeX(diff(e, o.v || 'x', o.n || 1)), taylor: (e, o) => toTeX(taylor(e, o.v || 'x', parse(o.a || '0'), o.m ?? 6)),
  integrate: (e, o) => { const r = integrate(e, o.v || 'x'); return `${toTeX(r.F)} + C`; },
  definite: (e, o) => { const r = definite(e, 'x', parse(o.from), parse(o.to)); if (!r.agree) throw new Error('definite integral did not check'); return toTeX(r.exact); },
  fourier: (e, o) => toTeX(fourierSeries(e, o.v || 'x', parse(o.L || 'pi'), o.m)),
  legendre: (e, o) => toTeX(legendreSeries(e, o.v || 'x', o.m)),
  solve: (e) => { const r = solve(e); return r.roots.map(z => (z.root ? toTeX(z.root) : `\\approx ${z.value.re.toSD(10)}${z.value.im.isZero() ? '' : `${z.value.im.isNeg() ? '-' : '+'}${z.value.im.abs().toSD(10)}\\,i`}`)).join(',\\quad '); },
};
function runSym(id, rows) {
  const out2 = rows.map(r => {
    let res;
    if (r.op === 'linear') { const sol = solveLinear(r.input.split(';').map(t => { const [l, rr] = t.split('='); return simplify(add(parse(l), mul(num(-1), parse(rr)))); })); res = sol.sol.map(([v, e]) => `${v}=${toTeX(e)}`).join(',\\ '); }
    else res = OPS[r.op](parse(r.input), r.o || {});
    if (r.want && res !== r.want) problems.push(`${id}: ${r.op} ${r.input} gave ${res}, expected ${r.want}`);
    return `\\symrow{${tex(r.input)}}{${r.label || r.op}}{${res.replace(/\\right\)\\,\\left\(/g, '\\right)\\,\\allowbreak\\left(').replace(/,\\quad /g, ',\\quad\\allowbreak ')}}`;
  });
  writeFileSync(join(out, `${id}.tex`), `% generated by gen.mjs — do not edit\n\\begin{symtable}\n${out2.join('\n')}\n\\end{symtable}\n`);
}

/* ---- the function index, from the key definitions themselves ---- */
function writeIndex() {
  const rows = KEYS.filter(([id]) => !['f', 'g', 'h'].includes(id)).map(([id, m, f, g, h]) => `\\idxrow{${tex(m)}}{${tex(f)}}{${tex(g)}}{${tex(h)}}`);
  writeFileSync(join(out, 'index-keys.tex'), `% generated\n\\begin{idxkeys}\n${rows.join('\n')}\n\\end{idxkeys}\n`);
  const tabs = PADS.filter(p => p.groups).map(p => `\\idxtab{${tex(p.title)}}\n` + p.groups.map(g => `\\idxgroup{${tex(g.name)}}\n` + g.keys.map(k => `\\idxpad{${tex(k.label)}}{${tex(k.hint)}}`).join('\n')).join('\n'));
  writeFileSync(join(out, 'index-tabs.tex'), `% generated\n${tabs.join('\n')}\n`);
}

let count = 0;
const problems = [];
for (const f of readdirSync(join(here, 'examples')).filter(f => f.endsWith('.mjs'))) {
  const mod = await import(pathToFileURL(join(here, 'examples', f)).href);
  for (const [id, ex] of Object.entries(mod.EXAMPLES || {})) { run(id, ex); count++; }
  for (const [id, rows] of Object.entries(mod.SYMBOLIC || {})) { resetAll(); runSym(id, rows); count++; }
}
writeIndex();
if (problems.length) { console.error(problems.join('\n')); console.error(`${problems.length} mismatches`); process.exit(1); }
console.log(`${count} examples checked and written to docs/handbooks/generated/`);
