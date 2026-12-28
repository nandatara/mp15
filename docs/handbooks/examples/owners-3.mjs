// Examples for Part IV (the tabs) of the Owner's Handbook.
const WALLIS = 'g rs f sst sqrt enter enter g sqrt mul xy 2 mul sub 5 sub g gsb g rs';   // A: x³ − 2x − 5
const GAUSS = 'g rs f sst exp g sqrt chs exp g gsb g rs';                                  // B: e^(−x²)
const ODE = 'g rs f sst tenx mul chs g gsb g rs';                       // C: y′ = −x·y (x in Y, y in X)
const SYS = 'g rs f sst sqrt rcl dot 1 g sqrt rcl dot 2 g sqrt add 4 sub g gsb f sst exp rcl dot 1 rcl dot 2 mul 1 sub g gsb g rs';
const QUART = [[1, 0], [2, 12], [3, 74], [4, 246], [5, 612], [6, 1280], [7, 2382]];          // y = x⁴ − 3x + 2
export const EXAMPLES = {
  // ----- 12 Statistics tab -----
  'ts-normal': { steps: [
    { k: '1 dot 9 6 p:stat.ncdf', n: '$\\Phi(1.96)$', lcd: '0.9750' },
    { k: '0 dot 9 7 5 p:stat.ninv', n: '$\\Phi^{-1}(0.975)$', lcd: '1.9600', full: true },
    { k: '1 0 enter 0 dot 9 7 5 p:stat.tinv', n: '$t_{0.975}$ with 10 degrees of freedom', lcd: '2.2281' },
    { k: '4 enter 9 dot 4 8 7 7 p:stat.ccdf', n: '$P(\\chi^2_4\\le 9.4877)$', lcd: '0.9500' },
  ] },
  'ts-discrete': { steps: [
    { k: '1 0 enter 0 dot 5 enter 3 p:stat.bpmf', n: 'Binomial $P(X=3)$, $n=10$, $p=\\tfrac12$', lcd: '0.1172', full: true },
    { k: '1 0 enter 0 dot 5 enter 3 p:stat.bcdf', n: '$P(X\\le3)$', lcd: '0.1719' },
    { k: '2 enter 0 p:stat.ppmf', n: 'Poisson $P(X=0)$, $\\lambda=2$: $e^{-2}$', lcd: '0.1353' },
  ] },
  'ts-ttest': { steps: [
    { k: '5 dot 1 sig 4 dot 9 sig 5 dot 3 sig 5 dot 0 sig 4 dot 8 sig 5 dot 2 sig', n: 'Six measurements', lcd: '6.0000' },
    { k: '0 dot 9 5 p:stat.tci', n: '95\\% confidence interval for $\\mu$: upper end …', lcd: '5.2463' },
    { k: 'xy', n: '… lower end', lcd: '4.8537' },
    { k: '5 p:stat.ttest', n: 'Test $\\mu=5$: two-sided $p$ …', lcd: '0.5416' },
    { k: 'xy', n: '… and the $t$ statistic', lcd: '0.6547' },
  ] },
  'ts-fit': { setup: { data: [[1, 3.1], [2, 5.4], [3, 9.6], [4, 16.9], [5, 29.7]] }, steps: [
    { k: 'p:stat.exp', n: 'Model $y=a e^{bx}$' },
    { k: 'p:stat.ab', n: '$a$ …' },
    { k: 'xy', n: '… $b$' },
    { k: 'p:stat.r', n: 'correlation of $\\ln y$ with $x$' },
    { k: '6 p:stat.yhat', n: 'estimate at $x=6$' },
    { k: 'p:stat.best', n: 'BEST picks the model with the largest $|r|$' },
  ] },
  // ----- 13 Finance tab -----
  'tf-loan': { steps: [
    { k: 'p:fin.clr', n: 'Clear the financial registers' },
    { k: '3 0 p:fin.x12', n: '30 years: stores $n=360$ (the status line confirms)' },
    { k: '6 p:fin.d12', n: '6\\% a year: stores $i=0.5$\\% a month' },
    { k: '2 0 0 0 0 0 p:fin.pv', n: 'Borrowed: $PV$', lcd: '200,000.0000' },
    { k: '0 p:fin.fv', n: 'Paid off: $FV=0$' },
    { k: 'p:fin.pmt', n: 'Monthly payment (money paid out is negative)', lcd: '-1,199.1011' },
    { k: '1 2 p:fin.amort', n: 'First year: interest paid …', lcd: '-11,933.1891' },
    { k: 'xy', n: '… principal repaid', lcd: '-2,456.0235' },
  ] },
  'tf-rate': { steps: [
    { k: 'p:fin.clr 4 8 p:fin.n 1 8 0 0 0 p:fin.pv 4 2 0 chs p:fin.pmt 0 p:fin.fv', n: '48 payments of 420 repay 18\\,000' },
    { k: 'p:fin.i', n: 'Monthly rate, \\%', lcd: '0.4724' },
    { k: '1 2 mul', n: 'Annual nominal rate', lcd: '5.6685' },
  ] },
  'tf-npv': { steps: [
    { k: 'p:fin.clr 1 0 0 0 0 chs p:fin.cf0', n: 'Invest 10\\,000 now' },
    { k: '3 0 0 0 p:fin.cfj 4 p:fin.nj', n: 'Receive 3000 a year for four years' },
    { k: '8 p:fin.i p:fin.npv', n: 'NPV at 8\\%', lcd: '-63.6195' },
    { k: 'p:fin.irr', n: 'IRR, \\%', lcd: '7.7138' },
  ] },
  // ----- 14 Special functions tab -----
  'sp-gamma': { steps: [
    { k: '1 dot 5 p:spec.gam', n: '$\\Gamma(1.5)=\\tfrac{\\sqrt\\pi}{2}$', lcd: '0.8862' },
    { k: '1 p:spec.psi', n: '$\\psi(1)=-\\gamma$', lcd: '-0.5772', full: true },
    { k: '2 enter 3 p:spec.beta', n: '$B(2,3)=\\tfrac1{12}$', lcd: '0.0833' },
    { k: '2 enter 1 p:spec.gp', n: '$P(2,1)$, regularised incomplete gamma', lcd: '0.2642' },
  ] },
  'sp-bessel': { steps: [
    { k: '0 enter 1 p:spec.bj', n: '$J_0(1)$ (order in Y)', lcd: '0.7652', full: true },
    { k: '1 enter 2 dot 5 p:spec.by', n: '$Y_1(2.5)$', lcd: '0.1459' },
    { k: '0 enter 1 p:spec.bi', n: '$I_0(1)$', lcd: '1.2661' },
    { k: '0 dot 5 enter 2 p:spec.bk', n: '$K_{1/2}(2)=\\sqrt{\\pi/4}\\,e^{-2}$', lcd: '0.1199' },
    { k: '1 p:spec.ai', n: '$\\operatorname{Ai}(1)$', lcd: '0.1353' },
  ] },
  'sp-misc': { steps: [
    { k: '1 p:spec.e1', n: '$E_1(1)$', lcd: '0.2194' },
    { k: '1 p:spec.si', n: '$\\operatorname{Si}(1)$', lcd: '0.9461' },
    { k: '0 dot 5 p:spec.ek', n: '$K(m)$, $m=\\tfrac12$', lcd: '1.8541' },
    { k: '1 enter 2 sqrt p:spec.agm', n: '$\\operatorname{agm}(1,\\sqrt2)$: Gauss', lcd: '1.1981' },
    { k: '3 p:spec.zeta', n: '$\\zeta(3)$', lcd: '1.2021' },
    { k: '1 2 p:spec.bern', n: '$B_{12}=-\\tfrac{691}{2730}$', lcd: '-0.2531' },
    { k: '1 enter 1 enter 2 enter 0 dot 5 p:spec.f21', n: '${}_2F_1(1,1;2;\\tfrac12)=2\\ln2$', lcd: '1.3863' },
  ] },
  'sp-complex': { steps: [
    { k: '0 enter 1 f tan', n: '$z=i$ (complex mode)' },
    { k: 'p:spec.gam', n: '$\\Gamma(i)$: real part', lcd: '-0.1549' },
    { k: 'f cos', n: 'imaginary part', lcd: '-0.4980' },
    { k: 'g 5 8', n: 'leave complex mode' },
  ] },
  // ----- 15 Numerical analysis tab -----
  'na-roots': { setup: { keys: WALLIS }, steps: [
    { k: '2 enter 3 p:num.bis sqrt', n: 'BISECT on $[2,3]$ (LBL A): root …', lcd: '2.0946' },
    { k: 'xy', n: '… and the number of iterations', lcd: '160.0000' },
    { k: '2 p:num.newt sqrt', n: 'NEWTON from 2', lcd: '2.0946' },
    { k: 'xy', n: 'iterations', lcd: '7.0000' },
  ] },
  'na-quad': { setup: { keys: GAUSS }, steps: [
    { k: '0 enter 1 enter 1 0 p:num.trap exp', n: 'Trapezoid, $n=10$ (LBL B)', lcd: '0.7462' },
    { k: '0 enter 1 enter 1 0 p:num.simp exp', n: 'Simpson, $n=10$', lcd: '0.7468' },
    { k: '0 enter 1 enter 5 p:num.gauss exp', n: 'Gauss–Legendre, 5 points', lcd: '0.7468' },
    { k: '0 enter 1 p:num.romb exp', n: 'Romberg, to full precision', lcd: '0.7468', full: true },
  ] },
  'na-ode': { setup: { keys: ODE }, steps: [
    { k: '0 enter 1 enter 1 enter 1 0 p:num.euler tenx', n: 'Euler, 10 steps: $y(1)$ for $y\'=-xy$, $y(0)=1$', lcd: '0.6282' },
    { k: '0 enter 1 enter 1 enter 1 0 p:num.rk4 tenx', n: 'Runge–Kutta, 10 steps', lcd: '0.6065' },
    { k: '0 enter 1 enter 1 p:num.ode tenx', n: 'Bulirsch–Stoer to full precision: $e^{-1/2}$', lcd: '0.6065', full: true },
  ] },
  // ----- 16 Interpolation tab -----
  'ip-forms': { setup: { data: QUART }, steps: [
    { k: '3 dot 4 enter 1 chs p:ip.nf', n: 'Newton forward, whole table: $f(3.4)$', lcd: '125.4336' },
    { k: '3 dot 4 enter 2 p:ip.st', n: 'Stirling cut at degree 2', lcd: '129.6000' },
    { k: 'xy', n: 'degree actually used', lcd: '2.0000' },
    { k: '3 dot 4 enter 1 chs p:ip.ds', n: '$f\'(3.4)$ from Stirling', lcd: '154.2160' },
    { k: 'p:ip.dt', n: 'Δ TABLE into C', lcd: 'C   7  8' },
  ] },
  'ip-hermite': { setup: { matrix: [] , keys: '3 enter 3 f sin sqrt f chs 1 f rcl 0 sto sqrt 0 sto sqrt 0 sto sqrt 1 sto sqrt 1 sto sqrt 2 sto sqrt 2 sto sqrt 4 sto sqrt 4 sto sqrt f rcl' }, steps: [
    { k: 'rcl chs sqrt', n: 'A: rows $x, f, f\'$ for $f=x^2$ at $x=0,1,2$', lcd: 'A   3  3' },
    { k: '1 dot 5 p:ip.h', n: 'Hermite $H(1.5)$: exact, since $f$ is a polynomial', lcd: '2.2500' },
    { k: 'xy', n: '$H\'(1.5)$', lcd: '3.0000' },
  ] },
  // ----- 17 Linear algebra tab -----
  'la-hilbert': { setup: { matrix: [['hilbert', 'A', 8]] }, steps: [
    { k: 'rcl chs sqrt p:la.cgs', n: 'Classical Gram–Schmidt on $H_8$: Q into C …', lcd: 'C   8  8' },
    { k: 'xy', n: '… $\\|Q^{\\mathsf T}Q-I\\|$: orthogonality lost', show: true },
    { k: 'rcl chs sqrt p:la.mgs xy', n: 'Modified Gram–Schmidt', show: true },
    { k: 'rcl chs sqrt p:la.qrh xy', n: 'Householder: orthogonal to the working precision', show: true },
  ] },
  'la-eigen': { setup: { matrix: [['rosser', 'A', 0]] }, steps: [
    { k: 'rcl chs sqrt p:la.ql', n: 'Rosser matrix: implicit QL, eigenvalues into C', lcd: 'C   8  1' },
    { k: 'xy', n: 'iterations', show: true },
    { k: '1 enter 1 rcl g tenx', n: 'largest eigenvalue $10\\sqrt{10405}$', lcd: '1,020.0490', full: true },
    { k: 'rcl chs sqrt p:la.svd xy', n: 'SVD: condition number $\\sigma_1/\\sigma_8$', show: true },
  ] },
  'la-zsvd': { setup: { keys: '2 enter 2 f sin sqrt 2 enter 2 f sin exp f chs 1 f rcl 1 sto sqrt 1 sto sqrt 0 sto sqrt 1 sto sqrt 1 sto exp 0 sto exp 0 sto exp 1 chs sto exp f rcl' }, steps: [
    { k: 'rcl chs sqrt rcl chs exp', n: 'real part in A, imaginary part in B', lcd: 'B   2  2' },
    { k: 'p:la.zjoin', n: '$Z$ in partitioned form, into C', lcd: 'C   4  2' },
    { k: 'p:la.zsvd', n: '$\\sigma$ into C, $U$ into D, $V$ into E', lcd: 'C   2  1' },
    { k: 'xy', n: 'condition number $\\sigma_1/\\sigma_2$', lcd: '2.0000' },
    { k: '1 enter 1 rcl g tenx', n: '$\\sigma_1$', lcd: '2.0000' },
    { k: '2 enter 1 rcl g tenx', n: '$\\sigma_2$', lcd: '1.0000' },
  ] },
  'la-zeig': { setup: { matrix: [['fourier', 'A', 5]] }, steps: [
    { k: 'rcl chs sqrt p:la.zeig', n: 'Fourier matrix: $\\lambda$ table into C, $V$ into D', lcd: 'C   5  2' },
    { k: '3 enter 2 rcl g tenx', n: 'imaginary part of the third eigenvalue, $i$', lcd: '1.0000' },
    { k: '5 enter 1 rcl g tenx', n: 'real part of the fifth, $-1$', lcd: '-1.0000' },
    { k: 'rcl chs sqrt p:la.zqrh xy', n: '$\\|Q^{\\mathsf H}Q-I\\|$ from the complex QR', show: true },
  ] },
  // ----- 18 Roots tab -----
  'rt-compare': { setup: { keys: WALLIS }, steps: [
    { k: '2 enter 3 p:rt.brent sqrt', n: 'Brent on $[2,3]$', lcd: '2.0946' },
    { k: 'xy', n: 'iterations', lcd: '8.0000' },
    { k: 'g rdn g rdn', n: 'Z: function evaluations', lcd: '10.0000' },
    { k: '2 enter 3 p:rt.ill sqrt xy', n: 'Illinois: iterations', lcd: '11.0000' },
    { k: '1 enter 2 enter 3 p:rt.mul sqrt', n: 'Müller from 1, 2, 3', lcd: '2.0946' },
  ] },
  'rt-poly': { setup: { keys: '5 enter 1 f sin sqrt f chs 1 f rcl 2 4 sto sqrt 5 0 chs sto sqrt 3 5 sto sqrt 1 0 chs sto sqrt 1 sto sqrt f rcl' }, steps: [
    { k: 'rcl chs sqrt', n: 'A = coefficients $24, -50, 35, -10, 1$ (lowest first)', lcd: 'A   5  1' },
    { k: 'p:rt.lag', n: 'Laguerre: all roots into C ($n\\times2$: real, imaginary)', lcd: 'C   4  2' },
    { k: 'f chs 1 rcl tenx', n: 'the first root', lcd: '4.0000' },
  ] },
  'rt-system': { setup: { keys: SYS + ' 2 enter 1 f sin exp f chs 1 f rcl 2 sto exp 0 dot 5 sto exp f rcl' }, steps: [
    { k: 'rcl chs exp p:rt.nsys sqrt', n: 'Newton for $x^2+y^2=4$, $xy=1$ from $(2, 0.5)$; $f_1$ at A, $f_2$ at B', lcd: 'C   2  1' },
    { k: 'f chs 1 rcl tenx', n: '$x=\\sqrt{2+\\sqrt3}$', lcd: '1.9319' },
  ] },
  // ----- 19 Number theory tab -----
  'nt-primes': { steps: [
    { k: '2 enter 6 1 yx 1 sub p:nt.pr', n: 'Is $2^{61}-1$ prime? (1 = yes)', lcd: '1.0000' },
    { k: '1 eex 1 2 p:nt.np', n: 'The next prime after $10^{12}$', lcd: '1.0000     12', full: true },
    { k: '1 eex 6 p:nt.pi', n: '$\\pi(10^6)$', lcd: '78,498.0000' },
    { k: '6 0 0 8 5 1 4 7 5 1 4 3 p:nt.fa', n: 'FACTOR: primes and exponents into C; the status line shows $71\\cdot839\\cdot1471\\cdot6857$', lcd: 'C   4  2' },
    { k: 'xy', n: 'number of distinct primes', lcd: '4.0000' },
  ] },
  'nt-modular': { steps: [
    { k: '2 4 0 enter 4 6 p:nt.eg', n: 'EXT GCD: $\\gcd(240,46)$ …', lcd: '2.0000' },
    { k: 'xy', n: '… $x$ in $240x+46y=2$', lcd: '-9.0000' },
    { k: '3 enter 1 1 p:nt.inv', n: '$3^{-1}\\bmod 11$', lcd: '4.0000' },
    { k: '2 enter 1 0 0 enter 1 0 1 p:nt.pm', n: '$2^{100}\\bmod101$ (Fermat: 1)', lcd: '1.0000' },
    { k: '1 0 enter 1 3 p:nt.sq', n: '$x^2\\equiv10 \\pmod{13}$', lcd: '6.0000' },
    { k: '3 6 p:nt.phi', n: '$\\varphi(36)$', lcd: '12.0000' },
    { k: '6 1 p:nt.pell', n: 'Pell: $x^2-61y^2=1$', lcd: '1,766,319,049.' },
  ] },
};
