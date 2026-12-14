// Tokenizer for MP-15 APL. Produces a flat token list for one line (statements split on ⋄ later).
// Token types: num, str, name (possibly dotted: a.b.c), sys (⎕NAME, ⎕, ⍞), fn (primitive function),
// op1 (monadic operator), op2 (dyadic operator), member (.name after a value), and punctuation:
// ( ) [ ] { } ← → ⋄ : :: ; ⍺ ⍵ ⍺⍺ ⍵⍵ ∇ ∇∇ # ##
import { err } from './array.js';

export const FNS = '+-−×÷*⍟|⌈⌊!○~?∧∨⍲⍱<≤=≥>≠⍴,⍪⌽⊖⍉↑↓⊂⊃⊆∊⍳⍸⌷⊣⊢≡≢⍋⍒∪∩⍷⊥⊤⌹⍕⍎';
export const OP1 = '¨⍨/⌿\\⍀⌸&';
export const OP2 = '∘.⍣⍤@⍥⍠⌺';
const NAME0 = /[A-Za-z_∆⍙À-ÖØ-öø-ÿ]/, NAMEC = /[A-Za-z_∆⍙0-9¯À-ÖØ-öø-ÿ]/;

export function tokenize(src) {
  const t = [], s = [...src];
  let i = 0;
  const peek = (k = 0) => s[i + k];
  const valueEnd = () => { const p = t[t.length - 1]; return p && (p.t === 'name' || p.t === ')' || p.t === '⍺' || p.t === '⍵' || p.t === '#' || p.t === '##' || p.t === 'sys' || p.t === 'member'); };
  while (i < s.length) {
    const c = s[i];
    if (c === ' ' || c === '\t' || c === '\r') { i++; continue; }
    if (c === '⍝') { while (i < s.length && s[i] !== '\n') i++; continue; }
    if (c === "'") {                                   // string with '' for a quote
      let j = i + 1, out = '';
      for (;;) {
        if (j >= s.length) err(2, 'SYNTAX ERROR: unpaired quote');
        if (s[j] === "'") { if (s[j + 1] === "'") { out += "'"; j += 2; continue; } break; }
        out += s[j]; j++;
      }
      t.push({ t: 'str', v: out }); i = j + 1; continue;
    }
    // numbers: ¯1.5E¯3, .5, 1E10, 2J3 (complex not supported: J is an error later)
    if (/[0-9¯]/.test(c) || (c === '.' && /[0-9]/.test(peek(1) || '') && !valueEnd())) {
      let j = i, txt = '';
      while (j < s.length && /[0-9¯.EeJj]/.test(s[j])) {
        if ((s[j] === 'E' || s[j] === 'e' || s[j] === 'J' || s[j] === 'j') && !/[0-9¯]/.test(s[j + 1] || '')) break;
        txt += s[j]; j++;
      }
      const v = parseNum(txt); t.push({ t: 'num', v }); i = j; continue;
    }
    if (c === '⎕' || c === '⍞') {
      let j = i + 1, name = c;
      if (c === '⎕') while (j < s.length && /[A-Za-z]/.test(s[j])) name += s[j++];
      t.push({ t: 'sys', v: name.toUpperCase() === name ? name : '⎕' + name.slice(1).toUpperCase() }); i = j; continue;
    }
    if (NAME0.test(c)) {
      let j = i, name = '';
      while (j < s.length && NAMEC.test(s[j])) name += s[j++];
      // dotted path a.b.c (but not a.5, nor an inner product like f.g when g is a primitive)
      while (s[j] === '.' && s[j + 1] && (NAME0.test(s[j + 1]) || s[j + 1] === '⎕')) {
        j++; let part = '';
        if (s[j] === '⎕') { part = '⎕'; j++; while (j < s.length && /[A-Za-z]/.test(s[j])) part += s[j++]; part = part.toUpperCase(); }
        else while (j < s.length && NAMEC.test(s[j])) part += s[j++];
        name += '.' + part;
      }
      t.push({ t: 'name', v: name }); i = j; continue;
    }
    if (c === '.' && valueEnd() && s[i + 1] === '(') { t.push({ t: 'memberParen' }); i++; continue; }
    if (c === '.' && valueEnd() && s[i + 1] === '⍎') { t.push({ t: 'member', v: '⍎' }); i += 2; continue; }
    if (c === '.' && valueEnd() && s[i + 1] && (NAME0.test(s[i + 1]) || s[i + 1] === '⎕')) {
      let j = i + 1, part = '';
      if (s[j] === '⎕') { part = '⎕'; j++; while (j < s.length && /[A-Za-z]/.test(s[j])) part += s[j++]; part = part.toUpperCase(); }
      else while (j < s.length && NAMEC.test(s[j])) part += s[j++];
      t.push({ t: 'member', v: part }); i = j; continue;
    }
    if (c === '⍬') { t.push({ t: 'zilde' }); i++; continue; }
    if (c === '⍺' && peek(1) === '⍺') { t.push({ t: '⍺⍺' }); i += 2; continue; }
    if (c === '⍵' && peek(1) === '⍵') { t.push({ t: '⍵⍵' }); i += 2; continue; }
    if (c === '∇' && peek(1) === '∇') { t.push({ t: '∇∇' }); i += 2; continue; }
    if (c === '#' && peek(1) === '#') { t.push({ t: '##' }); i += 2; continue; }
    if (c === ':' && peek(1) === ':') { t.push({ t: '::' }); i += 2; continue; }
    if ('()[]{}←→⋄:;⍺⍵∇#'.includes(c)) { t.push({ t: c }); i++; continue; }
    if (c === '\n') { t.push({ t: '⋄', nl: true }); i++; continue; }
    if (FNS.includes(c)) { t.push({ t: 'fn', v: c === '-' ? '−' : c }); i++; continue; }
    if (OP1.includes(c)) { t.push({ t: 'op1', v: c }); i++; continue; }
    if (OP2.includes(c)) { t.push({ t: 'op2', v: c }); i++; continue; }
    err(2, `SYNTAX ERROR: unknown symbol ${c}`);
  }
  return t;
}

function parseNum(txt) {
  if (/[Jj]/.test(txt)) err(16, 'NONCE ERROR: complex numbers are not supported in APL yet');
  const v = Number(txt.replace(/¯/g, '-'));
  if (!Number.isFinite(v) && !/^¯?[0-9.]+[Ee]¯?[0-9]+$/.test(txt)) err(2, `SYNTAX ERROR: bad number ${txt}`);
  return v;
}

/** Split tokens on ⋄ at bracket depth 0 (diamonds inside {…} belong to the dfn) */
export function splitStatements(tokens) {
  const out = []; let cur = [], depth = 0;
  for (const tk of tokens) {
    if (tk.t === '{' || tk.t === '(' || tk.t === '[') depth++;
    else if (tk.t === '}' || tk.t === ')' || tk.t === ']') depth--;
    if (tk.t === '⋄' && depth === 0) { out.push(cur); cur = []; continue; }
    cur.push(tk);
  }
  out.push(cur);
  return out;
}
