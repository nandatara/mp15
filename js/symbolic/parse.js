// Parser: text → expression tree (not yet simplified).
//   x^2*sin(x)/(1+x)    2x + 3y    (x+1)(x-1)    exp(-x^2)    sqrt(2)    sin[x]    x²    π
// Precedence: ^ (right-assoc) > unary minus > implicit and explicit × ÷ > + −, so -x^2 = −(x²).
// Functions need brackets; a name that isn't a function followed by ( means multiplication.
// % stands for the previous result. Decimal numbers are exact: 0.25 = 1/4.
import { num, sym, add, mul, pow, fn, neg, div } from './expr.js';
import { Q, SymError } from './rational.js';
import { FN, ALIAS } from './functions.js';

const SUPER = { '²': '^2', '³': '^3', '⁴': '^4', '⁻¹': '^(-1)' };
const CHARS = { '−': '-', '×': '*', '·': '*', '÷': '/', 'π': ' pi ', '√': ' sqrt ', '∛': ' cbrt ' };

function tokenize(s) {
  for (const [a, b] of Object.entries(SUPER)) s = s.split(a).join(b);
  for (const [a, b] of Object.entries(CHARS)) s = s.split(a).join(b);
  s = s.replace(/\*\*/g, '^');
  s = s.trim();
  const out = [];
  const re = /\s*(?:(\d+\.?\d*(?:[eE][+-]?\d+)?|\.\d+(?:[eE][+-]?\d+)?)|([A-Za-z_][A-Za-z0-9_]*)|(\S))/y;
  let m;
  while (re.lastIndex < s.length) {
    const pos = re.lastIndex;
    if (!(m = re.exec(s))) break;
    if (m[1] !== undefined) out.push({ t: 'num', v: m[1], pos });
    else if (m[2] !== undefined) out.push({ t: 'id', v: m[2], pos });
    else if (m[3] !== undefined) {
      if (!'+-*/^(),[]%!'.includes(m[3])) throw new SymError(`Unexpected character “${m[3]}”.`, pos);
      out.push({ t: m[3], pos });
    }
  }
  out.push({ t: 'end', pos: s.length });
  return out;
}

/** Parse text. last = the previous result, for %. */
export function parse(text, last = null) {
  if (!text || !text.trim()) throw new SymError('Type an expression.');
  const tk = tokenize(text); let i = 0;
  const peek = () => tk[i], next = () => tk[i++];
  const expect = t => { if (peek().t !== t) throw new SymError(`Expected “${t}”.`, peek().pos); return next(); };
  const startsPrimary = t => t.t === 'num' || t.t === 'id' || t.t === '(' || t.t === '%';

  function expr() {
    let x = term();
    while (peek().t === '+' || peek().t === '-') { const o = next().t, y = term(); x = add(x, o === '-' ? neg(y) : y); }
    return x;
  }
  function term() {
    let x = unary();
    for (;;) {
      const t = peek();
      if (t.t === '*') { next(); x = mul(x, unary()); }
      else if (t.t === '/') { next(); x = div(x, unary()); }
      else if (startsPrimary(t)) x = mul(x, power());          // implicit multiplication: 2x, (x+1)(x-1)
      else return x;
    }
  }
  function unary() {
    if (peek().t === '-') { next(); return neg(unary()); }
    if (peek().t === '+') { next(); return unary(); }
    return power();
  }
  function power() {
    let b = postfix();
    if (peek().t === '^') { next(); return pow(b, unary()); }
    return b;
  }
  function postfix() {
    let x = primary();
    while (peek().t === '!') { next(); x = fn('gamma', add(x, num(1))); }   // n! = Γ(n+1)
    return x;
  }
  function args() {
    const open = next().t, close = open === '(' ? ')' : ']', a = [expr()];
    while (peek().t === ',') { next(); a.push(expr()); }
    expect(close);
    return a;
  }
  function primary() {
    const t = next();
    if (t.t === 'num') return num(Q.from(t.v));
    if (t.t === '%') { if (!last) throw new SymError('There is no previous result for %.', t.pos); return last; }
    if (t.t === '(') { const x = expr(); expect(')'); return x; }
    if (t.t === 'id') {
      const lower = t.v.toLowerCase(), f = ALIAS[lower] || lower;
      const call = peek().t === '(' || peek().t === '[';
      if (call && ['exp', 'sqrt', 'cbrt'].includes(f)) {
        const a = args(); if (a.length !== 1) throw new SymError(`${t.v} takes one argument.`, t.pos);
        return f === 'exp' ? pow(sym('e'), a[0]) : pow(a[0], f === 'sqrt' ? num(Q.from('0.5')) : num(new Q(1n, 3n)));
      }
      if (call && FN[f]) {
        const a = args();
        if (a.length !== FN[f].n) throw new SymError(`${t.v} takes ${FN[f].n} argument${FN[f].n > 1 ? 's' : ''}.`, t.pos);
        return fn(f, ...a);
      }
      if (lower === 'pi') return sym('pi');
      if (t.v === 'e' || t.v === 'E') return sym('e');
      if (t.v === 'i' || t.v === 'I') return sym('i');
      if (peek().t === '[') throw new SymError(`Unknown function “${t.v}”.`, t.pos);
      return sym(t.v);
    }
    if (t.t === 'end') throw new SymError('The expression ends too soon.', t.pos);
    throw new SymError(`Unexpected “${t.t}”.`, t.pos);
  }

  const x = expr();
  if (peek().t !== 'end') throw new SymError(`Unexpected “${peek().v || peek().t}”.`, peek().pos);
  return x;
}
