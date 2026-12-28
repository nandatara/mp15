// Phase 13 tests: complex matrices in the MATLAB tab (js/matlab/clinalg.js, complex.js). Reference values come from
// NumPy/SciPy or closed forms; factorizations are checked by multiplying them back.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Interp } from '../js/matlab/interp.js';
import * as L from '../js/matlab/clinalg.js';

const setup = "A = [1+2i 2 -1i; 3i 4-1i 1; 2 -1+1i 0.5]; T = [1+1i 2; 0 1i; 3-1i 4; 1 1]; R = [1 2 3; -4 5 1; 2 -6 3]; H = A'*A + eye(3); v = [1+2i -3+1i 2i 0.5];";
/** every line must be true: a scalar or an array of true values */
async function holds(...lines) { const I = new Interp({ out() {} }); await I.evalText(setup); for (const l of lines) { let k = -1, d = 0; [...l].forEach((c, i) => { if ('([{'.includes(c)) d++; if (')]}'.includes(c)) d--; if (c === ';' && !d) k = i; }); const pre = k < 0 ? '' : l.slice(0, k + 1), cond = l.slice(k + 1).trim(); await I.evalText(`${pre} ok__ = all(all(${cond}));`); assert.equal(I.base.vars.get('ok__').re[0], 1, l); } }
const small = e => `norm(${e}) < 1e-12`;

test('complex: svd — full, economy, wide, rank-deficient; norm, cond, rank, pinv, null, orth', async () => {
  await holds(`[U,S,V] = svd(A); ${small("U*S*V' - A")}`, `[U,S,V] = svd(A); ${small("U'*U - eye(3)")}`, `[U,S,V] = svd(A); ${small("V'*V - eye(3)")}`,
    `[U,S,V] = svd(T); isequal(size(U), [4 4]) & isequal(size(S), [4 2]) & ${small("U*S*V' - T")} & ${small("U'*U - eye(4)")}`,
    `[U,S,V] = svd(T,'econ'); isequal(size(U), [4 2]) & ${small("U*S*V' - T")}`, `[U,S,V] = svd(T.',0); isequal(size(V), [4 4]) & ${small("U*S*V' - T.'")}`,
    `s = svd(A); ${small("s - sqrt(flipud(eig(A'*A)))")}`, `s = svd(A); abs(norm(A) - s(1)) < 1e-13 & abs(cond(A) - s(1)/s(3)) < 1e-11`,
    `B = T*T'; rank(B) == 2 & isequal(size(null(B)), [4 2]) & ${small('B*null(B)')} & isequal(size(orth(B)), [4 2])`,
    `P = pinv(T*T'); B = T*T'; ${small('B*P*B - B')} & ${small("(B*P)' - B*P")} & ${small('pinv(T)*T - eye(2)')}`, 'isequal(svd([3i 0; 0 -4]), [4; 3])');
});

test('complex: eigenvectors — complex, Hermitian, real with complex pairs, defective, left, generalized', async () => {
  await holds(`[V,D] = eig(A); ${small('A*V - V*D')} & max(abs(vecnorm(V) - 1)) < 1e-14`, `[V,D] = eig(H); ${small('H*V - V*D')} & ${small("V'*V - eye(3)")} & isreal(D)`,
    `[V,D] = eig(R); ${small('R*V - V*D')} & isequal(V(:,1), conj(V(:,2)))`, `[V,D] = eig([0 1; -1 0]); isequal(diag(D), [-1i; 1i])`, `[V,D] = eig([1 1; 0 1]); ${small('[1 1;0 1]*V - V*D')} & isreal(V)`,
    `[V,D,W] = eig(A); ${small("W'*A - D*W'")}`, `[V,D,W] = eig(R); ${small("W'*R - D*W'")}`, `[V,d] = eig(A,'vector'); ${small('A*V - V*diag(d)')}`,
    `[V,D] = eig(R, [2 1 0; 1 3 0; 0 0 1]); ${small('R*V - [2 1 0;1 3 0;0 0 1]*V*D')}`, `c = condeig([1 1000; 0 2]); abs(c(1) - sqrt(1+1e6)) < 1e-6`,
    `[V,D] = eigs(A, 2); ${small('A*V - V*D')} & abs(D(1,1)) >= abs(D(2,2))`, 'B = [1 1e10; 1e-10 1]; [V,D] = eig(B); norm(diag(D) - [0; 2]) < 1e-12');
});

test('complex: qr with pivoting, lu, chol, hess, schur', async () => {
  await holds(`[Q,Z] = qr(A); ${small('Q*Z - A')}`, `[Q,Z,E] = qr(A); ${small('Q*Z - A*E')} & ${small("Q'*Q - eye(3)")} & all(diff(abs(diag(Z))) <= 1e-12)`, `[Q,Z,p] = qr(T,0); isequal(size(Q), [4 2]) & ${small('Q*Z - T(:,p)')}`,
    `[X,U,P] = lu(A); ${small('X*U - P*A')} & max(max(abs(X))) <= 1 + 1e-15`, `[X,U,p] = lu(T,'vector'); ${small('X*U - T(p,:)')}`, `C = chol(H); ${small("C'*C - H")} & istriu(C)`, `C = chol(H,'lower'); ${small("C*C' - H")} & istril(C)`, `C = chol([4 1; 1 3],'lower'); ${small("C*C' - [4 1;1 3]")} & istril(C)`, '[C,p] = chol([1 2i; -2i 1]); p == 2',
    `[P,X] = hess(A); ${small("P*X*P' - A")} & X(3,1) == 0`, `[U,X] = schur(A); ${small("U*X*U' - A")} & istriu(X)`, `[U,X] = schur(R); isreal(X) & ${small("U*X*U' - R")} & X(3,1) == 0`, `[U,X] = schur(R,'complex'); istriu(X) & ${small("U*X*U' - R")}`, '[U,X] = schur(zeros(3)); isequal(X, zeros(3))');
  const I = new Interp({ out() {} }); await assert.rejects(I.evalText('chol([1 2i; -2i 1])'), /positive definite/);
});

test('complex: functions of a matrix', async () => {
  await holds(`X = sqrtm(A); ${small('X*X - A')}`, `${small('expm(logm(A)) - A')}`, `${small('logm([4 1; 1 3]) - [1.34698492 0.29607457; 0.29607457 1.05091035]').replace('1e-12', '1e-6')}`, `isreal(sqrtm([4 1; 1 3]))`, `X = sqrtm([-4 0; 0 9]); ${small('X - diag([2i 3])')}`, `${small('expm([0 -pi; pi 0]*1i) - [cosh(pi) -1i*sinh(pi); 1i*sinh(pi) cosh(pi)]').replace('1e-12', '1e-11')}`,
    `${small('A^0.5*A^0.5 - A')}`, `${small('A^(1/3)*A^(1/3)*A^(1/3) - A')}`, `${small('[1 1; 0 1]^0.5 - [1 0.5; 0 1]')}`, `${small('2^[1 0; 0 3] - diag([2 8])')}`, `${small('A^2 - A*A')}`);
});

test('complex: no silent loss of the imaginary part', async () => {
  await holds(`${small('sinh(v) - (exp(v)-exp(-v))/2')}`, `${small('tan(v) - sin(v)./cos(v)')}`, `${small('tanh(atanh(v)) - v')}`, `${small('sinh(asinh(v)) - v')}`, `${small('cosh(acosh(v)) - v')}`, `${small('tan(atan(v)) - v')}`, 'abs(acosh(0.5) - 1i*pi/3) < 1e-15', 'abs(atanh(2) - (log(3)/2 + 1i*pi/2)) < 1e-15',
    `${small('kron([1i 2], [3; 1i]) - [3i 6; -1 2i]')}`, `${small('conv([1 1i],[1 -1i]) - [1 0 1]')}`, `${small("sort(roots([1 -(1+2i) (2i)])) - [1; 2i]")}`, `r = roots(v); ${small('polyval(v, r)').replace('1e-12', '1e-11')}`, 'isequal(poly([1i -1i]), [1 0 1])', 'isequal(diff([1i 3 2-1i]), [3-1i -1-1i])', 'mean([1i 3i]) == 2i', 'abs(var([1i -1i 1 -1]) - 4/3) < 1e-15', 'any([0 1i]) & ~all([0 1i]) & nnz([0 1i 2]) == 2 & isequal(find([0 1i 2]), [2 3])', '~isequal([1i 2],[0 2]) & isequal({1i,2},{1i,2})', 'isequal(toeplitz([1 2i]), [1 2i; -2i 1])', 'ishermitian([1 2i; -2i 3]) & ~issymmetric([1 2i; -2i 3]) & issymmetric([1 2i; 2i 3])');
  const I = new Interp({ out() {} }); for (const f of ['erf', 'gamma', 'median']) await assert.rejects(I.evalText(`${f}([1i 2])`), /complex input is not supported/);
});

test('piecewise polynomials: spline and pchip in pp-form, ppval, mkpp, unmkpp', async () => {
  await holds('x = 0:5; y = sin(x); p = spline(x,y); t = 0:0.1:5; max(abs(ppval(p,t) - spline(x,y,t))) < 1e-14', 'p = pchip([0 1 3 4],[0 1 1 5]); t = 0:0.1:4; max(abs(ppval(p,t) - pchip([0 1 3 4],[0 1 1 5],t))) < 1e-14', '[b,c,n,k] = unmkpp(spline(0:3,(0:3).^3)); n == 3 & k == 4 & norm(c - [1 0 0 0; 1 3 3 1; 1 6 12 8]) < 1e-12', 'q = mkpp([0 1 2],[1 0; -1 1]); isequal(ppval(q,[0.5 1.5]), [0.5 0.5])', "p = spline(0:3,[0 0 1 8 27 0]); abs(ppval(p, 1) - 1) < 1e-14");
});

test('complex: random matrices of every shape multiply back', () => {
  let s = 11; const rnd = () => (s = (s * 16807) % 2147483647) / 1073741823.5 - 1, rand = (m, n) => { const A = L.cm(m, n); for (let k = 0; k < m * n; k++) { A.re[k] = rnd(); A.im[k] = rnd(); } return A; };
  const dist = (A, B) => Math.sqrt(A.re.reduce((t, x, k) => t + (x - B.re[k]) ** 2 + (A.im[k] - B.im[k]) ** 2, 0)), diag = (m, n, d, e) => { const D = L.cm(m, n); d.forEach((x, i) => { D.re[i + i * m] = x; if (e) D.im[i + i * m] = e[i]; }); return D; };
  for (let t = 0; t < 60; t++) { const A = rand(1 + t % 7, 1 + (t * 5) % 6), d = L.csvd(A, t % 2 === 0); assert.ok(dist(L.mul(L.mul(d.U, diag(d.U.c, d.V.c, [...d.s])), L.herm(d.V)), A) < 1e-13); const B = rand(1 + t % 8, 1 + t % 8), S = L.cschur(B), e = L.ceig(B); assert.ok(dist(L.mul(L.mul(S.U, S.T), L.herm(S.U)), B) < 1e-13); assert.ok(dist(L.mul(B, e.V), L.mul(e.V, diag(B.r, B.r, [...e.wr], [...e.wi]))) < 1e-13); }
});
