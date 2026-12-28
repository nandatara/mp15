// The extension keypad: tabs of extra keys beside the 15C keyboard.
// A pad key is an ordinary instruction with op 'p:<tab>.<key>', so it can be used from the keyboard
// and recorded in programs. In program mode it shows as two codes: the tab's code and the key's number.
import { STATS } from './stats.js';
import { FINANCE } from './finance.js';
import { SPECIAL } from './special.js';
import { NUMERICS } from './numerics.js';
import { INTERP } from './interp.js';
import { LINALG } from './linalg.js';
import { ROOTS } from './roots.js';
import { NUMTHEORY } from './numtheory.js';
import { SERIES } from './series.js';

/** Tabs in order. A tab with `soon` is a placeholder for a later phase. */
export const PADS = [
  STATS,
  FINANCE,
  SPECIAL,
  NUMERICS,
  INTERP,
  LINALG,
  ROOTS,
  NUMTHEORY,
  SERIES,
  { id: 'sym', code: 57, title: 'Symbolic', ui: 'symbolic' },   // text entry, drawn by js/ui/symbolic-ui.js
  { id: 'graph', code: 60, title: 'Graph', ui: 'graph' },        // drawn by js/ui/graph-ui.js
  { id: 'lib', code: 61, title: 'Library', ui: 'library' },      // drawn by js/ui/library-ui.js
  { id: 'apl', code: 63, title: 'APL', ui: 'apl' },              // drawn by js/ui/apl-ui.js
  { id: 'skt', code: 64, title: 'संस्कृतम्', ui: 'sanskrit' },      // drawn by js/ui/sanskrit-ui.js
  { id: 'dict', code: 67, title: 'Dictionary', ui: 'dict' },      // drawn by js/ui/dict-ui.js
  { id: 'gita', code: 68, title: 'गीता', ui: 'gita' },            // drawn by js/ui/gita-ui.js
  { id: 'mat', code: 65, title: 'MATLAB', ui: 'matlab' },        // drawn by js/ui/matlab-ui.js
  { id: 'spice', code: 69, title: 'SPICE', ui: 'spice' },        // drawn by js/ui/spice-ui.js
  { id: 'book', code: 66, title: 'Handbooks', ui: 'handbooks' },  // drawn by js/ui/handbook-ui.js
];

/** Every pad key by op: { label, hint, code: [tabCode, number], op } */
export const PADKEYS = {};
for (const pad of PADS) {
  if (!pad.groups) continue;
  let n = 0;
  for (const g of pad.groups) for (const k of g.keys) {
    n++;
    PADKEYS[`p:${pad.id}.${k.id}`] = { label: k.label, hint: k.hint, code: [pad.code, n], op: k.op, arg: k.arg };
  }
}
/** Pad instructions for the operation table. */
export const padOps = () => Object.fromEntries(Object.entries(PADKEYS).map(([op, k]) => [op, k.op]));
