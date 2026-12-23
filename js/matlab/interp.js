// The MATLAB interpreter: workspaces, statements, expressions, function calls.
// Evaluation is async so that input() can wait for the user without blocking the page.
import { parse } from './parser.js';
import { Mat, Cell, Handle, Struct, MError, num, str, bool, empty, cplx, truth, scalar, isStr, toStr, displayNamed, className } from './value.js';
import * as O from './ops.js';
import { BUILTINS } from './builtins.js';

class Ctl { constructor(kind) { this.kind = kind; } }
const BREAK = new Ctl('break'), CONTINUE = new Ctl('continue'), RETURN = new Ctl('return');

function newWS(name = '', file = null) { return { vars: new Map(), globals: new Set(), name, file, nargin: 0, nargout: 0 }; }

export class Interp {
  constructor(io = {}) {
    this.io = Object.assign({ out: () => {}, input: async () => '', figure: () => {}, clc: () => {} }, io);
    this.files = new Map();          // name → { src, parsed }
    this.base = newWS('', null);
    this.globals = new Map();
    this.persist = new Map();
    this.endStack = [];
    this.fig = null;
    this.depth = 0;
    this.stop = false;
    this.cmdLocals = new Map();       // functions typed at the command line
  }
  out(s) { this.io.out(s); }
  warn(msg) { this.io.out(`Warning: ${msg}\n`); }

  /* ---------- files ---------- */
  addFile(name, src) { name = name.replace(/\.m$/i, ''); this.files.set(name, { src, parsed: null }); }
  removeFile(name) { this.files.delete(name.replace(/\.m$/i, '')); }
  fileInfo(name) {
    const f = this.files.get(name); if (!f) return null;
    if (!f.parsed) {
      const P = parse(f.src, name + '.m');
      const locals = new Map(); for (const fn of P.functions) if (!locals.has(fn.name)) locals.set(fn.name, fn);
      f.parsed = { script: P.script, functions: P.functions, locals, isScript: P.script.length > 0 || !P.functions.length };
      for (const fn of P.functions) fn.fileCtx = f.parsed;
    }
    return f.parsed;
  }

  /** run text typed at the command line, in the base workspace */
  async evalText(text) {
    this.stop = false;
    const P = parse(text);
    for (const fn of P.functions) { this.cmdLocals.set(fn.name, fn); fn.fileCtx = { locals: this.cmdLocals }; }
    this.base.file = { locals: this.cmdLocals };
    try { await this.block(P.script, this.base); }
    catch (e) { if (e instanceof Ctl) return; throw e; }
  }

  /* ---------- statements ---------- */
  async block(list, ws) { for (const s of list) await this.exec(s, ws); }
  async exec(s, ws) {
    if (this.stop) throw new MError('Operation terminated by user.');
    try { return await this.exec1(s, ws); }
    catch (e) {
      if (e instanceof MError) {
        e.where = e.where || []; e.frames = e.frames || new Set();
        if (ws.name && !e.frames.has(ws)) { e.frames.add(ws); e.where.push({ name: ws.name, line: s.line }); }
        if (!e.loc && s.file) e.loc = { file: s.file.replace(/\.m$/, ''), line: s.line };    // where the editor should go
      }
      throw e;
    }
  }
  async exec1(s, ws) {
    switch (s.t) {
      case 'expr': {
        const e = s.e;
        if (e.t === 'id' && ws.vars.has(e.name)) { if (!s.quiet) this.out(displayNamed(e.name, ws.vars.get(e.name))); return; }
        const vals = await this.multi(e, ws, 0);
        if (vals.length) {
          for (const v of (e.t === 'brace' ? vals : [vals[0]])) { ws.vars.set('ans', v); if (!s.quiet) this.out(displayNamed('ans', v)); }
        }
        return;
      }
      case 'assign': {
        let v = await this.value(s.rhs, ws);
        if (s.rhs.t === 'matrix' && s.rhs.rows.length === 0) v = Object.assign(empty(), { deleting: true });
        const name = await this.assign(s.lhs, v, ws);
        if (!s.quiet) this.out(displayNamed(name, this.getVar(ws, name)));
        return;
      }
      case 'massign': {
        const want = s.lhs.length;
        const vals = await this.multi(s.rhs, ws, want);
        for (let k = 0; k < want; k++) {
          if (!s.lhs[k]) continue;
          if (k >= vals.length) throw new MError(k === 0 ? 'Too many output arguments.' : `Insufficient number of outputs from right hand side of equal sign to satisfy assignment.`);
          const name = await this.assign(s.lhs[k], vals[k], ws);
          if (!s.quiet) this.out(displayNamed(name, this.getVar(ws, name)));
        }
        return;
      }
      case 'if':
        for (const c of s.clauses) if (truth(await this.value(c.cond, ws))) return this.block(c.body, ws);
        if (s.els) return this.block(s.els, ws);
        return;
      case 'while':
        while (truth(await this.value(s.cond, ws))) {
          try { await this.block(s.body, ws); } catch (e) { if (e === BREAK) break; if (e === CONTINUE) continue; throw e; }
          await this.tick();
        }
        return;
      case 'dountil':
        do { try { await this.block(s.body, ws); } catch (e) { if (e === BREAK) break; if (e === CONTINUE) continue; throw e; } await this.tick(); } while (!truth(await this.value(s.cond, ws)));
        return;
      case 'for': {
        const V = await this.value(s.e, ws);
        const cols = V.type === 'num' || V.type === 'cell' ? (V.n ? V.c : 0) : 1;
        for (let j = 0; j < cols; j++) {
          let x;
          if (V.type === 'num') { if (V.r === 1) { x = new Mat(1, 1); x.re[0] = V.re[j]; if (V.im) x.im = new Float64Array([V.im[j]]); if (V.mp) x.mp = [V.mp[j]]; x.char = V.char; x.logical = V.logical; } else x = O.indexGet(V, [':', num(j + 1)]); }
          else if (V.type === 'cell') x = O.indexGet(V, [':', num(j + 1)]);
          else x = V;
          this.setVar(ws, s.v, x);
          try { await this.block(s.body, ws); } catch (e) { if (e === BREAK) break; if (e === CONTINUE) continue; throw e; }
          await this.tick();
        }
        return;
      }
      case 'switch': {
        const v = await this.value(s.e, ws);
        const match = c => {
          if (c.type === 'cell') return c.d.some(match);
          if (isStr(v) || isStr(c)) return isStr(v) && isStr(c) && toStr(v) === toStr(c);
          return v.type === 'num' && c.type === 'num' && v.n >= 1 && c.n >= 1 && v.re[0] === c.re[0];
        };
        for (const c of s.cases) if (match(await this.value(c.v, ws))) return this.block(c.body, ws);
        if (s.other) return this.block(s.other, ws);
        return;
      }
      case 'try':
        try { await this.block(s.body, ws); }
        catch (e) {
          if (e instanceof Ctl) throw e;
          if (s.id) { const st = new Struct(); st.f.set('message', str(e.message)); st.f.set('identifier', str(e.identifier || '')); st.f.set('stack', new Struct()); this.setVar(ws, s.id, st); }
          await this.block(s.cbody, ws);
        }
        return;
      case 'break': throw BREAK;
      case 'continue': throw CONTINUE;
      case 'return': throw RETURN;
      case 'global':
        for (const n of s.names) { ws.globals.add(n); if (!this.globals.has(n)) this.globals.set(n, empty()); ws.vars.delete(n); }
        return;
      case 'persistent': {
        const key = ws.name; if (!this.persist.has(key)) this.persist.set(key, new Map());
        const P = this.persist.get(key);
        for (const n of s.names) { if (!P.has(n)) P.set(n, empty()); ws.persist = ws.persist || new Set(); ws.persist.add(n); ws.persistMap = P; }
        return;
      }
    }
  }
  async tick() { if (++this.ticks % 2000 === 0) await new Promise(r => setTimeout(r, 0)); if (this.stop) throw new MError('Operation terminated by user.'); }

  /* ---------- variables ---------- */
  hasVar(ws, n) { return ws.vars.has(n) || ws.globals.has(n) || (ws.persist && ws.persist.has(n)); }
  getVar(ws, n) { if (ws.globals.has(n)) return this.globals.get(n); if (ws.persist && ws.persist.has(n)) return ws.persistMap.get(n); return ws.vars.get(n); }
  setVar(ws, n, v) { if (ws.globals.has(n)) this.globals.set(n, v); else if (ws.persist && ws.persist.has(n)) ws.persistMap.set(n, v); else ws.vars.set(n, v); }

  /** assign to an lvalue: x, x(i,j), x{i}, x.f, nested */
  async assign(lhs, v, ws) {
    const root = n => n.t === 'id' ? n.name : root(n.f);
    const name = root(lhs);
    const cur = this.hasVar(ws, name) ? this.getVar(ws, name) : null;
    this.setVar(ws, name, await this.assignInto(lhs, cur, v, ws));
    return name;
  }
  async assignInto(node, cur, v, ws) {
    if (node.t === 'id') return v;
    // the container one level up
    const parent = node.f;
    const pv = parent.t === 'id' ? cur : await this.peek(parent, cur, ws);
    let nv;
    if (node.t === 'field' || node.t === 'dynfield') {
      const name = node.t === 'field' ? node.name : toStr(await this.value(node.e, ws));
      let s = pv && pv.type === 'struct' ? new Struct(new Map(pv.f)) : (!pv || (pv.type === 'num' && pv.n === 0) ? new Struct() : null);
      if (!s) throw new MError('Unable to perform assignment because dot indexing is not supported for variables of this type.');
      s.f.set(name, v); nv = s;
    } else {
      const idx = await this.indexArgs(node.args, pv || empty(), ws);
      if (parent.t === 'id' && pv && pv.own && node.t !== 'brace' && O.indexSetInPlace(pv, idx, v)) return pv;   // copy on write: this name alone holds it
      nv = O.indexSet(pv, idx, v, { brace: node.t === 'brace' });
      if (nv && nv.type === 'num' && nv !== pv) nv.own = parent.t === 'id';
    }
    if (parent.t === 'id') return nv;
    return this.assignInto(parent, cur, nv, ws);
  }
  /** the current value at an lvalue path (or null when it does not exist yet) */
  async peek(node, cur, ws) {
    if (node.t === 'id') return cur;
    const pv = await this.peek(node.f, cur, ws);
    if (!pv) return null;
    if (node.t === 'field' || node.t === 'dynfield') { const name = node.t === 'field' ? node.name : toStr(await this.value(node.e, ws)); return pv.type === 'struct' && pv.f.has(name) ? pv.f.get(name) : null; }
    const idx = await this.indexArgs(node.args, pv, ws);
    try { const r = O.indexGet(pv, idx); return node.t === 'brace' ? (r.n === 1 ? r.d[0] : null) : r; } catch { return null; }
  }

  /* ---------- expressions ---------- */
  async value(e, ws) {
    const v = await this.multi(e, ws, 1);
    if (!v.length) {
      if (e.t === 'brace') throw new MError('Brace indexing produced no results.');
      throw new MError(`Value not assigned: the function ${e.t === 'call' && e.f.t === 'id' ? `'${e.f.name}' ` : ''}does not return a value.`);
    }
    return v[0];
  }
  /** evaluate, giving a list of values (a function's outputs, or c{:}) */
  async multi(e, ws, nout) {
    switch (e.t) {
      case 'num': return [e.imag ? cplx(0, e.v) : this.mp && this.mp.state.digits ? this.mp.scalar(e.raw || String(e.v)) : num(e.v)];
      case 'str': return [str(e.v)];
      case 'paren': return [await this.value(e.e, ws)];
      case 'end': {
        const c = this.endStack[this.endStack.length - 1];
        if (!c) throw new MError("'end' is only valid inside an index.");
        return [num(c.n === 1 ? c.V.n : c.k === 0 ? c.V.r : c.k === 1 ? (c.n === 2 ? c.V.c : c.V.c) : 1)];
      }
      case 'colon': return [str(':')];
      case 'id': {
        if (this.hasVar(ws, e.name)) { const v = this.getVar(ws, e.name); if (v && v.own) v.own = false; return [v]; }   // it may now have two names
        return this.callNamed(e.name, [], nout, ws);
      }
      case 'matrix': {
        const rows = [];
        for (const row of e.rows) { const items = []; for (const x of row) items.push(...await this.multi(x, ws, 1)); rows.push(O.hcat(items)); }
        return [O.vcat(rows)];
      }
      case 'cellarray': {
        const rows = [];
        for (const row of e.rows) { const items = []; for (const x of row) { for (const v of await this.multi(x, ws, 1)) items.push(v.type === 'cell' ? v : new Cell(1, 1, [v])); } rows.push(O.hcat(items)); }
        const R = O.vcat(rows); return [R.type === 'cell' ? R : new Cell(0, 0)];
      }
      case 'lambda': { for (const v of ws.vars.values()) if (v && v.own) v.own = false; return [new Handle({ params: e.params, body: e.body, src: e.src, vars: new Map(ws.vars), file: ws.file })]; }
      case 'fhandle': return [new Handle({ name: e.name, file: ws.file })];
      case 'bin': return [await this.binary(e, ws)];
      case 'un': {
        const a = await this.value(e.a, ws);
        return [e.op === '-' ? O.neg(a) : O.not(a)];
      }
      case 'tr': return [O.transpose(await this.value(e.a, ws), e.op === "'")];
      case 'oror': { const a = await this.value(e.a, ws); if (logicalScalar(a, '||')) return [bool(true)]; return [bool(logicalScalar(await this.value(e.b, ws), '||'))]; }
      case 'andand': { const a = await this.value(e.a, ws); if (!logicalScalar(a, '&&')) return [bool(false)]; return [bool(logicalScalar(await this.value(e.b, ws), '&&'))]; }
      case 'range': {
        const A = await this.value(e.a, ws), Bv = await this.value(e.b, ws), Sv = e.s ? await this.value(e.s, ws) : null;
        if (this.mp && (A.mp || Bv.mp || (Sv && Sv.mp))) { scalarOf(A); scalarOf(Bv); return [this.mp.range(dOf(A), Sv ? dOf(Sv) : 1, dOf(Bv))]; }
        const a = scalarOf(A), b = scalarOf(Bv), s = Sv ? scalarOf(Sv) : 1;
        return [O.colonRange(a, s, b)];
      }
      case 'call': return this.callOrIndex(e, ws, nout);
      case 'brace': {
        const base = await this.value(e.f, ws);
        if (base.type !== 'cell') throw new MError(`Brace indexing is not supported for variables of type '${className(base)}'.`);
        const idx = await this.indexArgs(e.args, base, ws);
        return O.indexGet(base, idx).d.slice();
      }
      case 'field': case 'dynfield': {
        const base = await this.value(e.f, ws);
        const name = e.t === 'field' ? e.name : toStr(await this.value(e.e, ws));
        if (base.type !== 'struct') throw new MError(`Dot indexing is not supported for variables of type '${className(base)}'.`);
        if (!base.f.has(name)) throw new MError(`Unrecognized field name "${name}".`);
        return [base.f.get(name)];
      }
    }
    throw new MError('Cannot evaluate ' + e.t);
  }
  async binary(e, ws) {
    const a = await this.value(e.a, ws), b = await this.value(e.b, ws);
    const w = m => this.warn(m);
    switch (e.op) {
      case '+': return O.plus(a, b); case '-': return O.minus(a, b);
      case '*': return O.mtimes(a, b); case '.*': return O.times(a, b);
      case '/': return O.mrdivide(a, b, w); case './': return O.rdivide(a, b);
      case '\\': return O.mldivide(a, b, w); case '.\\': return O.ldivide(a, b);
      case '^': return O.mpower(a, b, w); case '.^': return O.epower(a, b);
      case '==': return O.eq(a, b); case '~=': return O.ne(a, b);
      case '<': return O.lt(a, b); case '<=': return O.le(a, b); case '>': return O.gt(a, b); case '>=': return O.ge(a, b);
      case '&': return O.and(a, b); case '|': return O.or(a, b);
    }
    throw new MError('Unknown operator ' + e.op);
  }
  /** arguments of an index, with 'end' bound to the indexed value */
  async indexArgs(args, V, ws) {
    const out = [];
    for (let k = 0; k < args.length; k++) {
      const a = args[k];
      if (a.t === 'colon') { out.push(':'); continue; }
      this.endStack.push({ V, k, n: args.length });
      try { for (const v of await this.multi(a, ws, 1)) out.push(isStr(v) && toStr(v) === ':' && a.t === 'str' ? ':' : v); }
      finally { this.endStack.pop(); }
    }
    return out;
  }
  async callArgs(args, ws) {
    const out = [];
    for (const a of args) { if (a.t === 'colon') { out.push(str(':')); continue; } out.push(...await this.multi(a, ws, 1)); }
    return out;
  }
  async callOrIndex(e, ws, nout) {
    const f = e.f;
    if (f.t === 'id' && !this.hasVar(ws, f.name)) return this.callNamed(f.name, await this.callArgs(e.args, ws), nout, ws);
    const base = f.t === 'id' && e.args.length ? this.getVar(ws, f.name) : await this.value(f, ws);   // x(i) reads x without sharing it
    if (base.type === 'fh') { if (base.own) base.own = false; return this.callHandle(base, await this.callArgs(e.args, ws), nout); }
    return [O.indexGet(base, await this.indexArgs(e.args, base, ws))];
  }

  /* ---------- calls ---------- */
  lookup(name, ws) {
    const loc = ws && ws.file && ws.file.locals && ws.file.locals.get(name);
    if (loc) return { kind: 'user', fn: loc };
    if (this.files.has(name)) {
      const info = this.fileInfo(name);
      if (info.functions.length && !info.script.length) return { kind: 'user', fn: info.functions[0] };
      return { kind: 'script', info, name };
    }
    if (BUILTINS[name]) return { kind: 'builtin', fn: BUILTINS[name] };
    return null;
  }
  async callNamed(name, args, nout, ws) {
    const L = this.lookup(name, ws);
    if (!L) throw new MError(`Unrecognized function or variable '${name}'.`, 'MATLAB:UndefinedFunction');
    if (L.kind === 'script') {
      if (args.length) throw new MError(`Attempt to execute SCRIPT ${name} as a function.`);
      const info = L.info;
      const saveFile = ws.file;
      ws.file = { locals: info.locals };
      try { await this.block(info.script, ws); }
      catch (e) { if (e !== RETURN) { if (e instanceof MError) { e.where = e.where || []; } throw e; } }
      finally { ws.file = saveFile; }
      return [];
    }
    if (L.kind === 'builtin') {
      const r = await L.fn(args, nout, this.ctx(ws));
      return r === undefined ? [] : Array.isArray(r) ? r : [r];
    }
    return this.callUser(L.fn, args, nout);
  }
  ctx(ws) { return { ws, I: this, call: (f, args, nout = 1) => this.callFn(f, args, nout, ws), warn: m => this.warn(m), out: s => this.out(s) }; }
  /** call a function given as a handle or a name (feval, fzero, quad …) */
  async callFn(f, args, nout, ws) {
    if (f.type === 'fh') return this.callHandle(f, args, nout);
    if (isStr(f)) return this.callNamed(toStr(f), args, nout, ws);
    throw new MError('Expected a function handle or a function name.');
  }
  async callHandle(h, args, nout) {
    if (h.name) {
      const ws = newWS(''); ws.file = h.file;
      return this.callNamed(h.name, args, nout, ws);
    }
    const ws = newWS(''); ws.vars = new Map(h.vars); ws.file = h.file;
    const np = h.params.length, va = np && h.params[np - 1] === 'varargin';
    if (!va && args.length > np) throw new MError('Too many input arguments.');
    h.params.forEach((p, k) => { if (va && k === np - 1) ws.vars.set('varargin', new Cell(1, Math.max(0, args.length - k), args.slice(k))); else if (k < args.length && p !== '~') ws.vars.set(p, args[k]); });
    ws.nargin = args.length;
    return this.multi(h.body, ws, nout);
  }
  async callUser(fn, args, nout) {
    if (++this.depth > 256) { this.depth = 0; throw new MError('Maximum recursion limit of 256 reached.'); }
    try {
      const ws = newWS(fn.name, fn.fileCtx);
      const np = fn.params.length, va = np && fn.params[np - 1] === 'varargin';
      if (!va && args.length > np) throw new MError(`Too many input arguments.`, 'MATLAB:TooManyInputs');
      const vo = fn.outs.length && fn.outs[fn.outs.length - 1] === 'varargout';
      if (!vo && nout > Math.max(1, fn.outs.length)) throw new MError('Too many output arguments.', 'MATLAB:TooManyOutputs');
      fn.params.forEach((p, k) => {
        if (va && k === np - 1) ws.vars.set('varargin', new Cell(1, Math.max(0, args.length - k), args.slice(k)));
        else if (k < args.length && p !== '~') ws.vars.set(p, args[k]);
      });
      ws.nargin = args.length; ws.nargout = nout;
      try { await this.block(fn.body, ws); }
      catch (e) {
        if (e !== RETURN) {
          if (e === BREAK || e === CONTINUE) return [];
          if (e instanceof MError && !e.where) e.where = [];
          throw e;
        }
      }
      const outs = [];
      const n = Math.max(nout, 1);
      for (let k = 0; k < fn.outs.length && outs.length < n; k++) {
        const o = fn.outs[k];
        if (o === 'varargout' && k === fn.outs.length - 1) { const c = ws.vars.get('varargout'); if (c && c.type === 'cell') outs.push(...c.d); continue; }
        if (!ws.vars.has(o)) {
          if (k < nout || (k === 0 && nout === 1)) throw new MError(`Output argument "${o}" (and possibly others) not assigned a value in the execution with "${fn.name}" function.`);
          break;
        }
        { const v = ws.vars.get(o); if (v && v.own) v.own = false; outs.push(v); }
      }
      return outs.slice(0, n);
    } finally { this.depth--; }
  }

  /** run statements (eval) in a workspace */
  async evalIn(text, ws) { const P = parse(text); await this.block(P.script, ws); }
  /** evaluate a typed expression (for input()) in a workspace */
  async evalExprText(text, ws) {
    const P = parse(text);
    if (P.script.length !== 1 || P.script[0].t !== 'expr') throw new MError('input: please enter one expression.');
    return this.value(P.script[0].e, ws);
  }
}
Interp.prototype.ticks = 0;

function dOf(v) { return v.mp ? v.mp[0] : v.re[0]; }
function scalarOf(v) { if (v.type !== 'num' || !v.n) throw new MError('Colon operands must be real scalars.'); return v.re[0]; }
function logicalScalar(v, op) {
  if (v.type !== 'num' || v.n !== 1) throw new MError(`Operands to the ${op} operator must be convertible to logical scalar values.`);
  return v.re[0] !== 0;
}
export { MError, scalar };
