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
| `mp.js` | `digits(n)`: decimal values in `.mp` beside the doubles in `.re`, on the calculator's Decimal; loaded on first use |
| `../apl/bridge.js` | the APL ↔ MATLAB bridge: `apl()` here, `⎕MATLAB` in APL, and the conversions |

Evaluation is async, so `input` can wait for the user without blocking the page; Esc stops a running program.
Tests: `tests/matlab.test.js`, with programs in `tests/matlab/` written in the style of Chapra's *Numerical Methods for Engineers*.
