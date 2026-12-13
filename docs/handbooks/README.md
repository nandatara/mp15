# The MP-15 handbooks

`owners.tex` is the **Owner's Handbook** (the Problem-Solving Handbook will follow). Build with

```
npm run handbooks
```

which runs `gen.mjs` and then `latexmk -xelatex owners.tex` in this folder. It needs Node with the
repository's dev dependencies (`npm install`) and a TeX distribution with XeLaTeX (TeX Live or MiKTeX),
plus the fonts TeX Gyre Pagella, TeX Gyre Heros, Latin Modern Math and DejaVu (all free; TeX Gyre and
Latin Modern come with TeX Live).

- `gen.mjs` runs every example in `examples/*.mjs` **on the calculator engine** and writes the keystroke
  tables to `generated/` (not committed). For each step it records exactly what the display shows; a step
  may state the display (`lcd`) or the leading digits of X (`x`) it must produce, and any mismatch stops
  the build. Symbolic examples (`SYMBOLIC`) are run on the symbolic engine and typeset by its LaTeX
  printer. The function index in Appendix D is generated from the key definitions.
- `mp15.sty` is the page design: key caps (gold f, blue g, coral h, tab keys), the LCD display box,
  the keystroke tables and the note boxes.
- `owners/` has one file per section; `figures/` the screenshots.
