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
