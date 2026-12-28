// The SPICE tab: a netlist editor, the simulator of js/spice, and plots in the manner of Probe.
import { simulate, curve, unitOf, at, readProbe, toCSV, eng } from '../spice/index.js';
import { EXAMPLES } from '../spice/examples.js';
import { FILES, loadFiles, putFile, dropFile, isNetlist } from '../spice/store.js';
import { resultStruct, runStruct } from '../spice/matlab.js';
import { matlabInterp } from '../apl/bridge.js';
import { drawFigure } from './mlfigure.js';

const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const COLORS = ['#0072bd', '#d95319', '#7e2f8e', '#77ac30', '#a2142f', '#4dbeee', '#edb120'], LINES = ['-', '--', ':', '-.'];
const TYPES = { tran: 'Transient', ac: 'AC', dc: 'DC sweep', noise: 'Noise', op: 'Bias point', report: 'Report' };
const st = { name: 'rc.cir', text: EXAMPLES[1].text, R: null, view: null, traces: {}, show: EXAMPLES[1].show, imported: [], logy: false, running: false, stop: false, err: 0, msgs: [], pin: null, stale: false };
try { const s = JSON.parse(localStorage.getItem('mp15-spice') || 'null'); if (s && s.text) { st.name = s.name; st.text = s.text; st.show = s.show || null; } } catch { /* first visit */ }
const remember = () => { try { localStorage.setItem('mp15-spice', JSON.stringify({ name: st.name, text: st.text, show: st.show })); } catch { /* private mode */ } };

/** #spice/buck opens the tab with that example */
export function spiceRoute(h) { const m = /^#spice\/([\w-]+)/.exec(h || ''); if (!m) return false; const e = EXAMPLES.find(x => x.id === m[1]); if (e) { useExample(e); } return true; }
function useExample(e) { Object.assign(st, { name: `${e.id}.cir`, text: e.text, show: e.show || null, R: null, view: null, traces: {}, err: 0, msgs: [], pin: null, stale: false, imported: [] }); remember(); }

export function mountSpice(root) {
  root.innerHTML = `
    <div class="sp">
      <div class="spbar">
        <select id="spex" aria-label="Example circuits"><option value="">Examples…</option>${EXAMPLES.map(e => `<option value="${e.id}">${esc(e.title)}</option>`).join('')}</select>
        <label class="btn" title="Netlists (.cir), libraries (.lib) and traces exported from Probe (.csv, .txt, .csd, .out)">Load files…<input type="file" id="spfile" multiple hidden></label>
        <button class="btn" id="spnew" type="button">New</button>
        <span class="spfiles" id="spfiles"></span>
      </div>
      <div class="spmain">
        <div class="spleft">
          <div class="sphead"><input id="spname" spellcheck="false" aria-label="Netlist file name"><button class="btn sprun" id="sprun" type="button" title="Ctrl+Enter">▶ Run</button><button class="btn" id="spstop" type="button" hidden>■ Stop</button><button class="btn" id="spdl" type="button" title="Download this netlist; PSpice A/D opens .cir files">⇩ .cir</button></div>
          <div class="spcode"><pre class="spgut" id="spgut" aria-hidden="true"></pre><textarea id="spsrc" spellcheck="false" wrap="off" aria-label="Netlist"></textarea></div>
          <div class="spmsg" id="spmsg" aria-live="polite"></div>
        </div>
        <div class="spright" id="spright"></div>
      </div>
      <details class="sphelp"><summary>What it understands</summary>
        <p><b>Netlists</b> follow PSpice: the first line is the title, <code>*</code> and <code>;</code> start comments, <code>+</code> continues a line, and values take <code>T G MEG K M U N P F</code> (M is milli, MEG is mega).</p>
        <p><b>Elements:</b> R, C, L, K, V and I (DC, AC, PULSE, SIN, PWL, EXP, SFFM), E, G, F, H (gain, POLY, VALUE, TABLE), D, Q (Gummel–Poon), M (level 1), J, S, W, T (lossless), X.</p>
        <p><b>Commands:</b> <code>.OP .DC .AC .TRAN .TF .NOISE .FOUR .STEP .TEMP .PARAM .FUNC .MODEL .SUBCKT .LIB .INC .IC .NODESET .OPTIONS .PRINT</code>. Not available: LAPLACE sources, .MC and .WCASE, digital parts, BSIM MOSFETs, magnetic cores.</p>
        <p><b>Traces</b> are written as in Probe: <code>V(out)</code>, <code>V(a,b)</code>, <code>I(R1)</code>, <code>IC(Q1)</code>, <code>VBE(Q1)</code>, <code>DB(V(out))</code>, <code>P(V(out))</code>, <code>V(out)*I(RL)</code>, <code>W(R1)</code>, <code>AVG( ) RMS( ) D( ) S( )</code>. Move over the plot to read values; click to set a second cursor.</p>
        <p><b>With PSpice:</b> download the netlist and open it in PSpice A/D. In Probe, export the traces as text or CSV and load the file here: matching traces are drawn dashed over these results, with the largest difference. Load your own <code>.lib</code> files for real parts.</p>
        <p><b>In the MATLAB tab:</b> <code>R = spice('rc.cir'); plot(R.tran.time, R.tran.V_out)</code>, <code>spicetrace(R.ac, 'DB(V(out))')</code>, <code>P = spiceread('probe.csv')</code>.</p>
        <p><b>Method:</b> transients use a third-order L-stable Runge–Kutta formula (SDIRK3) with automatic steps. <code>.OPTIONS METHOD=TRAP</code>, <code>GEAR</code> or <code>BE</code> selects the classical formulas, to compare them; <code>RELTOL</code> sets the accuracy.</p>
      </details>
    </div>`;
  const $ = s => root.querySelector(s), src = $('#spsrc');
  src.value = st.text; $('#spname').value = st.name;

  /* ---------- editor ---------- */
  function gutter() { const n = src.value.split('\n').length; $('#spgut').innerHTML = Array.from({ length: n }, (_, k) => { const m = st.msgs.find(q => q.line === k + 1), c = k + 1 === st.err ? 'err' : m && m.level === 'warn' ? 'warn' : ''; return `<span${c ? ` class="${c}"` : ''}>${k + 1}</span>`; }).join('\n') + '\n'; $('#spgut').scrollTop = src.scrollTop; }
  function messages() { $('#spmsg').innerHTML = st.msgs.map(m => `<button type="button" class="sp-${m.level}" ${m.line ? `data-line="${m.line}"` : 'disabled'}>${m.line ? `<b>Line ${m.line}</b> ` : ''}${esc(m.text)}</button>`).join(''); }
  function goLine(n) { const L = src.value.split('\n'); let a = 0; for (let k = 0; k < n - 1 && k < L.length; k++) a += L[k].length + 1; src.focus({ preventScroll: true }); src.setSelectionRange(a, a + (L[n - 1] || '').length); src.scrollTop = Math.max(0, (n - 5) * 20); }
  $('#spmsg').onclick = e => { const b = e.target.closest('[data-line]'); if (b) goLine(+b.dataset.line); };
  src.oninput = () => { st.text = src.value; if (st.err || st.msgs.length) { st.err = 0; st.msgs = []; messages(); } gutter(); if (!st.stale && st.R) { st.stale = true; const s = $('#spstale'); if (s) s.hidden = false; } remember(); };
  src.onscroll = () => { $('#spgut').scrollTop = src.scrollTop; };
  src.onkeydown = e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); run(); } };
  $('#spname').onchange = () => { let n = $('#spname').value.trim() || 'circuit.cir'; if (!isNetlist(n)) n += '.cir'; const old = st.name; st.name = n; $('#spname').value = n; if (FILES[old] !== undefined && old !== n) dropFile(old); keepFile(); };
  function keepFile() { putFile(st.name, st.text); remember(); chips(); }
  function chips() {
    $('#spfiles').innerHTML = Object.keys(FILES).sort((a, b) => a.localeCompare(b)).map(n => `<span class="mlchip${n === st.name ? ' on' : ''}"><button type="button" data-open="${esc(n)}" title="${isNetlist(n) ? 'Open' : 'Library'} ${esc(n)}"${isNetlist(n) ? '' : ' disabled'}>${esc(n)}</button><button type="button" data-del="${esc(n)}" aria-label="Remove ${esc(n)}">×</button></span>`).join('') +
      st.imported.map((r, k) => `<span class="mlchip data"><button type="button" disabled title="Traces from a file">${esc(r.label)}</button><button type="button" data-imp="${k}" aria-label="Remove ${esc(r.label)}">×</button></span>`).join('');
  }
  $('#spfiles').onclick = async e => {
    const o = e.target.closest('[data-open]'), d = e.target.closest('[data-del]'), i = e.target.closest('[data-imp]');
    if (o) open(o.dataset.open, FILES[o.dataset.open]); if (d) { await dropFile(d.dataset.del); chips(); } if (i) { st.imported.splice(+i.dataset.imp, 1); chips(); results(); }
  };
  function open(name, text, show = null) { Object.assign(st, { name, text, show, R: null, view: null, traces: {}, err: 0, msgs: [], pin: null, stale: false, imported: [] }); src.value = text; $('#spname').value = name; src.scrollTop = 0; remember(); gutter(); messages(); chips(); results(); }
  $('#spex').onchange = e => { const x = EXAMPLES.find(q => q.id === e.target.value); e.target.value = ''; if (!x) return; open(`${x.id}.cir`, x.text, x.show); run(); };
  $('#spnew').onclick = () => { let k = 1; while (FILES[`circuit${k}.cir`] !== undefined) k++; open(`circuit${k}.cir`, 'My circuit\nV1  1 0  10\nR1  1 2  1k\nR2  2 0  1k\n.OP\n.END\n'); src.focus(); };
  const save = (name, text, type = 'text/plain') => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); };
  $('#spdl').onclick = () => save(st.name, st.text.replace(/\r?\n/g, '\r\n'));
  $('#spfile').onchange = async e => {
    st.msgs = []; let first = null;
    for (const f of [...e.target.files]) {
      const t = await f.text(), data = /\.(csv|csd|out|prn|tsv|dat)$/i.test(f.name) || (/\.txt$/i.test(f.name) && !/^\s*\.(model|subckt)/im.test(t));
      if (data) { try { const r = readProbe(t, f.name); st.imported.push(...r); st.msgs.push({ level: 'info', line: 0, text: `${f.name}: ${r.map(q => `${q.x.length} points of ${[...q.col.keys()].join(', ')}`).join('; ')}` }); if (!st.R) st.view = null; else if (r[0]) st.view = typeOf(r[0]); } catch (x) { st.msgs.push({ level: 'error', line: 0, text: x.message }); } }
      else { await putFile(f.name, t); if (isNetlist(f.name)) first = first || f.name; else st.msgs.push({ level: 'info', line: 0, text: `Library ${f.name} loaded` }); }
    }
    e.target.value = ''; const m = st.msgs, d = st.imported; if (first) { open(first, FILES[first]); st.msgs = m; st.imported = d; } chips(); messages(); results();
  };

  /* ---------- running ---------- */
  async function run() {
    if (st.running) return; st.running = true; st.stop = false; st.err = 0; st.msgs = []; messages(); gutter(); $('#sprun').disabled = true; $('#spstop').hidden = false; await loadFiles(); let last = performance.now();
    const text = st.text, name = st.name;
    try {
      if (!EXAMPLES.some(x => `${x.id}.cir` === name && x.text === text)) await putFile(name, text); chips();
      const R = await simulate(text, { files: FILES, tick: async p => { if (performance.now() - last > 40) { if (p !== undefined && $('#sprun')) $('#sprun').textContent = `${Math.round(100 * p)} %`; await new Promise(r => setTimeout(r, 0)); last = performance.now(); if (st.stop) throw new Error('Stopped'); } } });
      st.R = R; st.stale = false; st.pin = null; st.msgs = R.notes; const have = views(); if (!have.includes(st.view)) st.view = have[0];
    } catch (e) { st.err = e.line || 0; st.msgs = [{ level: 'error', line: e.line || 0, text: e.message }]; if (e.line) goLine(e.line); if (!('line' in e) && e.message !== 'Stopped') console.error(e); }
    finally { st.running = false; if ($('#sprun')) { $('#sprun').disabled = false; $('#sprun').textContent = '▶ Run'; $('#spstop').hidden = true; messages(); gutter(); results(); } }
  }
  $('#sprun').onclick = run; $('#spstop').onclick = () => { st.stop = true; };

  /* ---------- results ---------- */
  const typeOf = r => (r.type === 'acdata' ? 'ac' : r.type), runsOf = t => (st.R ? st.R.runs.filter(r => r.type === t) : []), importsOf = t => st.imported.filter(r => typeOf(r) === t);
  const views = () => ['tran', 'ac', 'dc', 'noise'].filter(t => runsOf(t).length || importsOf(t).length).concat(st.R && st.R.ops.length ? ['op'] : [], st.R ? ['report'] : []);
  const works = (r, e) => { try { curve(r, e); return true; } catch { return false; } };
  function tracesOf(t) {
    if (st.traces[t]) return st.traces[t]; const r = runsOf(t)[0] || importsOf(t)[0]; let L = [...(st.R && st.R.want[t] || []), ...(st.show && st.show[t] || [])].filter((e, k, a) => a.indexOf(e) === k && works(r, e)).slice(0, 6);
    if (!L.length) { const n = r.names(), v = n.filter(x => /^V\(/.test(x) && !x.includes('.')), out = v.find(x => /^V\((out|o|vout)\)$/i.test(x)) || v[v.length - 1] || n[0]; L = r.imported ? n.slice(0, 4) : t === 'ac' ? [`DB(${out})`, `P(${out})`] : t === 'noise' ? n : [out]; }
    return (st.traces[t] = L);
  }
  function results() {
    const box = $('#spright'), V = views(); if (!V.includes(st.view)) st.view = V[0]; if (!V.length) { box.innerHTML = `<div class="spempty"><p>Press <b>▶ Run</b> (or Ctrl+Enter) to simulate this netlist.</p><p>Or choose one of the example circuits above.</p></div>`; return; }
    const t = st.view;
    box.innerHTML = `<div class="sptabs" role="tablist">${V.map(v => `<button type="button" role="tab" data-view="${v}" aria-selected="${v === t}">${TYPES[v]}</button>`).join('')}<span id="spstale" class="spstale"${st.stale ? '' : ' hidden'}>netlist changed since this run</span></div><div id="spview"></div>`;
    box.querySelector('.sptabs').onclick = e => { const b = e.target.closest('[data-view]'); if (b) { st.view = b.dataset.view; st.pin = null; results(); } };
    if (t === 'report') { $('#spview').innerHTML = `<div class="sptools"><button class="btn" type="button" id="spsaveout">Save .out</button></div><pre class="spout">${esc(st.R.text)}</pre>`; $('#spsaveout').onclick = () => save(st.name.replace(/\.\w+$/, '') + '.out', st.R.text); }
    else if (t === 'op') bias(); else plot(t);
  }
  function bias() {
    $('#spview').innerHTML = `<div class="spop">${st.R.ops.map(o => `${o.label ? `<h4>${esc(o.label)}</h4>` : ''}<div class="spopgrid"><table><tr><th>Node</th><th>Voltage</th></tr>${o.nodes.map(([n, v]) => `<tr><td>${esc(n)}</td><td>${esc(eng(v, 'V', 5))}</td></tr>`).join('')}</table>
      <table><tr><th>Source</th><th>Current</th></tr>${o.sources.map(([n, v]) => `<tr><td>${esc(n)}</td><td>${esc(eng(v, 'A'))}</td></tr>`).join('')}<tr><td>Total power</td><td>${esc(eng(o.power, 'W'))}</td></tr></table></div>
      ${o.devices.map(d => `<table class="spdev"><tr><th colspan="2">${esc(d.name)} <i>${esc(d.model)}</i></th></tr>${Object.entries(d.op).map(([k, v]) => `<tr><td>${k}</td><td>${esc(eng(v, /^I/.test(k) ? 'A' : /^V/.test(k) ? 'V' : /^G/.test(k) ? 'S' : /^R/.test(k) ? 'Ω' : /^C/.test(k) ? 'F' : k === 'FT' ? 'Hz' : ''))}</td></tr>`).join('')}</table>`).join('')}`).join('')}<div class="sptools"><button class="btn" type="button" id="spmat2">To MATLAB</button><span id="spsent"></span></div></div>`; $('#spmat2').onclick = toMatlab;
  }
  function toMatlab() { const I = matlabInterp(); if (!I) return; if (st.R) I.base.vars.set('R', resultStruct(st.R)); st.imported.forEach((r, k) => I.base.vars.set(k ? `P${k + 1}` : 'P', runStruct(r))); const t = runsOf('tran').length ? 'R.tran.time' : runsOf('ac').length ? 'R.ac.freq' : runsOf('dc').length ? 'R.dc' : 'R.op'; const s = $('#spsent'); if (s) s.innerHTML = st.R ? `Sent as <code>R</code>${st.imported.length ? ' and <code>P</code>' : ''}. In the MATLAB tab try <code>${t}</code>` : 'Sent as <code>P</code>'; }

  const scaleOf = m => { if (!(m > 0) || !Number.isFinite(m)) return [1, '']; const e = Math.max(-18, Math.min(12, Math.floor(Math.log10(m) / 3 + 1e-9) * 3)); return [10 ** -e, { '-18': 'a', '-15': 'f', '-12': 'p', '-9': 'n', '-6': 'µ', '-3': 'm', 0: '', 3: 'k', 6: 'M', 9: 'G', 12: 'T' }[e]]; };
  const absmax = y => { let m = 0; for (const v of y) if (Math.abs(v) > m && Number.isFinite(v)) m = Math.abs(v); return m; };
  function plot(t) {
    const T = tracesOf(t), own = runsOf(t), imp = importsOf(t), runs = [...own, ...imp], names = [...new Set(runs.flatMap(r => r.names()))];
    $('#spview').innerHTML = `<div class="spplot" id="spplot"><canvas id="spcv" tabindex="0" aria-label="Plot of ${esc(T.join(', '))}"></canvas><div class="spcur" id="spcur" hidden></div><div class="spcur pin" id="sppin" hidden></div></div>
      <div class="spread" id="spread" aria-live="off"></div><div class="spdiff" id="spdiff"></div>
      <div class="sptraces">${T.map((e, k) => `<span class="mlchip"><button type="button" data-edit="${k}" title="Edit this trace">${esc(e)}</button><button type="button" data-rm="${k}" aria-label="Remove ${esc(e)}">×</button></span>`).join('')}
        <input id="spadd" list="splist" spellcheck="false" placeholder="Add a trace, e.g. ${t === 'ac' ? 'DB(V(out))' : 'V(out)*I(RL)'}" aria-label="Add a trace"><datalist id="splist">${names.map(n => `<option value="${esc(n)}">`).join('')}</datalist></div>
      <div class="sptools"><label><input type="checkbox" id="splogy"${st.logy ? ' checked' : ''}> log y</label><button class="btn" type="button" id="sppng">Save PNG</button><button class="btn" type="button" id="spcsv">Save CSV</button><button class="btn" type="button" id="spmat">To MATLAB</button><span id="spsent"></span></div>`;
    // the curves, grouped into panels by unit
    const panels = [], add = (u, c) => { let p = panels.find(q => q.unit === u); if (!p) panels.push(p = { unit: u, cs: [] }); p.cs.push(c); }, diffs = [];
    T.forEach((e, k) => {
      own.forEach((r, j) => { let y; try { y = curve(r, e); } catch { return; } add(unitOf(e), { r, e, y, x: r.x, name: own.length > 1 ? `${T.length > 1 ? e + '  ' : ''}${r.label}` : e, color: COLORS[(own.length > 1 ? j : k) % COLORS.length], line: own.length > 1 ? LINES[k % 4] : '-' }); });
      imp.forEach((r, j) => { let y; try { y = curve(r, e); } catch { return; } add(unitOf(e), { r, e, y, x: r.x, name: `${e}  ${r.label}`, color: own.length ? '#222222' : COLORS[(k + j) % COLORS.length], line: own.length ? '--' : '-', width: 1.2 });
        if (own.length === 1 && works(own[0], e)) { const o = own[0], yo = curve(o, e); let m = 0, w = 0; for (let i = 0; i < r.x.length; i++) { if (r.x[i] < o.x[0] || r.x[i] > o.x[o.x.length - 1]) continue; const d = Math.abs(y[i] - at(o.x, yo, r.x[i])); if (d > m) { m = d; w = r.x[i]; } } diffs.push(`${e}: largest difference from ${r.label} is ${eng(m, unitOf(e))}, at ${eng(w, r.xunit)} (${(100 * m / (absmax(y) || 1)).toPrecision(2)} % of full scale)`); } });
    });
    $('#spdiff').textContent = diffs.join('\n');
    const rx = runs[0], log = t === 'ac' || t === 'noise', [sx, px] = log ? [1, ''] : scaleOf(Math.max(...runs.map(r => absmax(r.x)))), xu = rx.xunit || '';
    const fig = { rows: Math.max(1, panels.length), cols: 1, axes: new Map() };
    panels.forEach((p, k) => { const [sy, py] = p.unit === 'dB' || p.unit === '°' ? [1, ''] : scaleOf(Math.max(...p.cs.map(c => absmax(c.y)))); p.sy = sy; const ax = { cells: [k + 1], hold: false, title: '', grid: true, axis: null, logx: log, logy: st.logy && p.unit !== 'dB' && p.unit !== '°', xlabel: k === panels.length - 1 ? `${rx.xname}${xu ? ` (${px}${xu})` : ''}` : '', ylabel: p.unit ? `${py}${p.unit}` : sy === 1 ? '' : `×10^{${Math.round(-Math.log10(sy))}}`, legendBest: true, legend: null, series: p.cs.map(c => ({ x: sx === 1 ? c.x : c.x.map(v => v * sx), y: c.y.map(v => v * sy), color: c.color, line: c.line, width: c.width || 1.6, marker: c.x.length === 1 ? 'o' : null })) }; if (p.cs.length <= 8 && (p.cs.length > 1 || panels.length > 1)) ax.legend = p.cs.map(c => c.name.replace(/([_^])/g, '\\$1')); else if (p.cs.length === 1) ax.title = p.cs[0].name.replace(/([_^])/g, '\\$1'); p.ax = ax; fig.axes.set(String(k + 1), ax); });
    const cv = $('#spcv'), host = $('#spplot'), draw = () => { if (panels.length) drawFigure(cv, fig); };
    draw(); if (!panels.length) $('#spread').textContent = T.length ? 'None of these traces exist in this result.' : 'Add a trace below.';
    /* cursors: hover reads values, a click pins a second cursor */
    const box = () => panels[0] && panels[0].ax.box, xAt = px0 => { const b = box(); const u = b.x0 + (px0 - b.L) / (b.R - b.L) * (b.x1 - b.x0); return (log ? 10 ** u : u) / sx; }, pxAt = x => { const b = box(), u = log ? Math.log10(x) : x * sx; return b.L + (u - b.x0) / (b.x1 - b.x0) * (b.R - b.L); };
    const lineAt = (el, x) => { const b = box(), last = panels[panels.length - 1].ax.box; el.hidden = x === null; if (x !== null) { el.style.left = `${pxAt(x)}px`; el.style.top = `${b.T}px`; el.style.height = `${last.B - b.T}px`; } };
    const all = panels.flatMap(p => p.cs.map(c => ({ ...c, u: p.unit })));
    function read(x) { const pin = st.pin; lineAt($('#sppin'), pin); lineAt($('#spcur'), x); const u = x ?? pin; if (u === null) { $('#spread').innerHTML = all.length ? '<span class="hint">Move over the plot to read values. Click to pin a cursor.</span>' : ''; return; }
      const two = pin !== null && x !== null, xt = v => eng(v, xu, 5); $('#spread').innerHTML = `<table><tr><th>${esc(rx.xname)}</th><td>${esc(xt(u))}</td>${two ? `<td>${esc(xt(pin))}</td><td>Δ ${esc(xt(u - pin))}</td>` : ''}</tr>${all.slice(0, 10).map(c => { const a = at(c.x, c.y, u), b = two ? at(c.x, c.y, pin) : 0, f = v => (c.u === 'dB' || c.u === '°' ? `${v.toFixed(3)} ${c.u}` : eng(v, c.u, 5)); return `<tr><th><i style="background:${c.color}"></i>${esc(c.name)}</th><td>${esc(f(a))}</td>${two ? `<td>${esc(f(b))}</td><td>Δ ${esc(f(a - b))}</td>` : ''}</tr>`; }).join('')}</table>`; }
    const clampX = x => { const a = rx.x[0], b = rx.x[rx.x.length - 1]; return Math.max(Math.min(a, b), Math.min(Math.max(a, b), x)); };
    if (panels.length) { cv.onpointermove = e => { const r = cv.getBoundingClientRect(); read(clampX(xAt(e.clientX - r.left))); }; cv.onpointerleave = () => read(null); cv.onclick = e => { const r = cv.getBoundingClientRect(), x = clampX(xAt(e.clientX - r.left)); st.pin = st.pin !== null && Math.abs(pxAt(st.pin) - (e.clientX - r.left)) < 6 ? null : x; read(x); }; read(null); }
    if (window.ResizeObserver) { let w = host.clientWidth; const ro = new ResizeObserver(() => { if (!host.isConnected) return ro.disconnect(); if (Math.abs(host.clientWidth - w) > 2) { w = host.clientWidth; draw(); read(null); } }); ro.observe(host); }
    const again = () => { st.traces[t] = T; plot(t); };
    root.querySelector('.sptraces').onclick = e => { const r = e.target.closest('[data-rm]'), d = e.target.closest('[data-edit]'); if (r) { T.splice(+r.dataset.rm, 1); again(); } if (d) { const [x] = T.splice(+d.dataset.edit, 1); again(); $('#spadd').value = x; $('#spadd').focus(); } };
    $('#spadd').onkeydown = e => { if (e.key !== 'Enter') return; const v = e.target.value.trim(); if (!v) return; const bad = runs.map(r => { try { curve(r, v); return null; } catch (x) { return x.message; } }); if (bad.every(Boolean)) { $('#spsent').textContent = bad[0]; return; } if (!T.includes(v)) T.push(v); again(); $('#spadd').focus(); };
    $('#splogy').onchange = e => { st.logy = e.target.checked; plot(t); };
    $('#sppng').onclick = () => { const c = document.createElement('canvas'); c.style.width = '1000px'; document.body.appendChild(c); try { drawFigure(c, fig, 1000); const a = document.createElement('a'); a.href = c.toDataURL('image/png'); a.download = `${st.name.replace(/\.\w+$/, '')}-${t}.png`; a.click(); } finally { c.remove(); draw(); } };
    $('#spcsv').onclick = () => { const parts = runs.map(r => { const c = T.filter(e => works(r, e)).map(e => ({ name: e, y: curve(r, e) })); return c.length ? `${runs.length > 1 && r.label ? `# ${r.label}\n` : ''}${toCSV(r, c)}` : ''; }).filter(Boolean); save(`${st.name.replace(/\.\w+$/, '')}-${t}.csv`, parts.join('\n'), 'text/csv'); };
    $('#spmat').onclick = toMatlab;
  }
  gutter(); messages(); results(); loadFiles().then(() => { if ($('#spfiles')) chips(); });
}
