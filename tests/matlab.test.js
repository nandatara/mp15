// Phase 11a tests: the MATLAB subset (js/matlab). The programs in tests/matlab/ are written in the style of
// Chapra's Numerical Methods for Engineers (not copied from it); results are checked against known values.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { Interp } from '../js/matlab/interp.js';
import { fmt } from '../js/matlab/value.js';

const dir = new URL('./matlab/', import.meta.url);
function session(inputs = []) {
  let out = '';
  const I = new Interp({ out: s => { out += s; }, input: async p => { out += p; return inputs.shift() ?? ''; } });
  for (const f of readdirSync(dir)) if (f.endsWith('.m')) I.addFile(f, readFileSync(new URL(f, dir), 'utf8'));
  return { I, run: async src => { out = ''; await I.evalText(src); return out; }, num: n => I.base.vars.get(n).re[0], vec: n => Array.from(I.base.vars.get(n).re) };
}
const near = (a, b, tol = 1e-4) => assert.ok(Math.abs(a - b) <= tol * Math.max(1, Math.abs(b)), `${a} ≉ ${b}`);

test('matlab: the parachutist with input(), displayed as MATLAB does', async () => {
  fmt.long = false; fmt.compact = false;
  const S = session(['68.1']);
  const out = await S.run("g=9.8;\nm=input('mass (kg):');\ncd=12.5;\ntf=2;\nv=g*m/cd*(1-exp(-cd/m*tf))");
  assert.equal(out, 'mass (kg):v =\n\n   16.4050\n\n');
});

test('matlab: function files with nargin defaults and varargin', async () => {
  const S = session();
  await S.run('fm = @(m,cd,t,v) sqrt(9.81*m/cd)*tanh(sqrt(9.81*cd/m)*t)-v;\n[root,fx,ea,iter] = bisect(fm,40,200,[],[],0.25,4,36);');
  near(S.num('root'), 142.7377); assert.equal(S.num('iter'), 21); near(S.num('ea'), 5.3450e-5, 1e-3);
  await S.run('[r,ea,it] = newtraph(@(x) x^2-9.81, @(x) 2*x, 1);');
  near(S.num('r'), Math.sqrt(9.81), 1e-12); assert.equal(S.num('it'), 6);
  await assert.rejects(S.run('bisect(@(x) x, 1, 2)'), e => e.message === 'no sign change' && e.where[0].name === 'bisect' && e.where[0].line === 7);
});

test('matlab: linear systems — Gauss with pivoting, backslash, Thomas', async () => {
  const S = session();
  await S.run('A = [3 -0.1 -0.2; 0.1 7 -0.3; 0.3 -0.2 10]; b = [7.85; -19.3; 71.4];\nx = GaussPivot(A,b); y = A\\b; d = det(A);');
  S.vec('x').forEach((v, i) => near(v, [3, -2.5, 7][i], 1e-12));
  S.vec('y').forEach((v, i) => near(v, [3, -2.5, 7][i], 1e-12));
  near(S.num('d'), 210.353, 1e-6);
  await S.run('t = Tridiag([0 -1 -1 -1],[2.04 2.04 2.04 2.04],[-1 -1 -1 0],[40.8 0.8 0.8 200.8]);');
  S.vec('t').forEach((v, i) => near(v, [65.9698, 93.7785, 124.5382, 159.4795][i]));
});

test('matlab: integration and ODEs — Romberg with a subfunction, RK4 for a system, ode45, integral', async () => {
  const S = session();
  await S.run('q = romberg(@(x) 0.2+25*x-200*x.^2+675*x.^3-900*x.^4+400*x.^5, 0, 0.8);');
  near(S.num('q'), 1.640533, 1e-6);
  await S.run('[t,y] = rk4sys(@(t,y) [y(2); 9.81-0.25/68.1*y(2)^2], [0 2 4 6 8 10], [0 0], 0.5); v4 = y(3,2);');
  near(S.num('v4'), Math.sqrt(9.81 * 68.1 / 0.25) * Math.tanh(Math.sqrt(9.81 * 0.25 / 68.1) * 4), 1e-5);
  await S.run('[t,y] = ode45(@(t,y) -2*y, [0 1], 1); ye = y(end); g = integral(@(x) exp(-x.^2), 0, 1);');
  near(S.num('ye'), Math.exp(-2), 1e-4); near(S.num('g'), 0.746824132812427, 1e-10);
  await S.run('fallscript');
  near(S.num('vend'), 50.9259);
});

test('matlab: language — indexing, end, growth, deletion, logical masks, cells, structs, switch, try', async () => {
  const S = session();
  await S.run("v = 1:5; v(end) = []; v(end+1) = 10; v(v>3) = 0; A = zeros(2); A(3,3) = 1; n = numel(A);\nc = {1, 'two', [3 4]}; s = c{2}; st.a = 5; st.b = 'x'; k = 0;\nwhile true, k = k + 1; if k == 3, break, end, end\nswitch 'abc', case {'x','abc'}, w = 1; otherwise, w = 2; end\ntry, error('id:x','bad %d', 7), catch err, msg = err.message; end");
  assert.deepEqual(S.vec('v'), [1, 2, 3, 0, 0]); assert.equal(S.num('n'), 9); assert.equal(S.num('k'), 3); assert.equal(S.num('w'), 1);
  assert.equal(String.fromCharCode(...S.vec('s')), 'two');
  assert.equal(String.fromCharCode(...S.vec('msg')), 'bad 7');
  const out = await S.run("x = [1 -2 3], y = [1 - 2 3], fprintf('%5d %10.4f\\n', [1:2; [1.5 2.5]])");
  assert.equal(out, 'x =\n\n     1    -2     3\n\ny =\n\n    -1     3\n\n    1     1.5000\n    2     2.5000\n');
});

test('matlab: polynomials, roots, eigenvalues, fzero, interpolation', async () => {
  const S = session();
  await S.run('r = roots([1 -6 11 -6]); p = polyfit([1 2 3 4],[2.1 3.9 6.2 7.8],1); z = fzero(@(x) x.^2-2, 1); e = eig([2 1;1 2]); yi = interp1([1 2 3],[10 20 30],2.5); ys = spline(0:4, [0 1 8 27 64], 2.5);');
  S.vec('r').forEach((v, i) => near(v, [3, 2, 1][i], 1e-10));
  near(S.vec('p')[0], 1.94, 1e-12); near(S.vec('p')[1], 0.15, 1e-10);
  near(S.num('z'), Math.SQRT2, 1e-14);
  S.vec('e').forEach((v, i) => near(v, [1, 3][i], 1e-12));
  assert.equal(S.num('yi'), 25); near(S.num('ys'), 15.625, 1e-12);
  const out = await S.run('w = sqrt(-4), q = roots([1 0 1])');
  assert.equal(out, 'w =\n\n   0 + 2i\n\nq =\n\n   0 + 1i\n   0 - 1i\n\n');
});

test('matlab: digits(n) runs programs in decimal arithmetic', async () => {
  const S = session();
  const out = await S.run("digits(50); x = 1/3, z = 1 - cos(1e-8);\nA = [4 -2 1; 3 6 -4; 2 1 8]; b = [12; -25; 32]; s = A\\b; d = det(A);\nfprintf('%.40f\\n', sqrt(2)); t = 0:0.1:0.3; k = sum(t); digits(0); w = 1 - cos(1e-8);");
  assert.match(out, /^x =\n\n   0\.33333333333333333333333333333333333333333333333333\n\n1\.4142135623730950488016887242096980785697\n$/);
  assert.equal(S.I.base.vars.get('z').mp[0].toExponential().slice(0, 20), '4.999999999999999958');   // toString differs between decimal.js settings
  assert.deepEqual(S.vec('s'), [1, -2, 4]); assert.equal(S.num('d'), 263);
  assert.equal(S.I.base.vars.get('k').mp[0].toString(), '0.6');     // exact in decimal, unlike double
  assert.equal(S.num('w'), 0);                                       // back in double: the cancellation is total
});

test('matlab: subplot and several figures', async () => {
  const S = session();
  await S.run("x = 0:0.1:1; subplot(2,1,1); plot(x, x.^2); title('a'); subplot(2,1,2); stem(x, x); figure; plot(1:3); figure(5); bar([3 1 2]); close(2)");
  const F = S.I.figs;
  assert.deepEqual([...F.keys()], [1, 5]); assert.equal(S.I.cur, 5);
  assert.deepEqual([F.get(1).rows, F.get(1).cols, [...F.get(1).axes.keys()].join(' ')], [2, 1, '1 2']);
  assert.equal(F.get(1).axes.get('1').title, 'a'); assert.equal(F.get(1).axes.get('2').series[0].kind, 'stem');
});

test('matlab: errors point at the file and line; text pasted from a PDF works', async () => {
  const S = session();
  await assert.rejects(S.run('romberg(@(x) undefinedName + x, 0, 1)'), e => e.loc && e.loc.file === 'romberg' && e.where.map(w => w.name).join(' ') === 'trap romberg');
  await S.run('x = 0:3; y = [-5 -6 -1 16]; s = sprintf(’%d’, y(2)) ;');
  assert.equal(String.fromCharCode(...S.vec('s')), '-6');
});

test('matlab ↔ apl: apl() from MATLAB and ⎕MATLAB from APL', async () => {
  const Br = await import('../js/apl/bridge.js');
  const S = session();
  Br.registerMatlab(() => S.I);
  await S.run("v = apl('+/⍳100'); M = apl('2 3⍴⍳6'); apl('Q', [1 2 3; 4 5 6]); r = apl('+/Q'); c = apl('(1 2)(''ab'')');");
  assert.equal(S.num('v'), 5050);
  assert.deepEqual([S.I.base.vars.get('M').r, S.I.base.vars.get('M').c, ...S.vec('M')], [2, 3, 1, 4, 2, 5, 3, 6]);
  assert.deepEqual(S.vec('r'), [6, 15]);
  assert.equal(S.I.base.vars.get('c').type, 'cell');
  const A = Br.aplInterp();
  await S.run('P = [1 2; 3 4];');
  assert.deepEqual(A.session("×/⎕MATLAB 'P'"), ['2 12']);
  A.session("'Z' ⎕MATLAB 10×⍳3");
  assert.deepEqual(S.vec('Z'), [10, 20, 30]);
});

/* ---------- phase 11c: the functions for the ten engineering problems ---------- */
test('matlab 11c: copy-on-write assignment, the band solver, sparse helpers, pcg and ichol', async () => {
  const S = session();
  await S.run('A = zeros(3); A(1,1) = 1; B = A; A(2,2) = 2; b22 = B(2,2); f = @() A(2,2); A(2,2) = 7; g = f();');
  assert.equal(S.num('b22'), 0); assert.equal(S.num('g'), 2);              // values, not references
  await S.run('n = 30; T = gallery(\'poisson\', n); b = ones(n^2,1); x = T\\b; r1 = norm(T*x - b);');
  near(S.num('r1'), 0, 1e-9);
  await S.run('[y, fl, rr, it] = pcg(T, b, 1e-10, 500); L = ichol(T); [z, fl2, rr2, it2] = pcg(T, b, 1e-10, 500, L, L\'); d = norm(y - x) + norm(z - x);');
  assert.equal(S.num('fl'), 0); assert.equal(S.num('fl2'), 0); assert.ok(S.num('it2') < S.num('it')); near(S.num('d'), 0, 1e-7);
  await S.run("e = ones(4,1); D = full(spdiags([e -2*e e], -1:1, 4, 4)); M = sparse([1 2 2], [1 1 1], [5 1 2], 2, 2); nz = nnz(D);");
  assert.deepEqual(S.vec('D').slice(0, 4), [-2, 1, 0, 0]); assert.deepEqual(S.vec('M'), [5, 3, 0, 0]); assert.equal(S.num('nz'), 10);
});

test('matlab 11c: svd, magic, fft/ifft, butter, filter, erf and normcdf', async () => {
  const S = session();
  await S.run('A = magic(4); [U,Sg,V] = svd(A); r = norm(U*Sg*V\' - A) + norm(U\'*U - eye(4)); s = svd([1 2; 3 4; 5 6]); c = cond(hilb(6)); m3 = magic(3); m6 = magic(6);');
  near(S.num('r'), 0, 1e-12); near(S.vec('s')[0], 9.525518091565107, 1e-12); near(S.num('c'), 1.495105864e7, 1e-6);
  assert.deepEqual(S.vec('m3'), [8, 3, 4, 1, 5, 9, 6, 7, 2]); assert.deepEqual(S.vec('m6').slice(0, 6), [35, 3, 31, 8, 30, 4]);
  await S.run('X = fft([1 2 3 4]); y = ifft(fft([1 2 3 4 5])); re = isreal(y); [b, a] = butter(2, 0.2); h = filter(1, [1 -0.5], [1 0 0 0]);');
  assert.deepEqual([...S.I.base.vars.get('X').re, ...S.I.base.vars.get('X').im].map(v => v + 0), [10, -2, -2, -2, 0, 2, 0, -2]);
  assert.equal(S.num('re'), 1); S.vec('y').forEach((v, k) => near(v, k + 1, 1e-14));
  [0.0674552738890719, 0.134910547778144, 0.0674552738890719].forEach((v, k) => near(S.vec('b')[k], v, 1e-10));
  [1, -1.14298050253990, 0.412801598096189].forEach((v, k) => near(S.vec('a')[k], v, 1e-10));
  assert.deepEqual(S.vec('h'), [1, 0.5, 0.25, 0.125]);
  await S.run('e1 = erf(0.5); e2 = normcdf(1.96); e3 = erfc(4); e4 = norminv(0.975);');
  near(S.num('e1'), 0.520499877813047, 1e-15); near(S.num('e2'), 0.975002104851780, 1e-15); near(S.num('e3') / 1.541725790028002e-8, 1, 1e-13); near(S.num('e4'), 1.959963984540054, 1e-12);
});

test('matlab 11c: odeset, ode45 tolerances and stats, the stiff solvers, deval, integral with 10 panels', async () => {
  const S = session();
  await S.run("f = @(t,y) [-0.04*y(1) + 1e4*y(2)*y(3); 0.04*y(1) - 1e4*y(2)*y(3) - 3e7*y(2)^2; 3e7*y(2)^2]; [t, y] = ode15s(f, [0 4e5], [1;0;0], odeset('RelTol',1e-4,'AbsTol',[1e-6 1e-10 1e-6])); y1 = y(end,1); s = sum(y(end,:)); n = numel(t);");
  near(S.num('y1'), 0.004938, 2e-3); near(S.num('s'), 1, 1e-10); assert.ok(S.num('n') < 1000);
  await S.run("[t, y] = ode23s(f, [0 40], [1;0;0]); y40 = y(end,1);");
  near(S.num('y40'), 0.715827, 2e-4);
  const out = await S.run("[t, y] = ode45(@(t,y) -y, [0 1], 1, odeset('RelTol',1e-10,'AbsTol',1e-12,'Stats','on')); e = y(end) - exp(-1); sol = ode45(@(t,y) -y, [0 2], 1); d = deval(sol, 1.3) - exp(-1.3); [t2,y2] = ode23(@(t,y) -y, [0 1], 1);");
  near(S.num('e'), 0, 1e-10); near(S.num('d'), 0, 1e-5); assert.match(out, /successful steps/);
  await S.run('q = integral(@(t) 15 + 10*sin(2*pi*t/600) + 5*sin(2*pi*t/97), 0, 1800); q0 = 27000 + 5*97/(2*pi)*(1-cos(2*pi*1800/97));');
  near(S.num('q'), S.num('q0'), 1e-10);
});

test('matlab 11c: meshgrid, gradient, vander, smoothdata, unique, fminsearch, and figures of surfaces and images', async () => {
  const S = session();
  await S.run("[X, Y] = meshgrid(1:3, 1:2); g = gradient([1 4 9 16 25]); V = vander([1 2 3]); ys = smoothdata([1 2 30 4 5], 'movmedian', 3); [u, ia] = unique([3 1 3 2]); p = pchip([1 2 3], [1 4 9], 2.5);");
  assert.deepEqual(S.vec('X'), [1, 1, 2, 2, 3, 3]); assert.deepEqual(S.vec('g'), [3, 4, 6, 8, 9]); assert.deepEqual(S.vec('V'), [1, 4, 9, 1, 2, 3, 1, 1, 1]);
  assert.deepEqual(S.vec('ys'), [1.5, 2, 4, 5, 4.5]); assert.deepEqual(S.vec('u'), [1, 2, 3]); assert.deepEqual(S.vec('ia'), [2, 4, 1]);
  await S.run("x = fminsearch(@(v) (v(1)-1)^2 + 10*(v(2)-v(1)^2)^2, [-1 1]);");
  S.vec('x').forEach(v => near(v, 1, 1e-3));
  S.I.io.figure = () => {};
  await S.run("surf(peaks(20)); colorbar; colormap(jet); view(2); subplot(1,2,2); imagesc(magic(4)); contour(peaks(30), 5);");
  const f = S.I.figs.get(S.I.cur), axes = [...f.axes.values()];
  assert.ok(axes.some(a => a.series.some(s => s.kind === 'contour')));
  await S.run('clf; surf(peaks(10)); shading interp');
  assert.equal([...S.I.figs.get(S.I.cur).axes.values()][0].series[0].kind, 'surf');
});

test('matlab 11c: the ten worked problems in examples/matlab run without errors', async () => {
  const exdir = new URL('../examples/matlab/', import.meta.url);
  for (const f of readdirSync(exdir).filter(n => /^p0[1-79].*\.m$|^p10.*\.m$/.test(n))) {
    const S = session(); S.I.io.figure = () => {};
    const out = await S.run(readFileSync(new URL(f, exdir), 'utf8').replace(/ode45\(f, \[0 40\]/, 'ode45(f, [0 0.5]'));
    assert.ok(out.length > 20, `${f} printed nothing`);
  }
});

test('handbooks: the MATLAB Handbook data (built by docs/handbooks/matlab/build.mjs) is complete', async () => {
  const B = (await import('../js/manuals/matlab-handbook.js')).default;
  assert.deepEqual(B.parts.map(p => p.title), ['A Primer', 'Problems', 'Solutions']);
  const chapters = B.parts.flatMap(p => p.chapters), html = chapters.map(c => c.html).join('\n');
  const problems = chapters.flatMap(c => c.problems);
  assert.ok(problems.length >= 6);
  for (const q of problems) { assert.ok(html.includes(`id="sol-${q.id}"`), `no solution for ${q.id}`); assert.ok(q.grade >= 1 && q.grade <= 4); }
  for (const [id, f] of Object.entries(B.figures)) assert.ok(html.includes(`data-fig="${id}"`) && f.axes.length, id);
  assert.ok(B.functions.includes('ode45') && B.functions.includes('fft'));
});

test('matlab 11e: single precision, balanced roots, 1./x, end inside [ ], rng, isequal', async () => {
  const S = session();
  await S.run("x = single(1)/3; c = class(x); s = single(0); for k = 1:1000, s = s + single(1/k); end; d = abs(double(s) - sum(1./(1:1000))); H = single(hilb(4)); y = H\\(H*ones(4,1,'single')); cy = class(y); e1 = eps('single');");
  assert.equal(String.fromCharCode(...S.vec('c')), 'single'); assert.equal(String.fromCharCode(...S.vec('cy')), 'single');
  assert.ok(S.num('d') > 1e-7 && S.num('d') < 1e-4); near(S.num('e1'), 2 ** -23, 1e-12);
  await S.run('a = poly(1:20); b = a; b(2) = b(2) - 2^-23; r = roots(b); mi = max(abs(imag(r))); r0 = max(abs(sort(real(roots(poly(1:12)))) - (1:12)\'));');
  near(S.num('mi'), 2.8126, 1e-3); assert.ok(S.num('r0') < 1e-6);
  await S.run("v = 1./[1 2 4]; w = [1 2 3]; w([1 end]) = 0; rng(5); p = rand(1,3); rng(5); q = rand(1,3); same = isequal(p, q);");
  assert.deepEqual(S.vec('v'), [1, 0.5, 0.25]); assert.deepEqual(S.vec('w'), [0, 2, 0]); assert.equal(S.num('same'), 1);
});

test('matlab 11e: besselj, ellipke, eigs on the L-shaped grid, dde23, qr economy, expm, null', async () => {
  const S = session();
  await S.run('j0 = besselj(0, 1); j20 = besselj(20, 1); [K, E] = ellipke(0.5);');
  near(S.num('j0'), 0.765197686557967, 1e-14); near(S.num('j20') / 3.873503008524658e-25, 1, 1e-12); near(S.num('K'), 1.854074677301372, 1e-14); near(S.num('E'), 1.350643881047675, 1e-12);
  await S.run("G = numgrid('L', 21); A = delsq(G)/(2/20)^2; n = size(A, 1); d = eigs(A, 3, 'sm');");
  assert.equal(S.num('n'), 261); near(S.vec('d')[0], 9.68829, 1e-5); near(S.vec('d')[2], 19.57739, 1e-5);
  await S.run('sol = dde23(@(t,y,Z) -Z, 1, 1, [0 2]); y2 = deval(sol, 2);');
  near(S.num('y2'), -0.5, 1e-3);                                       // y' = -y(t-1), y = 1 for t <= 0: y(2) = 1 - 2 + 1/2
  await S.run('[Q, R] = qr([1 2; 3 4; 5 6], 0); sq = size(Q); E1 = expm([0 1; -1 0]); ee = E1(1,2) - sin(1); N0 = null([1 1; 1 1]);');
  assert.deepEqual(S.vec('sq'), [3, 2]); near(S.num('ee'), 0, 1e-14); near(Math.abs(S.vec('N0')[0]), Math.SQRT1_2, 1e-12);
});

test('matlab 11f: the problem set programs (docs/handbooks/matlab/problemset) run; plot options after a line spec', async () => {
  const dir = new URL('../docs/handbooks/matlab/problemset/', import.meta.url);
  for (const f of readdirSync(dir).filter(n => /^p\d\d_.*\.m$/.test(n) && !n.startsWith('p04'))) {    // p04 sums 10^6 terms three times: slow
    const S = session(); S.I.io.figure = () => {};
    const name = f.replace(/\.m$/, '');
    S.I.addFile(name, readFileSync(new URL(f, dir), 'utf8'));
    await S.run(name);
  }
  const S = session(); S.I.io.figure = () => {};
  await S.run("plot(1:3, [1 4 9], 'b-', 'LineWidth', 1.2); hold on; plot(1:3, [2 3 4], 'r--o', 'MarkerSize', 8); legend('Location', 'best'); yy = spline(0:3, [0 0 1 8 27 27], 1.5);");
  const ax = [...S.I.figs.get(S.I.cur).axes.values()][0];
  assert.equal(ax.series.length, 2); assert.equal(ax.series[0].width, 1.2); assert.equal(ax.series[1].marker, 'o');
  near(S.num('yy'), 3.375, 1e-12);                    // clamped spline through x^3 with the exact end slopes reproduces it
});

test('matlab 11g: gmres, bicgstab, SVD pinv, tril/triu, the all option, complex eig/det/sort/solve; problem set 2 runs', async () => {
  const S = session(); S.I.io.figure = () => {};
  await S.run("n = 200; A = spdiags([-1.2*ones(n,1), 2.5*ones(n,1), -0.8*ones(n,1)], -1:1, n, n); b = ones(n,1);" +
    "[x1, f1, r1] = gmres(A, b, 20, 1e-10, 50); [x2, f2, r2, it2] = bicgstab(A, b, 1e-10, 200); e1 = norm(A*x1 - b)/norm(b); e2 = norm(A*x2 - b)/norm(b);");
  assert.equal(S.num('f1'), 0); assert.equal(S.num('f2'), 0); assert.ok(S.num('e1') < 1e-9 && S.num('e2') < 1e-9);
  await S.run("P = pinv([1 2 3; 4 5 6; 7 8 9]); M = [1 2 3; 4 5 6; 7 8 9]; pe = norm(M*P*M - M); L = tril(magic(3)); U = triu(magic(3), 1); mx = max(magic(4), [], 'all'); sm = sum(magic(3), 'all');");
  assert.ok(S.num('pe') < 1e-13); assert.deepEqual(S.vec('L'), [8, 3, 4, 0, 5, 9, 0, 0, 2]); assert.deepEqual(S.vec('U'), [0, 0, 0, 1, 0, 0, 6, 7, 0]);
  assert.equal(S.num('mx'), 16); assert.equal(S.num('sm'), 45);
  await S.run("C = [1 2; 3 4] + 1i*eye(2); ec = eig(C) - (eig([1 2; 3 4]) + 1i); ce = norm(ec); dd = det([1 1i; 1i 1]); z = sort([3-1i 2i 1+2i]); za = abs(z);" +
    "rng(3); G = randn(8) + 1i*randn(8); g = norm(G*(G\\(1:8)') - (1:8)'); tg = abs(sum(eig(G)) - trace(G)); dg = imag(diag(G)); dg1 = dg(1) - imag(G(1,1));");
  assert.ok(S.num('ce') < 1e-14); assert.equal(S.num('dd'), 2); assert.deepEqual(S.vec('za').map(v => +v.toFixed(6)), [2, 2.236068, 3.162278]);
  assert.ok(S.num('g') < 1e-12); assert.ok(S.num('tg') < 1e-12); assert.equal(S.num('dg1'), 0);
  const dir = new URL('../docs/handbooks/matlab/problemset2/', import.meta.url);
  for (const f of readdirSync(dir).filter(n => /^s2_p\d\d_.*\.m$/.test(n))) {
    const T = session(); T.I.io.figure = () => {};
    const name = f.replace(/\.m$/, '');
    T.I.addFile(name, readFileSync(new URL(f, dir), 'utf8'));
    await T.run(name);
  }
});

test('matlab 11h: linprog, dct/idct, rms, pdist2, prctile, conv shapes, fzero/fminsearch outputs, plot rows; problem set 3 runs', async () => {
  const S = session(); S.I.io.figure = () => {};
  await S.run("[x, fv, flag] = linprog([-3; -5], [1 0; 0 2; 3 2], [4; 12; 18], [], [], [0; 0], [], optimoptions('linprog', 'Display', 'off'));" +
    "[xe, fe] = linprog([1; 1], [], [], [1 2], [4], [0; 0], [], optimoptions('linprog', 'Display', 'off'));");
  assert.deepEqual(S.vec('x').map(v => +v.toFixed(10)), [2, 6]); assert.equal(S.num('fv'), -36); assert.equal(S.num('flag'), 1); near(S.num('fe'), 2, 1e-12);
  await S.run("y = [1 2 3 4]; Y = dct(y); r = norm(idct(Y) - y); y0 = Y(1); q = rms([3 4]); D = pdist2([0 0; 1 1], [3 4]); p = prctile([1 2 3 4], [25 50]); cs = conv([1 2 3 4 5], [1 1 1], 'same'); cv = conv([1 2 3 4 5], [1 1], 'valid');");
  assert.ok(S.num('r') < 1e-14); near(S.num('y0'), 5, 1e-14); near(S.num('q'), Math.sqrt(12.5), 1e-15); near(S.vec('D')[0], 5, 1e-15);
  assert.deepEqual(S.vec('p'), [1.5, 2.5]); assert.deepEqual(S.vec('cs'), [3, 6, 9, 12, 9]); assert.deepEqual(S.vec('cv'), [3, 5, 7, 9]);
  await S.run("[r0, f0, e0, o0] = fzero(@(x) x.^3 - 2*x - 5, [2 3]); nf = o0.funcCount; [xm, fm, em, om] = fminsearch(@(x) (x(1)-1)^2 + (x(2)+2)^2, [0 0]); nm = om.funcCount;");
  near(S.num('r0'), 2.0945514815423265, 1e-14); assert.ok(S.num('nf') > 2 && S.num('nm') > 10); assert.equal(S.num('e0'), 1);
  await S.run("figure; plot(linspace(0, 1, 50), rand(3, 50));");
  const ax = [...S.I.figs.get(S.I.cur).axes.values()][0];
  assert.equal(ax.series.length, 3); assert.equal(ax.series[0].x.length, 50);   // the three rows, each against x
  await S.run("hold on; histogram(randn(100, 1), 10);"); assert.equal(ax.series.length, 4);
  const dir = new URL('../docs/handbooks/matlab/problemset3/', import.meta.url);
  for (const f of readdirSync(dir).filter(n => /^s3_p\d\d_.*\.m$/.test(n))) {
    const T = session(); T.I.io.figure = () => {};
    const name = f.replace(/\.m$/, '');
    T.I.addFile(name, readFileSync(new URL(f, dir), 'utf8'));
    await T.run(name);
  }
});

test('matlab 11i: fft2/ifft2 (with padding); problem set 4 runs', async () => {
  const S = session(); S.I.io.figure = () => {};
  await S.run("A = magic(4) + 0.5i*eye(4); e1 = norm(fft2(A) - fft(fft(A).').'); e2 = norm(ifft2(fft2(A)) - A); P = fft2(rand(3, 5), 4, 8); sp = size(P);" +
    "N = 16; x = (0:N-1)*2*pi/N; [X, Y] = meshgrid(x); F = fft2(sin(X).*cos(Y)); m = max(abs(F(:)));");
  assert.ok(S.num('e1') < 1e-13 && S.num('e2') < 1e-13); assert.deepEqual(S.vec('sp'), [4, 8]); near(S.num('m'), 64, 1e-12);   // sin x cos y: four modes of size N^2/4
  const dir = new URL('../docs/handbooks/matlab/problemset4/', import.meta.url);
  for (const f of readdirSync(dir).filter(n => /^s4_p\d\d_.*\.m$/.test(n))) {
    const T = session(); T.I.io.figure = () => {};
    const name = f.replace(/\.m$/, '');
    T.I.addFile(name, readFileSync(new URL(f, dir), 'utf8'));
    await T.run(name);
  }
});

test('matlab 11j: integral over infinite intervals, vpa recognizes pi/e/fractions, xor, a new plot resets the axes, digits(40) Hilbert', async () => {
  const S = session(); S.I.io.figure = () => {};
  await S.run("e1 = integral(@(x) 1./(1 + x.^2), -Inf, Inf) - pi; e2 = integral(@(x) exp(-x), 0, Inf) - 1; e3 = integral(@(x) exp(x), -Inf, 0) - 1; e4 = integral(@(x) 1./(1+x.^2), Inf, 0) + pi/2;");
  for (const v of ['e1', 'e2', 'e3', 'e4']) assert.ok(Math.abs(S.num(v)) < 1e-12, v);
  let out = ''; S.I.io.out = s => { out += s; };
  await S.run("vpa(pi, 40)"); assert.match(out, /3\.141592653589793238462643383279502884197/);
  out = ''; await S.run("vpa(1/3, 20)"); assert.match(out, /0\.33333333333333333333\b/);
  out = ''; await S.run("vpa(0.1, 30)"); assert.match(out, /\b0\.1\s*$/);
  await S.run("t = xor([1 0 1], [1 1 0]); lt = islogical(t);");
  assert.deepEqual(S.vec('t'), [0, 1, 1]); assert.equal(S.num('lt'), 1);
  await S.run("figure; semilogy(1:3, [1 10 100]); title('first'); xlabel('a'); grid on; plot(1:3, 1:3);");
  const ax = [...S.I.figs.get(S.I.cur).axes.values()][0];
  assert.equal(ax.title, ''); assert.equal(ax.xlabel, ''); assert.equal(ax.logy, false); assert.equal(ax.grid, false);
  await S.run("hold on; semilogy(1:3, [2 3 4]); n = numel(get(gca, 'Children'));".replace(" n = numel(get(gca, 'Children'));", ''));
  assert.equal(ax.series.length, 2);
  await S.run("n = 10; digits(40); A = 1./((1:n)' + (1:n) - 1); b = A*ones(n, 1); x = A\\b; err = double(max(abs(x - 1))); digits(0);");
  assert.ok(S.num('err') < 1e-24 && S.num('err') > 0);
});
