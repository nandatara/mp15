# Numerical Analysis Set 4: ODEs, PDEs, FEM & Spectral Methods — 25 Applied MATLAB Problems & Derivations

## Contents
- `matlab/` : 25 standalone MATLAB scripts
- `latex/problems_beamer.tex` : XeLaTeX + Beamer (Berkeley theme, TikZ badge, `minted`/Pygments)
- `latex/derivations_article.tex` : XeLaTeX `article` with mathematical derivations and embedded MATLAB code

## Compile
```bash
cd latex
xelatex -shell-escape problems_beamer.tex && xelatex -shell-escape problems_beamer.tex
xelatex -shell-escape derivations_article.tex && xelatex -shell-escape derivations_article.tex
```
