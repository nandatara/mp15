// How instructions look: 15C-style key codes (row, column) and readable mnemonics.
import { KEYS, KM } from '../keys.js';
import { PADKEYS } from '../pad/index.js';

/** Key code: row digit + column digit (column 10 → 0); digit keys show as the digit. */
export const CODE = {};
KEYS.forEach(([id], i) => { if (i < 30) CODE[id] = (Math.floor(i / 10) + 1) * 10 + ((i % 10) + 1) % 10; });
Object.assign(CODE, { f: 42, g: 43, h: 41, sto: 44, rcl: 45, dot: 48, sig: 49, add: 40 });
for (let d = 0; d <= 9; d++) CODE[String(d)] = d;

/** Codes for an instruction's keys, each two characters wide: ['42','21','11'] */
export const keyCodes = ins => ins.keys.flatMap(k => PADKEYS[k] ? PADKEYS[k].code.map(c => String(c).padStart(2, '0')) : [String(CODE[k]).padStart(2, ' ')]);

const label = op => { if (PADKEYS[op]) return PADKEYS[op].label; const [layer, id] = op.split(':'); return layer ? KM[id][layer] : KM[id].main; };
const AR = { add: '+', sub: '−', mul: '×', div: '÷' };
export const regName = r => typeof r === 'number' ? (r < 10 ? String(r) : '.' + (r - 10)) : ({ sig: 'Σ+', ran: 'RAN#' }[r] || r);

/** Readable form: "LBL A", "STO + .3", "FIX 2", "HYP SIN", "GTO CHS 012". */
export function mnemonic(ins) {
  const a = ins.a || {};
  if (ins.op === ':dot') return '.';
  if (a.fn) return `${ins.op === 'f:gto' ? 'HYP' : 'HYP⁻¹'} ${a.fn.toUpperCase()}`;
  let s = label(ins.op);
  if (a.n !== undefined) s += ' ' + a.n;
  if (a.ar) s += ' ' + AR[a.ar];
  if (a.reg !== undefined) s += ' ' + regName(a.reg);
  if (a.mat !== undefined) s += (a.whole ? ' MATRIX' : a.dim ? ' DIM' : a.g ? ' g' : '') + ' ' + a.mat;
  if (a.lab !== undefined) s += ' ' + a.lab;
  if (a.line !== undefined) s += ' CHS ' + String(a.line).padStart(3, '0');
  return s;
}
