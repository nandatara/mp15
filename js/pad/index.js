// The extension keypad: tabs of extra keys beside the 15C keyboard.
// A pad key is an ordinary instruction with op 'p:<tab>.<key>', so it can be used from the keyboard
// and recorded in programs. In program mode it shows as two codes: the tab's code and the key's number.
import { STATS } from './stats.js';

/** Tabs in order. A tab with `soon` is a placeholder for a later phase. */
export const PADS = [
  STATS,
  { id: 'fin', title: 'Finance', soon: 'Phase 2b: time value of money, NPV, IRR, amortization, bonds, dates' },
  { id: 'spec', title: 'Special functions', soon: 'Phase 3: Abramowitz & Stegun functions' },
  { id: 'num', title: 'Numerical analysis', soon: 'Phase 4: roots, interpolation, quadrature, ODEs, linear algebra' },
];

/** Every pad key by op: { label, hint, code: [tabCode, number], op } */
export const PADKEYS = {};
for (const pad of PADS) {
  if (!pad.groups) continue;
  let n = 0;
  for (const g of pad.groups) for (const k of g.keys) {
    n++;
    PADKEYS[`p:${pad.id}.${k.id}`] = { label: k.label, hint: k.hint, code: [pad.code, n], op: k.op };
  }
}
/** Pad instructions for the operation table. */
export const padOps = () => Object.fromEntries(Object.entries(PADKEYS).map(([op, k]) => [op, k.op]));
