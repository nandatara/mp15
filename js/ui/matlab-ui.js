// The MATLAB tab: a command window, .m files kept in this browser, an editor, and a figure.
// Programs run in js/matlab (IEEE double, as MATLAB). input() waits for a line typed in the command window.
import { Interp } from '../matlab/interp.js';
import { MError } from '../matlab/value.js';
import { registerMatlab } from '../apl/bridge.js';
import { drawFigure } from './mlfigure.js';
import { parseWav } from '../matlab/numerics.js';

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
      sound: (data, fs) => playSound(data, fs),
      saveWav: (name, data, fs) => saveWav(name, data, fs),
      clc: () => { transcript = []; UI && UI.draw(); },
    });
    loaded = dbAll().then(all => { files = all; for (const [n, s] of Object.entries(all)) I.addFile(n, s); UI && UI.drawFiles(); }).catch(() => {});
  }
  return I;
}
registerMatlab(getInterp);

/** Run code in the MATLAB tab from elsewhere (the Handbooks reader): switches to the tab, loads any files
 *  given as { name: source }, opens `open` in the editor, then runs `text` as if typed. */
let queued = null;
export async function matlabRun({ text = '', files: add = {}, open = null } = {}) {
  getInterp(); await loaded;
  for (const [n, src] of Object.entries(add)) { files[n] = src; I.addFile(n, src); try { await dbPut(n, src); } catch (e) { /* private mode */ } }
  queued = { text, open };
  window.dispatchEvent(new CustomEvent('mp15-tab', { detail: 'mat' }));     // mounting the tab runs the queue
  if (UI && document.querySelector('#mlsess')) UI.flush();
}

export function mountMatlab(root) {
  getInterp();
  root.innerHTML = `
    <div class="ml">
      <div class="mlbar">
        <label class="btn mlload" title=".m programs, data (.txt .csv .dat), images (imread), WAV sound (audioread)">Load files…<input type="file" id="mlfiles" accept=".m,.txt,.csv,.dat,.tsv,.wav,image/*,text/plain" multiple hidden></label>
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
        <b>Load files…</b> takes .m programs (kept in this browser), data files for <code>readmatrix</code>/<code>load</code>, images for <code>imread</code> and WAV sound for <code>audioread</code> (kept until the page is reloaded). Type a file's name to run it; <code>type name</code> shows it, <code>help name</code> its comments. Esc or ■ Stop interrupts a running program. In the editor, <code>%%</code> lines divide a script into sections: Ctrl+Enter or <b>Run section</b> runs the one with the cursor; an error opens its file at the line.</p>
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
    const notes = [];
    for (const f of list) {
      if (/\.m$/i.test(f.name)) { const name = f.name.replace(/\.m$/i, ''); const src = await f.text(); files[name] = src; I.addFile(name, src); try { await dbPut(name, src); } catch (err) { /* private mode */ } notes.push(f.name); continue; }
      if (!I.data) I.data = new Map();
      try {
        if (/^image\//.test(f.type) || /\.(png|jpe?g|gif|bmp|webp|tiff?)$/i.test(f.name)) { const im = await greyImage(f); I.data.set(f.name, im); notes.push(`${f.name} (${im.h}×${im.w} image: A = imread('${f.name}'))`); }
        else if (/\.wav$/i.test(f.name)) { const a = parseWav(await f.arrayBuffer()); I.data.set(f.name, a); notes.push(`${f.name} (${(a.samples.length / a.channels / a.rate).toFixed(2)} s at ${a.rate} Hz: [y, Fs] = audioread('${f.name}'))`); }
        else { I.data.set(f.name, await f.text()); notes.push(`${f.name} (data: M = readmatrix('${f.name}'))`); }
      } catch (err) { write('err', `Could not read ${f.name}: ${err.message}\n`); }
    }
    if (notes.length) write('out', `Loaded ${notes.join(', ')}\n`);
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

  ui.flush = () => {
    const q = queued; queued = null; if (!q) return;
    ui.drawFiles(); if (q.open && files[q.open] !== undefined) openFile(q.open);
    if (q.text && !running) { write('in', q.text.split('\n').map((l, k) => (k ? '   ' : '>> ') + l).join('\n') + '\n'); run(q.text); }
    $('#mlsess').scrollIntoView({ block: 'nearest' });
  };
  ui.draw(); ui.drawFiles(); ui.drawFig(); ui.prompt();
  setTimeout(() => ui.flush(), 0);
  if (!transcript.length) write('out', 'MATLAB subset in IEEE double. Load your .m files, or type commands here.\n');
  inp.focus();
}

/* ---------- the figure ---------- */
/** an image file → grey levels 0–255, row by row (as imread followed by rgb2gray) */
async function greyImage(file) {
  const bmp = await createImageBitmap(file); const w = bmp.width, h = bmp.height;
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const g = cv.getContext('2d'); g.drawImage(bmp, 0, 0);
  const d = g.getImageData(0, 0, w, h).data, px = new Float64Array(w * h);
  for (let k = 0; k < w * h; k++) px[k] = Math.round(0.2989 * d[4 * k] + 0.587 * d[4 * k + 1] + 0.114 * d[4 * k + 2]);
  return { w, h, pixels: px };
}
let audioCtx = null;
function playSound(data, fs) {
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    const buf = audioCtx.createBuffer(1, data.length, Math.max(3000, Math.min(384000, fs))); buf.copyToChannel(data, 0);
    const src = audioCtx.createBufferSource(); src.buffer = buf; src.connect(audioCtx.destination); src.start();
  } catch (e) { write('err', `sound: ${e.message}\n`); }
}
function saveWav(name, data, fs) {
  const n = data.length, buf = new ArrayBuffer(44 + 2 * n), v = new DataView(buf), w = (o, t) => [...t].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  w(0, 'RIFF'); v.setUint32(4, 36 + 2 * n, true); w(8, 'WAVE'); w(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, fs, true); v.setUint32(28, 2 * fs, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, 2 * n, true);
  for (let k = 0; k < n; k++) v.setInt16(44 + 2 * k, Math.max(-32768, Math.min(32767, Math.round(data[k] * 32767))), true);
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([buf], { type: 'audio/wav' })); a.download = /\.wav$/i.test(name) ? name : name + '.wav'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
