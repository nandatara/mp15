# js/matlab — a MATLAB subset

Runs MATLAB/Octave code in IEEE double, as MATLAB does, so that the M-files of a numerical-methods text
print the same digits as the book.

| file | what it holds |
|---|---|
| `parser.js` | lexer (strings vs transpose, whitespace inside `[ ]`, `%{ %}`, `...`) and parser: scripts, function files with subfunctions, command syntax (`hold on`, `format long`) |
| `value.js` | values: double matrices (real, complex, char, logical), cells, structs, function handles; MATLAB's display |
| `ops.js` | operators with implicit expansion, matrix product and powers, `\` and `/` (LU with partial pivoting, least squares), indexing and indexed assignment |
| `interp.js` | workspaces, statements, calls (variables → local functions → loaded files → built-ins), `nargin/nargout/varargin/varargout`, errors with `Error in f (line n)` |
| `builtins.js` | the built-in functions, `fprintf`/`sprintf`, and the figure model (figures of subplot axes) that the tab draws |
| `numerics.js` | phase 11c: sparse-style helpers, `pcg`/`ichol`, the Jacobi SVD, ODE solvers with `odeset`, `fft` and filters, smoothing, statistics, test matrices, reading data, image and WAV files |
| `clinalg.js` | dense complex linear algebra: Jacobi SVD, Householder QR, Hessenberg and Schur forms (complex single shift, real hqr2), eigenvectors, square root and logarithm of a matrix |
| `complex.js` | installed last: the built-ins for complex arguments, matrix functions, pp-form; real input still goes to the original versions |
| `mp.js` | `digits(n)`: decimal values in `.mp` beside the doubles in `.re`, on the calculator's Decimal; loaded on first use |
| `../spice/matlab.js` | `spice`, `spicetrace` and `spiceread`: the SPICE simulator from MATLAB |
| `../apl/bridge.js` | the APL ↔ MATLAB bridge: `apl()` here, `⎕MATLAB` in APL, and the conversions |

Evaluation is async, so `input` can wait for the user without blocking the page; Esc stops a running program.
Tests: `tests/matlab.test.js`, with programs in `tests/matlab/` written in the style of Chapra's *Numerical Methods for Engineers*.


Worked examples for ten classic engineering problems (truss, reactor equilibrium, implied volatility, robot paths, orbits, stiff kinetics, EV energy, heat in a chip, SVD images, FFT denoising) are in `examples/matlab/`.

Sparse matrices are stored dense: `\` detects band structure and solves in O(n·p·q), and `pcg` works on compressed rows, so problems with a few thousand unknowns are quick. A variable that no other name shares is updated in place by `A(i,j) = v`.
