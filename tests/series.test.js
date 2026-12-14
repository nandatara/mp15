// Phase 9a tests: series in orthogonal functions, Bessel zeros and associated Legendre functions.
// Every expected value is known in closed form; the series run at 30 digits to keep the tests quick.
import test from 'node:test';
import assert from 'node:assert/strict';
import { S, resetAll } from '../js/core/state.js';
import { keys } from '../js/core/dispatch.js';
import { fullStr, D, setP } from '../js/core/precision.js';
import { besselJ, besselI } from '../js/functions/special/bessel.js';

const L = { timeout: 120000 };
const prog = body => `g rs f sst sqrt ${body} g gsb g rs`;          // LBL A … RTN
const close = (v, want, tol = 1e-25) => assert.ok(new D(v).minus(want).abs().lte(new D(tol).times(D.max(1, new D(want).abs()))), `${fullStr(new D(v))} vs ${want}`);
const res = (i, j = 0) => S.M[S.result].v[i * S.M[S.result].c + j];
function fresh(p = 30) { resetAll(); keys(`${String(p).split('').join(' ')} h 7`); }

test('Fourier series of a square wave: bₙ = 4/(nπ) for odd n, the rest 0', L, () => {
  fresh(); keys(prog('h chs'));                                         // sgn x
  keys('g eex 5 p:ser.four sqrt');
  const pi = D.acos(-1);
  close(res(1, 1), new D(4).div(pi)); close(res(3, 1), new D(4).div(pi.times(3))); close(res(5, 1), new D(4).div(pi.times(5)));
  close(res(2, 1), 0); close(res(1, 0), 0); close(res(0, 0), 0);
  assert.ok(S.y.lt('1e-20'), 'error estimate');
  keys('5 enter g eex 2 div p:ser.sumn');                               // Σ₅(π/2) = (4/π)(1 − 1/3 + 1/5)
  close(S.x, new D(4).div(pi).times(new D(1).minus(new D(1).div(3)).plus(new D(1).div(5))));
});

test('cosine and sine series on a half range', L, () => {
  fresh(); keys(prog('enter mul'));                                     // x²
  keys('1 enter 4 p:ser.cos sqrt');                                     // on [0, 1]: a₀ = 2/3, aₙ = 4(−1)ⁿ/(nπ)²
  const pi2 = D.acos(-1).pow(2);
  close(res(0), new D(2).div(3)); close(res(1), new D(-4).div(pi2)); close(res(2), new D(1).div(pi2));
  fresh(); keys(prog('1'));                                             // f = 1 on [0, π]: bₙ = 4/(nπ) odd
  keys('g eex 3 p:ser.sin sqrt');
  assert.equal(S.M[S.result].r, 3);
  close(res(0), new D(4).div(D.acos(-1))); close(res(1), 0);
});

test('Legendre series: sgn x has c₁ = 3/2, c₃ = −7/8, c₅ = 11/16; a cubic is reproduced', L, () => {
  fresh(); keys(prog('h chs'));
  keys('5 p:ser.leg sqrt');
  close(res(1), '1.5'); close(res(3), '-0.875'); close(res(5), '0.6875'); close(res(0), 0); close(res(2), 0);
  fresh(); keys(prog('enter enter mul mul 2 sub'));                     // x³ − 2
  keys('3 p:ser.leg sqrt 0 dot 7 p:ser.sum');
  close(S.x, '-1.657');
});

test('Chebyshev series of eˣ: cₙ = 2Iₙ(1)', L, () => {
  fresh(); keys(prog('exp'));
  keys('8 p:ser.cheb sqrt');
  close(res(0), besselI(new D(0), new D(1)).times(2)); close(res(2), besselI(new D(2), new D(1)).times(2));
  close(res(0), '2.532131755504017', 1e-15);
  keys('0 dot 3 p:ser.sum'); close(S.x, new D('0.3').exp(), 1e-8);           // 8 terms: error ≈ 2 I₉(1)/… ~ 1e-9
});

test('Hermite series of cos x and Laguerre series of e^(−x)', L, () => {
  fresh(); keys(prog('g 8 cos'));                                    // RAD, cos x
  keys('4 p:ser.herm sqrt');
  const q = new D('-0.25').exp();
  close(res(0), q); close(res(2), q.div(-8)); close(res(4), q.div(384)); close(res(1), 0);
  fresh(); keys(prog('chs exp'));
  keys('4 p:ser.lag sqrt');
  close(res(0), '0.5'); close(res(3), '0.0625'); close(res(4), '0.03125');
});

test('Fourier–Bessel series of 1 on [0, 1]: cₖ = 2/(jₖ J₁(jₖ))', L, () => {
  fresh(); keys(prog('1'));
  keys('1 enter 0 enter 3 p:ser.fb sqrt');
  for (let k = 0; k < 3; k++) {
    const j = res(k, 1);
    close(res(k, 0), new D(2).div(j.times(besselJ(new D(1), j))), 1e-20);
  }
  close(res(0, 1), '2.404825557695773', 1e-15);
});

test('Bessel zeros and associated Legendre functions', L, () => {
  fresh(50);
  const zero = (nu, k, d, approx) => {
    keys(`${nu} enter ${k} p:spec.${d ? 'jdz' : 'jz'}`);
    const x = S.x, n = new D(nu), r = d ? n.div(x).times(besselJ(n, x)).minus(besselJ(n.plus(1), x)) : besselJ(n, x);
    assert.ok(r.abs().lt('1e-45'), `residual ${r}`); close(x, approx, 1e-12);
  };
  zero(0, 1, false, '2.404825557695773'); zero(1, 1, false, '3.831705970207512'); zero(0, 3, false, '8.653727912911013');
  zero(1, 1, true, '1.841183781340659'); zero(0, 1, true, '3.831705970207512'); zero(2, 2, true, '6.706133194158460');
  keys('2 enter 1 enter 0 dot 5 p:spec.plm'); close(S.x, new D('-1.5').times(new D('0.75').sqrt()), 1e-45);
  keys('3 enter 2 enter 0 dot 5 p:spec.plm'); close(S.x, '5.625');
  keys('2 enter 1 chs enter 0 dot 5 p:spec.plm'); close(S.x, new D('0.25').times(new D('0.75').sqrt()), 1e-45);
  setP(50);
});

test('exact Fourier and Legendre series on the Symbolic tab', L, async () => {
  setP(50);
  const { parse } = await import('../js/symbolic/parse.js');
  const { toText } = await import('../js/symbolic/print.js');
  const { fourierSeries, legendreSeries } = await import('../js/symbolic/series.js');
  const F = (f, L, n) => toText(fourierSeries(parse(f), 'x', parse(L), n));
  assert.equal(F('x^2', 'pi', 3), 'pi^2/3 - 4*cos(x) + cos(2*x) - 4*cos(3*x)/9');
  assert.equal(F('sign(x)', 'pi', 3), '4*sin(x)/pi + 4*sin(3*x)/(3*pi)');
  assert.equal(F('abs(x)', '1', 3), '1/2 - 4*cos(pi*x)/pi^2 - 4*cos(3*pi*x)/(9*pi^2)');
  assert.equal(toText(legendreSeries(parse('sign(x)'), 'x', 5)), '3*legendrep(1, x)/2 - 7*legendrep(3, x)/8 + 11*legendrep(5, x)/16');
  assert.equal(toText(legendreSeries(parse('x^3'), 'x', 4)), '3*legendrep(1, x)/5 + 2*legendrep(3, x)/5');
  assert.throws(() => fourierSeries(parse('1/(2+cos(x))'), 'x', parse('pi'), 1), /numerical check/);
});
