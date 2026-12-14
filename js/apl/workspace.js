// Loading an exported Dyalog workspace into MP-15 APL.
// Accepted files (paths as exported from Dyalog):
//   <root>/Name.aplf | .aplo            functions and operators in #
//   <root>/ns/<Space>/Name.aplf | .aplo  functions in namespace #.Space
//   <root>/aplan/<Space or #>/Name.<n>.apla   arrays and namespaces in Dyalog array notation
// Data is loaded first, then functions, so a function always wins over a stale variable of the same name.
import { NS, scalar, asArr, isNS } from './array.js';
import { sys } from './fn.js';

const ensureNS = (I, name) => {
  if (name === '#' || name === '') return I.root;
  const v = I.root.vars.get(name);
  if (v && v.k === 'A' && isNS(asArr(v.v).data[0])) return asArr(v.v).data[0];
  const ns = new NS(I.root, name); I.root.vars.set(name, { k: 'A', v: scalar(ns) }); return ns;
};

/**
 * files: [{ path, text }]. Returns { functions, arrays, failed: [message] }.
 * onProgress(done, total) is called now and then.
 */
export function loadWorkspace(I, files, { io = 0, onProgress } = {}) {
  const fns = [], data = [];
  for (const f of files) {
    const parts = f.path.replace(/\\/g, '/').split('/').filter(Boolean);
    const file = parts[parts.length - 1];
    if (/\.(aplf|aplo)$/.test(file) && file.length > 5) {
      const k = parts.lastIndexOf('ns');
      fns.push({ ns: k >= 0 && k === parts.length - 3 ? parts[k + 1] : '#', file, text: f.text });
    } else if (/\.apla$/.test(file)) {
      const k = parts.lastIndexOf('aplan');
      data.push({ ns: k >= 0 ? parts[k + 1] : '#', name: file.split('.')[0], text: f.text });
    }
  }
  const failed = []; let done = 0; const total = fns.length + data.length;
  const prevIO = sys.IO; sys.IO = io;
  for (const d of data) {
    const ns = ensureNS(I, d.ns);
    try {
      const r = I.executeText(d.text, { frame: null, ns });
      if (r.v && r.v.k === 'A') { const a = asArr(r.v.v); if (a.shape.length === 0 && isNS(a.data[0]) && !a.data[0].name) { a.data[0].name = d.name; a.data[0].parent = ns; } I.bind(ns.vars, d.name, { k: 'A', v: r.v.v }, ns); }
    } catch (e) { failed.push(`${d.ns}.${d.name}: ${e.message}`); }
    if (onProgress && ++done % 50 === 0) onProgress(done, total);
  }
  for (const f of fns) {
    const ns = ensureNS(I, f.ns);
    const lines = f.text.replace(/\r/g, '').split('\n'); while (lines.length && !lines[lines.length - 1].trim()) lines.pop();
    try { I.defineSource(lines, ns); } catch (e) { failed.push(`${f.ns}/${f.file}: ${e.message}`); }
    if (onProgress && ++done % 50 === 0) onProgress(done, total);
  }
  sys.IO = io; void prevIO;
  return { functions: fns.length, arrays: data.length, failed };
}

/**
 * Run a script file into namespace `nsName` (created under # if needed): assignments and dfns, which may
 * span lines until their brackets close, and traditional functions between ∇ lines.
 */
export function loadScript(I, nsName, text) {
  const lines = text.replace(/\r/g, '').split('\n');
  // a Dyalog namespace script names its own namespace
  const head = lines.findIndex(l => l.trim());
  const m0 = head >= 0 && /^\s*:Namespace\s+([A-Za-z_∆⍙][\w∆⍙]*)/i.exec(lines[head]);
  if (m0) { nsName = m0[1]; lines[head] = ''; const end = lines.map(l => /^\s*:EndNamespace/i.test(l)).lastIndexOf(true); if (end >= 0) lines[end] = ''; }
  const ns = ensureNS(I, nsName), failed = [];
  const depth = s => { let d = 0, q = false; for (const c of s) { if (c === "'") q = !q; else if (!q) { if (c === '⍝') break; if ('({['.includes(c)) d++; else if (')}]'.includes(c)) d--; } } return d; };
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim() || /^\s*⍝/.test(line)) { i++; continue; }
    if (/^\s*∇/.test(line)) {
      const body = [line.replace(/^\s*∇\s*/, ' ')]; i++;
      while (i < lines.length && !/^\s*∇\s*$/.test(lines[i])) body.push(lines[i++]);
      i++;
      try { I.defineSource(body, ns); } catch (e) { failed.push(`${nsName}: ${body[0].trim()}: ${e.message}`); }
      continue;
    }
    const chunk = [line]; let d = depth(line); i++;
    while (d > 0 && i < lines.length) { chunk.push(lines[i]); d += depth(lines[i]); i++; }
    try {
      const src = chunk.join('\n'), m = /^\s*([A-Za-z_∆⍙][\w∆⍙¯]*)\s*←\s*\{/.exec(src);
      I.executeText(src, { frame: null, ns }, true);
      if (m) { const v = ns.vars.get(m[1]); if (v && v.k === 'F') v.f.src = chunk; }
    } catch (e) { failed.push(`${nsName}: ${chunk[0].trim().slice(0, 60)}: ${e.message}${e.where ? ' — ' + e.where : ''}`); }
  }
  return failed;
}
