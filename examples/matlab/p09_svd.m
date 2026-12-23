%% Problem 9: image compression and denoising with the SVD
% Uses a synthetic 160 x 200 image. For a photo: load it with "Load files..." and use
%   A = im2double(imread('photo.jpg'));
[X, Y] = meshgrid(linspace(-3,3,200), linspace(-2.4,2.4,160));
A = 0.5 + 0.08*peaks(X, Y) + 0.3*((X.^2 + Y.^2) < 1) - 0.25*(abs(X-1.8) < 0.5 & abs(Y+1) < 0.8) + 0.15*(X + 0.6*Y > 1.2);
A = min(max(A, 0), 1);
[m, n] = size(A);
[U, S, V] = svd(A);  s = diag(S);
ks = [5 10 20 50 100 160];
for k = ks
  Ak = U(:,1:k)*S(1:k,1:k)*V(:,1:k)';
  err = norm(A - Ak, 'fro')/norm(A, 'fro');
  fprintf('k = %3d: storage ratio %.3f, relative error %.2e (Eckart-Young: %.2e)\n', k, k*(m+n+1)/(m*n), err, sqrt(sum(s(k+1:end).^2))/norm(s))
end
noisy = A + 0.1*randn(m, n);
[Un, Sn, Vn] = svd(noisy);  k = 12;
den = Un(:,1:k)*Sn(1:k,1:k)*Vn(:,1:k)';
fprintf('noise: error %.3f before, %.3f after keeping %d singular values\n', norm(noisy - A, 'fro')/norm(A, 'fro'), norm(den - A, 'fro')/norm(A, 'fro'), k)
figure(1); clf
subplot(2,2,1); imshow(A); title('original')
subplot(2,2,2); imshow(U(:,1:10)*S(1:10,1:10)*V(:,1:10)'); title('k = 10')
subplot(2,2,3); imshow(noisy); title('noisy')
subplot(2,2,4); imshow(den); title('denoised, k = 12')
figure(2); clf; semilogy(s, '.-'); grid on; title('singular values')
