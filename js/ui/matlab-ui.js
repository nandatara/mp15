// The MATLAB tab: a command window, .m files kept in this browser, an editor, and a figure.
// Programs run in js/matlab (IEEE double, as MATLAB). input() waits for a line typed in the command window.
import { Interp } from '../matlab/interp.js';
import { MError } from '../matlab/value.js';

/* ---------- files in IndexedDB ---------- */
const idb = () => new Promise((res, rej) => { const r = indexedDB.open('mp15-matlab', 1); r.onupgradeneeded = () => r.result.createObjectStore('files'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
async function dbAll() { const db = await idb(); return new Promise((res, rej) => { const t = db.transaction('files', 'readonly'), s = t.objectStore('files'), out = {}; const q = s.openCursor(); q.onsuccess = () => { const c = q.result; if (c) { out[c.key] = c.value; c.continue(); } else res(out); }; q.onerror = () => rej(q.error); }); }
async function dbPut(name, src) { const db = await idb(); return new Promise((res, rej) => { const t = db.transaction('files', 'readwrite'); t.objectStore('files').put(src, name); t.oncomplete = res; t.onerror = () => rej(t.error); }); }
async function dbDel(name) { const db = await idb(); return new Promise(res => { const t = db.transaction('files', 'readwrite'); t.objectStore('files').delete(name); t.oncomplete = res; }); }

let I = null, files = {}, loaded = null;
let transcript = [];            // { kind: 'in' | 'out' | 'err', text }
const history = []; let hpos = 0;
let running = false, pendingInput = null, current = null, fig = null;
let UI = null;                  // the mounted tab's drawing functions (the tab is rebuilt when you come back to it)
function write(kind, text) {
  const last = transcript[transcript.length - 1];
  if (last && last.kind === kind && kind !== 'in') last.text += text; else transcript.push({ kind, text });
  if (transcript.length > 600) transcript = transcript.slice(-400);
  UI && UI.draw();
}
const esc = s => String(s).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));

export function mountMatlab(root) {
  if (!I) {
    try { const t = localStorage.getItem('mp15-matlab-transcript'); if (t) transcript = JSON.parse(t).slice(-300); } catch (e) { /* none */ }
    I = new Interp({
      out: s => write('out', s),
      input: p => new Promise(res => { write('out', p); pendingInput = { prompt: p, res }; UI && UI.prompt(); }),
      figure: f => { fig = f; UI && UI.drawFig(); },
      clc: () => { transcript = []; UI && UI.draw(); },
    });
    loaded = dbAll().then(all => { files = all; for (const [n, s] of Object.entries(all)) I.addFile(n, s); UI && UI.drawFiles(); }).catch(() => {});
  }
  root.innerHTML = `
    <div class="ml">
      <div class="mlbar">
        <label class="btn mlload">Load .m files…<input type="file" id="mlfiles" accept=".m,text/plain" multiple hidden></label>
        <button class="btn" id="mlnew" type="button">New file</button>
        <button class="btn" id="mlstop" type="button" hidden>■ Stop</button>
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
          <div class="mlfig" id="mlfigbox" hidden><canvas id="mlfig" width="640" height="440"></canvas></div>
          <div class="mledit" id="mledit" hidden>
            <div class="mledithead"><input id="mlname" spellcheck="false" aria-label="File name"><span>.m</span>
              <button class="btn" id="mlsave" type="button">Save</button><button class="btn" id="mlrun" type="button">Save and run</button>
              <button class="btn" id="mldl" type="button" title="Download this file">⇩</button><button class="btn" id="mlclose" type="button">Close</button></div>
            <textarea id="mlsrc" spellcheck="false" aria-label="File contents"></textarea>
          </div>
        </div>
      </div>
      <p class="padnote"><b>MATLAB subset</b>, in IEEE double as MATLAB: scripts and function files (with subfunctions, nargin/nargout, varargin/varargout), anonymous functions, cells and structs, <code>if/for/while/switch/try</code>,
        <code>fprintf/sprintf/disp/num2str/input</code>, <code>\\ inv det lu chol qr eig norm cond</code>, <code>polyfit polyval roots conv interp1 spline</code>, <code>fzero fminbnd integral ode45</code>, and <code>plot/fplot/semilogy … title xlabel ylabel legend grid hold axis</code>.
        Loaded files stay in this browser. Type a file's name to run it; <code>type name</code> shows it, <code>help name</code> its comments. Esc or ■ Stop interrupts a running program.</p>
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
    drawFig() { $('#mlfigbox').hidden = !fig; if (fig) drawFigure($('#mlfig'), fig); },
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
  function openFile(n) { current = n; $('#mledit').hidden = false; $('#mlname').value = n; const t = $('#mlsrc'); t.value = files[n] ?? ''; ui.drawFiles(); t.focus(); t.setSelectionRange(0, 0); t.scrollTop = 0; }
  $('#mlnew').onclick = () => { let k = 1; while (files['untitled' + k] !== undefined) k++; current = null; $('#mledit').hidden = false; $('#mlname').value = 'untitled' + k; $('#mlsrc').value = '% A new script or function\n'; $('#mlsrc').focus(); };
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
function drawFigure(cv, f) {
  const dpr = window.devicePixelRatio || 1, W = cv.clientWidth || 640, H = Math.round(W * 0.69);
  cv.width = W * dpr; cv.height = H * dpr; cv.style.height = H + 'px';
  const g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.fillStyle = '#fff'; g.fillRect(0, 0, W, H);
  const L = 62, R = 18, T = f.title ? 34 : 16, Bm = f.xlabel ? 50 : 34;
  const tx = v => (f.logx ? Math.log10(v) : v), ty = v => (f.logy ? Math.log10(v) : v);
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const s of f.series) for (let k = 0; k < s.x.length; k++) { const x = tx(s.x[k]), y = ty(s.y[k]); if (Number.isFinite(x) && Number.isFinite(y)) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } }
  if (!Number.isFinite(x0)) { x0 = 0; x1 = 1; y0 = 0; y1 = 1; }
  if (x0 === x1) { x0 -= 1; x1 += 1; } if (y0 === y1) { y0 -= 1; y1 += 1; }
  // MATLAB-like limits: round outward to ticks in y, tight in x
  let yt = niceTicks(y0, y1, 7); y0 = Math.min(y0, Math.floor(y0 / yt.step + 1e-9) * yt.step); y1 = Math.max(y1, Math.ceil(y1 / yt.step - 1e-9) * yt.step);
  let xt = niceTicks(x0, x1, 8); if (f.series.every(s => s.marker && s.line === 'none')) { x0 = Math.floor(x0 / xt.step) * xt.step; x1 = Math.ceil(x1 / xt.step) * xt.step; }
  if (f.axis) { const a = f.axis.map((v, i) => (Number.isFinite(v) ? (i < 2 ? tx(v) : ty(v)) : null)); if (a[0] !== null) x0 = a[0]; if (a[1] !== null) x1 = a[1]; if (a[2] !== null) y0 = a[2]; if (a[3] !== null) y1 = a[3]; }
  xt = niceTicks(x0, x1, 8); yt = niceTicks(y0, y1, 7);
  const px = x => L + (x - x0) / (x1 - x0) * (W - L - R), py = y => H - Bm - (y - y0) / (y1 - y0) * (H - T - Bm);
  g.font = '12px system-ui, sans-serif'; g.fillStyle = '#262626'; g.strokeStyle = '#262626'; g.lineWidth = 1;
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
  if (f.title) { g.font = 'bold 14px system-ui, sans-serif'; g.textBaseline = 'top'; g.fillText(f.title, L + (W - L - R) / 2, 8); }
  g.font = '13px system-ui, sans-serif';
  if (f.xlabel) { g.textBaseline = 'bottom'; g.fillText(f.xlabel, L + (W - L - R) / 2, H - 6); }
  if (f.ylabel) { g.save(); g.translate(16, T + (H - T - Bm) / 2); g.rotate(-Math.PI / 2); g.textBaseline = 'middle'; g.fillText(f.ylabel, 0, 0); g.restore(); }
  if (f.legend && f.legend.length) {
    g.font = '12px system-ui, sans-serif'; const items = f.legend.slice(0, f.series.length); const w = Math.max(...items.map(t => g.measureText(t).width)) + 44, h = items.length * 18 + 8;
    const X = W - R - w - 8, Y = T + 8; g.fillStyle = '#fff'; g.fillRect(X, Y, w, h); g.strokeStyle = '#bbb'; g.strokeRect(X, Y, w, h);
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
