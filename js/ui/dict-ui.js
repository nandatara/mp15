// The Dictionary tab: the Sanskrit Dictionary (skd.gtnmtn.org/v2) and Lexicon (lex.gtnmtn.org, English ↔ French,
// German, Spanish, Russian) in one search box, read straight from their data on GitHub. Sanskrit words open their
// declension or conjugation in the Sanskrit tab; every result links to the full site.
import { entries as sktEntries, roots as sktRoots, skdUrl } from '../sanskrit/kosha.js';
import { toSlp, slpToIast } from '../sanskrit/translit.js';
import { LANGS, lookupWord, lookupEnglish, prefix, lexUrl, bare } from '../lexicon/lex.js';

// the Interactive Bhagavad Gita: where a Sanskrit word occurs (data/gita/concordance.json, made by the Gita's
// tools/build_grammar.py), each occurrence opening that verse's Grammar Lab
const GITA_URL = 'https://gitatara-extended.netlify.app/';
let gitaConc = null;
const concordance = () => gitaConc || (gitaConc = fetch(new URL('../../data/gita/concordance.json', import.meta.url)).then(r => (r.ok ? r.json() : {})).catch(() => ({})));
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ALL = { sa: ['Sanskrit', 'संस्कृतम्'], ...LANGS };
const EX = { sa: ['dharma', 'kṛṣṇa', 'agni', 'jñāna'], fr: ['aller', 'allions', 'yeux'], de: ['gehen', 'ging', 'Häuser'], es: ['ir', 'fue', 'tengo'], ru: ['идти', 'шёл', 'собаки'] };
let st = { l: 'sa', toL: false, q: '' };
try { Object.assign(st, JSON.parse(localStorage.getItem('mp15-dict') || '{}')); } catch (e) { /* none */ }
const keep = () => { try { localStorage.setItem('mp15-dict', JSON.stringify(st)); } catch (e) { /* quota */ } };

/** #dict/fr/aller, #dict/en-fr/go, #dict/sa/rAma: open the tab at that word; true when the hash was one */
export function dictRoute(hash) {
  const m = /^#dict\/(en-)?(sa|fr|de|es|ru)\/(.+)$/.exec(hash || ''); if (!m) return false;
  st.l = m[2]; st.toL = !!m[1] && m[2] !== 'sa'; st.q = decodeURIComponent(m[3]); keep(); return true;
}

export function mountDict(root) {
  root.innerHTML = `<div class="dict">
    <div class="dbar">
      <div class="dlangs" role="group" aria-label="Dictionary">${Object.entries(ALL).map(([l, [, n]]) => `<button type="button" data-l="${l}">${n}</button>`).join('')}</div>
      <button type="button" class="ddir" id="dDir"></button>
    </div>
    <div class="dsearch"><input id="dQ" type="search" autocomplete="off" spellcheck="false" autocapitalize="off" aria-label="Word to look up"><ul id="dSugg" hidden></ul></div>
    <div id="dOut" class="dout"></div>
  </div>`;
  const $ = s => root.querySelector(s), q = $('#dQ'), sugg = $('#dSugg'), out = $('#dOut');
  let token = 0, timer = 0;

  function bar() {
    root.querySelectorAll('.dlangs button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.l === st.l)));
    const n = ALL[st.l][1], dir = $('#dDir');
    dir.hidden = st.l === 'sa';
    dir.innerHTML = st.toL ? `English → ${n} ⇄` : `${n} → English ⇄`;
    q.placeholder = st.l === 'sa' ? 'Devanagari, IAST or SLP1: धर्म · kṛṣṇa · rAma' : st.toL ? 'An English word' : `${ALL[st.l][0]}: ${EX[st.l].join(' · ')}`;
  }
  root.querySelector('.dlangs').onclick = e => { const b = e.target.closest('button[data-l]'); if (!b) return; st.l = b.dataset.l; if (st.l === 'sa') st.toL = false; keep(); bar(); if (q.value.trim()) look(q.value.trim()); else home(); };
  $('#dDir').onclick = () => { st.toL = !st.toL; keep(); bar(); q.value = ''; q.focus(); home(); };
  q.oninput = () => { clearTimeout(timer); timer = setTimeout(suggest, 150); };
  const cyr = s => { if (/[\u0400-\u04FF]/.test(s) && (st.l !== 'ru' || st.toL)) { st.l = 'ru'; st.toL = false; keep(); bar(); } };
  q.onkeydown = e => { if (e.key === 'Enter') { sugg.hidden = true; clearTimeout(timer); cyr(q.value); look(q.value.trim()); } if (e.key === 'Escape') sugg.hidden = true; };
  q.onblur = () => setTimeout(() => { sugg.hidden = true; }, 150);
  sugg.onmousedown = e => { const li = e.target.closest('li'); if (!li) return; e.preventDefault(); q.value = li.dataset.w; sugg.hidden = true; look(li.dataset.w); };
  async function suggest() {
    const s = q.value.trim();
    cyr(s);
    if (!s || st.l === 'sa') { sugg.hidden = true; return; }
    const ws = await prefix(st.l, st.toL, s).catch(() => []);
    if (q.value.trim() !== s) return;
    sugg.innerHTML = ws.map(w => `<li data-w="${esc(w)}">${esc(w)}</li>`).join(''); sugg.hidden = !ws.length;
  }
  // clicks inside the results: a word looks it up here; data-skt opens the Sanskrit tab
  out.onclick = e => {
    const a = e.target.closest('[data-w]');
    if (a) { e.preventDefault(); if (a.dataset.l) { st.l = a.dataset.l; st.toL = a.dataset.to === '1'; keep(); bar(); } q.value = a.dataset.w; look(a.dataset.w); return; }
    const p = e.target.closest('.dplay'); if (p) { new Audio(p.dataset.au).play().catch(() => {}); }
  };

  function home() {
    token++;
    out.innerHTML = `<p class="dhint">Look up a word in the ${st.l === 'sa' ? 'Sanskrit Dictionary (39 dictionaries)' : `Lexicon (${ALL[st.l][0]} ↔ English, from Wiktionary)`}.
      Try ${(st.toL ? ['go', 'house', 'water'] : EX[st.l]).map(w => `<a href="#" data-w="${esc(w)}">${esc(w)}</a>`).join(', ')}.</p>`;
  }
  async function look(s) {
    if (!s) return home();
    st.q = s; keep();
    const t = ++token;
    out.innerHTML = '<p class="dhint">Looking up…</p>';
    try {
      const html = st.l === 'sa' ? await sanskrit(s) : st.toL ? await english(st.l, s) : await word(st.l, s);
      if (t === token) out.innerHTML = html;
    } catch (err) { if (t === token) out.innerHTML = `<p class="derr">The dictionary could not be reached: ${esc(err.message)}</p>`; }
  }

  /* ---------- Sanskrit ---------- */
  async function sanskrit(s) {
    const slp = toSlp(s), r = await sktEntries(slp, 4);
    if (!r) return `<p class="dhint"><b>${esc(s)}</b> is not a headword. It may be an inflected form:
      <a href="${skdUrl(slp)}" target="_blank" rel="noopener">analyse it in the Sanskrit Dictionary ↗</a></p>`;
    const rs = (await sktRoots())[r.slp] || [];
    const G = /A$|I$|U$/.test(r.slp) ? 'STRI' : 'PUMS';
    const acts = [...rs.map(([ref, , padas]) => `<a href="#skt/conj/${ref}/law/${padas[0]}">Conjugation √${esc(r.deva)} ${esc(ref)}</a>`),
      `<a href="#skt/decl/${encodeURIComponent(r.slp)}/${G}">Declension</a>`];
    const occ = [...new Map(((await concordance())[r.slp] || []).map(o => [o[0], o])).values()];      // one link per verse
    const gita = occ.length ? `<p class="dacts">In the Bhagavad Gītā (${occ.length}): ${occ.slice(0, 24).map(([v, w]) =>
      `<a href="${GITA_URL}#${v.replace(':', '.')}/grammar" target="_blank" rel="noopener" title="${esc(w)}">${v.replace(':', '.')}</a>`).join(' · ')}${occ.length > 24 ? ' …' : ''}</p>` : '';
    return `${''}<div class="dhead"><h2 lang="sa">${esc(r.deva)}</h2><span class="dsub">${esc(slpToIast(r.slp))}</span>
        <a class="dext" href="${r.url}" target="_blank" rel="noopener">All ${r.dicts} dictionaries ↗</a></div>
      <p class="dacts">In the Sanskrit tab: ${acts.join(' · ')}</p>${gita}
      ${r.entries.map(d => `<section class="dent"><h3>${esc(d.name)} <small>${esc(d.year)}</small></h3>${d.texts.map(x => `<p>${esc(x.length > 900 ? x.slice(0, 900).replace(/\s\S*$/, '') + ' …' : x)}</p>`).join('')}</section>`).join('')}`;
  }

  /* ---------- Lexicon: a word of L ---------- */
  async function word(l, s) {
    const r = await lookupWord(l, s);
    if (!r) return `<p class="dhint"><b>${esc(s)}</b> was not found in ${ALL[l][0]}, nor as an inflected form. <a href="#" data-w="${esc(s)}" data-l="${l}" data-to="1">Search it as English</a>.</p>`;
    const link = w => `<a href="#" data-w="${esc(bare(w))}">${esc(w)}</a>`;
    const formNote = r.form ? `<div class="dform"><b>${esc(s)}</b> is a form of ${r.form.map(f => `${link(f.lemma)} (${esc(f.labels.join('; '))})`).join(', ')}</div>` : '';
    const also = r.also.length ? `<p class="dsmall">Also a form of ${[...new Map(r.also.map(a => [a.lemma, a])).values()].map(a => `${link(a.lemma)} (${esc(a.label)})`).join(', ')}.</p>` : '';
    return `${formNote}<div class="dhead"><h2 lang="${l}">${esc(r.word)}</h2><span class="dsub">${ALL[l][0]}</span>
        <a class="dext" href="${lexUrl(l, false, r.word)}" target="_blank" rel="noopener">Open in Lexicon ↗</a></div>${also}
      ${r.entries.map(e => entryHTML(l, e, link)).join('')}`;
  }
  function entryHTML(l, e, link) {
    let lastParent = null;
    const senses = (e.s || []).map(x => {
      const g = x.g, parent = g.length > 1 ? g[0] : null;
      const pre = parent && parent !== lastParent ? `<li class="dpar">${esc(parent)}</li>` : ''; lastParent = parent;
      const tags = (x.t || []).map(t => `<span class="dtag">${esc(t.replace(/-/g, ' '))}</span>`).join('');
      const ex = (x.x || []).slice(0, 1).map(([a, b]) => `<div class="dex"><span lang="${l}">${esc(a)}</span>${b ? ` — ${esc(b)}` : ''}</div>`).join('');
      return `${pre}<li>${tags}${x.q ? `<i>(${esc(x.q)})</i> ` : ''}${esc(g[g.length - 1])}${ex}</li>`;
    }).join('');
    const byLab = new Map(); for (const [w, lab] of e.f || []) if (lab) byLab.set(lab, [...(byLab.get(lab) || []), w]);
    const forms = byLab.size ? `<details><summary>${e.p === 'verb' ? 'Conjugation' : 'Inflection'} (${e.f.length} forms)</summary><dl class="dforms">${[...byLab].map(([lab, ws]) => `<dt>${esc(lab)}</dt><dd lang="${l}">${[...new Set(ws)].map(esc).join(', ')}</dd>`).join('')}</dl></details>` : '';
    const syn = e.sy ? `<p class="dsmall">Synonyms: ${e.sy.map(link).join(', ')}</p>` : '';
    return `<section class="dent"><div class="deh"><span class="dpos">${esc(e.p)}</span> <b lang="${l}">${esc(e.h || e.w)}</b>
        ${e.ipa ? `<span class="dipa">${esc(e.ipa)}</span>` : ''}${e.au ? ` <button type="button" class="dplay" data-au="${esc(e.au)}" aria-label="Listen">▶</button>` : ''}</div>
      <ol>${senses}</ol>${syn}${forms}</section>`;
  }

  /* ---------- Lexicon: English → L ---------- */
  async function english(l, s) {
    const r = await lookupEnglish(l, s);
    if (!r) return `<p class="dhint"><b>${esc(s)}</b> has no ${ALL[l][0]} translations here. <a href="#" data-w="${esc(s)}" data-l="${l}" data-to="0">Search it as ${ALL[l][0]}</a>.</p>`;
    const tw = (w, tags) => `<a href="#" data-w="${esc(bare(w))}" data-l="${l}" data-to="0" lang="${l}">${esc(w)}</a>${tags && tags.length ? `<small> ${esc(tags.map(g => ({ masculine: 'm', feminine: 'f', neuter: 'n', plural: 'pl', perfective: 'pf', imperfective: 'impf' }[g] || g)).join(' '))}</small>` : ''}`;
    return `<div class="dhead"><h2>${esc(r.word)}</h2><span class="dsub">English → ${ALL[l][0]}</span>
        <a class="dext" href="${lexUrl(l, true, r.word)}" target="_blank" rel="noopener">Open in Lexicon ↗</a></div>
      ${r.groups.map(g => `<div class="dtr"><span class="dpos">${esc(g.pos)}</span> <span class="dsense">${esc(g.sense || 'general')}</span><div class="dws">${g.words.map(([w, t]) => tw(w, t)).join(' · ')}</div></div>`).join('')}
      ${r.fromGlosses.length ? `<p class="dsmall">${r.groups.length ? 'Also, from' : 'From'} the ${ALL[l][0]} entries:</p>${r.fromGlosses.slice(0, 20).map(([w, gl, pos]) => `<div class="dtr">${tw(w)} <span class="dsense">${esc(pos)} — ${esc(gl)}</span></div>`).join('')}` : ''}`;
  }

  bar();
  if (st.q) { q.value = st.q; look(st.q); } else home();
}
