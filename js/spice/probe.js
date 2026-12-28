// Reading what PSpice (or another SPICE) writes:
//   • Probe's exported or copied traces: a header line (Time  V(out)  I(R1)) and rows, separated by tabs, commas or spaces
//   • CSDF text files (.CSD), written by  .PROBE/CSDF
//   • the .PRINT tables of an output file (.OUT)
// Binary .DAT files are private to PSpice; export the traces from Probe instead.
import { SpiceError, parseNum } from './expr.js';
import { Run } from './trace.js';

const num = s => { const t = s.trim(); if (!t) return NaN; const v = Number(t); return Number.isNaN(v) ? parseNum(t) : v; };
function build(headers, rows, type) {
  const xn = headers[0], kind = type || (/^time/i.test(xn) ? 'tran' : /^freq/i.test(xn) ? 'acdata' : 'dc');
  const r = new Run(kind, kind === 'tran' ? 'Time' : kind === 'acdata' ? 'Frequency' : xn, kind === 'tran' ? 's' : kind === 'acdata' ? 'Hz' : 'V', null, ''); r.x = rows.map(q => q[0]); r.imported = true;
  headers.slice(1).forEach((h, k) => { let n = h, j = 2; while (r.col.has(n)) n = `${h}@${j++}`; r.col.set(n, Float64Array.from(rows, q => (q[k + 1] === undefined ? NaN : q[k + 1]))); });
  return r;
}
/** split a header: by tab or comma when present, else by spaces outside parentheses */
function header(line) {
  const q = line.trim();
  if (q.includes('\t')) return q.split('\t').map(s => s.trim().replace(/^"|"$/g, '')).filter(Boolean);
  const out = []; let d = 0, w = '', quoted = false, comma = false; for (let i = 0, e = 0; i < q.length; i++) { if (q[i] === '"') e ^= 1; else if (!e) { if (q[i] === '(') d++; if (q[i] === ')') d--; if (q[i] === ',' && !d) comma = true; } }
  d = 0; for (const c of q) { if (c === '"') { quoted = !quoted; continue; } if (!quoted) { if (c === '(') d++; if (c === ')') d--; if (!d && (comma ? c === ',' : /\s/.test(c))) { if (w.trim() || comma) out.push(w.trim()); w = ''; continue; } } w += c; } if (w.trim()) out.push(w.trim());
  return out;
}
function csdf(text) {
  const runs = []; let names = [], cur = null, rows = [], xn = 'Time', cx = false, expect = false; const flush = () => { if (rows.length) { const type = /freq/i.test(xn) ? 'ac' : /time/i.test(xn) ? 'tran' : 'dc'; const r = new Run(type, type === 'ac' ? 'Frequency' : type === 'tran' ? 'Time' : xn, type === 'ac' ? 'Hz' : type === 'tran' ? 's' : '', null, ''); r.imported = true; r.x = rows.map(q => q.x); names.forEach((n, k) => { r.col.set(n, Float64Array.from(rows, q => (q.v[k] ? q.v[k][0] : NaN))); if (r.imag) r.imag.set(n, Float64Array.from(rows, q => (q.v[k] ? q.v[k][1] || 0 : NaN))); }); runs.push(r); } rows = []; };
  for (const line of text.split(/\r?\n/)) {
    if (/^#H/.test(line)) { flush(); names = []; cur = 'H'; continue; } if (/^#N/.test(line)) { cur = 'N'; const m = line.slice(2); m.replace(/'([^']*)'/g, (_, n) => { names.push(n); return ''; }); continue; } if (/^#;/.test(line)) { flush(); cur = null; continue; }
    if (/^#C/.test(line)) { cur = 'C'; const p = line.slice(2).trim().split(/\s+/); rows.push({ x: num(p[0]), v: [] }); expect = true; const more = p.slice(2).join(' '); if (more) data(more); continue; }
    if (cur === 'H') { const s = /SWEEPVAR='([^']*)'/i.exec(line); if (s) xn = s[1]; if (/COMPLEXVALUES='YES'/i.test(line)) cx = true; } else if (cur === 'N') line.replace(/'([^']*)'/g, (_, n) => { names.push(n); return ''; }); else if (cur === 'C' && expect) data(line);
  }
  function data(s) { const row = rows[rows.length - 1]; s.replace(/([-+.\dEe]+)(?:\s*\/\s*([-+.\dEe]+))?\s*:\s*(\d+)/g, (_, a, b, k) => { row.v[+k - 1] = [Number(a), b === undefined ? 0 : Number(b)]; return ''; }); }
  flush(); void cx; if (!runs.length) throw new SpiceError('This CSDF file has no data'); return runs;
}
function outTables(text) {
  const L = text.split(/\r?\n/), runs = [];
  for (let i = 0; i < L.length; i++) {
    const m = /^\s*(TIME|FREQ|V_\S+|I_\S+|[A-Z]\w*)\s+((?:[VI][A-Z]*\(|[A-Z]+\().*)$/i.exec(L[i]); if (!m) continue; let j = i + 1; while (j < L.length && !L[j].trim()) j++;
    const row = s => { const t = s.trim(); if (!t) return null; const p = t.split(/\s+/).map(num); return p.length > 1 && p.every(Number.isFinite) ? p : null; }; const rows = []; for (; j < L.length; j++) { const r = row(L[j]); if (!r) break; rows.push(r); }
    if (rows.length > 1) { const H = header(L[i]); if (H.length === rows[0].length) { runs.push(build(H, rows)); i = j - 1; } }
  }
  return runs;
}
/** text of a data file → runs */
export function readProbe(text, name = 'data') {
  if (/[\u0000-\u0008]/.test(text.slice(0, 4000))) throw new SpiceError(`${name} is a binary file. Probe's .DAT format is private to PSpice: export the traces from Probe as text (File ▸ Export), or run with .PROBE/CSDF`);
  if (/^\s*#H/m.test(text.slice(0, 2000))) return tag(csdf(text), name);
  if (/\*{4}.*(PSpice|SPICE)/i.test(text)) { const r = outTables(text); if (!r.length) throw new SpiceError(`${name} has no .PRINT tables to read`); return tag(r, name); }
  const L = text.replace(/^\ufeff/, '').split(/\r?\n/).filter(l => l.trim()); let i = 0; const nums = l => (l.includes('\t') ? l.split('\t') : l.includes(',') ? l.split(',') : l.trim().split(/\s+/)).map(num);
  while (i < L.length && !(nums(L[i]).length > 1 && nums(L[i]).slice(0, 2).every(Number.isFinite))) i++;
  if (i >= L.length) throw new SpiceError(`${name} has no rows of numbers`);
  let rows = L.slice(i).map(nums).filter(r => Number.isFinite(r[0])); const H = i ? header(L[i - 1]) : []; const w = rows[0].length; while (H.length < w) H.push(H.length ? `Trace ${H.length}` : 'X'); H.length = w;
  while (rows.length && rows[0].length > 1 && H.length > 1 && rows.every(r => r[r.length - 1] === undefined || Number.isNaN(r[r.length - 1])) && H[H.length - 1].startsWith('Trace')) { rows = rows.map(r => r.slice(0, -1)); H.pop(); }
  return tag([build(H, rows)], name);
}
const tag = (r, n) => { r.forEach((x, k) => { x.label = r.length > 1 ? `${n} #${k + 1}` : n; }); return r; };
/** a run as CSV text, for PSpice users, spreadsheets and MATLAB */
export function toCSV(run, columns) { const f = v => (Number.isFinite(v) ? String(+v.toPrecision(12)) : ''); return [[run.xname, ...columns.map(c => c.name)].map(s => (/[",]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s)).join(','), ...Array.from(run.x, (x, i) => [x, ...columns.map(c => c.y[i])].map(f).join(','))].join('\n') + '\n'; }
