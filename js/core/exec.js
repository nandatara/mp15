// The executor: runs one complete instruction, from the keyboard (ctx 'kbd') or a program (ctx 'prog').
import { D, E, done, zero } from './precision.js';
import { S, REG_I } from './state.js';
import { MatRef, isMat } from './matref.js';
import * as St from './stack.js';
import { OPS, AR, HYP_CX, AHYP_CX } from '../ops.js';
import * as Tr from '../functions/trig.js';
import * as Mx from '../functions/matrix.js';
import { CONTROL } from '../programming/runner.js';
import { FIN_KEEP } from '../pad/finance.js';

/** Register argument → index into S.R. I is register 20; (i) uses the integer part of I. */
export function regIndex(r) {
  if (r === 'I') return REG_I;
  if (r === '(i)') { const n = S.R[REG_I].abs().trunc().toNumber(); if (n > REG_I) throw E(3); return n; }
  return r;
}
const num = v => { if (isMat(v)) throw E(1); return v; };

/** USER mode: after STO/RCL A–E, step R1 (column), then R0 (row). Wrapping past the end skips a line. */
function advance(m, ctx) {
  let i = S.R[0].trunc().toNumber(), j = S.R[1].trunc().toNumber() + 1;
  if (j > m.c) { j = 1; i++; }
  if (i > m.r) { i = 1; if (ctx === 'prog') S.pc++; }
  S.R[0] = new D(i); S.R[1] = new D(j);
}

/** STO/RCL with a matrix: element (R0,R1), element (Y,X) with g, the whole matrix, or its dimensions. */
function storeMatrix(a, ctx) {
  const name = a.mat;
  if (a.whole) {                                      // STO MATRIX A: copy a matrix, or fill with X
    if (isMat(S.x)) { const src = Mx.M(S.x); S.M[name] = { r: src.r, c: src.c, v: src.v.slice(), cx: src.cx }; }
    else { const m = S.M[name]; m.v = m.v.map(() => S.x); }
    S.lift = true; return;
  }
  const m = S.M[name]; if (!m.r) throw E(11);
  if (a.g) {                                          // STO g A: value in Z goes to row Y, column X
    const k = Mx.index(m, num(S.y), num(S.x)), v = num(S.z);
    m.v[k] = a.ar ? done(AR[a.ar](m.v[k], v)) : v;
    S.x = v; S.xi = S.zi; S.y = S.t; S.yi = S.ti; S.z = S.t; S.zi = S.ti; S.lift = true; return;
  }
  const k = Mx.index(m, S.R[0], S.R[1]);
  m.v[k] = a.ar ? done(AR[a.ar](m.v[k], num(S.x))) : num(S.x);
  S.lift = true;
  if (S.user) advance(m, ctx);
}
function recallMatrix(a, ctx) {
  const name = a.mat;
  if (a.whole) return St.push(new MatRef(name));                       // RCL MATRIX A: the descriptor
  if (a.dim) { St.push(new D(S.M[name].r)); St.push(new D(S.M[name].c)); return; }  // RCL DIM A
  const m = S.M[name]; if (!m.r) throw E(11);
  if (a.g) {                                                            // RCL g A: element at row Y, column X
    const v = m.v[Mx.index(m, num(S.y), num(S.x))];
    S.last = S.x; S.lasti = S.xi; S.x = v; S.xi = zero(); St.dropStack(); S.lift = true; return;
  }
  const v = m.v[Mx.index(m, S.R[0], S.R[1])];
  if (a.ar) { const x = num(S.x); S.x = done(AR[a.ar](x, v)); S.last = x; S.lift = true; }
  else St.push(v);
  if (S.user) advance(m, ctx);
}

/** MATRIX 0–9 */
function matrixOp(n) {
  St.finalize();
  const x = S.x, y = S.y, needX = () => { if (!isMat(x)) throw E(1); return x; };
  const toScalar = v => { S.last = x; S.x = done(v); S.xi = zero(); S.lift = true; };
  const toDesc = (ref, drop) => { S.last = x; S.x = ref; S.xi = zero(); if (drop) St.dropStack(); S.lift = true; };
  switch (n) {
    case 0: Mx.zeroAll(); return;
    case 1: S.R[0] = new D(1); S.R[1] = new D(1); return;
    case 2: return toDesc(Mx.partitionedToTilde(needX()));
    case 3: return toDesc(Mx.tildeToPartitioned(needX()));
    case 4: return toDesc(Mx.transposeInPlace(needX()));
    case 5: if (!isMat(y)) throw E(1); return toDesc(Mx.tProduct(y, needX()), true);
    case 6: if (!isMat(y)) throw E(1); return toDesc(Mx.residual(y, needX()), true);
    case 7: return toScalar(Mx.rowNorm(needX()));
    case 8: return toScalar(Mx.frobenius(needX()));
    case 9: return toScalar(Mx.det(needX()));
  }
}

/** Instructions that carry an argument but aren't flow control. */
const ARGOPS = {
  'f:7': ins => { St.finalize(); S.disp = 'FIX'; S.n = ins.a.n; },
  'f:8': ins => { St.finalize(); S.disp = 'SCI'; S.n = ins.a.n; },
  'f:9': ins => { St.finalize(); S.disp = 'ENG'; S.n = ins.a.n; },
  ':sto': (ins, ctx) => {
    St.finalize(); const a = ins.a;
    if (a.mat) return storeMatrix(a, ctx);
    if (a.reg === 'ran') return;                       // STO RAN#: seeding is not needed here
    const i = regIndex(a.reg);
    S.R[i] = a.ar ? done(AR[a.ar](num(S.R[i]), num(S.x))) : S.x; S.lift = true;
  },
  ':rcl': (ins, ctx) => {
    St.finalize(); const a = ins.a;
    if (a.mat) return recallMatrix(a, ctx);
    if (a.reg === 'sig') { St.push(S.R[5]); St.push(S.R[3]); return; }   // RCL Σ+: Σy to Y, Σx to X
    const i = regIndex(a.reg);
    if (a.ar) { const x = num(S.x); S.x = done(AR[a.ar](x, num(S.R[i]))); S.last = x; S.lift = true; }
    else St.push(S.R[i]);
  },
  'f:4': ins => { St.finalize(); const i = regIndex(ins.a.reg); [S.x, S.R[i]] = [S.R[i], S.x]; S.lift = true; },
  'f:gto': ins => St.unary(Tr.hyp[ins.a.fn], { cx: HYP_CX[ins.a.fn] })(),
  'g:gto': ins => St.unary(Tr.ahyp[ins.a.fn], { cx: AHYP_CX[ins.a.fn] })(),
  'f:sin': ins => { St.finalize(); Mx.dim(ins.a.mat, num(S.y).trunc().toNumber(), num(S.x).trunc().toNumber()); S.lift = true; },  // DIM
  'f:eex': ins => { St.finalize(); S.result = ins.a.mat; },                                                                         // RESULT
  'f:chs': ins => matrixOp(ins.a.n),                                                                                                 // MATRIX n
};

/** True if op can be executed (and so recorded in a program). */
export const known = op => !!(CONTROL[op] || ARGOPS[op] || OPS[op] || /^:(\d|dot)$/.test(op));

/** Execute one instruction. Control ops may return 'stop' / 'subret' to the runner. */
export function exec(ins, ctx) {
  const op = ins.op, r = run(ins, ctx);
  if (!FIN_KEEP.has(op)) S.finFresh = true;           // a number was keyed or calculated: TVM keys store next
  return r;
}
function run(ins, ctx) {
  const op = ins.op;
  if (CONTROL[op]) return CONTROL[op](ins, ctx);
  if (ARGOPS[op]) return ARGOPS[op](ins, ctx);
  if (/^:\d$/.test(op)) return St.digit(op[1]);
  if (op === ':dot') return St.digit('.');
  if (OPS[op]) return OPS[op](ins, ctx);
  throw { nyi: op };
}
