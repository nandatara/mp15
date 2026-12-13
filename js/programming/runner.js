// Program execution: flow control (LBL, GTO, GSB, RTN, R/S, PSE), tests, loop counters, flags,
// and callFn(), which SOLVE and ∫ use to evaluate a user's program as a function.
import { D, E, zero } from '../core/precision.js';
import { S, hooks, REG_I, CX_FLAG, clearCx } from '../core/state.js';
import { finalize } from '../core/stack.js';
import { exec, regIndex } from '../core/exec.js';
import { solve } from './solve.js';
import { integrate } from './integrate.js';

export const MAXRET = 7;      // subroutine levels, as on the 15C
const SUB = -1;               // return-stack marker for callFn()
const MAXSTEPS = 5e7;

/** I → label: 0–9 → "0"–"9", 10–19 → ".0"–".9", 20–24 → A–E */
function labelFromI() {
  const n = S.R[REG_I].abs().trunc().toNumber();
  if (n < 10) return String(n); if (n < 20) return '.' + (n - 10); if (n < 25) return 'ABCDE'[n - 20];
  throw E(4);
}
/** Line number of LBL lab, searching downward from the current line and wrapping (Error 4 if absent). */
export function findLabel(lab) {
  if (lab === 'I') lab = labelFromI();
  const n = S.prog.length;
  for (let k = 1; k <= n; k++) {
    const line = ((S.pc + k - 1) % n) + 1, ins = S.prog[line - 1];
    if (ins.op === 'f:sst' && ins.a.lab === lab) return line;
  }
  throw E(4);
}

function doReturn() {
  if (S.rets.length) { const r = S.rets.pop(); if (r === SUB) return 'subret'; S.pc = r; return 'cont'; }
  S.pc = 0; S.running = false; return 'stop';          // top-level RTN: back to line 000
}

/** Execute the next program line. Running past the last line acts as RTN. */
export function step() {
  if (S.pc >= S.prog.length) return doReturn();
  S.pc++;
  return exec(S.prog[S.pc - 1], 'prog') || 'cont';
}

/** Run until the program stops (used by tests; the browser runs in time slices instead). */
export function runSync() { let n = 0; while (S.running) { step(); if (++n > MAXSTEPS) { S.running = false; throw E(0); } } }
hooks.run = runSync;

function startRun() { S.running = true; hooks.run(); }

/** Evaluate the program at label lab as f(x): x fills the stack, the result is X.
 *  With two arguments, f(x, y): y in X, x in Y, Z and T (used for ODEs). */
export function callFn(lab, x, y) {
  const line = findLabel(lab), savePc = S.pc, wasRunning = S.running;
  if (S.rets.length >= MAXRET) throw E(5);
  S.entering = false; S.ent = null;
  if (y === undefined) S.x = S.y = S.z = S.t = x; else { S.x = y; S.y = S.z = S.t = x; }
  S.xi = S.yi = S.zi = S.ti = zero(); S.lift = true;
  S.rets.push(SUB); S.pc = line; S.running = true;
  try {
    for (let n = 0; ; n++) {
      const r = step();
      if (r === 'subret') break;
      if (r === 'stop' || n > MAXSTEPS) throw E(0);
    }
    finalize();
    return S.x;
  } finally { S.pc = savePc; S.running = wasRunning; }
}

/** Evaluate the program at label lab at a complex point z = { re, im } (complex mode); returns { re, im }. */
export function callFnC(lab, z) {
  const line = findLabel(lab), savePc = S.pc, wasRunning = S.running;
  if (S.rets.length >= MAXRET) throw E(5);
  S.entering = false; S.ent = null;
  S.x = S.y = S.z = S.t = z.re; S.xi = S.yi = S.zi = S.ti = z.im; S.lift = true;
  S.rets.push(SUB); S.pc = line; S.running = true;
  try {
    for (let n = 0; ; n++) { const r = step(); if (r === 'subret') break; if (r === 'stop' || n > MAXSTEPS) throw E(0); }
    finalize();
    return { re: S.x, im: S.xi };
  } finally { S.pc = savePc; S.running = wasRunning; }
}
/** Next label in sequence: A→B→…→E, 0→1→…→9 (for systems f₁, f₂, … at consecutive labels). */
export function nextLabel(lab, k) {
  const i = 'ABCDE'.indexOf(lab);
  if (i >= 0) { if (i + k > 4) throw E(4); return 'ABCDE'[i + k]; }
  if (/^\d$/.test(lab)) { if (+lab + k > 9) throw E(4); return String(+lab + k); }
  throw E(4);
}

/** Conditional: in a program, skip the next line when false; from the keyboard, show the answer. */
function test(cond, ctx) {
  if (ctx === 'prog') { if (!cond) S.pc++; }
  else hooks.temp(cond ? ' true' : ' FALSE', 900);
}
/** TEST 0–9 */
const TESTS = [
  (x) => !x.isZero(), (x) => x.gt(0), (x) => x.lt(0), (x) => x.gte(0), (x) => x.lte(0),
  (x, y) => x.eq(y), (x, y) => !x.eq(y), (x, y) => x.gt(y), (x, y) => x.lt(y), (x, y) => x.gte(y),
];
/** DSE / ISG on a control number nnnnn.xxxyy (counter, test value, step; step 00 means 1). */
function loop(ins, ctx, inc) {
  finalize();
  const i = regIndex(ins.a.reg), v = S.R[i];
  const cnt = v.trunc(), fr = v.minus(cnt).abs();
  const f5 = fr.times(100000).round().toNumber();       // the five decimals xxxyy, as the 15C reads them
  const xxx = new D(Math.floor(f5 / 100)), yy = new D(f5 % 100 || 1);
  const nc = inc ? cnt.plus(yy) : cnt.minus(yy);
  S.R[i] = nc.isNeg() ? nc.minus(fr) : nc.plus(fr);
  const skip = inc ? nc.gt(xxx) : nc.lte(xxx);
  if (ctx === 'prog' && skip) S.pc++;
}

/** Instructions that change the flow of a program. Keys are layer:id ops. */
export const CONTROL = {
  'f:sst': () => {},                                            // LBL: marker only
  ':gto': ins => { finalize(); S.pc = findLabel(ins.a.lab); },
  ':gsb': (ins, ctx) => {
    finalize(); const line = findLabel(ins.a.lab);
    if (ctx === 'prog') { if (S.rets.length >= MAXRET) throw E(5); S.rets.push(S.pc); S.pc = line; }
    else { S.rets = []; S.pc = line; startRun(); }
  },
  'g:gsb': (ins, ctx) => { if (ctx === 'prog') return doReturn(); finalize(); S.pc = 0; S.rets = []; },   // RTN
  ':rs': (ins, ctx) => {
    if (ctx === 'prog') { S.running = false; return 'stop'; }
    finalize(); if (S.prog.length) { S.rets = S.rets.filter(r => r !== SUB); startRun(); }
  },
  'f:rs': (ins, ctx) => { if (ctx === 'prog') hooks.pause(); },  // PSE
  'g:div': (ins, ctx) => { finalize(); test(S.x.lte(S.y), ctx); },        // x≤y
  'g:mul': (ins, ctx) => { finalize(); test(S.x.isZero(), ctx); },         // x=0
  'g:sub': (ins, ctx) => { finalize(); test(TESTS[ins.a.n](S.x, S.y), ctx); },
  'g:4': ins => { S.flags[ins.a.n] = true; },                               // SF
  'g:5': ins => { if (ins.a.n === CX_FLAG) clearCx(); else S.flags[ins.a.n] = false; },   // CF (CF 8 leaves complex mode)
  'g:6': (ins, ctx) => test(S.flags[ins.a.n], ctx),                         // F?
  'f:5': (ins, ctx) => loop(ins, ctx, false),                               // DSE
  'f:6': (ins, ctx) => loop(ins, ctx, true),                                // ISG
  'f:div': ins => solve(ins.a.lab),                                          // SOLVE
  'f:mul': ins => integrate(ins.a.lab),                                      // ∫ᵧˣ
};
