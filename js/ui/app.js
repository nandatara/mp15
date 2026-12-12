// Browser front end: builds the keyboard, renders the LCD and panel, wires input.
import { getP, fullStr } from '../core/precision.js';
import { S, hooks, load, save, setPrecision, resetAll } from '../core/state.js';
import { finalize } from '../core/stack.js';
import { press } from '../core/dispatch.js';
import { KEYS } from '../keys.js';
import { lcdCells } from './display.js';

const $ = s => document.querySelector(s);
const PRECS = [12, 16, 20, 34, 50, 100, 200, 500, 1000];
let temp = null, tempTimer = 0;

export function start() {
  const msgEl = $('#msg'), calc = $('#calc'), digitsEl = $('#digits'), kbEl = $('#kb'), sel = $('#prec');

  /* hooks the engine calls */
  hooks.msg = t => { msgEl.innerHTML = t || ''; };
  hooks.temp = (t, ms) => { temp = t; clearTimeout(tempTimer); tempTimer = setTimeout(() => { temp = null; render(); }, ms || 1400); };
  hooks.copy = text => navigator.clipboard.writeText(text).then(
    () => hooks.msg('Copied X to the clipboard at full precision.'),
    () => hooks.msg('The browser blocked clipboard access. Select the X value below to copy it.'));
  hooks.precChanged = () => syncPrecSel();

  /* keyboard */
  kbEl.innerHTML = KEYS.map(([id, m, f, g, h]) => {
    const sh = /^[fgh]$/.test(id);
    return `<div class="kc${id === 'enter' ? ' en' : ''}">${id === 'gsb' ? '<div class="clr"><span>CLEAR</span></div>' : ''}` +
      `<div class="fl">${f}</div><button class="k${sh ? ' s' + id : ''}" data-id="${id}" aria-label="${m}">` +
      `<span class="mn">${m}</span>${sh ? '' : `<span class="gl">${g}</span>`}</button><div class="hl">${h}</div></div>`;
  }).join('');

  function render() {
    digitsEl.innerHTML = lcdCells(temp).map(o =>
      `<div class="cell">${o.c === ' ' ? '' : o.c}${o.m ? `<i class="${o.m === ',' ? 'c' : ''}"></i>` : ''}</div>`).join('');
    const on = { f: S.shift === 'f', g: S.shift === 'g', h: S.shift === 'h', RAD: S.ang === 'RAD', GRAD: S.ang === 'GRD', P: !!S.pend };
    document.querySelectorAll('#ann [data-a]').forEach(s => s.classList.toggle('on', S.on && !!on[s.dataset.a]));
    if (S.shift) calc.dataset.s = S.shift; else delete calc.dataset.s;
    const st = [['T', S.t], ['Z', S.z], ['Y', S.y], ['X', S.x], ['LSTx', S.last]];
    $('#stack').innerHTML = st.map(([k, v]) => `<div class="row${k === 'X' ? ' x' : ''}"><span>${k}</span><code>${fullStr(v)}</code></div>`).join('');
    $('#regs').innerHTML = S.R.map((v, i) => `<div><b>R${i < 10 ? i : '.' + (i - 10)}</b> ${fullStr(v)}</div>`).join('');
    const p = S.pend;
    $('#mode').textContent = `${S.disp} ${S.n} · ${S.ang === 'GRD' ? 'GRAD' : S.ang} · ${getP()} significant digits` +
      (p ? ` · waiting for ${p.t}${p.ar ? ' ' + { add: '+', sub: '−', mul: '×', div: '÷' }[p.ar] : ''}${p.dot ? ' .' : ''}` : '');
  }

  function syncPrecSel() {
    const P = getP(), opts = PRECS.includes(P) ? PRECS : [...PRECS, P].sort((a, b) => a - b);
    sel.innerHTML = opts.map(p => `<option value="${p}"${p === P ? ' selected' : ''}>${p} digits</option>`).join('');
  }

  function key(id) {
    if (temp) { temp = null; clearTimeout(tempTimer); }
    press(id); render();
  }

  load(); syncPrecSel();
  kbEl.addEventListener('click', e => { const b = e.target.closest('.k'); if (b) key(b.dataset.id); });
  sel.addEventListener('change', () => { finalize(); setPrecision(+sel.value); render(); save(); });
  $('#copyx').addEventListener('click', () => { finalize(); hooks.copy(fullStr(S.x)); render(); });
  $('#onkey').addEventListener('click', () => { S.on = !S.on; S.shift = null; S.pend = null; if (!S.on) finalize(); render(); save(); });

  let armed = false; const rb = $('#reset');
  rb.addEventListener('click', () => {
    if (!armed) { armed = true; rb.textContent = 'Click again to confirm'; setTimeout(() => { armed = false; rb.textContent = 'Clear all memory'; }, 3000); return; }
    armed = false; rb.textContent = 'Clear all memory'; resetAll(); hooks.msg('Memory cleared.'); render(); save();
  });

  const KB = { '+': 'add', '-': 'sub', '*': 'mul', '/': 'div', '.': 'dot', ',': 'dot', Enter: 'enter', Backspace: 'bsp',
    f: 'f', g: 'g', h: 'h', e: 'eex', E: 'eex', n: 'chs', x: 'xy', '^': 'yx', q: 'sqrt' };
  document.addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.target.closest('select,button:not(.k),input,summary')) return;
    if (e.key === 'Escape') { S.shift = null; S.pend = null; render(); return; }
    const id = /^\d$/.test(e.key) ? e.key : KB[e.key]; if (!id) return;
    e.preventDefault();
    const b = kbEl.querySelector(`[data-id="${id}"]`);
    if (b) { b.classList.add('pr'); setTimeout(() => b.classList.remove('pr'), 110); }
    key(id);
  });
  render();
}
