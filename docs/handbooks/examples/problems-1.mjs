// Examples for the Problem-Solving Handbook.
const prog = body => `g rs ${body} g rs`;
// Wilkinson's polynomial Π(x − k), k = 1…20, coefficients lowest power first, x¹⁹ coefficient perturbed by −2⁻²³
const W = [2432902008176640000, -8752948036761600000, 13803759753640704000, -12870931245150988800, 8037811822645051776, -3599979517947607200, 1206647803780373360, -311333643161390640, 63030812099294896, -10142299865511450, 1307535010540395, -135585182899530, 11310276995381, -756111184500, 40171771630, -1672280820, 53327946, -1256850, 20615, '-210.00000011920928955078125', 1];
const WEXACT = W.map((c, i) => (i === 19 ? -210 : c));
const RUNGE = Array.from({ length: 11 }, (_, k) => { const x = -1 + k / 5; return [Number(x.toFixed(1)), null]; });
export const EXAMPLES = {
  // ===== 1. Errors =====
  'p-cancel': { steps: [
    { k: 'g 8 1 6 h 7', n: 'RAD; precision 16 digits, like a double' },
    { k: '1 eex 8 chs cos 1 xy sub', n: '$1-\\cos 10^{-8}$: all digits cancel', lcd: '0.0000' },
    { k: '5 0 h 7', n: 'Back to 50 digits' },
    { k: '1 eex 8 chs cos 1 xy sub', n: 'now the difference survives …' },
    { k: '1 eex 1 6 chs div', n: '… and $(1-\\cos x)/x^2$ is right', lcd: '0.5000', full: true },
    { k: '1 6 h 7 1 eex 8 chs enter 2 div sin g sqrt 2 mul 1 eex 1 6 chs div', n: 'At 16 digits again, but with $1-\\cos x = 2\\sin^2(x/2)$', lcd: '0.5000', full: true },
    { k: '5 0 h 7 g 7', n: '50 digits, DEG' },
  ] },
  // ===== 1. Roots =====
  'p-kepler': { setup: { keys: prog('f sst sqrt g 8 sin 0 dot 2 mul chs add 1 sub g gsb') }, steps: [
    { k: '0 enter 2', n: 'Bracket $[0, 2]$ for $f(E)=E-0.2\\sin E-1$ (LBL A)' },
    { k: 'f div sqrt', n: 'SOLVE A: the eccentric anomaly $E$', lcd: '1.1853', full: true },
    { k: 'g 7', n: 'DEG again (the program set RAD)' },
  ] },
  'p-multiple': { setup: { keys: prog('f sst sqrt 1 sub enter enter g sqrt mul g gsb') }, steps: [
    { k: '3 p:rt.newt sqrt', n: 'Newton on $(x-1)^3$ from 3 (LBL A) gives up', lcd: 'Error 8' },
    { k: 'bsp 0 enter 3 p:rt.ill sqrt', n: 'Illinois on $[0, 3]$: the root …', lcd: '1.0000' },
    { k: 'xy', n: '… after 409 iterations (a simple root takes about 10)', lcd: '409.0000' },
    { k: '0 enter 3 p:rt.brent sqrt xy', n: 'Brent: iterations', lcd: '486.0000' },
    { k: '0 enter 3 f div sqrt', n: 'SOLVE happens to land on the root exactly', lcd: '1.0000', x: '1' },
  ] },
  'p-wilkinson': { setup: { mat: { A: W.map(c => [c]), B: WEXACT.map(c => [c]) } }, steps: [
    { k: 'rcl chs exp p:rt.comp', n: 'Exact coefficients (B): the companion matrix gives roots into C …', lcd: 'C  20  2' },
    { k: '1 enter 1 rcl g tenx', n: '… the largest is 20', lcd: '20.0000' },
    { k: 'rcl chs sqrt p:rt.comp', n: 'Perturbed coefficients (A)', lcd: 'C  20  2' },
    { k: '1 enter 1 rcl g tenx', n: 'largest root: no longer near an integer', lcd: '20.8469' },
    { k: '4 enter 1 rcl g tenx', n: 'row 4, real part …', lcd: '16.7307', full: true },
    { k: '4 enter 2 rcl g tenx', n: '… imaginary part: 16 and 17 have become a complex pair', lcd: '2.8126', full: true },
  ] },
  'p-fixpt': { setup: { keys: prog('f sst sqrt g 8 cos g gsb') }, steps: [
    { k: '1 p:num.fix sqrt', n: 'Iterate $x\\gets\\cos x$ from 1 (LBL A)', lcd: '0.7391', full: true },
    { k: 'xy', n: 'iterations', show: true },
    { k: 'g 7', n: 'DEG' },
  ] },
  // ===== 2. Interpolation and quadrature =====
  'p-runge': { setup: { keys: 'f 7 9 ' + Array.from({ length: 11 }, (_, k) => { const x = (-1 + k / 5).toFixed(1); const xs = x.replace('-', '').split('').map(c => (c === '.' ? 'dot' : c)).join(' ') + (x.startsWith('-') ? ' chs' : ''); return `${xs} g sqrt 2 5 mul 1 add inv ${xs} sig`; }).join(' ') + ' f 7 4' }, steps: [
    { k: '0 dot 9 6 p:num.interp', n: 'The degree-10 interpolant of $1/(1+25x^2)$ at $x=0.96$', show: true },
    { k: '0 dot 9 6 g sqrt 2 5 mul 1 add inv', n: 'the true value', lcd: '0.0416' },
    { k: '0 dot 9 6 p:num.spl', n: 'the natural cubic spline', show: true },
  ] },
  'p-table': { setup: { keys: 'f 7 9 ' + ['1 dot 0', '1 dot 1', '1 dot 2', '1 dot 3', '1 dot 4', '1 dot 5'].map(x => `0 enter ${x} p:spec.bj g xy ${x} sig`).join(' ') + ' f 7 4' }, steps: [
    { k: 'f 7 9 1 dot 2 3 enter 1 chs p:ip.st', n: 'Stirling from the 9-decimal table at $x=1.23$ (FIX 9)', show: true },
    { k: 'xy', n: 'degree used', show: true },
    { k: '0 enter 1 dot 2 3 p:spec.bj', n: '$J_0(1.23)$ computed directly', show: true },
    { k: 'f 7 4', n: 'FIX 4' },
  ] },
  'p-trap': { setup: { keys: prog('f sst sqrt g 8 sin g gsb') }, steps: [
    { k: '0 enter g eex enter 2 p:num.trap sqrt', n: 'Trapezoid, $n=2$: $\\int_0^\\pi\\sin x\\,dx$', lcd: '1.5708' },
    { k: '0 enter g eex enter 4 p:num.trap sqrt', n: '$n=4$', lcd: '1.8961' },
    { k: '0 enter g eex enter 8 p:num.trap sqrt', n: '$n=8$', lcd: '1.9742' },
    { k: '0 enter g eex enter 1 6 p:num.trap sqrt', n: '$n=16$', lcd: '1.9936' },
    { k: '0 enter g eex enter 4 p:num.simp sqrt', n: 'Simpson, $n=4$', lcd: '2.0046' },
    { k: '0 enter g eex p:num.romb sqrt', n: 'Romberg', lcd: '2.0000' },
    { k: 'g 7', n: '' },
  ] },
  'p-gauss': { setup: { keys: prog('f sst sqrt 8 yx g gsb') }, steps: [
    { k: '1 chs enter 1 enter 4 p:num.gauss sqrt', n: '4-point Gauss on $\\int_{-1}^1 x^8\\,dx = \\tfrac29$', show: true },
    { k: '1 chs enter 1 enter 5 p:num.gauss sqrt', n: '5 points: exact for degree $\\le 9$', lcd: '0.2222', full: true },
  ] },
  'p-singular': { setup: { keys: prog('f sst sqrt g exp g sqrt g gsb') }, steps: [
    { k: '0 enter 1 f mul sqrt', n: '$\\int_0^1(\\ln x)^2dx=2$; the integrand is infinite at 0', lcd: '2.0000', x: '2' },
    { k: 'xy', n: 'error estimate', show: true },
  ] },
  // ===== 3. ODEs =====
  'p-order': { setup: { keys: prog('f sst sqrt g gsb') }, steps: [
    { k: '0 enter 1 enter 1 enter 1 0 p:num.euler sqrt', n: 'Euler, $h=0.1$: $y\'=y$, $y(1)=e$', lcd: '2.5937' },
    { k: '0 enter 1 enter 1 enter 2 0 p:num.euler sqrt', n: 'Euler, $h=0.05$', lcd: '2.6533' },
    { k: '0 enter 1 enter 1 enter 1 0 p:num.rk4 sqrt h eex sub', n: 'RK4, $h=0.1$: error', show: true },
    { k: '0 enter 1 enter 1 enter 2 0 p:num.rk4 sqrt h eex sub', n: 'RK4, $h=0.05$: error', show: true },
  ] },
  'p-logistic': { setup: { keys: prog('f sst sqrt enter enter g sqrt sub g gsb') }, steps: [
    { k: '0 enter 0 dot 1 enter 5 p:num.ode sqrt', n: '$y\'=y-y^2$, $y(0)=0.1$: $y(5)$ by Bulirsch–Stoer', lcd: '0.9428', full: true },
    { k: '5 chs exp 9 mul 1 add inv', n: 'exact: $1/(1+9e^{-5})$', lcd: '0.9428', full: true },
  ] },
  // ===== 4. Linear algebra =====
  'p-hilbert': { setup: { matrix: [['hilbert', 'A', 10], ['ones', 'B', 10]] }, steps: [
    { k: 'f eex yx rcl chs sqrt rcl chs exp mul', n: 'RESULT D; $b = H_{10}\\cdot(1,\\dots,1)$ (every column the row sums)', lcd: 'D  10 10' },
    { k: 'f eex tenx rcl chs yx rcl chs sqrt div', n: 'RESULT C; solve $H_{10}x=b$ at 50 digits', lcd: 'C  10 10' },
    { k: '1 0 enter 1 rcl g tenx', n: '$x_{10}$: should be 1', lcd: '1.0000', full: true },
    { k: '1 6 h 7', n: 'Now 16 digits: A and D are rounded to 16 digits' },
    { k: 'rcl chs yx rcl chs sqrt div 1 0 enter 1 rcl g tenx', n: '$x_{10}$ again', show: true, full: true },
    { k: '5 0 h 7', n: 'back to 50 digits' },
  ] },
  'p-wilkinson-eig': { setup: { matrix: [['wilkp', 'A', 21]] }, steps: [
    { k: 'rcl chs sqrt p:la.ql', n: '$W_{21}^+$: implicit QL', lcd: 'C  21  1' },
    { k: '1 enter 1 rcl g tenx', n: '$\\lambda_1$', lcd: '10.7462', full: true },
    { k: '2 enter 1 rcl g tenx', n: '$\\lambda_2$', lcd: '10.7462', full: true },
    { k: '1 enter 1 rcl g tenx 2 enter 1 rcl g tenx sub', n: '$\\lambda_1-\\lambda_2$', show: true },
  ] },
  'p-clement': { setup: { matrix: [['clement', 'A', 8]] }, steps: [
    { k: 'rcl chs sqrt p:la.jac', n: 'Clement matrix, $n=8$: Jacobi', show: true },
    { k: '1 enter 1 rcl g tenx', n: 'eigenvalues $\\pm7, \\pm5, \\pm3, \\pm1$', lcd: '7.0000', full: true },
    { k: '4 enter 1 rcl g tenx', n: '', lcd: '1.0000' },
  ] },
  // ===== 5. Special functions =====
  'p-besselzero': { setup: { keys: prog('f sst sqrt 0 xy p:spec.bj g gsb') }, steps: [
    { k: '2 enter 3 f div sqrt', n: 'First zero of $J_0$ (LBL A)', lcd: '2.4048', full: true },
    { k: '5 enter 6 f div sqrt', n: 'second zero', lcd: '5.5201', full: true },
    { k: '1 dot 7 5 g eex mul', n: 'McMahon’s first estimate $(s-\\tfrac14)\\pi$ for $s=2$', lcd: '5.4978' },
  ] },
  'p-pendulum': { steps: [
    { k: 'g 7 3 0 sin g sqrt', n: '$m=\\sin^2 30^\\circ$ for an amplitude of $60^\\circ$', lcd: '0.2500' },
    { k: 'p:spec.ek', n: '$K(m)$', lcd: '1.6858' },
    { k: '2 mul g eex div', n: '$T/T_0 = \\tfrac{2}{\\pi}K(m)$: the period is 7.3\\% longer', lcd: '1.0732', full: true },
  ] },
  'p-stirling': { steps: [
    { k: '1 0 h sin', n: '$\\Gamma(10)=9!$', lcd: '362,880.0000' },
    { k: '1 0 enter enter 0 dot 5 sub yx 1 0 chs exp mul 2 g eex mul sqrt mul', n: 'Stirling: $\\sqrt{2\\pi}\\,x^{x-1/2}e^{-x}$ at $x=10$', lcd: '359,869.5619' },
    { k: '1 0 h sin xy div', n: 'ratio: $1 + \\tfrac{1}{12x} + \\dots$', lcd: '1.0084' },
  ] },
  'p-basel': { steps: [
    { k: '2 p:spec.zeta g eex g sqrt 6 div sub', n: '$\\zeta(2)-\\pi^2/6$', show: true },
    { k: '1 p:spec.psi chs', n: '$-\\psi(1)=\\gamma$', lcd: '0.5772', full: true },
    { k: '4 p:spec.bern', n: '$B_4=-\\tfrac1{30}$', lcd: '-0.0333' },
  ] },
  // ===== 7. Statistics and finance =====
  'p-quality': { steps: [
    { k: '1 dot 5 chs p:stat.ncdf', n: '$P(Z<-1.5)$', lcd: '0.0668' },
    { k: '1 dot 5 p:stat.nup 2 mul', n: 'two-sided: $P(|Z|>1.5)$', lcd: '0.1336' },
    { k: '2 0 enter 0 dot 0 5 enter 2 p:stat.bcdf 1 xy sub', n: 'Binomial: more than 2 defectives in 20, $p=0.05$', lcd: '0.0755' },
  ] },
  'p-savings': { steps: [
    { k: 'p:fin.clr 1 0 p:fin.x12 4 p:fin.d12', n: '10 years monthly at 4\\% a year' },
    { k: '0 p:fin.pv 2 0 0 chs p:fin.pmt', n: 'Save 200 a month from nothing' },
    { k: 'p:fin.fv', n: 'the balance', lcd: '29,449.9609' },
  ] },
  // ===== 8. Number theory =====
  'p-rsa': { steps: [
    { k: '1 0 0 0 0 0 0 0 0 0 0 7 p:nt.np', n: 'a prime $p$ after $10^{11}+7$', show: true, full: true },
    { k: 'sto 1', n: '$p$ in R1' },
    { k: '2 eex 1 1 p:nt.np sto 2', n: 'a prime $q$ after $2\\cdot10^{11}$ in R2', show: true, full: true },
    { k: 'rcl 1 mul sto 3', n: '$n=pq$ in R3', show: true, full: true },
    { k: 'rcl 1 1 sub rcl 2 1 sub mul sto 4', n: '$\\varphi(n)=(p-1)(q-1)$ in R4', show: true },
    { k: '6 5 5 3 7 rcl 4 p:nt.inv sto 5', n: 'private key $d=e^{-1}\\bmod\\varphi(n)$, $e=65537$, in R5', show: true, full: true },
    { k: '1 2 3 4 5 6 7 8 9 enter 6 5 5 3 7 rcl 3 p:nt.pm sto 6', n: 'encrypt $m=123456789$: $c=m^e\\bmod n$', show: true, full: true },
    { k: 'rcl 6 rcl 5 rcl 3 p:nt.pm', n: 'decrypt: $c^d \\bmod n$ gives $m$ back', lcd: '123,456,789.0' },
  ] },
  'p-carmichael': { steps: [
    { k: '2 enter 5 6 0 enter 5 6 1 p:nt.pm', n: '$2^{560}\\bmod 561=1$: 561 passes Fermat’s test …', lcd: '1.0000' },
    { k: '5 6 1 p:nt.pr', n: '… but Miller–Rabin says composite', lcd: '0.0000' },
    { k: '5 6 1 p:nt.fa xy', n: 'it has 3 prime factors: $3\\cdot11\\cdot17$', lcd: '3.0000' },
    { k: '5 6 1 p:nt.lam', n: '$\\lambda(561)=80$ divides 560', lcd: '80.0000' },
  ] },
  'p-cf': { steps: [
    { k: '2 sqrt 8 p:nt.cf', n: '$\\sqrt2=[1;2,2,2,\\dots]$, convergents into C', lcd: 'C   8  3' },
    { k: '8 enter 2 rcl g tenx 8 enter 3 rcl g tenx div', n: '$p_8/q_8=577/408$', show: true },
    { k: '1 exp 1 0 0 0 p:nt.br', n: 'best $p/q$ for $e$ with $q\\le1000$', lcd: '1,457.0000' },
    { k: 'xy', n: '', lcd: '536.0000' },
  ] },
};
export const SYMBOLIC = {
  'p-sym-integrals': [
    { input: '1/(x^3+1)', op: 'integrate', label: '∫ dx' },
    { input: 'x^2*exp(-x)', op: 'definite', label: '∫ 0…1', o: { from: '0', to: '1' } },
    { input: 'sqrt(1-x^2)', op: 'definite', label: '∫ −1…1', o: { from: '-1', to: '1' } },
    { input: 'exp(-x^2)', op: 'definite', label: '∫ 0…2', o: { from: '0', to: '2' } },
    { input: 'sin(x)^2*cos(x)^3', op: 'integrate', label: '∫ dx' },
    { input: '1/(2+cos(x))', op: 'integrate', label: '∫ dx' },
  ],
  'p-sym-series': [
    { input: 'exp(sin(x))', op: 'taylor', label: 'TAYLOR', o: { a: '0', m: 6 } },
    { input: 'ln(x)', op: 'taylor', label: 'TAYLOR', o: { a: '1', m: 4 } },
    { input: 'legendrep(6, x)', op: 'simplify', label: 'SIMPLIFY' },
    { input: 'x^3 - 3x + 1', op: 'solve', label: 'SOLVE' },
    { input: 'x^4 - 2x^3 + x - 3', op: 'solve', label: 'SOLVE' },
  ],
};
