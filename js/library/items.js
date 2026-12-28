// "My items": named snapshots of the user's own work, kept in the browser (localStorage) and
// exportable as a JSON file. Numbers are stored as exact decimal strings, so nothing is lost.
import { D } from '../core/precision.js';
import { S, MATS, NREG } from '../core/state.js';
import { E } from '../core/precision.js';

export const KINDS = {
  prog: 'Program memory',
  A: 'Matrix A', B: 'Matrix B', C: 'Matrix C', D: 'Matrix D', E: 'Matrix E',
  data: 'Σ+ data',
  regs: 'Registers R0–R9, R.0–R.9, I',
  x: 'The number in X',
  expr: 'An expression (text)',
};
/** Snapshot of part of the machine as plain JSON. */
export function capture(kind, text) {
  if (kind === 'prog') return { prog: S.prog.map(({ op, a, keys }) => ({ op, a, keys })), symDefs: { ...(S.symDefs || {}) } };
  if (MATS.includes(kind)) { const m = S.M[kind]; if (!m.r) throw E(11); return { r: m.r, c: m.c, v: m.v.map(String), cx: m.cx }; }
  if (kind === 'data') { if (!S.data.length) throw E(2); return { data: S.data.map(([x, y]) => [String(x), String(y)]) }; }
  if (kind === 'regs') return { R: S.R.map(String) };
  if (kind === 'x') { if (typeof S.x.toFixed !== 'function') throw E(1); return { x: String(S.x), xi: String(S.xi) }; }
  if (kind === 'expr') { if (!text || !text.trim()) throw E(0); return { text: text.trim() }; }
  throw E(0);
}
/** Put a snapshot back. For matrices, `into` may name another matrix (A–E). Returns a short description. */
export function restore(item, into) {
  const { kind, body } = item;
  if (kind === 'prog') { S.prog = body.prog.map(i => ({ ...i })); S.symDefs = { ...body.symDefs }; S.pc = 0; return `${S.prog.length} program lines`; }
  if (MATS.includes(kind)) { const name = into || kind; S.M[name] = { r: body.r, c: body.c, v: body.v.map(v => new D(v)), cx: !!body.cx }; return `matrix ${name}, ${body.r} × ${body.c}`; }
  if (kind === 'data') { S.data = body.data.map(([x, y]) => [new D(x), new D(y)]); return `${S.data.length} data points`; }
  if (kind === 'regs') { S.R = body.R.map(v => new D(v)); while (S.R.length < NREG) S.R.push(new D(0)); return 'registers'; }
  if (kind === 'x') return 'value';                                    // the page pushes it onto the stack
  if (kind === 'expr') return 'expression';
  throw E(0);
}

const KEY = 'mp15-library';
export const loadItems = () => { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch (e) { return []; } };
export const saveItems = items => { try { localStorage.setItem(KEY, JSON.stringify(items)); return true; } catch (e) { return false; } };
/** Check an imported file: an array of { name, kind, body }. */
export function validImport(json) {
  if (!Array.isArray(json)) return false;
  return json.every(it => it && typeof it.name === 'string' && KINDS[it.kind] && it.body && typeof it.body === 'object');
}
