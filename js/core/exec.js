// The executor: runs one complete instruction, from the keyboard (ctx 'kbd') or a program (ctx 'prog').
import { E, done } from './precision.js';
import { S, REG_I } from './state.js';
import * as St from './stack.js';
import { OPS, AR } from '../ops.js';
import * as Tr from '../functions/trig.js';
import { CONTROL } from '../programming/runner.js';

/** Register argument → index into S.R. I is register 20; (i) uses the integer part of I. */
export function regIndex(r) {
  if (r === 'I') return REG_I;
  if (r === '(i)') { const n = S.R[REG_I].abs().trunc().toNumber(); if (n > REG_I) throw E(3); return n; }
  return r;
}

/** Instructions that carry an argument but aren't flow control. */
const ARGOPS = {
  'f:7': ins => { St.finalize(); S.disp = 'FIX'; S.n = ins.a.n; },
  'f:8': ins => { St.finalize(); S.disp = 'SCI'; S.n = ins.a.n; },
  'f:9': ins => { St.finalize(); S.disp = 'ENG'; S.n = ins.a.n; },
  ':sto': ins => {
    St.finalize(); const a = ins.a;
    if (a.reg === 'ran') return;                       // STO RAN#: seeding is not needed here
    const i = regIndex(a.reg);
    S.R[i] = a.ar ? done(AR[a.ar](S.R[i], S.x)) : S.x; S.lift = true;
  },
  ':rcl': ins => {
    St.finalize(); const a = ins.a;
    if (a.reg === 'sig') { St.push(S.R[5]); St.push(S.R[3]); return; }   // RCL Σ+: Σy to Y, Σx to X
    const i = regIndex(a.reg);
    if (a.ar) { const x = S.x; S.x = done(AR[a.ar](x, S.R[i])); S.last = x; S.lift = true; }
    else St.push(S.R[i]);
  },
  'f:4': ins => { St.finalize(); const i = regIndex(ins.a.reg); [S.x, S.R[i]] = [S.R[i], S.x]; S.lift = true; },
  'f:gto': ins => St.unary(Tr.hyp[ins.a.fn])(),
  'g:gto': ins => St.unary(Tr.ahyp[ins.a.fn])(),
};

/** True if op can be executed (and so recorded in a program). */
export const known = op => !!(CONTROL[op] || ARGOPS[op] || OPS[op] || /^:(\d|dot)$/.test(op));

/** Execute one instruction. Control ops may return 'stop' / 'subret' to the runner. */
export function exec(ins, ctx) {
  const op = ins.op;
  if (CONTROL[op]) return CONTROL[op](ins, ctx);
  if (ARGOPS[op]) return ARGOPS[op](ins);
  if (/^:\d$/.test(op)) return St.digit(op[1]);
  if (op === ':dot') return St.digit('.');
  if (OPS[op]) return OPS[op]();
  throw { nyi: op };
}
