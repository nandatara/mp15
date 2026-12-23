// MATLAB lexer and parser. The tree is plain objects { t: kind, … } with line numbers.
import { MError } from './value.js';

const KW = new Set(['if', 'elseif', 'else', 'end', 'for', 'while', 'switch', 'case', 'otherwise', 'break', 'continue', 'return', 'function', 'try', 'catch', 'global', 'persistent', 'do', 'until', 'endif', 'endfor', 'endwhile', 'endfunction', 'endswitch']);
const ENDS = new Set(['end', 'endif', 'endfor', 'endwhile', 'endfunction', 'endswitch']);
const OPS = ['...', '.^', ".'", '.*', './', '.\\', '==', '~=', '!=', '<=', '>=', '&&', '||', '+', '-', '*', '/', '\\', '^', "'", '<', '>', '&', '|', '~', '!', '=', ':', ',', ';', '(', ')', '[', ']', '{', '}', '@', '.'];
// words used with command syntax: hold on, format long, clear x y …
export const COMMANDS = new Set(['clear', 'clc', 'format', 'hold', 'grid', 'close', 'clf', 'figure', 'axis', 'more', 'echo', 'warning', 'disp', 'type', 'help', 'who', 'whos', 'pkg', 'clearvars', 'box', 'shg', 'diary', 'beep', 'cd', 'dir', 'ls', 'what', 'which', 'edit', 'run', 'load', 'shading', 'colormap', 'colorbar', 'view']);

export function lex(src) {
  // text copied from a PDF or a web page: curly quotes, minus signs and non-breaking spaces
  src = src.replace(/[\u2018\u2019\u201A\u2032]/g, "'").replace(/[\u201C\u201D]/g, '"').replace(/[\u2212\u2013]/g, '-').replace(/[\u00A0\u2009\u202F]/g, ' ');
  const T = []; let i = 0, line = 1;
  const stack = [];                                  // open brackets, to know when whitespace separates elements
  const prevValue = () => { const p = T[T.length - 1]; if (!p) return false; return p.k === 'num' || p.k === 'str' || p.k === 'id' || (p.k === 'kw' && p.v === 'end' && stack.length) || (p.k === 'op' && (p.v === ')' || p.v === ']' || p.v === '}' || p.v === "'" || p.v === ".'")); };
  let lineStart = true;
  while (i < src.length) {
    const ch = src[i];
    // block comments %{ … %} on lines of their own
    if (lineStart) {
      const m = /^[ \t]*%\{[ \t]*\r?\n/.exec(src.slice(i));
      if (m) { let depth = 1; i += m[0].length; line++; while (i < src.length && depth) { const e = src.indexOf('\n', i); const l = src.slice(i, e < 0 ? src.length : e).trim(); if (l === '%{') depth++; else if (l === '%}') depth--; i = e < 0 ? src.length : e + 1; line++; } continue; }
    }
    if (ch === ' ' || ch === '\t' || ch === '\r') { i++; continue; }
    const sp = i > 0 && /[ \t]/.test(src[i - 1]);
    if (ch === '%' || ch === '#' && !stack.length) { while (i < src.length && src[i] !== '\n') i++; continue; }
    if (ch === '\n') { T.push({ k: 'nl', v: '\n', line, sp }); i++; line++; lineStart = true; continue; }
    lineStart = false;
    if (src.startsWith('...', i)) { while (i < src.length && src[i] !== '\n') i++; i++; line++; continue; }
    // numbers
    const nm = /^(\d+(?:\.(?![*\/\\^'])\d*)?(?:[eEdD][+-]?\d+)?|\.\d+(?:[eEdD][+-]?\d+)?)([ij](?![A-Za-z0-9_]))?/.exec(src.slice(i));   // 1./x is 1 ./ x
    if (nm && !(ch === '.' && !/\d/.test(src[i + 1] || ''))) {
      T.push({ k: 'num', v: parseFloat(nm[1].replace(/[dD]/, 'e')), raw: nm[1], imag: !!nm[2], line, sp }); i += nm[0].length; continue;
    }
    if (/[A-Za-z_]/.test(ch)) {
      const m = /^[A-Za-z_][A-Za-z0-9_]*/.exec(src.slice(i))[0];
      T.push({ k: KW.has(m) ? 'kw' : 'id', v: m, line, sp }); i += m.length; continue;
    }
    // ' is a transpose after a value (unless a space separates them inside brackets); otherwise a string
    if (ch === "'" && !(prevValue() && !(sp && stack.length && (stack[stack.length - 1] === '[' || stack[stack.length - 1] === '{')))) {
      let j = i + 1, s = '';
      for (;;) { if (j >= src.length || src[j] === '\n') throw new MError(`Line ${line}: the string is not closed.`); if (src[j] === "'") { if (src[j + 1] === "'") { s += "'"; j += 2; continue; } break; } s += src[j++]; }
      T.push({ k: 'str', v: s, line, sp }); i = j + 1; continue;
    }
    if (ch === '"') {
      let j = i + 1, s = '';
      for (;;) { if (j >= src.length || src[j] === '\n') throw new MError(`Line ${line}: the string is not closed.`); if (src[j] === '"') { if (src[j + 1] === '"') { s += '"'; j += 2; continue; } break; } if (src[j] === '\\' && '"\\'.includes(src[j + 1])) { s += src[j + 1]; j += 2; continue; } s += src[j++]; }
      T.push({ k: 'str', v: s, dq: true, line, sp }); i = j + 1; continue;
    }
    const op = OPS.find(o => src.startsWith(o, i));
    if (!op) throw new MError(`Line ${line}: the character '${ch}' is not valid here.`);
    if (op === '(' || op === '[' || op === '{') stack.push(op);
    if (op === ')' || op === ']' || op === '}') stack.pop();
    T.push({ k: 'op', v: op === '!=' ? '~=' : op === '!' ? '~' : op, line, sp }); i += op.length;
  }
  T.push({ k: 'nl', v: '\n', line, sp: false });
  T.push({ k: 'eof', v: '', line, sp: false });
  return T;
}

export function parse(src, file = '') {
  const T = lex(src); let p = 0;
  const peek = (o = 0) => T[p + o];
  const at = (k, v) => { const t = T[p]; return t.k === k && (v === undefined || t.v === v); };
  const isOp = v => at('op', v);
  const err = (msg, t = T[p]) => { throw new MError(`${file ? file + ': ' : ''}line ${t.line}: ${msg}`); };
  const expect = (k, v) => { if (!at(k, v)) err(`expected '${v || k}' but found '${T[p].v || T[p].k}'.`); return T[p++]; };
  const skipSep = () => { while (at('nl') || isOp(';') || isOp(',')) p++; };
  const endsBlock = () => at('eof') || (at('kw') && (ENDS.has(T[p].v) || ['else', 'elseif', 'case', 'otherwise', 'catch', 'function', 'until'].includes(T[p].v)));

  /* ---------- expressions ---------- */
  let inMatrix = 0, allowEnd = 0;
  const startsElement = () => { // inside [ ], "a -b" is two elements but "a - b" and "a-b" are one
    const t = T[p];
    return inMatrix && t.sp && (t.v === '+' || t.v === '-') && t.k === 'op' && !T[p + 1].sp;
  };
  function expr() { return orOr(); }
  function bin(next, ops) {
    return function f() {
      let a = next();
      while (at('op') && ops.includes(T[p].v) && !startsElement()) { const op = T[p++].v; const b = next(); a = { t: 'bin', op, a, b, line: T[p - 1].line }; }
      return a;
    };
  }
  const orOr = () => { let a = andAnd(); while (isOp('||')) { p++; a = { t: 'oror', a, b: andAnd() }; } return a; };
  const andAnd = () => { let a = elOr(); while (isOp('&&')) { p++; a = { t: 'andand', a, b: elOr() }; } return a; };
  const elOr = bin(() => elAnd(), ['|']);
  const elAnd = bin(() => cmp(), ['&']);
  const cmp = bin(() => range(), ['==', '~=', '<', '<=', '>', '>=']);
  function range() {
    if (isOp(':') && allowEnd && (T[p + 1].v === ',' || T[p + 1].v === ')' || T[p + 1].v === '}')) { p++; return { t: 'colon' }; }
    const a = add();
    if (!isOp(':')) return a;
    p++; const b = add();
    if (isOp(':')) { p++; const c = add(); return { t: 'range', a, s: b, b: c }; }
    return { t: 'range', a, b };
  }
  const add = bin(() => mul(), ['+', '-']);
  const mul = bin(() => unary(), ['*', '/', '\\', '.*', './', '.\\']);
  function unary() {
    if (at('op') && (T[p].v === '-' || T[p].v === '+' || T[p].v === '~')) { const op = T[p++].v; const a = unary(); return op === '+' ? a : { t: 'un', op, a }; }
    return power();
  }
  function power() {
    let a = postfix();
    while (at('op') && (T[p].v === '^' || T[p].v === '.^')) {
      const op = T[p++].v;
      let b;                                         // 2^-1: a unary operator may follow ^
      if (at('op') && (T[p].v === '-' || T[p].v === '+' || T[p].v === '~')) { const u = T[p++].v; const x = postfix(); b = u === '+' ? x : { t: 'un', op: u, a: x }; } else b = postfix();
      a = { t: 'bin', op, a, b };
    }
    return a;
  }
  function args(close) {
    const list = []; const save = inMatrix; inMatrix = 0; allowEnd++;
    while (at('nl')) p++;
    if (!isOp(close)) for (;;) { while (at('nl')) p++; list.push(expr()); while (at('nl')) p++; if (isOp(',')) { p++; continue; } break; }
    expect('op', close); inMatrix = save; allowEnd--;
    return list;
  }
  function postfix() {
    let a = primary();
    for (;;) {
      if (isOp('(') && !(inMatrix && T[p].sp)) { p++; a = { t: 'call', f: a, args: args(')'), line: T[p - 1].line }; continue; }
      if (isOp('{') && !(inMatrix && T[p].sp)) { p++; a = { t: 'brace', f: a, args: args('}') }; continue; }
      if (isOp('.') && T[p + 1].k === 'id' && !T[p].sp) { p++; a = { t: 'field', f: a, name: T[p++].v }; continue; }
      if (isOp('.') && T[p + 1].v === '(') { p += 2; const e = expr(); expect('op', ')'); a = { t: 'dynfield', f: a, e }; continue; }
      if (isOp("'") || isOp(".'")) { const op = T[p++].v; a = { t: 'tr', op, a }; continue; }
      return a;
    }
  }
  function primary() {
    const t = T[p];
    if (t.k === 'num') { p++; return { t: 'num', v: t.v, raw: t.raw, imag: t.imag }; }
    if (t.k === 'str') { p++; return { t: 'str', v: t.v }; }
    if (t.k === 'id') { p++; return { t: 'id', name: t.v, line: t.line }; }
    if (t.k === 'kw' && t.v === 'end' && allowEnd) { p++; return { t: 'end' }; }
    if (isOp('(')) { p++; const save = inMatrix, sa = allowEnd; inMatrix = 0; const e = expr(); expect('op', ')'); inMatrix = save; allowEnd = sa; return { t: 'paren', e }; }
    if (isOp('[') || isOp('{')) return matrix();
    if (isOp('@')) {
      p++;
      if (isOp('(')) {
        p++; const params = [];
        while (!isOp(')')) { if (isOp('~')) { p++; params.push('~'); } else params.push(expect('id').v); if (isOp(',')) p++; }
        p++;
        const start = p; const save = inMatrix, sa = allowEnd; inMatrix = 0; allowEnd = 0;
        const body = expr(); inMatrix = save; allowEnd = sa;
        return { t: 'lambda', params, body, src: srcOf(start, p) };
      }
      const name = [expect('id').v]; while (isOp('.') && T[p + 1].k === 'id') { p++; name.push(T[p++].v); }
      return { t: 'fhandle', name: name.join('.') };
    }
    err(`unexpected '${t.v || t.k}'.`);
  }
  function srcOf(a, b) {               // rebuild the text of an anonymous function's body for display
    let s = '';
    for (let k = a; k < b; k++) { const t = T[k]; const v = t.k === 'str' ? `'${t.v.replace(/'/g, "''")}'` : t.k === 'num' ? String(t.v) + (t.imag ? 'i' : '') : t.v; s += v; }
    return s;
  }
  function matrix() {
    const open = T[p++].v, close = open === '[' ? ']' : '}';
    const rows = []; let row = [];
    const save = inMatrix, sa = allowEnd; inMatrix = 1;            // end stays allowed: x([1 end]) is an index
    for (;;) {
      if (isOp(close)) { p++; break; }
      if (at('eof')) err(`'${open}' is not closed.`);
      if (isOp(';') || at('nl')) { p++; if (row.length) { rows.push(row); row = []; } continue; }
      if (isOp(',')) { p++; continue; }
      row.push(expr());
    }
    if (row.length) rows.push(row);
    inMatrix = save; allowEnd = sa;
    return { t: open === '[' ? 'matrix' : 'cellarray', rows };
  }

  /* ---------- statements ---------- */
  function block() {
    const body = [];
    for (;;) { skipSep(); if (endsBlock()) return body; body.push(statement()); }
  }
  function endKw() { if (at('kw') && ENDS.has(T[p].v)) { p++; return; } err("expected 'end'."); }
  function terminator(s) {
    if (file) s.file = file;
    // a statement ends at ; , or a new line; ';' silences it
    if (isOp(';')) { s.quiet = true; p++; }
    else if (isOp(',') || at('nl')) p++;
    else if (!at('eof') && !endsBlock()) err(`unexpected '${T[p].v}'.`);
    return s;
  }
  function statement() {
    const t = T[p], line = t.line;
    if (t.k === 'kw') {
      switch (t.v) {
        case 'if': {
          p++; const clauses = [{ cond: expr(), body: block() }]; let els = null;
          while (at('kw', 'elseif')) { p++; clauses.push({ cond: expr(), body: block() }); }
          if (at('kw', 'else')) { p++; els = block(); }
          endKw(); return terminator({ t: 'if', clauses, els, line });
        }
        case 'while': { p++; const cond = expr(); const body = block(); endKw(); return terminator({ t: 'while', cond, body, line }); }
        case 'do': { p++; const body = block(); expect('kw', 'until'); const cond = expr(); return terminator({ t: 'dountil', cond, body, line }); }
        case 'for': {
          p++; const paren = isOp('(') && T[p + 1].k === 'id' && T[p + 2].v === '='; if (paren) p++;
          const v = expect('id').v; expect('op', '='); const e = expr(); if (paren) expect('op', ')');
          const body = block(); endKw(); return terminator({ t: 'for', v, e, body, line });
        }
        case 'switch': {
          p++; const e = expr(); skipSep(); const cases = []; let other = null;
          while (at('kw', 'case')) { p++; const v = expr(); cases.push({ v, body: block() }); }
          if (at('kw', 'otherwise')) { p++; other = block(); }
          endKw(); return terminator({ t: 'switch', e, cases, other, line });
        }
        case 'try': {
          p++; const body = block(); let id = null, cbody = [];
          if (at('kw', 'catch')) { p++; if (at('id') && (T[p + 1].k === 'nl' || T[p + 1].v === ';' || T[p + 1].v === ',')) id = T[p++].v; cbody = block(); }
          endKw(); return terminator({ t: 'try', body, id, cbody, line });
        }
        case 'break': case 'continue': case 'return': p++; return terminator({ t: t.v, line });
        case 'global': case 'persistent': { p++; const names = []; while (at('id')) names.push(T[p++].v); return terminator({ t: t.v, names, line }); }
        default: err(`unexpected '${t.v}'.`);
      }
    }
    // command syntax: hold on, format long, clear all
    if (t.k === 'id' && COMMANDS.has(t.v) && (T[p + 1].k === 'id' || T[p + 1].k === 'num' || (T[p + 1].k === 'op' && T[p + 1].v === '-')) && T[p + 1].sp && !(T[p + 2].k === 'op' && T[p + 2].v === '=' )) {
      p++; const words = [];
      while (!at('nl') && !isOp(';') && !isOp(',') && !at('eof')) { const w = T[p++]; words.push(w.k === 'op' && w.v === '-' && T[p].k === 'id' && !T[p].sp ? '-' + T[p++].v : String(w.v)); }
      return terminator({ t: 'expr', e: { t: 'call', f: { t: 'id', name: t.v, line }, args: words.map(w => ({ t: 'str', v: w })), line }, cmd: true, line });
    }
    // [a, b] = f(…)
    if (isOp('[')) {
      let q = p + 1, depth = 1;
      while (depth && T[q].k !== 'eof') { if (T[q].v === '[' || T[q].v === '(' || T[q].v === '{') depth++; else if (T[q].v === ']' || T[q].v === ')' || T[q].v === '}') depth--; q++; }
      if (T[q].k === 'op' && T[q].v === '=') {
        p++; const lhs = [];
        while (!isOp(']')) { if (isOp(',')) { p++; continue; } if (isOp('~')) { p++; lhs.push(null); continue; } lhs.push(lvalue(postfixL())); }
        p++; expect('op', '='); const rhs = expr();
        return terminator({ t: 'massign', lhs, rhs, line });
      }
    }
    const e = expr();
    if (isOp('=')) { p++; const rhs = expr(); return terminator({ t: 'assign', lhs: lvalue(e), rhs, line }); }
    return terminator({ t: 'expr', e, line });
  }
  function postfixL() { const save = inMatrix; inMatrix = 0; const e = postfix(); inMatrix = save; return e; }
  function lvalue(e) {
    if (e.t === 'id' || e.t === 'call' && lvalOK(e.f) || e.t === 'brace' && lvalOK(e.f) || e.t === 'field' && lvalOK(e.f) || e.t === 'dynfield' && lvalOK(e.f)) return e;
    err('the left side of = is not something that can be assigned.');
  }
  function lvalOK(e) { return e.t === 'id' || ((e.t === 'call' || e.t === 'brace' || e.t === 'field' || e.t === 'dynfield') && lvalOK(e.f)); }

  function func() {
    const line = T[p].line; expect('kw', 'function');
    let outs = [], name, params = [];
    // function [a,b] = f(x) | function a = f(x) | function f(x) | function f
    if (isOp('[')) { p++; while (!isOp(']')) { if (isOp(',')) { p++; continue; } outs.push(expect('id').v); } p++; expect('op', '='); name = expect('id').v; }
    else { name = expect('id').v; if (isOp('=')) { p++; outs = [name]; name = expect('id').v; } }
    while (isOp('.') && T[p + 1].k === 'id') { p++; name += '.' + T[p++].v; }
    if (isOp('(')) { p++; while (!isOp(')')) { if (isOp(',')) { p++; continue; } if (isOp('~')) { p++; params.push('~'); continue; } params.push(expect('id').v); } p++; }
    const body = block();
    if (at('kw') && ENDS.has(T[p].v)) p++;
    return { name, outs, params, body, line, file };
  }

  // a file: statements (a script) and/or functions
  const out = { script: [], functions: [] };
  skipSep();
  while (!at('eof')) {
    if (at('kw', 'function')) out.functions.push(func());
    else { out.script.push(statement()); }
    skipSep();
  }
  return out;
}
