// Meanings from the Sanskrit Dictionary (skd.gtnmtn.org/v2), read straight from its data on GitHub (nandatara/skd-data, v2/).
// Only what a lookup needs is fetched: the small index of shards, one shard of headwords, one text chunk per dictionary used.
const params = new URLSearchParams(typeof location === 'undefined' ? '' : location.search);
let saved = null; try { saved = localStorage.getItem('mp15-skd-data'); } catch (e) { /* none */ }
/** the data folder: ?skd=…, or localStorage 'mp15-skd-data', or the GitHub copy */
const DATA = params.get('skd') || saved || 'https://raw.githubusercontent.com/nandatara/skd-data/main/v2';
/** the dictionary app; a word opens at SKD + '#w=' + SLP1, and an inflected form is analysed there */
export const SKD = 'https://skd.gtnmtn.org/v2/';
export const skdUrl = slp => `${SKD}#w=${encodeURIComponent(slp)}`;
/** the dictionaries a short gloss is taken from, in this order */
const PREFER = ['ap90', 'mw', 'md', 'cae', 'mw72', 'ben', 'wil', 'shs', 'aptehindi', 'vcp', 'skd'];

const cache = new Map();
function getJSON(url) {
  if (!cache.has(url)) cache.set(url, fetch(url).then(r => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json(); }).catch(e => { cache.delete(url); throw e; }));
  return cache.get(url);
}
const NASAL = { k: 'N', K: 'N', g: 'N', G: 'N', c: 'Y', C: 'Y', j: 'Y', J: 'Y', w: 'R', W: 'R', q: 'R', Q: 'R', t: 'n', T: 'n', d: 'n', D: 'n', p: 'm', P: 'm', b: 'm', B: 'm' };
/** the same keys as the dictionary: anusvāra before a stop as the class nasal; then length, retroflex, sibilants and nasals ignored */
const normSlp = s => s.replace(/[~']/g, '').replace(/M(?=[kKgGcCjJwWqQtTdDpPbB])/g, (m, o, str) => NASAL[str[o + 1]]);
const LOOSE = { A: 'a', I: 'i', U: 'u', F: 'f', X: 'x', w: 't', W: 'T', q: 'd', Q: 'D', R: 'n', N: 'n', Y: 'n', M: 'm', S: 's', z: 's', H: 'h', L: 'l' };
const loose = s => s.replace(/[AIUFXwWqQRNYMSzHL]/g, c => LOOSE[c]).replace(/f/g, 'ri').replace(/x/g, 'lri');
function shardOf(first, key) { let lo = 0, hi = first.length - 1, k = 0; while (lo <= hi) { const m = (lo + hi) >> 1; if (first[m] <= key) { k = m; lo = m + 1; } else hi = m - 1; } return k; }

/**
 * look up a headword (SLP1). Resolves to null when no dictionary has it, else
 * { slp, deva, dicts: number, gloss: { code, name, text } | null, url }
 */
export async function lookup(slp) {
  const s = normSlp(slp), key = loose(s);
  const [I, cat] = await Promise.all([getJSON(`${DATA}/index/sa.json`), getJSON(`${DATA}/catalog.json`)]);
  const rows = await getJSON(`${DATA}/index/sa-${shardOf(I.first, key)}.json`);
  const row = rows.find(r => r[0] === s);
  if (!row) return null;
  const refs = Object.fromEntries(row[2].split('|').map(p => { const [c, ids] = p.split(':'); return [c, ids.split(',')]; }));
  const code = PREFER.find(c => refs[c]), d = code && cat.dicts.find(x => x.code === code);
  let gloss = null;
  if (d) {
    const n = +refs[code][0]; let lo = 0, hi = d.starts.length - 1, k = 0;
    while (lo <= hi) { const m = (lo + hi) >> 1; if (d.starts[m] <= n) { k = m; lo = m + 1; } else hi = m - 1; }
    const e = (await getJSON(`${DATA}/text/${code}/${k}.json`))[refs[code][0]];
    const t = String(Array.isArray(e) ? e[0] : e ?? '').replace(/<[^>]+>/g, ' ').replace(/\{[^}]*\}/g, ' ').replace(/--\d+/g, ' ').replace(/\s?--(?=\S)/g, ' — ').replace(/\s+/g, ' ').trim();
    if (t) gloss = { code, name: d.name, text: t.length > 320 ? t.slice(0, 320).replace(/\s\S*$/, '') + ' …' : t };
  }
  return { slp: s, deva: row[1], dicts: Object.keys(refs).length, gloss, url: skdUrl(s) };
}
