// Phase 9a examples: the Series tab (Owner's Handbook) and the series and Jackson problems (Problem-Solving Handbook).
const prog = body => `g rs ${body} g rs`;
const A = body => `f sst sqrt ${body} g gsb`;        // LBL A … RTN
const B = body => `f sst exp ${body} g gsb`;         // LBL B … RTN

export const EXAMPLES = {
  /* ================= Owner's Handbook ================= */
  'ser-fourier': { setup: { keys: prog(A('h chs')) }, steps: [
    { k: 'g eex 9 p:ser.four sqrt', n: 'square wave $\\operatorname{sgn}x$ (LBL A): FOURIER on $[-\\pi,\\pi]$, $N=9$', lcd: 'C   10  2' },
    { k: 'xy', n: 'error estimate', show: true },
    { k: '2 enter 2 rcl g tenx', n: '$b_1$ (row 2, column 2 of C): $4/\\pi$', lcd: '1.2732', full: true },
    { k: '3 enter 2 rcl g tenx', n: '$b_2 = 0$', lcd: '0.0000' },
    { k: '9 enter g eex 2 div p:ser.sumn', n: '$\\Sigma_9(\\pi/2)$: approaching 1', lcd: '1.0631' },
    { k: '9 enter g eex 1 0 div p:ser.sumn', n: '$\\Sigma_9(\\pi/10)$: the overshoot near the jump', lcd: '1.1823' },
  ] },
  'ser-half': { setup: { keys: prog(A('')) }, steps: [
    { k: '1 enter 5 p:ser.cos sqrt', n: '$f(x)=x$ (LBL A just returns $x$): cosine series on $[0,1]$', lcd: 'C    6  1' },
    { k: '1 enter 1 rcl g tenx', n: '$a_0 = 1$', lcd: '1.0000' },
    { k: '2 enter 1 rcl g tenx', n: '$a_1 = -4/\\pi^2$', lcd: '-0.4053' },
    { k: '0 dot 3 p:ser.sum', n: '$\\Sigma(0.3)$, five terms', lcd: '0.3046' },
    { k: '1 enter 5 p:ser.sin sqrt', n: 'sine series of the same $f$', lcd: 'C    5  1' },
    { k: '1 enter 1 rcl g tenx', n: '$b_1 = 2/\\pi$', lcd: '0.6366' },
    { k: '0 dot 3 p:ser.sum', n: '$\\Sigma(0.3)$: slower, because the odd extension jumps at $x=1$', lcd: '0.2441' },
  ] },
  'ser-ortho': { setup: { keys: prog(A('g chs')) }, steps: [
    { k: '4 p:ser.leg sqrt', n: '$|x|$ (LBL A): LEGENDRE, $N=4$', lcd: 'C    5  1' },
    { k: '1 enter 1 rcl g tenx', n: '$c_0 = 1/2$', lcd: '0.5000' },
    { k: '3 enter 1 rcl g tenx', n: '$c_2 = 5/8$', lcd: '0.6250' },
    { k: '5 enter 1 rcl g tenx', n: '$c_4 = -3/16$', lcd: '-0.1875' },
    { k: '0 dot 5 p:ser.sum', n: '$\\Sigma(0.5)$', lcd: '0.4761' },
  ] },
  'ser-cheb': { setup: { keys: prog(A('exp')) }, steps: [
    { k: '6 p:ser.cheb sqrt', n: '$e^x$ (LBL A): CHEBYSHEV, $N=6$', lcd: 'C    7  1' },
    { k: '2 enter 1 rcl g tenx', n: '$c_1 = 2I_1(1)$', lcd: '1.1303', full: true },
    { k: '1 enter 1 p:spec.bi 2 mul', n: 'check with \\PadKey{Iν(x)}', lcd: '1.1303', full: true },
    { k: '1 p:ser.sum 1 exp sub', n: 'error of $\\Sigma(1)$', lcd: '-3.4093  -06' },
  ] },
  'ser-hl': { setup: { keys: prog(A('g 8 cos') + ' ' + B('chs exp')) }, steps: [
    { k: '4 p:ser.herm sqrt', n: '$\\cos x$ (LBL A, RAD): HERMITE, $N=4$', lcd: 'C    5  1' },
    { k: '3 enter 1 rcl g tenx', n: '$c_2 = -e^{-1/4}/8$', lcd: '-0.0974' },
    { k: '3 p:ser.lag exp', n: '$e^{-x}$ (LBL B): LAGUERRE, $N=3$', lcd: 'C    4  1' },
    { k: '4 enter 1 rcl g tenx', n: '$c_3 = 1/16$', lcd: '0.0625' },
    { k: 'g 7', n: 'DEG' },
  ] },
  'ser-fb': { setup: { keys: prog(A('enter mul 1 xy sub')) }, steps: [
    { k: '1 enter 0 enter 5 p:ser.fb sqrt', n: '$1-r^2$ (LBL A) on $[0,1]$, $\\nu=0$, five terms', lcd: 'C    5  2' },
    { k: '1 enter 1 rcl g tenx', n: '$c_1$', lcd: '1.1080' },
    { k: '1 enter 2 rcl g tenx', n: '$j_{0,1}$, also in C', lcd: '2.4048' },
    { k: '0 dot 5 p:ser.sum', n: '$\\Sigma(0.5)$: $1 - 0.25$', lcd: '0.7503' },
  ] },
  'ser-zeros': { steps: [
    { k: '0 enter 1 p:spec.jz', n: 'first zero of $J_0$', lcd: '2.4048', full: true },
    { k: '0 enter 2 p:spec.jz', n: 'second zero', lcd: '5.5201' },
    { k: '1 enter 1 p:spec.jdz', n: 'first zero of $J_1\'$', lcd: '1.8412' },
    { k: '2 enter 1 enter 0 dot 5 p:spec.plm', n: '$P_2^1(0.5) = -3x\\sqrt{1-x^2}$', lcd: '-1.2990' },
  ] },

  /* ================= Problem-Solving Handbook: series ================= */
  'p-gibbs': { setup: { keys: prog(A('h chs')) }, steps: [
    { k: 'g eex 4 9 p:ser.four sqrt', n: 'square wave, $N = 49$', lcd: 'C   50  2' },
    { k: '9 enter g eex 1 0 div p:ser.sumn', n: '$\\Sigma_9$ at its first maximum $\\pi/10$', lcd: '1.1823' },
    { k: '1 9 enter g eex 2 0 div p:ser.sumn', n: '$\\Sigma_{19}(\\pi/20)$', lcd: '1.1798' },
    { k: '4 9 enter g eex 5 0 div p:ser.sumn', n: '$\\Sigma_{49}(\\pi/50)$', lcd: '1.1791', full: true },
    { k: 'g eex p:spec.si 2 mul g eex div', n: 'the limit $\\frac{2}{\\pi}\\operatorname{Si}(\\pi)$', lcd: '1.1790', full: true },
  ] },
  'p-cheb-econ': { setup: { keys: prog(A('exp')) }, steps: [
    { k: '5 p:ser.cheb sqrt 1 p:ser.sum 1 exp sub', n: 'Chebyshev, degree 5: error at $x=1$', lcd: '-4.8387  -05' },
    { k: '1 chs p:ser.sum 1 chs exp sub', n: '… at $x=-1$', lcd: '-4.1968  -05' },
    { k: '1 enter 1 add 2 inv add 6 inv add 2 4 inv add 1 2 0 inv add 1 exp xy sub', n: 'Taylor, degree 5: error at $x=1$', lcd: '0.0016' },
  ] },
  'p-hermite': { setup: { keys: prog(A('g 8 cos')) }, steps: [
    { k: '1 0 p:ser.herm sqrt', n: '$\\cos x$ in Hermite polynomials, $N = 10$', lcd: 'C   11  1' },
    { k: '1 enter 1 rcl g tenx', n: '$c_0 = e^{-1/4}$', lcd: '0.7788', full: true },
    { k: '1 p:ser.sum 1 cos sub', n: 'error of $\\Sigma(1)$', lcd: '-1.2129  -07' },
    { k: '3 p:ser.sum 3 cos sub', n: 'error of $\\Sigma(3)$', lcd: '-1.3200  -06' },
    { k: 'g 7', n: 'DEG' },
  ] },
  'p-laguerre': { setup: { keys: prog(A('chs exp')) }, steps: [
    { k: '2 0 p:ser.lag sqrt', n: '$e^{-x}$ in Laguerre polynomials, $N = 20$', lcd: 'C   21  1' },
    { k: '2 enter 1 rcl g tenx', n: '$c_1 = 1/4$', lcd: '0.2500' },
    { k: '1 p:ser.sum 1 chs exp sub', n: 'error of $\\Sigma(1)$', lcd: '1.4094  -07' },
  ] },

  /* ================= Problem-Solving Handbook: Jackson ================= */
  'j-hemis': { setup: { keys: prog(A('h chs')) }, steps: [
    { k: '4 0 p:ser.leg sqrt', n: 'boundary values $\\operatorname{sgn}(\\cos\\theta)$: LEGENDRE, $N = 40$', lcd: 'C   41  1' },
    { k: '0 dot 5 p:num.pval', n: '$\\Phi(a/2)/V = \\sum c_l (1/2)^l$ by \\PadKey{POLYVAL}', lcd: '0.6584', full: true },
    { k: '2 div', n: '$\\Phi(2a)/V$', lcd: '0.3292' },
    { k: '1 enter 3 enter 2 enter 5 sqrt mul div sub', n: 'exact (Jackson §2.7): $1 - 3/(2\\sqrt5)$', lcd: '0.3292', full: true },
  ] },
  'j-ring': { steps: [
    { k: '0 dot 8 p:spec.ek', n: '$K(m)$, $m = 4a\\rho/((a+\\rho)^2+z^2) = 0.8$', lcd: '2.2572' },
    { k: '2 mul g eex div 2 dot 5 sqrt div', n: '$\\Phi/q$ at $\\rho = z = a/2$', lcd: '0.9088', full: true },
    { k: '0 p:spec.ek 2 mul g eex div 1 dot 2 5 sqrt div', n: 'on the axis, $z = a/2$: $K(0)=\\pi/2$ …', lcd: '0.8944' },
    { k: '1 dot 2 5 sqrt inv', n: '… equals $q/\\sqrt{a^2+z^2}$', lcd: '0.8944' },
  ] },
  'j-loop': { steps: [
    { k: '4 0 enter 1 2 1 div sto 1', n: '$k^2$ at $\\rho = 10a$, $z = 0$', lcd: '0.3306' },
    { k: '2 rcl 1 sub rcl 1 p:spec.ek mul rcl 1 p:spec.ee 2 mul sub', n: '$(2-k^2)K - 2E$', lcd: '0.0287' },
    { k: 'rcl 1 div 4 mul 1 1 div', n: '$A_\\phi$ in units of $I/c$ (Jackson 5.37)', lcd: '0.0315', full: true },
    { k: 'g eex 1 0 0 div', n: 'dipole: $\\pi a^2 I\\rho/(c\\,r^3)$', lcd: '0.0314' },
    { k: 'div', n: 'ratio', lcd: '1.0038' },
  ] },
  'j-cyl': { setup: { keys: prog(A('1') + ' ' + B('sto 0 1 rcl g tenx rcl 0 2 rcl g tenx 2 div f gto cos 2 mul div')) }, steps: [
    { k: '1 enter 0 enter 6 p:ser.fb sqrt', n: 'top value 1 (LBL A): F-BESSEL, $a = 1$, $\\nu = 0$, $N = 6$', lcd: 'C    6  2' },
    { k: '1 gsb exp', n: 'first term (LBL B)', lcd: '0.4415' },
    { k: '2 gsb exp add', n: 'two terms', lcd: '0.3744' },
    { k: '3 gsb exp add', n: 'three', lcd: '0.3856' },
    { k: '4 gsb exp add 5 gsb exp add 6 gsb exp add', n: 'six terms: $\\Phi(0, L/2)/V$', lcd: '0.3839', full: true },
  ] },
  'j-guide': { steps: [
    { k: '1 enter 1 p:spec.jdz', n: 'TE$_{11}$: $x\'_{11}$', lcd: '1.8412' },
    { k: '0 enter 1 p:spec.jz', n: 'TM$_{01}$: $x_{01}$', lcd: '2.4048' },
    { k: 'xy div', n: 'single-mode band: $x_{01}/x\'_{11}$', lcd: '1.3061' },
    { k: '0 enter 1 p:spec.jdz', n: 'TE$_{01}$: $x\'_{01}$', lcd: '3.8317' },
    { k: '1 enter 1 p:spec.jdz 2 dot 9 9 7 9 2 4 5 8 eex 1 0 mul 2 div g eex div', n: 'TE$_{11}$ cutoff (Hz) for $a = 1$ cm', lcd: '8,784,923,322.' },
  ] },
  'j-airy': { steps: [
    { k: '1 enter 1 p:spec.jz', n: 'first zero of $J_1$', lcd: '3.8317' },
    { k: 'g eex div', n: '$\\sin\\theta$ of the first dark ring, in units of $\\lambda/D$', lcd: '1.2197' },
    { k: '1 enter 1 p:spec.jz 0 xy p:spec.bj g sqrt 1 xy sub', n: 'power inside it: $1 - J_0^2(x_1)$', lcd: '0.8378' },
  ] },
  'j-plm': { setup: { keys: prog(A('sto 1 2 enter 1 rcl 1 p:spec.plm g sqrt') + ' ' + B('sto 1 2 enter 1 rcl 1 p:spec.plm 3 enter 1 rcl 1 p:spec.plm mul')) }, steps: [
    { k: '1 chs enter 1 f mul sqrt', n: '$\\int_{-1}^1 [P_2^1]^2\\,dx$ (LBL A)', lcd: '2.4000' },
    { k: '1 chs enter 1 f mul exp', n: '$\\int_{-1}^1 P_2^1 P_3^1\\,dx$ (LBL B)', lcd: '0.0000' },
  ] },
};

export const SYMBOLIC = {
  'ser-sym': [
    { input: 'x^2', op: 'fourier', label: 'FOURIER', o: { L: 'pi', m: 4 } },
    { input: 'abs(x)', op: 'fourier', label: 'FOURIER', o: { L: '1', m: 3 } },
    { input: 'sign(x)', op: 'legendre', label: 'LEGENDRE', o: { m: 5 } },
  ],
  'p-basel': [
    { input: 'x^2', op: 'fourier', label: 'FOURIER', o: { L: 'pi', m: 4 } },
  ],
  'j-hemis-sym': [
    { input: 'sign(x)', op: 'legendre', label: 'LEGENDRE', o: { m: 7 } },
  ],
};
