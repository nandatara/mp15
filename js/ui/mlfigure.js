// Drawing MATLAB figures on a canvas: 2-D axes (lines, stems, bars, images, contours), 3-D surfaces,
// colorbars and legends. Used by the MATLAB tab, the Handbooks reader and the handbook build.
import { cmapColor } from '../matlab/builtins.js';

/** MATLAB's TeX interpreter for labels, approximately: Greek letters, symbols, ^{…} and _{…} as Unicode */
const GREEK = { alpha: 'α', beta: 'β', gamma: 'γ', delta: 'δ', epsilon: 'ε', zeta: 'ζ', eta: 'η', theta: 'θ', iota: 'ι', kappa: 'κ', lambda: 'λ', mu: 'μ', nu: 'ν', xi: 'ξ', pi: 'π', rho: 'ρ', sigma: 'σ', tau: 'τ', upsilon: 'υ', phi: 'φ', chi: 'χ', psi: 'ψ', omega: 'ω', Gamma: 'Γ', Delta: 'Δ', Theta: 'Θ', Lambda: 'Λ', Xi: 'Ξ', Pi: 'Π', Sigma: 'Σ', Phi: 'Φ', Psi: 'Ψ', Omega: 'Ω', pm: '±', infty: '∞', circ: '°', cdot: '·', times: '×', leq: '≤', geq: '≥', neq: '≠', approx: '≈', partial: '∂', nabla: '∇', int: '∫', sum: '∑', surd: '√', rightarrow: '→', leftarrow: '←', deg: '°', ldots: '…', prime: '′' };
const SUP = { 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹', '+': '⁺', '-': '⁻', '=': '⁼', '(': '⁽', ')': '⁾', n: 'ⁿ', i: 'ⁱ', T: 'ᵀ', k: 'ᵏ', x: 'ˣ', a: 'ᵃ', b: 'ᵇ', c: 'ᶜ', d: 'ᵈ', e: 'ᵉ', m: 'ᵐ', o: 'ᵒ', p: 'ᵖ', t: 'ᵗ', '−': '⁻' };
const SUB = { 0: '₀', 1: '₁', 2: '₂', 3: '₃', 4: '₄', 5: '₅', 6: '₆', 7: '₇', 8: '₈', 9: '₉', '+': '₊', '-': '₋', '=': '₌', '(': '₍', ')': '₎', a: 'ₐ', e: 'ₑ', o: 'ₒ', x: 'ₓ', h: 'ₕ', k: 'ₖ', l: 'ₗ', m: 'ₘ', n: 'ₙ', p: 'ₚ', s: 'ₛ', t: 'ₜ', i: 'ᵢ', j: 'ⱼ', r: 'ᵣ', u: 'ᵤ', v: 'ᵥ' };
export function tex(sv) {
  if (!sv || !/[\\^_]/.test(sv)) return sv;
  let t = sv.replace(/\\([A-Za-z]+)/g, (m, w) => GREEK[w] ?? m).replace(/\\([{}_^\\])/g, '$1');
  const conv = (str, map) => ([...str].every(ch => map[ch] || ch === ' ') ? [...str].map(ch => map[ch] || ch).join('') : null);
  t = t.replace(/([\^_])\{([^{}]*)\}/g, (m, op, body) => conv(body, op === '^' ? SUP : SUB) ?? (op === '^' ? '^' + body : '_' + body));
  t = t.replace(/([\^_])([^\s{])/g, (m, op, ch) => conv(ch, op === '^' ? SUP : SUB) ?? m);
  return t;
}
function niceTicks(a, b, count) {
  const span = b - a; if (!(span > 0)) return { ts: [a], step: 1 };
  const raw = span / count, p = 10 ** Math.floor(Math.log10(raw)), m = raw / p;
  const step = (m < 1.5 ? 1 : m < 3.5 ? 2 : m < 7.5 ? 5 : 10) * p, ts = [];
  for (let v = Math.ceil(a / step - 1e-9) * step; v <= b + step * 1e-9; v += step) ts.push(Math.abs(v) < step * 1e-9 ? 0 : v);
  return { ts, step };
}
const label = (v, step) => { const dec = Math.max(0, -Math.floor(Math.log10(step) + 1e-9)); return Math.abs(v) >= 1e5 || (v && Math.abs(v) < 1e-4) ? v.toExponential(1) : v.toFixed(dec); };
/** ticks for a logarithmic axis (positions are log10 values): whole decades, labelled 10ⁿ; under about a
 *  decade, ordinary numbers at their logarithmic positions, as MATLAB does */
function logTicks(a, b, count) {
  if (b - a >= 1.5) {
    const step = Math.max(1, Math.ceil((b - a) / count)), ts = [];
    for (let v = Math.ceil(a / step - 1e-9) * step; v <= b + 1e-9; v += step) ts.push(v);
    return { ts, step, lab: v => tex('10^{' + Math.round(v) + '}') };
  }
  const lin = niceTicks(10 ** a, 10 ** b, count), ts = lin.ts.filter(v => v > 0).map(Math.log10);
  return { ts, step: lin.step, lab: v => label(10 ** v, lin.step) };
}
export function drawFigure(cv, fig, width) {
  const dpr = window.devicePixelRatio || 1, W = width || cv.clientWidth || 640;
  const rows = fig.rows || 1, cols = fig.cols || 1, small = rows * cols > 1;
  const H = Math.round(W * 0.69 * (rows === 1 ? 1 : Math.min(2.2, 0.62 * rows + 0.2)));
  cv.width = W * dpr; cv.height = H * dpr; cv.style.height = H + 'px';
  const g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.fillStyle = '#fff'; g.fillRect(0, 0, W, H);
  const cw = W / cols, ch = H / rows;
  for (const ax of fig.axes.values()) {
    const rs = ax.cells.map(c => Math.floor((c - 1) / cols)), cs = ax.cells.map(c => (c - 1) % cols);
    const r0 = Math.min(...rs), r1 = Math.max(...rs), c0 = Math.min(...cs), c1 = Math.max(...cs);
    drawAxes(g, ax, c0 * cw, r0 * ch, (c1 - c0 + 1) * cw, (r1 - r0 + 1) * ch, small);
  }
}
/* ---------- colour: colormap lookup table and colour limits ---------- */
function lut(f) { const name = f.cmap || 'parula', out = new Array(256); for (let k = 0; k < 256; k++) out[k] = cmapColor(name, k / 255).map(v => Math.round(v * 255)); return out; }
function colorLimits(f) {
  if (f.clim) return f.clim;
  let lo = Infinity, hi = -Infinity;
  for (const s of f.series) {
    if (s.kind === 'image') { if (s.clim) return s.clim; if (s.levels) { lo = Math.min(lo, ...s.levels); hi = Math.max(hi, ...s.levels); } for (const v of s.C) if (Number.isFinite(v)) { lo = Math.min(lo, v); hi = Math.max(hi, v); } }
    else if (s.kind === 'surf' || s.kind === 'mesh') for (const v of (s.C || s.Z)) if (Number.isFinite(v)) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
  }
  if (!Number.isFinite(lo) && f.clim0) return f.clim0;
  if (!Number.isFinite(lo)) return [0, 1];
  return lo === hi ? [lo - 0.5, hi + 0.5] : [lo, hi];
}
const rgb = c => `rgb(${c[0]},${c[1]},${c[2]})`;
const lutAt = (L, lim, v) => L[Math.max(0, Math.min(255, Math.round((v - lim[0]) / (lim[1] - lim[0]) * 255)))];
function drawColorbar(g, f, x, y0, y1, L, lim) {
  const w = 14;
  for (let k = 0; k < 256; k++) { g.fillStyle = rgb(L[k]); const ya = y1 - (k + 1) / 256 * (y1 - y0); g.fillRect(x, ya, w, (y1 - y0) / 256 + 0.6); }
  g.strokeStyle = '#262626'; g.lineWidth = 1; g.strokeRect(x, y0, w, y1 - y0);
  const t = niceTicks(lim[0], lim[1], 6); g.fillStyle = '#262626'; g.font = '11px system-ui, sans-serif'; g.textAlign = 'left'; g.textBaseline = 'middle';
  for (const v of t.ts) { const Y = y1 - (v - lim[0]) / (lim[1] - lim[0]) * (y1 - y0); if (Y < y0 - 0.5 || Y > y1 + 0.5) continue; g.beginPath(); g.moveTo(x + w - 4, Y); g.lineTo(x + w, Y); g.stroke(); g.fillText(label(v, t.step), x + w + 4, Y); }
}
function drawAxes(g, f, X0, Y0, Wd, Ht, small) {
  if (f.is3d) return draw3d(g, f, X0, Y0, Wd, Ht, small);
  const off = f.off;
  let L = X0 + (off ? 8 : small ? 48 : 62), R = (off ? 8 : small ? 10 : 18) + (f.colorbar ? 58 : 0), T = Y0 + (f.title ? (small ? 26 : 34) : (off ? 8 : 14)), Bm = off ? 8 : (f.xlabel ? (small ? 40 : 50) : (small ? 28 : 34));
  let W = X0 + Wd, H = Y0 + Ht;
  const tx = v => (f.logx ? Math.log10(v) : v), ty = v => (f.logy ? Math.log10(v) : v);
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const s of f.series) {
    if (s.kind === 'image') {
      const dx = s.c > 1 ? (s.x[1] - s.x[0]) / (s.c - 1) : 1, dy = s.r > 1 ? (s.y[1] - s.y[0]) / (s.r - 1) : 1, hx = s.smooth ? 0 : Math.abs(dx) / 2, hy = s.smooth ? 0 : Math.abs(dy) / 2;
      x0 = Math.min(x0, Math.min(s.x[0], s.x[1]) - hx); x1 = Math.max(x1, Math.max(s.x[0], s.x[1]) + hx); y0 = Math.min(y0, Math.min(s.y[0], s.y[1]) - hy); y1 = Math.max(y1, Math.max(s.y[0], s.y[1]) + hy); continue;
    }
    for (let k = 0; k < s.x.length; k++) { const x = tx(s.x[k]), y = ty(s.y[k]); if (Number.isFinite(x) && Number.isFinite(y)) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } }
  }
  if (!Number.isFinite(x0)) { x0 = 0; x1 = 1; y0 = 0; y1 = 1; }
  if (x0 === x1) { x0 -= 1; x1 += 1; } if (y0 === y1) { y0 -= 1; y1 += 1; }
  let yt = niceTicks(y0, y1, small ? 5 : 7), xt = niceTicks(x0, x1, small ? 5 : 8);
  if (!f.tight) {                       // MATLAB-like limits: round outward to ticks in y, tight in x
    y0 = Math.min(y0, Math.floor(y0 / yt.step + 1e-9) * yt.step); y1 = Math.max(y1, Math.ceil(y1 / yt.step - 1e-9) * yt.step);
    if (f.series.every(s => s.marker && s.line === 'none')) { x0 = Math.floor(x0 / xt.step) * xt.step; x1 = Math.ceil(x1 / xt.step) * xt.step; }
  }
  if (f.axis) { const a = f.axis.map((v, i) => (Number.isFinite(v) ? (i < 2 ? tx(v) : ty(v)) : null)); if (a[0] !== null) x0 = a[0]; if (a[1] !== null) x1 = a[1]; if (a[2] !== null) y0 = a[2]; if (a[3] !== null) y1 = a[3]; }
  if (f.equal) {                        // one data unit is the same length on both axes
    const pw = W - R - L, ph = H - Bm - T, sc = Math.min(pw / (x1 - x0), ph / (y1 - y0));
    const ew = (x1 - x0) * sc, eh = (y1 - y0) * sc; L += (pw - ew) / 2; R += (pw - ew) / 2; T += (ph - eh) / 2; Bm += (ph - eh) / 2;
  }
  const nx = Math.max(3, Math.min(small ? 5 : 8, Math.floor((W - L - R) / 62))), ny = Math.max(3, Math.min(small ? 5 : 7, Math.floor((H - T - Bm) / 34)));
  xt = f.logx ? logTicks(x0, x1, nx) : niceTicks(x0, x1, nx); yt = f.logy ? logTicks(y0, y1, ny) : niceTicks(y0, y1, ny);
  const rev = f.ydir === 'reverse';
  const px = x => L + (x - x0) / (x1 - x0) * (W - L - R), py = y => (rev ? T + (y - y0) / (y1 - y0) * (H - T - Bm) : H - Bm - (y - y0) / (y1 - y0) * (H - T - Bm));
  f.box = { L, R: W - R, T, B: H - Bm, x0, x1, y0, y1 };          // where the axes are, for cursors (the SPICE tab)
  g.font = (small ? 11 : 12) + 'px system-ui, sans-serif'; g.fillStyle = '#262626'; g.strokeStyle = '#262626'; g.lineWidth = 1;
  const needColor = f.colorbar || f.series.some(s => s.kind === 'image' || (s.kind === 'contour' && !s.color));
  const Lc = needColor ? lut(f) : null, lim = needColor ? colorLimits(f) : null;
  // images first, under the grid and lines
  g.save(); g.beginPath(); g.rect(L, T, W - L - R, H - T - Bm); g.clip();
  for (const s of f.series) if (s.kind === 'image') drawImage(g, s, px, py, Lc, s.clim || lim);
  g.restore();
  // grid and ticks
  if (!off) {
    g.textAlign = 'center'; g.textBaseline = 'top';
    for (const v of xt.ts) { const X = px(v); if (f.grid) { g.strokeStyle = '#e3e3e3'; g.beginPath(); g.moveTo(X, T); g.lineTo(X, H - Bm); g.stroke(); } g.strokeStyle = '#262626'; g.beginPath(); g.moveTo(X, H - Bm); g.lineTo(X, H - Bm - 5); g.stroke(); g.fillText(xt.lab ? xt.lab(v) : label(v, xt.step), X, H - Bm + 5); }
    g.textAlign = 'right'; g.textBaseline = 'middle';
    for (const v of yt.ts) { const Y = py(v); if (f.grid) { g.strokeStyle = '#e3e3e3'; g.beginPath(); g.moveTo(L, Y); g.lineTo(W - R, Y); g.stroke(); } g.strokeStyle = '#262626'; g.beginPath(); g.moveTo(L, Y); g.lineTo(L + 5, Y); g.stroke(); g.fillText(yt.lab ? yt.lab(v) : label(v, yt.step), L - 6, Y); }
    g.strokeRect(L, T, W - L - R, H - T - Bm);
  }
  // the series
  g.save(); g.beginPath(); g.rect(L, T, W - L - R, H - T - Bm); g.clip();
  for (const s of f.series) {
    if (s.kind === 'image') continue;
    const col = s.kind === 'contour' && !s.color ? rgb(lutAt(Lc, lim, s.level)) : s.color;
    g.strokeStyle = col; g.fillStyle = col; g.lineWidth = s.width || 1.5;
    if (s.kind === 'stem' || s.kind === 'bar') {
      const base = py(Math.max(y0, Math.min(y1, f.logy ? y0 : 0))), bw = s.kind === 'bar' && s.x.length > 1 ? 0.8 * (px(tx(s.x[1])) - px(tx(s.x[0]))) : 0;
      for (let k = 0; k < s.x.length; k++) { const X = px(tx(s.x[k])), Y = py(ty(s.y[k])); if (!Number.isFinite(X) || !Number.isFinite(Y)) continue; if (s.kind === 'bar') { g.globalAlpha = 0.85; g.fillRect(X - bw / 2, Math.min(Y, base), bw, Math.abs(base - Y)); g.globalAlpha = 1; } else { g.beginPath(); g.moveTo(X, base); g.lineTo(X, Y); g.stroke(); } }
      if (s.kind === 'bar') continue;
    }
    if (s.kind === 'stairs') {
      g.beginPath(); for (let k = 0; k < s.x.length; k++) { const X = px(tx(s.x[k])), Y = py(ty(s.y[k])); if (!k) g.moveTo(X, Y); else { g.lineTo(X, py(ty(s.y[k - 1]))); g.lineTo(X, Y); } } g.stroke(); continue;
    }
    if (s.line && s.line !== 'none') {
      g.setLineDash(s.line === '--' ? [8, 5] : s.line === ':' ? [2, 4] : s.line === '-.' ? [8, 4, 2, 4] : []);
      g.beginPath(); let pen = false;
      for (let k = 0; k < s.x.length; k++) { const x = tx(s.x[k]), y = ty(s.y[k]); if (!Number.isFinite(x) || !Number.isFinite(y)) { pen = false; continue; } const X = px(x), Y = py(y); if (pen) g.lineTo(X, Y); else { g.moveTo(X, Y); pen = true; } }
      g.stroke(); g.setLineDash([]);
    }
    if (s.marker) for (let k = 0; k < s.x.length; k++) { const x = tx(s.x[k]), y = ty(s.y[k]); if (Number.isFinite(x) && Number.isFinite(y)) marker(g, s.marker, px(x), py(y)); }
  }
  for (const r of f.refs || []) {                 // xline, yline: across the whole axes
    g.strokeStyle = r.color; g.lineWidth = r.width; g.setLineDash(r.line === '--' ? [8, 5] : r.line === ':' ? [2, 4] : r.line === '-.' ? [8, 4, 2, 4] : []);
    g.beginPath(); if (r.dir === 'x') { const X = px(tx(r.v)); g.moveTo(X, T); g.lineTo(X, H - Bm); } else { const Y = py(ty(r.v)); g.moveTo(L, Y); g.lineTo(W - R, Y); } g.stroke(); g.setLineDash([]);
  }
  g.restore();
  if (f.colorbar) drawColorbar(g, f, W - R + 14, T, H - Bm, Lc, lim);
  // labels
  g.fillStyle = '#262626'; g.textAlign = 'center';
  if (f.title) { g.font = 'bold 14px system-ui, sans-serif'; g.textBaseline = 'top'; g.fillText(tex(f.title), L + (W - L - R) / 2, Y0 + 8); }
  g.font = '13px system-ui, sans-serif';
  if (f.xlabel && !off) { g.textBaseline = 'bottom'; g.fillText(tex(f.xlabel), L + (W - L - R) / 2, H - 6); }
  if (f.ylabel && !off) { g.save(); g.translate(X0 + 14, T + (H - T - Bm) / 2); g.rotate(-Math.PI / 2); g.textBaseline = 'middle'; g.fillText(tex(f.ylabel), 0, 0); g.restore(); }
  drawLegend(g, f, W - R, T, f.legendBest ? s => [px(tx(s[0])), py(ty(s[1]))] : null);
}
function drawLegend(g, f, xr, T, place) {
  if (!f.legend || !f.legend.length) return;
  const ser = f.series.filter(s => s.kind !== 'image' && s.kind !== 'surf' && s.kind !== 'mesh');
  g.font = '12px system-ui, sans-serif'; const items = f.legend.slice(0, ser.length).map(tex); if (!items.length) return;
  const w = Math.max(...items.map(t => g.measureText(t).width)) + 44, h = items.length * 18 + 8;
  let X = xr - w - 8, Y = T + 8;
  if (place) {                          // legendBest: the corner that covers the fewest points of the curves
    const b = f.box, xs = [xr - w - 8, b.L + 8, (b.L + xr - w) / 2], ys = [T + 8, b.B - h - 8, (T + b.B - h) / 2], best = [Infinity];
    for (const y of ys) for (const x of xs) { let n = 0; for (const s of ser) { let q = null; for (let k = 0; k < s.x.length; k++) { const p = place([s.x[k], s.y[k]]); if (q) for (let j = 0; j <= 4; j++) { const u = q[0] + (p[0] - q[0]) * j / 4, v = q[1] + (p[1] - q[1]) * j / 4; if (u > x - 4 && u < x + w + 4 && v > y - 4 && v < y + h + 4) n += Math.hypot(p[0] - q[0], p[1] - q[1]) / 5; } q = p; } } if (n < best[0] - 1) { best[0] = n; X = x; Y = y; } }
  } g.fillStyle = '#fff'; g.fillRect(X, Y, w, h); g.strokeStyle = '#bbb'; g.lineWidth = 1; g.strokeRect(X, Y, w, h);
  items.forEach((t, i) => { const s = ser[i]; const yy = Y + 13 + i * 18; g.strokeStyle = s.color || '#0072bd'; g.fillStyle = s.color || '#0072bd'; g.lineWidth = s.width || 1.5; if (s.line !== 'none') { if (place) g.setLineDash(s.line === '--' ? [6, 3] : s.line === ':' ? [2, 3] : []); g.beginPath(); g.moveTo(X + 6, yy); g.lineTo(X + 30, yy); g.stroke(); g.setLineDash([]); } if (s.marker) marker(g, s.marker, X + 18, yy); g.fillStyle = '#262626'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(t, X + 36, yy); });
}
/** an image series: one canvas pixel per element, scaled; colour through the colormap (or level bands for contourf) */
function drawImage(g, s, px, py, Lc, lim) {
  const { r, c } = s, off = document.createElement('canvas'); off.width = c; off.height = r;
  const og = off.getContext('2d'), im = og.createImageData(c, r), d = im.data;
  const yTop = py(s.y[0]), yBot = py(s.y[1]), flip = yTop > yBot;          // row 1 drawn at the bottom
  const band = s.levels ? v => { let b = 0; while (b < s.levels.length && v >= s.levels[b]) b++; return Lc[Math.round(b / s.levels.length * 255)]; } : null;
  for (let i = 0; i < r; i++) for (let j = 0; j < c; j++) {
    const v = s.C[i + j * r], q = 4 * ((flip ? r - 1 - i : i) * c + j);
    if (!Number.isFinite(v)) { d[q + 3] = 0; continue; }
    const col = band ? band(v) : lutAt(Lc, lim, v); d[q] = col[0]; d[q + 1] = col[1]; d[q + 2] = col[2]; d[q + 3] = 255;
  }
  og.putImageData(im, 0, 0);
  const dx = c > 1 ? (s.x[1] - s.x[0]) / (c - 1) : 1, dy = r > 1 ? (s.y[1] - s.y[0]) / (r - 1) : 1, hx = s.smooth ? 0 : dx / 2, hy = s.smooth ? 0 : dy / 2;
  const xa = px(s.x[0] - hx), xb = px(s.x[1] + hx), ya = py(s.y[0] - hy), yb = py(s.y[1] + hy);
  g.imageSmoothingEnabled = !!s.smooth;
  g.drawImage(off, Math.min(xa, xb), Math.min(ya, yb), Math.abs(xb - xa), Math.abs(yb - ya));
  g.imageSmoothingEnabled = true;
}
/** surf, mesh and plot3: a box seen from view(az, el), faces painted back to front */
function draw3d(g, f, X0, Y0, Wd, Ht, small) {
  const W = X0 + Wd, H = Y0 + Ht, cbw = f.colorbar ? 64 : 0;
  const L = X0 + (small ? 30 : 46), R = W - (small ? 14 : 24) - cbw, T = Y0 + (f.title ? 32 : 14), Bt = H - (small ? 26 : 38);
  let xr = [Infinity, -Infinity], yr = [Infinity, -Infinity], zr = [Infinity, -Infinity];
  const upd = (rg, v) => { if (Number.isFinite(v)) { rg[0] = Math.min(rg[0], v); rg[1] = Math.max(rg[1], v); } };
  for (const s of f.series) {
    if (s.kind === 'line3') { s.x.forEach(v => upd(xr, v)); s.y.forEach(v => upd(yr, v)); s.z.forEach(v => upd(zr, v)); }
    else if (s.kind === 'surf' || s.kind === 'mesh') { for (let k = 0; k < s.Z.length; k++) if (Number.isFinite(s.Z[k])) { upd(xr, s.X[k]); upd(yr, s.Y[k]); upd(zr, s.Z[k]); } }
  }
  for (const rg of [xr, yr, zr]) { if (!Number.isFinite(rg[0])) { rg[0] = 0; rg[1] = 1; } if (rg[0] === rg[1]) { rg[0] -= 1; rg[1] += 1; } }
  const zt0 = niceTicks(zr[0], zr[1], 5); zr = [Math.floor(zr[0] / zt0.step + 1e-9) * zt0.step, Math.ceil(zr[1] / zt0.step - 1e-9) * zt0.step];
  if (f.axis) { const a = f.axis; if (Number.isFinite(a[0])) xr[0] = a[0]; if (Number.isFinite(a[1])) xr[1] = a[1]; if (Number.isFinite(a[2])) yr[0] = a[2]; if (Number.isFinite(a[3])) yr[1] = a[3]; if (a.length >= 6) { if (Number.isFinite(a[4])) zr[0] = a[4]; if (Number.isFinite(a[5])) zr[1] = a[5]; } }
  const [azd, eld] = f.view || [-37.5, 30], az = azd * Math.PI / 180, el = eld * Math.PI / 180;
  const ca = Math.cos(az), sa = Math.sin(az), ce = Math.cos(el), se = Math.sin(el), zA = 0.8;
  const nx = x => (x - xr[0]) / (xr[1] - xr[0]) - 0.5, ny = y => (y - yr[0]) / (yr[1] - yr[0]) - 0.5, nz = z => ((z - zr[0]) / (zr[1] - zr[0]) - 0.5) * zA;
  const raw = (x, y, z) => { const X = nx(x), Y = ny(y), Z = nz(z), d = X * sa + Y * ca; return [X * ca - Y * sa, Z * ce + d * se, d * ce - Z * se]; };
  const corners = []; for (const x of xr) for (const y of yr) for (const z of zr) corners.push(raw(x, y, z));
  const sxs = corners.map(c => c[0]), sys = corners.map(c => c[1]);
  const sx0 = Math.min(...sxs), sx1 = Math.max(...sxs), sy0 = Math.min(...sys), sy1 = Math.max(...sys);
  const sc = Math.min((R - L) / (sx1 - sx0 || 1), (Bt - T) / (sy1 - sy0 || 1)), cx = (L + R) / 2 - (sx0 + sx1) / 2 * sc, cy = (T + Bt) / 2 + (sy0 + sy1) / 2 * sc;
  const P = (x, y, z) => { const p = raw(x, y, z); return [cx + p[0] * sc, cy - p[1] * sc, p[2]]; };
  const Lc = lut(f), lim = colorLimits(f);
  // back walls and floor with grid lines
  const xb = sa * ce > -1e-9 ? xr[1] : xr[0], xf = xb === xr[1] ? xr[0] : xr[1], yb = ca * ce > 0 ? yr[1] : yr[0], yf = yb === yr[1] ? yr[0] : yr[1];
  const zb = el >= 0 ? zr[0] : zr[1];
  const xt = niceTicks(xr[0], xr[1], small ? 3 : 4), yt = niceTicks(yr[0], yr[1], small ? 3 : 4), zt = niceTicks(zr[0], zr[1], small ? 4 : 5);
  const seg = (a, b, col, w) => { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); };
  const gridCol = '#e6e6e6', edge = '#262626';
  for (const v of xt.ts) { seg(P(v, yr[0], zb), P(v, yr[1], zb), gridCol, 1); seg(P(v, yb, zr[0]), P(v, yb, zr[1]), gridCol, 1); }
  for (const v of yt.ts) { seg(P(xr[0], v, zb), P(xr[1], v, zb), gridCol, 1); seg(P(xb, v, zr[0]), P(xb, v, zr[1]), gridCol, 1); }
  for (const v of zt.ts) { seg(P(xr[0], yb, v), P(xr[1], yb, v), gridCol, 1); seg(P(xb, yr[0], v), P(xb, yr[1], v), gridCol, 1); }
  for (const [a, b] of [[[xr[0], yb, zb], [xr[1], yb, zb]], [[xb, yr[0], zb], [xb, yr[1], zb]], [[xb, yb, zr[0]], [xb, yb, zr[1]]], [[xr[0], yf, zb], [xr[1], yf, zb]], [[xf, yr[0], zb], [xf, yr[1], zb]]]) seg(P(...a), P(...b), '#9a9a9a', 1);
  // faces
  const quads = [];
  for (const s of f.series) {
    if (s.kind !== 'surf' && s.kind !== 'mesh') continue;
    const { r, c, X, Y, Z } = s, Cv = s.C || Z, pts = new Array(r * c);
    for (let k = 0; k < r * c; k++) pts[k] = Number.isFinite(Z[k]) ? P(X[k], Y[k], Z[k]) : null;
    for (let i = 0; i < r - 1; i++) for (let j = 0; j < c - 1; j++) {
      const ks = [i + j * r, i + (j + 1) * r, i + 1 + (j + 1) * r, i + 1 + j * r], q = ks.map(k => pts[k]);
      if (q.some(p => !p)) continue;
      quads.push({ q, d: (q[0][2] + q[1][2] + q[2][2] + q[3][2]) / 4, v: (Cv[ks[0]] + Cv[ks[1]] + Cv[ks[2]] + Cv[ks[3]]) / 4, s });
    }
  }
  quads.sort((a, b) => b.d - a.d);
  const shading = f.shading || 'faceted';
  for (const { q, v, s } of quads) {
    const col = rgb(lutAt(Lc, lim, v));
    g.beginPath(); g.moveTo(q[0][0], q[0][1]); for (let k = 1; k < 4; k++) g.lineTo(q[k][0], q[k][1]); g.closePath();
    if (s.kind === 'mesh') { g.fillStyle = '#ffffff'; g.fill(); g.strokeStyle = col; g.lineWidth = 1; g.stroke(); continue; }
    g.fillStyle = s.face && s.face !== 'interp' && s.face !== 'flat' ? (s.face.length === 1 ? ({ r: '#f00', g: '#0a0', b: '#00f', k: '#000', w: '#fff', y: '#dd0', c: '#0cc', m: '#f0f' }[s.face] || col) : s.face) : col;
    g.fill();
    const noEdge = s.edge === 'none' || shading === 'flat' || shading === 'interp';
    g.strokeStyle = noEdge ? g.fillStyle : (s.edge && s.edge !== 'none' ? s.edge : 'rgba(0,0,0,0.55)'); g.lineWidth = noEdge ? 0.6 : 0.5; g.stroke();
  }
  for (const s of f.series) {
    if (s.kind !== 'line3') continue;
    g.strokeStyle = s.color; g.fillStyle = s.color; g.lineWidth = s.width || 1.5;
    if (s.line !== 'none') { g.beginPath(); let pen = false; for (let k = 0; k < s.x.length; k++) { if (![s.x[k], s.y[k], s.z[k]].every(Number.isFinite)) { pen = false; continue; } const p = P(s.x[k], s.y[k], s.z[k]); if (pen) g.lineTo(p[0], p[1]); else { g.moveTo(p[0], p[1]); pen = true; } } g.stroke(); }
    if (s.marker) for (let k = 0; k < s.x.length; k++) { const p = P(s.x[k], s.y[k], s.z[k]); marker(g, s.marker, p[0], p[1]); }
  }
  // tick labels on the front edges, z on the left-most vertical edge
  g.font = (small ? 10 : 11) + 'px system-ui, sans-serif'; g.fillStyle = '#262626';
  const ctr = P((xr[0] + xr[1]) / 2, (yr[0] + yr[1]) / 2, zb);
  const put = (p, text, dist) => { let dx = p[0] - ctr[0], dy = p[1] - ctr[1]; const n = Math.hypot(dx, dy) || 1; dx /= n; dy /= n; g.textAlign = dx > 0.35 ? 'left' : dx < -0.35 ? 'right' : 'center'; g.textBaseline = dy > 0.35 ? 'top' : dy < -0.35 ? 'bottom' : 'middle'; g.fillText(text, p[0] + dx * dist, p[1] + dy * dist); };
  const showXY = Math.abs(eld) < 89.5 || true;
  if (showXY) {
    for (const v of xt.ts) put(P(v, yf, zb), label(v, xt.step), 8);
    for (const v of yt.ts) if (Math.abs(eld) > 89.5 || Math.abs(v - yf) > 1e-9 * (Math.abs(yf) + 1)) put(P(xf, v, zb), label(v, yt.step), 8);   // the corner belongs to x
  }
  const floorC = [[xr[0], yr[0]], [xr[0], yr[1]], [xr[1], yr[0]], [xr[1], yr[1]]].map(([x, y]) => ({ x, y, p: P(x, y, zb) })).sort((a, b) => a.p[0] - b.p[0])[0];
  if (Math.abs(eld) < 89.5) {
    g.textAlign = 'right'; g.textBaseline = 'middle';
    for (const v of zt.ts) { if (Math.abs(v - zb) < 1e-9 * (Math.abs(zb) + 1) && zt.ts.length > 2) continue; const p = P(floorC.x, floorC.y, v); seg(p, [p[0] - 4, p[1]], edge, 1); g.fillText(label(v, zt.step), p[0] - 7, p[1]); }
    seg(P(floorC.x, floorC.y, zr[0]), P(floorC.x, floorC.y, zr[1]), '#9a9a9a', 1);
  }
  g.font = '13px system-ui, sans-serif';
  if (f.xlabel) put(P((xr[0] + xr[1]) / 2, yf, zb), tex(f.xlabel), small ? 24 : 30);
  if (f.ylabel) put(P(xf, (yr[0] + yr[1]) / 2, zb), tex(f.ylabel), small ? 24 : 30);
  if (f.zlabel && Math.abs(eld) < 89.5) { const p = P(floorC.x, floorC.y, (zr[0] + zr[1]) / 2); g.save(); g.translate(p[0] - (small ? 30 : 42), p[1]); g.rotate(-Math.PI / 2); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(tex(f.zlabel), 0, 0); g.restore(); }
  if (f.title) { g.font = 'bold 14px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'top'; g.fillText(tex(f.title), X0 + Wd / 2 - cbw / 2, Y0 + 8); }
  if (f.colorbar) drawColorbar(g, f, W - cbw + 8, T, Bt, Lc, lim);
  drawLegend(g, f, R, T);
}
function marker(g, m, X, Y) {
  const r = 3.5; g.beginPath();
  switch (m) {
    case 'o': g.arc(X, Y, r, 0, 2 * Math.PI); g.stroke(); return;
    case '.': g.arc(X, Y, 1.8, 0, 2 * Math.PI); g.fill(); return;
    case 'x': g.moveTo(X - r, Y - r); g.lineTo(X + r, Y + r); g.moveTo(X + r, Y - r); g.lineTo(X - r, Y + r); g.stroke(); return;
    case '+': g.moveTo(X - r, Y); g.lineTo(X + r, Y); g.moveTo(X, Y - r); g.lineTo(X, Y + r); g.stroke(); return;
    case '*': g.moveTo(X - r, Y); g.lineTo(X + r, Y); g.moveTo(X, Y - r); g.lineTo(X, Y + r); g.moveTo(X - r * 0.7, Y - r * 0.7); g.lineTo(X + r * 0.7, Y + r * 0.7); g.moveTo(X + r * 0.7, Y - r * 0.7); g.lineTo(X - r * 0.7, Y + r * 0.7); g.stroke(); return;
    case 's': g.strokeRect(X - r, Y - r, 2 * r, 2 * r); return;
    case 'd': g.moveTo(X, Y - r * 1.3); g.lineTo(X + r, Y); g.lineTo(X, Y + r * 1.3); g.lineTo(X - r, Y); g.closePath(); g.stroke(); return;
    case '^': g.moveTo(X, Y - r * 1.2); g.lineTo(X + r, Y + r); g.lineTo(X - r, Y + r); g.closePath(); g.stroke(); return;
    case 'v': g.moveTo(X, Y + r * 1.2); g.lineTo(X + r, Y - r); g.lineTo(X - r, Y - r); g.closePath(); g.stroke(); return;
    default: g.arc(X, Y, r, 0, 2 * Math.PI); g.stroke();
  }
}
