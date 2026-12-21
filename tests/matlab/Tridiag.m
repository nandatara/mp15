function x = Tridiag(e,f,g,r)
% Tridiag: Thomas algorithm for a tridiagonal system
%   e sub-diagonal, f diagonal, g super-diagonal, r right side
n=length(f);
for k = 2:n
  factor = e(k)/f(k-1);
  f(k) = f(k) - factor*g(k-1);
  r(k) = r(k) - factor*r(k-1);
end
x(n) = r(n)/f(n);
for k = n-1:-1:1
  x(k) = (r(k)-g(k)*x(k+1))/f(k);
end
