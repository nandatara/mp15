// Running a netlist: every analysis its dot commands ask for, and the output report.
//   const R = await simulate(text, { files, tick })
//   R.runs     results of .DC, .AC, .TRAN, .NOISE (trace.js draws expressions from them)
//   R.text     the report, laid out like PSpice's .OUT file
//   R.notes    warnings with line numbers
import { SpiceError, parseExpr, parseNum } from './expr.js';
import { parseNetlist, elaborate, words, value } from './netlist.js';
import { Sim } from './engine.js';
import { Run, curve, at, trace } from './trace.js';
export { SpiceError } from './expr.js';
export { trace, curve, unitOf, at } from './trace.js';
export { readProbe, toCSV } from './probe.js';

const up = s => s.toUpperCase();
export const eng = (v, u = '', d = 4) => { if (!Number.isFinite(v)) return String(v); if (v === 0) return `0 ${u}`.trim(); let e = Math.floor(Math.log10(Math.abs(v)) / 3 + 1e-12) * 3; e = Math.max(-18, Math.min(12, e)); let m = +(v / 10 ** e).toPrecision(d); if (Math.abs(m) >= 1000 && e < 12) { e += 3; m = +(v / 10 ** e).toPrecision(d); } return `${m} ${{ '-18': 'a', '-15': 'f', '-12': 'p', '-9': 'n', '-6': 'µ', '-3': 'm', 0: '', 3: 'k', 6: 'M', 9: 'G', 12: 'T' }[e]}${u}`.trim(); };
const E3 = v => { if (!Number.isFinite(v)) return String(v); const [m, e] = v.toExponential(3).split('e'); return `${m}E${+e < 0 ? '-' : '+'}${String(Math.abs(+e)).padStart(2, '0')}`; };

/** output list of .PRINT / .PLOT / .FOUR: expressions separated by blanks outside parentheses */
function outputs(s) { const out = []; let w = '', d = 0; for (const c of s) { if ('({['.includes(c)) d++; if (')}]'.includes(c)) d--; if (/\s/.test(c) && !d) { if (w) out.push(w); w = ''; } else w += c; } if (w) out.push(w); return out.filter(x => !/^\(?[-+.\d]+\s*,/.test(x)).map(x => x.replace(/^\{(.*)\}$/, '$1')); }

/** a sweep: [LIN|DEC|OCT] variable start stop step | variable LIST values; gives { kind, name, values }, and the words left over */
function sweep(w, root, line) {
  let k = 0, how = 'LIN'; const v = x => value(x, root, line); if (/^(LIN|DEC|OCT)$/i.test(w[k])) how = up(w[k++]);
  if (w[k] === undefined) throw new SpiceError('The sweep has no variable', line);
  let kind = 'source', name = up(w[k++]); if (name === 'PARAM') { kind = 'param'; name = up(w[k++]); } else if (name === 'TEMP') kind = 'temp'; else if (/^(RES|CAP|IND|D|NPN|PNP|LPNP|NMOS|PMOS|NJF|PJF|VSWITCH|ISWITCH)$/.test(name)) { kind = 'model'; name = `${name} ${up(w[k++])}(${up(w[k++])})`; }
  if (/^(LIN|DEC|OCT)$/i.test(w[k])) how = up(w[k++]); const values = [];
  if (/^LIST$/i.test(w[k])) { k++; while (k < w.length && (w[k][0] === '{' || !Number.isNaN(parseNum(w[k])))) values.push(v(w[k++])); }
  else {
    if (w.length < k + 3) throw new SpiceError('A sweep needs start, stop and step', line); const a = v(w[k++]), b = v(w[k++]), s = v(w[k++]);
    if (how === 'LIN') { if (!s) values.push(a); else { const st = Math.abs(s) * Math.sign(b - a || 1), n = Math.floor((b - a) / st + 1e-9); if (n > 200000) throw new SpiceError('The sweep has more than 200,000 points', line); for (let i = 0; i <= n; i++) values.push(+(a + i * st).toPrecision(14)); } }
    else { if (!(a > 0 && b > 0 && s >= 1)) throw new SpiceError(`A ${how} sweep needs positive limits and points per ${how === 'DEC' ? 'decade' : 'octave'}`, line); values.push(...logPoints(how, s, a, b)); }
  }
  return { kind, name, values, rest: w.slice(k) };
}
function logPoints(how, n, a, b) { const L = how === 'DEC' ? 10 : 2, m = Math.floor(Math.log(b / a) / Math.log(L) * n + 1e-6), out = []; for (let i = 0; i <= m; i++) out.push(+(a * L ** (i / n)).toPrecision(14)); return out; }
const showName = s => (s.kind === 'temp' ? 'TEMP' : s.name);

export async function simulate(text, { files = {}, tick = null, extraTemp } = {}) {
  const t0 = Date.now(), net = parseNetlist(text, files), R = { title: net.title, runs: [], notes: [...net.notes], text: '', ops: [], printed: [], fourier: [] }, out = [];
  const cmds = net.dots, find = (...k) => cmds.filter(c => k.includes(c.key)), known = new Set(['.OP', '.DC', '.AC', '.TRAN', '.TF', '.NOISE', '.FOUR', '.IC', '.NODESET', '.PRINT', '.PLOT', '.PROBE', '.OPTIONS', '.OPTION', '.OPT', '.TEMP', '.STEP', '.WIDTH', '.WATCH', '.END', '.TITLE', '.SAVE']);
  for (const c of cmds) if (!known.has(c.key)) R.notes.push({ level: 'warn', line: c.line, text: `${c.key} is not supported and was skipped` });
  // the outer loops: .STEP and .TEMP
  const base = elaborate(net, { temp: extraTemp }); let steps = [{ opt: {}, label: '' }];
  for (const c of find('.STEP')) { const s = sweep(words(c.text).slice(1), base.root, c.line); steps = steps.flatMap(p => s.values.map(v => ({ opt: merge(p.opt, s, v), label: `${p.label}${p.label ? ', ' : ''}${showName(s)} = ${eng(v)}` }))); }
  for (const c of find('.TEMP')) { const T = words(c.text).slice(1).map(x => value(x, base.root, c.line)); steps = steps.flatMap(p => T.map(v => ({ opt: { ...p.opt, temp: v }, label: T.length > 1 || p.label ? `${p.label}${p.label ? ', ' : ''}TEMP = ${v} °C` : `TEMP = ${v} °C` }))); }
  if (steps.length > 500) throw new SpiceError('.STEP and .TEMP ask for more than 500 runs');
  const has = k => find(k).length > 0, any = has('.DC') || has('.AC') || has('.TRAN') || has('.TF') || has('.NOISE');
  const line1 = `**** CALCULATOR+ SPICE **************************************************`; out.push(line1, ` ${net.title || '(untitled)'}`, '');
  for (const st of steps) {
    const mk = o => { const c = elaborate(net, o); for (const n of c.notes) if (!R.notes.some(q => q.text === n.text && q.line === n.line)) R.notes.push(n); return c; };
    const ckt = mk({ temp: extraTemp, ...st.opt }), root = ckt.root; if (st.label) out.push(`**** CURRENT STEP   ${st.label}`, '');
    const nodeList = key => { const L = []; for (const c of find(key)) for (const m of c.text.matchAll(/V\s*\(\s*([^),\s]+)\s*(?:,\s*([^)\s]+)\s*)?\)\s*=\s*(\{[^}]*\}|\S+)/gi)) { const k = ckt.nodes.get(up(m[1])); if (k === undefined) throw new SpiceError(`${key}: there is no node ${m[1]}`, c.line); if (m[2] && m[2] !== '0') throw new SpiceError(`${key}: only V(node)=value is supported`, c.line); if (k >= 0) L.push([k, value(m[3], root, c.line)]); } return L; };
    const sets = nodeList('.NODESET'), ics = nodeList('.IC'), sim = new Sim(ckt), note = {}; let x0 = null;
    const wantOp = !any || has('.OP') || has('.AC') || has('.TF') || has('.NOISE');
    const cards = cmds.filter(c => ['.DC', '.AC', '.TRAN', '.TF', '.NOISE'].includes(c.key));
    if (wantOp) {
      x0 = ics.length ? (sim.setForce(ics), sim.bias(null, note)) : sim.op(sets, null, note); sim.setForce(null);
      if (note.gmin || note.source) R.notes.push({ level: 'info', line: 0, text: `The bias point was found by ${note.gmin ? 'gmin' : 'source'} stepping` });
      const op = opReport(ckt, x0, st.label); R.ops.push(op); out.push(...op.lines);
    }
    for (const c of cards) {
      const w = words(c.text).slice(1), v = x => value(x, root, c.line);
      try {
        if (c.key === '.DC') await doDC(w, c, st, ckt, mk, sets, R);
        else if (c.key === '.AC' || c.key === '.NOISE') {
          if (c.key === '.NOISE') continue;
          const how = /^(LIN|DEC|OCT)$/i.test(w[0]) ? up(w.shift()) : 'LIN', n = v(w[0]), a = v(w[1]), b = v(w[2]); const fs = freqs(how, n, a, b, c.line), S = sim.smallSignal(x0), run = new Run('ac', 'Frequency', 'Hz', ckt, st.label);
          if (!ckt.devs.some(d => d.source && d.acm)) R.notes.push({ level: 'warn', line: c.line, text: 'No source has an AC value, so every AC result is zero. Write for example  V1 in 0 AC 1' });
          for (const f of fs) { const [br, bi] = sim.acPoint(S, 2 * Math.PI * f); run.addAC(f, S, br, bi); if (tick) await tick(); } finish(run); R.runs.push(run);
          for (const q of find('.NOISE')) noise(q, fs, S, sim, ckt, st, R, out);
        } else if (c.key === '.TF') out.push(...transfer(w, c, sim, ckt, x0));
        else if (c.key === '.TRAN') {
          const flags = new Set(w.filter(x => /^(UIC|SKIPBP|\/OP)$/i.test(x)).map(up)), q = w.filter(x => !/^(UIC|SKIPBP|\/OP)$/i.test(x)); if (q.length < 2) throw new SpiceError('.TRAN needs a print step and a final time');
          const p = { tstep: v(q[0]), tstop: v(q[1]), tstart: q[2] ? v(q[2]) : 0, tmax: q[3] ? v(q[3]) : 0, uic: flags.has('UIC') || flags.has('SKIPBP'), ic: ics, sets }; if (!(p.tstop > 0) || !(p.tstart < p.tstop)) throw new SpiceError('.TRAN: the final time must be positive and later than the start'); if (!(p.tstep > 0)) p.tstep = p.tstop / 100;
          for (const f of find('.FOUR')) { const fr = value(words(f.text)[1], root, f.line); p.tmax = Math.min(p.tmax || Infinity, 1 / fr / 100); }
          const run = new Run('tran', 'Time', 's', ckt, st.label), s = await sim.tran(p, (t, x) => { if (t >= p.tstart * (1 - 1e-12)) run.add(t, x); }, tick); run.stats = s; run.tstep = p.tstep; run.tstart = p.tstart; finish(run); R.runs.push(run);
          for (const f of find('.FOUR')) fourier(f, run, root, R, out);
        }
      } catch (e) { if (e instanceof SpiceError && !e.line) e.line = c.line; throw e; }
    }
    if (has('.NOISE') && !has('.AC')) R.notes.push({ level: 'warn', line: find('.NOISE')[0].line, text: '.NOISE needs an .AC statement for its frequencies' });
  }
  if (has('.FOUR') && !has('.TRAN')) R.notes.push({ level: 'warn', line: find('.FOUR')[0].line, text: '.FOUR needs a .TRAN statement' });
  // .PRINT and .PLOT: tables in the report, and the traces the plot starts with
  R.want = { tran: [], ac: [], dc: [], noise: [] };
  for (const c of find('.PRINT', '.PLOT', '.PROBE')) {
    let s = c.text.replace(/^\S+\s*/, ''); const m = /^(DC|AC|TRAN|NOISE)\b\s*/i.exec(s); if (!m && c.key !== '.PROBE') { R.notes.push({ level: 'warn', line: c.line, text: `${c.key} needs DC, AC, TRAN or NOISE` }); continue; } if (m) s = s.slice(m[0].length);
    const L = outputs(s); if (!L.length) continue; for (const k of m ? [m[1].toLowerCase()] : ['tran', 'ac', 'dc']) R.want[k].push(...L);
    if (c.key === '.PRINT' && m) for (const run of R.runs.filter(r => r.type === m[1].toLowerCase())) { try { out.push(...table(run, L)); } catch (e) { e.line = e.line || c.line; throw e; } }
  }
  if (tick) await tick(); R.ms = Date.now() - t0; const tr = R.runs.filter(r => r.stats);
  if (tr.length) out.push(...tr.map(r => ` ${r.label ? r.label + ': ' : ''}${r.stats.points} time points, ${r.stats.rejected} steps rejected (${{ SDIRK: 'SDIRK3', TRAP: 'trapezoidal', GEAR: 'Gear order 2', BE: 'backward Euler' }[r.stats.method]})`)); out.push(` JOB CONCLUDED, ${(R.ms / 1000).toFixed(2)} s`); R.text = out.join('\n') + '\n'; return R;
}
function merge(o, s, v) { const q = { ...o }; if (s.kind === 'temp') q.temp = v; else { const k = { param: 'params', source: 'sources', model: 'models' }[s.kind]; q[k] = { ...(q[k] || {}), [s.name]: v }; } return q; }
function finish(run) { run.x = Float64Array.from(run.x); run.vn = run.vn.map(a => Float64Array.from(a)); if (run.vi) run.vi = run.vi.map(a => Float64Array.from(a)); run.di = run.di.map(d => d.map(a => Float64Array.from(a))); if (run.dj) run.dj = run.dj.map(d => d.map(a => Float64Array.from(a))); }
function freqs(how, n, a, b, line) { if (!(a > 0) || !(b >= a) || !(n >= 1)) throw new SpiceError('.AC needs points, a start frequency above zero, and an end frequency', line); if (how === 'LIN') return Array.from({ length: Math.round(n) }, (_, i) => (n > 1 ? a + (b - a) * i / (Math.round(n) - 1) : a)); return logPoints(how, n, a, b); }

async function doDC(w, c, st, ckt0, mk, sets, R) {
  const s1 = sweep(w, ckt0.root, c.line), s2 = s1.rest.length ? sweep(s1.rest, ckt0.root, c.line) : null;
  for (const s of [s1, s2]) if (s && s.kind === 'source') { const d = ckt0.byName.get(s.name); if (!d || !d.source) throw new SpiceError(`.DC: there is no source ${s.name}`, c.line); } else if (s && s.kind === 'param' && ckt0.root.get(s.name) === undefined) throw new SpiceError(`.DC: the parameter ${s.name} is not defined with .PARAM`, c.line);
  for (const v2 of s2 ? s2.values : [null]) {
    let opt = { ...st.opt }; if (s2) opt = merge(opt, s2, v2); const label = [st.label, s2 ? `${showName(s2)} = ${eng(v2)}` : ''].filter(Boolean).join(', '); let ckt = mk(opt), sim = new Sim(ckt), x = null; const unit = s1.kind === 'source' ? (s1.name[0] === 'I' ? 'A' : 'V') : s1.kind === 'temp' ? '°C' : '';
    const run = new Run('dc', showName(s1), unit, ckt, label);
    for (const v1 of s1.values) { if (s1.kind === 'source') ckt.byName.get(s1.name).dc = v1; else { ckt = mk(merge(opt, s1, v1)); sim = new Sim(ckt); run.devs = ckt.devs.filter(d => d.nt > 0); } try { x = x ? sim.bias(x) : sim.op(sets); } catch (e) { e.message = `At ${showName(s1)} = ${eng(v1)}: ${e.message}`; throw e; } run.add(v1, x); }
    finish(run); R.runs.push(run);
  }
}
function opReport(ckt, x, label) {
  const L = ['**** SMALL SIGNAL BIAS SOLUTION' + `       TEMPERATURE = ${ckt.temp.toFixed(3)} DEG C`, '', ' NODE   VOLTAGE     NODE   VOLTAGE     NODE   VOLTAGE     NODE   VOLTAGE', ''], nodes = [], op = { label, nodes, sources: [], devices: [] }; let row = '';
  ckt.names.slice(1).forEach((n, k) => nodes.push([ckt.show.get(n) || n, x[k]])); nodes.sort((a, b) => a[0].includes('.') - b[0].includes('.') || a[0].localeCompare(b[0], 'en', { numeric: true }));
  nodes.forEach(([n, v], i) => { row += `(${n.padStart(5)}) ${(Math.abs(v) < 1e-3 && v ? E3(v) : v.toFixed(4)).padStart(9)}   `; if (i % 4 === 3) { L.push(row); row = ''; } }); if (row) L.push(row);
  let P = 0; const V = ckt.devs.filter(d => d.source && d.branch !== undefined); L.push('', '    VOLTAGE SOURCE CURRENTS', '    NAME         CURRENT', ''); for (const d of V) { L.push(`    ${d.name.padEnd(12)} ${E3(d.I[0]).padStart(10)}`); op.sources.push([d.name, d.I[0]]); } for (const d of ckt.devs) if (d.source) P -= d.I[0] * ((d.n[0] < 0 ? 0 : x[d.n[0]]) - (d.n[1] < 0 ? 0 : x[d.n[1]])); op.power = P; L.push('', `    TOTAL POWER DISSIPATION  ${E3(P)}  WATTS`, '');
  const by = { D: 'DIODES', Q: 'BIPOLAR JUNCTION TRANSISTORS', M: 'MOSFETS', J: 'JFETS' }; const has = ckt.devs.filter(d => by[d.type] && d.op); if (has.length) L.push('**** OPERATING POINT INFORMATION', '');
  for (const t of 'DQMJ') { const S = has.filter(d => d.type === t); for (let i = 0; i < S.length; i += 5) { const G = S.slice(i, i + 5); L.push(`**** ${by[t]}`, '', ` NAME     ${G.map(d => d.name.padEnd(12)).join('')}`, ` MODEL    ${G.map(d => d.model.name.slice(0, 11).padEnd(12)).join('')}`, ...Object.keys(G[0].op).map(k => ` ${k.padEnd(8)} ${G.map(d => E3(d.op[k]).padEnd(12)).join('')}`), ''); } S.forEach(d => op.devices.push({ name: d.name, model: d.model.name, op: { ...d.op } })); }
  op.lines = L; return op;
}
/** .TF V(out) or I(Vx), input source */
function transfer(w, c, sim, ckt, x) {
  const t = c.text.replace(/^\S+\s*/, ''), m = /^([VI])\s*\(\s*([^),\s]+)\s*(?:,\s*([^)\s]+))?\s*\)\s+(\S+)/i.exec(t); if (!m) throw new SpiceError('.TF should be .TF V(node) Vin', c.line); const src = ckt.byName.get(up(m[4])); if (!src || !src.source) throw new SpiceError(`.TF: there is no source ${m[4]}`, c.line);
  const S = sim.smallSignal(x), N = sim.N, solve = b => { const a = S.G.slice(), z = new Float64Array(N * N), bi = new Float64Array(N); for (const d of S.extra) d.acExtra(0, (i, j, re) => { const r = d.n[i], s = d.n[j]; if (r >= 0 && s >= 0) a[r * N + s] += re; }); import0(a, z, b, bi, N); return b; }, idx = n => { const k = ckt.nodes.get(up(n)); if (k === undefined) throw new SpiceError(`.TF: there is no node ${n}`, c.line); return k; }, V = up(m[1]) === 'V';
  let a, b; if (V) { a = idx(m[2]); b = m[3] ? idx(m[3]) : -1; } else { const d = ckt.byName.get(up(m[2])); if (!d || d.branch === undefined) throw new SpiceError('.TF: the output current must be that of a voltage source', c.line); a = d.n[2]; b = -1; }
  const val = y => (a < 0 ? 0 : y[a]) - (b < 0 ? 0 : y[b]), in1 = new Float64Array(N); if (src.branch !== undefined) in1[src.n[2]] = 1; else { if (src.n[0] >= 0) in1[src.n[0]] -= 1; if (src.n[1] >= 0) in1[src.n[1]] += 1; } const y = solve(in1), gain = val(y), v = k => (k < 0 ? 0 : y[k]), Rin = src.branch !== undefined ? -1 / y[src.n[2]] : v(src.n[1]) - v(src.n[0]);
  const o = new Float64Array(N); let Ro; if (V) { if (a >= 0) o[a] += 1; if (b >= 0) o[b] -= 1; Ro = val(solve(o)); } else { o[a] = 1; Ro = 1 / Math.abs(solve(o)[a]); }
  const nm = `${up(m[1])}(${m[2]}${m[3] ? ',' + m[3] : ''})`; return ['**** SMALL-SIGNAL CHARACTERISTICS', '', `     ${nm}/${src.name} = ${E3(gain)}`, `     INPUT RESISTANCE AT ${src.name} = ${E3(Rin)}`, `     OUTPUT RESISTANCE AT ${nm} = ${E3(Ro)}`, ''];
}
import { csolve } from './engine.js';
function import0(a, z, b, bi, n) { if (!csolve(n, a, z, b, bi)) throw new SpiceError('The small-signal equations are singular'); }
function noise(c, fs, S, sim, ckt, st, R, out) {
  const m = /^\.NOISE\s+V\s*\(\s*([^),\s]+)\s*(?:,\s*([^)\s]+))?\s*\)\s+(\S+)(?:\s+(\S+))?/i.exec(c.text); if (!m) throw new SpiceError('.NOISE should be .NOISE V(node) Vin [interval]', c.line); const src = ckt.byName.get(up(m[3])); if (!src || !src.source) throw new SpiceError(`.NOISE: there is no source ${m[3]}`, c.line);
  const k = n => { const i = ckt.nodes.get(up(n)); if (i === undefined) throw new SpiceError(`.NOISE: there is no node ${n}`, c.line); return i; }, list = [[k(m[1]), 1], ...(m[2] ? [[k(m[2]), -1]] : [])], run = new Run('noise', 'Frequency', 'Hz', null, st.label), on = [], inn = []; run.ckt = null; run.x = Float64Array.from(fs); const iv = m[4] ? Math.round(parseNum(m[4])) : 0;
  let total = 0, prev = 0; fs.forEach((f, i) => { const p = sim.noisePoint(S, f, list, src); on.push(Math.sqrt(p.tot)); inn.push(p.gain ? Math.sqrt(p.tot) / p.gain : NaN); if (i) total += (p.tot + prev) / 2 * (f - fs[i - 1]); prev = p.tot; if (iv && i % iv === 0) { out.push(`**** NOISE ANALYSIS          FREQUENCY = ${E3(f)} HZ`, '', ...p.parts.sort((a, b) => b[1] - a[1]).slice(0, 12).map(([n, q]) => `     ${n.padEnd(20)} ${E3(q)}  SQ V/HZ`), '', `     TOTAL OUTPUT NOISE VOLTAGE = ${E3(p.tot)} SQ V/HZ = ${E3(Math.sqrt(p.tot))} V/RT HZ`, `     TRANSFER FUNCTION VALUE V(${m[1]})/${src.name} = ${E3(p.gain)}`, `     EQUIVALENT INPUT NOISE AT ${src.name} = ${E3(Math.sqrt(p.tot) / p.gain)} /RT HZ`, ''); } });
  run.col.set('V(ONOISE)', Float64Array.from(on)); run.col.set(`${src.branch !== undefined ? 'V' : 'I'}(INOISE)`, Float64Array.from(inn)); run.total = Math.sqrt(total); R.runs.push(run); out.push(`     RMS OUTPUT NOISE from ${eng(fs[0], 'Hz')} to ${eng(fs[fs.length - 1], 'Hz')} = ${E3(run.total)} V`, '');
}
function fourier(c, run, root, R, out) {
  const s = outputs(c.text.replace(/^\S+\s*/, '')), f = value(s[0], root, c.line); let n = 9, k = 1; if (s[1] && !Number.isNaN(parseNum(s[1]))) { n = Math.round(parseNum(s[1])); k = 2; } const xs = run.x, T = 1 / f, end = xs[xs.length - 1]; if (end - xs[0] < T * (1 - 1e-6)) throw new SpiceError('.FOUR needs at least one full period in the transient run', c.line);
  for (const e of s.slice(k)) {
    const y = curve(run, e), M = 2048, h = []; const smp = Float64Array.from({ length: M }, (_, i) => cubic(xs, y, end - T + T * (i + 0.5) / M)); let dc = 0; for (const v of smp) dc += v / M;
    for (let j = 1; j <= n; j++) { let a = 0, b = 0; for (let i = 0; i < M; i++) { const w = 2 * Math.PI * j * (i + 0.5) / M; a += smp[i] * Math.cos(w); b += smp[i] * Math.sin(w); } a *= 2 / M; b *= 2 / M; const t0 = 2 * Math.PI * j * f * (end - T); h.push([j, Math.hypot(a, b), ((Math.atan2(a, b) - t0) * 180 / Math.PI % 360 + 540) % 360 - 180]); }
    const thd = 100 * Math.sqrt(h.slice(1).reduce((q, x) => q + x[1] ** 2, 0)) / h[0][1]; R.fourier.push({ expr: e, dc, h, thd, label: run.label });
    out.push(`**** FOURIER ANALYSIS    ${e}${run.label ? '   ' + run.label : ''}`, '', ` DC COMPONENT = ${E3(dc)}`, '', ' HARMONIC   FREQUENCY    FOURIER      NORMALIZED    PHASE        NORMALIZED', '    NO         (HZ)     COMPONENT     COMPONENT     (DEG)       PHASE (DEG)', '', ...h.map(([j, a, p]) => `    ${String(j).padStart(2)}     ${E3(j * f)}    ${E3(a)}    ${E3(a / h[0][1])}   ${E3(p).padStart(10)}   ${E3(p - j * h[0][2]).padStart(10)}`), '', `     TOTAL HARMONIC DISTORTION = ${E3(thd)} PERCENT`, '');
  }
}
/** interpolation through the four nearest points */
export function cubic(xs, ys, x) { const n = xs.length; if (n < 4) return at(xs, ys, x); let lo = 0, hi = n - 1; if (x <= xs[0]) return ys[0]; if (x >= xs[hi]) return ys[hi]; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (xs[m] <= x) lo = m; else hi = m; } const h = xs[hi] - xs[lo], sl = k => (k <= 0 || k >= n - 1 ? NaN : ((ys[k + 1] - ys[k]) * (xs[k] - xs[k - 1]) / (xs[k + 1] - xs[k]) + (ys[k] - ys[k - 1]) * (xs[k + 1] - xs[k]) / (xs[k] - xs[k - 1])) / (xs[k + 1] - xs[k - 1])), s = (ys[hi] - ys[lo]) / h; let a = sl(lo), b = sl(hi); if (Number.isNaN(a)) a = s; if (Number.isNaN(b)) b = s; if (a * s <= 0 && Math.abs(a - s) > 3 * Math.abs(s)) a = s; if (b * s <= 0 && Math.abs(b - s) > 3 * Math.abs(s)) b = s; const t = (x - xs[lo]) / h; return ys[lo] * (1 + 2 * t) * (1 - t) ** 2 + h * a * t * (1 - t) ** 2 + ys[hi] * t * t * (3 - 2 * t) + h * b * t * t * (t - 1); }
function table(run, L) {
  const title = { tran: 'TRANSIENT ANALYSIS', ac: 'AC ANALYSIS', dc: 'DC TRANSFER CURVES', noise: 'NOISE ANALYSIS' }[run.type]; let xs = Array.from(run.x); if (run.type === 'tran') { const a = run.tstart, b = run.x[run.x.length - 1], n = Math.min(2000, Math.round((b - a) / run.tstep)); xs = Array.from({ length: n + 1 }, (_, i) => a + (b - a) * i / n); }
  const Y = L.map(e => { const y = curve(run, e); return run.type === 'tran' ? xs.map(x => at(run.x, y, x)) : y; }), w = 13; const xh = { tran: 'TIME', ac: 'FREQ', noise: 'FREQ', dc: run.xname }[run.type];
  return [`**** ${title}${run.label ? '    ' + run.label : ''}`, '', `  ${xh.padEnd(w)}${L.map(e => e.replace(/\s/g, '').padEnd(Math.max(w, e.length + 2))).join('')}`, '', ...xs.map((x, i) => `  ${E3(x).padEnd(w)}${Y.map((y, k) => E3(y[i]).padEnd(Math.max(w, L[k].length + 2))).join('')}`), ''];
}
export { parseExpr, trace as evalTrace };
