# linalg/ — phase 4b

Classical and modern methods side by side, for comparison (see Wilkinson & Reinsch, *Handbook for
Automatic Computation, Vol. II: Linear Algebra*, 1971).

- `base.js`: dense matrices as arrays of rows; storing results to consecutive matrices from RESULT
- `solve.js`: Gauss (partial / complete pivoting), Gauss–Jordan, Crout, Doolittle, Cholesky, LDLᵀ,
  iterative refinement (16-digit LU, full-precision residuals), SOR, conjugate gradients
- `qr.js`: QR by Householder, Givens, classical and modified Gram–Schmidt; Hessenberg reduction;
  tridiagonal reduction by Householder (tred2) and by Givens rotations
- `eigen.js`: classical Jacobi, Sturm-sequence bisection, Rutishauser LR, unshifted QR, Francis
  double-shift QR (hqr), implicit QL (tql2), inverse iteration
- `svd.js`: Golub–Reinsch SVD (bidiagonalization + implicit shifted QR)
