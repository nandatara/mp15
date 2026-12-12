// Keystroke dispatcher: shift keys, instruction assembly, program mode and errors.
// press(id) is the single entry point for the UI and for tests.
//
//   key ─▶ assembler (ARGSPEC/feed) ─▶ complete instruction ─┬─▶ program mode: insert as a step
//                                                             └─▶ run mode: exec(ins, 'kbd')
import { E, fullStr } from './precision.js';
import { S, hooks, save, isCx, clearCx } from './state.js';
import { isMat } from './matref.js';
import { finalize } from './stack.js';
import { exec, known } from './exec.js';
import { clearPrefix } from '../ops.js';
import { ARGSPEC, ROW1, feed } from '../programming/assembler.js';
import { step } from '../programming/runner.js';
import { KM } from '../keys.js';
import { PADKEYS } from '../pad/index.js';

const MAXLINES = 999;

/** Keys that act immediately and are never recorded in a program. */
const NONPROG = {
  'g:rs': () => { finalize(); S.prgm = !S.prgm; },                                      // P/R
  ':sst': () => { if (S.prgm) S.pc = S.pc >= S.prog.length ? 0 : S.pc + 1; else singleStep(); }, // SST
  'g:sst': () => { S.pc = S.pc <= 0 ? S.prog.length : S.pc - 1; },                     // BST
  'f:rdn': () => {                                                                        // CLEAR PRGM
    if (S.prgm) { S.prog = []; S.pc = 0; hooks.msg('Program memory cleared.'); } else { S.pc = 0; S.rets = []; }
  },
  'f:rcl': () => { S.user = !S.user; },                                                 // USER
  'g:rcl': () => hooks.msg(`Program memory: <b>${S.prog.length}</b> of ${MAXLINES} lines. Registers R0–R9, R.0–R.9 and I.`), // MEM
  'f:bsp': clearPrefix,                                                                   // CLEAR PREFIX
  'h:8': () => { finalize(); hooks.copy(fullStr(S.x)); },                               // COPY
  'f:cos': () => { finalize(); hooks.showImag(); },
  'h:9': () => {                                                                         // AUTO C
    S.autoCx = !S.autoCx;
    if (S.autoCx) return hooks.msg('<b>AUTO C on:</b> results that aren\'t real switch to complex mode instead of giving Error 0.');
    const was = isCx(); if (was) { finalize(); clearCx(); }
    hooks.msg('<b>AUTO C off</b>' + (was ? ' and complex mode off' : '') + ': Error 0 for results that aren\'t real, as on the 15C.');
  },                                      // (i): show imaginary part
};

/** SST in run mode: execute one program line. */
function singleStep() {
  if (!S.prog.length) return;
  S.running = true;
  try { step(); } finally { S.running = false; }
}

/** Handle an error thrown while executing. Exported for the UI's program runner. */
export function fail(e) {
  S.running = false; S.pend = null;
  if (e && e.calcErr !== undefined) S.error = e.calcErr;
  else if (e && e.nyi) hooks.msg(nyiMsg(e.nyi));
  else { console.error(e); S.error = [S.x, S.y, S.z, S.t].some(isMat) ? 1 : 0; }   // a number op given a matrix
}
function nyiMsg(op) {
  if (op.startsWith('p:')) return 'That key isn\'t available yet.';
  const [layer, id] = op.split(':'), lab = layer ? KM[id][layer] : KM[id].main;
  return `<b>${layer ? layer + ' ' : ''}${lab}</b> isn't available yet.`;
}

/** A finished instruction: store it (program mode) or run it. */
function complete(ins) {
  if (ins.op === ':gto' && ins.a.line !== undefined) {          // GTO CHS nnn moves the line pointer
    if (ins.a.line > S.prog.length) throw E(4);
    S.pc = ins.a.line; return;
  }
  if (S.prgm) {
    if (!known(ins.op)) { hooks.msg(nyiMsg(ins.op)); return; }
    if (S.prog.length >= MAXLINES) throw E(10);
    S.prog.splice(S.pc, 0, ins); S.pc++;
    return;
  }
  exec(ins, 'kbd');
}

export function press(id) {
  if (!S.on) return;
  if (S.running) { S.running = false; S.paused = false; hooks.msg('Program stopped.'); return; }  // any key stops it
  hooks.msg('');
  if (S.error !== null) { S.error = null; S.shift = null; S.pend = null; return; }               // any key clears an error
  if (id === 'f' || id === 'g' || id === 'h') { S.shift = id; return; }

  if (id.startsWith('p:')) {                                       // extension keypad: a complete instruction
    S.shift = null; S.pend = null;
    if (PADKEYS[id] && PADKEYS[id].arg) { S.pend = { op: id, spec: PADKEYS[id].arg, a: {}, keys: [id] }; return save(); }
    try { complete({ op: id, keys: [id] }); } catch (e) { fail(e); }
    return save();
  }
  let layer = S.shift || ''; S.shift = null;
  // USER mode swaps the unshifted and f functions of the A–E keys
  if (S.user && !S.pend && ROW1.includes(id) && (layer === '' || layer === 'f')) layer = layer ? '' : 'f';
  const ks = layer ? [layer, id] : [id];

  try {
    if (S.pend) {
      const r = feed(S.pend, layer, id);
      if (r === 'more') { S.pend.keys.push(...ks); return save(); }
      if (r === 'done') {
        const p = S.pend; S.pend = null; p.keys.push(...ks);
        complete({ op: p.op, a: p.a, keys: p.keys });
        return save();
      }
      S.pend = null;                                   // key doesn't fit: drop the prefix
      if (id === 'bsp' && !layer) return save();        // ← just cancels it
    }
    const op = layer + ':' + id;
    if (NONPROG[op]) { NONPROG[op](); return save(); }
    if (S.prgm && op === ':bsp') {                      // ← in program mode deletes the current line
      if (S.pc > 0) { S.prog.splice(S.pc - 1, 1); S.pc--; }
      return save();
    }
    if (ARGSPEC[op]) { S.pend = { op, spec: ARGSPEC[op], a: {}, keys: ks }; return save(); }
    if (layer === 'f' && ROW1.includes(id)) { complete({ op: ':gsb', a: { lab: 'ABCDE'[ROW1.indexOf(id)] }, keys: ks }); return save(); }
    complete({ op, keys: ks });
  } catch (e) { fail(e); }
  save();
}

/** Convenience for tests and scripting: keys('2 enter 3 add'). */
export function keys(seq) { for (const k of seq.trim().split(/\s+/)) press(k); }
