// Instruction assembler: turns keystrokes into complete instructions.
// A key whose op is listed in ARGSPEC opens a pending instruction, and later keys fill its argument.
// The same instructions are executed from the keyboard or stored as program steps.

/** Which argument each prefix op takes. */
export const ARGSPEC = {
  'f:7': 'digit', 'f:8': 'digit', 'f:9': 'digit',          // FIX / SCI / ENG n
  ':sto': 'reg', ':rcl': 'reg',                             // STO/RCL [+−×÷] [.]n | I | (i)
  'f:4': 'regs', 'f:5': 'regs', 'f:6': 'regs',              // x⇄, DSE, ISG register
  'f:sst': 'label',                                         // LBL
  ':gto': 'gto', ':gsb': 'labI',                            // GTO label | I | CHS nnn ; GSB label | I
  'f:div': 'label', 'f:mul': 'label',                       // SOLVE, ∫
  'f:gto': 'trig', 'g:gto': 'trig',                         // HYP, HYP⁻¹
  'g:sub': 'digit', 'g:4': 'digit', 'g:5': 'digit', 'g:6': 'digit', // TEST n, SF, CF, F?
  'f:sin': 'mat', 'f:eex': 'mat',                           // DIM A–E, RESULT A–E
  'f:chs': 'digit',                                         // MATRIX 0–9
};

export const ROW1 = ['sqrt', 'exp', 'tenx', 'yx', 'inv'];   // keys that act as A–E after a label prefix
const ARITH = ['add', 'sub', 'mul', 'div'];

/**
 * Feed one key into pending instruction p ({ op, spec, a }).
 * Returns 'more' (needs more keys), 'done' (p.a complete) or 'bad' (key doesn't fit; cancel).
 */
export function feed(p, layer, id) {
  const a = p.a, dig = !layer && /^\d$/.test(id), plain = !layer;
  switch (p.spec) {
    case 'digit':
      if (dig) { a.n = +id; return 'done'; }
      return 'bad';
    case 'trig':
      if (plain && ['sin', 'cos', 'tan'].includes(id)) { a.fn = id; return 'done'; }
      return 'bad';
    case 'mat':
      if ((layer === '' || layer === 'f') && ROW1.includes(id)) { a.mat = 'ABCDE'[ROW1.indexOf(id)]; return 'done'; }
      return 'bad';
    case 'reg': case 'regs':
      if (p.spec === 'reg') {
        // matrices: STO/RCL A (element R0,R1) · g A (element Y,X) · MATRIX A (whole matrix) · RCL DIM A
        const m = ROW1.indexOf(id);
        if (m >= 0 && !a.dot && (plain || layer === 'g') && !a.whole && !a.dim) { a.mat = 'ABCDE'[m]; if (layer === 'g') a.g = true; return 'done'; }
        if (m >= 0 && plain && (a.whole || a.dim)) { a.mat = 'ABCDE'[m]; return 'done'; }
        if (plain && id === 'chs' && !a.ar && !a.dot && !a.whole && !a.dim) { a.whole = true; return 'more'; }
        if (p.op === ':rcl' && plain && id === 'sin' && !a.ar && !a.dot && !a.whole && !a.dim) { a.dim = true; return 'more'; }
        if (a.whole || a.dim) return 'bad';
      }
      if (p.spec === 'reg' && plain && ARITH.includes(id) && !a.ar && !a.dot) { a.ar = id; return 'more'; }
      if (plain && id === 'dot' && !a.dot) { a.dot = true; return 'more'; }
      if (dig) { a.reg = (a.dot ? 10 : 0) + (+id); return 'done'; }
      if (plain && !a.dot && id === 'tan') { a.reg = 'I'; return 'done'; }
      if (plain && !a.dot && id === 'cos') { a.reg = '(i)'; return 'done'; }
      if (p.op === ':rcl' && plain && id === 'sig' && !a.ar && !a.dot) { a.reg = 'sig'; return 'done'; }
      if (p.op === ':sto' && layer === 'f' && id === 'enter' && !a.ar && !a.dot) { a.reg = 'ran'; return 'done'; }
      return 'bad';
    case 'gto':
      if (a.line !== undefined) {                 // GTO CHS nnn
        if (dig) { a.line = a.line * 10 + (+id); return ++a.nd === 3 ? 'done' : 'more'; }
        return 'bad';
      }
      if (plain && id === 'chs' && !a.dot) { a.line = 0; a.nd = 0; return 'more'; }
      // falls through
    case 'labI':
      if (plain && !a.dot && id === 'tan') { a.lab = 'I'; return 'done'; }
      // falls through
    case 'label':
      if ((layer === '' || layer === 'f') && ROW1.includes(id) && !a.dot) { a.lab = 'ABCDE'[ROW1.indexOf(id)]; return 'done'; }
      if (plain && id === 'dot' && !a.dot) { a.dot = true; return 'more'; }
      if (dig) { a.lab = (a.dot ? '.' : '') + id; return 'done'; }
      return 'bad';
  }
  return 'bad';
}
