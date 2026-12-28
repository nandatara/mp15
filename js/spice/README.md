# js/spice — a circuit simulator that reads PSpice netlists

| file | what it holds |
|---|---|
| `expr.js` | numbers with suffixes, PSpice expressions, constants, and compiled behavioural sources with exact derivatives |
| `netlist.js` | cards, `.INC`/`.LIB`, `.MODEL` (with AKO), `.SUBCKT`, `.PARAM`, `.FUNC`, and the expansion into elements |
| `devices.js` | the elements: R C L K V I E G F H B D Q M J S W T, their models and temperature scaling, the source waveforms |
| `engine.js` | modified nodal analysis: Newton's method with gmin and source stepping, small signal, noise (adjoint), transients |
| `trace.js` | results and Probe expressions: `V(a,b)`, `IC(Q1)`, `DB(V(out))`, `V(out)*I(R1)`, `AVG RMS D S` … |
| `probe.js` | reading PSpice's data: exported or copied Probe traces, CSDF (`.PROBE/CSDF`), `.OUT` tables; writing CSV |
| `index.js` | `simulate(text, { files, tick })`: runs the dot commands and writes the report |
| `matlab.js` | `spice`, `spicetrace` and `spiceread` for the MATLAB tab |
| `examples.js`, `store.js` | the example circuits; the files kept in the browser |

**Equations.** Every element fills currents `I`, conductances `G`, charges `Q` and capacitances `C` for its own few unknowns, so the
circuit is F(x) + dQ(x)/dt = 0. DC drops Q, AC uses G + jωC, transients integrate the charges.

**Transients** use Alexander's L-stable SDIRK method of order 3 (1977) with an embedded order-2 formula; the error estimate is passed through
the circuit's own matrix before it is compared with RELTOL. `.OPTIONS METHOD=TRAP`, `GEAR` or `BE` gives the classical formulas. On a damped
LC ring at RELTOL = 1e-3 (about 250 steps each) the largest errors are 1.5e-5 (SDIRK3), 8e-4 (TRAP), 3e-3 (GEAR) and 5e-2 (BE).

**Differences from PSpice.** MOSFETs are level 1 only (levels 2 and 3 run on the level 1 equations with a warning; BSIM is refused). A
switch model given with VT/VH changes smoothly, without hysteresis. Not available: `LAPLACE`/`FREQ` sources, `.MC`, `.WCASE`, `.SENS`, digital parts,
IGBTs, GaAsFETs, lossy lines, magnetic cores, and the binary `.DAT` format. The first line of a netlist is always the title.

Tests: `tests/spice.test.js`, against closed forms, SciPy solutions and finite differences.
