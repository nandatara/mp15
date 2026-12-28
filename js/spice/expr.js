// SPICE numbers and PSpice expressions.
//   parseNum('4.7k')           → 4700 (T G MEG K M MIL U N P F; letters after the suffix are ignored: 10uF)
//   parseExpr('V(a,b)*2+I(V1)')→ a syntax tree
//   evalConst(tree, scope)     → a number (parameters only)
//   compileAD(tree, …)         → value and exact partial derivatives, for behavioural sources inside Newton's method
// Names are case-insensitive, as in PSpice: everything is folded to upper case.

export class SpiceError extends Error { constructor(msg, line = 0) { super(msg); this.line = line; } }

const SCALE = { T: 1e12, G: 1e9, MEG: 1e6, K: 1e3, MIL: 25.4e-6, M: 1e-3, U: 1e-6, 'µ': 1e-6, 'Μ': 1e-6, N: 1e-9, P: 1e-12, F: 1e-15 };
const NUM = /^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/;
/** a SPICE number, or NaN when the text is not one */
export function parseNum(s) {
  const m = NUM.exec(s); if (!m) return NaN;
  const tail = s.slice(m[0].length).toUpperCase();
  if (!tail) return Number(m[0]);
  if (!/^[A-ZµΜΩ%]+$/.test(tail)) return NaN;
  const suf = tail.startsWith('MEG') ? 'MEG' : tail.startsWith('MIL') ? 'MIL' : tail[0];
  if (!SCALE[suf]) return Number(m[0]);
  const e = { T: 12, G: 9, MEG: 6, K: 3, M: -3, U: -6, 'µ': -6, 'Μ': -6, N: -9, P: -12, F: -15 }[suf];
  if (e === undefined) return Number(m[0]) * SCALE[suf];
  // shift the decimal exponent as text, so 2.2u is the double nearest 2.2e-6
  const [a, b] = m[0].toLowerCase().split('e'); return Number(`${a}e${(b ? +b : 0) + e}`);
}

/* ---------- parser ---------- */
const FUNCS = new Set(['ABS', 'SQRT', 'EXP', 'LOG', 'LN', 'LOG10', 'PWR', 'PWRS', 'SIN', 'COS', 'TAN', 'ATAN', 'ARCTAN', 'ASIN', 'ARCSIN', 'ACOS', 'ARCCOS', 'ATAN2', 'SINH', 'COSH', 'TANH',
  'MIN', 'MAX', 'LIMIT', 'IF', 'TABLE', 'SGN', 'STP', 'INT', 'DB', 'M', 'P', 'R', 'IMG', 'G', 'D', 'S', 'AVG', 'RMS', 'DDT', 'SDT', 'W']);
export function parseExpr(src, line = 0) {
  let i = 0; const s = src;
  const err = m => { throw new SpiceError(`${m} in the expression ${src.trim()}`, line); };
  const ws = () => { while (i < s.length && /\s/.test(s[i])) i++; };
  const eat = t => { ws(); if (s.startsWith(t, i)) { i += t.length; return true; } return false; };
  const raw = () => {                              // the text between ( and its matching )
    let d = 1, a = i; while (i < s.length && d) { if (s[i] === '(') d++; else if (s[i] === ')') d--; i++; }
    if (d) err('A ) is missing'); return s.slice(a, i - 1);
  };
  function cond() { const c = or(); if (eat('?')) { const a = cond(); if (!eat(':')) err('A : is missing'); return { t: 'call', f: 'IF', args: [c, a, cond()] }; } return c; }
  function or() { let a = and(); for (;;) { ws(); if (eat('||') || eat('|')) a = { t: 'bin', op: '|', a, b: and() }; else return a; } }
  function and() { let a = rel(); for (;;) { ws(); if (eat('&&') || eat('&')) a = { t: 'bin', op: '&', a, b: rel() }; else return a; } }
  function rel() { let a = add(); for (;;) { ws(); const op = ['<=', '>=', '==', '!=', '<', '>'].find(o => s.startsWith(o, i)); if (!op) return a; i += op.length; a = { t: 'bin', op, a, b: add() }; } }
  function add() { let a = mul(); for (;;) { ws(); const c = s[i]; if (c === '+' || c === '-') { i++; a = { t: 'bin', op: c, a, b: mul() }; } else return a; } }
  function mul() { let a = una(); for (;;) { ws(); const c = s[i]; if ((c === '*' && s[i + 1] !== '*') || c === '/') { i++; a = { t: 'bin', op: c, a, b: una() }; } else return a; } }
  function una() { ws(); if (s[i] === '-') { i++; return { t: 'neg', a: una() }; } if (s[i] === '+') { i++; return una(); } if (s[i] === '~' || (s[i] === '!' && s[i + 1] !== '=')) { i++; return { t: 'not', a: una() }; } return pow(); }
  function pow() { const a = atom(); ws(); if (s.startsWith('**', i)) { i += 2; return { t: 'bin', op: '^', a, b: una() }; } if (s[i] === '^') { i++; return { t: 'bin', op: '^', a, b: una() }; } return a; }
  function atom() {
    ws(); const c = s[i]; if (c === undefined) err('Something is missing at the end');
    if (c === '(' || c === '{') { i++; const e = cond(); if (!eat(c === '(' ? ')' : '}')) err(`A ${c === '(' ? ')' : '}'} is missing`); return e; }
    const m = NUM.exec(s.slice(i));
    if (m && /[\d.]/.test(c)) { let t = m[0]; i += t.length; const u = /^[A-Za-zµΩ]+/.exec(s.slice(i)); if (u) { t += u[0]; i += u[0].length; } return { t: 'num', v: parseNum(t) }; }
    const w = /^[A-Za-z_$][\w$#.]*/.exec(s.slice(i)); if (!w) err(`"${c}" is not expected`);
    i += w[0].length; const name = w[0].toUpperCase(); ws();
    if (s[i] !== '(') return { t: 'id', n: name };
    i++;
    if (!FUNCS.has(name) && /^[VI][A-Z]{0,3}$/.test(name) || name === 'W' || name === 'V' || name === 'I') {
      const args = raw().split(',').map(x => x.trim().toUpperCase()); if (args.some(x => !x)) err('A name is missing');
      return { t: 'out', f: name, args };
    }
    const args = []; ws(); if (s[i] !== ')') do { args.push(cond()); } while (eat(',')); if (!eat(')')) err('A ) is missing');
    return { t: 'call', f: name, args };
  }
  const e = cond(); ws(); if (i < s.length) err(`"${s.slice(i)}" is not expected`);
  return e;
}

/* ---------- scalar functions with derivatives ---------- */
const EXPMAX = 230;                                  // beyond e^230 continue along the tangent, so Newton's method never sees Infinity
export function xexp(x) { return x > EXPMAX ? Math.exp(EXPMAX) * (1 + x - EXPMAX) : Math.exp(x); }
const nz = x => (Math.abs(x) < 1e-30 ? (x < 0 ? -1e-30 : 1e-30) : x);
const F1 = {
  ABS: x => [Math.abs(x), Math.sign(x)],
  SQRT: x => (x <= 0 ? [0, 0] : [Math.sqrt(x), 0.5 / Math.sqrt(x)]),
  EXP: x => (x > EXPMAX ? [xexp(x), Math.exp(EXPMAX)] : [Math.exp(x), Math.exp(x)]),
  LOG: x => { const y = Math.max(x, 1e-300); return [Math.log(y), 1 / y]; },
  LOG10: x => { const y = Math.max(x, 1e-300); return [Math.log10(y), 1 / (y * Math.LN10)]; },
  SIN: x => [Math.sin(x), Math.cos(x)], COS: x => [Math.cos(x), -Math.sin(x)], TAN: x => { const t = Math.tan(x); return [t, 1 + t * t]; },
  ATAN: x => [Math.atan(x), 1 / (1 + x * x)], ASIN: x => [Math.asin(x), 1 / Math.sqrt(1 - x * x)], ACOS: x => [Math.acos(x), -1 / Math.sqrt(1 - x * x)],
  SINH: x => [Math.sinh(x), Math.cosh(x)], COSH: x => [Math.cosh(x), Math.sinh(x)], TANH: x => { const t = Math.tanh(x); return [t, 1 - t * t]; },
  SGN: x => [Math.sign(x), 0], STP: x => [x > 0 ? 1 : 0, 0], INT: x => [Math.trunc(x), 0],
};
F1.LN = F1.LOG; F1.ARCTAN = F1.ATAN; F1.ARCSIN = F1.ASIN; F1.ARCCOS = F1.ACOS;
export const fun1 = F1;
/** a^b as the operator ** computes it, and PWR = |x|^y, PWRS = sign(x)|x|^y; [value, ∂a, ∂b] */
function power(a, b, kind) {
  if (kind === 'PWR' || kind === 'PWRS') { const m = Math.abs(a), sg = Math.sign(a), v = m ** b; const dv = m === 0 ? (b === 1 ? 1 : 0) : b * m ** (b - 1); return kind === 'PWR' ? [v, dv * sg, m ? v * Math.log(m) : 0] : [sg * v, dv, m ? sg * v * Math.log(m) : 0]; }
  const v = a ** b; return [Number.isFinite(v) ? v : 0, a === 0 ? (b === 1 ? 1 : 0) : Number.isFinite(v) ? b * a ** (b - 1) : 0, a > 0 ? v * Math.log(a) : 0];
}
export function tableAt(x, T) {                       // piecewise linear, constant beyond the ends; [value, slope]
  const n = T.length / 2; if (x <= T[0]) return [T[1], 0]; if (x >= T[2 * n - 2]) return [T[2 * n - 1], 0];
  let k = 1; while (T[2 * k] < x) k++; const s = (T[2 * k + 1] - T[2 * k - 1]) / (T[2 * k] - T[2 * k - 2]); return [T[2 * k - 1] + s * (x - T[2 * k - 2]), s];
}

/* ---------- constants: parameters only ---------- */
/** scope: { get(name) → number | undefined, func(name) → { args, body } | undefined } */
export function evalConst(e, scope, line = 0) {
  const ev = x => evalConst(x, scope, line);
  switch (e.t) {
    case 'num': return e.v;
    case 'neg': return -ev(e.a);
    case 'not': return ev(e.a) ? 0 : 1;
    case 'id': { const v = scope.get(e.n); if (v !== undefined) return v; if (e.n === 'PI') return Math.PI; if (e.n === 'E') return Math.E; throw new SpiceError(`The parameter ${e.n} is not defined`, line); }
    case 'bin': { const a = ev(e.a), b = ev(e.b); switch (e.op) { case '+': return a + b; case '-': return a - b; case '*': return a * b; case '/': return a / b; case '^': return a ** b; case '<': return +(a < b); case '>': return +(a > b); case '<=': return +(a <= b); case '>=': return +(a >= b); case '==': return +(a === b); case '!=': return +(a !== b); case '&': return +(a && b ? 1 : 0); case '|': return +(a || b ? 1 : 0); } break; }
    case 'call': {
      const uf = scope.func && scope.func(e.f); if (uf) return evalConst(subst(uf, e.args, line), scope, line);
      const a = e.args.map(ev);
      if (F1[e.f] && a.length === 1) { if (e.f === 'SQRT' && a[0] < 0) return NaN; return F1[e.f](a[0])[0]; }
      switch (e.f) { case 'PWR': case 'PWRS': return power(a[0], a[1], e.f)[0]; case 'MIN': return Math.min(...a); case 'MAX': return Math.max(...a); case 'ATAN2': return Math.atan2(a[0], a[1]); case 'LIMIT': return Math.min(Math.max(a[0], Math.min(a[1], a[2])), Math.max(a[1], a[2])); case 'IF': return a[0] ? a[1] : a[2]; case 'TABLE': return tableAt(a[0], a.slice(1))[0]; }
      throw new SpiceError(`The function ${e.f} is not available here`, line);
    }
    case 'out': throw new SpiceError(`${e.f}(${e.args.join(',')}) cannot be used here: this value must be a number or parameters`, line);
  }
  throw new SpiceError('Cannot evaluate the expression', line);
}
/** a .FUNC body with its arguments replaced */
export function subst(uf, args, line = 0) {
  if (args.length !== uf.args.length) throw new SpiceError(`${uf.name} needs ${uf.args.length} argument${uf.args.length === 1 ? '' : 's'}`, line);
  const M = new Map(uf.args.map((a, k) => [a, args[k]]));
  const go = e => { if (e.t === 'id') return M.get(e.n) || e; if (e.t === 'bin') return { ...e, a: go(e.a), b: go(e.b) }; if (e.t === 'neg' || e.t === 'not') return { ...e, a: go(e.a) }; if (e.t === 'call') return { ...e, args: e.args.map(go) }; return e; };
  return go(uf.body);
}

/* ---------- behavioural sources: value and gradient ---------- */
/** Compile to { vars: [{f, args}], run(x, time) → value, grad: Float64Array }: x holds the controlling voltages and currents. */
export function compileAD(tree, scope, line = 0) {
  const vars = [], keyOf = new Map();
  (function scan(e) {
    if (e.t === 'out') { const k = `${e.f}(${e.args})`; if (!keyOf.has(k)) { keyOf.set(k, vars.length); vars.push({ f: e.f, args: e.args }); } return; }
    if (e.t === 'call') { const uf = scope.func && scope.func(e.f); if (uf) { scan(subst(uf, e.args, line)); return; } e.args.forEach(scan); }
    if (e.a) scan(e.a); if (e.b) scan(e.b);
  })(tree);
  const n = vars.length, env = { x: null, time: 0 };
  const isConst = e => { try { return { v: evalConst(e, scope, line) }; } catch { return null; } };
  // each node becomes a closure that fills its own { v, d }
  function build(e) {
    const o = { v: 0, d: new Float64Array(n) }, d = o.d;
    if (e.t !== 'id' || e.n !== 'TIME') { const c = isConst(e); if (c) { o.v = c.v; return () => o; } }
    const chain1 = (A, f) => () => { const a = A(), [v, g] = f(a.v); o.v = v; for (let k = 0; k < n; k++) d[k] = g * a.d[k]; return o; };
    const chain2 = (A, B, f) => () => { const a = A(), b = B(), [v, ga, gb] = f(a.v, b.v); o.v = v; for (let k = 0; k < n; k++) d[k] = ga * a.d[k] + gb * b.d[k]; return o; };
    switch (e.t) {
      case 'id': if (e.n === 'TIME') return () => { o.v = env.time; return o; }; throw new SpiceError(`The parameter ${e.n} is not defined`, line);
      case 'out': { const k = keyOf.get(`${e.f}(${e.args})`); d[k] = 1; return () => { o.v = env.x[k]; return o; }; }
      case 'neg': return chain1(build(e.a), x => [-x, -1]);
      case 'not': return chain1(build(e.a), x => [x ? 0 : 1, 0]);
      case 'bin': {
        const A = build(e.a), B = build(e.b);
        const f = { '+': (a, b) => [a + b, 1, 1], '-': (a, b) => [a - b, 1, -1], '*': (a, b) => [a * b, b, a], '/': (a, b) => { b = nz(b); return [a / b, 1 / b, -a / (b * b)]; }, '^': (a, b) => power(a, b), '<': (a, b) => [+(a < b), 0, 0], '>': (a, b) => [+(a > b), 0, 0], '<=': (a, b) => [+(a <= b), 0, 0], '>=': (a, b) => [+(a >= b), 0, 0], '==': (a, b) => [+(a === b), 0, 0], '!=': (a, b) => [+(a !== b), 0, 0], '&': (a, b) => [a && b ? 1 : 0, 0, 0], '|': (a, b) => [a || b ? 1 : 0, 0, 0] }[e.op];
        return chain2(A, B, f);
      }
      case 'call': {
        const uf = scope.func && scope.func(e.f); if (uf) return build(subst(uf, e.args, line));
        const A = e.args.map(build), need = k => { if (A.length < k) throw new SpiceError(`${e.f} needs ${k} arguments`, line); };
        if (F1[e.f]) { need(1); return chain1(A[0], F1[e.f]); }
        switch (e.f) {
          case 'PWR': case 'PWRS': need(2); return chain2(A[0], A[1], (a, b) => power(a, b, e.f));
          case 'ATAN2': need(2); return chain2(A[0], A[1], (a, b) => { const r = nz(a * a + b * b); return [Math.atan2(a, b), b / r, -a / r]; });
          case 'MIN': case 'MAX': need(2); { const sg = e.f === 'MIN' ? 1 : -1; return () => { let m = A[0](); for (let k = 1; k < A.length; k++) { const b = A[k](); if (sg * (b.v - m.v) < 0) m = b; } o.v = m.v; d.set(m.d); return o; }; }
          case 'LIMIT': need(3); return () => { const x = A[0](), a = A[1](), b = A[2](), lo = a.v <= b.v ? a : b, hi = lo === a ? b : a, m = x.v < lo.v ? lo : x.v > hi.v ? hi : x; o.v = m.v; d.set(m.d); return o; };
          case 'IF': need(3); return () => { const m = A[0]().v ? A[1]() : A[2](); o.v = m.v; d.set(m.d); return o; };
          case 'TABLE': { const T = e.args.slice(1).map(a => evalConst(a, scope, line)); if (T.length < 4 || T.length % 2) throw new SpiceError('TABLE needs pairs of points', line); return chain1(A[0], x => tableAt(x, T)); }
        }
        throw new SpiceError(`The function ${e.f} is not available in a source`, line);
      }
    }
    throw new SpiceError('Cannot compile the expression', line);
  }
  const root = build(tree);
  return { vars, grad: null, run(x, time) { env.x = x; env.time = time; const r = root(); this.grad = r.d; return r.v; } };
}
