%% Problem 1: Warren truss, 15 joints and 27 bars, by the method of joints
% Unknowns: 27 bar forces (tension +) and 3 reactions; equations: 2 per joint.
xb = 0:7;  xt = 0.5:1:6.5;  h = 1;               % bottom joints 1-8, top joints 9-15
X = [xb xt];  Y = [zeros(1,8) h*ones(1,7)];
bars = [(1:7)' (2:8)'; (9:14)' (10:15)'];        % bottom and top chords
for k = 1:7, bars = [bars; k 8+k; 8+k k+1]; end  % diagonals
nb = size(bars,1);  nj = numel(X);
A = zeros(2*nj, nb+3);
for m = 1:nb
  i = bars(m,1);  j = bars(m,2);  L = hypot(X(j)-X(i), Y(j)-Y(i));
  c = (X(j)-X(i))/L;  s = (Y(j)-Y(i))/L;
  A(2*i-1,m) = c;  A(2*i,m) = s;  A(2*j-1,m) = -c;  A(2*j,m) = -s;
end
A(1,nb+1) = 1;  A(2,nb+2) = 1;  A(2*8,nb+3) = 1; % pin at joint 1, roller at joint 8
P = [0 10 20 30 30 20 10 0];                     % downward loads (kN) on the deck joints
b = zeros(2*nj,1);  b(2*(1:8)) = P;
As = sparse(A);
f = As \ b;
fprintf('%d equations, %d nonzeros, cond(A) = %.1f\n', size(A,1), nnz(As), cond(A))
fprintf('reactions: Rx1 = %.2f, Ry1 = %.2f, Ry8 = %.2f kN (total load %g)\n', f(nb+1:nb+3), sum(P))
[fmax, im] = max(abs(f(1:nb)));
fprintf('largest bar force %.2f kN in bar %d (%d-%d)\n', f(im), im, bars(im,:))
% remove one diagonal: the truss becomes a mechanism and A singular
A2 = A;  A2(:,16) = 0;
fprintf('without bar 16: cond(A) = %.3g\n', cond(A2))
f2 = A2 \ b;
% draw it: red in tension, blue in compression, width by force
figure(1); clf; hold on
for m = 1:nb
  col = 'b'; if f(m) > 0, col = 'r'; end
  plot(X(bars(m,:)), Y(bars(m,:)), col, 'LineWidth', 0.5 + 3*abs(f(m))/fmax)
end
plot(X, Y, 'ko'); axis equal; title('Warren truss: red tension, blue compression'); hold off
