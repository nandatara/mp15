// Phase 12 tests: the SPICE engine (js/spice). Results are checked against closed forms and against solutions
// computed separately with SciPy (fsolve, solve_ivp, matrix exponentials); device derivatives against differences.
import test from 'node:test';
import assert from 'node:assert/strict';
import { simulate, trace, curve, at, readProbe, toCSV } from '../js/spice/index.js';
import { parseNum, parseExpr, evalConst } from '../js/spice/expr.js';
import { parseNetlist, elaborate } from '../js/spice/netlist.js';
import { EXAMPLES } from '../js/spice/examples.js';
import { Interp } from '../js/matlab/interp.js';

const near = (a, b, tol = 1e-6) => assert.ok(Math.abs(a - b) <= tol * Math.max(1e-12, Math.abs(b)), `${a} ≉ ${b}`);
const close = (a, b, tol) => assert.ok(Math.abs(a - b) <= tol, `${a} ≉ ${b} (±${tol})`);
const node = (R, n, k = 0) => R.ops[k].nodes.find(q => q[0] === n)[1];
const val = (run, e, x) => at(run.x, trace(run, e).re, x);

test('spice: numbers with suffixes, expressions, parameters and functions', () => {
  for (const [s, v] of [['4.7k', 4700], ['10uF', 1e-5], ['1MEG', 1e6], ['1M', 1e-3], ['2.2u', 2.2e-6], ['5mil', 127e-6], ['1e3', 1000], ['3V', 3], ['.5', 0.5]]) assert.equal(parseNum(s), v, s);
  assert.ok(Number.isNaN(parseNum('Q2N2222')));
  assert.equal(evalConst(parseExpr('2+3*4**2-if(1>2,5,6)'), { get: () => undefined }), 44);
});

test('spice: bias points — divider with .TF, diode, bipolar stage (against SciPy)', async () => {
  let R = await simulate('divider\nV1 in 0 1\nR1 in out 1k\nR2 out 0 3k\n.OP\n.TF V(out) V1\n'); near(node(R, 'out'), 0.75, 1e-12); assert.match(R.text, /INPUT RESISTANCE AT V1 = 4\.000E\+03/); assert.match(R.text, /OUTPUT RESISTANCE AT V\(out\) = 7\.500E\+02/);
  R = await simulate('ce\nVCC c 0 12\nR1 c b 47k\nR2 b 0 10k\nRC c k 2.2k\nRE e 0 1k\nQ1 k b e QN\n.model QN NPN(IS=1e-14 BF=250 VAF=75 IKF=.3 ISE=1e-14 NE=1.4 BR=6)\n');
  close(node(R, 'b'), 2.0560695, 1e-6); close(node(R, 'k'), 8.94495591, 1e-6); close(node(R, 'e'), 1.39462244, 1e-6);
  R = await simulate('fets\nVD d 0 10\nVG g 0 -1\nJ1 d g 0 JN\nM1 d m 0 0 MN W=10u L=1u\nVM m 0 3\n.model JN NJF(VTO=-3 BETA=1m)\n.model MN NMOS(VTO=1 KP=100u)\n'); const id = n => R.ops[0].devices.find(d => d.name === n).op.ID; near(id('M1'), 2e-3, 1e-6); near(id('J1'), 4e-3, 1e-6);
});

test('spice: transients — RC, rectifier, transformer and transmission line', async () => {
  let R = await simulate('rc\nV1 in 0 1\nR1 in out 1k\nC1 out 0 1u IC=0\n.tran 10u 5m UIC\n'), r = R.runs[0], y = trace(r, 'V(out)').re; r.x.forEach((t, i) => close(y[i], 1 - Math.exp(-t / 1e-3), 2e-6));
  R = await simulate('r\nV1 a 0 SIN(0 10 60)\nR1 a x 10\nD1 x o DM\nC1 o 0 47u\nRL o 0 500\n.model DM D(IS=1n N=1.8)\n.options reltol=1e-5\n.tran 10u 30m\n'); r = R.runs[0]; [[0.004, 8.56361817], [0.01, 7.11824431], [0.0205, 8.41629228], [0.03, 6.17831964]].forEach(([t, v]) => close(val(r, 'V(o)', t), v, 5e-4));
  R = await simulate('x\nV1 a 0 1\nR1 a b 1\nL1 b 0 1m\nL2 c 0 4m\nK1 L1 L2 .9\nR2 c 0 10\n.tran 1u 2m UIC\n.options reltol=1e-5\n'); r = R.runs[0]; close(val(r, 'V(c)', 5e-4), 0.96386072, 1e-4); close(val(r, 'I(R1)', 2e-3), 0.83456318, 1e-5);
  R = await simulate('line\nV1 a 0 PULSE(0 1 0 1p 1p 100n 200n)\nRS a b 25\nT1 b 0 c 0 Z0=50 TD=10n\nRL c 0 100\n.tran .1n 60n\n'); r = R.runs[0]; close(val(r, 'V(c)', 5e-9), 0, 1e-9); close(val(r, 'V(c)', 15e-9), 8 / 9, 1e-9); close(val(r, 'V(c)', 35e-9), 8 / 9 * (1 - 1 / 9), 1e-9);
});

test('spice: the third-order method beats the classical ones at equal tolerance', async () => {
  const a = 5000, w0 = 1 / Math.sqrt(1e-9), w = Math.sqrt(w0 * w0 - a * a), err = {};
  for (const m of ['SDIRK', 'TRAP', 'GEAR', 'BE']) { const R = await simulate(`ring\nL1 1 0 1m IC=0\nC1 1 0 1u IC=1\nR1 1 0 100\n.options reltol=1e-3 method=${m}\n.tran 1u .5m UIC\n`), r = R.runs[0], y = trace(r, 'V(1)').re; err[m] = Math.max(...Array.from(r.x, (t, i) => Math.abs(y[i] - Math.exp(-a * t) * (Math.cos(w * t) - a / w * Math.sin(w * t))))); }
  assert.ok(err.SDIRK < 3e-5); assert.ok(err.TRAP < 2e-3 && err.TRAP > 10 * err.SDIRK); assert.ok(err.GEAR > err.TRAP); assert.ok(err.BE > err.GEAR);
});

test('spice: AC, noise and Fourier against closed forms', async () => {
  let R = await simulate('n\nV1 a 0 AC 1\nR1 a b 1k\nC1 b 0 1n\n.ac dec 40 1 1G\n.noise V(b) V1\n'); const [ac, n] = R.runs;
  ac.x.forEach((f, i) => { const h = 2 * Math.PI * f * 1e-6; close(curve(ac, 'DB(V(b))')[i], -10 * Math.log10(1 + h * h), 1e-9); close(curve(ac, 'VP(b)')[i], -Math.atan(h) * 180 / Math.PI, 1e-9); });
  near(n.col.get('V(ONOISE)')[0], Math.sqrt(4 * 1.380649e-23 * 300.15 * 1e3), 1e-6); near(n.total, Math.sqrt(1.380649e-23 * 300.15 / 1e-9), 1e-3);       // kT/C
  R = await simulate('sq\nV1 a 0 PULSE(-1 1 0 1n 1n .5m 1m)\nR1 a 0 1\n.tran 1u 2m\n.four 1k V(a)\n'); const { h } = R.fourier[0]; near(h[0][1], 4 / Math.PI, 1e-3); near(h[2][1], 4 / Math.PI / 3, 1e-3); close(h[1][1], 0, 1e-6); close(h[0][2], 0, 0.01);
});

test('spice: every device derivative agrees with finite differences', () => {
  const c = elaborate(parseNetlist(`dv\nV0 z 0 1\nR0 z 0 1\nD1 a b DX 2\nQ1 a b c s QN 1.5\nQ2 a b c QP\nM1 a b c s MN W=20u L=2u AD=50p AS=60p PD=20u PS=22u\nM2 a b c s MP W=20u L=2u\nJ1 a b c JN\nJ2 a b c JP\nS1 a b c s SW
E1 a b VALUE={V(c,s)*exp(V(a)/3)+pwr(V(b)+3,1.5)+if(V(c)>0,tanh(V(s)),2)}\nG1 a b POLY(2) (a,b) (c,s) .1 .2 .3 .4 .5 .6\nR1 a 0 1\nR2 b 0 1\nR3 c 0 1\nR4 s 0 1
.model DX D(IS=1e-12 N=1.3 RS=2 ISR=1e-10 IKF=.01 CJO=3p TT=5n BV=6 IBV=1m VJ=.7 M=.4)\n.model QN NPN(IS=1e-14 VAF=50 VAR=12 IKF=.01 ISE=1e-13 IKR=.02 ISC=1e-13 RB=100 RC=3 RE=.5 CJE=2p CJC=1p TF=.3n XTF=2 VTF=3 ITF=.02 TR=10n CJS=1p MJS=.4 XCJC=.6)
.model QP PNP(IS=1e-14 BF=80 VAF=50 CJE=2p CJC=1p TF=.3n NK=.6 IKF=.02)\n.model MN NMOS(VTO=.7 KP=50u GAMMA=.5 LAMBDA=.03 TOX=20n CGSO=.3n CGDO=.3n CJ=1m CJSW=.2n RD=5 RS=6 PHI=.65)\n.model MP PMOS(VTO=-.8 KP=20u GAMMA=.4 LAMBDA=.04)
.model JN NJF(VTO=-2 BETA=1m LAMBDA=.02 RD=5 RS=5 CGS=2p CGD=1p)\n.model JP PJF(VTO=-2 BETA=1m LAMBDA=.02)\n.model SW VSWITCH(RON=1 ROFF=1k VON=1 VOFF=-1)\n`));
  const ctx = { tran: false, time: 0, src: 1, gmin: 1e-12, first: false, limited: 0, a0: 0 }; let s = 7; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647;
  for (let trial = 0; trial < 60; trial++) for (const d of c.devs) {
    if ('VR'.includes(d.type)) continue; const v = Float64Array.from({ length: d.k }, () => 1.6 * rnd() - 0.8); if ('MJ'.includes(d.type)) for (let i = 0; i < d.k; i++) v[i] *= 3; if (d.type === 'Q') for (let i = 4; i < d.k; i++) v[i] = v[i - 4] + 0.02 * rnd(); if (d.type === 'M') for (let i = 4; i < d.k; i++) v[i] = v[(i - 4) * 2] + 0.02 * rnd();
    const ev = u => { for (let i = 0; i < 40; i++) { ctx.limited = 0; d.eval(u, ctx); if (!ctx.limited) break; } return [d.I.slice(), d.G.slice(), d.Q.slice(), d.C.slice()]; }, [I, G, , C] = ev(v), h = 1e-6; if (Math.max(...I.map(Math.abs)) > 10) continue;
    let sg = 1e-12, sc = 1e-30, eg = 0, ec = 0; for (let j = 0; j < d.k; j++) { const p = v.slice(), m = v.slice(); p[j] += h; m[j] -= h; const a = ev(p), b = ev(m); for (let i = 0; i < d.k; i++) { const g = (a[0][i] - b[0][i]) / 2 / h, q = (a[2][i] - b[2][i]) / 2 / h; sg = Math.max(sg, Math.abs(g)); sc = Math.max(sc, Math.abs(q)); eg = Math.max(eg, Math.abs(g - G[i * d.k + j])); ec = Math.max(ec, Math.abs(q - C[i * d.k + j])); } }
    assert.ok(eg < 1e-7 * sg, `${d.name}: conductances`); assert.ok(ec < 1e-7 * sc + 1e-22, `${d.name}: capacitances`);
  }
});

test('spice: PSpice syntax — .PARAM, .FUNC, .STEP, .TEMP, .LIB, AKO, subcircuits, nested .DC', async () => {
  const lib = '* parts\n.SUBCKT DIV in out PARAMS: K=2\nR1 in out {(K-1)*1k}\nR2 out 0 1k\n.ENDS\n.MODEL QB NPN(IS=1e-14 BF=100 LOT=5%)\n.MODEL Q9 AKO:QB NPN(BF=333)\n';
  let R = await simulate('p\n.PARAM b={a*2} a=3\n.FUNC sq(x) {x*x}\nV1 1 0 {sq(b)} ; 36 V\nX1 1 2 DIV PARAMS: K=4\nIB 0 b 1u\nVC c 0 5\nQ1 c b 0 Q9\n.LIB "C:\\my\\parts.lib"\n', { files: { 'parts.lib': lib } }); near(node(R, '2'), 9, 1e-9); near(R.ops[0].devices[0].op.IC, 3.33e-4, 0.1);
  R = await simulate('s\nV1 c 0 5\nIB 0 b 10u\nQ1 c b 0 QN\n.model QN NPN(BF=100)\n.step NPN QN(BF) 100 300 100\n.dc V1 1 5 2 IB LIST 10u 20u\n'); assert.equal(R.runs.length, 6); near(curve(R.runs[5], 'IC(Q1)')[2], 6e-3, 1e-3); assert.match(R.runs[5].label, /BF\) = 300, IB = 20 µ/);
  R = await simulate('t\nI1 0 1 1m\nR1 1 0 1k TC=.001,.00001\n.temp 27 127\n'); near(node(R, '1', 0), 1, 1e-9); near(node(R, '1', 1), 1.2, 1e-9);
});

test('spice: errors point at their line, and the classic traps are explained', async () => {
  const fails = async (s, line, re) => assert.rejects(simulate(s), e => e.line === line && re.test(e.message) || assert.fail(`${e.line}: ${e.message}`));
  await fails('a\nV1 1 0 1\nR1 1 0 {2*(3}\n', 3, /missing/); await fails('a\nV1 1 0 5\nQ1 1 1 0 Q2N2222\n.lib eval.lib\n', 3, /eval\.lib/); await fails('a\nV1 1 0 1\nL1 1 0 1m\n', 3, /loop/); await fails('a\nV1 1 0 1\nC1 1 2 1u\nC2 2 0 1u\n', 0, /floating/); await fails('a\nR1 1 0 1\nR1 1 0 1\n', 3, /twice/);
  let R = await simulate('V1 1 0 5\nR1 1 0 1k\nR2 1 0 1k\n'); assert.match(R.notes[0].text, /title/); R = await simulate('a\nV1 1 0 1\nR1 1 0 1M\nC1 1 0 1F\n'); assert.match(R.notes[0].text, /milli/); assert.match(R.notes[1].text, /femto/);
});

test('spice: reading PSpice data — CSV, copied traces, CSDF and .OUT tables', async () => {
  const R = await simulate('rc\nV1 in 0 SIN(0 1 1k)\nR1 in out 1k\nC1 out 0 1u\n.tran 10u 2m\n'), r = R.runs[0], y = curve(r, 'V(in,out)'), q = readProbe(toCSV(r, [{ name: 'V(in,out)', y }]), 'x.csv')[0]; assert.equal(q.type, 'tran'); assert.equal(q.x.length, r.x.length); near(q.col.get('V(in,out)')[9], y[9], 1e-9);
  for (const t of ['Time\tV(out)\tI(R1)\n0\t1\t2\n1e-3\t3\t4\n', ' Time V(OUT) I(R1)\n 0.0 1 2\n 1m 3 4\n', "**** PSpice 17.4 ****\n  TIME        V(out)       I(R1)\n\n  0.000E+00   1.000E+00   2.000E+00\n  1.000E-03   3.000E+00   4.000E+00\n\n", "#H\nSWEEPVAR='Time' COMPLEXVALUES='NO'\n#N\n'V(out)' 'I(R1)'\n#C 0.0 2\n1:1 2:2\n#C 1.0E-03 2\n3:1 4:2\n#;\n"]) { const d = readProbe(t)[0]; near(d.x[1], 1e-3); assert.equal(trace(d, 'V(out)').re[1], 3); assert.equal(trace(d, 'I(R1)').re[1], 4); }
  assert.throws(() => readProbe('\u0001\u0002DAT'), /binary/);
});

test('spice: all the example circuits run', async () => {
  for (const e of EXAMPLES) { const R = await simulate(e.text); assert.deepEqual(R.notes.filter(n => n.level !== 'info'), [], e.id); for (const [t, L] of Object.entries(e.show || {})) for (const x of L) assert.ok(curve(R.runs.find(r => r.type === t), x).every(Number.isFinite), `${e.id} ${x}`); }
});

test('spice from MATLAB: spice, spicetrace, spiceread', async () => {
  let out = ''; const I = new Interp({ out: s => { out += s; } }); I.data = new Map([['probe.csv', 'Time,V(out)\n0,1\n1,2\n']]); const num = n => I.base.vars.get(n).re[0];
  await I.evalText("R = spice('rc'); [m, k] = min(abs(abs(R.ac.V_out) - 1/sqrt(2))); f = R.ac.freq(k); d = spicetrace(R.ac, 'DB(V(out))'); d1 = d(1); P = spiceread('probe.csv'); p = P.V_out(2); S = spice('rlc'); n = numel(S.ac);"); near(num('f'), 159, 0.06); close(num('d1'), 0, 1e-3); assert.equal(num('p'), 2); assert.equal(num('n'), 4);
  await assert.rejects(I.evalText("spice('nothere')"), /no netlist/); void out;
});
