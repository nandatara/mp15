// System variables and functions (⎕IO, ⎕NS, ⎕NL, ⎕SIGNAL, ⎕JSON, ⎕R, ⎕S, ⎕UCS, ⎕C …).
import {
  Arr, NS, isNS, AplError, err, domain, asArr, asItem, scalar, str, vec, toStr, intVec, scalarNum, isStrArr, majorCells as _mc,
} from './array.js';
import { Fn, sys } from './fn.js';
import { formatArr } from './format.js';
import { matlabInterp, toApl, toMatlab } from './bridge.js';

const S = s => str(s);
const nameList = a => {
  a = asArr(a);
  if (a.shape.length === 2) { const [r, c] = a.shape; return Array.from({ length: r }, (_, i) => a.data.slice(i * c, (i + 1) * c).join('').trim()); }
  if (a.data.every(x => typeof x === 'string')) return a.data.join('').trim().split(/\s+/).filter(Boolean);
  return a.data.map(x => toStr(asArr(x)).trim());
};
const charMatrix = names => { const w = Math.max(0, ...names.map(n => [...n].length)); return new Arr([names.length, w], names.flatMap(n => [...n.padEnd(w)])); };
const nameClass = v => (!v ? 0 : v.k === 'F' ? 3 : v.k === 'OPV' ? 4 : (v.k === 'A' && asArr(v.v).shape.length === 0 && isNS(asArr(v.v).data[0])) ? 9 : 2);

const sysVar = (get, set, local = true) => ({ get, set, local });
export const SYSVARS = {
  '⎕IO': sysVar(() => scalar(sys.IO), (I, v) => { const x = scalarNum(v); if (x !== 0 && x !== 1) domain(); sys.IO = x; }),
  '⎕ML': sysVar(() => scalar(sys.ML), (I, v) => { sys.ML = scalarNum(v); }),
  '⎕CT': sysVar(() => scalar(sys.CT), (I, v) => { sys.CT = scalarNum(v); }),
  '⎕PP': sysVar(() => scalar(sys.PP), (I, v) => { const x = Math.round(scalarNum(v)); sys.PP = Math.max(1, Math.min(17, x)); }),
  '⎕RL': sysVar(() => scalar(sys.RL), (I, v) => { sys.RL = Math.max(1, Math.round(scalarNum(v))); }),
  '⎕DIV': sysVar(() => scalar(sys.DIV), (I, v) => { sys.DIV = scalarNum(v); }),
  '⎕A': sysVar(() => S('ABCDEFGHIJKLMNOPQRSTUVWXYZ')),
  '⎕D': sysVar(() => S('0123456789')),
  '⎕NULL': sysVar(() => scalar(null)),
  '⎕TS': sysVar(() => { const d = new Date(); return vec([d.getFullYear(), d.getMonth() + 1, d.getDate(), d.getHours(), d.getMinutes(), d.getSeconds(), d.getMilliseconds()]); }),
  '⎕AI': sysVar(() => vec([0, 0, Math.round(performance.now ? performance.now() : 0), 0])),
  '⎕EN': sysVar(I => scalar(I.lastError ? I.lastError.en : 0)),
  '⎕DM': sysVar(I => (I.lastError ? vec([S(I.lastError.message.split(':')[0]), S(I.lastError.message), S('')]) : vec([]))),
  '⎕DMX': sysVar(I => { const n = new NS(I.root); const e = I.lastError; n.vars.set('EN', { k: 'A', v: scalar(e ? e.en : 0) }); n.vars.set('Message', { k: 'A', v: S(e ? (e.message.split(': ')[1] || '') : '') }); n.vars.set('EM', { k: 'A', v: S(e ? e.message.split(':')[0] : '') }); return scalar(n); }),
  '⎕THIS': sysVar((I, ctx) => scalar(ctx.ns)),
  '⎕SE': sysVar(I => { if (!I.se) I.se = new NS(null, '⎕SE'); return scalar(I.se); }),
  '⎕AV': sysVar(() => S(Array.from({ length: 256 }, (_, i) => String.fromCharCode(i)).join(''))),
  '⎕LC': sysVar(() => vec([])),
  '⎕WSID': sysVar(I => S(I.wsid || 'CLEAR WS'), (I, v) => { I.wsid = toStr(v); }),
};

const fn = (name, m, d) => new Fn(name, m, d);
export const SYSFNS = {
  '⎕NS': (I, ctx) => fn('⎕NS', w => {
    const n = new NS(ctx.ns);
    const names = asArr(w).data.length ? nameList(w) : [];
    for (const nm of names) { const v = I.lookup(nm, ctx); if (v) n.vars.set(nm.split('.').pop(), v); }
    return scalar(n);
  }, (a, w) => { const nm = toStr(a); const n = new NS(ctx.ns, nm); ctx.ns.vars.set(nm, { k: 'A', v: scalar(n) }); return scalar(n); }),
  '⎕NL': (I, ctx) => fn('⎕NL', w => {
    const ks = intVec(w).map(Math.abs);
    const names = [...ctx.ns.vars.entries()].filter(([, v]) => ks.includes(nameClass(v))).map(([k]) => k).sort();
    return charMatrix(names);
  }, null),
  '⎕NC': (I, ctx) => fn('⎕NC', w => {
    const a = asArr(w), single = a.shape.length <= 1 && a.data.every(x => typeof x === 'string');
    const names = single ? [toStr(a).trim()] : nameList(a);
    const cls = names.map(nm => { if (nm.startsWith('⎕')) return SYSVARS[nm] ? 2 : SYSFNS[nm] ? 3 : 0; try { const v = nm.includes('.') ? (() => { const r = I.resolvePath(nm, ctx); return r.cont.vars.get(r.name); })() : I.lookup(nm, ctx); return nameClass(v); } catch (e) { return 0; } });
    return single ? scalar(cls[0]) : vec(cls);
  }, null),
  '⎕EX': (I, ctx) => fn('⎕EX', w => {
    const names = asArr(w).shape.length <= 1 && asArr(w).data.every(x => typeof x === 'string') ? [toStr(w).trim()] : nameList(w);
    const r = names.map(nm => { if (ctx.frame) for (let f = ctx.frame; f; f = f.parent) if (f.vars.delete(nm)) return 1; return +ctx.ns.vars.delete(nm) || 1; });
    return r.length === 1 ? scalar(r[0]) : vec(r);
  }, null),
  '⎕SIGNAL': (I) => fn('⎕SIGNAL', w => signal(null, w), (a, w) => signal(a, w)),
  '⎕UCS': () => fn('⎕UCS', w => { w = asArr(w); return new Arr(w.shape.slice(), w.data.map(x => (typeof x === 'string' ? x.codePointAt(0) : typeof x === 'number' ? String.fromCodePoint(x) : domain()))); }, null),
  '⎕C': () => fn('⎕C', w => caseMap(w, 0), (a, w) => caseMap(w, scalarNum(a))),
  '⎕JSON': (I, ctx) => { const f = fn('⎕JSON', w => (isStrArr(asArr(w)) && asArr(w).shape.length <= 1 ? jsonImport(I, ctx, toStr(w)) : jsonExport(w)), (a, w) => (scalarNum(a) === 0 ? jsonImport(I, ctx, toStr(w)) : jsonExport(w))); return f; },
  // ⎕MATLAB 'x' gives the MATLAB tab's variable x; 'x' ⎕MATLAB value sets it
  '⎕MATLAB': () => fn('⎕MATLAB', w => {
    const M = matlabInterp(); if (!M) err(6, 'VALUE ERROR: the MATLAB tab is not available');
    const nm = toStr(w).trim(), v = M.base.vars.get(nm); if (!v) err(6, `VALUE ERROR: MATLAB has no variable ${nm}`);
    return toApl(v);
  }, (a, w) => {
    const M = matlabInterp(); if (!M) err(6, 'VALUE ERROR: the MATLAB tab is not available');
    M.base.vars.set(toStr(a).trim(), toMatlab(w)); return w;
  }),
  '⎕FX': (I, ctx) => fn('⎕FX', w => S(I.defineSource(lineList(w), ctx.ns)), null),
  '⎕NR': (I, ctx) => fn('⎕NR', w => { const v = I.getName(toStr(w).trim(), ctx); const src = v.k === 'F' ? v.f.src : v.src; if (!src) return vec([]); return vec(src.map(l => S(l))); }, null),
  '⎕CR': (I, ctx) => fn('⎕CR', w => { const v = I.getName(toStr(w).trim(), ctx); const src = (v.k === 'F' ? v.f.src : v.src) || []; const W = Math.max(0, ...src.map(l => [...l].length)); return new Arr([src.length, W], src.flatMap(l => [...l.padEnd(W)])); }, null),
  '⎕FMT': () => fn('⎕FMT', w => { const r = formatArr(w); return r.shape.length === 1 ? new Arr([1, r.data.length], r.data) : r; }, null),
  '⎕DL': () => fn('⎕DL', w => w, null),
  '⎕CS': (I, ctx) => fn('⎕CS', w => { const v = asArr(w).data[0]; if (isNS(v)) I.sessionNS = v; return scalar(I.sessionNS || I.root); }, null),
  '⎕NGET': I => fn('⎕NGET', w => { const name = toStr(asArr(w).shape.length === 0 || isStrArr(asArr(w)) ? w : asArr(w).data[0]); const t = I.files.get(name); if (t === undefined) err(22, 'FILE NAME ERROR'); return vec([S(t), S('UTF-8'), vec([10])]); }, null),
  '⎕NPUT': I => fn('⎕NPUT', null, (a, w) => { const content = asArr(a).data[0]; const name = toStr(isStrArr(asArr(w)) ? w : asArr(w).data[0]); const c = asArr(content); const text = isStrArr(c) ? toStr(c) : c.data.map(l => toStr(asArr(l))).join('\n'); I.files.set(name, text); return scalar(text.length); }),
  '⎕NEXISTS': I => fn('⎕NEXISTS', w => scalar(+I.files.has(toStr(w))), null),
  '⎕MKDIR': () => fn('⎕MKDIR', () => scalar(1), () => scalar(1)),
};
SYSVARS['⎕'] = sysVar(() => err(6, 'VALUE ERROR: ⎕ input is not supported'), () => {});

/* ⎕R and ⎕S are operators:  ('pattern' ⎕R 'replacement') text */
export const SYSOPS = {
  '⎕R': (I) => ({ k: 'OPV', dyadic: true, bind: (l, r) => fn('⎕R', w => regexReplace(l, r, w, I), null) }),
  '⎕S': (I) => ({ k: 'OPV', dyadic: true, bind: (l, r) => fn('⎕S', w => regexSearch(l, r, w, I), null) }),
};

function signal(a, w) {
  const codes = intVec(w); if (!codes.length) return vec([]);
  const msg = a ? toStr(a) : undefined;
  throw new AplError(codes[0], msg);
}
function caseMap(w, how) {
  const rec = x => (x instanceof Arr ? new Arr(x.shape.slice(), x.data.map(rec)) : typeof x === 'string' ? (how === 1 ? x.toUpperCase() : x.toLowerCase()) : x);
  return asArr(rec(asArr(w)));
}
const lineList = w => { w = asArr(w); if (w.shape.length === 2) { const [r, c] = w.shape; return Array.from({ length: r }, (_, i) => w.data.slice(i * c, (i + 1) * c).join('')); } return w.data.map(l => toStr(asArr(l))); };

/* ---------- JSON ---------- */
function jsonImport(I, ctx, text) {
  let v; try { v = JSON.parse(text); } catch (e) { err(11, 'DOMAIN ERROR: invalid JSON'); }
  const conv = x => {
    if (x === null) return scalar(null);
    if (typeof x === 'number') return scalar(x);
    if (typeof x === 'boolean') return scalar(+x);
    if (typeof x === 'string') return str(x);
    if (Array.isArray(x)) return vec(x.map(y => asItem(conv(y))));
    const n = new NS(ctx.ns); for (const [k, y] of Object.entries(x)) { const val = conv(y); n.vars.set(k, { k: 'A', v: val }); if (asArr(val).shape.length === 0 && isNS(asArr(val).data[0])) { asArr(val).data[0].name = k; asArr(val).data[0].parent = n; } } return scalar(n);
  };
  return conv(v);
}
function jsonExport(w) {
  const conv = x => {
    if (!(x instanceof Arr)) { if (typeof x === 'string') return x; if (isNS(x)) { const o = {}; for (const [k, v] of x.vars) if (v.k === 'A') o[k] = conv(asArr(v.v)); return o; } if (x === null) return null; return x; }
    if (x.shape.length === 0) return conv(x.data[0]);
    if (x.shape.length === 1 && x.data.length && x.data.every(c => typeof c === 'string')) return x.data.join('');
    if (x.shape.length === 1) return x.data.map(conv);
    const c = x.shape[x.shape.length - 1], rows = []; for (let i = 0; i < x.data.length / c; i++) rows.push(conv(new Arr([c], x.data.slice(i * c, (i + 1) * c))));
    return rows;
  };
  return str(JSON.stringify(conv(asArr(w))));
}

/* ---------- regular expressions (PCRE as JavaScript RegExp) ---------- */
function patterns(v) { const a = asArr(v.v !== undefined ? v.v : v); return isStrArr(a) ? [toStr(a)] : a.data.map(x => toStr(asArr(x))); }
const jsRepl = r => r.replace(/\\([0-9])/g, '$$$1').replace(/&/g, '$$&');
function regexReplace(l, r, w, I) {
  const pats = patterns(l), reps = r.k === 'F' ? null : patterns(r);
  const doOne = s => {
    const re = new RegExp(pats.map(p => `(?:${p})`).join('|'), 'gu');
    if (reps) {
      if (pats.length === 1) return s.replace(new RegExp(pats[0], 'gu'), jsRepl(reps[0]));
      return s.replace(re, m => { const k = pats.findIndex(p => new RegExp(`^(?:${p})$`, 'u').test(m)); return (reps[k] ?? reps[reps.length - 1]).replace(/&/g, m); });
    }
    return s.replace(re, (m, ...rest) => { const ns = new NS(I.root); ns.vars.set('Match', { k: 'A', v: str(m) }); ns.vars.set('Offsets', { k: 'A', v: scalar(rest[rest.length - 2]) }); ns.vars.set('Lengths', { k: 'A', v: scalar(m.length) }); return toStr(r.f.monad(scalar(ns))); });
  };
  w = asArr(w);
  if (isStrArr(w)) return str(doOne(toStr(w)));
  return vec(w.data.map(x => str(doOne(toStr(asArr(x))))));
}
function regexSearch(l, r, w, I) {
  const pats = patterns(l), re = new RegExp(pats.map(p => `(?:${p})`).join('|'), 'gu'), out = [];
  const W = asArr(w), lines = isStrArr(W) ? [toStr(W)] : W.data.map(x => toStr(asArr(x)));
  for (const s of lines) for (const m of s.matchAll(re)) {
    if (r.k === 'F') { const ns = new NS(I.root); ns.vars.set('Match', { k: 'A', v: str(m[0]) }); ns.vars.set('Offsets', { k: 'A', v: scalar(m.index) }); out.push(asItem(r.f.monad(scalar(ns)))); }
    else { const t = patterns(r)[0]; out.push(asItem(str(t.replace(/&/g, m[0]).replace(/\\([0-9])/g, (_, k) => m[+k] || '')))); }
  }
  return vec(out);
}
void _mc; void ERR_UNUSED;
var ERR_UNUSED;
