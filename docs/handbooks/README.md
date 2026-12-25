# The MP-15 handbooks

`owners.tex` is the **Owner's Handbook** and `problems.tex` the **Problem-Solving Handbook**. Build both with

```
npm run handbooks
```

which runs `gen.mjs` and then `latexmk -xelatex owners.tex problems.tex` in this folder; copy `owners.pdf` and `problems.pdf` to `MP-15 Owners Handbook.pdf` and `MP-15 Problem-Solving Handbook.pdf`, the names the Handbooks tab opens. It needs Node with the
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
- `owners/` and `problems/` have one file per section; `figures/` the screenshots. Every section, subsection and problem gets a PDF bookmark; the Handbooks tab builds its table of contents from them.

## The MATLAB Handbook

`matlab.tex` is the **Calculator+ MATLAB Handbook**: a primer, graded problems and their solutions. Build with

```
npm run handbook:matlab
```

which runs `matlab/build.mjs` and then `latexmk -xelatex matlab.tex`.

- The chapters are plain text in `matlab/chapters/*.md`, listed in `matlab/book.json` (three parts: Primer,
  Problems, Solutions). The format is described at the top of `build.mjs`: `#` headings, paragraphs with
  `` `code` `` and `$math$`, ```` ```matlab ```` examples, ```` ```matlab-file name.m ```` listings, and
  `:::note`, `:::math`, `:::steps`, `:::problem id=… grade=1–4 title="…" source="…"` and `:::solution of=…` boxes.
- `build.mjs` runs every example on the MATLAB engine (`js/matlab`) and stops if one fails or its output
  differs from a `%=>` line. It writes `generated/matlab-book.tex` for the PDF, `js/manuals/matlab-handbook.js`
  for the **Handbooks** tab of the app, and `matlab/figures.json`.
- `matlab/render-figures.py` draws the figures to `matlab/figures/*.png` for the PDF with the tab's own drawing
  code (Python and Playwright). The PNGs are committed, so the PDF builds without it; run it after adding plots.
- `mlbook.sty` adds the handbook's elements (sessions, listings, grade badges, problem and solution boxes) to
  the design in `mp15.sty`.

The **Handbooks** tab reads this handbook with ▶ Run and Open in MATLAB buttons, and shows the PDF handbooks
with pdf.js.

## APL Idioms

`apl/idioms.txt` is the **APL Idioms** handbook: 420 short APL expressions for everyday tasks in 14 categories, in the spirit of
[APLcart](https://aplcart.info) (the collection itself is written for Calculator+). One idiom per line:
`syntax ¦ description ¦ keywords ¦ example values`, under `## Category` headings; the names in a syntax follow a fixed
convention (X Y arrays, V vector, B Boolean, M matrix, S string, N numbers, I integer, C character, F G H functions).
Build with

```
npm run handbook:apl
```

which runs `apl/build.mjs`: every idiom is run on the APL tab's interpreter (⎕IO←1) with its example values, an idiom
that fails stops the build, and `js/manuals/apl-idioms.js` is written with the results. The **Handbooks** tab shows it
as a searchable list (words, or glyphs to search the syntax), by category; clicking an idiom shows the example run, and
**Try in the APL tab** sends it there. `tests/apl-idioms.test.js` re-runs every idiom against its stored result.
