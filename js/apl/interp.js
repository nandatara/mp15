// The MP-15 APL evaluator: statements are tokenized, grouped into items (arrays, functions, operators),
// strands are formed, operators bind left to right, and the result is evaluated right to left.
// Dfns are lexically scoped; traditional functions (∇ headers, :If … :EndIf) are dynamically scoped.
import {
  Arr, NS, isNS, AplError, err, domain, asArr, asItem, enclose, scalar, str, vec, truth, toStr, intVec,
  scalarNum, scalarInt, isStrArr, reshape, prototype, match, lengthErr,
} from './array.js';
import { tokenize, splitStatements } from './lexer.js';
import { Fn, sys } from './fn.js';
import { PRIMS, OPS1, OPS2, indexArray, indexAssign, setHooks, replicate, expand } from './prims.js';
import { format, formatArr, formatDyadic } from './format.js';
import { SYSFNS, SYSVARS, SYSOPS } from './sysfns.js';

const A = v => ({ k: 'A', v });
const F = f => ({ k: 'F', f });

/* ---------- frames ---------- */
export class Frame {
  constructor(parent, ns, kind) { this.vars = new Map(); this.parent = parent; this.ns = ns; this.kind = kind; this.sysSaved = null; }
}

export class Interp {
  constructor() {
    this.root = new NS(null, null);
    this.out = [];                      // session output lines (⎕← and results)
    this.depth = 0;
    this.files = new Map();
    setHooks((w, a) => (a ? formatDyadic(a, w) : formatArr(w)), w => { const r = this.executeText(toStr(w), this.curCtx || { frame: null, ns: this.root }); if (!r.v || r.v.k !== 'A') err(6, 'VALUE ERROR: ⍎ gave no array'); return asArr(r.v.v); });
  }

  /* ---------- name resolution ---------- */
  lookup(name, ctx) {
    for (let f = ctx.frame; f; f = f.parent) { if (f.vars.has(name)) return f.vars.get(name); if (f.localSet && f.localSet.has(name)) return undefined; }
    for (let ns = ctx.ns; ns; ns = ns.parent) { if (ns.vars.has(name)) return ns.vars.get(name); if (name === ns.name && ns.parent === null) break; }
    return undefined;
  }
  /** Resolve a dotted path a.b.c to { ns, name } (the container and last name) */
  resolvePath(path, ctx) {
    const parts = path.split('.');
    let cont = null;
    for (let i = 0; i < parts.length - 1; i++) {
      const p = parts[i];
      let v;
      if (i === 0) v = p === '#' ? A(scalar(this.root)) : this.lookup(p, ctx);
      else v = cont.vars.get(p);
      if (!v || v.k !== 'A' || !isNS(asArr(v.v).data[0])) err(6, `VALUE ERROR: ${parts.slice(0, i + 1).join('.')} is not a namespace`);
      cont = asArr(v.v).data[0];
    }
    return { cont, name: parts[parts.length - 1] };
  }
  getName(path, ctx) {
    if (!path.includes('.')) { const v = this.lookup(path, ctx); if (v === undefined) err(6, `VALUE ERROR: ${path}`); return v; }
    const parts = path.split('.');
    let val = parts[0] === '#' ? A(scalar(this.root)) : this.lookup(parts[0], ctx);
    if (val === undefined) err(6, `VALUE ERROR: ${parts[0]}`);
    for (let k = 1; k < parts.length; k++) val = this.memberOf(this.wrapValue(val), parts[k], parts.slice(0, k + 1).join('.'));
    return val;
  }
  /** The member `name` of a ref, or of each ref in an array of refs */
  memberOf(val, name, shown) {
    const a = val && val.k === 'A' ? asArr(val.v) : null;
    if (!a || !a.data.length || !a.data.every(isNS)) err(6, `VALUE ERROR: ${shown} (not a namespace)`);
    const one = ns => { const v = name.startsWith('⎕') ? this.sysValue(name, { frame: null, ns }) : ns.vars.get(name); if (v === undefined) err(6, `VALUE ERROR: ${shown}`); return v; };
    if (a.shape.length === 0) return one(a.data[0]);
    return A(new Arr(a.shape.slice(), a.data.map(ns => { const v = this.wrapValue(one(ns)); if (v.k !== 'A') err(11, 'DOMAIN ERROR: functions of several namespaces'); return asItem(asArr(v.v)); })));
  }
  setName(path, val, ctx, local = false) {
    if (path.includes('.')) { const { cont, name } = this.resolvePath(path, ctx); this.bind(cont.vars, name, val, cont); return; }
    if (ctx.frame) {
      if (ctx.frame.kind === 'dfn' || local) { this.bind(ctx.frame.vars, path, val, ctx.ns); return; }
      for (let f = ctx.frame; f; f = f.parent) if (f.vars.has(path) || (f.localSet && f.localSet.has(path))) { this.bind(f.vars, path, val, ctx.ns); return; }
    }
    this.bind(ctx.ns.vars, path, val, ctx.ns);
  }
  bind(map, name, val, ns) {
    if (val.k === 'F' && val.f && !val.f.fnName && (val.f.name === 'dfn')) val.f.fnName = name;
    // a namespace assigned to a name becomes a named child (for display of refs)
    map.set(name, val);
  }

  /* ---------- system names ---------- */
  sysValue(name, ctx) {
    if (SYSVARS[name]) return A(SYSVARS[name].get(this, ctx));
    if (SYSFNS[name]) return F(SYSFNS[name](this, ctx));
    if (SYSOPS[name]) return SYSOPS[name](this, ctx);
    err(6, `VALUE ERROR: ${name}`);
  }
  setSys(name, v, ctx) {
    if (name === '⎕' || name === '⍞') { this.print(v); return; }
    if (!SYSVARS[name] || !SYSVARS[name].set) err(11, `DOMAIN ERROR: cannot assign ${name}`);
    // localize system variables inside functions: restored when the function returns
    if (ctx.frame && SYSVARS[name].local) { let f = ctx.frame; if (!f.sysSaved) f.sysSaved = {}; if (!(name in f.sysSaved)) f.sysSaved[name] = SYSVARS[name].get(this, ctx); }
    SYSVARS[name].set(this, v, ctx);
  }
  print(v) { for (const line of format(asArr(v), true)) this.out.push(line); }

  /* ---------- executing text ---------- */
  executeText(text, ctx, noResultOK = false) {
    const toks = tokenize(text);
    let last = { v: undefined, shy: true };
    for (const st of splitStatements(toks)) if (st.length) last = this.evalStatement(st, ctx);
    if (last.v === undefined && !noResultOK) err(6, 'VALUE ERROR: no result');
    return last;
  }
  /** Run one line in the session: returns output lines */
  session(text) {
    const ctx = { frame: null, ns: this.sessionNS || this.root };
    this.out = [];
    try {
      const toks = tokenize(text);
      for (const st of splitStatements(toks)) {
        if (!st.length) continue;
        const r = this.evalStatement(st, ctx);
        if (r.v !== undefined && !r.shy && r.v.k === 'A') this.print(r.v.v);
        else if (r.v !== undefined && !r.shy && r.v.k === 'F') this.out.push(r.v.f.src ? r.v.f.src.join('\n') : `${r.v.f.name}`);
      }
    } catch (e) {
      if (e && e.apl) { this.out.push(e.message); if (e.where) this.out.push(e.where); }
      else if (e instanceof RangeError) this.out.push('WS FULL (recursion too deep)');
      else if (e && e.message === 'branch') { /* → at the session: ignore */ }
      else { this.out.push(`INTERNAL ERROR: ${e && e.message}`); if (this.debug) throw e; }
    }
    return this.out.slice();
  }

  /* ---------- statements ---------- */
  evalStatement(toks, ctx) {
    const prev = this.curCtx; this.curCtx = ctx;
    try { return this.evalExpr(toks, ctx); } finally { this.curCtx = prev; }
  }

  /** Group tokens into items. Returns array of items: {k:'A'|'F'|'M'|'D'|'name'|'←'|'→'|'jot', …} */
  items(toks, ctx) {
    const out = [];
    let i = 0;
    const findClose = (j, open, close) => { let d = 0; for (let k = j; k < toks.length; k++) { if (toks[k].t === open) d++; else if (toks[k].t === close) { d--; if (d === 0) return k; } } err(2, `SYNTAX ERROR: unmatched ${open}`); };
    while (i < toks.length) {
      const tk = toks[i];
      const next = toks[i + 1];
      // structured assignment: a (b c) d ← …  (only names and parentheses up to ←)
      if ((tk.t === '(' || tk.t === 'name') && (out.length === 0 || out[out.length - 1].k === '←')) {
        const st = parseTarget(toks, i);
        if (st && (st.list.length > 1 || Array.isArray(st.list[0]))) { const nm = st.list.length === 1 ? st.list[0] : st.list; out.push({ k: 'names', names: nm }); i = st.end; continue; }
      }
      switch (tk.t) {
        case 'num': out.push(A(scalar(tk.v))); i++; break;
        case 'zilde': out.push(A(new Arr([0], []))); i++; break;
        case 'str': out.push(A(tk.v.length === 1 ? scalar(tk.v) : str(tk.v))); i++; break;
        case 'name': {
          // strand assignment without parentheses: a b c ← …
          if (next && next.t === 'name') { let j = i; while (toks[j] && toks[j].t === 'name') j++; if (toks[j] && toks[j].t === '←' && (out.length === 0 || out[out.length - 1].k === '←')) { out.push({ k: 'names', names: toks.slice(i, j).map(t => t.v) }); i = j; break; } }
          // assignment targets: name ←, name[…] ←, name f ←
          if (next && next.t === '←') { out.push({ k: 'name', name: tk.v }); i++; break; }
          if (next && next.t === '[') {
            const j = findClose(i + 1, '[', ']');
            if (toks[j + 1] && toks[j + 1].t === '←') { out.push({ k: 'name', name: tk.v, index: this.indexList(toks.slice(i + 2, j), ctx) }); i = j + 1; break; }
          }
          if (next && (next.t === 'fn' || next.t === 'name') && toks[i + 2] && toks[i + 2].t === '←' && !this.isFnName(tk.v, ctx)) {
            const v = this.lookup(tk.v, ctx);
            if (v && v.k === 'A' && (next.t === 'fn' || (this.lookup(next.v, ctx) || {}).k === 'F')) { out.push({ k: 'name', name: tk.v, modify: true }); i++; break; }
          }
          out.push(this.wrapValue(this.getName(tk.v, ctx))); i++; break;
        }
        case 'sys': {
          if (next && next.t === '←') { out.push({ k: 'sysname', name: tk.v }); i++; break; }
          out.push(this.sysValue(tk.v, ctx)); i++; break;
        }
        case 'member': {
          const prevItem = out.pop();
          if (!prevItem || prevItem.k !== 'A' || !isNS(asArr(prevItem.v).data[0])) err(6, `VALUE ERROR: .${tk.v} needs a namespace on its left`);
          const refsArr = asArr(prevItem.v);
          if (refsArr.shape.length > 0 && !(next && next.t === '←')) {
            // a vector of refs: the member of each
            if (!refsArr.data.every(isNS)) err(6, 'VALUE ERROR: not all namespaces');
            const vals = refsArr.data.map(r => { const v = tk.v.startsWith('⎕') ? this.sysValue(tk.v, { frame: null, ns: r }) : r.vars.get(tk.v); if (!v || v.k !== 'A') err(6, `VALUE ERROR: ${tk.v}`); return asItem(asArr(v.v)); });
            out.push(A(new Arr(refsArr.shape.slice(), vals))); i++; break;
          }
          const ns = refsArr.data[0];
          if (next && next.t === '←') { out.push({ k: 'member', ns, name: tk.v }); i++; break; }
          if (tk.v === '⍎') { out.push(F(new Fn('⍎', w => asArr(this.executeText(toStr(w), { frame: null, ns }).v.v), null))); i++; break; }
          if (tk.v.startsWith('⎕')) { out.push(this.sysValue(tk.v, { frame: null, ns })); i++; break; }
          const v = ns.vars.get(tk.v); if (v === undefined) err(6, `VALUE ERROR: ${tk.v}`);
          out.push(this.wrapValue(v)); i++; break;
        }
        case 'memberParen': {
          // ref.(expr): evaluate expr inside the namespace; a vector of refs gives a vector of results
          const prevItem = out.pop();
          const j = findClose(i + 1, '(', ')');
          const inner = toks.slice(i + 2, j);
          const refs = prevItem && prevItem.k === 'A' ? asArr(prevItem.v) : null;
          if (!refs || !refs.data.length || !refs.data.every(isNS)) err(6, 'VALUE ERROR: .( needs namespaces on its left');
          const evalIn = ns => { const r = this.evalExpr(inner, { frame: null, ns }); if (!r.v || r.v.k !== 'A') err(6); return asArr(r.v.v); };
          if (refs.shape.length === 0) out.push(A(evalIn(refs.data[0])));
          else out.push(A(new Arr(refs.shape.slice(), refs.data.map(ns => asItem(evalIn(ns))))));
          i = j + 1; break;
        }
        case '⍺': { const v = ctx.alpha; if (next && next.t === '←') { out.push({ k: 'alphaDefault' }); i++; break; } if (!v) err(6, 'VALUE ERROR: ⍺'); out.push(v); i++; break; }
        case '⍵': if (!ctx.omega) err(6, 'VALUE ERROR: ⍵'); out.push(ctx.omega); i++; break;
        case '⍺⍺': if (!ctx.aa) err(6, 'VALUE ERROR: ⍺⍺'); out.push(ctx.aa); i++; break;
        case '⍵⍵': if (!ctx.ww) err(6, 'VALUE ERROR: ⍵⍵'); out.push(ctx.ww); i++; break;
        case '∇': if (!ctx.self) err(6, 'VALUE ERROR: ∇'); out.push(F(ctx.self)); i++; break;
        case '∇∇': if (!ctx.selfOp) err(6, 'VALUE ERROR: ∇∇'); out.push(ctx.selfOp); i++; break;
        case '#': out.push(A(scalar(this.root))); i++; break;
        case '##': out.push(A(scalar(ctx.ns.parent || ctx.ns))); i++; break;
        case 'fn': out.push(F(PRIMS[tk.v])); i++; break;
        case 'op1': out.push({ k: 'M', op: tk.v }); i++; break;
        case 'op2': {
          if (tk.v === '∘' && next && next.t === 'op2' && next.v === '.') { out.push({ k: 'jot' }); i++; break; }
          out.push({ k: 'D', op: tk.v }); i++; break;
        }
        case '(': {
          const j = findClose(i, '(', ')');
          const inner = toks.slice(i + 1, j);
          if (!inner.length) { out.push(A(scalar(new NS(ctx.ns)))); out[out.length - 1].noStrand = false; i = j + 1; break; }   // () empty namespace
          if (hasTopSeparator(inner)) { out.push(A(this.arrayNotation(inner, ctx, false))); i = j + 1; break; }
          if (toks[j + 1] && toks[j + 1].t === '←' && inner.length && inner.every(t => t.t === 'name')) { out.push({ k: 'names', names: inner.map(t => t.v) }); i = j + 1; break; }
          if (!inner.length) err(2, 'SYNTAX ERROR: empty parentheses');
          const r = this.evalExpr(inner, ctx);
          if (r.v === undefined) err(6, 'VALUE ERROR');
          out.push(r.v.k === 'A' ? A(r.v.v) : r.v); i = j + 1; break;
        }
        case '[': {
          const j = findClose(i, '[', ']');
          const prevItem = out[out.length - 1];
          if (!prevItem || !['A', 'F', 'M'].includes(prevItem.k) || hasTopSeparator(toks.slice(i + 1, j))) { out.push(A(this.arrayNotation(toks.slice(i + 1, j), ctx, true))); i = j + 1; break; }
          if (prevItem && prevItem.k === 'A') { out.pop(); out.push(A(indexArray(prevItem.v, this.indexFill(this.indexList(toks.slice(i + 1, j), ctx), asArr(prevItem.v))))); }
          else if (prevItem && (prevItem.k === 'F' || prevItem.k === 'M')) { const axv = this.evalExpr(toks.slice(i + 1, j), ctx).v.v; prevItem.axis = scalarNum(axv) - sys.IO; if (prevItem.k === 'F') { out.pop(); out.push(F(this.withAxis(prevItem.f, prevItem.axis))); } }
          else err(2, 'SYNTAX ERROR: misplaced [');
          i = j + 1; break;
        }
        case '{': {
          const j = findClose(i, '{', '}');
          out.push(this.makeDfn(toks.slice(i + 1, j), ctx)); i = j + 1; break;
        }
        case '←': out.push({ k: '←' }); i++; break;
        case '→': out.push({ k: '→' }); i++; break;
        case ':': case '::': err(2, 'SYNTAX ERROR: misplaced :');
        case ';': err(2, 'SYNTAX ERROR: misplaced ;');
        default: err(2, `SYNTAX ERROR: ${tk.t}`);
      }
    }
    return out;
  }
  /** Dyalog 20 array notation: ( a ⋄ b ) vectors, [ a ⋄ b ] major cells, ( name: value ⋄ … ) namespaces */
  arrayNotation(inner, ctx, cells) {
    const parts = splitStatements(inner).filter(p => p.length);
    const isMember = p => p.length >= 2 && p[0].t === 'name' && p[1].t === ':' && !p[0].v.includes('.');
    if (!cells && parts.length && parts.every(isMember)) {
      const ns = new NS(ctx.ns);
      for (const p of parts) { const v = this.evalExpr(p.slice(2), ctx).v; if (!v) err(6); this.bind(ns.vars, p[0].v, v.k === 'A' ? A(v.v) : v, ns); }
      return scalar(ns);
    }
    const vals = parts.map(p => { const r = this.evalExpr(p, ctx).v; if (!r || r.k !== 'A') err(2, 'SYNTAX ERROR in array notation'); return asArr(r.v); });
    if (cells) return mixCells(vals);
    return vec(vals.map(v => asItem(v)));
  }
  isFnName(name, ctx) { const v = this.lookup(name, ctx); return v && v.k === 'F'; }
  wrapValue(v) { if (v && v.k === 'F' && v.f.niladic) { const r = v.f.niladicCall(); return A(r); } return v; }
  indexList(toks, ctx) {
    // split on ; at depth 0; empty → null (all)
    const parts = []; let cur = [], d = 0;
    for (const t of toks) { if ('([{'.includes(t.t)) d++; else if (')]}'.includes(t.t)) d--; if (t.t === ';' && d === 0) { parts.push(cur); cur = []; continue; } cur.push(t); }
    parts.push(cur);
    return parts.map(p => (p.length ? asArr(this.evalExpr(p, ctx).v.v) : null));
  }
  indexFill(idx, a) { if (idx.length === 1 && a.shape.length !== 1 && idx[0] !== null && a.shape.length === 0) err(4); return idx; }
  withAxis(f, k) {
    if (f.axisFn) return f.axisFn(k);
    if (f.derivedAxis) return f.derivedAxis(k);
    err(2, `SYNTAX ERROR: ${f.name} takes no axis`);
  }

  /* ---------- expressions ---------- */
  evalExpr(toks, ctx) {
    let items = this.items(toks, ctx);
    items = this.strands(items);
    items = this.bindOperators(items, ctx);
    return this.reduce(items, ctx);
  }
  strands(items) {
    const out = [];
    for (const it of items) {
      const p = out[out.length - 1];
      if (it.k === 'A' && p && p.k === 'A' && !p.noStrand && !it.noStrand) {
        if (!p.strand) { out[out.length - 1] = { k: 'A', strand: [p.v, it.v] }; }
        else p.strand.push(it.v);
      } else out.push(it);
    }
    return out.map(it => (it.strand ? A(vec(it.strand.map(v => asItem(asArr(v))))) : it));
  }
  bindOperators(items, ctx) {
    const out = [];
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      if (it.k === 'M' && '/⌿\\⍀'.includes(it.op) && out.length && out[out.length - 1].k === 'A') {
        // an array on the left makes / ⌿ \ ⍀ the functions replicate and expand (the array is the left argument)
        const first = it.op === '⌿' || it.op === '⍀', isRep = it.op === '/' || it.op === '⌿', axis = it.axis;
        out.push(F(new Fn(it.op, null, (a, w) => (isRep ? replicate : expand)(a, w, axis !== undefined ? axis : first ? 0 : undefined))));
        continue;
      }
      if (it.k === 'M') {
        const operand = out.pop();
        if (!operand || (operand.k !== 'F' && operand.k !== 'A')) err(2, `SYNTAX ERROR: ${it.op} needs an operand`);
        out.push(F(this.applyOp1(it, operand, ctx)));
      } else if (it.k === 'D' || (it.k === 'jot')) {
        if (it.k === 'jot') { out.push({ k: 'jot' }); continue; }
        const left = out.pop(), right = items[i + 1];
        if (!left || !right || !['F', 'A', 'jot'].includes(left.k) || !['F', 'A'].includes(right.k)) err(2, `SYNTAX ERROR: ${it.op} needs two operands`);
        i++;
        out.push(F(this.applyOp2(it, left, right, ctx)));
      } else if (it.k === 'userop') {
        out.push(it);
      } else out.push(it);
      // a user operator (dop/mop value) binds like a primitive operator
      const last = out[out.length - 1];
      const before = out[out.length - 2];
      if (last && last.k === 'OPV' && before && (before.k === 'F' || before.k === 'A')) {
        out.pop();
        if (last.dyadic) { const left = out.pop(), right = items[i + 1]; if (!left || !right) err(2, 'SYNTAX ERROR: operator needs operands'); i++; out.push(F(last.bind(left, right))); }
        else { const left = out.pop(); if (!left) err(2, 'SYNTAX ERROR: operator needs an operand'); out.push(F(last.bind(left, null))); }
      }
    }
    return out;
  }
  applyOp1(it, operand, ctx) {
    const g = OPS1[it.op]; if (!g) err(2);
    return g(operand.k === 'F' ? { k: 'F', f: operand.f } : { k: 'A', v: operand.v }, it.axis);
  }
  applyOp2(it, left, right, ctx) {
    const g = OPS2[it.op];
    const l = left.k === 'jot' ? { k: 'jot' } : left.k === 'F' ? { k: 'F', f: left.f } : { k: 'A', v: left.v };
    const r = right.k === 'F' ? { k: 'F', f: right.f } : { k: 'A', v: right.v };
    return g(l, r);
  }

  /** Right-to-left evaluation of bound items */
  reduce(items, ctx) {
    let n = items.length;
    if (!n) return { v: undefined, shy: true };
    let i = n - 1, val, shy = false;
    const last = items[i];
    if (last.k === 'OPV') {
      // an operator value: only assignment makes sense
      if (n >= 3 && items[n - 2].k === '←' && items[n - 3].k === 'name') { this.setName(items[n - 3].name, last, ctx); return { v: undefined, shy: true }; }
      return { v: undefined, shy: true };
    }
    if (last.k === 'F' || last.k === 'jot') {
      // a function expression: a train, possibly assigned
      let p = -1; for (let k = n - 1; k >= 0; k--) if (items[k].k === '←') { p = k; break; }
      const trainItems = items.slice(p + 1);
      val = F(this.train(trainItems));
      i = p;
      if (p < 0) return { v: val, shy: false };
    } else if (last.k === 'A') { val = last; i--; }
    else if (last.k === 'name' || last.k === 'sysname' || last.k === '←') err(2, 'SYNTAX ERROR: nothing to assign');
    else err(2, 'SYNTAX ERROR');
    while (i >= 0) {
      const it = items[i];
      if (it.k === '←') {
        const tgt = items[i - 1];
        if (!tgt) err(2, 'SYNTAX ERROR: ← needs a name');
        // modified assignment: name f ← v
        if (tgt.k === 'F' && items[i - 2] && items[i - 2].k === 'name' && items[i - 2].modify) {
          const nm = items[i - 2].name, old = this.getName(nm, ctx);
          const nv = A(tgt.f.dyad(old.v, val.v));
          this.setName(nm, nv, ctx); i -= 3; shy = true; continue;
        }
        this.assign(tgt, val, ctx);
        shy = true; i -= 2; continue;
      }
      if (it.k === 'F') {
        if (val.k !== 'A') err(2, 'SYNTAX ERROR: function applied to a function');
        const left = items[i - 1];
        if (left && left.k === 'A') { val = A(this.callFn(it.f, left.v, val.v)); i -= 2; }
        else { val = A(this.callFn(it.f, undefined, val.v)); i -= 1; }
        shy = false; continue;
      }
      if (it.k === '→') { const e = new Error('branch'); e.branch = val.v; throw e; }
      if (it.k === 'A') err(2, 'SYNTAX ERROR: missing function');
      err(2, 'SYNTAX ERROR');
    }
    return { v: val, shy };
  }
  callFn(f, a, w) {
    return f.call(a === undefined ? undefined : asArr(a), asArr(w));
  }
  assign(tgt, val, ctx) {
    switch (tgt.k) {
      case 'name':
        if (tgt.index) {
          const old = this.getName(tgt.name, ctx);
          const idx = tgt.index.length === 1 && asArr(old.v).shape.length > 1 ? tgt.index : tgt.index;
          this.setName(tgt.name, A(indexAssign(old.v, idx, val.v)), ctx);
        } else this.setName(tgt.name, val, ctx);
        return;
      case 'sysname': this.setSys(tgt.name, val.v, ctx); return;
      case 'member': this.bind(tgt.ns.vars, tgt.name, val, tgt.ns); return;
      case 'names': {
        const put = (names, v) => {
          v = asArr(v);
          if (v.data.length !== names.length && v.data.length !== 1) lengthErr();
          names.forEach((nm, j) => { const item = asArr(v.data.length === 1 ? v.data[0] : v.data[j]); if (Array.isArray(nm)) put(nm, item); else this.setName(nm, A(item), ctx); });
        };
        put(tgt.names, val.v);
        return;
      }
      case 'alphaDefault': if (!ctx.alphaGiven) ctx.alpha = val; return;
      case 'A': err(2, 'SYNTAX ERROR: cannot assign to a value');
      default: err(2, 'SYNTAX ERROR');
    }
  }
  train(items) {
    if (items.length === 1) { if (items[0].k !== 'F') err(2); return items[0].f; }
    const get = it => (it.k === 'F' ? it.f : it.k === 'A' ? null : err(2, 'SYNTAX ERROR in train'));
    let r = get(items[items.length - 1]);
    let i = items.length - 2;
    while (i >= 1) {
      const g = items[i], f = items[i - 1];
      if (g.k !== 'F') err(2, 'SYNTAX ERROR in train');
      const gf = g.f, h = r;
      if (f.k === 'A') { const av = f.v; r = new Fn('fork', w => gf.dyad(av, h.monad(w)), (a, w) => gf.dyad(av, h.dyad(a, w))); }
      else { const ff = f.f; r = new Fn('fork', w => gf.dyad(ff.monad(w), h.monad(w)), (a, w) => gf.dyad(ff.dyad(a, w), h.dyad(a, w))); }
      i -= 2;
    }
    if (i === 0) { const g = items[0]; if (g.k !== 'F') err(2, 'SYNTAX ERROR in train'); const gf = g.f, h = r; r = new Fn('atop', w => gf.monad(h.monad(w)), (a, w) => gf.monad(h.dyad(a, w))); }
    return r;
  }

  /* ---------- dfns ---------- */
  makeDfn(body, ctx, src) {
    const hasTok = t => body.some(x => x.t === t);
    const isOp = hasTok('⍺⍺') || hasTok('⍵⍵') || hasTok('∇∇');
    const dyadicOp = hasTok('⍵⍵');
    const stmts = splitStatements(body);
    const self = this, defCtx = { frame: ctx.frame, ns: ctx.ns };
    const text = src || null;
    let opv = null;
    const mk = (aa, ww) => {
      const f = new Fn('dfn', null, null, { src: text });
      f.m = w => self.runDfn(stmts, defCtx, undefined, w, f, aa, ww, opv);
      f.d = (a, w) => self.runDfn(stmts, defCtx, a, w, f, aa, ww, opv);
      return f;
    };
    if (!isOp) return F(mk(null, null));
    opv = { k: 'OPV', dyadic: dyadicOp, src: text, bind: (l, r) => mk(l.k === 'F' ? F(l.f) : A(l.v), r ? (r.k === 'F' ? F(r.f) : A(r.v)) : null) };
    return opv;
  }
  runDfn(stmts, defCtx, a, w, self, aa, ww, opv) {
    if (++this.depth > 3000) { this.depth = 0; err(1, 'WS FULL: recursion too deep'); }
    const frame = new Frame(defCtx.frame, defCtx.ns, 'dfn');
    const ctx = { frame, ns: defCtx.ns, alpha: a === undefined ? null : A(a), alphaGiven: a !== undefined, omega: A(w), self, aa, ww, selfOp: opv };
    const guards = [];
    try {
      for (let s = 0; s < stmts.length; s++) {
        const st = stmts[s];
        if (!st.length) continue;
        // error guard  codes :: expr
        const ec = st.findIndex(t => t.t === '::');
        if (ec >= 0 && depthAt(st, ec) === 0) { guards.push({ codes: st.slice(0, ec), expr: st.slice(ec + 1) }); continue; }
        // guard  cond : expr
        const gc = topColon(st);
        try {
          if (gc >= 0) {
            const c = this.evalStatement(st.slice(0, gc), ctx);
            if (truth(c.v.v)) { const r = this.evalStatement(st.slice(gc + 1), ctx); if (r.v === undefined) err(6); return asArr(r.v.v); }
            continue;
          }
          const r = this.evalStatement(st, ctx);
          if (r.v && !r.shy) { if (r.v.k !== 'A') err(2, 'SYNTAX ERROR: a dfn must return an array'); return asArr(r.v.v); }
          if (r.v && r.shy && s === stmts.length - 1 && r.v.k === 'A') { const res = asArr(r.v.v); res.shy = true; return res; }
        } catch (e) {
          if (e && e.apl && !e.where) e.where = `${self.fnName || 'dfn'}[${s}] ${st.map(t => t.v !== undefined ? (t.t === 'str' ? `'${t.v}'` : t.v) : t.t).join(' ')}`;
          if (!(e && e.apl) || !guards.length) throw e;
          for (let g = guards.length - 1; g >= 0; g--) {
            const codes = intVec(this.evalStatement(guards[g].codes, ctx).v.v);
            if (codes.includes(0) || codes.includes(e.en)) {
              this.lastError = e;
              const r = this.evalStatement(guards[g].expr, ctx); return asArr(r.v.v);
            }
          }
          throw e;
        }
      }
      err(6, 'VALUE ERROR: dfn ended without a result');
    } finally { this.depth--; this.restoreSys(frame); }
  }
  restoreSys(frame) { if (frame.sysSaved) for (const [k, v] of Object.entries(frame.sysSaved)) SYSVARS[k].set(this, v, { frame: null, ns: this.root }); }

  /* ---------- defining functions from source text ---------- */
  /** Define a function from source lines (a dfn assignment `name←{…}` or a traditional function) in namespace ns */
  defineSource(lines, ns) {
    const text = lines.join('\n');
    const first = lines.find(l => l.trim()) || '';
    const m = /^\s*([A-Za-z_∆⍙][A-Za-z_∆⍙0-9¯]*)\s*←\s*\{/.exec(first);
    const ctx = { frame: null, ns };
    if (m) {
      // dfn (or dop) spread over lines: tokenize the whole text; newlines inside braces separate statements
      const toks = tokenize(text);
      const r = this.evalStatement(toks, ctx);
      const v = ns.vars.get(m[1]); if (v && v.k === 'F') v.f.src = lines.map(l => l.replace(/\s+$/, '')); else if (v && v.k === 'OPV') v.src = lines;
      void r; return m[1];
    }
    const t = new Tradfn(this, lines, ns);
    ns.vars.set(t.name, t.value());
    return t.name;
  }
}

/** Names and parenthesized groups of names up to ←: returns { list, end } where toks[end] is ←, or null */
function parseTarget(toks, i) {
  const parse = j => {
    const list = [];
    while (j < toks.length) {
      const t = toks[j];
      if (t.t === 'name' && !t.v.includes('.')) { list.push(t.v); j++; continue; }
      if (t.t === '(') { const r = parse(j + 1); if (!r || toks[r.end] === undefined || toks[r.end].t !== ')') return null; list.push(r.list); j = r.end + 1; continue; }
      break;
    }
    return { list, end: j };
  };
  const r = parse(i);
  if (!r || !r.list.length || !toks[r.end] || toks[r.end].t !== '←') return null;
  return r;
}
function hasTopSeparator(toks) { let d = 0; for (const t of toks) { if ('([{'.includes(t.t)) d++; else if (')]}'.includes(t.t)) d--; else if (t.t === '⋄' && d === 0) return true; } return false; }
/** [ a ⋄ b ⋄ … ]: the items are major cells; scalars and lower-rank cells are extended as in ↑ */
function mixCells(vals) {
  if (!vals.length) return new Arr([0], []);
  const r = Math.max(...vals.map(v => v.shape.length));
  const shp = new Array(r).fill(0);
  for (const v of vals) { const s = new Array(r - v.shape.length).fill(1).concat(v.shape); s.forEach((x, k) => { shp[k] = Math.max(shp[k], x); }); }
  const d = [];
  for (const v of vals) {
    const s = new Array(r - v.shape.length).fill(1).concat(v.shape);
    const src = new Arr(s, v.data); src.proto = prototype(v);
    const t = PRIMS['↑'].dyad(new Arr([r], shp), src);
    for (const x of t.data) d.push(x);
  }
  return new Arr([vals.length].concat(shp), d);
}
function depthAt(toks, idx) { let d = 0; for (let k = 0; k < idx; k++) { const t = toks[k].t; if ('([{'.includes(t)) d++; else if (')]}'.includes(t)) d--; } return d; }
function topColon(toks) { let d = 0; for (let k = 0; k < toks.length; k++) { const t = toks[k].t; if ('([{'.includes(t)) d++; else if (')]}'.includes(t)) d--; else if (t === ':' && d === 0) return k; } return -1; }

/* ================= traditional functions ================= */
const KW = /^\s*:(If|ElseIf|AndIf|OrIf|Else|EndIf|While|EndWhile|Until|Repeat|EndRepeat|For|In|InEach|EndFor|Trap|EndTrap|Case|CaseList|Select|EndSelect|Return|Leave|Continue|GoTo|With|EndWith|Hold|EndHold|Access|Namespace|EndNamespace|End)\b(.*)$/i;
class Tradfn {
  constructor(interp, lines, ns) {
    this.interp = interp; this.ns = ns; this.src = lines.map(l => l.replace(/\s+$/, ''));
    const header = lines[0].trim().replace(/^∇/, '').trim();
    this.parseHeader(header);
    this.compile(lines.slice(1));
  }
  parseHeader(h) {
    const [main, ...locals] = h.split(';');
    this.locals = locals.map(s => s.trim()).filter(Boolean);
    let m = main.trim(), res = null, shyRes = false;
    const am = /^(\{?)([A-Za-z_∆⍙][\w∆⍙¯]*|\([^)]*\))\}?\s*←\s*(.*)$/.exec(m);
    if (am && !m.startsWith('(') ) { res = am[2]; shyRes = am[1] === '{'; m = am[3]; }
    this.result = res; this.shyResult = shyRes;
    // operator header:  (F OP G) B  or  A (F OP) B
    const toks = m.match(/\{[^}]*\}|\([^)]*\)|[^\s(){}]+/g) || [];
    let left = null, right = null, name = null, opL = null, opR = null, optLeft = false;
    const parseOp = s => { const p = s.slice(1, -1).trim().split(/\s+/); return p; };
    if (toks.length === 1) name = toks[0];
    else if (toks.length === 2) { if (toks[0].startsWith('(')) { const p = parseOp(toks[0]); [opL, name, opR] = p; right = toks[1]; } else { name = toks[0]; right = toks[1]; } }
    else if (toks.length === 3) {
      if (toks[1].startsWith('(')) { const p = parseOp(toks[1]); [opL, name, opR] = p; left = toks[0]; right = toks[2]; }
      else { left = toks[0]; name = toks[1]; right = toks[2]; }
    } else err(2, `SYNTAX ERROR in header: ${h}`);
    if (left && left.startsWith('{')) { optLeft = true; left = left.slice(1, -1).trim(); }
    Object.assign(this, { name, left, right, opL, opR, optLeft });
  }
  compile(body) {
    this.stmts = []; this.labels = {}; this.lineStart = [0];
    body.forEach((raw, li) => {
      this.lineStart[li + 1] = this.stmts.length;
      let line = raw.replace(/^\s*∇\s*$/, '');
      const lab = /^\s*([A-Za-z_∆⍙][\w∆⍙¯]*):(?!:)/.exec(line);
      if (lab && !KW.test(line)) { this.labels[lab[1]] = li + 1; line = line.slice(lab[0].length); }
      // split on ⋄ outside quotes and brackets
      for (const part of splitDiamonds(line)) {
        const k = KW.exec(part);
        if (k) this.stmts.push({ kw: k[1].toLowerCase(), rest: k[2].replace(/⍝.*$/, '').trim(), line: li + 1, raw: part });
        else if (part.trim() && !/^\s*⍝/.test(part)) this.stmts.push({ kw: null, toks: tokenize(part), line: li + 1, raw: part });
      }
    });
    this.lineStart[body.length + 1] = this.stmts.length;
    this.matchBlocks();
  }
  matchBlocks() {
    const stack = [];
    this.stmts.forEach((s, i) => {
      const kw = s.kw; if (!kw) return;
      if (['if', 'while', 'repeat', 'for', 'trap', 'select', 'with', 'hold'].includes(kw)) { stack.push({ kw, i, mids: [] }); s.block = stack[stack.length - 1]; }
      else if (['elseif', 'else', 'case', 'caselist', 'andif', 'orif', 'until'].includes(kw) && stack.length) {
        const b = stack[stack.length - 1];
        if (kw === 'until' && b.kw === 'repeat') { b.end = i; s.block = b; stack.pop(); return; }
        if (kw === 'until' && b.kw === 'while') { b.until = i; s.block = b; return; }
        b.mids.push(i); s.block = b;
      } else if (kw.startsWith('end')) { const b = stack.pop(); if (!b) err(2, 'SYNTAX ERROR: unmatched :End'); b.end = i; s.block = b; }
    });
    if (stack.length) err(2, `SYNTAX ERROR: missing :End for :${stack[stack.length - 1].kw}`);
  }
  value() {
    const self = this;
    if (this.opL) {
      return { k: 'OPV', dyadic: !!this.opR, src: this.src, bind: (l, r) => self.fnValue(l, r).f };
    }
    return this.fnValue(null, null);
  }
  fnValue(aa, ww) {
    const self = this;
    const f = new Fn(this.name, w => self.run(undefined, w, aa, ww), (a, w) => self.run(a, w, aa, ww), { src: this.src, trad: true });
    if (!this.right) { f.niladic = true; f.niladicCall = () => self.run(undefined, undefined, aa, ww); }
    if (!this.left) f.d = null;
    if (!this.right) { f.m = null; f.d = null; }
    return { k: 'F', f };
  }
  run(a, w, aa, ww) {
    const I = this.interp, caller = I.curCtx;
    if (++I.depth > 3000) { I.depth = 0; err(1, 'WS FULL: recursion too deep'); }
    const frame = new Frame(caller ? caller.frame : null, this.ns, 'trad');
    const ctx = { frame, ns: this.ns };
    for (const n of this.locals) if (n.startsWith('⎕')) { if (!frame.sysSaved) frame.sysSaved = {}; frame.sysSaved[n] = SYSVARS[n].get(I, ctx); }
    const locals = new Set(this.locals.filter(n => !n.startsWith('⎕')));
    if (this.result) locals.add(this.result);
    if (this.right) locals.add(this.right);
    if (this.left) locals.add(this.left);
    if (this.opL) { locals.add(this.opL); if (this.opR) locals.add(this.opR); }
    for (const [lab, ln] of Object.entries(this.labels)) { locals.add(lab); frame.vars.set(lab, A(scalar(ln))); }
    frame.localSet = locals;
    if (this.right) frame.vars.set(this.right, A(w));
    if (this.left && a !== undefined) frame.vars.set(this.left, A(a));
    if (this.opL && aa) frame.vars.set(this.opL, aa);
    if (this.opR && ww) frame.vars.set(this.opR, ww);
    const prevCtx = I.curCtx; I.curCtx = ctx;
    try {
      this.exec(ctx);
      if (this.result) { const v = frame.vars.get(this.result); if (v === undefined) { const e = new AplError(6, `VALUE ERROR: ${this.name} did not set ${this.result}`); e.noResult = true; throw e; } return asArr(v.v); }
      const r = new Arr([0], []); r.noResult = true; return r;
    } finally { I.curCtx = prevCtx; I.depth--; I.restoreSys(frame); }
  }
  exec(ctx) {
    const I = this.interp, S = this.stmts;
    const loops = [];
    let pc = 0;
    const evalRest = rest => I.evalStatement(tokenize(rest), ctx).v;
    const cond = rest => truth(evalRest(rest).v);
    while (pc < S.length) {
      const s = S[pc];
      if (!s.kw) {
        try { I.evalStatement(s.toks, ctx); pc++; }
        catch (e) {
          if (e && e.message === 'branch' && e.branch) {
            const t = asArr(e.branch); if (!t.data.length) { pc++; continue; }
            const ln = typeof t.data[0] === 'number' ? Math.round(t.data[0]) : 0;
            if (ln <= 0 || ln >= this.lineStart.length - 1) return;
            pc = this.lineStart[ln]; continue;
          }
          if (e && e.apl) { const tr = this.findTrap(pc, e, ctx); if (tr !== null) { pc = tr; continue; } if (!e.where) e.where = `${this.name}[${s.line}] ${s.raw.trim()}`; }
          throw e;
        }
        continue;
      }
      const b = s.block;
      switch (s.kw) {
        case 'if': {
          let ok = cond(s.rest); let j = pc + 1;
          // :AndIf / :OrIf directly after
          while (S[j] && (S[j].kw === 'andif' || S[j].kw === 'orif')) { if (S[j].kw === 'andif') ok = ok && cond(S[j].rest); else ok = ok || cond(S[j].rest); j++; }
          if (ok) { pc = j; break; }
          pc = this.nextBranch(b, pc, ctx); break;
        }
        case 'elseif': case 'else': case 'case': case 'caselist': {
          pc = b.end + 1; break;   // reached in sequence: the branch before it has finished
        }
        case 'andif': case 'orif': pc++; break;
        case 'endif': case 'endselect': case 'endtrap': case 'endwith': case 'endhold': case 'end': pc++; break;
        case 'while': if (cond(s.rest)) { pc++; } else pc = b.end + 1; break;
        case 'endwhile': pc = b.i; break;
        case 'until': {
          if (b.kw === 'repeat') { if (cond(s.rest)) pc++; else pc = b.i + 1; break; }
          if (b.kw === 'while') { if (cond(s.rest)) pc = b.end + 1; else pc = b.i; break; }
          pc++; break;
        }
        case 'repeat': pc++; break;
        case 'endrepeat': pc = b.i + 1; break;
        case 'for': {
          if (!b.state || b.state.done) {
            const m = /^(.*?)\s*:In(?:Each)?\s+(.*)$/i.exec(s.rest);
            if (!m) err(2, 'SYNTAX ERROR in :For');
            const vars = m[1].trim().split(/\s+/);
            const arr = asArr(evalRest(m[2]).v);
            b.state = { vars, items: arr.data, k: 0, done: false };
          }
          const st = b.state;
          if (st.k >= st.items.length) { st.done = true; b.state = null; pc = b.end + 1; break; }
          const item = st.items[st.k++];
          if (st.vars.length === 1) I.setName(st.vars[0], A(asArr(item)), ctx);
          else { const it = asArr(item); st.vars.forEach((nm, j) => I.setName(nm, A(asArr(it.data[j])), ctx)); }
          pc++; break;
        }
        case 'endfor': pc = b.i; break;
        case 'trap': { b.trapCodes = s.rest; b.active = true; pc++; break; }
        case 'select': {
          const v = evalRest(s.rest).v; let target = null;
          for (const mi of b.mids) {
            const ms = S[mi];
            if (ms.kw === 'else') { target = mi + 1; break; }
            const cv = evalRest(ms.rest).v;
            if (ms.kw === 'case' ? match(cv, v) : asArr(cv).data.some(x => match(x, asItem(v)))) { target = mi + 1; break; }
          }
          pc = target === null ? b.end + 1 : target; break;
        }
        case 'return': return;
        case 'leave': { const lb = this.enclosingLoop(pc); if (lb) { if (lb.state) lb.state = null; pc = lb.end + 1; } else pc++; break; }
        case 'continue': { const lb = this.enclosingLoop(pc); pc = lb ? (lb.kw === 'repeat' ? (lb.end) : lb.i) : pc + 1; break; }
        case 'goto': { const t = asArr(evalRest(s.rest).v); const ln = t.data[0]; if (!ln) return; pc = this.lineStart[ln]; break; }
        case 'with': case 'hold': pc++; break;
        default: pc++;
      }
      void loops;
    }
  }
  nextBranch(b, pc, ctx) {
    const I = this.interp;
    for (const mi of b.mids) {
      if (mi <= pc) continue;
      const ms = this.stmts[mi];
      if (ms.kw === 'else') return mi + 1;
      if (ms.kw === 'elseif') { if (truth(I.evalStatement(tokenize(ms.rest), ctx).v.v)) return mi + 1; continue; }
    }
    return b.end + 1;
  }
  enclosingLoop(pc) {
    let best = null;
    for (const s of this.stmts) if (s.block && ['while', 'repeat', 'for'].includes(s.block.kw) && s.block.i < pc && s.block.end > pc) { if (!best || s.block.i > best.i) best = s.block; }
    return best;
  }
  findTrap(pc, e, ctx) {
    let best = null;
    for (const s of this.stmts) if (s.kw === 'trap' && s.block.i < pc && s.block.end > pc) { if (!best || s.block.i > best.i) best = s.block; }
    if (!best) return null;
    const codes = best.trapCodes ? intVec(this.interp.evalStatement(tokenize(best.trapCodes), ctx).v.v) : [0];
    this.interp.lastError = e;
    // :Case n branches inside the trap, else :Else, else after :EndTrap
    for (const mi of best.mids) {
      const ms = this.stmts[mi];
      if (ms.kw === 'case' || ms.kw === 'caselist') { const cs = intVec(this.interp.evalStatement(tokenize(ms.rest), ctx).v.v); if (cs.includes(e.en) || cs.includes(0)) return mi + 1; }
    }
    if (!(codes.includes(0) || codes.includes(e.en))) return null;
    const els = best.mids.find(mi => this.stmts[mi].kw === 'else');
    return els !== undefined ? els + 1 : best.end + 1;
  }
}
function splitDiamonds(line) {
  const out = []; let cur = '', q = false, d = 0;
  for (const c of line) {
    if (c === "'") q = !q;
    if (!q) { if ('([{'.includes(c)) d++; else if (')]}'.includes(c)) d--; if (c === '⍝') { cur += line.slice(line.indexOf(c, cur.length)); break; } }
    if (c === '⋄' && !q && d === 0) { out.push(cur); cur = ''; continue; }
    cur += c;
  }
  out.push(cur);
  return out;
}
export { Tradfn };
void prototype; void reshape; void isStrArr; void scalarInt; void domain; void enclose; void Arr;
