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
- `complex.js` (phase 14): complex matrices in the 15C's partitioned form Zᴾ: QR by Householder, Givens and
  modified Gram–Schmidt (R with a positive diagonal), QR solve and least squares, LU, determinant, Cholesky,
  Hessenberg and Schur forms (single-shift QR), eigenvectors, Jacobi for Hermitian matrices, and the
  Businger–Golub SVD, which shares the real SVD's bidiagonal QR

A stored matrix may carry `cx: true`: it is a partitioned complex matrix, and the matrix panel shows it as
complex numbers. The mark does not change any calculation.
