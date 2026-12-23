// The Sanskrit tab (phase 10f): śabdarūpāṇi, dhāturūpāṇi and the dhātupāṭha, in the design of the
// earlier prototype pages, driven by the APL engine in apl/sanskrit running in this browser.
// Every call goes through Web.apln, which answers in JSON (⎕JSON).
import { Interp } from '../apl/interp.js';
import { asArr, toStr } from '../apl/array.js';
import { sys } from '../apl/fn.js';
import { loadScript } from '../apl/workspace.js';
import { SUTRAS } from '../sanskrit/sutras.js';
import { devaToSlp, devaToIast, fold } from '../sanskrit/translit.js';
import { lookup, skdUrl } from '../sanskrit/kosha.js';

const FILES = ['Varna', 'Rules', 'Sandhi', 'Hal', 'Subanta', 'Dhatu', 'Tinanta', 'Web'];
const CASES = [['प्रथमा', 'Nominative'], ['द्वितीया', 'Accusative'], ['तृतीया', 'Instrumental'], ['चतुर्थी', 'Dative'],
  ['पञ्चमी', 'Ablative'], ['षष्ठी', 'Genitive'], ['सप्तमी', 'Locative'], ['सम्बोधनम्', 'Vocative']];
const CASE_IDS = ['Nom', 'Acc', 'Ins', 'Dat', 'Abl', 'Gen', 'Loc', 'Voc'];
const PERSONS = [['प्रथमपुरुषः', 'third'], ['मध्यमपुरुषः', 'second'], ['उत्तमपुरुषः', 'first']];
const LAKARAS = [['law', 'लट्', 'present'], ['liw', 'लिट्', 'perfect'], ['luw', 'लुट्', 'periphrastic future'],
  ['lfw', 'लृट्', 'future'], ['lew', 'लेट्', 'Vedic subjunctive'], ['low', 'लोट्', 'imperative'], ['laN', 'लङ्', 'imperfect'],
  ['viDiliN', 'विधिलिङ्', 'optative'], ['ASIrliN', 'आशीर्लिङ्', 'benedictive'], ['luN', 'लुङ्', 'aorist'], ['lfN', 'लृङ्', 'conditional']];
const PADA = { P: 'परस्मैपदम्', A: 'आत्मनेपदम्', U: 'उभयपदम्' };
const IT = { S: 'सेट्', A: 'अनिट्', V: 'वेट्' };
const SVARA = { U: 'Udātta (उदात्त)', A: 'Anudātta (अनुदात्त)', S: 'Svarita (स्वरित)', '-': 'none' };
const KARMA = { A: 'Akarmaka (अकर्मक)', S: 'Sakarmaka (सकर्मक)', D: 'Dvikarmaka (द्विकर्मक)', '?': 'not yet audited' };
const txt = v => (Array.isArray(v) ? v.join('') : String(v ?? '')).trim();
const NUM = ['एकवचनम्', 'द्विवचनम्', 'बहुवचनम्'];
const NUM_EN = ['Singular', 'Dual', 'Plural'];

let I = null, ready = null, sutraText = { ...SUTRAS }, dhatus = null;
let st = { view: 'subanta', stem: 'rAma', gender: 'PUMS', root: 'BU', lak: 'law', pada: '', sutra: '1.1.1', showPage: true };
const COMMENTARY = 'https://archive.gtnmtn.org/sutras/';      // the Aṣṭādhyāyī commentaries site: AAPNNN.html
const PAGES = 4516;
// the Explorer's page images (assets/pages/page_N.webp in github.com/nandatara/ashtadhyayi-web), served by its GitHub Pages site;
// if that fails, straight from the repository
const PAGE_SOURCES = ['https://ashtadhyayi.gtnmtn.org/assets/pages/', 'https://raw.githubusercontent.com/nandatara/ashtadhyayi-web/main/assets/pages/'];
let ash = null;                                               // { list, byId, themes, adhikaras }
async function loadAsh() {
  if (ash) return ash;
  const get = async f => { const r = await fetch(new URL(`../../data/ashtadhyayi/${f}`, import.meta.url)); if (!r.ok) throw new Error(`${f}: HTTP ${r.status}`); return r.json(); };
  const [list, themes, adhikaras] = await Promise.all([get('search_index.json'), get('themes.json'), get('adhikaras.json')]);
  list.forEach((s, i) => { s.i = i; s.slp = devaToSlp(s.text); s.iast = devaToIast(s.text); s.fold = fold(s.iast); });
  ash = { list, byId: new Map(list.map(s => [s.id, s])), themes, adhikaras };
  return ash;
}
const num = id => id.split('.').map(Number);
const cmp = (a, b) => { const x = num(a), y = num(b); return x[0] - y[0] || x[1] - y[1] || x[2] - y[2]; };
const within = (id, r) => cmp(id, r.start) >= 0 && cmp(id, r.end) <= 0;
const commentaryUrl = id => { const [a, p, n] = id.split('.'); return `${COMMENTARY}${a}${p}${n.padStart(3, '0')}.html`; };
try { Object.assign(st, JSON.parse(localStorage.getItem('mp15-skt') || '{}')); } catch (e) { /* none */ }
const keep = () => { try { localStorage.setItem('mp15-skt', JSON.stringify(st)); } catch (e) { /* quota */ } };

const esc = t => String(t ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const q = s => `'${String(s).replace(/'/g, "''")}'`;

/** load the engine once, into an interpreter of its own (⎕IO 0) */
function engine() {
  if (ready) return ready;
  ready = (async () => {
    const texts = await Promise.all(FILES.map(async f => {
      const r = await fetch(new URL(`../../apl/sanskrit/${f}.apln`, import.meta.url));
      if (!r.ok) throw new Error(`${f}.apln: HTTP ${r.status}`);
      return r.text();
    }));
    const io = sys.IO;
    try {
      I = new Interp();
      const failed = texts.flatMap(t => loadScript(I, '', t));
      if (failed.length) throw new Error('The engine did not load: ' + failed.join(' '));
    } finally { sys.IO = io; }
    const [ids, texts2] = call('Web.Sutras ⍬');
    ids.forEach((id, i) => { if (!sutraText[id]) sutraText[id] = texts2[i]; });
  })();
  return ready;
}
/** run an APL expression that returns JSON text, and parse it */
function call(expr) {
  const io = sys.IO, ml = sys.ML;
  sys.IO = 0; sys.ML = 1;
  try {
    const r = I.executeText(expr, { frame: null, ns: I.root });
    return JSON.parse(toStr(asArr(r.v.v)));
  } catch (e) {
    throw new Error(e && e.apl ? (e.message + (e.where ? ' — ' + e.where : '')) : (e.message || String(e)));
  } finally { sys.IO = io; sys.ML = ml; }
}

/* ---------- links from outside: #skt/decl/stem/GENDER[/form] and #skt/conj/root-or-ref/lakāra/pada[/form] ---------- */
let pendingForm = '';
/** read such a hash into the tab's state; true when it was one (the caller then shows the Sanskrit tab) */
export function sanskritRoute(hash) {
  const m = /^#skt\/(decl|conj)\/(.+)$/.exec(hash || ''); if (!m) return false;
  const p = m[2].split('/').map(x => decodeURIComponent(x).replace(/[^A-Za-z0-9.~']/g, ''));
  if (m[1] === 'decl') {
    if (!p[0]) return false;
    st.view = 'subanta'; st.stem = p[0]; if (['PUMS', 'STRI', 'NAPUMSAKA'].includes(p[1])) st.gender = p[1]; pendingForm = p[2] || '';
  } else {
    if (!p[0]) return false;
    st.view = 'tinanta'; st.root = p[0];
    if (LAKARAS.some(l => l[0] === p[1])) st.lak = p[1];
    st.pada = ['P', 'A'].includes(p[2]) ? p[2] : ''; pendingForm = p[3] || '';
  }
  keep(); return true;
}

/* ---------- the meaning, from the Sanskrit Dictionary ---------- */
function meaning(box, slp) {
  if (!box) return;
  box.innerHTML = `<span class="kosha-wait">Looking up ${esc(slp)} in the Sanskrit Dictionary…</span>`;
  lookup(slp).then(r => {
    if (box.dataset.for !== slp) return;
    if (!r) { box.innerHTML = `Not a headword in the Sanskrit Dictionary. <a href="${skdUrl(slp)}" target="_blank" rel="noopener">Search there ↗</a>`; return; }
    box.innerHTML = `${r.gloss ? `<b>${esc(r.gloss.name)}:</b> ${esc(r.gloss.text)} ` : ''}<a href="${r.url}" target="_blank" rel="noopener">All ${r.dicts} dictionar${r.dicts === 1 ? 'y' : 'ies'} ↗</a>`;
  }).catch(() => { if (box.dataset.for === slp) box.innerHTML = `The Sanskrit Dictionary could not be reached. <a href="${skdUrl(slp)}" target="_blank" rel="noopener">Open it ↗</a>`; });
}

const VIEWS = [['subanta', 'शब्दरूपाणि', 'Declension'], ['tinanta', 'धातुरूपाणि', 'Conjugation'], ['dhatu', 'धातुपाठः', 'Roots'], ['sutra', 'अष्टाध्यायी', 'Sūtras']];

export function mountSanskrit(root) {
  root.innerHTML = `<div class="skt"><main class="app">
    <header><h1 id="sktTitle"></h1><p class="subtitle" id="sktSub"></p></header>
    <nav aria-label="Sanskrit grammar modules">${VIEWS.map(([id, d, e]) => `<button type="button" data-view="${id}">${d} — ${e}</button>`).join('')}</nav>
    <div id="sktBody"><p class="loading">Loading the Sanskrit engine…</p></div>
  </main></div>`;
  const $ = s => root.querySelector(s);
  root.querySelector('nav').onclick = e => { const b = e.target.closest('[data-view]'); if (b) { st.view = b.dataset.view; keep(); show(); } };

  function show() {
    const [, d, e] = VIEWS.find(v => v[0] === st.view) || VIEWS[0];
    $('#sktTitle').textContent = d;
    $('#sktSub').textContent = { subanta: 'Pāṇinian declension, derived by the sūtras', tinanta: 'Pāṇinian conjugation in all ten lakāras', dhatu: 'Browse the roots; open one to conjugate it', sutra: 'The 3,983 sūtras of Pāṇini, with the commentaries' }[st.view] || e;
    root.querySelectorAll('nav [data-view]').forEach(b => b.setAttribute('aria-current', b.dataset.view === st.view ? 'page' : 'false'));
    Promise.all([engine(), loadAsh()]).then(() => (st.view === 'tinanta' ? tinanta() : st.view === 'dhatu' ? dhatuView() : st.view === 'sutra' ? sutraView() : subanta()))
      .catch(err => { $('#sktBody').innerHTML = `<p class="error">${esc(err.message)}</p>`; });
  }

  /* ---------- derivations: one card per form ---------- */
  function rule(id) {
    return String(id).split(' ').map(part => {
      const s = ash && ash.byId.get(part);
      if (!s) return esc(part) + (sutraText[part] ? ` <em>${esc(sutraText[part])}</em>` : '');
      return `<a href="#" class="sref" data-sutra="${esc(part)}">${esc(part)}</a> <em lang="sa">${esc(s.text)}</em>`;
    }).join(' ');
  }
  root.addEventListener('click', e => {
    const a = e.target.closest('a.sref'); if (!a) return;
    e.preventDefault(); st.sutra = a.dataset.sutra; st.view = 'sutra'; keep(); show(); root.scrollIntoView({ block: 'start', behavior: 'smooth' });
  });
  function cards(title, forms) {
    return `<h2>${title}</h2>` + forms.map(([slp, deva, steps]) => `
      <section class="derivation"><h3>${esc(deva)} <small>${esc(slp)}</small> <a class="kosha-link" href="${skdUrl(slp)}" target="_blank" rel="noopener" title="Open this form in the Sanskrit Dictionary">dictionary ↗</a></h3>
        ${steps.map(([id, t]) => `<p>${esc(t)}${id ? `<strong> — ${rule(id)}</strong>` : ''}</p>`).join('')}
      </section>`).join('');
  }
  const cellHTML = (forms, r, c) => forms.length
    ? `<button class="form-cell" type="button" data-r="${r}" data-c="${c}">${forms.map(f => esc(f[1])).join(' / ')}</button>`
    : '<span class="none">—</span>';
  function wireCells(table, data, label) {
    const panel = $('#derivationPanel');
    table.onclick = e => {
      const b = e.target.closest('.form-cell'); if (!b) return;
      table.querySelectorAll('.form-cell').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
      panel.innerHTML = cards(label(+b.dataset.r, +b.dataset.c), data[+b.dataset.r][+b.dataset.c]);
      panel.hidden = false;
    };
    if (pendingForm) {                                  // opened from a link with a form: select its cell
      const f = pendingForm; pendingForm = '';
      for (let r = 0; r < data.length; r++) for (let c = 0; c < data[r].length; c++) {
        if (data[r][c].some(x => x[0] === f)) { const b = table.querySelector(`.form-cell[data-r="${r}"][data-c="${c}"]`); if (b) { b.click(); b.scrollIntoView({ block: 'center' }); return; } }
      }
    }
  }

  /* ---------- śabdarūpāṇi ---------- */
  function subanta() {
    $('#sktBody').innerHTML = `
      <section class="controls">
        <label>Stem (SLP1)<input id="stemInput" type="text" value="${esc(st.stem)}" spellcheck="false" autocomplete="off"></label>
        <label>Gender<select id="genderSelect">
          <option value="PUMS">Masculine (पुंलिङ्गम्)</option><option value="STRI">Feminine (स्त्रीलिङ्गम्)</option><option value="NAPUMSAKA">Neuter (नपुंसकलिङ्गम्)</option>
        </select></label>
        <button id="loadStem" type="button">Load</button>
        <p class="hint">SLP1: <code>A</code> ā, <code>I</code> ī, <code>f</code> ṛ, <code>R</code> ṇ, <code>z</code> ṣ, <code>S</code> ś, <code>K</code> kh … Try <code>rAjan</code>, <code>mati</code>, <code>nadI</code>, <code>pitf</code>, <code>vAc</code>, <code>manas</code>, <code>tad</code>, <code>asmad</code>.</p>
      </section>
      <section class="declension"><h2 id="stemTitle"></h2><p class="kosha" id="kosha"></p><div id="declensionTable"></div></section>
      <section id="derivationPanel" hidden></section>`;
    $('#genderSelect').value = st.gender;
    const go = () => {
      st.stem = $('#stemInput').value.trim().replace(/[^A-Za-z~]/g, ''); st.gender = $('#genderSelect').value; keep();
      $('#derivationPanel').hidden = true;
      try {
        const [deva, P] = call(`Web.Decl ${q(st.stem)} ${q(st.gender)}`);
        $('#stemTitle').textContent = deva;
        $('#kosha').dataset.for = st.stem; meaning($('#kosha'), st.stem);
        $('#declensionTable').innerHTML = `<table class="declension-table"><thead><tr><th>Case</th>${NUM_EN.map((n, i) => `<th>${NUM[i]}<br><small>${n}</small></th>`).join('')}</tr></thead><tbody>` +
          P.map((row, r) => `<tr><th>${CASES[r][0]}<small>${CASES[r][1]}</small></th>${row.map((f, c) => `<td>${cellHTML(f, r, c)}</td>`).join('')}</tr>`).join('') + '</tbody></table>';
        wireCells($('#declensionTable'), P, (r, c) => `${CASES[r][0]} ${NUM[c]} · ${CASE_IDS[r]} ${NUM_EN[c].toLowerCase()}`);
      } catch (err) { $('#declensionTable').innerHTML = `<p class="error">Unable to decline ${esc(st.stem)}: ${esc(err.message)}</p>`; $('#stemTitle').textContent = ''; }
    };
    $('#loadStem').onclick = go;
    $('#stemInput').onkeydown = e => { if (e.key === 'Enter') go(); };
    $('#genderSelect').onchange = go;
    go();
  }

  /* ---------- dhāturūpāṇi ---------- */
  function tinanta() {
    $('#sktBody').innerHTML = `
      <section class="controls">
        <label>Root (SLP1) or reference<input id="rootInput" type="text" value="${esc(st.root)}" spellcheck="false" autocomplete="off"></label>
        <label>Lakāra<select id="lakSelect">${LAKARAS.map(([v, d, e]) => `<option value="${v}">${d} — ${e}</option>`).join('')}</select></label>
        <label>Pada<select id="padaSelect"><option value="">as in the Dhātupāṭha</option><option value="P">परस्मैपदम्</option><option value="A">आत्मनेपदम्</option></select></label>
        <button id="loadRoot" type="button">Conjugate</button>
        <p class="hint">A name such as <code>BU</code>, <code>gam</code>, <code>kf</code>, <code>dfS</code>, or a Dhātupāṭha reference such as <code>2.60</code> (as), <code>3.1</code> (hu), <code>9.1</code> (krī). Several roots can share a name; the reference picks one. Browse them under धातुपाठः.</p>
      </section>
      <section class="declension"><h2 id="stemTitle"></h2><p class="meta" id="rootMeta"></p><p class="kosha" id="kosha"></p><div id="declensionTable"></div></section>
      <section id="derivationPanel" hidden></section>`;
    $('#lakSelect').value = st.lak; $('#padaSelect').value = st.pada;
    const go = () => {
      st.root = $('#rootInput').value.trim().replace(/[^A-Za-z0-9.~]/g, ''); st.lak = $('#lakSelect').value; st.pada = $('#padaSelect').value; keep();
      $('#derivationPanel').hidden = true;
      const lk = LAKARAS.find(l => l[0] === st.lak);
      try {
        const [[ref, rt, upa, gana, dp, pada, artha], P] = call(`Web.Conj ${q(st.root)} ${q(st.lak)} ${q(st.pada)}`);
        $('#stemTitle').textContent = `${txt(upa)} · ${lk[1]}`;
        if ($('#kosha').dataset.for !== txt(rt)) { $('#kosha').dataset.for = txt(rt); meaning($('#kosha'), txt(rt)); }
        $('#rootMeta').textContent = [ref, txt(rt), `gaṇa ${gana}`, txt(artha), `${PADA[txt(dp)] || txt(dp)}; shown: ${PADA[txt(pada)]}`, st.lak === 'lew' ? 'chandas (Vedic)' : ''].filter(Boolean).join(' · ');
        const empty = P.every(r => r.every(c => !c.length));
        $('#declensionTable').innerHTML = empty ? `<p class="none">No forms: leṭ is made for the thematic gaṇas (1, 4, 6, 10) only.</p>` :
          `<table class="declension-table"><thead><tr><th>Puruṣa</th>${NUM_EN.map((n, i) => `<th>${NUM[i]}<br><small>${n}</small></th>`).join('')}</tr></thead><tbody>` +
          P.map((row, r) => `<tr><th>${PERSONS[r][0]}<small>${PERSONS[r][1]} person</small></th>${row.map((f, c) => `<td>${cellHTML(f, r, c)}</td>`).join('')}</tr>`).join('') + '</tbody></table>';
        wireCells($('#declensionTable'), P, (r, c) => `${lk[1]} ${PERSONS[r][0]} ${NUM[c]}`);
      } catch (err) { $('#declensionTable').innerHTML = `<p class="error">Unable to conjugate ${esc(st.root)}: ${esc(err.message)}</p>`; $('#stemTitle').textContent = ''; $('#rootMeta').textContent = ''; }
    };
    $('#loadRoot').onclick = go;
    $('#rootInput').onkeydown = e => { if (e.key === 'Enter') go(); };
    $('#lakSelect').onchange = go; $('#padaSelect').onchange = go;
    go();
  }

  /* ---------- dhātupāṭha ---------- */
  function dhatuView() {
    if (!dhatus) {
      const [ref, rootS, upaS, upaD, gana, pada, it, artha, upaAcc, rs, ts, karma, note] = call('Web.Dhatus ⍬');
      dhatus = ref.map((r, i) => ({ ref: txt(r), rootSlp1: txt(rootS[i]), upaSlp1: txt(upaS[i]), upadesha: txt(upaAcc[i]) || txt(upaD[i]), upaPlain: txt(upaD[i]),
        gana: gana[i], pada: txt(pada[i]), itClass: txt(it[i]), artha: txt(artha[i]),
        rootSvara: txt(rs[i]), tagSvara: txt(ts[i]), karma: txt(karma[i]), note: txt(note[i]) }));
    }
    const body = $('#sktBody');
    body.innerHTML = `<p id="dhatuStatus"></p>
      <input type="search" id="dSearch" placeholder="Search dhātu, SLP1, reference, meaning, notes" aria-label="Search dhātus">
      <select id="dGana" aria-label="Filter by gaṇa"><option value="">All gaṇas</option></select>
      <select id="dPada" aria-label="Filter by pada"><option value="">All padas</option><option value="P">Parasmaipada</option><option value="A">Ātmanepada</option><option value="U">Ubhayapada</option></select>
      <select id="dIt" aria-label="Filter by iṭ class"><option value="">All iṭ classes</option><option value="S">Seṭ (सेट्)</option><option value="A">Aniṭ (अनिट्)</option><option value="V">Veṭ (वेट्)</option></select>
      <button type="button" id="dReset">Reset filters</button>
      <section class="dhatu-stats" aria-label="Dhātupāṭha statistics"></section>
      <div id="dPager"><button type="button" id="dPrev">Previous</button><span id="dInfo"></span><button type="button" id="dNext">Next</button></div>
      <div id="dhatuDetails" hidden></div>
      <table><thead><tr><th>Reference</th><th>उपदेश</th><th>Root (SLP1)</th><th>अर्थ (Meaning)</th></tr></thead><tbody></tbody></table>`;
    const ganas = [...new Set(dhatus.map(d => d.gana))].sort((a, b) => a - b);
    ganas.forEach(g => $('#dGana').add(new Option(`Gaṇa ${g}`, String(g))));
    const count = (k, v) => dhatus.filter(d => d[k] === v).length;
    body.querySelector('.dhatu-stats').innerHTML =
      `<p>Parasmaipada: ${count('pada', 'P')} | Ātmanepada: ${count('pada', 'A')} | Ubhayapada: ${count('pada', 'U')}</p>` +
      `<p>Seṭ: ${count('itClass', 'S')} | Aniṭ: ${count('itClass', 'A')} | Veṭ: ${count('itClass', 'V')}</p>` +
      `<p class="gana-stats">Gaṇa distribution: ${ganas.map(g => `${g}: ${count('gana', g)}`).join(' | ')}</p>`;
    const tbody = body.querySelector('tbody'), details = $('#dhatuDetails'), pageSize = 25;
    let page = 0, matches = [];
    const hay = d => `${d.ref} ${d.upadesha} ${d.upaPlain} ${d.upaSlp1} ${d.rootSlp1} ${d.artha} ${d.note}`;
    function apply() {
      const s = $('#dSearch').value.trim(), g = $('#dGana').value, p = $('#dPada').value, i = $('#dIt').value;
      matches = dhatus.filter(d => (!s || hay(d).includes(s)) && (!g || String(d.gana) === g) && (!p || d.pada === p) && (!i || d.itClass === i));
      const pages = Math.ceil(matches.length / pageSize);
      page = Math.min(page, Math.max(0, pages - 1));
      tbody.innerHTML = matches.slice(page * pageSize, (page + 1) * pageSize).map(d =>
        `<tr><td>${esc(d.ref)}</td><td><button type="button" data-ref="${esc(d.ref)}">${esc(d.upadesha)}</button></td><td>${esc(d.rootSlp1)}</td><td>${esc(d.artha)}</td></tr>`).join('');
      $('#dPrev').disabled = page === 0; $('#dNext').disabled = page >= pages - 1;
      $('#dInfo').textContent = pages ? ` Page ${page + 1} of ${pages} ` : ' No matches ';
      $('#dhatuStatus').textContent = `${dhatus.length} dhātus loaded — ${matches.length} matches`;
    }
    const refilter = () => { page = 0; details.hidden = true; apply(); };
    $('#dSearch').oninput = refilter; $('#dGana').onchange = refilter; $('#dPada').onchange = refilter; $('#dIt').onchange = refilter;
    $('#dReset').onclick = () => { $('#dSearch').value = $('#dGana').value = $('#dPada').value = $('#dIt').value = ''; refilter(); };
    $('#dPrev').onclick = () => { page--; apply(); }; $('#dNext').onclick = () => { page++; apply(); };
    tbody.onclick = e => {
      const b = e.target.closest('button[data-ref]'); if (!b) return;
      const d = dhatus.find(x => x.ref === b.dataset.ref);
      const fields = [['Reference', d.ref], ['Gaṇa', d.gana], ['Upadeśa', `${d.upadesha} (${d.upaSlp1})`], ['Root (SLP1)', d.rootSlp1],
        ['Artha', d.artha], ['Pada', `${PADA[d.pada] || ''} (${d.pada})`], ['Iṭ class', `${IT[d.itClass] || ''} (${d.itClass})`]];
      const code = (map, v) => (v ? `${map[v] || v} (${v})` : '');
      if (d.rootSvara || d.tagSvara || d.karma) fields.push(['Root accent', code(SVARA, d.rootSvara)], ['Anubandha accent', code(SVARA, d.tagSvara)], ['Karma', code(KARMA, d.karma)]);
      if (d.note) fields.push(['Notes', d.note]);
      const padas = d.pada === 'U' ? ['P', 'A'] : [''];
      details.innerHTML = `<button type="button" class="dhatu-close">✕ Close</button><h3>${esc(d.upadesha)} — ${esc(d.rootSlp1)} (${esc(d.ref)})</h3>
        <dl class="dhatu-fields">${fields.map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`).join('')}</dl>
        <div class="dhatu-actions">${padas.map(p => `<button type="button" class="dbtn" data-conj="${p}">Conjugate${p ? ' — ' + PADA[p] : ''}</button>`).join('')}</div>`;
      details.hidden = false;
      details.querySelector('.dhatu-close').onclick = () => { details.hidden = true; };
      details.querySelectorAll('[data-conj]').forEach(x => { x.onclick = () => { st.root = d.ref; st.pada = x.dataset.conj; st.view = 'tinanta'; keep(); show(); }; });
      details.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    };
    apply();
  }

  /* ---------- अष्टाध्यायी ---------- */
  function sutraView() {
    const { list, byId, themes, adhikaras } = ash;
    if (!byId.has(st.sutra)) st.sutra = '1.1.1';
    const adh = [...new Set(list.map(s => s.id.split('.')[0]))];
    $('#sktBody').innerHTML = `
      <section class="controls ash-controls">
        <label class="ash-search">Search<input id="aSearch" type="search" placeholder="1.1.1, इको यणचि, iko yaṇ, ikoyan" autocomplete="off" spellcheck="false">
          <ul id="aResults" class="ash-results" hidden></ul></label>
        <label>Adhyāya<select id="aAdh">${adh.map(a => `<option value="${a}">अध्यायः ${a}</option>`).join('')}</select></label>
        <label>Pāda<select id="aPada"></select></label>
        <label>Sūtras<select id="aChunk"></select></label>
        <button type="button" id="aIndex">☰ Index</button>
      </section>
      <section id="aIndexPanel" class="ash-index" hidden>
        <div class="ash-tabs"><button type="button" data-tab="themes" aria-pressed="true">प्रकरण — Themes</button><button type="button" data-tab="adhikaras" aria-pressed="false">अधिकार — Domains</button></div>
        <div id="aCards" class="ash-cards"></div>
      </section>
      <section class="declension ash-sutra" id="aSutra"></section>
      <section class="ash-page" id="aPage"></section>
      <section class="ash-list"><h2 id="aListTitle"></h2><ol id="aList"></ol></section>`;
    let page = 0;                                    // the page shown; a sūtra's commentary can run over several pages
    const go = id => { if (!byId.has(id)) return; st.sutra = id; keep(); page = byId.get(id).page; render(); };
    page = byId.get(st.sutra).page;
    function pageView() {
      const box = $('#aPage');
      if (!st.showPage) { box.innerHTML = `<button type="button" class="ash-toggle" data-page="show">Show the page ${page}</button>`; return; }
      const here = list.filter(x => x.page === page), last = [...list].reverse().find(x => x.page <= page);
      box.innerHTML = `<div class="ash-nav">
          <button type="button" data-page="${page - 1}" ${page > 1 ? '' : 'disabled'}>‹ ${page > 1 ? 'page ' + (page - 1) : 'page'}</button>
          <label class="ash-pageno">Page <input type="number" id="aPageNo" min="1" max="${PAGES}" value="${page}"> of ${PAGES}</label>
          <button type="button" data-page="${page + 1}" ${page < PAGES ? '' : 'disabled'}>${page < PAGES ? 'page ' + (page + 1) : 'page'} ›</button>
          <button type="button" class="ash-toggle" data-page="hide">Hide page</button></div>
        <p class="meta">${here.length ? 'On this page: ' + here.map(x => `<a href="#" data-go="${x.id}">${x.id}</a>`).join(', ') : last ? `Continues ${last.id} <a href="#" data-go="${last.id}">(go to it)</a>` : ''}</p>
        <figure class="ash-img"><img alt="Page ${page} of the Aṣṭādhyāyī" loading="lazy" src="${PAGE_SOURCES[0]}page_${page}.webp">${(here[0] || last) ? `<a class="ash-img-link" href="${commentaryUrl((here[0] || last).id)}" target="_blank" rel="noopener" title="Commentaries on ${(here[0] || last).id}" aria-label="Explore the commentaries on ${(here[0] || last).id}"></a>` : ''}</figure>`;
      const img = box.querySelector('img');
      let k = 0;
      img.onerror = () => {
        if (++k < PAGE_SOURCES.length) { img.src = `${PAGE_SOURCES[k]}page_${page}.webp`; return; }
        img.closest('figure').innerHTML = `<p class="error">The page image could not be loaded here. <a href="${PAGE_SOURCES[0]}page_${page}.webp" target="_blank" rel="noopener">Open page ${page}</a></p>`;
      };
      box.querySelector('#aPageNo').onchange = e => { const n = +e.target.value; if (n >= 1 && n <= PAGES) { page = n; pageView(); } };
    }
    $('#aPage').addEventListener('click', e => {
      const b = e.target.closest('[data-page]'); if (!b) return;
      if (b.dataset.page === 'show' || b.dataset.page === 'hide') { st.showPage = b.dataset.page === 'show'; keep(); }
      else page = +b.dataset.page;
      pageView();
    });
    function render() {
      const s = byId.get(st.sutra), [a, p] = s.id.split('.');
      const prev = list[s.i - 1], next = list[s.i + 1];
      const inR = [...adhikaras.map(x => ['अधिकार', x]), ...themes.map(x => ['प्रकरण', x])].filter(([, r]) => within(s.id, r));
      const engineHas = !!sutraText[s.id];
      $('#aSutra').innerHTML = `
        <div class="ash-nav"><button type="button" data-go="${list[0].id}" title="First">|◀</button><button type="button" data-go="${prev ? prev.id : ''}" ${prev ? '' : 'disabled'}>◀ ${prev ? prev.id : ''}</button>
          <span class="ash-id">${s.id}</span>
          <button type="button" data-go="${next ? next.id : ''}" ${next ? '' : 'disabled'}>${next ? next.id : ''} ▶</button><button type="button" data-go="${list[list.length - 1].id}" title="Last">▶|</button></div>
        <h2 lang="sa" class="ash-text">${esc(s.text)}</h2>
        <p class="ash-iast">${esc(s.iast)}</p>
        <p class="meta">अध्यायः ${a} · पादः ${p} · सूत्रम् ${s.id.split('.')[2]} · page ${s.page} of ${PAGES}${engineHas ? ' · <span class="ash-badge">used by the engine</span>' : ''}</p>
        ${inR.length ? `<p class="ash-domains">${inR.map(([k, r]) => `<a href="#" data-go="${r.start}" title="${esc(r.desc)}">${k}: ${esc(r.title)} <small>${r.start}–${r.end}</small></a>`).join('')}</p>` : ''}
        <p class="ash-links"><a class="dbtn" href="${commentaryUrl(s.id)}" target="_blank" rel="noopener">📚 Read the commentaries</a></p>`;
      // the selects follow the sūtra
      $('#aAdh').value = a;
      fillPada(a); $('#aPada').value = p;
      fillChunk(a, p);
      const chunks = chunksOf(a, p), ci = chunks.findIndex(c => c.includes(s));
      $('#aChunk').value = String(ci);
      const c = chunks[ci];
      $('#aListTitle').textContent = `${a}.${p}.${c[0].id.split('.')[2]} – ${c[c.length - 1].id.split('.')[2]}`;
      pageView();
      $('#aList').innerHTML = c.map(x => `<li${x === s ? ' class="cur"' : ''}><a href="#" data-go="${x.id}"><b>${x.id}</b> <span lang="sa">${esc(x.text)}</span></a></li>`).join('');
    }
    const padaList = a => [...new Set(list.filter(s => s.id.startsWith(a + '.')).map(s => s.id.split('.')[1]))];
    const chunksOf = (a, p) => { const xs = list.filter(s => s.id.startsWith(`${a}.${p}.`)), out = []; for (let i = 0; i < xs.length; i += 20) out.push(xs.slice(i, i + 20)); return out; };
    function fillPada(a) { $('#aPada').innerHTML = padaList(a).map(p => `<option value="${p}">पादः ${p}</option>`).join(''); }
    function fillChunk(a, p) { $('#aChunk').innerHTML = chunksOf(a, p).map((c, i) => `<option value="${i}">${c[0].id.split('.')[2]} – ${c[c.length - 1].id.split('.')[2]}</option>`).join(''); }
    $('#aAdh').onchange = () => go(`${$('#aAdh').value}.1.1`);
    $('#aPada').onchange = () => go(`${$('#aAdh').value}.${$('#aPada').value}.1`);
    $('#aChunk').onchange = () => go(chunksOf($('#aAdh').value, $('#aPada').value)[+$('#aChunk').value][0].id);
    root.querySelector('.skt').onclick = e => { const b = e.target.closest('[data-go]'); if (!b || !b.dataset.go || !$('#aSutra')) return; e.preventDefault(); go(b.dataset.go); $('#aResults').hidden = true; };
    // search: a number, Devanagari, SLP1 or IAST (with or without diacritics)
    const res = $('#aResults');
    $('#aSearch').oninput = () => {
      const q = $('#aSearch').value.trim();
      if (!q) { res.hidden = true; return; }
      const f = fold(q), fs = f.replace(/\s+/g, '');
      const m = /^[\d.]+$/.test(q) ? list.filter(s => s.id.startsWith(q) || s.id === q)
        : list.filter(s => s.text.includes(q) || s.slp.includes(q) || s.fold.includes(f) || (fs.length > 3 && s.fold.replace(/\s+/g, '').includes(fs)));
      res.innerHTML = m.slice(0, 15).map(s => `<li><a href="#" data-go="${s.id}"><b>${s.id}</b> <span lang="sa">${esc(s.text)}</span></a></li>`).join('') || '<li class="none">No sūtra matches</li>';
      res.hidden = false;
    };
    $('#aSearch').onkeydown = e => { if (e.key === 'Enter') { const a = res.querySelector('[data-go]'); if (a) { go(a.dataset.go); res.hidden = true; } } if (e.key === 'Escape') res.hidden = true; };
    // the index of themes and adhikāras
    let tab = 'themes';
    const cards = () => { $('#aCards').innerHTML = (tab === 'themes' ? themes : adhikaras).map(r => `<a href="#" class="ash-card" data-go="${r.start}"><b>${esc(r.title)}</b><small>Sūtras ${r.start} — ${r.end}</small><span>${esc(r.desc)}</span></a>`).join(''); };
    $('#aIndex').onclick = () => { $('#aIndexPanel').hidden = !$('#aIndexPanel').hidden; cards(); };
    $('#aIndexPanel').querySelector('.ash-tabs').onclick = e => { const b = e.target.closest('[data-tab]'); if (!b) return; tab = b.dataset.tab; $('#aIndexPanel').querySelectorAll('[data-tab]').forEach(x => x.setAttribute('aria-pressed', String(x === b))); cards(); };
    render();
  }

  show();
}
