// The Graph tab: curves from typed expressions or program labels, parametric and polar curves,
// Σ+ data with fitted curves, and numerical methods drawn on the graph (Taylor polynomials,
// Newton iterates, quadrature rules). Drag to pan, wheel to zoom, hover to read values,
// click for the exact value at P digits.
import { D, fullStr } from '../core/precision.js';
import { parse } from '../symbolic/parse.js';
import { simplify } from '../symbolic/simplify.js';
import { toText } from '../symbolic/print.js';
import { freeVars } from '../symbolic/expr.js';
import { evaluate } from '../symbolic/evaluate.js';
import { taylor, diff } from '../symbolic/diff.js';
import { tanhSinh } from '../programming/integrate.js';
import * as P from '../plot/core.js';

const STORE = 'mp15-graph';
// categorical slots for the dark surface (validated: lightness band, chroma, CVD ΔE ≥ 10, contrast ≥ 3:1)
const SERIES = ['#338ced', '#e76624', '#00a888', '#d28e05', '#e24d8b', '#0aac23'];
const INK = { surface: '#1d1b19', grid: '#2f2b27', axis: '#6b6258', text: '#b9b1a4', strong: '#efe9df' };
const TYPES = {
  fx: 'y = f(x)', prog: 'program', param: 'parametric', polar: 'polar r(t)', data: 'Σ+ data', taylor: 'Taylor', newton: 'Newton', quad: 'quadrature',
};
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

let state = null;
function defaults() {
  return { rows: [{ type: 'fx', e1: 'sin(x)', slot: 0 }, { type: 'taylor', e1: 'sin(x)', a: '0', n: '5', slot: 1 }], view: { x0: '-6.5', x1: '6.5', y0: '', y1: '' }, logy: false, equal: false };
}
function load() { try { state = JSON.parse(localStorage.getItem(STORE)); } catch (e) { state = null; } if (!state || !state.rows) state = defaults(); }
const save = () => { try { localStorage.setItem(STORE, JSON.stringify(state)); } catch (e) { /* storage unavailable */ } };

/** f(x) from an expression: compiled double function, the exact tree, and its variable. */
function exprFn(text, prefer = 'x') {
  const e = simplify(parse(text)), vs = [...freeVars(e)];
  if (vs.length > 1) throw Object.assign(new Error(`Use one variable (found ${vs.join(', ')}).`), { sym: true });
  const v = vs[0] || prefer, g = P.compileJS(e), f = x => g({ [v]: x });
  f.slow = g.slow; f.expr = e; f.v = v;
  return f;
}
const numOf = (s, dflt) => { if (s === undefined || String(s).trim() === '') return dflt; const v = Number(evaluate(simplify(parse(String(s))))); if (!Number.isFinite(v)) throw Object.assign(new Error(`Not a number: ${s}`), { sym: true }); return v; };

/** Build drawable series for one row. Each series: { segs, color, dash, label, markers, fill, note, f } */
function seriesFor(row, x0, x1, viewY) {
  const color = SERIES[row.slot % SERIES.length], out = [];
  const curve = (f, label, dash) => {
    const n = f.slow ? 300 : 1400;
    out.push({ segs: P.sampleFx(f, x0, x1, n, viewY), color, dash, label, f });
  };
  switch (row.type) {
    case 'fx': { const f = exprFn(row.e1); curve(f, `y = ${toText(f.expr)}`); break; }
    case 'prog': { const f = P.programFn(row.lab || 'A'); curve(f, `LBL ${row.lab || 'A'}`); break; }
    case 'param': case 'polar': {
      const t0 = numOf(row.a, 0), t1 = numOf(row.b, 2 * Math.PI);
      const fx = exprFn(row.e1, 't');
      let X, Y, label;
      if (row.type === 'param') { const fy = exprFn(row.e2, 't'); X = fx; Y = fy; label = `(${toText(fx.expr)}, ${toText(fy.expr)})`; }
      else { X = t => fx(t) * Math.cos(t); Y = t => fx(t) * Math.sin(t); label = `r = ${toText(fx.expr)}`; }
      out.push({ segs: P.sampleParam(X, Y, t0, t1, 2000), color, label });
      break;
    }
    case 'data': {
      const pts = P.dataPoints();
      if (!pts.length) throw Object.assign(new Error('There are no Σ+ data points (y ENTER x Σ+).'), { sym: true });
      out.push({ segs: [], markers: pts, color, label: `Σ+ data (${pts.length} points)` });
      const fit = row.fit || 'none', d = Math.max(0, Math.round(numOf(row.n, 1)));
      let f = null, label = '';
      if (fit === 'interp') { f = P.interpFn(pts); label = `interpolating polynomial, degree ${pts.length - 1}`; }
      if (fit === 'spline') { f = P.splineFn(pts); label = 'natural cubic spline'; }
      if (fit === 'lsq') { const c = P.lsq(pts, d); if (!c) throw Object.assign(new Error('Too few points for that degree.'), { sym: true }); f = x => c.reduceRight((s, ci) => s * x + ci, 0); label = `least squares, degree ${d}`; }
      if (f) curve(f, label, [7, 4]);
      break;
    }
    case 'taylor': {
      const f = exprFn(row.e1), n = Math.max(0, Math.round(numOf(row.n, 5))), a = parse(String(row.a || '0'));
      curve(f, `y = ${toText(f.expr)}`);
      const T = taylor(f.expr, f.v, a, n), g = P.compileJS(T), tf = x => g({ [f.v]: x });
      tf.expr = T; tf.v = f.v;
      curve(tf, `T${n} about ${toText(simplify(a))}`, [7, 4]);
      break;
    }
    case 'newton': {
      const f = exprFn(row.e1), d = P.compileJS(diff(f.expr, f.v)), x0n = numOf(row.a, 1), steps = Math.max(1, Math.min(20, Math.round(numOf(row.n, 5))));
      curve(f, `y = ${toText(f.expr)}`);
      const path = P.newtonPath(f, x => d({ [f.v]: x }), x0n, steps);
      out.push({ segs: [], newton: path, color, label: `Newton from x₀ = ${row.a || 1}`, note: path.length ? `iterates: ${path.map(p => +p.next.toPrecision(12)).join(', ')}` : 'no iterates (f′ = 0?)' });
      break;
    }
    case 'quad': {
      const f = exprFn(row.e1), a = numOf(row.a, 0), b = numOf(row.b, 1), n = Math.max(1, Math.round(numOf(row.n, 4))), rule = row.rule || 'trap';
      curve(f, `y = ${toText(f.expr)}`);
      const q = P.quadRule(f, a, b, n, rule);
      let exact = null;
      try { exact = Number(tanhSinh(x => evaluate(f.expr, { [f.v]: x }), new D(a), new D(b)).I); } catch (e) { exact = null; }
      out.push({ segs: [], quad: q, range: [a, b], f, color, label: `${{ trap: 'trapezoid', simpson: 'Simpson', gauss: 'Gauss–Legendre' }[rule]}, n = ${n}`,
        note: `rule ${q.value.toPrecision(14)}${exact !== null ? ` · ∫ = ${exact.toPrecision(14)} · error ${(q.value - exact).toExponential(2)}` : ''}` });
      break;
    }
  }
  return out;
}

export function mountGraph(root) {
  if (!state) load();
  root.innerHTML = `
    <div class="graph">
      <ul class="glegend" id="gleg"></ul>
      <div class="gwrap"><canvas id="gcv" role="img" aria-label="Graph"></canvas><div class="gtip" id="gtip" hidden></div></div>
      <div class="gread" id="gread">Drag to pan · wheel to zoom · hover to read · click for P digits</div>
      <div class="gwin">
        <label class="symvar">x <input id="gx0" aria-label="x from"> to <input id="gx1" aria-label="x to"></label>
        <label class="symvar">y <input id="gy0" aria-label="y from (blank: automatic)" placeholder="auto"> to <input id="gy1" aria-label="y to (blank: automatic)" placeholder="auto"></label>
        <label class="symvar"><input type="checkbox" id="glog"> log |y|</label>
        <label class="symvar"><input type="checkbox" id="geq"> equal axes</label>
        <button class="btn" id="gdraw">Draw</button><button class="btn" id="gauto">Auto y</button><button class="btn" id="greset">Reset</button>
        <button class="btn" id="gtable">Table</button><button class="btn" id="gpng">PNG</button>
      </div>
      <div class="grows" id="grows"></div>
      <button class="btn" id="gadd">+ Add a curve</button>
      <div class="gtab" id="gtabv" hidden></div>
      <p class="padnote" id="gmsg">Type expressions as on the Symbolic tab. Parametric and polar curves use t. Taylor, Newton and quadrature draw the method over the function.</p>
    </div>`;
  const $ = s => root.querySelector(s), cv = $('#gcv'), ctx = cv.getContext('2d'), tip = $('#gtip');
  const say = (t, bad) => { $('#gmsg').textContent = t; $('#gmsg').classList.toggle('bad', !!bad); };
  let drawn = [], frame = null, overlay = null;                   // last series, coordinate frame, saved pixels for the crosshair

  /* ---- rows editor ---- */
  const field = (i, k, label, w = '') => `<label class="symvar">${label} <input data-i="${i}" data-k="${k}" value="${esc(state.rows[i][k] ?? '')}" ${w ? `style="width:${w}"` : ''}></label>`;
  const select = (i, k, opts) => `<select data-i="${i}" data-k="${k}">${Object.entries(opts).map(([v, t]) => `<option value="${v}" ${state.rows[i][k] === v ? 'selected' : ''}>${t}</option>`).join('')}</select>`;
  function rowsHTML() {
    $('#grows').innerHTML = state.rows.map((r, i) => {
      const sw = `<span class="gsw" style="background:${SERIES[r.slot % SERIES.length]}"></span>`;
      let f = '';
      switch (r.type) {
        case 'fx': f = field(i, 'e1', 'f(x) =', '16em'); break;
        case 'prog': f = `<label class="symvar">LBL ${select(i, 'lab', Object.fromEntries('ABCDE0123456789'.split('').map(l => [l, l])))}</label>`; break;
        case 'param': f = field(i, 'e1', 'x(t) =', '10em') + field(i, 'e2', 'y(t) =', '10em') + field(i, 'a', 't from', '4em') + field(i, 'b', 'to', '4em'); break;
        case 'polar': f = field(i, 'e1', 'r(t) =', '12em') + field(i, 'a', 't from', '4em') + field(i, 'b', 'to', '4em'); break;
        case 'data': f = `<label class="symvar">fit ${select(i, 'fit', { none: 'none', interp: 'interpolating polynomial', spline: 'natural spline', lsq: 'least squares' })}</label>` + field(i, 'n', 'degree', '3em'); break;
        case 'taylor': f = field(i, 'e1', 'f(x) =', '12em') + field(i, 'a', 'about', '4em') + field(i, 'n', 'degree', '3em'); break;
        case 'newton': f = field(i, 'e1', 'f(x) =', '12em') + field(i, 'a', 'x₀', '4em') + field(i, 'n', 'steps', '3em'); break;
        case 'quad': f = field(i, 'e1', 'f(x) =', '10em') + field(i, 'a', 'from', '4em') + field(i, 'b', 'to', '4em') + field(i, 'n', 'n', '3em') + `<label class="symvar">rule ${select(i, 'rule', { trap: 'trapezoid', simpson: 'Simpson', gauss: 'Gauss' })}</label>`; break;
      }
      return `<div class="grow">${sw}${select(i, 'type', TYPES)}${f}<button class="btn" data-del="${i}" aria-label="Remove this curve">✕</button></div>`;
    }).join('');
  }
  function syncView() {
    $('#gx0').value = state.view.x0; $('#gx1').value = state.view.x1; $('#gy0').value = state.view.y0; $('#gy1').value = state.view.y1;
    $('#glog').checked = !!state.logy; $('#geq').checked = !!state.equal;
  }

  /* ---- drawing ---- */
  function size() {
    const r = cv.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
    cv.width = Math.max(300, r.width) * dpr; cv.height = Math.max(240, r.height) * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { W: Math.max(300, r.width), H: Math.max(240, r.height) };
  }
  function draw() {
    overlay = null;
    try {
      const x0 = numOf(state.view.x0, -6.5), x1 = numOf(state.view.x1, 6.5);
      if (!(x1 > x0)) throw Object.assign(new Error('x range: the left end must be smaller.'), { sym: true });
      const fixedY = String(state.view.y0).trim() !== '' && String(state.view.y1).trim() !== '';
      let y0 = fixedY ? numOf(state.view.y0) : null, y1 = fixedY ? numOf(state.view.y1) : null;
      const view0 = fixedY ? { y0, y1 } : null;
      let series = [];
      const errs = [];
      for (const r of state.rows) { try { series.push(...seriesFor(r, x0, x1, view0)); } catch (e) { if (!e.sym && e.calcErr === undefined) console.error(e); errs.push(`${TYPES[r.type]}: ${e.message || 'Error ' + e.calcErr}`); } }
      const tf = state.logy ? (y => (y === 0 ? NaN : Math.log10(Math.abs(y)))) : (y => y);
      const T = s => s.map(seg => seg.map(([x, y]) => [x, tf(y)]).filter(p => Number.isFinite(p[1])));
      if (!fixedY) {
        const all = series.flatMap(s => [...T(s.segs), s.markers ? T([s.markers])[0] : []]);
        [y0, y1] = P.autoRange(all.length ? all : [[[0, -1], [0, 1]]]);
        series = series.map(s => (s.segs.length && s.f ? { ...s, segs: P.sampleFx(s.f, x0, x1, s.f.slow ? 300 : 1400, { y0: state.logy ? -Infinity : y0, y1: state.logy ? Infinity : y1 }) } : s));
      }
      const { W, H } = size(), m = { l: 58, r: 14, t: 12, b: 34 };
      let X0 = x0, X1 = x1, Y0 = y0, Y1 = y1;
      if (state.equal && !state.logy) {                             // same scale on both axes
        const sx = (X1 - X0) / (W - m.l - m.r), sy = (Y1 - Y0) / (H - m.t - m.b);
        if (sy < sx) { const c = (Y0 + Y1) / 2, h = sx * (H - m.t - m.b) / 2; Y0 = c - h; Y1 = c + h; } else { const c = (X0 + X1) / 2, w = sy * (W - m.l - m.r) / 2; X0 = c - w; X1 = c + w; }
      }
      const px = x => m.l + (x - X0) / (X1 - X0) * (W - m.l - m.r), py = y => H - m.b - (y - Y0) / (Y1 - Y0) * (H - m.t - m.b);
      frame = { X0, X1, Y0, Y1, m, W, H, px, py, tf, ix: u => X0 + (u - m.l) / (W - m.l - m.r) * (X1 - X0), iy: v => Y0 + (H - m.b - v) / (H - m.t - m.b) * (Y1 - Y0) };
      // surface, grid, axes
      ctx.fillStyle = INK.surface; ctx.fillRect(0, 0, W, H);
      ctx.font = '12px Inter, sans-serif'; ctx.lineWidth = 1;
      const xt = P.ticks(X0, X1, Math.max(4, Math.floor(W / 90))), yt = P.ticks(Y0, Y1, Math.max(3, Math.floor(H / 60)));
      const xs = xt.length > 1 ? xt[1] - xt[0] : 1, ys = yt.length > 1 ? yt[1] - yt[0] : 1;
      ctx.strokeStyle = INK.grid;
      for (const v of xt) { ctx.beginPath(); ctx.moveTo(px(v), m.t); ctx.lineTo(px(v), H - m.b); ctx.stroke(); }
      for (const v of yt) { ctx.beginPath(); ctx.moveTo(m.l, py(v)); ctx.lineTo(W - m.r, py(v)); ctx.stroke(); }
      ctx.strokeStyle = INK.axis;
      if (X0 < 0 && X1 > 0) { ctx.beginPath(); ctx.moveTo(px(0), m.t); ctx.lineTo(px(0), H - m.b); ctx.stroke(); }
      if (!state.logy && Y0 < 0 && Y1 > 0) { ctx.beginPath(); ctx.moveTo(m.l, py(0)); ctx.lineTo(W - m.r, py(0)); ctx.stroke(); }
      ctx.fillStyle = INK.text; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
      for (const v of xt) ctx.fillText(P.tickLabel(v, xs), px(v), H - m.b + 6);
      ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
      for (const v of yt) ctx.fillText(state.logy ? `1e${Math.round(v * 10) / 10}`.replace('-', '−') : P.tickLabel(v, ys), m.l - 6, py(v));
      // clip to the plot area
      ctx.save(); ctx.beginPath(); ctx.rect(m.l, m.t, W - m.l - m.r, H - m.t - m.b); ctx.clip();
      for (const s of series) {
        if (s.quad) drawQuad(s, px, py, tf);
        ctx.strokeStyle = s.color; ctx.lineWidth = 2; ctx.lineJoin = 'round'; ctx.setLineDash(s.dash || []);
        for (const seg of T(s.segs)) {
          ctx.beginPath(); seg.forEach(([x, y], k) => { const u = px(x), v = py(Math.max(Y0 - 10 * (Y1 - Y0), Math.min(Y1 + 10 * (Y1 - Y0), y))); k ? ctx.lineTo(u, v) : ctx.moveTo(u, v); }); ctx.stroke();
        }
        ctx.setLineDash([]);
        if (s.markers) for (const [x, y] of s.markers) dot(px(x), py(tf(y)), s.color);
        if (s.newton) drawNewton(s, px, py);
      }
      ctx.restore();
      drawn = series;
      legend(series, errs);
      say(errs.length ? errs.join(' · ') : '', errs.length > 0);
      save();
    } catch (e) { if (!e.sym && e.calcErr === undefined) console.error(e); say(e.message || `Error ${e.calcErr}`, true); }
  }
  function dot(u, v, color) {
    ctx.beginPath(); ctx.arc(u, v, 4.5, 0, 2 * Math.PI); ctx.fillStyle = color; ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = INK.surface; ctx.stroke();               // surface ring separates overlapping marks
  }
  function drawNewton(s, px, py) {
    ctx.lineWidth = 1.5;
    s.newton.forEach((p, k) => {
      ctx.strokeStyle = s.color; ctx.setLineDash([]);
      ctx.beginPath(); ctx.moveTo(px(p.x), py(p.y)); ctx.lineTo(px(p.next), py(0)); ctx.stroke();      // tangent to the axis
      ctx.setLineDash([3, 3]); ctx.strokeStyle = INK.text;
      const yn = k + 1 < s.newton.length ? s.newton[k + 1].y : null;
      if (yn !== null) { ctx.beginPath(); ctx.moveTo(px(p.next), py(0)); ctx.lineTo(px(p.next), py(yn)); ctx.stroke(); }
      ctx.setLineDash([]); dot(px(p.x), py(p.y), s.color);
      ctx.fillStyle = INK.strong; ctx.textAlign = 'center'; ctx.textBaseline = 'top'; ctx.fillText(`x${k}`.replace(/\d/g, d => '₀₁₂₃₄₅₆₇₈₉'[d]), px(p.x), py(0) + 4);
    });
  }
  function drawQuad(s, px, py, tf) {
    const { quad: q } = s; ctx.fillStyle = s.color + '40'; ctx.strokeStyle = s.color; ctx.lineWidth = 1;
    if (q.pieces === 'trap') {
      for (let i = 0; i + 1 < q.nodes.length; i++) {
        const [xa, ya] = q.nodes[i], [xb, yb] = q.nodes[i + 1];
        ctx.beginPath(); ctx.moveTo(px(xa), py(0)); ctx.lineTo(px(xa), py(tf(ya))); ctx.lineTo(px(xb), py(tf(yb))); ctx.lineTo(px(xb), py(0)); ctx.closePath(); ctx.fill(); ctx.stroke();
      }
    } else if (q.pieces === 'simpson') {
      for (let i = 0; i + 2 < q.nodes.length; i += 2) {                          // parabola through each triple
        const [[x0, y0], [x1, y1], [x2, y2]] = q.nodes.slice(i, i + 3);
        const L = x => y0 * (x - x1) * (x - x2) / ((x0 - x1) * (x0 - x2)) + y1 * (x - x0) * (x - x2) / ((x1 - x0) * (x1 - x2)) + y2 * (x - x0) * (x - x1) / ((x2 - x0) * (x2 - x1));
        ctx.beginPath(); ctx.moveTo(px(x0), py(0));
        for (let k = 0; k <= 30; k++) { const x = x0 + (x2 - x0) * k / 30; ctx.lineTo(px(x), py(tf(L(x)))); }
        ctx.lineTo(px(x2), py(0)); ctx.closePath(); ctx.fill(); ctx.stroke();
      }
    } else {
      const [a, b] = s.range;                                                    // shade the true area, mark the nodes
      ctx.beginPath(); ctx.moveTo(px(a), py(0));
      for (let k = 0; k <= 200; k++) { const x = a + (b - a) * k / 200; ctx.lineTo(px(x), py(tf(s.f(x)))); }
      ctx.lineTo(px(b), py(0)); ctx.closePath(); ctx.fill();
      ctx.setLineDash([3, 3]); ctx.strokeStyle = INK.text;
      for (const [x, y] of q.nodes) { ctx.beginPath(); ctx.moveTo(px(x), py(0)); ctx.lineTo(px(x), py(tf(y))); ctx.stroke(); }
      ctx.setLineDash([]);
    }
    for (const [x, y] of q.nodes) dot(px(x), py(tf(y)), s.color);
  }
  function legend(series, errs) {
    $('#gleg').innerHTML = series.map(s => `<li><span class="gsw${s.dash ? ' dash' : ''}" style="${s.dash ? `border-color:${s.color}` : `background:${s.color}`}"></span>${esc(s.label)}${s.note ? `<small>${esc(s.note)}</small>` : ''}</li>`).join('');
  }

  /* ---- hover, click, pan, zoom ---- */
  const curvesAt = x => drawn.filter(s => s.f && s.segs.length).map(s => ({ s, y: s.f(x) })).filter(o => Number.isFinite(o.y));
  cv.addEventListener('mousemove', ev => {
    if (!frame || drag) return;
    const r = cv.getBoundingClientRect(), u = ev.clientX - r.left, v = ev.clientY - r.top;
    if (u < frame.m.l || u > frame.W - frame.m.r) { tip.hidden = true; return; }
    const x = frame.ix(u), vals = curvesAt(x);
    draw2(u, vals);
    tip.hidden = false;
    tip.innerHTML = `<b>x = ${+x.toPrecision(8)}</b>` + vals.map(o => `<div><span class="gsw${o.s.dash ? ' dash' : ''}" style="${o.s.dash ? `border-color:${o.s.color}` : `background:${o.s.color}`}"></span>${+o.y.toPrecision(10)}</div>`).join('');
    tip.style.left = `${Math.min(u + 14, frame.W - 170)}px`; tip.style.top = `${Math.max(4, v - 10)}px`;
  });
  cv.addEventListener('mouseleave', () => { tip.hidden = true; if (frame) draw(); });
  function draw2(u, vals) {                                     // crosshair over the last drawing
    if (!overlay) overlay = ctx.getImageData(0, 0, cv.width, cv.height); else ctx.putImageData(overlay, 0, 0);
    const dpr = window.devicePixelRatio || 1; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.strokeStyle = INK.text; ctx.lineWidth = 1; ctx.setLineDash([2, 3]);
    ctx.beginPath(); ctx.moveTo(u, frame.m.t); ctx.lineTo(u, frame.H - frame.m.b); ctx.stroke(); ctx.setLineDash([]);
    for (const o of vals) { const yy = frame.tf(o.y); if (Number.isFinite(yy) && yy >= frame.Y0 && yy <= frame.Y1) dot(u, frame.py(yy), o.s.color); }
  }
  const redraw = () => { overlay = null; $('#gread').textContent = 'Drag to pan · wheel to zoom · hover to read · click for P digits'; draw(); };
  cv.addEventListener('click', ev => {
    if (!frame || moved) return;
    const r = cv.getBoundingClientRect(), x = frame.ix(ev.clientX - r.left);
    const step = Math.pow(10, Math.floor(Math.log10((frame.X1 - frame.X0) / 1000)));
    const xr = Math.round(x / step) * step, xs = String(+xr.toPrecision(12));
    const lines = drawn.filter(s => s.f && s.f.expr).map(s => {
      try { return `${toText(s.f.expr)} = ${fullStr(evaluate(s.f.expr, { [s.f.v]: new D(xs) }))}`; } catch (e) { return `${toText(s.f.expr)}: undefined`; }
    });
    $('#gread').textContent = lines.length ? `At ${drawn[0].f ? drawn[0].f.v : 'x'} = ${xs}: ${lines.join(' · ')}` : `x = ${xs}`;
  });
  let drag = null, moved = false;
  cv.addEventListener('mousedown', ev => { if (!frame) return; drag = { u: ev.clientX, v: ev.clientY, f: { ...frame } }; moved = false; });
  window.addEventListener('mouseup', () => { if (drag && moved) redraw(); drag = null; });
  window.addEventListener('mousemove', ev => {
    if (!drag || !root.isConnected) return;
    const du = ev.clientX - drag.u, dv = ev.clientY - drag.v; if (Math.abs(du) + Math.abs(dv) > 3) moved = true;
    if (!moved) return;
    const f = drag.f, sx = (f.X1 - f.X0) / (f.W - f.m.l - f.m.r), sy = (f.Y1 - f.Y0) / (f.H - f.m.t - f.m.b);
    setView(f.X0 - du * sx, f.X1 - du * sx, f.Y0 + dv * sy, f.Y1 + dv * sy); overlay = null; draw();
  });
  cv.addEventListener('wheel', ev => {
    if (!frame) return; ev.preventDefault();
    const r = cv.getBoundingClientRect(), x = frame.ix(ev.clientX - r.left), y = frame.iy(ev.clientY - r.top), k = Math.exp(ev.deltaY * 0.0015);
    setView(x + (frame.X0 - x) * k, x + (frame.X1 - x) * k, y + (frame.Y0 - y) * k, y + (frame.Y1 - y) * k); redraw();
  }, { passive: false });
  const fmt = v => String(+v.toPrecision(6));
  function setView(x0, x1, y0, y1) {
    if (state.logy) { state.view = { x0: fmt(x0), x1: fmt(x1), y0: '', y1: '' }; } else state.view = { x0: fmt(x0), x1: fmt(x1), y0: fmt(y0), y1: fmt(y1) };
    syncView();
  }

  /* ---- controls ---- */
  root.oninput = ev => {
    const t = ev.target;
    if (t.dataset.i !== undefined) { state.rows[+t.dataset.i][t.dataset.k] = t.type === 'checkbox' ? t.checked : t.value; if (t.dataset.k === 'type') { rowsHTML(); } return; }
    if (t.id === 'gx0') state.view.x0 = t.value; if (t.id === 'gx1') state.view.x1 = t.value;
    if (t.id === 'gy0') state.view.y0 = t.value; if (t.id === 'gy1') state.view.y1 = t.value;
    if (t.id === 'glog') { state.logy = t.checked; state.view.y0 = state.view.y1 = ''; syncView(); redraw(); }
    if (t.id === 'geq') { state.equal = t.checked; redraw(); }
  };
  root.onchange = ev => { if (ev.target.tagName === 'SELECT') redraw(); };
  root.onkeydown = ev => { if (ev.key === 'Enter' && ev.target.tagName === 'INPUT') { ev.preventDefault(); redraw(); } };
  root.onclick = ev => {
    const b = ev.target.closest('button'); if (!b) return;
    if (b.id === 'gdraw') return redraw();
    if (b.id === 'gauto') { state.view.y0 = state.view.y1 = ''; syncView(); return redraw(); }
    if (b.id === 'greset') { state = defaults(); syncView(); rowsHTML(); return redraw(); }
    if (b.id === 'gadd') {
      if (state.rows.length >= SERIES.length) return say(`At most ${SERIES.length} curves, so each keeps its own colour.`, true);
      const used = new Set(state.rows.map(r => r.slot)), slot = [0, 1, 2, 3, 4, 5].find(k => !used.has(k));
      state.rows.push({ type: 'fx', e1: '', slot }); rowsHTML(); return;
    }
    if (b.dataset.del !== undefined) { state.rows.splice(+b.dataset.del, 1); rowsHTML(); return redraw(); }
    if (b.id === 'gpng') { cv.toBlob(blob => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'mp15-graph.png'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); }); return; }
    if (b.id === 'gtable') {
      const t = $('#gtabv'); t.hidden = !t.hidden; if (t.hidden || !frame) return;
      const fs = drawn.filter(s => s.f && s.segs.length), xs = P.ticks(frame.X0, frame.X1, 10);
      t.innerHTML = fs.length ? `<table class="dtab"><tr><th>x</th>${fs.map(s => `<th>${esc(s.label)}</th>`).join('')}</tr>${xs.map(x => `<tr><td>${+x.toPrecision(10)}</td>${fs.map(s => { const y = s.f(x); return `<td>${Number.isFinite(y) ? +y.toPrecision(10) : '—'}</td>`; }).join('')}</tr>`).join('')}</table>` : '<p class="padnote">No function curves to tabulate.</p>';
    }
  };
  syncView(); rowsHTML();
  requestAnimationFrame(redraw);
  if (window.ResizeObserver) new ResizeObserver(() => { if (root.isConnected) redraw(); }).observe(cv);
}
