// SPICE from the MATLAB tab:
//   R = spice('rc.cir')            run a netlist of the SPICE tab (or one loaded here, or netlist text)
//       R.tran.time  R.tran.V_out  R.ac.freq  R.ac.V_out (complex)  R.dc.VIN  R.op.V_out  R.report
//   y = spicetrace(R.tran, 'V(in,out)*I(R1)')      any Probe expression
//   P = spiceread('probe.csv')     traces exported from PSpice's Probe (text, CSV, CSDF or .OUT tables)
import { Struct, Cell, Mat, MError, isStr, toStr, str, num } from '../matlab/value.js';
import { simulate, trace, readProbe } from './index.js';
import { FILES, findFile, loadFiles } from './store.js';
import { SpiceError } from './expr.js';

const fieldName = s => { let n = s.replace(/[^A-Za-z0-9]+/g, '_').replace(/^_+|_+$/g, ''); if (!/^[A-Za-z]/.test(n)) n = `x${n}`; return n; };
const column = (re, im) => { const m = new Mat(re.length, 1); m.re.set(re); if (im) m.im = Float64Array.from(im); return m; };
export function runStruct(run) {
  const S = new Struct(), xf = { tran: 'time', ac: 'freq', acdata: 'freq', noise: 'freq' }[run.type] || fieldName(run.xname);
  if (run.label) S.f.set('label', str(run.label)); S.f.set(xf, column(run.x));
  for (const n of run.names()) { let k = fieldName(n), j = 2; while (S.f.has(k)) k = `${fieldName(n)}_${j++}`; const v = trace(run, n); S.f.set(k, column(v.re, v.im)); }
  S.run = run; return S;
}
const oneOrCell = a => (a.length === 1 ? a[0] : new Cell(1, a.length, a));
export function resultStruct(R) {
  const S = new Struct(); if (R.ops.length) S.f.set('op', oneOrCell(R.ops.map(o => { const q = new Struct(); if (o.label) q.f.set('label', str(o.label)); for (const [n, v] of o.nodes) q.f.set(fieldName(`V(${n})`), num(v)); for (const [n, i] of o.sources) q.f.set(fieldName(`I(${n})`), num(i)); return q; })));
  for (const t of ['dc', 'ac', 'tran', 'noise']) { const a = R.runs.filter(r => r.type === t); if (a.length) S.f.set(t, oneOrCell(a.map(runStruct))); } S.f.set('report', str(R.text)); return S;
}
export function installSpice(B) {
  const wrap = f => async (args, nout, ctx) => { try { return await f(args, nout, ctx); } catch (e) { if (e instanceof SpiceError) throw new MError(`SPICE${e.line ? ` (line ${e.line})` : ''}: ${e.message}`); throw e; } };
  const dataFile = (ctx, n) => { const D = ctx.I.data; if (!D) return undefined; const k = [...D.keys()].find(x => x.toLowerCase() === n.toLowerCase()) ?? [...D.keys()].find(x => x.toLowerCase() === `${n.toLowerCase()}.cir`); return k === undefined ? undefined : D.get(k); };
  B.spice = wrap(async (args, nout, ctx) => {
    if (!args.length || !isStr(args[0])) throw new MError("spice: give the name of a netlist, as in R = spice('rc.cir')."); const a = toStr(args[0]); await loadFiles();
    let text = /\n/.test(a) ? a : findFile(a) ?? dataFile(ctx, a); if (typeof text !== 'string') throw new MError(`spice: there is no netlist ${a}. Load it in the SPICE tab first.`);
    const files = { ...FILES }; if (ctx.I.data) for (const [k, v] of ctx.I.data) if (typeof v === 'string') files[k] = v; let last = Date.now();
    const R = await simulate(text, { files, tick: async () => { if (ctx.I.stop) throw new MError('Operation terminated by user.'); if (Date.now() - last > 40) { await new Promise(r => setTimeout(r, 0)); last = Date.now(); } } });
    for (const n of R.notes) if (n.level !== 'info') ctx.warn(`${n.line ? `line ${n.line}: ` : ''}${n.text}`); if (nout < 1) { ctx.out(R.text); return undefined; } return resultStruct(R);
  });
  B.spicetrace = wrap(async args => {
    const S = args[0]; if (!S || S.type !== 'struct' || !S.run || !args[1] || !isStr(args[1])) throw new MError("spicetrace: use it as y = spicetrace(R.tran, 'V(out)*I(R1)') with a result of spice or spiceread."); const v = trace(S.run, toStr(args[1])); return column(v.re, v.im);
  });
  B.spiceread = wrap(async (args, nout, ctx) => { const n = toStr(args[0]), t = dataFile(ctx, n) ?? findFile(n); if (typeof t !== 'string') throw new MError(`spiceread: load ${n} with Load files… first.`); return oneOrCell(readProbe(t, n).map(runStruct)); });
}
