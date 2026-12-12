// Matrix descriptors: what a stack register or storage register holds when it refers to a matrix.
// The matrices themselves live in S.M (see core/state.js); a descriptor only names one of them.
export class MatRef {
  constructor(name) { this.mat = name; }
  toString() { return 'MATRIX ' + this.mat; }
}
export const isMat = v => v instanceof MatRef;
/** Rebuild a saved value: "MATRIX A" → descriptor, anything else → Decimal. */
export const revive = (D, s) => typeof s === 'string' && s.startsWith('MATRIX ') ? new MatRef(s.slice(7)) : new D(s);
