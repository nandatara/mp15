// The गीता tab: the Bhagavad Gītā verse by verse, with every word analysed. The text, word-by-word meanings and
// analyses come from the Interactive Bhagavad Gita (data/gita/, exported by its tools/export_calc.py); a word's
// declension or conjugation, with its derivation, opens in the Sanskrit tab, and its meanings in the Dictionary tab.
// Recitation, translations and commentaries stay in the Gita app, which every verse links to.
const GITA_URL = 'https://gita.gtnmtn.org/';
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const DIG = n => String(n).replace(/\d/g, d => '०१२३४५६७८९'[d]);
const IAST = { A: 'ā', I: 'ī', U: 'ū', f: 'ṛ', F: 'ṝ', x: 'ḷ', E: 'ai', O: 'au', K: 'kh', G: 'gh', N: 'ṅ', C: 'ch', J: 'jh', Y: 'ñ', w: 'ṭ', W: 'ṭh', q: 'ḍ', Q: 'ḍh',
  R: 'ṇ', T: 'th', D: 'dh', P: 'ph', B: 'bh', S: 'ś', z: 'ṣ', M: 'ṃ', H: 'ḥ' };
const slpToIast = s => [...String(s)].map(c => IAST[c] ?? c).join('');
const KIND = { noun: 'noun · सुबन्त', pronoun: 'pronoun · सर्वनाम', compound: 'compound · समास', verb: 'verb · तिङन्त', avyaya: 'indeclinable · अव्यय', krt: 'kṛdanta · कृदन्त', verbpart: 'verbal form' };
const GEN = { m: 'PUMS', f: 'STRI', n: 'NAPUMSAKA' };

let st = { c: 1, v: 1, anvaya: false, deva: false, word: '' };
try { Object.assign(st, JSON.parse(localStorage.getItem('mp15-gita') || '{}')); } catch (e) { /* none */ }
const keep = () => { try { localStorage.setItem('mp15-gita', JSON.stringify(st)); } catch (e) { /* quota */ } };

const cache = new Map();
const getJSON = f => { if (!cache.has(f)) cache.set(f, fetch(new URL(`../../data/gita/${f}`, import.meta.url)).then(r => { if (!r.ok) throw new Error(`${f}: HTTP ${r.status}`); return r.json(); }).catch(e => { cache.delete(f); throw e; })); return cache.get(f); };

/** #gita/2/47 or #gita/2/47/karmaṇi: open the tab at that verse (and word); true when the hash was one */
export function gitaRoute(hash) {
  const m = /^#gita\/(\d{1,2})\/(\d{1,3})(?:\/(.+))?$/.exec(hash || ''); if (!m) return false;
  st.c = +m[1]; st.v = +m[2]; st.word = m[3] ? decodeURIComponent(m[3]) : ''; keep(); return true;
}

export function mountGita(root) {
  root.innerHTML = `<div class="gita">
    <div class="gbar">
      <h2>श्रीमद्भगवद्गीता</h2>
      <button type="button" class="gnav" id="gPrev" title="Previous verse">‹</button>
      <select id="gCh" aria-label="Chapter"></select>
      <select id="gVs" aria-label="Verse"></select>
      <button type="button" class="gnav" id="gNext" title="Next verse">›</button>
      <a id="gApp" class="gapp" target="_blank" rel="noopener">Recitation, translations, commentaries ↗</a>
    </div>
    <div id="gOut"><p class="ghint">Loading…</p></div>
  </div>`;
  const $ = s => root.querySelector(s), out = $('#gOut');
  let index = [], verse = null;

  async function start() {
    try { index = await getJSON('index.json'); } catch (e) { out.innerHTML = `<p class="gerr">The Gita data could not be loaded: ${esc(e.message)}</p>`; return; }
    $('#gCh').innerHTML = index.map(x => `<option value="${x.c}">${x.c}. ${esc(x.hi)} — ${esc(x.en)}</option>`).join('');
    $('#gCh').onchange = () => { st.c = +$('#gCh').value; st.v = 1; st.word = ''; show(); };
    $('#gVs').onchange = () => { st.v = +$('#gVs').value; st.word = ''; show(); };
    $('#gPrev').onclick = () => step(-1); $('#gNext').onclick = () => step(1);
    show();
  }
  function step(d) {
    const n = index.find(x => x.c === st.c)?.n || 1;
    st.v += d; st.word = '';
    if (st.v < 1) { if (st.c > 1) { st.c--; st.v = index.find(x => x.c === st.c).n; } else st.v = 1; }
    if (st.v > n) { if (st.c < index.length) { st.c++; st.v = 1; } else st.v = n; }
    show();
  }
  async function show() {
    keep();
    const ch = index.find(x => x.c === st.c) || index[0]; st.c = ch.c;
    $('#gCh').value = String(st.c);
    $('#gVs').innerHTML = Array.from({ length: ch.n }, (_, i) => `<option value="${i + 1}">${st.c}.${i + 1}</option>`).join('');
    st.v = Math.min(Math.max(1, st.v), ch.n); $('#gVs').value = String(st.v);
    $('#gApp').href = `${GITA_URL}#${st.c}.${st.v}`;
    let verses;
    try { verses = await getJSON(`chapter-${st.c}.json`); } catch (e) { out.innerHTML = `<p class="gerr">${esc(e.message)}</p>`; return; }
    verse = verses.find(x => x.v === `${st.c}:${st.v}`) || verses[st.v - 1];
    draw();
  }
  function draw() {
    const v = verse; if (!v) { out.innerHTML = '<p class="ghint">No such verse.</p>'; return; }
    const words = st.anvaya ? v.an : v.pc, devas = st.anvaya ? v.ans : v.pcs;
    out.innerHTML = `
      <div class="gverse">
        ${v.sa.map((l, i) => `<p class="gsa" lang="sa">${esc(l)}${i === v.sa.length - 1 ? ` ॥ ${DIG(st.c)}.${DIG(st.v)} ॥` : ''}</p>`).join('')}
        <p class="giast">${esc(v.iast)}</p>
        ${v.wm ? `<details class="gwm"><summary>Word by word</summary><p>${esc(v.wm)}</p></details>` : ''}
      </div>
      <div class="gwords">
        <div class="gwhead"><span>${st.anvaya ? `Anvaya (prose order)${v.av ? ` · verses ${esc(v.av)}` : ''}` : 'Padaccheda (word split)'}</span>
          <button type="button" id="gScript">${st.deva ? 'IAST' : 'देवनागरी'}</button>
          <button type="button" id="gOrder">${st.anvaya ? 'Padaccheda' : 'Anvaya'}</button></div>
        <div class="gchips">${(words || []).map((w, i) => `<button type="button" class="gchip" data-w="${esc(w)}"${st.deva ? ' lang="sa"' : ''}>${esc(st.deva ? (devas[i] || w) : w)}</button>`).join('') || '<span class="ghint">No word split for this verse.</span>'}</div>
        <div id="gWord" class="gword"><p class="ghint">Click a word to see its analysis.</p></div>
      </div>`;
    $('#gScript').onclick = () => { st.deva = !st.deva; keep(); draw(); };
    $('#gOrder').onclick = () => { st.anvaya = !st.anvaya; keep(); draw(); };
    out.querySelector('.gchips').onclick = e => { const b = e.target.closest('.gchip'); if (b) pick(b.dataset.w); };
    if (st.word) pick(st.word);
  }
  function pick(w) {
    st.word = w; keep();
    out.querySelectorAll('.gchip').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.w === w)));
    const a = verse.w[w], box = $('#gWord');
    const i = (st.anvaya ? verse.an : verse.pc).indexOf(w), deva = (st.anvaya ? verse.ans : verse.pcs)[i] || a?.slp || w;
    if (!a) { box.innerHTML = `<p class="ghint">No analysis for ${esc(w)}.</p>`; return; }
    const form = (a.slp || '').replace(/M$/, 'm');
    const card = p => {
      const G = p.G || GEN[(p.labels?.[0] || '..m').split('.')[2]];
      const table = p.k === 'verb' ? `#skt/conj/${p.ref}/${p.lak}/${p.pada}${p.pre ? '' : '/' + encodeURIComponent(form)}`
        : ['noun', 'pronoun', 'compound'].includes(p.k) ? `#skt/decl/${encodeURIComponent(p.stem)}/${G}/${encodeURIComponent(form)}` : '';
      return `<section class="gparse">
        <div class="gph"><span class="gkind k-${p.k}">${KIND[p.k] || esc(p.k)}</span>${p.ok ? '<span class="gok" title="Calculator+\'s engine derives this form">✓ derived</span>' : ''}</div>
        ${p.k === 'avyaya' ? '' : `<p class="gstem"><b lang="sa">${['verb', 'verbpart', 'krt'].includes(p.k) ? '√' : ''}${esc(p.deva)}</b> <i>${esc(slpToIast(p.stem))}</i>${p.gloss ? ` — ${esc(p.gloss)}` : ''}</p>`}
        ${(p.text || []).length ? `<ul class="glab">${p.text.map((t, i) => `<li>${p.src === 'dcs' && p.text.length > 1 && i === 0 ? `<b>${esc(t)}</b> <span>← in this verse</span>` : esc(t)}</li>`).join('')}</ul>` : ''}
        ${p.members ? `<p class="gmem">Members: ${p.members.map(m => `<a href="#dict/sa/${encodeURIComponent(m.stem)}" title="${esc(m.gloss)}" lang="sa">${esc(m.deva)}</a>`).join(' + ')}</p>` : ''}
        <p class="gact">${table ? `<a href="${table}">${p.k === 'verb' ? 'Conjugation' : 'Declension'} and derivation</a>` : ''}
          ${p.k !== 'avyaya' || p.dicts ? `<a href="#dict/sa/${encodeURIComponent(p.stem)}">Dictionary</a>` : ''}</p>
      </section>`;
    };
    box.innerHTML = `<div class="gwh"><h3 lang="sa">${esc(deva)}</h3><span>${esc(w)}</span></div>
      ${a.m ? `<p class="gmean"><span>In this verse</span> ${esc(a.m)}</p>` : ''}
      ${a.p.length > 1 ? `<p class="ghint">${a.p.length} possible readings; the first ${a.p[0].src === 'dcs' ? 'is the one in this verse' : 'fits this verse best'}.</p>` : ''}
      ${a.p.length ? a.p.map(card).join('') : `<p class="ghint">Not analysed automatically. <a href="#dict/sa/${encodeURIComponent(a.slp || w)}">Look it up in the Dictionary</a></p>`}
      ${a.p[0]?.src === 'dcs' ? '<p class="ghint">Reading in this verse: <a href="https://github.com/OliverHellwig/sanskrit" target="_blank" rel="noopener">Digital Corpus of Sanskrit</a> (O. Hellwig), CC BY 4.0.</p>' : ''}`;
  }
  start();
}
