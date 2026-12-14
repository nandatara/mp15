// Devanagari → SLP1 → IAST, for searching and showing the sūtra texts.
const V = { 'अ': 'a', 'आ': 'A', 'इ': 'i', 'ई': 'I', 'उ': 'u', 'ऊ': 'U', 'ऋ': 'f', 'ॠ': 'F', 'ऌ': 'x', 'ॡ': 'X', 'ए': 'e', 'ऐ': 'E', 'ओ': 'o', 'औ': 'O' };
const M = { 'ा': 'A', 'ि': 'i', 'ी': 'I', 'ु': 'u', 'ू': 'U', 'ृ': 'f', 'ॄ': 'F', 'ॢ': 'x', 'ॣ': 'X', 'े': 'e', 'ै': 'E', 'ो': 'o', 'ौ': 'O' };
const C = { 'क': 'k', 'ख': 'K', 'ग': 'g', 'घ': 'G', 'ङ': 'N', 'च': 'c', 'छ': 'C', 'ज': 'j', 'झ': 'J', 'ञ': 'Y', 'ट': 'w', 'ठ': 'W', 'ड': 'q', 'ढ': 'Q', 'ण': 'R',
  'त': 't', 'थ': 'T', 'द': 'd', 'ध': 'D', 'न': 'n', 'प': 'p', 'फ': 'P', 'ब': 'b', 'भ': 'B', 'म': 'm', 'य': 'y', 'र': 'r', 'ल': 'l', 'व': 'v',
  'श': 'S', 'ष': 'z', 'स': 's', 'ह': 'h', 'ळ': 'L' };
const OTHER = { 'ं': 'M', 'ः': 'H', 'ँ': '~', 'ऽ': "'" };

export function devaToSlp(w) {
  let o = '';
  for (let i = 0; i < w.length; i++) {
    const ch = w[i];
    if (V[ch]) o += V[ch];
    else if (C[ch]) {
      o += C[ch];
      let j = i + 1;
      while ('॒॑'.includes(w[j] || '-')) j++;            // accents sit between a consonant and its vowel sign
      const nx = w[j] || '';
      if (nx === '्') i = j;
      else if (M[nx]) { o += M[nx]; i = j; }
      else o += 'a';
    } else if (M[ch]) o += M[ch];
    else if (OTHER[ch]) o += OTHER[ch];
    else if ('॒॑'.includes(ch)) { /* accents */ }
    else o += ch;
  }
  return o;
}

const IAST = { A: 'ā', I: 'ī', U: 'ū', f: 'ṛ', F: 'ṝ', x: 'ḷ', X: 'ḹ', E: 'ai', O: 'au', K: 'kh', G: 'gh', N: 'ṅ', C: 'ch', J: 'jh', Y: 'ñ',
  w: 'ṭ', W: 'ṭh', q: 'ḍ', Q: 'ḍh', R: 'ṇ', T: 'th', D: 'dh', P: 'ph', B: 'bh', S: 'ś', z: 'ṣ', M: 'ṃ', H: 'ḥ', '~': '̐', "'": 'ʼ', L: 'ḷ' };
export const slpToIast = s => [...s].map(c => IAST[c] ?? c).join('');
export const devaToIast = w => slpToIast(devaToSlp(w));
/** fold IAST to plain lower-case ASCII, for searching without diacritics */
export const fold = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ʼ/g, "'").toLowerCase();
