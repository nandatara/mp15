// Browser front end: builds the keyboard, renders the LCD and panel, wires input.
import { getP, fullStr } from '../core/precision.js';
import { S, hooks, load, save, setPrecision, resetAll } from '../core/state.js';
import { finalize } from '../core/stack.js';
import { press, fail } from '../core/dispatch.js';
import { step } from '../programming/runner.js';
import { mnemonic, keyCodes } from '../programming/codes.js';
import { KEYS } from '../keys.js';
import { PADS } from '../pad/index.js';
import { lcdCells, valueCells } from './display.js';
import { mountSymbolic } from './symbolic-ui.js';
import { mountGraph } from './graph-ui.js';
import { mountLibrary } from './library-ui.js';
import { mountApl } from './apl-ui.js';
import { mountSanskrit, sanskritRoute } from './sanskrit-ui.js';
import { mountMatlab } from './matlab-ui.js';
import { mountSpice, spiceRoute } from './spice-ui.js';
import { mountHandbooks } from './handbook-ui.js';
import { mountDict, dictRoute } from './dict-ui.js';
import { mountGita, gitaRoute } from './gita-ui.js';
import { isCx, MATS } from '../core/state.js';
import { isMat } from '../core/matref.js';

const $ = s => document.querySelector(s);
const PRECS = [12, 16, 20, 34, 50, 100, 200, 500, 1000];
let temp = null, tempTimer = 0, runTimer = 0, pauseReq = false;

export function start() {
  const msgEl = $('#msg'), calc = $('#calc'), digitsEl = $('#digits'), kbEl = $('#kb'), sel = $('#prec');

  /* hooks the engine calls */
  hooks.msg = t => { msgEl.innerHTML = t || ''; };
  hooks.temp = (t, ms) => { temp = t; clearTimeout(tempTimer); tempTimer = setTimeout(() => { temp = null; render(); }, ms || 1400); };
  hooks.copy = text => navigator.clipboard.writeText(text).then(
    () => hooks.msg('Copied X to the clipboard at full precision.'),
    () => hooks.msg('The browser blocked clipboard access. Select the X value below to copy it.'));
  hooks.precChanged = () => syncPrecSel();
  hooks.pause = () => { pauseReq = true; };
  hooks.showImag = () => { if (!isMat(S.x)) hooks.temp(valueCells(S.xi), 1500); };
  hooks.run = () => { if (!runTimer) runTimer = setTimeout(runSlice, 0); render(); };

  /* run a program in ~25 ms slices so the page stays responsive and any key can stop it */
  function runSlice() {
    runTimer = 0; S.paused = false;
    const t0 = performance.now();
    try {
      while (S.running && performance.now() - t0 < 25) { step(); if (pauseReq) break; }
    } catch (e) { fail(e); }
    let wait = 0;
    if (pauseReq && S.running) { pauseReq = false; S.paused = true; wait = 1000; }   // PSE: show X for a second
    render(); save();
    if (S.running) runTimer = setTimeout(runSlice, wait);
  }

  /* keyboard */
  kbEl.innerHTML = KEYS.map(([id, m, f, g, h]) => {
    const sh = /^[fgh]$/.test(id);
    return `<div class="kc${id === 'enter' ? ' en' : ''}">${id === 'gsb' ? '<div class="clr"><span>CLEAR</span></div>' : ''}` +
      `<div class="fl">${f}</div><button class="k${sh ? ' s' + id : ''}" data-id="${id}" aria-label="${m}">` +
      `<span class="mn">${m}</span>${sh ? '' : `<span class="gl">${g}</span>`}</button><div class="hl">${h}</div></div>`;
  }).join('');

  /* extension keypad */
  let tab = 'stat';
  try { tab = localStorage.getItem('mp15-tab') || 'stat'; } catch (e) {}
  // a link such as #skt/decl/rAma/PUMS/rAmeRa (from the Sanskrit Dictionary) opens the Sanskrit tab at that table
  // and #dict/fr/aller, #dict/en-fr/go or #dict/sa/rAma opens the Dictionary tab at that word
  // and #gita/2/47 (or #gita/2/47/karmaṇi) opens the गीता tab at that verse
  // and #spice/buck opens the SPICE tab with that example
  const routeTab = h => (sanskritRoute(h) ? 'skt' : dictRoute(h) ? 'dict' : gitaRoute(h) ? 'gita' : spiceRoute(h) ? 'spice' : null);
  tab = routeTab(location.hash) || tab;
  window.addEventListener('hashchange', () => { const t = routeTab(location.hash); if (t) { tab = t; try { localStorage.setItem('mp15-tab', tab); } catch (e) { /* ignore */ } renderPad(); $('#pad').scrollIntoView({ block: 'start' }); } });
  function renderPad() {
    $('#padtabs').innerHTML = PADS.map(p => `<button class="tab" role="tab" data-tab="${p.id}" aria-selected="${p.id === tab}">${p.title}</button>`).join('');
    const pad = PADS.find(p => p.id === tab) || PADS[0];
    $('#pad').classList.toggle('wide', !!pad.ui); Object.assign($('#pad'), { onclick: null, oninput: null, onchange: null, onkeydown: null });
    if (pad.ui === 'symbolic') return mountSymbolic($('#pad'), () => { render(); save(); });
    if (pad.ui === 'graph') return mountGraph($('#pad'));
    if (pad.ui === 'library') return mountLibrary($('#pad'), () => { render(); save(); });
    if (pad.ui === 'apl') return mountApl($('#pad'));
    if (pad.ui === 'sanskrit') return mountSanskrit($('#pad'));
    if (pad.ui === 'matlab') return mountMatlab($('#pad'));
    if (pad.ui === 'spice') return mountSpice($('#pad'));
    if (pad.ui === 'handbooks') return mountHandbooks($('#pad'));
    if (pad.ui === 'dict') return mountDict($('#pad'));
    if (pad.ui === 'gita') return mountGita($('#pad'));
    $('#pad').innerHTML = pad.soon ? `<p class="soon">${pad.soon}.</p>` : pad.groups.map(g =>
      `<div class="pg"><h3>${g.name}</h3><div>${g.keys.map(k =>
        `<button class="pk" data-id="p:${pad.id}.${k.id}" title="${k.hint}"><b>${k.label}</b><small>${k.hint}</small></button>`).join('')}</div></div>`).join('');
  }
  renderPad();
  if (/^#(skt|dict|gita|spice)\//.test(location.hash)) setTimeout(() => $('#pad').scrollIntoView({ block: 'start' }), 0);
  window.addEventListener('mp15-tab', e => { tab = e.detail; try { localStorage.setItem('mp15-tab', tab); } catch (e2) { /* ignore */ } renderPad(); });
  $('#padtabs').addEventListener('click', e => { const b = e.target.closest('.tab'); if (!b) return; tab = b.dataset.tab; try { localStorage.setItem('mp15-tab', tab); } catch (e2) {} renderPad(); });
  $('#pad').addEventListener('click', e => { const b = e.target.closest('.pk'); if (b && b.dataset.id) key(b.dataset.id); });

  function render() {
    digitsEl.innerHTML = lcdCells(temp).map(o =>
      `<div class="cell">${o.c === ' ' ? '' : o.c}${o.m ? `<i class="${o.m === ',' ? 'c' : ''}"></i>` : ''}</div>`).join('');
    const on = { BEGIN: S.fin.begin, DMY: S.fin.dmy, C: isCx(), USER: S.user, f: S.shift === 'f', g: S.shift === 'g', h: S.shift === 'h', RAD: S.ang === 'RAD', GRAD: S.ang === 'GRD', PRGM: S.prgm };
    document.querySelectorAll('#ann [data-a]').forEach(s => s.classList.toggle('on', S.on && !!on[s.dataset.a]));
    if (S.shift) calc.dataset.s = S.shift; else delete calc.dataset.s;
    const st = [['T', S.t, S.ti], ['Z', S.z, S.zi], ['Y', S.y, S.yi], ['X', S.x, S.xi], ['LSTx', S.last, S.lasti]];
    const cxs = (v, vi) => fullStr(v) + (isCx() && !isMat(v) ? (vi.isNeg() ? ' − ' : ' + ') + fullStr(vi.abs()) + ' i' : '');
    $('#stack').innerHTML = st.map(([k, v, vi]) => `<div class="row${k === 'X' ? ' x' : ''}"><span>${k}</span><code>${cxs(v, vi)}</code></div>`).join('');
    renderMatrices();
    renderData();
    renderFin();
    $('#regs').innerHTML = S.R.map((v, i) => `<div><b>${i === 20 ? 'I' : 'R' + (i < 10 ? i : '.' + (i - 10))}</b> ${fullStr(v)}</div>`).join('');
    renderListing();
    const p = S.pend;
    $('#mode').textContent = `${S.prgm ? 'Program mode · ' : ''}${S.disp} ${S.n} · ${S.ang === 'GRD' ? 'GRAD' : S.ang} · ${getP()} significant digits` +
      (p ? ` · waiting for the rest of ${mnemonic({ op: p.op, a: {} }).trim()}` : '') + (S.user ? ' · USER' : '') + (S.autoCx ? ' · AUTO C' : '');
  }

  function renderFin() {
    const f = S.fin;
    $('#finregs').innerHTML = [['n', f.n], ['i', f.i], ['PV', f.pv], ['PMT', f.pmt], ['FV', f.fv]]
      .map(([k, v]) => `<div><b>${k}</b> ${fullStr(v)}</div>`).join('') + `<div><b>mode</b> ${f.begin ? 'BEGIN' : 'END'} · ${f.dmy ? 'D.MY' : 'M.DY'}</div>`;
    $('#cftab').innerHTML = f.cf.length ? '<tr><th>j</th><th>CFj</th><th>Nj</th></tr>' + f.cf.map((c, j) => `<tr><td>${j}</td><td>${fullStr(c.v)}</td><td>${c.nj}</td></tr>`).join('') : '';
  }
  function renderData() {
    const d = S.data, short = v => { const r = v.toSD(10); return r.isZero() ? '0' : (r.e >= -5 && r.e < 10 ? r.toFixed() : r.toExponential().replace('e+', 'e')); };
    $('#dcount').textContent = `${d.length} point${d.length === 1 ? '' : 's'} · fit ${S.fit}`;
    $('#dtab').innerHTML = d.length ? '<tr><th>#</th><th>x</th><th>y</th></tr>' + d.map(([x, y], i) => `<tr><td>${i + 1}</td><td>${short(x)}</td><td>${short(y)}</td></tr>`).join('') : '';
  }
  function renderMatrices() {
    const short = v => { const r = v.toSD(10); return r.isZero() ? '0' : (r.e >= -5 && r.e < 10 ? r.toFixed() : r.toExponential().replace('e+', 'e')); };
    $('#mats').innerHTML = MATS.map(n => {
      const m = S.M[n], tag = n === S.result ? ' <em>result</em>' : '';
      if (!m.r || !m.c) return `<div class="mat"><b>${n}</b> 0 × 0${tag}</div>`;
      if (m.cx && m.r % 2 === 0) {                           // partitioned complex matrix: show re ± im i
        const h = m.r / 2, z = Array.from({ length: h }, (_, i) => '<tr>' + Array.from({ length: m.c }, (_, j) => {
          const im = m.v[(h + i) * m.c + j]; return `<td style="white-space:nowrap">${short(m.v[i * m.c + j])} ${im.isNeg() && !im.isZero() ? '−' : '+'} ${short(im.abs())}i</td>`;
        }).join('') + '</tr>');
        return `<div class="mat"><b>${n}</b> ${h} × ${m.c} complex, stored ${m.r} × ${m.c}${tag}<div class="scroll"><table>${z.join('')}</table></div></div>`;
      }
      const rows = []; for (let i = 0; i < m.r; i++) rows.push('<tr>' + m.v.slice(i * m.c, (i + 1) * m.c).map(v => `<td>${short(v)}</td>`).join('') + '</tr>');
      return `<div class="mat"><b>${n}</b> ${m.r} × ${m.c}${tag}<div class="scroll"><table>${rows.join('')}</table></div></div>`;
    }).join('');
  }
  let lastList = '';
  function renderListing() {
    const rows = ['<li class="ln0' + (S.pc === 0 ? ' cur' : '') + '"><span>000</span><b>top of memory</b><i></i></li>']
      .concat(S.prog.map((ins, i) => `<li${S.pc === i + 1 ? ' class="cur"' : ''}><span>${String(i + 1).padStart(3, '0')}</span><b>${esc(mnemonic(ins))}</b><i>${keyCodes(ins).map(c => c.trim()).join(' ')}</i></li>`));
    const html = rows.join('');
    if (html !== lastList) { $('#plist').innerHTML = html; lastList = html; }
    $('#pcount').textContent = `${S.prog.length} line${S.prog.length === 1 ? '' : 's'}`;
    const cur = $('#plist .cur'), box = $('#plist');
    if (cur && S.prgm) {                       // scroll the listing box only, never the page
      const top = cur.offsetTop - box.offsetTop, bottom = top + cur.offsetHeight;
      if (top < box.scrollTop) box.scrollTop = top;
      else if (bottom > box.scrollTop + box.clientHeight) box.scrollTop = bottom - box.clientHeight;
    }
  }
  const esc = t => t.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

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
  $('#copyprog').addEventListener('click', () => {
    const text = S.prog.map((ins, i) => `${String(i + 1).padStart(3, '0')}  ${mnemonic(ins).padEnd(14)} ${keyCodes(ins).map(c => c.trim()).join(' ')}`).join('\n');
    navigator.clipboard.writeText(text || '(empty)').then(() => hooks.msg('Program listing copied.'), () => hooks.msg('The browser blocked clipboard access.'));
  });
  $('#onkey').addEventListener('click', () => { S.on = !S.on; S.shift = null; S.pend = null; if (!S.on) finalize(); render(); save(); });

  let armed = false; const rb = $('#reset');
  rb.addEventListener('click', () => {
    if (!armed) { armed = true; rb.textContent = 'Click again to confirm'; setTimeout(() => { armed = false; rb.textContent = 'Clear all memory'; }, 3000); return; }
    armed = false; rb.textContent = 'Clear all memory'; resetAll(); hooks.msg('Memory cleared.'); render(); save();
  });

  const KB = { '+': 'add', '-': 'sub', '*': 'mul', '/': 'div', '.': 'dot', ',': 'dot', Enter: 'enter', Backspace: 'bsp',
    f: 'f', g: 'g', h: 'h', e: 'eex', E: 'eex', n: 'chs', x: 'xy', '^': 'yx', q: 'sqrt', r: 'rs' };
  document.addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.target.closest('select,button:not(.k),input,textarea,summary,[contenteditable]')) return;
    if (e.key === 'Escape') { S.shift = null; S.pend = null; render(); return; }
    const id = /^\d$/.test(e.key) ? e.key : KB[e.key]; if (!id) return;
    e.preventDefault();
    const b = kbEl.querySelector(`[data-id="${id}"]`);
    if (b) { b.classList.add('pr'); setTimeout(() => b.classList.remove('pr'), 110); }
    key(id);
  });
  render();
}
