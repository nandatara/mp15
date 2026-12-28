// The SPICE tab's files: netlists and libraries, kept in this browser. The MATLAB function spice('name.cir') reads them too.
import { EXAMPLES } from './examples.js';
export const FILES = {};
const idb = () => new Promise((res, rej) => { const r = indexedDB.open('mp15-spice', 1); r.onupgradeneeded = () => r.result.createObjectStore('files'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
let ready = null;
export function loadFiles() {
  if (!ready) ready = typeof indexedDB === 'undefined' ? Promise.resolve() : idb().then(db => new Promise(res => { const q = db.transaction('files', 'readonly').objectStore('files').openCursor(); q.onsuccess = () => { const c = q.result; if (c) { if (FILES[c.key] === undefined) FILES[c.key] = c.value; c.continue(); } else res(); }; q.onerror = () => res(); })).catch(() => {});
  return ready;
}
const change = f => (typeof indexedDB === 'undefined' ? Promise.resolve() : idb().then(db => new Promise(res => { const t = db.transaction('files', 'readwrite'); f(t.objectStore('files')); t.oncomplete = t.onerror = () => res(); })).catch(() => {}));
export function putFile(name, text) { FILES[name] = text; return change(s => s.put(text, name)); }
export function dropFile(name) { delete FILES[name]; return change(s => s.delete(name)); }
/** a file by name, ignoring case; .cir may be left out; the built-in examples too */
export function findFile(name) { const n = name.toLowerCase(), k = Object.keys(FILES).find(x => x.toLowerCase() === n) || Object.keys(FILES).find(x => x.toLowerCase() === `${n}.cir`); if (k) return FILES[k]; const e = EXAMPLES.find(x => `${x.id}.cir` === n || x.id === n); return e && e.text; }
export const isNetlist = n => /\.(cir|net|ckt|sp|spi)$/i.test(n);
