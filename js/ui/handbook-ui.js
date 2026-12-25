// The Handbooks tab: reads the MATLAB Handbook (built from docs/handbooks/matlab by build.mjs) with runnable
// examples, and shows the PDF handbooks with pdf.js.
import { drawFigure } from './mlfigure.js';

const PDFJS = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.10.38/';
const KATEX = 'https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/';
const SHELF = [
  { id: 'matlab', title: 'MATLAB Handbook', kind: 'html', pdf: 'docs/handbooks/matlab.pdf' },
  { id: 'owners', title: 'MP-15 Owner’s Handbook', kind: 'pdf', pdf: 'docs/handbooks/MP-15 Owners Handbook.pdf' },
  { id: 'problems', title: 'MP-15 Problem-Solving Handbook', kind: 'pdf', pdf: 'docs/handbooks/MP-15 Problem-Solving Handbook.pdf' },
  { id: 'apl', title: 'APL Idioms', kind: 'idioms' },
];
const GRADE = { 1: 'Basic', 2: 'Standard', 3: 'Advanced', 4: 'Project' };
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

let BOOK = null, state = { book: 'matlab', ch: 0, grades: [1, 2, 3, 4], pdfPage: {} };
try { Object.assign(state, JSON.parse(localStorage.getItem('mp15-handbook') || '{}')); } catch (e) { /* none */ }
const save = () => { try { localStorage.setItem('mp15-handbook', JSON.stringify(state)); } catch (e) { /* private mode */ } };
const back = [];

/* ---------- KaTeX for $…$ (loaded once, from the CDN; plain TeX shows until it arrives) ---------- */
let katex = null, katexTried = false;
function withKatex(then) {
  if (katex) return then();
  if (katexTried) return; katexTried = true;
  const link = document.createElement('link'); link.rel = 'stylesheet'; link.href = KATEX + 'katex.min.css'; document.head.appendChild(link);
  import(KATEX + 'katex.mjs').then(m => { katex = m.default || m; then(); }).catch(() => {});
}
function typeset(root) {
  withKatex(() => root.querySelectorAll('span.m:not([data-done])').forEach(el => {
    try { el.innerHTML = katex.renderToString(el.textContent, { throwOnError: false }); el.dataset.done = '1'; } catch (e) { /* leave the TeX */ }
  }));
}

export async function mountHandbooks(root) {
  root.innerHTML = `
    <div class="hb">
      <aside class="hbside">
        <label class="hbshelf">Book <select id="hbbook">${SHELF.map(b => `<option value="${b.id}">${esc(b.title)}</option>`).join('')}</select></label>
        <div id="hbtools"></div>
        <nav id="hbtoc" aria-label="Contents"></nav>
      </aside>
      <article class="hbpage" id="hbpage" tabindex="-1"></article>
    </div>`;
  const $ = s => root.querySelector(s);
  const side = root.querySelector('.hbside');
  /* Redraw the contents list without moving it under the reader's pointer: the entry that was clicked (or the
     highlighted one) keeps its height on screen, so expanding one chapter and collapsing another cannot make
     the list jump. */
  let anchorKey = null;                                            // data-ch / data-o of the entry last clicked
  const keyOf = el => el && (el.dataset.ch != null ? 'ch:' + el.dataset.ch : el.dataset.o != null ? 'o:' + el.dataset.o : null);
  const findKey = k => k && $('#hbtoc').querySelector(k.startsWith('ch:') ? `[data-ch="${k.slice(3)}"]` : `[data-o="${k.slice(2)}"]`);
  function stableToc(draw) {
    const old = findKey(anchorKey) || $('#hbtoc .on'), key = keyOf(old);
    const y = old ? old.getBoundingClientRect().top : null, top = side.scrollTop;
    draw();
    side.scrollTop = top;
    const now = findKey(key);
    if (now && y != null) side.scrollTop += now.getBoundingClientRect().top - y;
  }
  side.addEventListener('pointerdown', e => { const el = e.target.closest('[data-ch],[data-o]'); anchorKey = keyOf(el); });
  $('#hbbook').value = state.book;
  $('#hbbook').onchange = () => { state.book = $('#hbbook').value; save(); show(); };
  if (!BOOK) BOOK = (await import('../manuals/matlab-handbook.js')).default;

  const chapters = () => BOOK.parts.flatMap(p => p.chapters.map(c => ({ ...c, part: p.title })));
  function show() {
    const b = SHELF.find(x => x.id === state.book) || SHELF[0];
    anchorKey = null; side.scrollTop = 0;
    if (b.kind === 'pdf') return showPdf(b);
    if (b.kind === 'idioms') return showIdioms();
    drawTools(); drawToc(); drawChapter(state.ch);
  }

  /* ---------- the MATLAB Handbook ---------- */
  function drawTools() {
    $('#hbtools').innerHTML = `
      <input id="hbsearch" type="search" placeholder="Search the handbook" aria-label="Search the handbook">
      <div class="hbgrades" role="group" aria-label="Show problems of grade">${[1, 2, 3, 4].map(g => `<button type="button" class="grade g${g}" data-g="${g}" aria-pressed="${state.grades.includes(g)}" title="${GRADE[g]}">${g < 4 ? '●'.repeat(g) : '★'}</button>`).join('')}</div>
      <a class="hbpdf" href="${encodeURI(SHELF[0].pdf)}" target="_blank" rel="noopener" download>PDF</a>`;
    $('#hbsearch').oninput = e => search(e.target.value.trim());
    $('.hbgrades').onclick = e => {
      const btn = e.target.closest('[data-g]'); if (!btn) return; const g = +btn.dataset.g;
      state.grades = state.grades.includes(g) ? state.grades.filter(x => x !== g) : [...state.grades, g].sort(); if (!state.grades.length) state.grades = [g];
      save(); drawTools(); drawToc(); applyGrades();
    };
  }
  function drawToc() { stableToc(drawTocNow); }
  function drawTocNow() {
    const all = chapters();
    $('#hbtoc').innerHTML = BOOK.parts.map(p => `<div class="hbpart">${esc(p.title)}</div>` + p.chapters.map(c => {
      const k = all.findIndex(x => x.id === c.id), on = k === state.ch;
      const probs = c.problems.filter(q => state.grades.includes(q.grade));
      return `<button type="button" class="hbch${on ? ' on' : ''}${c.status === 'planned' ? ' planned' : ''}" data-ch="${k}"><span>${c.no}</span>${esc(c.title)}${c.status === 'planned' ? '<em>planned</em>' : ''}</button>` +
        (on ? `<div class="hbsecs">${c.toc.map(t => `<a href="#${t.id}" data-ref="${t.id}">${esc(t.title)}</a>`).join('')}${probs.map(q => `<a href="#prob-${q.id}" data-ref="prob-${q.id}"><span class="grade g${q.grade}">${q.grade < 4 ? '●'.repeat(q.grade) : '★'}</span> ${q.number} ${esc(q.title)}</a>`).join('')}</div>` : '');
    }).join('')).join('') + `<div class="hbpart">Appendix</div><button type="button" class="hbch${state.ch === -1 ? ' on' : ''}" data-ch="-1"><span>A</span>Functions Available</button>`;
  }
  function drawChapter(k, target) {
    const all = chapters(); state.ch = Math.max(-1, Math.min(all.length - 1, k)); save();
    const page = $('#hbpage');
    if (state.ch === -1) {
      page.innerHTML = `<div class="hbhead"><div class="hbsec">Appendix A</div><h1>Functions Available</h1></div><p>The MATLAB tab knows these ${BOOK.functions.length} functions and commands.</p><p class="fnlist">${BOOK.functions.map(f => `<code>${esc(f)}</code>`).join(' ')}</p>`;
    } else {
      const c = all[state.ch];
      page.innerHTML = `<div class="hbhead"><div class="hbsec">${esc(c.part)} · Section ${c.no}</div><h1>${esc(c.title)}</h1></div>${c.html}
        <nav class="hbnav">${state.ch > 0 ? `<button type="button" data-ch="${state.ch - 1}">◂ ${esc(all[state.ch - 1].title)}</button>` : '<span></span>'}${state.ch < all.length - 1 ? `<button type="button" data-ch="${state.ch + 1}">${esc(all[state.ch + 1].title)} ▸</button>` : `<button type="button" data-ch="-1">Functions Available ▸</button>`}</nav>`;
      page.querySelectorAll('canvas.fig').forEach(cv => {
        const f = BOOK.figures[cv.dataset.fig]; if (!f) return;
        requestAnimationFrame(() => { try { drawFigure(cv, { ...f, axes: new Map(f.axes) }, Math.min(640, page.clientWidth - 40)); } catch (e) { console.error(e); } });
      });
      typeset(page); applyGrades();
    }
    drawToc();
    if (target) { const el = page.querySelector('#' + CSS.escape(target)); if (el) { el.scrollIntoView({ block: 'start' }); el.classList.add('flash'); setTimeout(() => el.classList.remove('flash'), 1400); return; } }
    page.scrollTop = 0;
  }
  function applyGrades() {
    $('#hbpage').querySelectorAll('section.prob, section.sol').forEach(s => {
      const g = +(s.dataset.grade || (s.querySelector('.grade') || {}).className?.match(/g(\d)/)?.[1] || 0);
      s.hidden = g && !state.grades.includes(g);
    });
  }
  function go(ref) {
    const all = chapters(), k = all.findIndex(c => c.html.includes(`id="${ref}"`));
    if (k < 0) return;
    back.push({ ch: state.ch, top: $('#hbpage').scrollTop });
    drawChapter(k, ref); drawBack();
  }
  function drawBack() {
    let b = root.querySelector('.hbback');
    if (!back.length) { if (b) b.remove(); return; }
    if (!b) { b = document.createElement('button'); b.type = 'button'; b.className = 'hbback'; b.textContent = '◂ Back'; root.querySelector('.hb').appendChild(b); b.onclick = () => { const p = back.pop(); drawChapter(p.ch); $('#hbpage').scrollTop = p.top; drawBack(); }; }
  }
  function search(q) {
    if (!q) { drawToc(); return; }
    const words = q.toLowerCase().split(/\s+/), hits = [];
    chapters().forEach((c, k) => {
      const text = c.html.replace(/<[^>]+>/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/\s+/g, ' ');
      const low = text.toLowerCase(); if (!words.every(w => low.includes(w))) return;
      const at = low.indexOf(words[0]); hits.push({ k, c, snip: text.slice(Math.max(0, at - 50), at + 90) });
    });
    $('#hbtoc').innerHTML = `<div class="hbpart">${hits.length} section${hits.length === 1 ? '' : 's'} found</div>` + hits.map(h => `<button type="button" class="hbch hbhit" data-ch="${h.k}" data-q="${esc(q)}"><span>${h.c.no}</span>${esc(h.c.title)}<small>…${esc(h.snip)}…</small></button>`).join('');
  }
  root.onclick = async e => {
    const ch = e.target.closest('[data-ch]');
    if (ch) {
      if (ch.dataset.q) { drawChapter(+ch.dataset.ch); highlight(ch.dataset.q); return; }
      back.length = 0; drawBack(); drawChapter(+ch.dataset.ch); return;
    }
    const ref = e.target.closest('[data-ref]'); if (ref) { e.preventDefault(); go(ref.dataset.ref); return; }
    const run = e.target.closest('.ex .run');
    if (run) { const { matlabRun } = await import('./matlab-ui.js'); const c = chapters()[state.ch]; matlabRun({ text: run.closest('.ex').dataset.run, files: c ? c.files : {} }); return; }
    const open = e.target.closest('.mfile .open');
    if (open) { const { matlabRun } = await import('./matlab-ui.js'); const c = chapters()[state.ch], n = open.closest('.mfile').dataset.name; matlabRun({ files: c ? c.files : {}, open: n }); }
  };
  function highlight(q) {
    const w = q.toLowerCase().split(/\s+/)[0], page = $('#hbpage');
    const walker = document.createTreeWalker(page, NodeFilter.SHOW_TEXT); let n;
    while ((n = walker.nextNode())) { const i = n.nodeValue.toLowerCase().indexOf(w); if (i >= 0) { const r = document.createRange(); r.setStart(n, i); r.setEnd(n, i + w.length); const m = document.createElement('mark'); r.surroundContents(m); m.scrollIntoView({ block: 'center' }); return; } }
  }

  /* ---------- APL Idioms: a searchable list in the style of APLcart (docs/handbooks/apl/idioms.txt) ---------- */
  async function showIdioms() {
    const IDI = (await import('../manuals/apl-idioms.js')).default;
    if (state.book !== 'apl') return;
    const all = IDI.idioms.map((x, i) => ({ ...x, i, hay: (x.d + ' ' + x.k + ' ' + IDI.categories[x.c]).toLowerCase() }));
    let cat = state.idiomCat ?? -1, query = state.idiomQ || '', open = -1;
    $('#hbtools').innerHTML = `<input id="hbsearch" type="search" placeholder="Search ${all.length} idioms: words or glyphs" aria-label="Search the idioms" value="${esc(query)}">
      <p class="idnames">X Y arrays · V vector · B Boolean · M matrix · S string · N numbers · I integer · C character · F G H functions. ⎕IO←1.</p>`;
    const glyph = /[^\x00-\x7F]/;
    const matches = x => {
      if (cat >= 0 && x.c !== cat) return false;
      if (!query) return true;
      return query.split(/\s+/).filter(Boolean).every(w => (glyph.test(w) ? x.s.includes(w) : x.hay.includes(w.toLowerCase()) || x.s.includes(w)));
    };
    function drawCats() {
      const n = c => all.filter(x => (c < 0 || x.c === c) && (!query || matches({ ...x, c: c < 0 ? x.c : c }))).length;
      $('#hbtoc').innerHTML = `<div class="hbpart">Categories</div>` + [-1, ...IDI.categories.map((_, k) => k)].map(c =>
        `<button type="button" class="hbch idcat${c === cat ? ' on' : ''}" data-cat="${c}"><b>${esc(c < 0 ? 'All idioms' : IDI.categories[c])}</b><i>${n(c)}</i></button>`).join('');
    }
    function drawList() {
      const hits = all.filter(matches), page = $('#hbpage');
      page.innerHTML = `<div class="hbhead"><div class="hbsec">APL Idioms${cat >= 0 ? ' · ' + esc(IDI.categories[cat]) : ''}</div><h1>${hits.length} idiom${hits.length === 1 ? '' : 's'}${query ? ' for “' + esc(query) + '”' : ''}</h1></div>
        <p class="idintro">Short APL expressions for everyday tasks, in the spirit of <a href="https://aplcart.info" target="_blank" rel="noopener">APLcart</a>. Click an idiom to see it run on an example; <b>Try</b> sends it to the APL tab. Every example below was computed by the APL tab's own interpreter.</p>
        <table class="idtab"><tbody>${hits.map(x => `<tr class="idrow${x.i === open ? ' open' : ''}" data-i="${x.i}"><td class="ids"><code>${esc(x.s)}</code></td><td class="idd">${esc(x.d)}${cat < 0 ? `<small>${esc(IDI.categories[x.c])}</small>` : ''}</td></tr>` +
          (x.i === open ? `<tr class="idex"><td colspan="2"><pre>${x.x ? esc('      ' + x.x.split(' ⋄ ').join('\n      ')) + '\n' : ''}${esc('      ' + x.s)}\n${esc(x.r)}</pre>
            <div class="idbtns"><button type="button" class="btn idtry" data-i="${x.i}">Try in the APL tab</button><button type="button" class="btn idcopy" data-i="${x.i}">Copy</button><span class="idkeys">${esc(x.k)}</span></div></td></tr>` : '')).join('')}</tbody></table>`;
    }
    const redraw = () => { state.idiomCat = cat; state.idiomQ = query; save(); drawCats(); drawList(); };
    $('#hbsearch').oninput = e => { query = e.target.value.trim(); open = -1; redraw(); };
    $('#hbtoc').onclick = e => { const b = e.target.closest('[data-cat]'); if (!b) return; cat = +b.dataset.cat; open = -1; redraw(); $('#hbpage').scrollTop = 0; };
    $('#hbpage').onclick = async e => {
      const t = e.target.closest('.idtry'), c = e.target.closest('.idcopy');
      if (t || c) {
        const x = all[+(t || c).dataset.i], text = (x.x ? x.x + ' ⋄ ' : '') + x.s;
        if (t) { const { aplRun } = await import('./apl-ui.js'); aplRun(text); }
        else { try { await navigator.clipboard.writeText(x.s); c.textContent = 'Copied'; setTimeout(() => { c.textContent = 'Copy'; }, 1200); } catch (err) { /* no clipboard */ } }
        return;
      }
      const r = e.target.closest('.idrow'); if (!r || e.target.closest('a')) return;
      const i = +r.dataset.i, top = r.getBoundingClientRect().top;
      open = open === i ? -1 : i; drawList();
      const r2 = $('#hbpage').querySelector(`.idrow[data-i="${i}"]`); if (r2) $('#hbpage').scrollTop += r2.getBoundingClientRect().top - top;   // the row stays where it was clicked
    };
    drawCats(); drawList();
  }

  /* ---------- PDF handbooks (pdf.js from the CDN; a link to the file if it cannot load) ---------- */
  async function showPdf(b) {
    $('#hbtools').innerHTML = `<input id="hbsearch" type="search" placeholder="Search this handbook" aria-label="Search this handbook">
      <div class="hbpdfbar"><button type="button" id="hbzo" aria-label="Smaller">−</button><button type="button" id="hbzi" aria-label="Larger">+</button>
      <label class="hbpn">Page <input id="hbpn" type="number" min="1" aria-label="Page number"> <span id="hbpt"></span></label>
      <a class="hbpdf" href="${encodeURI(b.pdf)}" target="_blank" rel="noopener">Open PDF</a></div>`;
    $('#hbtoc').innerHTML = '<p class="hbwait">Loading…</p>';
    const page = $('#hbpage'); page.innerHTML = '<p class="hbwait">Loading the PDF viewer…</p>';
    let lib;
    try {
      lib = await import(PDFJS + 'pdf.min.mjs');
      try { const blob = new Blob([`import "${PDFJS}pdf.worker.min.mjs";`], { type: 'text/javascript' }); lib.GlobalWorkerOptions.workerPort = new Worker(URL.createObjectURL(blob), { type: 'module' }); }
      catch (e) { lib.GlobalWorkerOptions.workerSrc = PDFJS + 'pdf.worker.min.mjs'; }
    } catch (e) { page.innerHTML = `<p>The PDF viewer could not be loaded (it comes from cdnjs.cloudflare.com). <a href="${encodeURI(b.pdf)}" target="_blank" rel="noopener">Open ${esc(b.title)} as a PDF</a>.</p>`; $('#hbtoc').innerHTML = ''; return; }
    let doc;
    try { doc = await lib.getDocument({ url: encodeURI(b.pdf) }).promise; }
    catch (e) { page.innerHTML = `<p>The handbook could not be opened: ${esc(e.message)}. <a href="${encodeURI(b.pdf)}" target="_blank" rel="noopener">Open it as a PDF</a>.</p>`; return; }
    if (state.book !== b.id) return;                                   // another book was chosen while this one loaded
    let zoom = state.pdfZoom || 1, cur = 1;
    $('#hbpt').textContent = `of ${doc.numPages}`; $('#hbpn').max = doc.numPages;

    // The outline as a tree (parts, chapters, sections, problems), with the page of every entry.
    const outline = await doc.getOutline().catch(() => null);
    const pageOf = async d => { try { const ref = typeof d === 'string' ? await doc.getDestination(d) : d; return (await doc.getPageIndex(ref[0])) + 1; } catch (e) { return null; } };
    const items = [];
    const walk = async (list, depth, parent) => { for (const it of list || []) { const k = items.length; items.push({ title: it.title, depth, parent, page: await pageOf(it.dest) }); if (depth < 2) await walk(it.items, depth + 1, k); } };
    await walk(outline, 0, -1);
    // Levels shown in full: as deep as keeps the list short (parts and chapters); deeper entries only inside the current chapter.
    let full = 0; while (full < 2 && items.filter(it => it.depth <= full + 1).length <= 45) full++;
    const ancestors = k => { const a = []; for (let p = k; p >= 0; p = items[p].parent) a.push(p); return a; };
    let searching = false, shape = '', deferred = false, picked = false;
    // While the pointer is over the list (or the list has focus) it is left alone; the update waits until the pointer leaves.
    const busy = () => side.matches(':hover') || side.contains(document.activeElement) && document.activeElement !== $('#hbpn');
    side.onpointerleave = () => { if (deferred && state.book === b.id) { deferred = false; drawPdfToc(); } };
    function drawPdfToc(force) {
      if (searching) return;
      if (!items.length) { $('#hbtoc').innerHTML = `<p class="hbwait">${doc.numPages} pages</p>`; return; }
      let at = -1; items.forEach((it, k) => { if (it.page && it.page <= cur) at = k; });
      const open = new Set(at >= 0 ? ancestors(at) : []);
      const shown = items.map((it, k) => (it.depth > full && !open.has(it.parent) ? -1 : k)).filter(k => k >= 0);
      const cls = k => `hbch pdfo d${items[k].depth}${k === at ? ' on' : open.has(k) ? ' path' : ''}`;
      const key = shown.join(',');
      const wait = key !== shape && !force && !picked && busy(); if (wait) deferred = true;   // the list would change shape under the pointer: wait
      if (key === shape || wait) $('#hbtoc').querySelectorAll('[data-o]').forEach(el => { el.className = cls(+el.dataset.o); });   // same entries: only the highlight moves
      else stableToc(() => { shape = key; deferred = false; picked = false; $('#hbtoc').innerHTML = shown.map(k => `<button type="button" class="${cls(k)}" data-o="${k}"><b>${esc(items[k].title)}</b>${items[k].page ? `<i>${items[k].page}</i>` : ''}</button>`).join(''); });
      const on = $('#hbtoc .on');
      if (on && !busy()) { const r = on.getBoundingClientRect(), sr = side.getBoundingClientRect(); if (r.top < sr.top + 60 || r.bottom > sr.bottom - 10) side.scrollTop += r.top - sr.top - sr.height / 3; }
    }
    $('#hbtoc').onclick = e => {
      const o = e.target.closest('[data-o]'); if (o) { const p = items[+o.dataset.o].page; if (p) { picked = true; jump(p); } return; }   // a chosen entry may reshape the list: it stays under the pointer
      const h = e.target.closest('[data-hit]'); if (h) jump(+h.dataset.hit);
    };

    // Text search over all pages (the text is read once, on the first search).
    let texts = null;
    async function pageTexts() {
      if (texts) return texts;
      $('#hbtoc').innerHTML = '<p class="hbwait">Reading the handbook…</p>';
      texts = [];
      for (let n = 1; n <= doc.numPages; n++) { const tc = await (await doc.getPage(n)).getTextContent(); texts.push(tc.items.map(t => t.str + (t.hasEOL ? ' ' : '')).join('').replace(/\s+/g, ' ')); }
      return texts;
    }
    let pending = 0;
    $('#hbsearch').oninput = async e => {
      const q = e.target.value.trim(), ticket = ++pending;
      if (!q) { searching = false; shape = ''; drawPdfToc(true); return; }
      searching = true;
      const T = await pageTexts(); if (ticket !== pending) return;
      const words = q.toLowerCase().split(/\s+/), hits = [];
      T.forEach((t, i) => { const low = t.toLowerCase(); if (!words.every(w => low.includes(w))) return; const a = low.indexOf(words[0]); hits.push({ p: i + 1, snip: t.slice(Math.max(0, a - 40), a + 80) }); });
      const where = p => { let k = -1; items.forEach((it, j) => { if (it.page && it.page <= p && it.depth <= full) k = j; }); return k >= 0 ? items[k].title : ''; };
      $('#hbtoc').innerHTML = `<div class="hbpart">${hits.length} page${hits.length === 1 ? '' : 's'} found</div>` +
        hits.slice(0, 200).map(h => `<button type="button" class="hbch hbhit pdfhit" data-hit="${h.p}"><span>p.&nbsp;${h.p}</span>${esc(where(h.p))}<small>…${esc(h.snip)}…</small></button>`).join('');
    };

    const first = await doc.getPage(1), vp0 = first.getViewport({ scale: 1 });
    function layout() {
      const w = Math.min(900, page.clientWidth - 24) * zoom, h = w * vp0.height / vp0.width;
      page.innerHTML = Array.from({ length: doc.numPages }, (_, k) => `<div class="pdfpg" data-p="${k + 1}" style="width:${w}px;height:${h}px"></div>`).join('');
      const io = new IntersectionObserver(es => es.forEach(en => { if (en.isIntersecting) render(en.target); }), { root: page, rootMargin: '600px 0px' });
      page.querySelectorAll('.pdfpg').forEach(d => io.observe(d));
      const onScroll = () => {
        const tops = [...page.querySelectorAll('.pdfpg')]; const d = tops.find(x => x.offsetTop + x.offsetHeight / 2 > page.scrollTop) || tops[0];
        if (!d || state.book !== b.id) return;                          // the page was replaced (another book)
        const n = +d.dataset.p; if (document.activeElement !== $('#hbpn')) $('#hbpn').value = n;
        if (n !== cur) { cur = n; state.pdfPage[b.id] = n; save(); drawPdfToc(); }
      };
      page.onscroll = onScroll; jump(state.pdfPage[b.id] || 1); cur = 0; onScroll();
    }
    async function render(div) {
      if (div.dataset.done) return; div.dataset.done = '1';
      const p = await doc.getPage(+div.dataset.p), scale = div.clientWidth / vp0.width * (window.devicePixelRatio || 1), vp = p.getViewport({ scale });
      const cv = document.createElement('canvas'); cv.width = vp.width; cv.height = vp.height; div.appendChild(cv);
      await p.render({ canvasContext: cv.getContext('2d'), viewport: vp }).promise;
    }
    function jump(n) { const d = page.querySelector(`.pdfpg[data-p="${n}"]`); if (d) page.scrollTop = d.offsetTop - 8; }
    $('#hbpn').onchange = e => { const n = Math.max(1, Math.min(doc.numPages, Math.round(+e.target.value || 1))); jump(n); e.target.blur(); };
    $('#hbzi').onclick = () => { zoom = Math.min(2.5, zoom * 1.2); state.pdfZoom = zoom; save(); layout(); };
    $('#hbzo').onclick = () => { zoom = Math.max(0.5, zoom / 1.2); state.pdfZoom = zoom; save(); layout(); };
    layout(); drawPdfToc(true);
  }
  show();
}
