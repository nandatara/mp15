# js/plot — graph logic (Phase 7a)

`core.js` has no DOM; the Graph tab's page code is `js/ui/graph-ui.js`.

- `compileJS(expr)` turns an expression tree into a fast double-precision function for drawing. Special functions (Γ, erf, Bessel, …) go through the multiprecision code at 20 digits and mark the function `slow`, so fewer points are sampled.
- `sampleFx` samples y = f(x) and splits the curve where f is undefined or jumps across the window (poles of tan x); `sampleParam` does x(t), y(t); `autoRange` picks a y-range that ignores the extreme 2 % of values, so poles don't flatten the picture.
- `ticks` / `tickLabel`: 1–2–5 tick steps and labels without floating-point noise.
- Numerics drawn on the graph: `newtonPath` (iterates and tangents), `quadRule` (trapezoid, Simpson, Gauss–Legendre nodes from `gaussNodes`), `lsq` (Householder QR least squares), `interpFn`, `splineFn`, `dataPoints` (the Σ+ data).

Screen values are doubles. Clicking the graph evaluates every function curve **exactly at P digits** with the symbolic evaluator; the quadrature row compares its rule with the tanh–sinh value.

Colours are the dark-mode categorical palette of the reference data-viz system, validated on the graph surface `#1d1b19` (lightness band, chroma, colour-blind separation ΔE ≥ 10, contrast ≥ 3:1). Each curve keeps its colour while others are added or removed; overlays (Taylor polynomials, fits) are dashed, and the legend names every curve, so identity never depends on colour alone.
