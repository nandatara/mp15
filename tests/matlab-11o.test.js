// Phase 11o tests: MATLAB features found missing while running the 110-problem numerical analysis course.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Interp } from '../js/matlab/interp.js';

function session() {
  let out = '';
  const I = new Interp({ out: s => { out += s; }, input: async () => '' });
  return { run: async src => { out = ''; await I.evalText(src); return out; }, num: n => I.base.vars.get(n).re[0], vec: n => Array.from(I.base.vars.get(n).re), val: n => I.base.vars.get(n) };
}
const near = (a, b, tol = 1e-10) => assert.ok(Math.abs(a - b) <= tol * Math.max(1, Math.abs(b)), `${a} ≉ ${b}`);

test('matlab 11o: [L,U,p] = lu(A,"vector") and find(x,k,"last")', async () => {
  const S = session();
  await S.run("A = [1 2; 3 4]; [L,U,p] = lu(A,'vector'); e = norm(L*U - A(p,:)); k = find([1 0 1 1 0], 2, 'last');");
  near(S.num('e'), 0, 1e-15); assert.deepEqual(S.vec('p'), [2, 1]); assert.deepEqual(S.vec('k'), [3, 4]);
});

test('matlab 11o: integral copes with endpoint singularities (quadgk transform)', async () => {
  const S = session();
  await S.run("a = integral(@(t) 1./sqrt(1-t.^2), -1, 1, 'RelTol', 1e-13); b = integral(@(t) 1./sqrt(t), 0, 1); c = integral(@(x) sin(x), pi, 0);");
  near(S.num('a'), Math.PI, 1e-12); near(S.num('b'), 2, 1e-12); near(S.num('c'), -2, 1e-12);
});

test('matlab 11o: complex polyval, mat2str, tril/triu', async () => {
  const S = session();
  await S.run("y = polyval([1 -4.5 8 -6 0.5 1.5], 0.4+0.9i); s = mat2str([1+2i 3-0.5i]); T = tril([1i 2; 3i 4], -1);");
  const y = S.val('y'); near(y.re[0], -0.42841, 1e-12); near(y.im[0], -2.49471, 1e-12);
  assert.match(await S.run('disp(s)'), /\[1\+2i 3-0\.5i\]/);
  assert.equal(S.val('T').im[0], 0); assert.equal(S.val('T').im[1], 3);
});

test('matlab 11o: trapz/cumtrapz along a dimension', async () => {
  const S = session();
  await S.run("x = 0:0.5:1; M = [1 2 3; 4 5 6]; r = trapz(x, M, 2); c = trapz(x, M'); s = trapz(0.5, [1 2 3]); q = cumtrapz([1 2 3; 4 5 6]);");
  assert.deepEqual(S.vec('r'), [2, 5]); assert.deepEqual(S.vec('c'), [2, 5]); assert.equal(S.num('s'), 2); assert.deepEqual(S.vec('q'), [0, 2.5, 0, 3.5, 0, 4.5]);
});

test('matlab 11o: complex QR, column-pivoted QR, generalized eig', async () => {
  const S = session();
  await S.run("A = [1+1i 2 3; 3 4i 1; 2 1-1i 5]; [Q,R] = qr(A); E = Q*R - A; e1 = max(abs(E(:))); G = Q'*Q - eye(3); e2 = max(abs(G(:)));");
  near(S.num('e1'), 0, 1e-14); near(S.num('e2'), 0, 1e-14);
  await S.run("B = magic(4); [Q,R,P] = qr(B); e3 = norm(B*P - Q*R); d = abs(diag(R)); [Q2,R2,v] = qr(B,0);");
  near(S.num('e3'), 0, 1e-13); assert.ok(S.vec('d')[3] < 1e-12); assert.equal(S.vec('v').length, 4);
  await S.run('lam = eig([2 0; 0 3], [1 0; 0 2]);');
  assert.deepEqual(S.vec('lam'), [1.5, 2]);
});

test('matlab 11o: odeset Events stops ode45 at the event', async () => {
  const S = session();
  await S.run("function [v,term,d] = evf(t,y), v = y - 0.5; term = 1; d = 0; end");
  await S.run("o = odeset('Events', @evf, 'RelTol', 1e-10, 'AbsTol', 1e-12);");
  await S.run("[t,y,te,ye,ie] = ode45(@(t,y) -y, [0 5], 1, o);");
  near(S.num('te'), Math.log(2), 1e-8); near(S.num('ye'), 0.5, 1e-9); assert.equal(S.num('ie'), 1);
});

test('matlab 11o: linprog (simplex with Bland fallback) on a minimax fit', async () => {
  const S = session();
  await S.run("xg = linspace(-1,1,201)'; V = xg.^(0:5); A = [V, -ones(201,1); -V, -ones(201,1)]; b = [exp(xg); -exp(xg)]; z = linprog([zeros(6,1); 1], A, b); t = z(end);");
  near(S.num('t'), 4.5199e-5, 2e-3);
});
