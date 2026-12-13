// More examples for the Problem-Solving Handbook.
const prog = body => `g rs ${body} g rs`;
const WALLIS = prog('f sst sqrt enter enter g sqrt mul xy 2 mul sub 5 sub g gsb');
const SYS = prog('f sst sqrt rcl dot 1 g sqrt rcl dot 2 g sqrt add 4 sub g gsb f sst exp rcl dot 1 rcl dot 2 mul 1 sub g gsb');
const dcent = 'rcl 1 1 add exp 1 rcl 1 sub exp sub rcl 1 2 mul div 1 exp sub';     // central difference for eˣ at 1, minus e
export const EXAMPLES = {
  'p-efficiency': { setup: { keys: WALLIS }, steps: [
    { k: '2 p:rt.newt sqrt', n: 'Newton from 2 (LBL A: $x^3-2x-5$)', lcd: '2.0946' },
    { k: 'g rdn g rdn', n: 'function evaluations (Z)', lcd: '21.0000' },
    { k: '2 enter 3 p:rt.sec sqrt g rdn g rdn', n: 'Secant from 2, 3: evaluations', lcd: '11.0000' },
    { k: '2 p:rt.hal sqrt g rdn g rdn', n: 'Halley from 2: evaluations', lcd: '13.0000' },
  ] },
  'p-numdiff': { steps: [
    { k: '1 6 h 7', n: '16 digits' },
    { k: '1 eex 2 chs sto 1 ' + dcent, n: '$h=10^{-2}$: error of $\\frac{e^{1+h}-e^{1-h}}{2h}$', show: true },
    { k: '1 eex 5 chs sto 1 ' + dcent, n: '$h=10^{-5}$', show: true },
    { k: '1 eex 8 chs sto 1 ' + dcent, n: '$h=10^{-8}$', show: true },
    { k: '1 eex 1 2 chs sto 1 ' + dcent, n: '$h=10^{-12}$', show: true },
    { k: '5 0 h 7 1 eex 1 2 chs sto 1 ' + dcent, n: '$h=10^{-12}$ at 50 digits', show: true },
  ] },
  'p-system': { setup: { keys: SYS + ' 2 enter 1 f sin exp f chs 1 f rcl 2 sto exp 0 dot 5 sto exp f rcl' }, steps: [
    { k: 'rcl chs exp p:rt.nsys sqrt', n: 'Newton’s method for the system; $f_1$ at A, $f_2$ at B', lcd: 'C   2  1' },
    { k: 'xy', n: 'iterations', show: true },
    { k: 'f chs 1 rcl tenx', n: '$x$', lcd: '1.9319', full: true },
    { k: '2 sto 0 rcl tenx', n: '$y$', lcd: '0.5176' },
    { k: 'rcl chs exp p:rt.broy sqrt xy', n: 'Broyden: iterations (no derivatives)', show: true },
  ] },
  'p-legendre': { setup: { keys: prog('f sst sqrt 5 xy p:spec.pn g gsb') }, steps: [
    { k: '0 dot 8 enter 1 f div sqrt', n: 'Largest zero of $P_5$ (LBL A)', lcd: '0.9062', full: true },
    { k: '0 dot 4 enter 0 dot 6 f div sqrt', n: 'next zero', lcd: '0.5385', full: true },
  ] },
  'p-tail': { steps: [
    { k: '1 0 p:stat.nup', n: '$Q(10)=P(Z>10)$', lcd: '7.6199    -24', full: true },
    { k: '1 0 p:stat.npdf 1 0 div', n: 'asymptotic first term $\\varphi(x)/x$', lcd: '7.6946    -24' },
    { k: '1 0 0 inv 1 xy sub 3 enter 1 0 0 0 0 div add mul', n: 'times $1 - x^{-2} + 3x^{-4}$', lcd: '7.6200    -24' },
  ] },
  'p-lemniscate': { steps: [
    { k: '1 enter 2 sqrt p:spec.agm g eex xy div', n: '$\\varpi=\\pi/\\operatorname{agm}(1,\\sqrt2)$', lcd: '2.6221', full: true },
    { k: '0 dot 2 5 h sin g sqrt 2 g eex mul sqrt 2 mul div', n: '$\\Gamma(\\tfrac14)^2/(2\\sqrt{2\\pi})$', lcd: '2.6221', full: true },
    { k: 'sub', n: 'difference', show: true },
  ] },
  'p-power': { setup: { matrix: [['minij', 'A', 5]] }, steps: [
    { k: 'rcl chs sqrt p:num.pow', n: 'Power method on the $5\\times5$ min$(i,j)$ matrix', show: true },
    { k: '2 2 inv g eex mul g 8 sin g sqrt 4 mul inv', n: 'exact: $1/(4\\sin^2\\frac{\\pi}{22})$', lcd: '12.3435', full: true },
    { k: 'g 7', n: 'DEG' },
  ] },
  'p-growth': { setup: { data: [[0, 120], [1, 205], [2, 342], [3, 591], [4, 1004], [5, 1689]] }, steps: [
    { k: 'p:stat.exp p:stat.ab', n: 'Fit $y = ae^{bx}$ to colony counts: $a$', show: true },
    { k: 'xy', n: '$b$ (per hour)', show: true },
    { k: '2 g exp xy div', n: 'doubling time $\\ln2/b$ (hours)', show: true },
    { k: 'p:stat.r', n: 'correlation of $\\ln y$ with $x$', show: true },
  ] },
  'p-sunzi': { setup: { mat: { A: [[2, 3], [3, 5], [2, 7]] } }, steps: [
    { k: 'rcl chs sqrt p:nt.crt', n: '$x\\equiv2\\ (3)$, $3\\ (5)$, $2\\ (7)$', lcd: '23.0000' },
    { k: 'xy', n: 'modulus $3\\cdot5\\cdot7$', lcd: '105.0000' },
  ] },
  'p-dh': { steps: [
    { k: '1 0 0 0 0 0 3 p:nt.pr', n: 'Is $p=1000003$ prime?', lcd: '1.0000' },
    { k: '1 0 0 0 0 0 3 p:nt.prt', n: 'a generator $g$ (least primitive root)', show: true },
    { k: 'sto 1 5 4 3 2 1 enter 1 0 0 0 0 0 3 p:nt.pm sto 2', n: 'Alice: $A=g^{54321}\\bmod p$', show: true },
    { k: 'rcl 1 9 8 7 6 enter 1 0 0 0 0 0 3 p:nt.pm sto 3', n: 'Bob: $B=g^{9876}\\bmod p$', show: true },
    { k: 'rcl 3 5 4 3 2 1 enter 1 0 0 0 0 0 3 p:nt.pm', n: 'Alice computes $B^{54321}$ …', show: true },
    { k: 'rcl 2 9 8 7 6 enter 1 0 0 0 0 0 3 p:nt.pm', n: '… Bob computes $A^{9876}$: the same secret', show: true },
    { k: 'rcl 1 rcl 2 1 0 0 0 0 0 3 p:nt.dl', n: 'Eve: DLOG recovers Alice’s exponent', lcd: '54,321.0000' },
  ] },
};
