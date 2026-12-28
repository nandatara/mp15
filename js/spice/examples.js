// Circuits to start from, in PSpice syntax. `show` lists the traces drawn first for each analysis.
// The models here are generic, with round parameter values; load your own .LIB files for real parts.
export const EXAMPLES = [
  { id: 'divider', title: 'Voltage divider: the bias point', text: `Voltage divider
V1  in  0   10
R1  in  out 1k
R2  out 0   3k
.OP
.TF V(out) V1        ; gain, input and output resistance
.END
` },
  { id: 'rc', title: 'RC low-pass: Bode plot and step', show: { ac: ['DB(V(out))', 'P(V(out))'], tran: ['V(in)', 'V(out)'] }, text: `RC low-pass filter, corner at 1/(2 pi R C) = 159 Hz
V1  in  0   DC 0  AC 1  PULSE(0 1 1m 1u 1u 10m 20m)
R1  in  out 1k
C1  out 0   1u
.AC DEC 20 1 100k
.TRAN 10u 20m
.END
` },
  { id: 'rlc', title: 'Series resonance, stepping R', show: { ac: ['DB(V(out))'] }, text: `Series RLC resonance for four values of R
.PARAM RVAL=10
V1  in 0   AC 1
L1  in a   1m
R1  a  out {RVAL}
C1  out 0  1u
.AC DEC 100 500 50k
.STEP PARAM RVAL LIST 2 5 10 31.6
.END
` },
  { id: 'rect', title: 'Full-wave rectifier with smoothing', show: { tran: ['V(a,b)', 'V(out)'] }, text: `Bridge rectifier, 60 Hz, 470 uF, 100 ohm load
V1  a  b   SIN(0 12 60)
RG  b  0   100MEG
D1  a  out DR
D2  b  out DR
D3  0  a   DR
D4  0  b   DR
C1  out 0  470u
RL  out 0  100
.MODEL DR D(IS=5n N=1.8 RS=0.05 CJO=20p TT=2u BV=200)
.TRAN 0.1m 50m
.FOUR 120 V(out)
.END
` },
  { id: 'curves', title: 'Transistor output characteristics', show: { dc: ['IC(Q1)'] }, text: `Collector current against VCE for six base currents
IB  0  b  10u
VCE c  0  5
Q1  c  b  0  QN
.MODEL QN NPN(IS=1E-14 BF=200 VAF=80 IKF=0.2 ISE=2E-14 NE=1.4 RB=20 RC=0.5)
.DC VCE 0 10 0.1 IB 10u 60u 10u
.END
` },
  { id: 'ce', title: 'Common-emitter amplifier', show: { ac: ['DB(V(out))'], tran: ['V(in)*50', 'V(out)'] }, text: `Common-emitter amplifier: bias, frequency response, distortion
VCC vcc 0  12
VS  in  0  AC 1 SIN(0 10m 1k)
C1  in  b  10u
R1  vcc b  47k
R2  b   0  10k
RC  vcc c  2.7k
RE1 e   e1 100
RE2 e1  0  680
CE  e1  0  100u
C2  c  out 10u
RL  out 0  10k
Q1  c b e  QN
.MODEL QN NPN(IS=1E-14 BF=200 VAF=80 IKF=0.2 ISE=2E-14 NE=1.4 RB=50
+             CJE=10p CJC=4p TF=0.4n TR=50n)
.OP
.AC DEC 20 10 100MEG
.TRAN 10u 3m
.FOUR 1k V(out)
.END
` },
  { id: 'inverter', title: 'CMOS inverter: transfer curve and switching', show: { dc: ['V(out)', 'ID(M1)*10000'], tran: ['V(in)', 'V(out)'] }, text: `CMOS inverter
VDD vdd 0  5
VIN in  0  PULSE(0 5 1n 0.2n 0.2n 4n 10n)
M2  out in vdd vdd MP W=20u L=1u
M1  out in 0   0   MN W=8u  L=1u
CL  out 0  50f
.MODEL MN NMOS(VTO=0.8  KP=60u LAMBDA=0.02 TOX=20n CGSO=0.2n CGDO=0.2n)
.MODEL MP PMOS(VTO=-0.8 KP=24u LAMBDA=0.02 TOX=20n CGSO=0.2n CGDO=0.2n)
.DC VIN 0 5 0.02
.TRAN 0.05n 20n
.END
` },
  { id: 'astable', title: 'Astable multivibrator', show: { tran: ['V(c1)', 'V(b2)'] }, text: `Two-transistor astable multivibrator, period 0.69(R2 C1 + R3 C2) = 1.4 ms
VCC vcc 0 5
RC1 vcc c1 1k
RC2 vcc c2 1k
R2  vcc b2 100k
R3  vcc b1 100k
C1  c1  b2 10n IC=4
C2  c2  b1 10n
Q1  c1 b1 0 QN
Q2  c2 b2 0 QN
.MODEL QN NPN(IS=1E-14 BF=200 CJE=8p CJC=4p TF=0.4n TR=50n)
.TRAN 5u 6m UIC
.END
` },
  { id: 'opamp', title: 'Op-amp Sallen–Key filter (subcircuit)', show: { ac: ['DB(V(out))', 'P(V(out))'], tran: ['V(in)', 'V(out)'] }, text: `Sallen-Key low-pass, Butterworth, 1 kHz, with an op-amp macromodel
VP  vp 0  15
VN  vn 0  -15
V1  in 0  AC 1 PULSE(-1 1 0.1m 1u 1u 1m 2m)
R1  in a  11.25k
R2  a  b  11.25k
C1  a  out 20n
C2  b  0   10n
X1  b  out vp vn out OPAMP PARAMS: GBW=1MEG
* a one-pole op-amp: gain, bandwidth, output resistance, output clipped at the supplies
.SUBCKT OPAMP inp inn vcc vee out PARAMS: AO=200k GBW=1MEG RO=75
RIN inp inn 2MEG
RCM inp 0   1G
G1  0  x  inp inn {1/1k}
RX  x  0  {AO*1k}
CX  x  0  {1/(1k*6.2832*GBW)}
E1  y  0  VALUE={LIMIT(V(x), V(vee)+1.5, V(vcc)-1.5)}
RO1 y  out {RO}
RS  vcc vee 10k
.ENDS
.AC DEC 30 10 100k
.TRAN 5u 4m
.END
` },
  { id: 'buck', title: 'Buck converter (switch and diode)', show: { tran: ['V(out)', 'I(L1)'] }, text: `Buck converter, 12 V to about 5 V at 100 kHz
VIN in  0  12
VG  g   0  PULSE(0 5 0 50n 50n 4.4u 10u)
S1  in  sw g 0 SMOD
D1  0   sw DS
L1  sw  out 47u
C1  out x  47u
RE  x   0  30m
RL  out 0  5
.MODEL SMOD VSWITCH(RON=50m ROFF=1MEG VON=3 VOFF=1)
.MODEL DS D(IS=1u N=1.05 RS=20m CJO=200p)
.TRAN 0.5u 1m
.END
` },
  { id: 'line', title: 'Pulse on a mismatched transmission line', show: { tran: ['V(a)', 'V(b)'] }, text: `Reflections on a 50 ohm line, 10 ns long
V1  s 0  PULSE(0 2 2n 0.5n 0.5n 15n 200n)
RS  s a  50
T1  a 0 b 0  Z0=50 TD=10n
RL  b 0  200
.TRAN 0.2n 80n
.END
` },
  { id: 'xfmr', title: 'Transformer with coupled inductors', show: { tran: ['V(p)', 'V(s)'] }, text: `Transformer 1:3, coupling 0.99
V1  in 0  SIN(0 10 1k)
R1  in p  1
L1  p  0  10m
L2  s  0  90m
K1  L1 L2 0.99
RL  s  0  900
.TRAN 10u 5m
.END
` },
  { id: 'temp', title: 'Diode forward voltage against temperature', show: { dc: ['V(d)'] }, text: `Forward drop of a diode at 1 mA, -50 to 150 C
I1  0 d  1m
D1  d 0  DX
.MODEL DX D(IS=1E-14)
.DC TEMP -50 150 5
.END
` },
  { id: 'noise', title: 'Noise of a transistor stage', show: { noise: ['V(ONOISE)', 'V(INOISE)'] }, text: `Output and equivalent input noise of a common-emitter stage
VCC vcc 0 12
VS  in 0  AC 1
RS  in a  1k
C1  a  b  10u
RB  vcc b 1MEG
RC  vcc c 4.7k
Q1  c b 0 QN
.MODEL QN NPN(IS=1E-14 BF=200 VAF=80 RB=100 CJE=10p CJC=4p TF=0.4n KF=1E-15)
.AC DEC 10 10 10MEG
.NOISE V(c) VS 20
.END
` },
];
