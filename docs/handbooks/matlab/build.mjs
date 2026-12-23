// Builds the Calculator+ MATLAB Handbook from its chapters (book.json, chapters/*.md):
//   docs/handbooks/generated/matlab-book.tex   — for the PDF (latexmk -xelatex matlab.tex in docs/handbooks)
//   js/manuals/matlab-handbook.js              — for the Handbooks tab in the app
//   docs/handbooks/matlab/figures.json         — the figures, for render-figures.py (PNG files for the PDF)
// Every MATLAB example is run on the calculator's MATLAB engine; what the book prints is what the tab shows.
// An example that raises an error the text does not expect, or whose output differs from a stated %=> line,
// stops the build.
//
//   node docs/handbooks/matlab/build.mjs        (from the repository root)
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Interp } from '../../../js/matlab/interp.js';
import { fmt } from '../../../js/matlab/value.js';
import { BUILTINS } from '../../../js/matlab/builtins.js';

const here = dirname(fileURLToPath(import.meta.url)), root = join(here, '..', '..', '..');
const book = JSON.parse(readFileSync(join(here, 'book.json'), 'utf8'));
const GRADES = { 1: 'Basic', 2: 'Standard', 3: 'Advanced', 4: 'Project' };

/* ================= the chapter format =================
   # Chapter title                 ## Section            ### Subsection
   paragraphs with `code`, **bold**, *italic*, $math$, [text](#id or url); - bullets; 1. numbered
   ```matlab              an example: each command is run; MATLAB's output is printed beside it
                          a line "%=> text" after a command states what its output must contain
   ```matlab error        the commands are expected to stop with an error
   ```matlab setup        run but not printed
   ```matlab-file name.m  an .m file: printed as a listing and loaded for the examples after it
   ```text                printed as it is
   :::note Title … :::    :::math Title … :::    :::steps … :::  (a numbered list of instructions)
   :::problem id=… grade=1-4 title="…" source="…"  … :::
   :::solution of=…  … :::                                                                       */
function parseAttrs(s) { const a = {}; s.replace(/(\w+)=("([^"]*)"|\S+)/g, (m, k, v, q) => { a[k] = q ?? v; }); return a; }
function parse(text, file) {
  const lines = text.replace(/\r/g, '').replace(/<!--[\s\S]*?-->/g, '').split('\n'), top = { kind: 'root', children: [] }, stack = [top];
  let i = 0;
  const cur = () => stack[stack.length - 1].children;
  while (i < lines.length) {
    const L = lines[i];
    if (/^```/.test(L)) {
      const info = L.slice(3).trim(), body = []; i++;
      while (i < lines.length && !/^```\s*$/.test(lines[i])) body.push(lines[i++]);
      if (i >= lines.length) throw new Error(`${file}: an unclosed \`\`\` block`);
      i++; const [lang, ...rest] = info.split(/\s+/);
      cur().push({ kind: 'code', lang: lang || 'text', arg: rest.join(' '), body: body.join('\n'), line: i });
      continue;
    }
    const open = L.match(/^:::\s*(\w+)\s*(.*)$/);
    if (open) { const node = { kind: open[1], attrs: parseAttrs(open[2]), title: open[2].includes('=') ? '' : open[2].trim(), children: [] }; cur().push(node); stack.push(node); i++; continue; }
    if (/^:::\s*$/.test(L)) { if (stack.length === 1) throw new Error(`${file}:${i + 1}: ::: closes nothing`); stack.pop(); i++; continue; }
    const h = L.match(/^(#{1,3})\s+(.*)$/);
    if (h) { cur().push({ kind: 'h' + h[1].length, text: h[2].replace(/\s*\{#([\w-]+)\}\s*$/, ''), id: (h[2].match(/\{#([\w-]+)\}\s*$/) || [])[1] }); i++; continue; }
    if (/^\s*([-*]|\d+\.)\s+/.test(L)) {
      const ordered = /^\s*\d+\./.test(L), items = [];
      while (i < lines.length && /^\s*([-*]|\d+\.)\s+/.test(lines[i])) {
        let t = lines[i].replace(/^\s*([-*]|\d+\.)\s+/, ''); i++;
        while (i < lines.length && /^\s{2,}\S/.test(lines[i]) && !/^\s*([-*]|\d+\.)\s+/.test(lines[i])) t += ' ' + lines[i++].trim();
        items.push(t);
      }
      cur().push({ kind: ordered ? 'ol' : 'ul', items }); continue;
    }
    if (!L.trim()) { i++; continue; }
    const para = [L]; i++;
    while (i < lines.length && lines[i].trim() && !/^(```|:::|#{1,3}\s|\s*([-*]|\d+\.)\s+)/.test(lines[i])) para.push(lines[i++]);
    cur().push({ kind: 'p', text: para.join(' ') });
  }
  if (stack.length > 1) throw new Error(`${file}: a ::: ${stack[stack.length - 1].kind} is not closed`);
  return top.children;
}

/* ================= inline text → TeX and HTML ================= */
const texEsc = s => s.replace(/\\/g, '\u0000').replace(/([#$%&_{}])/g, '\\$1').replace(/\^/g, '\\^{}').replace(/~/g, '\\~{}').replace(/\u0000/g, '\\textbackslash{}').replace(/</g, '\\textless{}').replace(/>/g, '\\textgreater{}');
const htmlEsc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
let refs = {};                      // problem id → { number, chapterIndex }
function inline(s, to) {
  const out = []; let k = 0;
  const re = /`([^`]+)`|\$([^$]+)\$|\*\*([^*]+)\*\*|\*([^*]+)\*|\[([^\]]+)\]\(([^)]+)\)|\{\{problem:([\w-]+)\}\}/g; let m;
  while ((m = re.exec(s))) {
    out.push(to === 'tex' ? texEsc(s.slice(k, m.index)).replace(/---/g, '—').replace(/--/g, '–') : htmlEsc(s.slice(k, m.index)).replace(/---/g, '—').replace(/--/g, '–'));
    if (m[1] !== undefined) out.push(to === 'tex' ? `\\mlcode{${texEsc(m[1])}}` : `<code>${htmlEsc(m[1])}</code>`);
    else if (m[2] !== undefined) out.push(to === 'tex' ? `$${m[2]}$` : `<span class="m">${htmlEsc(m[2])}</span>`);
    else if (m[3] !== undefined) out.push(to === 'tex' ? `\\textbf{${inline(m[3], to)}}` : `<b>${inline(m[3], to)}</b>`);
    else if (m[4] !== undefined) out.push(to === 'tex' ? `\\emph{${inline(m[4], to)}}` : `<i>${inline(m[4], to)}</i>`);
    else if (m[5] !== undefined) { const t = inline(m[5], to), u = m[6]; out.push(to === 'tex' ? (u.startsWith('#') ? `\\hyperref[${u.slice(1)}]{${t}}` : `\\href{${u.replace(/([#%])/g, '\\$1')}}{${t}}`) : `<a href="${htmlEsc(u)}"${u.startsWith('#') ? ' data-ref="' + htmlEsc(u.slice(1)) + '"' : ' target="_blank" rel="noopener"'}>${t}</a>`); }
    else { const r = refs[m[7]]; if (!r) throw new Error(`unknown problem {{problem:${m[7]}}}`); out.push(to === 'tex' ? `Problem~\\ref{prob:${m[7]}}` : `<a href="#prob-${m[7]}" data-ref="prob-${m[7]}">Problem ${r.number}</a>`); }
    k = re.lastIndex;
  }
  out.push(to === 'tex' ? texEsc(s.slice(k)).replace(/---/g, '—').replace(/--/g, '–') : htmlEsc(s.slice(k)).replace(/---/g, '—').replace(/--/g, '–'));
  return out.join('');
}

/* ================= MATLAB syntax colouring ================= */
const KEYWORDS = new Set(['function', 'end', 'if', 'elseif', 'else', 'for', 'while', 'switch', 'case', 'otherwise', 'try', 'catch', 'return', 'break', 'continue', 'global', 'persistent', 'do', 'until']);
function tokens(line) {
  const out = []; let i = 0, prev = '';
  while (i < line.length) {
    const c = line[i], rest = line.slice(i);
    if (c === '%') { out.push(['com', rest]); break; }
    if (c === '"' || (c === "'" && !/[\w)\]}.'"]$/.test(prev))) {
      let j = i + 1; while (j < line.length && !(line[j] === c && line[j + 1] !== c)) j += line[j] === c ? 2 : 1;
      out.push(['str', line.slice(i, j + 1)]); prev = c; i = j + 1; continue;
    }
    const w = rest.match(/^[A-Za-z_]\w*/);
    if (w) { out.push([KEYWORDS.has(w[0]) ? 'kw' : 'id', w[0]]); prev = w[0]; i += w[0].length; continue; }
    const n = rest.match(/^(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?[ij]?/);
    if (n) { out.push(['num', n[0]]); prev = n[0]; i += n[0].length; continue; }
    out.push(['op', c]); if (c !== ' ') prev = c; i++;
  }
  return out;
}
const texCode = line => tokens(line).map(([k, t]) => { const e = texEsc(t).replace(/ /g, '\\ '); return k === 'kw' ? `\\mlkw{${e}}` : k === 'com' ? `\\mlcom{${e}}` : k === 'str' ? `\\mlstr{${e}}` : e; }).join('');
const htmlCode = line => tokens(line).map(([k, t]) => (k === 'op' || k === 'id' || k === 'num' ? htmlEsc(t) : `<span class="${k}">${htmlEsc(t)}</span>`)).join('');
const texOut = s => texEsc(s).replace(/ /g, '\\ ');

/* ================= running the examples ================= */
function newSession() {
  let out = '', dirty = false;
  const I = new Interp({ out: s => { out += s; }, input: async () => '', figure: () => { dirty = true; } });
  fmt.long = false; fmt.compact = true;
  return { I, take() { const o = out; out = ''; return o; }, dirty: () => { const d = dirty; dirty = false; return d; } };
}
/** split an example into commands: a line, plus continuation lines (…) and the bodies of for/if/while blocks */
function commands(body) {
  const lines = body.split('\n'), cmds = []; let i = 0;
  while (i < lines.length) {
    if (!lines[i].trim()) { i++; continue; }
    if (/^\s*%=>/.test(lines[i])) { const c = cmds[cmds.length - 1]; if (c) c.expect.push(lines[i].replace(/^\s*%=>\s?/, '')); i++; continue; }
    const grp = [lines[i++]]; let depth = blockDepth(grp[0]);
    while (i < lines.length && (/\.\.\.\s*(%.*)?$/.test(grp[grp.length - 1]) || depth > 0)) { grp.push(lines[i]); depth += blockDepth(lines[i]); i++; }
    cmds.push({ src: grp.join('\n'), expect: [] });
  }
  return cmds;
}
function blockDepth(line) {
  let d = 0, paren = 0;                     // an 'end' inside ( ) or { } is an index, not a block end
  for (const [k, w] of tokens(line)) {
    if (k === 'op') { if ('({['.includes(w)) paren++; if (')}]'.includes(w)) paren--; continue; }
    if (k !== 'kw' || paren > 0) continue;
    if (['if', 'for', 'while', 'switch', 'try', 'function'].includes(w)) d++; if (w === 'end') d--;
  }
  return d;
}
const round = x => (Number.isFinite(x) ? +x.toPrecision(7) : x === Infinity ? 1e308 : x === -Infinity ? -1e308 : null);
function figureJSON(I) {
  const f = I.figs && I.figs.get(I.cur); if (!f) return null;
  const arr = v => (v && (v instanceof Float64Array || Array.isArray(v)) ? Array.from(v, round) : v);
  const axes = [...f.axes.entries()].map(([k, a]) => [k, { ...a, series: a.series.map(s => Object.fromEntries(Object.entries(s).map(([q, v]) => [q, arr(v)]))) }]);
  return { id: f.id, rows: f.rows, cols: f.cols, cmap: f.cmap, axes };
}
let figCount = 0; const FIGS = {};
async function runExample(S, node, where) {
  const cmds = commands(node.body), rows = [];
  for (const c of cmds) {
    let err = null;
    try { await S.I.evalText(c.src); } catch (e) { err = e; }
    let out = S.take();
    if (err) {
      if (node.arg !== 'error') throw new Error(`${where}: the example stopped with an error\n  >> ${c.src}\n  ${err.message}`);
      out += (err.userError && err.where && err.where.length ? `Error using ${err.where[0].name}\n` : '') + err.message + '\n';
    }
    const text = out.replace(/\n+$/, '').replace(/^\n+/, '');
    for (const want of c.expect) if (!text.includes(want)) throw new Error(`${where}: expected output containing\n  ${want}\nbut got\n  ${text}`);
    rows.push({ in: c.src, out: text, err: !!err });
  }
  if (node.arg === 'error' && !rows.some(r => r.err)) throw new Error(`${where}: an example marked "error" ran without one`);
  let fig = null;
  if (S.dirty()) { const f = figureJSON(S.I); if (f) { fig = `fig${String(++figCount).padStart(3, '0')}`; FIGS[fig] = f; } }
  return { rows, fig };
}

/* ================= emitting ================= */
const T = [], H = [];       // TeX lines; HTML chapters for the reader
async function emitBlocks(blocks, ctx) {
  const tex = [], html = [];
  for (const b of blocks) {
    const where = `${ctx.file} (${b.kind}${b.text ? ' “' + b.text.slice(0, 40) + '”' : ''})`;
    switch (b.kind) {
      case 'h2': { const id = b.id || slug(b.text); tex.push(`\\section{${inline(b.text, 'tex')}}\\label{${id}}`); html.push(`<h2 id="${id}">${inline(b.text, 'html')}</h2>`); ctx.toc.push({ id, title: b.text }); break; }
      case 'h3': { const id = b.id || slug(b.text); tex.push(`\\subsection{${inline(b.text, 'tex')}}\\label{${id}}`); html.push(`<h3 id="${id}">${inline(b.text, 'html')}</h3>`); break; }
      case 'p': tex.push(inline(b.text, 'tex') + '\n'); html.push(`<p>${inline(b.text, 'html')}</p>`); break;
      case 'ul': case 'ol': { const env = b.kind === 'ul' ? 'itemize' : 'enumerate'; tex.push(`\\begin{${env}}\n${b.items.map(t => '\\item ' + inline(t, 'tex')).join('\n')}\n\\end{${env}}`); html.push(`<${b.kind}>${b.items.map(t => `<li>${inline(t, 'html')}</li>`).join('')}</${b.kind}>`); break; }
      case 'code': {
        if (b.lang === 'matlab') {
          if (!ctx.S) ctx.S = newSession();
          const r = await runExample(ctx.S, b, where);
          if (b.arg === 'setup') break;
          tex.push(`\\begin{session}\n${r.rows.map(x => `\\srow{${x.in.split('\n').map(texCode).join('\\newline ')}}{${x.out ? x.out.split('\n').filter(l => l.trim() !== '').map(texOut).join('\\newline ') : ''}}${x.err ? '[err]' : ''}`).join('\n')}\n\\end{session}`);
          if (r.fig) tex.push(`\\mlfigure{${r.fig}}`);
          html.push(`<div class="ex" data-run="${htmlEsc(r.rows.map(x => x.in).join('\n'))}"><div class="exh"><span>YOU TYPE</span><span>MATLAB SHOWS</span><button type="button" class="run" title="Run these commands in the MATLAB tab">▶ Run</button></div>${r.rows.map(x => `<div class="exr${x.err ? ' err' : ''}"><pre class="in">${x.in.split('\n').map(htmlCode).join('\n')}</pre><pre class="out">${htmlEsc(x.out)}</pre></div>`).join('')}${r.fig ? `<canvas class="fig" data-fig="${r.fig}"></canvas>` : ''}</div>`);
        } else if (b.lang === 'matlab-file') {
          const name = b.arg.replace(/\.m$/, '');
          if (!ctx.S) ctx.S = newSession();
          ctx.S.I.addFile(name, b.body); ctx.files[name] = b.body;
          const lines = b.body.split('\n');
          tex.push(`\\begin{mfile}{${texEsc(name)}.m}\n${lines.map((l, k) => `\\mline{${k + 1}}{${texCode(l)}}`).join('\n')}\n\\end{mfile}`);
          html.push(`<div class="mfile" data-name="${htmlEsc(name)}"><div class="mfh"><span>${htmlEsc(name)}.m</span><button type="button" class="open" title="Load this file into the MATLAB tab and open it in the editor">Open in MATLAB</button></div><pre>${lines.map((l, k) => `<span class="ln">${k + 1}</span>${htmlCode(l)}`).join('\n')}</pre></div>`);
        } else {
          tex.push(`\\begin{plaincode}\n${b.body.split('\n').map(l => texOut(l) || '\\strut').join('\\\\\n')}\n\\end{plaincode}`);
          html.push(`<pre class="plain">${htmlEsc(b.body)}</pre>`);
        }
        break;
      }
      case 'note': case 'math': {
        const inner = await emitBlocks(b.children, ctx), env = b.kind === 'note' ? 'note' : 'mathbox', title = b.title || (b.kind === 'note' ? 'Note' : 'The mathematics');
        tex.push(`\\begin{${env}}[${inline(title, 'tex')}]\n${inner.tex}\n\\end{${env}}`); html.push(`<aside class="${b.kind}"><b>${inline(title, 'html')}</b>${inner.html}</aside>`); break;
      }
      case 'steps': {
        const items = b.children.filter(c => c.kind === 'ol' || c.kind === 'ul').flatMap(c => c.items);
        tex.push(`\\begin{steps}\n${items.map(t => '\\item ' + inline(t, 'tex')).join('\n')}\n\\end{steps}`); html.push(`<ol class="steps">${items.map(t => `<li>${inline(t, 'html')}</li>`).join('')}</ol>`); break;
      }
      case 'problem': {
        const a = b.attrs, r = refs[a.id], save = ctx.S; ctx.S = newSession();
        const inner = await emitBlocks(b.children, ctx); ctx.S = save;
        tex.push(`\\begin{mlproblem}{${r.number}}{${a.grade}}{${inline(a.title || '', 'tex')}}{${inline(a.source || '', 'tex')}}\\label{prob:${a.id}}\n${inner.tex}\n\\par\\hfill{\\small\\sffamily\\color{mpmute}Solution: page~\\pageref{sol:${a.id}}}\n\\end{mlproblem}`);
        html.push(`<section class="prob" id="prob-${a.id}" data-grade="${a.grade}"><header><b>Problem ${r.number}</b><span class="grade g${a.grade}" title="${GRADES[a.grade]}">${'●'.repeat(Math.min(3, a.grade))}${a.grade === '4' ? '★' : ''} ${GRADES[a.grade]}</span><span class="pt">${inline(a.title || '', 'html')}</span>${a.source ? `<i>${inline(a.source, 'html')}</i>` : ''}</header>${inner.html}<a class="tosol" href="#sol-${a.id}" data-ref="sol-${a.id}">Solution ▸</a></section>`);
        ctx.problems.push({ id: a.id, number: r.number, grade: +a.grade, title: a.title });
        break;
      }
      case 'solution': {
        const id = b.attrs.of, r = refs[id]; if (!r) throw new Error(`${where}: a solution of an unknown problem ${id}`);
        const save = ctx.S; ctx.S = newSession(); const inner = await emitBlocks(b.children, ctx); ctx.S = save;
        tex.push(`\\begin{mlsolution}{${r.number}}{${r.grade}}{${inline(r.title || '', 'tex')}}\\label{sol:${id}}\n${inner.tex}\n\\end{mlsolution}`);
        html.push(`<section class="sol" id="sol-${id}"><header><b>Solution ${r.number}</b><span class="grade g${r.grade}">${'●'.repeat(Math.min(3, r.grade))}${r.grade === 4 ? '★' : ''}</span><span class="pt">${inline(r.title || '', 'html')}</span><a href="#prob-${id}" data-ref="prob-${id}">◂ Problem</a></header>${inner.html}</section>`);
        break;
      }
      default: throw new Error(`${where}: unknown block ${b.kind}`);
    }
  }
  return { tex: tex.join('\n\n'), html: html.join('\n') };
}
const slug = s => s.toLowerCase().replace(/[^\w]+/g, '-').replace(/^-|-$/g, '').slice(0, 48);

/* ================= the book ================= */
const chapters = [];
let chNo = 0;
for (const part of book.parts) for (const file of part.chapters) {
  const text = readFileSync(join(here, 'chapters', file), 'utf8'), blocks = parse(text, file);
  const h1 = blocks.find(b => b.kind === 'h1'); if (!h1) throw new Error(`${file}: no # title`);
  chapters.push({ part: part.title, file, blocks, title: h1.text, no: ++chNo, status: (text.match(/^<!--\s*status:\s*(\w+)/m) || [])[1] || 'ready' });
}
// number the problems: chapter.n
for (const ch of chapters) { let n = 0; const walk = bs => { for (const b of bs) { if (b.kind === 'problem') { const a = b.attrs; if (refs[a.id]) throw new Error(`problem ${a.id} defined twice`); refs[a.id] = { number: `${ch.no}.${++n}`, grade: +a.grade, title: a.title }; if (!GRADES[a.grade]) throw new Error(`problem ${a.id}: grade must be 1 to 4`); } if (b.children) walk(b.children); } }; walk(ch.blocks); }

const built = new Date().toISOString().slice(0, 10);
const out = { title: book.title, subtitle: book.subtitle, grades: GRADES, parts: [], figures: FIGS };
const texParts = [];
let lastPart = null;
for (const ch of chapters) {
  const ctx = { file: ch.file, toc: [], files: {}, problems: [], S: null };
  const body = await emitBlocks(ch.blocks.filter(b => b.kind !== 'h1'), ctx);
  if (ch.part !== lastPart) { texParts.push(`\\part{${inline(ch.part, 'tex')}}`); out.parts.push({ title: ch.part, chapters: [] }); lastPart = ch.part; }
  texParts.push(`\\chapter{${inline(ch.title, 'tex')}}\\label{ch:${ch.file.replace(/\.md$/, '')}}\n${body.tex}`);
  out.parts[out.parts.length - 1].chapters.push({ no: ch.no, id: ch.file.replace(/\.md$/, ''), title: ch.title, status: ch.status, toc: ctx.toc, problems: ctx.problems, html: body.html, files: ctx.files });
}
// appendix: the functions the MATLAB tab knows
const names = Object.keys(BUILTINS).filter(n => /^[a-z]\w*$/i.test(n)).sort((a, b) => a.toLowerCase().localeCompare(b.toLowerCase()));
const fnTex = `\\chapter{Functions Available}\\label{ch:functions}\nThe MATLAB tab knows these ${names.length} functions and commands (generated from the engine when this book was built).\n\n\\begin{fnlist}\n${names.map(n => `\\mlcode{${texEsc(n)}}`).join(' \\textperiodcentered\\ ')}\n\\end{fnlist}`;
out.functions = names;

const intro = readFileSync(join(here, 'intro.tex'), 'utf8');
const tex = `% Generated by docs/handbooks/matlab/build.mjs — do not edit; edit the chapters instead.
${intro.replace('%%TITLE%%', texEsc(book.title)).replace('%%SUBTITLE%%', texEsc(book.subtitle)).replace('%%DATE%%', built)}
\\mainmatter
${texParts.join('\n\n')}
\\appendix
${fnTex}
\\end{document}
`;
mkdirSync(join(here, '..', 'generated'), { recursive: true });
writeFileSync(join(here, '..', 'generated', 'matlab-book.tex'), tex);
mkdirSync(join(root, 'js', 'manuals'), { recursive: true });
writeFileSync(join(root, 'js', 'manuals', 'matlab-handbook.js'), `// Generated by docs/handbooks/matlab/build.mjs from docs/handbooks/matlab/chapters — do not edit.\nexport default ${JSON.stringify(out)};\n`);
writeFileSync(join(here, 'figures.json'), JSON.stringify(FIGS));
const nEx = (tex.match(/\\begin\{session\}/g) || []).length, nProb = Object.keys(refs).length;
const missing = Object.keys(FIGS).filter(f => !existsSync(join(here, 'figures', f + '.png')));
console.log(`MATLAB handbook: ${chapters.length} chapters, ${nEx} examples run, ${nProb} problems, ${Object.keys(FIGS).length} figures${missing.length ? ` (${missing.length} without PNG: run render-figures.py)` : ''}`);
