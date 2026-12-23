# 25 Applied Problems in Numerical Analysis (MATLAB + XeLaTeX)

## Contents
- `matlab/` : 25 standalone MATLAB scripts (`p01_...m` through `p25_...m`)
- `latex/problems_beamer.tex` : XeLaTeX + Beamer presentation (Berkeley theme, TikZ badge, `minted`/Pygments)
- `latex/derivations_article.tex` : XeLaTeX `article` document with full mathematical derivations and embedded MATLAB code

## Compilation Instructions
Because `minted` invokes Pygments, compile from the `latex/` directory with `-shell-escape`:
```bash
xelatex -shell-escape problems_beamer.tex
xelatex -shell-escape problems_beamer.tex

xelatex -shell-escape derivations_article.tex
xelatex -shell-escape derivations_article.tex
```
