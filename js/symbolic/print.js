// Printing: plain text that parses back to the same expression, and LaTeX for typeset display.
// Products with negative powers print as fractions; sums with negative terms print with minus signs.
import { num, mul, pow, isNum, coefOf, stripCoef, isNegTerm } from './expr.js';
import { Q, HALF } from './rational.js';
import { FN } from './functions.js';

const PREC = { add: 1, mul: 2, neg: 2, pow: 4, atom: 5 };
const third = new Q(1n, 3n);

/** Split a product into sign, numerator factors and denominator factors (with positive powers). */
function fraction(x) {
  const c = coefOf(x), fs = x.k === 'mul' ? x.a.filter(f => f.k !== 'num') : x.k === 'num' ? [] : [x];
  const top = [], bot = [];
  if (c.abs().n !== 1n) top.push(num(c.abs().n));
  if (c.d !== 1n) bot.push(num(c.d));
  for (const f of fs) {
    if (f.k === 'pow' && f.e.k === 'num' && f.e.q.sign < 0) bot.push(isNum(f.e, -1) ? f.b : pow(f.b, num(f.e.q.neg())));
    else top.push(f);
  }
  return { neg: c.sign < 0, top, bot };
}
/** Precedence of a printed node. */
function prec(x) {
  if (x.k === 'num') return x.q.sign < 0 ? PREC.neg : x.q.isInt() ? PREC.atom : PREC.mul;
  if (x.k === 'add') return PREC.add;
  if (x.k === 'mul') return isNegTerm(x) ? PREC.neg : PREC.mul;
  if (x.k === 'pow') {
    if (x.e.k === 'num' && (x.e.q.eq(HALF) || x.e.q.eq(third))) return PREC.atom;   // √x, ∛x
    if (x.e.k === 'num' && x.e.q.sign < 0) return PREC.mul;                         // 1/x
    return PREC.pow;
  }
  return PREC.atom;
}

/** Terms in print order: a sum that would start with a minus sign is printed lowest power first if that
 *  starts positive (1 − x², not −x² + 1), otherwise from its first positive term. */
function lead(ts) {
  if (!isNegTerm(ts[0])) return ts;
  if (!isNegTerm(ts[ts.length - 1])) return [...ts].reverse();         // lowest power first: 1 − 3x + 3x²/2 − x³/6
  const i = ts.findIndex(t => !isNegTerm(t));
  return i < 0 ? ts : [ts[i], ...ts.slice(0, i), ...ts.slice(i + 1)];
}

/* ---------- plain text ---------- */
export function toText(x) {
  const wrap = (y, p) => (prec(y) < p ? `(${toText(y)})` : toText(y));
  switch (x.k) {
    case 'num': return x.q.toString();
    case 'sym': return x.name;
    case 'fn': return `${x.f}(${x.a.map(toText).join(', ')})`;
    case 'add': return lead(x.a).map((t, i) => {
      if (i === 0) return toText(t);
      return isNegTerm(t) ? ' - ' + wrap(negated(t), PREC.mul) : ' + ' + wrap(t, PREC.mul);
    }).join('');
    case 'pow': {
      if (x.e.k === 'num' && x.e.q.eq(HALF)) return `sqrt(${toText(x.b)})`;
      if (x.e.k === 'num' && x.e.q.eq(third)) return `cbrt(${toText(x.b)})`;
      if (x.e.k === 'num' && x.e.q.sign < 0) return textFrac(mul(x));
      const e = x.e, es = (e.k === 'num' && e.q.isInt() && e.q.sign >= 0) || e.k === 'sym' ? toText(e) : `(${toText(e)})`;
      return `${wrap(x.b, PREC.atom)}^${es}`;
    }
    case 'mul': return textFrac(x);
  }
}
function textFrac(x) {
  const { neg, top, bot } = fraction(x);
  const join = fs => fs.map(f => (prec(f) <= PREC.mul ? `(${toText(f)})` : toText(f))).join('*');
  let s = top.length ? join(top) : '1';
  if (bot.length) s += '/' + (bot.length === 1 ? join(bot) : `(${join(bot)})`);
  return (neg ? '-' : '') + s;
}
/** The term with its sign flipped (for printing a − b). */
function negated(t) {
  const c = coefOf(t).neg(), r = stripCoef(t);
  if (t.k === 'num') return num(c);
  if (c.isOne()) return r;
  return r.k === 'mul' ? mul(num(c), ...r.a) : mul(num(c), r);
}

/* ---------- LaTeX ---------- */
const SYM = { pi: '\\pi', e: 'e' };
const texName = s => (s.length === 1 ? s : /^(alpha|beta|gamma|delta|epsilon|theta|lambda|mu|nu|xi|rho|sigma|tau|phi|chi|psi|omega)$/i.test(s) ? '\\' + s : /^([A-Za-z]+)(\d+)$/.test(s) ? s.replace(/^([A-Za-z]+)(\d+)$/, '$1_{$2}') : `\\mathit{${s}}`);
const paren = s => `\\left(${s}\\right)`;
export function toTeX(x) {
  const wrap = (y, p) => (prec(y) < p ? paren(toTeX(y)) : toTeX(y));
  switch (x.k) {
    case 'num': return x.q.isInt() ? x.q.toString() : `${x.q.sign < 0 ? '-' : ''}\\frac{${x.q.abs().n}}{${x.q.d}}`;
    case 'sym': return SYM[x.name] || texName(x.name);
    case 'fn': {
      const F = FN[x.f], a = x.a.map(toTeX);
      if (x.f === 'abs') return `\\left|${a[0]}\\right|`;
      if (F && F.sub) return `${F.tex}_{${a[0]}}${paren(a[1])}`;
      return `${F ? F.tex : `\\operatorname{${x.f}}`}${paren(a.join(', '))}`;
    }
    case 'add': return lead(x.a).map((t, i) => {
      if (i === 0) return toTeX(t);
      return isNegTerm(t) ? ' - ' + wrap(negated(t), PREC.mul) : ' + ' + wrap(t, PREC.mul);
    }).join('');
    case 'pow': {
      if (x.e.k === 'num' && x.e.q.eq(HALF)) return `\\sqrt{${toTeX(x.b)}}`;
      if (x.e.k === 'num' && x.e.q.eq(third)) return `\\sqrt[3]{${toTeX(x.b)}}`;
      if (x.e.k === 'num' && x.e.q.sign < 0) return texFrac(mul(x));
      const b = x.b.k === 'fn' ? paren(toTeX(x.b)) : wrap(x.b, PREC.atom);
      const e = x.e.k === 'num' && !x.e.q.isInt() ? `${x.e.q.n}/${x.e.q.d}` : toTeX(x.e);
      return `{${b}}^{${e}}`;
    }
    case 'mul': return texFrac(x);
  }
}
function texFrac(x) {
  const { neg, top, bot } = fraction(x);
  const join = fs => fs.map((f, i) => {
    const s = prec(f) <= PREC.mul && (fs.length > 1 || f.k !== 'add' || !bot.length) ? paren(toTeX(f)) : toTeX(f);
    return i && /^\d/.test(s) ? '\\cdot ' + s : s;
  }).join('\\,');
  const t = top.length ? join(top) : '1';
  return (neg ? '-' : '') + (bot.length ? `\\frac{${t}}{${join(bot)}}` : t);
}
