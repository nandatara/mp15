// The Finance pad, in the style of the HP-12C.
// TVM keys: after a number is keyed or calculated, n / i / PV / PMT / FV store X;
// pressed again straight after another TVM key, they solve for that value.
import { D, E, done, zero } from '../core/precision.js';
import { S, hooks } from '../core/state.js';
import { push, finalize } from '../core/stack.js';
import { isMat } from '../core/matref.js';
import * as Fn from '../functions/finance.js';

const num = v => { if (isMat(v)) throw E(1); return v; };
const NAMES = { n: 'n', i: 'i', pv: 'PV', pmt: 'PMT', fv: 'FV' };
const fmt = v => { const r = v.toSD(12); return r.isZero() ? '0' : (r.e >= -6 && r.e < 12 ? r.toFixed() : r.toExponential()); };

/** n, i, PV, PMT, FV: store after fresh input, otherwise solve. */
const tvmKey = name => () => {
  finalize();
  if (S.finFresh) { S.fin[name] = num(S.x); hooks.msg(`${NAMES[name]} = ${fmt(S.x)}`); }
  else { const v = done(Fn.solveTVM(name)); S.fin[name] = v; push(v); }
  S.finFresh = false;
};
/** Replace X with `low`, then push `high`: X = high, Y = low. */
const replace2 = (high, low) => { S.last = S.x; S.x = done(low); S.xi = zero(); S.lift = true; push(done(high)); };
const xFn = f => () => { finalize(); const [a, b] = f(num(S.x)); replace2(a, b); };

export const FIN_KEEP = new Set(['n', 'i', 'pv', 'pmt', 'fv', 'x12', 'd12', 'beg'].map(k => 'p:fin.' + k));

export const FINANCE = {
  id: 'fin', code: 52, title: 'Finance',
  groups: [
    { name: 'Time value of money', keys: [
      { id: 'n', label: 'n', hint: 'periods', op: tvmKey('n') },
      { id: 'i', label: 'i', hint: '% per period', op: tvmKey('i') },
      { id: 'pv', label: 'PV', hint: 'present value', op: tvmKey('pv') },
      { id: 'pmt', label: 'PMT', hint: 'payment', op: tvmKey('pmt') },
      { id: 'fv', label: 'FV', hint: 'future value', op: tvmKey('fv') },
      { id: 'x12', label: '12×', hint: 'years → n', op: () => { finalize(); S.fin.n = done(num(S.x).times(12)); S.finFresh = false; hooks.msg(`n = ${fmt(S.fin.n)}`); } },
      { id: 'd12', label: '12÷', hint: 'annual % → i', op: () => { finalize(); S.fin.i = done(num(S.x).div(12)); S.finFresh = false; hooks.msg(`i = ${fmt(S.fin.i)}`); } },
      { id: 'beg', label: 'BEG/END', hint: 'payment timing', op: () => { S.fin.begin = !S.fin.begin; hooks.msg(S.fin.begin ? 'Payments at the <b>beginning</b> of each period.' : 'Payments at the <b>end</b> of each period.'); } },
    ] },
    { name: 'Cash flows', keys: [
      { id: 'cf0', label: 'CF₀', hint: 'X → first flow', op: () => { finalize(); S.fin.cf = [{ v: num(S.x), nj: new D(1) }]; hooks.msg(`CF₀ = ${fmt(S.x)}`); } },
      { id: 'cfj', label: 'CFj', hint: 'X → next flow', op: () => { finalize(); S.fin.cf.push({ v: num(S.x), nj: new D(1) }); hooks.msg(`CF${S.fin.cf.length - 1} = ${fmt(S.x)}`); } },
      { id: 'nj', label: 'Nj', hint: 'X → repeat last', op: () => {
        finalize(); const k = num(S.x); const cf = S.fin.cf;
        if (cf.length < 2 || !k.isInteger() || k.lt(1) || k.gt(99999)) throw E(5);
        cf[cf.length - 1].nj = k; hooks.msg(`N${cf.length - 1} = ${k}`);
      } },
      { id: 'npv', label: 'NPV', hint: 'at i → NPV', op: () => { finalize(); push(done(Fn.npv())); } },
      { id: 'irr', label: 'IRR', hint: '→ IRR % (also i)', op: () => { finalize(); const r = done(Fn.irr()); S.fin.i = r; push(r); } },
    ] },
    { name: 'Loans', keys: [
      { id: 'amort', label: 'AMORT', hint: 'k → interest, principal', op: () => { finalize(); const [int, prin] = Fn.amortize(num(S.x)); replace2(int, prin); } },
    ] },
    { name: 'Interest rates', keys: [
      { id: 'n2e', label: 'NOM→EFF', hint: 'm, nom % → eff %', op: () => { finalize(); const r = done(Fn.nomToEff(num(S.y), num(S.x))); S.last = S.x; S.x = r; S.y = S.z; S.z = S.t; S.lift = true; } },
      { id: 'e2n', label: 'EFF→NOM', hint: 'm, eff % → nom %', op: () => { finalize(); const r = done(Fn.effToNom(num(S.y), num(S.x))); S.last = S.x; S.x = r; S.y = S.z; S.z = S.t; S.lift = true; } },
      { id: 'c2e', label: 'CONT→EFF', hint: 'nom % → eff %', op: () => { finalize(); S.last = S.x; S.x = done(Fn.contToEff(num(S.x))); S.lift = true; } },
    ] },
    { name: 'Depreciation (PV cost, FV salvage, n life, i DB %)', keys: [
      { id: 'sl', label: 'SL', hint: 'year → dep, remaining', op: xFn(Fn.depSL) },
      { id: 'soyd', label: 'SOYD', hint: 'year → dep, remaining', op: xFn(Fn.depSOYD) },
      { id: 'db', label: 'DB', hint: 'year → dep, remaining', op: xFn(Fn.depDB) },
    ] },
    { name: 'Bonds (i yield %, PMT coupon %)', keys: [
      { id: 'price', label: 'PRICE', hint: 'settle, maturity → price, accrued', op: () => {
        finalize(); const [p, a] = Fn.bondPrice(num(S.y), num(S.x), S.fin.pmt, S.fin.i);
        S.last = S.x; S.x = done(a); S.y = S.z; S.z = S.t; S.lift = true; push(done(p));
      } },
      { id: 'ytm', label: 'YTM', hint: 'settle, maturity → yield % (PV price)', op: () => {
        finalize(); const y = done(Fn.bondYield(num(S.y), num(S.x), S.fin.pmt, S.fin.pv));
        S.fin.i = y; S.last = S.x; S.x = y; S.y = S.z; S.z = S.t; S.lift = true;
      } },
    ] },
    { name: 'Dates', keys: [
      { id: 'ddays', label: 'ΔDAYS', hint: 'date₁, date₂ → actual, 30/360', op: () => {
        finalize(); const [act, d360] = Fn.deltaDays(num(S.y), num(S.x));
        S.last = S.x; S.x = done(d360); S.y = S.z; S.z = S.t; S.lift = true; push(done(act));
      } },
      { id: 'date', label: 'DATE', hint: 'date, days → date', op: () => {
        finalize(); const dt = Fn.addDays(num(S.y), num(S.x));
        S.last = S.x; S.x = Fn.formatDate(dt); S.y = S.z; S.z = S.t; S.lift = true;
        hooks.msg(`${Fn.weekday(dt)}, ${dt.y}-${String(dt.m).padStart(2, '0')}-${String(dt.d).padStart(2, '0')}`);
      } },
      { id: 'dmy', label: 'D.MY', hint: 'date format', op: () => { S.fin.dmy = !S.fin.dmy; hooks.msg(S.fin.dmy ? 'Dates as <b>D.MMYYYY</b>.' : 'Dates as <b>M.DDYYYY</b>.'); } },
    ] },
    { name: 'Clear', keys: [
      { id: 'clr', label: 'CLR FIN', hint: 'TVM and cash flows', op: () => { const f = S.fin; f.n = f.i = f.pv = f.pmt = f.fv = zero(); f.cf = []; hooks.msg('Financial registers and cash flows cleared.'); } },
    ] },
  ],
};
