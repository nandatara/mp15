// The Library tab: classic test matrices, constants, the example catalogue, and the user's saved items.
import { S, MATS } from '../core/state.js';
import { D, done, fullStr } from '../core/precision.js';
import { finalize, push } from '../core/stack.js';
import { press } from '../core/dispatch.js';
import { MATRICES, loadMatrix } from '../library/matrices.js';
import { MATH_CONSTANTS, PHYS_CONSTANTS, physValue } from '../library/constants.js';
import { CATALOGUE, keyTokens } from '../library/catalogue.js';
import { KINDS, capture, restore, loadItems, saveItems, validImport } from '../library/items.js';

const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const SECTIONS = { mat: 'Test matrices', const: 'Constants', cat: 'Examples', mine: 'My items' };
let section = 'cat';
try { section = localStorage.getItem('mp15-lib-section') || 'cat'; } catch (e) { /* default */ }
const preview = v => { const s = fullStr(v); return s.length > 26 ? s.slice(0, 24) + '…' : s; };
const errText = e => (e && e.calcErr !== undefined ? `Error ${e.calcErr}` : e && e.message ? e.message : 'That did not work.');
/** Keystrokes as key caps. */
const caps = keys => keyTokens(keys).map(t => `<kbd>${esc(t)}</kbd>`).join(' ');

export function mountLibrary(root, after) {
  const draw = () => {
    root.innerHTML = `<div class="lib">
      <div class="libnav">${Object.entries(SECTIONS).map(([k, t]) => `<button class="btn${k === section ? ' on' : ''}" data-sec="${k}">${t}</button>`).join('')}</div>
      <div id="libmsg" class="padnote" role="status"></div>
      <div id="libbody">${body()}</div></div>`;
  };
  const say = (t, bad) => { const m = root.querySelector('#libmsg'); m.innerHTML = t; m.classList.toggle('bad', !!bad); };

  function body() {
    if (section === 'mat') return `<table class="libt"><tr><th>Matrix</th><th>About</th><th>n</th><th></th></tr>${Object.entries(MATRICES).map(([id, M]) => `
      <tr><td><b>${esc(M.name)}</b></td><td>${esc(M.about)}</td>
      <td>${M.n ? `<input class="libn" data-n="${id}" value="${M.n[2]}" inputmode="numeric" aria-label="Size of ${esc(M.name)}">` : '8'}</td>
      <td class="nowrap">into <select data-into="${id}" aria-label="Load into">${MATS.map(m => `<option>${m}</option>`).join('')}</select> <button class="btn" data-load="${id}">Load</button></td></tr>`).join('')}</table>`;
    if (section === 'const') {
      const math = Object.entries(MATH_CONSTANTS).map(([id, c]) => `<tr><td class="sym">${esc(c.sym)}</td><td>${esc(c.name)}<small>${esc(c.about)}</small></td><td class="mono">${esc(preview(c.value()))}</td><td><button class="btn" data-mc="${id}">→ X</button></td></tr>`).join('');
      const phys = Object.entries(PHYS_CONSTANTS).map(([id, c]) => `<tr><td class="sym">${esc(c.sym)}</td><td>${esc(c.name)}<small>${esc(c.unit)}${c.unc === 'exact' ? ' · exact' : ` · uncertainty ${esc(c.unc)} in the last digits`}</small></td><td class="mono">${esc(preview(physValue(c)))}</td><td><button class="btn" data-pc="${id}">→ X</button></td></tr>`).join('');
      return `<h3 class="libh">Mathematical (computed to P digits)</h3><table class="libt">${math}</table><h3 class="libh">Physical (CODATA 2018)</h3><table class="libt">${phys}</table>`;
    }
    if (section === 'cat') {
      const secs = [...new Set(CATALOGUE.map(c => c.sec))];
      return secs.map(sname => `<h3 class="libh">${esc(sname)}</h3><ol class="libcat">${CATALOGUE.map((c, i) => [c, i]).filter(([c]) => c.sec === sname).map(([c, i]) => {
        const replaces = [c.setup?.keys ? 'program memory' : null, c.setup?.matrix ? `matrix ${c.setup.matrix[1]}` : null, c.setup?.data ? 'Σ+ data' : null].filter(Boolean);
        return `<li><div class="ct">${esc(c.title)}</div>
          ${c.setup?.keys ? `<div class="ck"><span>program</span> ${caps(c.setup.keys)}</div>` : ''}
          ${c.setup?.matrix ? `<div class="ck"><span>first</span> Library → ${esc(MATRICES[c.setup.matrix[0]].name)}, n = ${c.setup.matrix[2]}, into ${c.setup.matrix[1]}</div>` : ''}
          ${c.setup?.data ? `<div class="ck"><span>data</span> ${c.setup.data.map(([x, y]) => `(${x}, ${y})`).join(' ')} — y ENTER x Σ+</div>` : ''}
          <div class="ck"><span>keys</span> ${caps(c.keys)}</div>
          <div class="ce"><span>${c.in === 'y' ? 'Y' : 'X'}</span> ${esc(c.expect)}${c.expect.length > 12 ? '…' : ''}</div>
          <button class="btn" data-run="${i}">Run${replaces.length ? ` (replaces ${replaces.join(' and ')})` : ''}</button></li>`;
      }).join('')}</ol>`).join('');
    }
    // my items
    const items = loadItems();
    return `<div class="libsave">
        <label class="symvar">Save <select id="libkind">${Object.entries(KINDS).map(([k, t]) => `<option value="${k}">${esc(t)}</option>`).join('')}</select></label>
        <input id="libexpr" class="libwide" placeholder="expression, e.g. exp(-x^2)" hidden aria-label="Expression to save">
        <label class="symvar">as <input id="libname" class="libwide" placeholder="name" maxlength="40"></label>
        <button class="btn" id="libsave">Save</button>
        <button class="btn" id="libexport" ${items.length ? '' : 'disabled'}>Export all…</button>
        <label class="btn libfile">Import…<input type="file" id="libimport" accept="application/json,.json" hidden></label>
      </div>
      ${items.length ? `<table class="libt"><tr><th>Name</th><th>What</th><th>Saved</th><th></th></tr>${items.map((it, i) => `<tr><td><b>${esc(it.name)}</b></td><td>${esc(KINDS[it.kind])}${it.kind === 'expr' ? `: <code>${esc(it.body.text)}</code>` : ''}</td><td>${esc((it.when || '').slice(0, 16).replace('T', ' '))}</td>
        <td class="nowrap">${MATS.includes(it.kind) ? `into <select data-to="${i}">${MATS.map(m => `<option ${m === it.kind ? 'selected' : ''}>${m}</option>`).join('')}</select> ` : ''}<button class="btn" data-get="${i}">Load</button> <button class="btn" data-del="${i}" aria-label="Delete ${esc(it.name)}">✕</button></td></tr>`).join('')}</table>`
        : '<p class="padnote">Nothing saved yet. Items are kept in this browser; use Export to keep a copy or move them to another computer.</p>'}`;
  }

  function runExample(c) {
    if (S.prgm) return say('Leave program mode first (g P/R).', true);
    if (c.setup?.keys) { S.prog = []; S.pc = 0; S.symDefs = {}; for (const k of c.setup.keys.split(/\s+/)) press(k); }
    if (c.setup?.matrix) loadMatrix(c.setup.matrix[0], c.setup.matrix[2], c.setup.matrix[1]);
    if (c.setup?.data) S.data = c.setup.data.map(([x, y]) => [new D(x), new D(y)]);
    if (S.error !== null) press('bsp');
    for (const k of c.keys.split(/\s+/)) press(k);
    after();
    const got = S.error !== null ? `Error ${S.error}` : fullStr(c.in === 'y' ? S.y : S.x);
    say(`${esc(c.title)}: ${c.in === 'y' ? 'Y' : 'X'} = <b>${esc(got)}</b>`);
  }

  root.onclick = ev => {
    const b = ev.target.closest('button'); if (!b) return;
    try {
      if (b.dataset.sec) { section = b.dataset.sec; try { localStorage.setItem('mp15-lib-section', section); } catch (e) { /* ignore */ } return draw(); }
      if (b.dataset.load) {
        const id = b.dataset.load, inp = root.querySelector(`[data-n="${id}"]`), into = root.querySelector(`[data-into="${id}"]`).value;
        const [r, c] = loadMatrix(id, inp ? parseInt(inp.value, 10) : 0, into); after();
        return say(`Loaded the ${esc(MATRICES[id].name)} matrix (${r} × ${c}) into ${into}. RCL MATRIX ${into} (RCL CHS ${'ABCDE'.indexOf(into) >= 0 ? ['√x', 'eˣ', '10ˣ', 'yˣ', '1/x']['ABCDE'.indexOf(into)] : ''}) puts it in X.`);
      }
      if (b.dataset.mc || b.dataset.pc) {
        const c = b.dataset.mc ? MATH_CONSTANTS[b.dataset.mc] : PHYS_CONSTANTS[b.dataset.pc];
        const v = b.dataset.mc ? c.value() : physValue(c);
        finalize(); push(done(v)); after();
        return say(`${esc(c.sym)} = ${esc(fullStr(done(v)))}${c.unit ? ` ${esc(c.unit)}` : ''} is in X.`);
      }
      if (b.dataset.run) return runExample(CATALOGUE[+b.dataset.run]);
      if (b.id === 'libsave') {
        const kind = root.querySelector('#libkind').value, name = root.querySelector('#libname').value.trim() || KINDS[kind];
        const body2 = capture(kind, root.querySelector('#libexpr').value);
        const items = loadItems().filter(it => it.name !== name);
        items.unshift({ name, kind, body: body2, when: new Date().toISOString() });
        if (!saveItems(items)) return say('The browser would not store it (storage full or disabled).', true);
        draw(); return say(`Saved “${esc(name)}”.`);
      }
      if (b.dataset.get !== undefined) {
        const it = loadItems()[+b.dataset.get], to = root.querySelector(`[data-to="${b.dataset.get}"]`);
        const what = restore(it, to ? to.value : undefined);
        if (it.kind === 'x') { finalize(); push(done(new D(it.body.x)), new D(it.body.xi || 0)); }
        if (it.kind === 'expr') {
          try { localStorage.setItem('mp15-sym-pending', it.body.text); } catch (e) { /* ignore */ }
          window.dispatchEvent(new CustomEvent('mp15-tab', { detail: 'sym' }));
          return;
        }
        after(); return say(`Loaded “${esc(it.name)}”: ${esc(what)}.`);
      }
      if (b.dataset.del !== undefined) { const items = loadItems(); const [gone] = items.splice(+b.dataset.del, 1); saveItems(items); draw(); return say(`Deleted “${esc(gone.name)}”.`); }
      if (b.id === 'libexport') {
        const blob = new Blob([JSON.stringify(loadItems(), null, 1)], { type: 'application/json' });
        const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'mp15-library.json'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
      }
    } catch (e) { say(errText(e), true); }
  };
  root.onchange = ev => {
    if (ev.target.id === 'libkind') root.querySelector('#libexpr').hidden = ev.target.value !== 'expr';
    if (ev.target.id === 'libimport' && ev.target.files[0]) {
      ev.target.files[0].text().then(t => {
        let json; try { json = JSON.parse(t); } catch (e) { json = null; }
        if (!validImport(json)) return say('That file is not an MP-15 library export.', true);
        const names = new Set(json.map(it => it.name)), items = [...json, ...loadItems().filter(it => !names.has(it.name))];
        saveItems(items); draw(); say(`Imported ${json.length} item${json.length === 1 ? '' : 's'}.`);
      });
    }
  };
  draw();
}
