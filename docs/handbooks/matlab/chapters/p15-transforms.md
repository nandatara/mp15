# Approximation, Transforms and Data Fitting

:::problem id=bspline grade=3 title="Cubic B-splines by the Cox–de Boor recursion" source="de Boor 1972"
Evaluate and plot the cubic B-spline basis functions on the clamped knot vector $(0,0,0,0,1,2,3,4,4,4,4)$ by the Cox–de Boor recursion, and check that they sum to 1.
:::

:::problem id=pade grade=2 title="Padé approximation of the exponential" source="Padé 1892"
Compare the $[2/2]$ Padé approximant of $e^x$, $R(x) = \dfrac{1 + x/2 + x^2/12}{1 - x/2 + x^2/12}$, with the degree-4 Taylor polynomial on $[-2, 2]$.
:::

:::problem id=dct grade=2 title="Compression with the discrete cosine transform" source="Ahmed, Natarajan and Rao 1974"
Compress the signal $y = \cos 2\pi x + 0.3\sin 5\pi x$ on 128 points by keeping only the largest 10% of its type-II DCT coefficients, and measure the reconstruction error.
:::

:::problem id=savgol grade=2 title="The Savitzky–Golay smoothing filter" source="Savitzky and Golay 1964"
Smooth noisy samples of $e^{-x^2}$ by fitting a quadratic by least squares in a moving window of 15 points, and compare the errors before and after.
:::

:::problem id=fftmul grade=2 title="Fast polynomial multiplication by the FFT" source="Cooley and Tukey 1965"
Multiply two random polynomials of degree 511 by zero-padded FFT convolution and compare with `conv`.
:::
