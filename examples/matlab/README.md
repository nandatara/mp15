# Ten engineering problems in the MATLAB tab

Load these files with **Load files…** in the MATLAB tab and type the file's name. Each prints its results and draws its figures.

| File | Problem | Shows |
|---|---|---|
| `p01_truss.m` | Warren truss, 15 joints and 27 bars | `sparse`, `\`, `cond`; a removed bar makes the matrix singular |
| `p02_ammonia.m` | Ammonia equilibrium conversion, 10–500 atm | bisection, Newton, `fzero`; linear vs quadratic convergence on `semilogy` |
| `p03_impliedvol.m` | Implied volatility from Black–Scholes prices | Newton with the analytic vega, `erf`, `surf`; an ill-conditioned contract |
| `p04_robotpath.m` | Robot path through waypoints | `polyfit` (Runge), `spline`, `pchip`, `gradient` for speed, acceleration, jerk |
| `p05_orbit.m` | Two-body orbit and Hohmann transfer | fixed-step RK4 vs `ode45` with `odeset` tolerances; energy drift |
| `p06_robertson.m` | Robertson's stiff kinetics | `ode45` vs `ode15s`/`ode23s`, `'Stats','on'` |
| `p07_evenergy.m` | Energy used by an electric vehicle | Simpson, Gauss–Legendre (Golub–Welsch), `integral`, `trapz`, `smoothdata` on uneven data |
| `p08_heat.m` | Heat in a chip | 5-point stencil with `spdiags`/`kron`, `\` vs `pcg`, explicit time steps with `imagesc`/`drawnow`, the stability limit |
| `p09_svd.m` | Image compression and denoising | `[U,S,V] = svd`, Eckart–Young, `imshow` (use your own photo with `imread`) |
| `p10_fft.m` | Chord denoising and pitch detection | `fft`/`ifft`, single-sided spectrum, `butter`/`filtfilt`, leakage and `hann` |

Problem 6 runs `ode45` only to t = 40: on the full span to 10⁵ an explicit method needs millions of steps, which is the point of the problem.
