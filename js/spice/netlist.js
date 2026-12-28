// Reading a PSpice netlist (.CIR) into cards, and expanding the cards (parameters, models, subcircuits) into devices.
// As in SPICE, the first line is the title, * starts a comment, ; an in-line comment and + continues a line.
import { SpiceError, parseNum, parseExpr, evalConst } from './expr.js';
import { makeDevice, makeModel } from './devices.js';

const up = s => s.toUpperCase();
/** split a card into words: {…} and quoted strings stay whole; ( ) and , separate; = is a word of its own */
export function words(s) {
  const out = []; let w = '', i = 0; const flush = () => { if (w) out.push(w); w = ''; };
  while (i < s.length) {
    const c = s[i];
    if (c === '{') { let d = 0, a = i; do { if (s[i] === '{') d++; if (s[i] === '}') d--; i++; } while (d && i < s.length); if (d) throw new SpiceError('A } is missing'); flush(); out.push(s.slice(a, i)); continue; }
    if (c === '"' || c === "'") { const e = s.indexOf(c, i + 1); if (e < 0) throw new SpiceError('A closing quote is missing'); flush(); out.push(c === "'" ? `{${s.slice(i + 1, e)}}` : s.slice(i, e + 1)); i = e + 1; continue; }
    if (/[\s,()]/.test(c)) flush(); else if (c === '=') { flush(); out.push('='); } else w += c;
    i++;
  }
  flush(); return out;
}
/** lines → cards { text, line, file }, with comments removed and + lines joined */
function toCards(text, file, titleFirst) {
  const lines = text.replace(/\r\n?/g, '\n').replace(/[\u00a0\t]/g, ' ').replace(/[\u2212\u2013]/g, '-').split('\n'), cards = [];
  let title = '';
  lines.forEach((raw, k) => {
    if (titleFirst && k === 0) { title = raw.replace(/^\*\s*/, '').trim(); return; }
    let s = raw; const c = s.indexOf(';'); if (c >= 0) s = s.slice(0, c);
    if (/^\s*\*/.test(s) || !s.trim()) return;
    if (/^\s*\+/.test(s)) { if (!cards.length) throw new SpiceError('A line starting with + has nothing to continue', k + 1); cards[cards.length - 1].text += ' ' + s.replace(/^\s*\+/, ''); return; }
    cards.push({ text: s.trim(), line: file ? 0 : k + 1, file });
  });
  return { title, cards, first: lines[0] || '' };
}
const base = f => f.replace(/^["']|["']$/g, '').split(/[\\/]/).pop().toLowerCase();

/** Parse a netlist. files: { name: text } for .INC and .LIB. */
export function parseNetlist(text, files = {}) {
  const lib = new Map(Object.entries(files).map(([n, t]) => [base(n), t]));
  const { title, cards, first } = toCards(text, null, true), notes = [];
  if (/^\s*(?:[RCLVIDQMJEFGHXKST]\w*\d\w*|[RCLVIDQMJEFGHXKST]\w{0,2})\s+\S+\s+\S+\s+[\d.{A-Za-z]/i.test(first) && !/^\s*(the|a|an|simple|test|this|circuit|example)\b/i.test(first) && words(first.replace(/[{}'"]/g, '')).slice(3, 4).some(w => !Number.isNaN(parseNum(w)) || /^(DC|AC|SIN|PULSE|PWL)$/i.test(w)))
    notes.push({ level: 'warn', line: 1, text: 'The first line of a netlist is always its title, so this element was not read. Put a title line above it.' });
  const net = { title, devices: [], models: new Map(), subckts: new Map(), params: [], funcs: new Map(), dots: [], notes, globals: new Set(['0']), missingLibs: [] };
  const seen = new Set();
  function read(list, scope, depth) {
    let cur = scope; const stack = [];
    for (const c of list) {
      const loc = c.line || (c.from ? c.from : 0);
      try {
        const t0 = c.text, key = up(t0.split(/[\s(]/)[0]);
        if (key[0] !== '.') { cur.devices.push(c); continue; }
        if (key === '.END') return;
        if (key === '.SUBCKT') {
          const w = words(t0).slice(1), name = up(w[0] || ''); if (!name) throw new SpiceError('.SUBCKT needs a name');
          const s = { name, nodes: [], opt: [], params: [], devices: [], models: new Map(), subckts: new Map(), funcs: new Map(), parent: cur };
          let k = 1, mode = 'n';
          for (; k < w.length; k++) {
            const u = up(w[k]);
            if (/^PARAMS:?$/.test(u)) { mode = 'p'; continue; } if (/^OPTIONAL:?$/.test(u)) { mode = 'o'; continue; } if (/^TEXT:?$/.test(u)) { mode = 't'; continue; }
            if (w[k + 1] === '=') { if (mode === 'o') s.opt.push([u, up(w[k + 2])]); else if (mode !== 't') s.params.push([u, w[k + 2], loc]); k += 2; continue; }
            if (mode === 'n') s.nodes.push(u);
          }
          cur.subckts.set(name, s); stack.push(cur); cur = s; continue;
        }
        if (key === '.ENDS') { if (!stack.length) throw new SpiceError('.ENDS without .SUBCKT'); cur = stack.pop(); continue; }
        if (key === '.MODEL') {
          const w = words(t0).slice(1); if (w.length < 2) throw new SpiceError('.MODEL needs a name and a type');
          const name = up(w[0]); let k = 1, ako = null, type = up(w[1]);
          const a = /^AKO:?(.*)$/.exec(type); if (a) { ako = a[1] || up(w[++k]); type = w[k + 1] && w[k + 2] !== '=' ? up(w[++k]) : null; }
          const p = new Map(); k++;
          while (k < w.length) { const u = up(w[k]); if (w[k + 1] === '=' && !/^(DEV|LOT)(\/|$)/.test(u)) { p.set(u, w[k + 2]); k += 3; } else if (/^(DEV|LOT)/.test(u)) k += w[k + 1] === '=' ? 3 : 1; else k++; }
          cur.models.set(name, { name, type, ako, p, line: loc, file: c.file, scope: cur }); continue;
        }
        if (key === '.PARAM' || key === '.PARAMS') { const w = words(t0.replace(/^\S+/, '')); for (let k = 0; k < w.length; k++) { if (/^PARAMS?:$/i.test(w[k])) continue; if (w[k + 1] !== '=') throw new SpiceError(`.PARAM: ${w[k]} has no value`); cur.params.push([up(w[k]), w[k + 2], loc]); k += 2; } continue; }
        if (key === '.FUNC') { const m = /^\.FUNC\s+([A-Z_]\w*)\s*\(([^)]*)\)\s*=?\s*(.+)$/i.exec(t0); if (!m) throw new SpiceError('.FUNC should be .FUNC name(args) {expression}'); cur.funcs.set(up(m[1]), { name: up(m[1]), args: m[2].split(',').map(x => up(x.trim())).filter(Boolean), body: parseExpr(m[3].trim().replace(/^\{(.*)\}$/, '$1'), loc) }); continue; }
        if (key === '.INC' || key === '.INCLUDE' || key === '.LIB') {
          const f = t0.replace(/^\S+\s*/, '').trim(), b = base(f.replace(/^"([^"]*)".*$/, '$1')); if (!b) { continue; }
          if (seen.has(b)) continue; seen.add(b);
          const src = lib.get(b);
          if (src === undefined) { net.missingLibs.push(b); notes.push({ level: key === '.LIB' ? 'info' : 'error', line: loc, text: `${key} file ${b} is not loaded. Use Load files… to add it${key === '.LIB' ? ' if a model turns out to be missing' : ''}.` }); continue; }
          if (depth > 20) throw new SpiceError('Too many nested .INC files');
          const sub = toCards(src, b, false).cards; sub.forEach(x => { x.from = loc; }); read(sub, cur, depth + 1); continue;
        }
        if (key === '.GLOBAL') { words(t0).slice(1).forEach(n => net.globals.add(up(n))); continue; }
        net.dots.push({ key, text: t0, line: loc });
      } catch (e) { if (e instanceof SpiceError && !e.line) { e.line = loc; if (c.file) e.message = `${c.file}: ${e.message}`; } throw e; }
    }
    if (stack.length) throw new SpiceError(`.SUBCKT ${cur.name} has no .ENDS`);
  }
  read(cards, net, 0);
  // libraries that were loaded but not named in a .LIB are still searched for missing models
  net.extra = () => {
    if (net._extra) return net._extra; const x = { devices: [], models: new Map(), subckts: new Map(), params: [], funcs: new Map(), dots: [] };
    for (const [n, t] of lib) if (/\.(lib|mod|sub|inc|txt)$/.test(n) && !seen.has(n) && /^\s*\.(model|subckt)/im.test(t)) { try { const keep = net.dots.length; read(toCards(t, n, false).cards, x, 1); net.dots.length = keep; } catch { /* not a library */ } }
    return (net._extra = x);
  };
  return net;
}

/** a scope of parameters: later definitions may use earlier ones and those of the enclosing scope, in any order */
function paramScope(defs, parent, funcs, over = {}) {
  const raw = new Map(defs.map(([n, v, line]) => [n, { v, line }])), val = new Map(), busy = new Set();
  for (const [n, v] of Object.entries(over)) val.set(n, v);
  const S = {
    get(n) {
      if (val.has(n)) return val.get(n);
      const d = raw.get(n); if (!d) return parent ? parent.get(n) : undefined;
      if (busy.has(n)) throw new SpiceError(`The parameter ${n} is defined in terms of itself`, d.line);
      busy.add(n); let v; try { v = value(d.v, S, d.line); } finally { busy.delete(n); }
      val.set(n, v); return v;
    },
    func(n) { return funcs.get(n) || (parent ? parent.func(n) : undefined); },
  };
  return S;
}
/** a word as a number: 4.7k, {expression}, or a bare expression */
export function value(w, scope, line = 0) {
  if (w === undefined) throw new SpiceError('A value is missing', line);
  if (w[0] !== '{') { const v = parseNum(w); if (!Number.isNaN(v)) return v; }
  const v = evalConst(parseExpr(w[0] === '{' ? w.slice(1, -1) : w, line), scope, line);
  if (!Number.isFinite(v)) throw new SpiceError(`${w} has no finite value`, line);
  return v;
}

/** Expand the netlist into a circuit. opt: { temp, params: {NAME: v}, sources: {NAME: v}, models: {'TYPE NAME(PAR)': v} } */
export function elaborate(net, opt = {}) {
  const options = { RELTOL: 1e-3, VNTOL: 1e-6, ABSTOL: 1e-12, GMIN: 1e-12, TNOM: 27, ITL1: 150, ITL2: 50, ITL4: 25, DEFL: 1e-4, DEFW: 1e-4, DEFAD: 0, DEFAS: 0, METHOD: 'SDIRK', CHGTOL: 1e-14 };
  const temp = opt.temp ?? 27;
  const root = paramScope(net.params, { get: n => (n === 'TEMP' ? temp : n === 'VT' ? 8.617333e-5 * (temp + 273.15) : undefined), func: () => undefined }, net.funcs, opt.params);
  for (const d of net.dots) if (d.key === '.OPTIONS' || d.key === '.OPTION' || d.key === '.OPT') { const w = words(d.text).slice(1); for (let k = 0; k < w.length; k++) if (w[k + 1] === '=') { const u = up(w[k]); options[u] = u === 'METHOD' ? up(w[k + 2]) : value(w[k + 2], root, d.line); k += 2; } else options[up(w[k])] = true; }
  const ckt = { net, options, temp, root, nodes: new Map([['0', -1]]), names: ['0'], show: new Map(), devs: [], byName: new Map(), nn: 0, notes: [], warned: new Set() };
  const node = n => { if (n === 'GND') n = '0'; let k = ckt.nodes.get(n); if (k === undefined) { k = ckt.nn++; ckt.nodes.set(n, k); } return k; };
  ckt.warn = (text, line) => { if (!ckt.warned.has(text)) { ckt.warned.add(text); ckt.notes.push({ level: 'warn', line, text }); } };
  const modelCache = new Map();
  function findModel(name, sc) {
    for (let s = sc; s; s = s.parent) if (s.models.has(name)) return s.models.get(name);
    return net.models.get(name) || net.extra().models.get(name);
  }
  function modelOf(name, sc, scope, line) {
    const raw = findModel(name, sc); if (!raw) throw new SpiceError(`The model ${name} is not defined${net.missingLibs.length ? `. It may be in ${net.missingLibs.join(' or ')}: load that file with Load files…` : ''}`, line);
    const inSub = sc !== net; if (!inSub && modelCache.has(name)) return modelCache.get(name);
    const p = {}; let type = raw.type;
    (function fill(m, depth) { if (m.ako) { const b = findModel(m.ako, sc); if (!b || depth > 9) throw new SpiceError(`The model ${m.ako} (AKO) is not defined`, m.line); fill(b, depth + 1); type = type || b.type; } for (const [k, w] of m.p) p[k] = k === 'LEVEL' ? Math.round(value(w, scope, m.line)) : value(w, scope, m.line); })(raw, 0);
    for (const [k, v] of Object.entries(opt.models || {})) { const m = /^(\w+) ([^(]+)\((\w+)\)$/.exec(k); if (m && m[2] === name) p[m[3]] = v; }
    const M = makeModel(name, type, p, { temp, tnom: p.TNOM ?? p.T_MEASURED ?? options.TNOM, options, warn: t => ckt.warn(t, raw.line), line: raw.line });
    if (!inSub) modelCache.set(name, M); return M;
  }
  function expand(sc, scope, nmap, prefix, depth) {
    for (const c of sc.devices) {
      const loc = c.line || c.from || 0;
      try {
        const w = words(c.text), nm = up(w[0]), type = nm[0];
        const N = (n0, folded) => { const n = up(n0); if (n === '0' || n === 'GND' || net.globals.has(n)) return node(n); if (nmap.has(n)) return nmap.get(n); if (!prefix && !folded && !ckt.show.has(n)) ckt.show.set(n, n0); return node(prefix + n); };
        if (type === 'X') {
          if (depth > 30) throw new SpiceError('Subcircuits are nested too deeply (does one call itself?)');
          let e = w.findIndex(x => /^(PARAMS|TEXT):?$/i.test(x)), rest = []; if (e >= 0) { rest = w.slice(e + 1); } else { e = w.indexOf('='); e = e < 0 ? w.length : e - 1; rest = w.slice(e); }
          const name = up(w[e - 1]); let S = null; for (let s = sc; s && !S; s = s.parent) S = s.subckts.get(name); S = S || net.subckts.get(name) || net.extra().subckts.get(name);
          if (!S) throw new SpiceError(`The subcircuit ${name} is not defined${net.missingLibs.length ? `. It may be in ${net.missingLibs.join(' or ')}: load that file with Load files…` : ''}`);
          const nodes = w.slice(1, e - 1); if (nodes.length < S.nodes.length || nodes.length > S.nodes.length + S.opt.length) throw new SpiceError(`${w[0]} connects ${nodes.length} nodes, but the subcircuit ${name} has ${S.nodes.length}`);
          const m = new Map(); S.nodes.forEach((n, k) => m.set(n, N(nodes[k]))); S.opt.forEach(([n, d], k) => m.set(n, N(nodes[S.nodes.length + k] ?? d)));
          const over = {}; for (let k = 0; k + 2 < rest.length + 0; k += 3) if (rest[k + 1] === '=') over[up(rest[k])] = value(rest[k + 2], scope, loc);
          expand(S, paramScope(S.params, scope, S.funcs, over), m, `${prefix}${nm}.`, depth + 1); continue;
        }
        const D = makeDevice({ type, name: prefix + nm, w: w.slice(1), text: c.text, line: loc, N, scope, val: x => value(x, scope, loc), model: n => modelOf(up(n), sc, scope, loc), prefix, options, temp, tnom: options.TNOM, warn: t => ckt.warn(t, loc), raw: c.text, src: opt.sources && opt.sources[prefix + nm] });
        if (ckt.byName.has(D.name)) throw new SpiceError(`The name ${w[0]} is used twice`);
        D.line = loc; ckt.byName.set(D.name, D); ckt.devs.push(D);
      } catch (e) { if (e instanceof SpiceError && !e.line) { e.line = loc; if (c.file) e.message = `${c.file}: ${e.message}`; } throw e; }
    }
  }
  expand(net, root, new Map(), '', 0);
  if (!ckt.devs.length) throw new SpiceError('The netlist has no elements after its title line', 1);
  // number the internal nodes and branch currents after the named nodes
  let n = ckt.nn; for (const d of ckt.devs) { for (let k = 0; k < d.n.length; k++) if (d.n[k] <= -10) d.n[k] = n + (-10 - d.n[k]); n += d.extra || 0; }
  ckt.N = n;
  for (const d of ckt.devs) if (d.link) d.link(ckt);
  for (const [k, i] of ckt.nodes) if (i >= 0) ckt.names[i + 1] = k;
  ckt.show.set('0', '0');
  return ckt;
}
