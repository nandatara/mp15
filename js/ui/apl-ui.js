// The APL tab: a session in the style of Dyalog's, with a language bar and the backtick keyboard.
// Enter runs the line; Shift+Enter starts a new line; ↑/↓ (at the start/end of the input) walk the history.
// A line starting with ∇ opens a traditional function; it is defined when a line with ∇ alone closes it.
import { Interp } from '../apl/interp.js';
import { NS, asArr, isNS } from '../apl/array.js';
import { sys } from '../apl/fn.js';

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

export function mountApl(root) {
  if (!I) { I = new Interp(); try { const saved = localStorage.getItem('mp15-apl-transcript'); if (saved) transcript = JSON.parse(saved).slice(-400); } catch (e) { /* none */ } }
  root.innerHTML = `
    <div class="apl">
      <div class="aplbar">${BAR.map(g => `<button class="aplk" data-g="${g}" title="${(HINT[g] || '') + (keyFor(g) ? `  (\`${keyFor(g)})` : '')}">${g}</button>`).join('')}</div>
      <div class="aplsess" id="aplsess" aria-live="polite"></div>
      <div class="aplin">
        <span class="aplprompt" id="aplprompt">${editing ? '[' + editing.length + ']' : ''}</span>
        <textarea id="aplinput" rows="1" spellcheck="false" autocomplete="off" aria-label="APL input"
          placeholder="Type APL and press Enter.  ⍳10   +/⍳100   {⍵×⍵}¨⍳5   Backtick + key gives a glyph: \`r → ⍴"></textarea>
      </div>
      <p class="padnote">Dyalog-compatible APL: dfns, operators, traditional functions with :If, :For, :While, :Trap; namespaces; ⎕IO, ⎕NS, ⎕JSON, ⎕R, ⎕S, ⎕UCS, ⎕C.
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
    for (const line of text.split('\n')) runLine(line);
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
    for (const o of out) transcript.push({ kind: /^(\w+ ERROR|WS FULL|INTERNAL ERROR|VALUE ERROR|SYNTAX ERROR|DOMAIN ERROR|LENGTH ERROR|RANK ERROR|INDEX ERROR|NONCE ERROR|LIMIT ERROR)/.test(o) ? 'err' : 'out', text: o });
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
      default: transcript.push({ kind: 'err', text: `Unknown command )${cmd}` });
    }
  }
  draw(); fit();
  setTimeout(() => inp.focus(), 0);
}
const keyFor = g => Object.keys(BACKTICK).find(k => BACKTICK[k] === g);
const esc = s => s.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
void NS;
