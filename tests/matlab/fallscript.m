% fallscript: the falling parachutist, by Euler's method (a script)
g = 9.81; cd = 0.25; m = 68.1;
dt = 0.5; t = 0:dt:12; v = zeros(size(t));
for i = 1:length(t)-1
  v(i+1) = v(i) + (g - cd/m*v(i)^2)*dt;
end
vend = v(end);
