// Lexicon (lex.gtnmtn.org): English ↔ French, German, Spanish, Russian from Wiktionary, read in small pieces from
// its data on GitHub (nandatara/lex-data, v1/), the same way the Lexicon site reads it.
const params = new URLSearchParams(typeof location === 'undefined' ? '' : location.search);
const DATA = params.get('lex') || 'https://raw.githubusercontent.com/nandatara/lex-data/main/v1';
export const LEX = 'https://lex.gtnmtn.org/';
export const lexUrl = (l, toL, w) => `${LEX}#${toL ? 'en-' : ''}${l}/${encodeURIComponent(w)}`;
export const LANGS = { fr: ['French', 'Français'], de: ['German', 'Deutsch'], es: ['Spanish', 'Español'], ru: ['Russian', 'Русский'] };

const cache = new Map();
function getJSON(url) {
  if (!cache.has(url)) cache.set(url, fetch(url).then(r => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json(); }).catch(e => { cache.delete(url); throw e; }));
  return cache.get(url);
}
/** the search key, as build_lex.py makes it: lower case, accents, stress marks and ё folded */
const FOLD = { 'ß': 'ss', 'œ': 'oe', 'æ': 'ae', 'ø': 'o', 'ł': 'l', 'đ': 'd', 'ı': 'i' };
export function fold(s) {
  s = s.toLowerCase().normalize('NFD').replace(/\p{Mn}/gu, '');
  return [...s].map(c => FOLD[c] ?? c).join('').replace(/[\s\-‐’'.]+/g, ' ').trim();
}
/** Russian stress marks off (иду́ → иду); other words unchanged */
export const bare = s => (/[\u0400-\u04FF]/.test(s) ? s.normalize('NFD').replace(/[\u0301\u0300]/g, '').normalize('NFC') : s);

function shardOf(first, key) { let lo = 0, hi = first.length - 1, k = 0; while (lo <= hi) { const m = (lo + hi) >> 1; if (first[m] <= key) { k = m; lo = m + 1; } else hi = m - 1; } return k; }
const index = (folder, name) => getJSON(`${DATA}/${folder}/${name}.json`);
async function rowsFor(folder, name, s) {
  const I = await index(folder, name), key = fold(s), out = [];
  for (let k = shardOf(I.first, key); k < I.shards; k++) {
    for (const r of await getJSON(`${DATA}/${folder}/${name}-${k}.json`)) { const rk = fold(r[0]); if (rk === key) out.push(r); else if (rk > key) return out; }
  }
  return out;
}
export async function prefix(l, toL, s, n = 8) {
  const folder = toL ? `en-${l}` : l, I = await index(folder, 'index'), key = fold(s), out = [];
  for (let k = shardOf(I.first, key); k < I.shards && out.length < n; k++) {
    for (const r of await getJSON(`${DATA}/${folder}/index-${k}.json`)) { const rk = fold(r[0]); if (rk < key) continue; if (!rk.startsWith(key)) return out; out.push(r[0]); if (out.length >= n) return out; }
  }
  return out;
}
let CAT = null;
async function entry(l, id) {
  CAT = CAT || await getJSON(`${DATA}/catalog.json`);
  const starts = CAT.langs[l].starts; let lo = 0, hi = starts.length - 1, k = 0;
  while (lo <= hi) { const m = (lo + hi) >> 1; if (starts[m] <= id) { k = m; lo = m + 1; } else hi = m - 1; }
  return (await getJSON(`${DATA}/${l}/text/${k}.json`))[id];
}

/**
 * look up a word of language l. Resolves to null, or
 * { word, entries, form: [{lemma, labels}] when s is an inflected form, also: [{lemma, label}] when a headword is also a form }
 */
export async function lookupWord(l, s) {
  const [heads, forms] = await Promise.all([rowsFor(l, 'index', s), rowsFor(l, 'forms', s).catch(() => [])]);
  const exact = heads.filter(r => r[0] === s || bare(r[0]) === bare(s));
  const fExact = forms.filter(f => f[0] === s || bare(f[0]) === bare(s));
  let show = exact, form = null;
  const fUse = fExact.length ? fExact : heads.length ? [] : forms;
  if (!show.length && fUse.length) {
    const lemmas = [...new Set(fUse.map(f => f[1]))];
    show = (await Promise.all(lemmas.map(w => rowsFor(l, 'index', w)))).flat().filter(r => lemmas.includes(r[0]));
    form = lemmas.map(w => ({ lemma: w, labels: fUse.filter(f => f[1] === w).flatMap(f => f[3]).slice(0, 4) }));
  }
  if (!show.length) show = heads;
  if (!show.length) return null;
  const entries = await Promise.all(show.flatMap(r => r[1]).map(id => entry(l, id)));
  const also = form ? [] : (exact.length ? fExact : forms).filter(f => f[1] !== show[0][0]).map(f => ({ lemma: f[1], label: f[3][0] || '' }));
  return { word: show[0][0], entries, form, also };
}
/** English → l: { word, groups: [{pos, sense, words: [[w, tags]]}], fromGlosses: [[w, gloss, pos]] } or null */
export async function lookupEnglish(l, s) {
  const rows = await rowsFor(`en-${l}`, 'index', s);
  const exact = rows.filter(r => r[0] === s), lower = rows.filter(r => r[0].toLowerCase() === s.toLowerCase());
  const use = exact.length ? exact : lower.length ? lower : rows;
  if (!use.length) return null;
  const items = use.flatMap(r => r[1]), groups = new Map();
  for (const x of items.filter(x => x[4] === 't')) { const k = `${x[2]}|${x[1]}`; if (!groups.has(k)) groups.set(k, { pos: x[2], sense: x[1], words: [] }); groups.get(k).words.push([x[0], x[3] || []]); }
  return { word: use[0][0], groups: [...groups.values()], fromGlosses: items.filter(x => x[4] === 'g').map(x => [x[0], x[1], x[2]]) };
}
