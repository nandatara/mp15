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
