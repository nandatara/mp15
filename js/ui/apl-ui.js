// The APL tab: a session in the style of Dyalog's, with a language bar and the backtick keyboard.
// Enter runs the line; Shift+Enter starts a new line; ↑/↓ (at the start/end of the input) walk the history.
// A line starting with ∇ opens a traditional function; it is defined when a line with ∇ alone closes it.
import { Interp } from '../apl/interp.js';
import { NS, asArr, isNS } from '../apl/array.js';
import { sys } from '../apl/fn.js';
import { loadWorkspace, loadScript } from '../apl/workspace.js';
import { aplInterp } from '../apl/bridge.js';

/* the loaded workspace's files are kept in IndexedDB, so the workspace comes back on the next visit */
const idb = () => new Promise((res, rej) => { const r = indexedDB.open('mp15-apl', 1); r.onupgradeneeded = () => r.result.createObjectStore('ws'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
async function idbPut(v) { const db = await idb(); return new Promise((res, rej) => { const t = db.transaction('ws', 'readwrite'); t.objectStore('ws').put(v, 'files'); t.oncomplete = res; t.onerror = () => rej(t.error); }); }
async function idbGet() { const db = await idb(); return new Promise((res, rej) => { const t = db.transaction('ws', 'readonly'); const q = t.objectStore('ws').get('files'); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); }); }
async function idbClear() { const db = await idb(); return new Promise(res => { const t = db.transaction('ws', 'readwrite'); t.objectStore('ws').delete('files'); t.oncomplete = res; }); }
let wsName = null, restoring = null;

let I = null;                       // one interpreter for the page, kept across tab switches
let transcript = [];                // { kind: 'in' | 'out' | 'err', text }
const history = []; let hpos = 0;
let editing = null;                 // lines of a ∇ function being typed

// Dyalog's standard backtick keyboard
const BACKTICK = {
  '`': '⋄', 1: '¨', 2: '¯', 3: '<', 4: '≤', 5: '=', 6: '≥', 7: '>', 8: '≠', 9: '∨', 0: '∧', '-': '×', '=': '÷',
  q: '?', w: '⍵', e: '∊', r: '⍴', t: '~', y: '↑', u: '↓', i: '⍳', o: '○', p: '*', '[': '←', ']': '→',
  a: '⍺', s: '⌈', d: '⌊', f: '_', g: '∇', h: '∆', j: '∘', k: "'", l: '⎕', ';': '⍎', "'": '⍕', '\\': '⊢',
  z: '⊂', x: '⊃', c: '∩', v: '∪', b: '⊥', n: '⊤', m: '|', ',': '⍝', '.': '⍀', '/': '⌿',
  '~': '⌺', '!': '⌶', '@': '⍫', '#': '⍒', '$': '⍋', '%': '⌽', '^': '⍉', '&': '⊖', '*': '⍟', '(': '⍱', ')': '⍲', '_': '!', '+': '⌹',
  E: '⍷', T: '⍨', I: '⍸', O: '⍥', P: '⍣', J: '⍤', K: '⌸', L: '⌷', ':': '≡', '"': '≢', '|': '⊣', Z: '⊆', '<': '⍪', '>': '⍙', '{': '⍞', '}': '⍬', A: '⍶',
};
const BAR = '← + − × ÷ * ⍟ ⌹ ○ ! ? | ⌈ ⌊ ⊥ ⊤ ⊣ ⊢ = ≠ ≤ < > ≥ ≡ ≢ ∨ ∧ ⍲ ⍱ ↑ ↓ ⊂ ⊃ ⊆ ⌷ ⍋ ⍒ ⍳ ⍸ ∊ ⍷ ∪ ∩ ~ / \\ ⌿ ⍀ , ⍪ ⍴ ⌽ ⊖ ⍉ ¨ ⍨ ⍣ . ∘ ⍤ ⍥ @ ⌸ ⍎ ⍕ ⋄ ⍝ → ⍵ ⍺ ∇ & ¯ ⍬ ⎕ ⍞'.split(' ');
const HINT = { '⍴': 'shape · reshape', '⍳': 'indices · index of', '⍸': 'where · interval index', '⊂': 'enclose · partitioned enclose', '⊃': 'first · pick', '↑': 'mix · take', '↓': 'split · drop', '∊': 'enlist · member', '⍷': 'find', '⌷': 'index', '⍋': 'grade up', '⍒': 'grade down', '≡': 'depth · match', '≢': 'tally · not match', '⍤': 'rank', '⍥': 'over', '⍣': 'power', '⌸': 'key', '@': 'at', '⍨': 'commute', '¨': 'each', '∘': 'compose · outer product ∘.f', '⎕': 'system name', '⍬': 'empty vector', '⋄': 'statement separator', '⍝': 'comment' };

/** Run a line in the APL tab (from the Handbooks tab's APL Idioms): switch to the tab, which runs the queued line. */
let queuedLine = null;
export function aplRun(text) {
  queuedLine = text;
  window.dispatchEvent(new CustomEvent('mp15-tab', { detail: 'apl' }));
}

export function mountApl(root) {
  let first = false;
  if (!I) { first = true; I = aplInterp(); try { const saved = localStorage.getItem('mp15-apl-transcript'); if (saved) transcript = JSON.parse(saved).slice(-400); } catch (e) { /* none */ } }
  root.innerHTML = `
    <div class="apl">
      <div class="aplws">
        <label class="btn aplload">Load workspace folder…<input type="file" id="aplfolder" webkitdirectory multiple hidden></label>
        <button class="btn" id="aplforget" type="button">Forget workspace</button>
        <span id="aplwsinfo" class="aplwsinfo">${wsName ? 'Workspace: ' + esc(wsName) : 'No workspace loaded'}</span>
      </div>
      <div class="aplbar">${BAR.map(g => `<button class="aplk" data-g="${g}" title="${(HINT[g] || '') + (keyFor(g) ? `  (\`${keyFor(g)})` : '')}">${g}</button>`).join('')}</div>
      <div class="aplsess" id="aplsess" aria-live="polite"></div>
      <div class="aplin">
        <span class="aplprompt" id="aplprompt">${editing ? '[' + editing.length + ']' : ''}</span>
        <textarea id="aplinput" rows="1" spellcheck="false" autocomplete="off" aria-label="APL input"
          placeholder="Type APL and press Enter.  ⍳10   +/⍳100   {⍵×⍵}¨⍳5   Backtick + key gives a glyph: \`r → ⍴"></textarea>
      </div>
      <p class="padnote"><b>Workspaces:</b> export from Dyalog as text (functions as .aplf in <code>ns\&lt;Space&gt;\</code>, arrays as .apla in <code>aplan\&lt;Space&gt;\</code>) and choose that folder; it is kept in this browser and reloaded on your next visit, with ⎕IO←0.
      Dyalog-compatible APL: dfns, operators, traditional functions with :If, :For, :While, :Trap; namespaces; ⎕IO, ⎕NS, ⎕JSON, ⎕R, ⎕S, ⎕UCS, ⎕C.
      System commands: <code>)clear</code> <code>)vars</code> <code>)fns</code> <code>)ops</code> <code>)ns</code> <code>)erase name</code> <code>)reset</code>.
      Start a traditional function with <code>∇ r←Name args</code> and end it with <code>∇</code>.</p>
    </div>`;
  const $ = s => root.querySelector(s), inp = $('#aplinput'), sess = $('#aplsess');
  const draw = () => {
    sess.innerHTML = transcript.map(t => `<div class="apl-${t.kind}">${esc(t.text)}</div>`).join('');
    sess.scrollTop = sess.scrollHeight;
    $('#aplprompt').textContent = editing ? `[${editing.length}]` : '';
    try { localStorage.setItem('mp15-apl-transcript', JSON.stringify(transcript.slice(-400))); } catch (e) { /* quota */ }
  };
  const fit = () => { inp.style.height = 'auto'; inp.style.height = Math.min(240, inp.scrollHeight) + 'px'; };
  const insert = g => { const s = inp.selectionStart, e = inp.selectionEnd; inp.value = inp.value.slice(0, s) + g + inp.value.slice(e); inp.selectionStart = inp.selectionEnd = s + [...g].length; inp.focus(); fit(); };

  root.querySelector('.aplbar').onclick = e => { const b = e.target.closest('[data-g]'); if (b) insert(b.dataset.g); };
  let pendingTick = false;
  inp.onkeydown = e => {
    if (pendingTick) {
      pendingTick = false;
      const g = BACKTICK[e.key];
      if (g) { e.preventDefault(); insert(g); return; }
      if (e.key.length === 1) { e.preventDefault(); insert('`' + e.key); return; }
    }
    if (e.key === '`' && !e.ctrlKey && !e.metaKey && !e.altKey) { e.preventDefault(); pendingTick = true; return; }
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); submit(); return; }
    if (e.key === 'ArrowUp' && inp.selectionStart === 0 && history.length) { e.preventDefault(); hpos = Math.max(0, hpos - 1); inp.value = history[hpos] || ''; fit(); return; }
    if (e.key === 'ArrowDown' && inp.selectionEnd === inp.value.length && history.length) { e.preventDefault(); hpos = Math.min(history.length, hpos + 1); inp.value = history[hpos] || ''; fit(); return; }
  };
  inp.oninput = fit;

  function submit() {
    const text = inp.value;
    inp.value = ''; fit();
    if (text.trim()) { history.push(text); }
    hpos = history.length;
    const lines = text.split('\n');
    if (lines.length > 1 && !editing && !lines[0].trim().startsWith('∇') && !lines[0].trim().startsWith(')')) runBlock(text);
    else for (const line of lines) runLine(line);
    draw();
  }
  function runLine(line) {
    if (editing) {
      transcript.push({ kind: 'in', text: `[${editing.length}] ${line}` });
      if (/^\s*∇\s*$/.test(line)) { const lines = editing; editing = null; define(lines); return; }
      editing.push(line); return;
    }
    transcript.push({ kind: 'in', text: '      ' + line });
    const t = line.trim();
    if (!t) return;
    if (t.startsWith(')')) return command(t);
    if (t.startsWith('∇')) {
      const head = t.replace(/^∇\s*/, '');
      if (/∇\s*$/.test(head) && head.length > 1) { define([head.replace(/∇\s*$/, '')]); return; }   // ∇ name ∇ on one line
      editing = [head]; return;
    }
    let out;
    try { out = I.session(line); } catch (e) { out = [`INTERNAL ERROR: ${e.message}`]; console.error(e); }
    for (const o of out) transcript.push({ kind: isErr(o) ? 'err' : 'out', text: o });
  }
  function runBlock(text) {
    text.split('\n').forEach((l, k) => transcript.push({ kind: 'in', text: (k ? '      ' : '      ') + l }));
    let out; try { out = I.session(text); } catch (e) { out = [`INTERNAL ERROR: ${e.message}`]; }
    for (const o of out) transcript.push({ kind: isErr(o) ? 'err' : 'out', text: o });
  }
  function define(lines) {
    try { const name = I.defineSource(lines.map(l => ' ' + l), I.sessionNS || I.root); transcript.push({ kind: 'out', text: `${name} defined` }); }
    catch (e) { transcript.push({ kind: 'err', text: e.message || String(e) }); }
  }
  function command(t) {
    const [cmd, ...args] = t.slice(1).split(/\s+/);
    const ns = I.sessionNS || I.root;
    const names = cls => [...ns.vars.entries()].filter(([, v]) => cls(v)).map(([k]) => k).sort().join('  ');
    switch (cmd.toLowerCase()) {
      case 'clear': I = new Interp(); sys.IO = 1; sys.PP = 10; transcript = []; transcript.push({ kind: 'out', text: 'clear ws' }); break;
      case 'reset': transcript.push({ kind: 'out', text: '' }); break;
      case 'vars': transcript.push({ kind: 'out', text: names(v => v.k === 'A' && !(asArr(v.v).shape.length === 0 && isNS(asArr(v.v).data[0]))) }); break;
      case 'fns': transcript.push({ kind: 'out', text: names(v => v.k === 'F') }); break;
      case 'ops': transcript.push({ kind: 'out', text: names(v => v.k === 'OPV') }); break;
      case 'ns': transcript.push({ kind: 'out', text: names(v => v.k === 'A' && asArr(v.v).shape.length === 0 && isNS(asArr(v.v).data[0])) || ns.path() }); break;
      case 'erase': args.forEach(a => ns.vars.delete(a)); break;
      case 'cls': transcript = []; break;
      case 'load':
        if ((args[0] || '').toLowerCase() === 'sanskrit') { loadSanskrit(); break; }
        transcript.push({ kind: 'err', text: ')load sanskrit loads the Sanskrit engine; use Load workspace folder… for your own workspace' }); break;
      default: transcript.push({ kind: 'err', text: `Unknown command )${cmd}` });
    }
  }
  // the Sanskrit engine: Dyalog namespace scripts in apl/sanskrit, loaded in dependency order
  async function loadSanskrit() {
    const t0 = performance.now(), failed = [];
    transcript.push({ kind: 'out', text: 'Loading the Sanskrit engine…' }); draw();
    try {
      for (const f of ['Varna', 'Rules', 'Sandhi', 'Hal', 'Subanta', 'Dhatu', 'Tinanta', 'Web', 'Ashtadhyayi']) {
        const res = await fetch(new URL(`../../apl/sanskrit/${f}.apln`, import.meta.url));
        if (!res.ok) throw new Error(`${f}.apln: HTTP ${res.status}`);
        failed.push(...loadScript(I, '', await res.text()));
      }
      transcript.push({ kind: failed.length ? 'err' : 'out', text: `Varna Rules Sandhi Hal Subanta Dhatu Tinanta Web Ashtadhyayi loaded in ${Math.round(performance.now() - t0)} ms` + (failed.length ? `; failed: ${failed.join(' ')}` : '') + `.  Try:  Subanta.Show 'rAjan' 'PUMS'   or   Tinanta.Show 'BU' 'law'   or   Ashtadhyayi.Sutra '6.1.87'` });
    } catch (e) { transcript.push({ kind: 'err', text: e.message || String(e) }); }
    draw();
  }
  async function useFiles(files, name, keep) {
    const info = $('#aplwsinfo'); info.textContent = `Loading ${files.length} files…`;
    await new Promise(r => setTimeout(r, 20));
    I = new Interp();
    const t0 = performance.now();
    const r = loadWorkspace(I, files, { io: 0 });
    wsName = name;
    const msg = `Loaded ${name}: ${r.functions} functions, ${r.arrays} arrays in ${Math.round(performance.now() - t0)} ms` + (r.failed.length ? `, ${r.failed.length} failed` : '') + '. ⎕IO is 0.';
    transcript.push({ kind: 'out', text: msg });
    r.failed.slice(0, 20).forEach(f => transcript.push({ kind: 'err', text: '  ' + f }));
    info.textContent = 'Workspace: ' + name;
    if (keep) { try { await idbPut({ name, files }); } catch (e) { transcript.push({ kind: 'err', text: 'Could not keep the workspace in this browser: ' + e.message }); } }
    draw();
  }
  $('#aplfolder').onchange = async e => {
    const list = [...e.target.files].filter(f => /\.(aplf|aplo|apla)$/.test(f.name));
    if (!list.length) { transcript.push({ kind: 'err', text: 'No .aplf, .aplo or .apla files in that folder.' }); draw(); return; }
    const files = await Promise.all(list.map(async f => ({ path: f.webkitRelativePath || f.name, text: await f.text() })));
    const name = (list[0].webkitRelativePath || '').split('/')[0] || 'workspace';
    await useFiles(files, name, true);
  };
  $('#aplforget').onclick = async () => { await idbClear(); wsName = null; I = new Interp(); sys.IO = 1; transcript.push({ kind: 'out', text: 'Workspace forgotten; clear ws.' }); $('#aplwsinfo').textContent = 'No workspace loaded'; draw(); };
  if (first && typeof indexedDB !== 'undefined') {
    restoring = idbGet().then(v => (v && v.files ? useFiles(v.files, v.name, false) : null)).catch(() => null);
  }
  draw(); fit();
  setTimeout(() => inp.focus(), 0);
  if (queuedLine != null) {                     // a line sent from the APL Idioms handbook (written for ⎕IO←1)
    const t = queuedLine; queuedLine = null;
    Promise.resolve(restoring).then(() => { inp.value = sys.IO === 1 ? t : '⎕IO←1 ⋄ ' + t; submit(); });
  }
}
const isErr = o => /^(\w+ ERROR|WS FULL|INTERNAL ERROR)/.test(o);
const keyFor = g => Object.keys(BACKTICK).find(k => BACKTICK[k] === g);
const esc = s => s.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
void NS;
