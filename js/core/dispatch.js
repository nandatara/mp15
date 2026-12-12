// Keystroke dispatcher: shift keys, prefixes (FIX n, STO n, HYP …) and errors.
// press(id) is the single entry point for the UI and for tests.
import { done } from './precision.js';
import { S, hooks, save } from './state.js';
import { digit, push, unary } from './stack.js';
import { OPS, AR, Tr } from '../ops.js';
import { KM } from '../keys.js';

/** Returns true if the key completed or extended the pending prefix. */
function handlePend(layer, id) {
  const p = S.pend, d = /^\d$/.test(id) && !layer;
  if (['FIX', 'SCI', 'ENG'].includes(p.t)) {
    if (d) { S.disp = p.t; S.n = +id; S.pend = null; return true; }
    return false;
  }
  if (p.t === 'HYP' || p.t === 'AHYP') {
    if (!layer && ['sin', 'cos', 'tan'].includes(id)) {
      S.pend = null; unary((p.t === 'HYP' ? Tr.hyp : Tr.ahyp)[id])(); return true;
    }
    return false;
  }
  // STO / RCL [+ − × ÷] [.] digit
  if (!layer && AR[id] && !p.ar && !p.dot) { p.ar = id; return true; }
  if (!layer && id === 'dot' && !p.dot) { p.dot = true; return true; }
  if (d) {
    const i = (p.dot ? 10 : 0) + (+id); S.pend = null;
    if (p.t === 'STO') { S.R[i] = p.ar ? done(AR[p.ar](S.R[i], S.x)) : S.x; S.lift = true; }
    else if (p.ar) { const x = S.x; S.x = done(AR[p.ar](x, S.R[i])); S.last = x; S.lift = true; }
    else push(S.R[i]);
    return true;
  }
  if (p.t === 'RCL' && !layer && id === 'sig' && !p.ar) { S.pend = null; push(S.R[5]); push(S.R[3]); return true; }
  return false;
}

export function press(id) {
  if (!S.on) return;
  hooks.msg('');
  if (S.error !== null) { S.error = null; S.shift = null; S.pend = null; return; }  // any key clears an error
  if (id === 'f' || id === 'g' || id === 'h') { S.shift = id; return; }
  const layer = S.shift || ''; S.shift = null;
  try {
    if (S.pend) {
      if (handlePend(layer, id)) { save(); return; }
      S.pend = null;
      if (id === 'bsp' && !layer) return;            // ← cancels the prefix only
    }
    const op = OPS[layer + ':' + id];
    if (op) op();
    else if (!layer && /^\d$/.test(id)) digit(id);
    else if (!layer && id === 'dot') digit('.');
    else {
      const lab = layer ? KM[id][layer] : KM[id].main;
      if (lab) hooks.msg(`<b>${layer ? layer + ' ' : ''}${lab}</b> belongs to phase 1b (programming, SOLVE, ∫, complex and matrices).`);
    }
  } catch (e) {
    if (e && e.calcErr !== undefined) S.error = e.calcErr; else { console.error(e); S.error = 0; }
    S.pend = null;
  }
  save();
}

/** Convenience for tests and scripting: press('2 enter 3 add'). */
export function keys(seq) { for (const k of seq.trim().split(/\s+/)) press(k); }
