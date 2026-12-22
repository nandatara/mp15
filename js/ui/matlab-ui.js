// The MATLAB tab: a command window, .m files kept in this browser, an editor, and a figure.
// Programs run in js/matlab (IEEE double, as MATLAB). input() waits for a line typed in the command window.
import { Interp } from '../matlab/interp.js';
import { MError } from '../matlab/value.js';
import { registerMatlab } from '../apl/bridge.js';

/* ---------- files in IndexedDB ---------- */
const idb = () => new Promise((res, rej) => { const r = indexedDB.open('mp15-matlab', 1); r.onupgradeneeded = () => r.result.createObjectStore('files'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
async function dbAll() { const db = await idb(); return new Promise((res, rej) => { const t = db.transaction('files', 'readonly'), s = t.objectStore('files'), out = {}; const q = s.openCursor(); q.onsuccess = () => { const c = q.result; if (c) { out[c.key] = c.value; c.continue(); } else res(out); }; q.onerror = () => rej(q.error); }); }
async function dbPut(name, src) { const db = await idb(); return new Promise((res, rej) => { const t = db.transaction('files', 'readwrite'); t.objectStore('files').put(src, name); t.oncomplete = res; t.onerror = () => rej(t.error); }); }
async function dbDel(name) { const db = await idb(); return new Promise(res => { const t = db.transaction('files', 'readwrite'); t.objectStore('files').delete(name); t.oncomplete = res; }); }

let I = null, files = {}, loaded = null;
let transcript = [];            // { kind: 'in' | 'out' | 'err', text }
const history = []; let hpos = 0;
let running = false, pendingInput = null, current = null, errLine = 0;
let UI = null;                  // the mounted tab's drawing functions (the tab is rebuilt when you come back to it)
function write(kind, text) {
  const last = transcript[transcript.length - 1];
  if (last && last.kind === kind && kind !== 'in') last.text += text; else transcript.push({ kind, text });
  if (transcript.length > 600) transcript = transcript.slice(-400);
  UI && UI.draw();
}
const esc = s => String(s).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));

/** the page's MATLAB interpreter, made on first use (by this tab or by ⎕MATLAB in the APL tab) */
function getInterp() {
  if (!I) {
    try { const t = localStorage.getItem('mp15-matlab-transcript'); if (t) transcript = JSON.parse(t).slice(-300); } catch (e) { /* none */ }
    I = new Interp({
      out: s => write('out', s),
      input: p => new Promise(res => { write('out', p); pendingInput = { prompt: p, res }; UI && UI.prompt(); }),
      figure: () => { UI && UI.drawFig(); },
      savePng: name => UI && UI.savePng(name),
      clc: () => { transcript = []; UI && UI.draw(); },
    });
    loaded = dbAll().then(all => { files = all; for (const [n, s] of Object.entries(all)) I.addFile(n, s); UI && UI.drawFiles(); }).catch(() => {});
  }
  return I;
}
registerMatlab(getInterp);

export function mountMatlab(root) {
  getInterp();
  root.innerHTML = `
    <div class="ml">
      <div class="mlbar">
        <label class="btn mlload">Load .m files…<input type="file" id="mlfiles" accept=".m,text/plain" multiple hidden></label>
        <button class="btn" id="mlnew" type="button">New file</button>
        <button class="btn" id="mlstop" type="button" hidden>■ Stop</button>
        <button class="btn" id="mlsavesess" type="button" title="Download the command window as a text file">Save session</button>
        <span class="mlfiles" id="mlfilelist"></span>
      </div>
      <div class="mlmain">
        <div class="mlleft">
          <div class="mlsess" id="mlsess" aria-live="polite"></div>
          <div class="mlin"><span class="mlprompt" id="mlprompt">&gt;&gt;</span>
            <textarea id="mlinput" rows="1" spellcheck="false" autocomplete="off" aria-label="MATLAB command"
              placeholder="Type a command and press Enter.   x = linspace(0,2*pi);  plot(x, sin(x))   or the name of a loaded .m file"></textarea></div>
        </div>
        <div class="mlright" id="mlright">
          <div class="mlfig" id="mlfigbox" hidden>
            <div class="mlfighead"><span id="mlfigtabs"></span><button class="btn" id="mlpng" type="button" title="Download this figure as a PNG image">Save PNG</button></div>
            <canvas id="mlfig" width="640" height="440"></canvas></div>
          <div class="mledit" id="mledit" hidden>
            <div class="mledithead"><input id="mlname" spellcheck="false" aria-label="File name"><span>.m</span>
              <button class="btn" id="mlsave" type="button">Save</button><button class="btn" id="mlrun" type="button">Save and run</button>
              <button class="btn" id="mlsection" type="button" title="Run the %% section where the cursor is (Ctrl+Enter)">Run section</button>
              <button class="btn" id="mldl" type="button" title="Download this file">⇩</button><button class="btn" id="mlclose" type="button">Close</button></div>
            <div class="mlcode"><pre class="mlgut" id="mlgut" aria-hidden="true"></pre><textarea id="mlsrc" spellcheck="false" wrap="off" aria-label="File contents"></textarea></div>
          </div>
        </div>
      </div>
      <p class="padnote"><b>MATLAB subset</b>, in IEEE double as MATLAB: scripts and function files (with subfunctions, nargin/nargout, varargin/varargout), anonymous functions, cells and structs, <code>if/for/while/switch/try</code>,
        <code>fprintf/sprintf/disp/num2str/input</code>, <code>\\ inv det lu chol qr eig norm cond</code>, <code>polyfit polyval roots conv interp1 spline</code>, <code>fzero fminbnd integral ode45</code>, and <code>plot/fplot/semilogy/stem/bar/stairs … subplot figure title xlabel ylabel legend grid hold axis saveas</code>; <code>digits(50)</code> runs the same programs in 50-digit decimal arithmetic (<code>digits(0)</code> returns to double); <code>apl('…')</code> evaluates APL.
        Loaded files stay in this browser. Type a file's name to run it; <code>type name</code> shows it, <code>help name</code> its comments. Esc or ■ Stop interrupts a running program. In the editor, <code>%%</code> lines divide a script into sections: Ctrl+Enter or <b>Run section</b> runs the one with the cursor; an error opens its file at the line.</p>
    </div>`;
  const $ = s => root.querySelector(s), inp = $('#mlinput'), sess = $('#mlsess');
  let raf = 0;
  const ui = {
    draw() {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        sess.innerHTML = transcript.map(t => `<span class="ml-${t.kind}">${esc(t.text)}</span>`).join('');
        sess.scrollTop = sess.scrollHeight;
        try { localStorage.setItem('mp15-matlab-transcript', JSON.stringify(transcript.slice(-300))); } catch (e) { /* quota */ }
      });
    },
    prompt() {
      $('#mlprompt').textContent = pendingInput ? '' : running ? '' : '>>';
      $('#mlstop').hidden = !running;
      inp.placeholder = pendingInput ? 'Type your answer and press Enter' : running ? 'Running…  (Esc stops it)' : 'Type a command and press Enter.   x = linspace(0,2*pi);  plot(x, sin(x))   or the name of a loaded .m file';
      if (pendingInput) inp.focus();
    },
    drawFiles() {
      const names = Object.keys(files).sort((a, b) => a.localeCompare(b));
      $('#mlfilelist').innerHTML = names.length ? names.map(n => `<span class="mlchip${current === n ? ' on' : ''}"><button type="button" data-open="${esc(n)}" title="Edit ${esc(n)}.m">${esc(n)}.m</button><button type="button" data-del="${esc(n)}" title="Remove ${esc(n)}.m from this browser" aria-label="Remove ${esc(n)}.m">×</button></span>`).join('') : '<span class="mlnone">No .m files loaded yet</span>';
    },
    drawFig() {
      const F = I.figs, f = F && I.cur !== undefined ? F.get(I.cur) : null;
      $('#mlfigbox').hidden = !f;
      if (!f) return;
      const ids = [...F.keys()].sort((a, b) => a - b);
      $('#mlfigtabs').innerHTML = ids.map(id => `<button type="button" data-fig="${id}" aria-pressed="${id === I.cur}">Figure ${id}</button>`).join('');
      drawFigure($('#mlfig'), f);
    },
    savePng(name) {
      const f = I.figs && I.figs.get(I.cur); if (!f) { write('err', 'There is no figure to save.\n'); return; }
      const cv = document.createElement('canvas'); cv.style.width = '900px'; document.body.appendChild(cv);
      try { drawFigure(cv, f, 900); const a = document.createElement('a'); a.href = cv.toDataURL('image/png'); a.download = name || `figure${f.id}.png`; a.click(); }
      finally { cv.remove(); }
    },
    gutter() {
      const t = $('#mlsrc'), n = t.value.split('\n').length;
      $('#mlgut').innerHTML = Array.from({ length: n }, (_, k) => `<span${k + 1 === errLine ? ' class="err"' : ''}>${k + 1}</span>`).join('\n') + '\n';
      $('#mlgut').scrollTop = t.scrollTop;
    },
  };
  UI = ui;

  const fit = () => { inp.style.height = 'auto'; inp.style.height = Math.min(220, inp.scrollHeight) + 'px'; };
  inp.oninput = fit;
  inp.onkeydown = e => {
    if (e.key === 'Escape' && running) { I.stop = true; return; }
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); submit(); return; }
    if (e.key === 'ArrowUp' && inp.selectionStart === 0 && history.length && !pendingInput) { e.preventDefault(); hpos = Math.max(0, hpos - 1); inp.value = history[hpos] || ''; fit(); return; }
    if (e.key === 'ArrowDown' && inp.selectionEnd === inp.value.length && history.length && !pendingInput) { e.preventDefault(); hpos = Math.min(history.length, hpos + 1); inp.value = history[hpos] || ''; fit(); return; }
  };
  function submit() {
    const text = inp.value;
    if (pendingInput) { const p = pendingInput; pendingInput = null; inp.value = ''; fit(); write('in', text + '\n'); p.res(text); ui.prompt(); return; }
    if (running) return;
    inp.value = ''; fit();
    if (text.trim()) history.push(text);
    hpos = history.length;
    write('in', text.split('\n').map((l, k) => (k ? '   ' : '>> ') + l).join('\n') + '\n');
    if (text.trim()) run(text);
  }
  async function run(text) {
    running = true; ui.prompt();
    try { await loaded; await I.evalText(text); }
    catch (e) {
      if (e instanceof MError) {
        const w = e.where || [];
        const head = e.userError && w.length ? `Error using ${w[0].name} (line ${w[0].line})\n` : '';
        write('err', head + e.message + '\n' + (e.userError ? w.slice(1) : w).map(f => `\nError in ${f.name} (line ${f.line})`).join('') + (w.length ? '\n' : ''));
        if (e.loc && files[e.loc.file] !== undefined) showLine(e.loc.file, e.loc.line);
      } else { write('err', `Internal error: ${e.message}\n`); console.error(e); }
    }
    finally { running = false; pendingInput = null; ui.prompt(); }
  }
  $('#mlstop').onclick = () => { I.stop = true; if (pendingInput) { const p = pendingInput; pendingInput = null; p.res(''); } };

  /* ---------- files ---------- */
  $('#mlfiles').onchange = async e => {
    const list = [...e.target.files];
    for (const f of list) { const name = f.name.replace(/\.m$/i, ''); const src = await f.text(); files[name] = src; I.addFile(name, src); try { await dbPut(name, src); } catch (err) { /* private mode */ } }
    write('out', `Loaded ${list.map(f => f.name).join(', ')}\n`);
    e.target.value = ''; ui.drawFiles();
  };
  $('#mlfilelist').onclick = async e => {
    const o = e.target.closest('[data-open]'), d = e.target.closest('[data-del]');
    if (o) openFile(o.dataset.open);
    if (d) { const n = d.dataset.del; delete files[n]; I.removeFile(n); await dbDel(n).catch(() => {}); if (current === n) { current = null; $('#mledit').hidden = true; } ui.drawFiles(); }
  };
  function showLine(n, line) {
    if (current !== n) openFile(n);
    errLine = line; ui.gutter();
    const t = $('#mlsrc'), lines = t.value.split('\n'); let a = 0; for (let k = 0; k < line - 1 && k < lines.length; k++) a += lines[k].length + 1;
    t.focus(); t.setSelectionRange(a, a + (lines[line - 1] || '').length);
    const lh = parseFloat(getComputedStyle(t).lineHeight) || 19; t.scrollTop = Math.max(0, (line - 4) * lh); ui.gutter();
  }
  function openFile(n) { current = n; $('#mledit').hidden = false; $('#mlname').value = n; const t = $('#mlsrc'); t.value = files[n] ?? ''; ui.drawFiles(); errLine = 0; t.focus(); t.setSelectionRange(0, 0); t.scrollTop = 0; ui.gutter(); }
  $('#mlnew').onclick = () => { let k = 1; while (files['untitled' + k] !== undefined) k++; current = null; errLine = 0; $('#mledit').hidden = false; $('#mlname').value = 'untitled' + k; $('#mlsrc').value = '% A new script or function\n'; $('#mlsrc').focus(); ui.gutter(); };
  $('#mlsrc').addEventListener('input', () => { errLine = 0; ui.gutter(); });
  $('#mlsrc').addEventListener('scroll', () => { $('#mlgut').scrollTop = $('#mlsrc').scrollTop; });
  /* run the %% section around the cursor */
  function runSection() {
    if (running) return;
    const t = $('#mlsrc'), lines = t.value.split('\n'), at = t.value.slice(0, t.selectionStart).split('\n').length - 1;
    let a = at; while (a > 0 && !/^\s*%%/.test(lines[a])) a--;
    let b = at + 1; while (b < lines.length && !/^\s*%%/.test(lines[b])) b++;
    const code = lines.slice(a, b).join('\n');
    const title = /^\s*%%/.test(lines[a]) ? lines[a].replace(/^\s*%%\s*/, '') : '';
    write('in', `>> % section ${title ? '“' + title + '” ' : ''}(lines ${a + 1}–${b})\n`);
    run(code);
  }
  $('#mlsection').onclick = runSection;
  $('#mlsavesess').onclick = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([transcript.map(t => t.text).join('')], { type: 'text/plain' })); a.download = 'matlab-session.txt'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); };
  $('#mlpng').onclick = () => ui.savePng();
  $('#mlfigtabs').onclick = e => { const b = e.target.closest('[data-fig]'); if (b) { I.cur = +b.dataset.fig; ui.drawFig(); } };
  async function save() {
    const n = $('#mlname').value.trim().replace(/\.m$/i, '');
    if (!/^[A-Za-z]\w*$/.test(n)) { write('err', `"${n}" is not a valid file name (letters, digits and _, starting with a letter).\n`); return null; }
    if (current && current !== n) { delete files[current]; I.removeFile(current); await dbDel(current).catch(() => {}); }
    const src = $('#mlsrc').value; files[n] = src; I.addFile(n, src); current = n;
    await dbPut(n, src).catch(() => {}); ui.drawFiles(); return n;
  }
  $('#mlsave').onclick = async () => { const n = await save(); if (n) write('out', `Saved ${n}.m\n`); };
  $('#mlrun').onclick = async () => { const n = await save(); if (n && !running) { write('in', `>> ${n}\n`); run(n); } };
  $('#mlclose').onclick = () => { current = null; $('#mledit').hidden = true; ui.drawFiles(); };
  $('#mldl').onclick = () => { const n = $('#mlname').value.trim() || 'untitled'; const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([$('#mlsrc').value], { type: 'text/plain' })); a.download = n.replace(/\.m$/i, '') + '.m'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); };
  $('#mlsrc').onkeydown = e => {
    if (e.key === 'Tab') { e.preventDefault(); const t = e.target, s = t.selectionStart; t.value = t.value.slice(0, s) + '    ' + t.value.slice(t.selectionEnd); t.selectionStart = t.selectionEnd = s + 4; }
    if ((e.ctrlKey || e.metaKey) && e.key === 's') { e.preventDefault(); $('#mlsave').click(); }
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); runSection(); }
  };

  ui.draw(); ui.drawFiles(); ui.drawFig(); ui.prompt();
  if (!transcript.length) write('out', 'MATLAB subset in IEEE double. Load your .m files, or type commands here.\n');
  inp.focus();
}

/* ---------- the figure ---------- */
function niceTicks(a, b, count) {
  const span = b - a; if (!(span > 0)) return { ts: [a], step: 1 };
  const raw = span / count, p = 10 ** Math.floor(Math.log10(raw)), m = raw / p;
  const step = (m < 1.5 ? 1 : m < 3.5 ? 2 : m < 7.5 ? 5 : 10) * p, ts = [];
  for (let v = Math.ceil(a / step - 1e-9) * step; v <= b + step * 1e-9; v += step) ts.push(Math.abs(v) < step * 1e-9 ? 0 : v);
  return { ts, step };
}
const label = (v, step) => { const dec = Math.max(0, -Math.floor(Math.log10(step) + 1e-9)); return Math.abs(v) >= 1e5 || (v && Math.abs(v) < 1e-4) ? v.toExponential(1) : v.toFixed(dec); };
function drawFigure(cv, fig, width) {
  const dpr = window.devicePixelRatio || 1, W = width || cv.clientWidth || 640;
  const rows = fig.rows || 1, cols = fig.cols || 1, small = rows * cols > 1;
  const H = Math.round(W * 0.69 * (rows === 1 ? 1 : Math.min(2.2, 0.62 * rows + 0.2)));
  cv.width = W * dpr; cv.height = H * dpr; cv.style.height = H + 'px';
  const g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.fillStyle = '#fff'; g.fillRect(0, 0, W, H);
  const cw = W / cols, ch = H / rows;
  for (const ax of fig.axes.values()) {
    const rs = ax.cells.map(c => Math.floor((c - 1) / cols)), cs = ax.cells.map(c => (c - 1) % cols);
    const r0 = Math.min(...rs), r1 = Math.max(...rs), c0 = Math.min(...cs), c1 = Math.max(...cs);
    drawAxes(g, ax, c0 * cw, r0 * ch, (c1 - c0 + 1) * cw, (r1 - r0 + 1) * ch, small);
  }
}
function drawAxes(g, f, X0, Y0, Wd, Ht, small) {
  const L = X0 + (small ? 48 : 62), R = small ? 10 : 18, T = Y0 + (f.title ? (small ? 26 : 34) : 14), Bm = (f.xlabel ? (small ? 40 : 50) : (small ? 28 : 34));
  const W = X0 + Wd, H = Y0 + Ht;
  const tx = v => (f.logx ? Math.log10(v) : v), ty = v => (f.logy ? Math.log10(v) : v);
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const s of f.series) for (let k = 0; k < s.x.length; k++) { const x = tx(s.x[k]), y = ty(s.y[k]); if (Number.isFinite(x) && Number.isFinite(y)) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } }
  if (!Number.isFinite(x0)) { x0 = 0; x1 = 1; y0 = 0; y1 = 1; }
  if (x0 === x1) { x0 -= 1; x1 += 1; } if (y0 === y1) { y0 -= 1; y1 += 1; }
  // MATLAB-like limits: round outward to ticks in y, tight in x
  let yt = niceTicks(y0, y1, small ? 5 : 7); y0 = Math.min(y0, Math.floor(y0 / yt.step + 1e-9) * yt.step); y1 = Math.max(y1, Math.ceil(y1 / yt.step - 1e-9) * yt.step);
  let xt = niceTicks(x0, x1, small ? 5 : 8); if (f.series.every(s => s.marker && s.line === 'none')) { x0 = Math.floor(x0 / xt.step) * xt.step; x1 = Math.ceil(x1 / xt.step) * xt.step; }
  if (f.axis) { const a = f.axis.map((v, i) => (Number.isFinite(v) ? (i < 2 ? tx(v) : ty(v)) : null)); if (a[0] !== null) x0 = a[0]; if (a[1] !== null) x1 = a[1]; if (a[2] !== null) y0 = a[2]; if (a[3] !== null) y1 = a[3]; }
  xt = niceTicks(x0, x1, small ? 5 : 8); yt = niceTicks(y0, y1, small ? 5 : 7);
  const px = x => L + (x - x0) / (x1 - x0) * (W - L - R), py = y => H - Bm - (y - y0) / (y1 - y0) * (H - T - Bm);
  g.font = (small ? 11 : 12) + 'px system-ui, sans-serif'; g.fillStyle = '#262626'; g.strokeStyle = '#262626'; g.lineWidth = 1;
  // grid and ticks
  g.textAlign = 'center'; g.textBaseline = 'top';
  for (const v of xt.ts) { const X = px(v); if (f.grid) { g.strokeStyle = '#e3e3e3'; g.beginPath(); g.moveTo(X, T); g.lineTo(X, H - Bm); g.stroke(); } g.strokeStyle = '#262626'; g.beginPath(); g.moveTo(X, H - Bm); g.lineTo(X, H - Bm - 5); g.stroke(); g.fillText(f.logx ? '10^' + label(v, xt.step) : label(v, xt.step), X, H - Bm + 5); }
  g.textAlign = 'right'; g.textBaseline = 'middle';
  for (const v of yt.ts) { const Y = py(v); if (f.grid) { g.strokeStyle = '#e3e3e3'; g.beginPath(); g.moveTo(L, Y); g.lineTo(W - R, Y); g.stroke(); } g.strokeStyle = '#262626'; g.beginPath(); g.moveTo(L, Y); g.lineTo(L + 5, Y); g.stroke(); g.fillText(f.logy ? '10^' + label(v, yt.step) : label(v, yt.step), L - 6, Y); }
  g.strokeRect(L, T, W - L - R, H - T - Bm);
  // the series
  g.save(); g.beginPath(); g.rect(L, T, W - L - R, H - T - Bm); g.clip();
  for (const s of f.series) {
    g.strokeStyle = s.color; g.fillStyle = s.color; g.lineWidth = s.width || 1.5;
    if (s.kind === 'stem' || s.kind === 'bar') {
      const base = py(Math.max(y0, Math.min(y1, f.logy ? y0 : 0))), bw = s.kind === 'bar' && s.x.length > 1 ? 0.8 * (px(tx(s.x[1])) - px(tx(s.x[0]))) : 0;
      for (let k = 0; k < s.x.length; k++) { const X = px(tx(s.x[k])), Y = py(ty(s.y[k])); if (!Number.isFinite(X) || !Number.isFinite(Y)) continue; if (s.kind === 'bar') { g.globalAlpha = 0.85; g.fillRect(X - bw / 2, Math.min(Y, base), bw, Math.abs(base - Y)); g.globalAlpha = 1; } else { g.beginPath(); g.moveTo(X, base); g.lineTo(X, Y); g.stroke(); } }
      if (s.kind === 'bar') continue;
    }
    if (s.kind === 'stairs') {
      g.beginPath(); for (let k = 0; k < s.x.length; k++) { const X = px(tx(s.x[k])), Y = py(ty(s.y[k])); if (!k) g.moveTo(X, Y); else { g.lineTo(X, py(ty(s.y[k - 1]))); g.lineTo(X, Y); } } g.stroke(); continue;
    }
    if (s.line && s.line !== 'none') {
      g.setLineDash(s.line === '--' ? [8, 5] : s.line === ':' ? [2, 4] : s.line === '-.' ? [8, 4, 2, 4] : []);
      g.beginPath(); let pen = false;
      for (let k = 0; k < s.x.length; k++) { const x = tx(s.x[k]), y = ty(s.y[k]); if (!Number.isFinite(x) || !Number.isFinite(y)) { pen = false; continue; } const X = px(x), Y = py(y); if (pen) g.lineTo(X, Y); else { g.moveTo(X, Y); pen = true; } }
      g.stroke(); g.setLineDash([]);
    }
    if (s.marker) for (let k = 0; k < s.x.length; k++) { const x = tx(s.x[k]), y = ty(s.y[k]); if (Number.isFinite(x) && Number.isFinite(y)) marker(g, s.marker, px(x), py(y)); }
  }
  g.restore();
  // labels
  g.fillStyle = '#262626'; g.textAlign = 'center';
  if (f.title) { g.font = 'bold 14px system-ui, sans-serif'; g.textBaseline = 'top'; g.fillText(f.title, L + (W - L - R) / 2, Y0 + 8); }
  g.font = '13px system-ui, sans-serif';
  if (f.xlabel) { g.textBaseline = 'bottom'; g.fillText(f.xlabel, L + (W - L - R) / 2, H - 6); }
  if (f.ylabel) { g.save(); g.translate(X0 + 14, T + (H - T - Bm) / 2); g.rotate(-Math.PI / 2); g.textBaseline = 'middle'; g.fillText(f.ylabel, 0, 0); g.restore(); }
  if (f.legend && f.legend.length) {
    g.font = '12px system-ui, sans-serif'; const items = f.legend.slice(0, f.series.length); const w = Math.max(...items.map(t => g.measureText(t).width)) + 44, h = items.length * 18 + 8;
    const X = W - R - w - 8, Y = T + 8; void Y0; g.fillStyle = '#fff'; g.fillRect(X, Y, w, h); g.strokeStyle = '#bbb'; g.strokeRect(X, Y, w, h);
    items.forEach((t, i) => { const s = f.series[i]; const yy = Y + 13 + i * 18; g.strokeStyle = s.color; g.fillStyle = s.color; g.lineWidth = s.width || 1.5; if (s.line !== 'none') { g.beginPath(); g.moveTo(X + 6, yy); g.lineTo(X + 30, yy); g.stroke(); } if (s.marker) marker(g, s.marker, X + 18, yy); g.fillStyle = '#262626'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(t, X + 36, yy); });
  }
}
function marker(g, m, X, Y) {
  const r = 3.5; g.beginPath();
  switch (m) {
    case 'o': g.arc(X, Y, r, 0, 2 * Math.PI); g.stroke(); return;
    case '.': g.arc(X, Y, 1.8, 0, 2 * Math.PI); g.fill(); return;
    case 'x': g.moveTo(X - r, Y - r); g.lineTo(X + r, Y + r); g.moveTo(X + r, Y - r); g.lineTo(X - r, Y + r); g.stroke(); return;
    case '+': g.moveTo(X - r, Y); g.lineTo(X + r, Y); g.moveTo(X, Y - r); g.lineTo(X, Y + r); g.stroke(); return;
    case '*': g.moveTo(X - r, Y); g.lineTo(X + r, Y); g.moveTo(X, Y - r); g.lineTo(X, Y + r); g.moveTo(X - r * 0.7, Y - r * 0.7); g.lineTo(X + r * 0.7, Y + r * 0.7); g.moveTo(X + r * 0.7, Y - r * 0.7); g.lineTo(X - r * 0.7, Y + r * 0.7); g.stroke(); return;
    case 's': g.strokeRect(X - r, Y - r, 2 * r, 2 * r); return;
    case 'd': g.moveTo(X, Y - r * 1.3); g.lineTo(X + r, Y); g.lineTo(X, Y + r * 1.3); g.lineTo(X - r, Y); g.closePath(); g.stroke(); return;
    case '^': g.moveTo(X, Y - r * 1.2); g.lineTo(X + r, Y + r); g.lineTo(X - r, Y + r); g.closePath(); g.stroke(); return;
    case 'v': g.moveTo(X, Y + r * 1.2); g.lineTo(X + r, Y - r); g.lineTo(X - r, Y - r); g.closePath(); g.stroke(); return;
    default: g.arc(X, Y, r, 0, 2 * Math.PI); g.stroke();
  }
}
