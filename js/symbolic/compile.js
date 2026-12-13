// Compiler: expression → a keystroke program at a label, so SOLVE, ∫ and the numerical tabs can use it.
//
//   LBL A · [RAD] · [STO .0] · body · RTN
//
// x is saved in R.0 on entry and recalled wherever it occurs; x1 … x9 are R.1 … R.9 (as the systems
// solvers set them). RAD is set if the expression uses trig, since the symbolic engine works in radians.
// The body is the expression in postfix order. Each sum or product of two parts evaluates the part that
// needs more stack first (Sethi–Ullman numbering), so most expressions fit the 4-level stack; when one
// doesn't, a part is parked in a scratch register (R9, R8, … down to R2).
import { S } from '../core/state.js';
import { press } from '../core/dispatch.js';
import { getP } from '../core/precision.js';
import { num, isNum, coefOf, isNegTerm, stripCoef, mul, pow, freeVars } from './expr.js';
import { HALF, Q, SymError } from './rational.js';
import { FN } from './functions.js';
import { toText } from './print.js';

const LABELS = { A: 'sqrt', B: 'exp', C: 'tenx', D: 'yx', E: 'inv' };
const TRIG = new Set(['sin', 'cos', 'tan', 'asin', 'acos', 'atan']);
const third = new Q(1n, 3n);

/* ---- expression → binary tree of stack operations ---- */
const L = (keys, kind = 'leaf') => ({ k: kind, keys });
const B = (op, l, r) => ({ k: 'bin', op, l, r });
const U = (keys, a) => ({ k: 'un', keys, a });
const OPKEY = { '+': 'add', '-': 'sub', '*': 'mul', '/': 'div', '^': 'yx', root: 'h yx' };

function intLeaf(n) {
  const s = (n < 0n ? -n : n).toString(), lim = Math.max(10, getP());
  let keys;
  if (s.length <= lim) keys = s.split('').join(' ');
  else {                                                     // m × 10^k
    const m = s.replace(/0+$/, ''), k = s.length - m.length;
    if (m.length > lim || k > 99) throw new SymError(`The number ${s.slice(0, 12)}… is too long to key into a program.`);
    keys = m.split('').join(' ') + ' eex ' + String(k).split('').join(' ');
  }
  const leaf = L(keys, 'numl');
  return n < 0n ? U('chs', leaf) : leaf;
}
function numIR(q) {
  if (q.isInt()) return intLeaf(q.n);
  const f = B('/', intLeaf(q.abs().n), intLeaf(q.d));
  return q.sign < 0 ? U('chs', f) : f;
}
function chain(op, parts) { return parts.reduce((a, b) => B(op, a, b)); }

function ir(x) {
  switch (x.k) {
    case 'num': return numIR(x.q);
    case 'sym':
      if (x.name === 'pi') return L('g eex');
      if (x.name === 'e') return L('h eex');
      if (x.name === 'i') throw new SymError('Programs from this tab are real-valued; the expression contains i.');
      if (x.name === 'x') return L('rcl dot 0');
      if (/^x[1-9]$/.test(x.name)) return L('rcl dot ' + x.name[1]);
      throw new SymError(`A program can only use the variables x and x1 … x9 (found ${x.name}).`);
    case 'add': {
      let acc = ir(x.a[0]);
      for (const t of x.a.slice(1)) acc = isNegTerm(t) ? B('-', acc, ir(negOf(t))) : B('+', acc, ir(t));
      return acc;
    }
    case 'mul': {
      const c = coefOf(x), top = [], bot = [];
      if (c.abs().n !== 1n) top.push(intLeaf(c.abs().n));
      if (c.d !== 1n) bot.push(intLeaf(c.d));
      for (const f of x.a) {
        if (f.k === 'num') continue;
        if (f.k === 'pow' && f.e.k === 'num' && f.e.q.sign < 0) bot.push(ir(isNum(f.e, -1) ? f.b : pow(f.b, num(f.e.q.neg()))));
        else top.push(ir(f));
      }
      let t = top.length ? chain('*', top) : (bot.length ? null : intLeaf(1n));
      if (bot.length) t = t ? B('/', t, chain('*', bot)) : U('inv', chain('*', bot));
      return c.sign < 0 ? U('chs', t) : t;
    }
    case 'pow': {
      const b = x.b, e = x.e;
      if (b.k === 'sym' && b.name === 'e') return U('exp', ir(e));
      if (isNum(b, 10)) return U('tenx', ir(e));
      if (isNum(b, 2)) return U('h exp', ir(e));
      if (e.k === 'num') {
        const q = e.q;
        if (q.eq(HALF)) return U('sqrt', ir(b));
        if (q.eq(third)) return U('h sqrt', ir(b));
        if (isNum(e, 2)) return U('g sqrt', ir(b));
        if (isNum(e, -1)) return U('inv', ir(b));
        if (!q.isInt() && q.d % 2n === 1n) {                    // odd root: real for negative x
          const r = B('root', ir(b), intLeaf(q.d));
          return q.n === 1n ? r : B('^', r, intLeaf(q.n));
        }
      }
      return B('^', ir(b), ir(e));
    }
    case 'fn': {
      const F = FN[x.f]; if (!F) throw new SymError(`Unknown function ${x.f}.`);
      if (F.n === 1) return U(F.keys, ir(x.a[0]));
      return B(F.keys, ir(x.a[0]), ir(x.a[1]));                  // two-argument pad keys: first in Y, second in X
    }
  }
}
function negOf(t) {
  const c = coefOf(t).neg(), r = stripCoef(t);
  if (t.k === 'num') return num(c);
  if (c.isOne()) return r;
  return r.k === 'mul' ? mul(num(c), ...r.a) : mul(num(c), r);
}

/* ---- code generation ---- */
function need(n) {
  if (n.k === 'bin') { const a = need(n.l), b = need(n.r); return a === b ? a + 1 : Math.max(a, b); }
  if (n.k === 'un') return need(n.a);
  return 1;
}
const commutes = op => op === '+' || op === '*';

/** Generate keystrokes for an expression tree with `avail` free stack levels. */
function generate(root) {
  const out = []; let entering = false;                       // a number entry is still open (digits would append)
  const free = [9, 8, 7, 6, 5, 4, 3, 2], used = [];
  const emit = (keys, isNum = false) => {
    if (isNum && entering) out.push('enter');
    out.push(keys); entering = isNum || (keys === 'chs' && entering);
  };
  const op = o => emit(OPKEY[o] || o);
  function gen(n, avail) {
    if (n.k === 'numl') return emit(n.keys, true);
    if (n.k === 'leaf') return emit(n.keys);
    if (n.k === 'un') { gen(n.a, avail); return emit(n.keys); }
    const nl = need(n.l), nr = need(n.r);
    if (need(n) <= avail) {
      const rFirst = nr > nl;
      gen(rFirst ? n.r : n.l, avail); gen(rFirst ? n.l : n.r, avail - 1);
      if (rFirst && !commutes(n.op)) emit('xy');
      return op(n.op);
    }
    if (!free.length) throw new SymError('That expression is too deep for the stack and the scratch registers.');
    const t = free.shift(); used.push(t);
    gen(n.r, avail); emit('sto ' + t);                          // park the right part
    gen(n.l, avail); emit('rcl ' + t);
    free.unshift(t);
    return op(n.op);
  }
  gen(root, 4);
  return { keys: out, scratch: [...new Set(used)].sort() };
}

/** Names of the functions used in x. */
const fnNames = x => (x.k === 'fn' ? [x.f, ...x.a.flatMap(fnNames)] : x.k === 'pow' ? [...fnNames(x.b), ...fnNames(x.e)] : x.a ? x.a.flatMap(fnNames) : []);

/** Keystrokes for the whole program at label lab. */
export function programKeys(x, lab) {
  if (!LABELS[lab] && !/^\d$/.test(lab)) throw new SymError('Choose a label A–E or 0–9.');
  const vars = freeVars(x), usesTrig = fnNames(x).some(f => TRIG.has(f));
  const { keys, scratch } = generate(ir(x));
  const head = ['f sst ' + (LABELS[lab] || lab)];
  if (usesTrig) head.push('g 8');
  if (vars.has('x')) head.push('sto dot 0');
  return { keys: [...head, ...keys, 'g gsb'], scratch, usesTrig: !!usesTrig };
}

/** Assemble keystrokes into instructions, using the real assembler in a sandbox. */
function assemble(keyList) {
  const keep = { prog: S.prog, pc: S.pc, prgm: S.prgm, user: S.user, shift: S.shift, pend: S.pend, error: S.error, running: S.running };
  Object.assign(S, { prog: [], pc: 0, prgm: true, user: false, shift: null, pend: null, error: null, running: false });
  try {
    for (const k of keyList.join(' ').split(/\s+/)) { press(k); if (S.error !== null) throw new SymError('Could not assemble the program.'); }
    if (S.pend) throw new SymError('Could not assemble the program.');
    return S.prog;
  } finally { Object.assign(S, keep); }
}

/** Write the program for x at label lab (replacing one this tab wrote there before). Returns a summary. */
export function install(x, lab) {
  const { keys, scratch, usesTrig } = programKeys(x, lab);
  const ins = assemble(keys);
  S.symDefs = S.symDefs || {};
  const at = S.prog.findIndex(i => i.op === 'f:sst' && i.a && i.a.lab === lab);
  if (at >= 0) {
    if (!S.symDefs[lab]) throw new SymError(`Label ${lab} is already used by a program you keyed in. Choose another label.`);
    let end = at + 1; while (end < S.prog.length && S.prog[end].op !== 'g:gsb') end++;
    S.prog.splice(at, end - at + 1);
  }
  if (S.prog.length + ins.length > 999) throw new SymError('Not enough program memory.');
  S.prog.push(...ins);
  S.symDefs[lab] = toText(x);
  return { lab, lines: ins.length, scratch, usesTrig, keys };
}
