#!/usr/bin/env python3
import re, os, sys
# Rebuild apl/sanskrit/Dhatu.apln from the DhatuPatha arrays exported from Dyalog (array notation, .apla files).
# Usage:  python tools/make-dhatu.py <folder with Root.*.apla, Upadesha.*.apla, Gana, Pada, ItClass, Ref, Artha>
# Example: python tools/make-dhatu.py C:\Users\taran\Documents\Projects\aplan\DhatuPatha
D=sys.argv[1] if len(sys.argv)>1 else 'aplan/DhatuPatha'
HERE=os.path.dirname(os.path.abspath(__file__))
f=lambda p:open(os.path.join(D,[x for x in os.listdir(D) if x.startswith(p+'.')][0]),encoding='utf8').read()
strs=lambda t:re.findall(r"'((?:[^']|'')*)'",t)
R=strs(f('Root')); U=strs(f('Upadesha')); Rf=strs(f('Ref')); A=strs(f('Artha'))
G=f('Gana').split(); P=f('Pada').strip("'\n "); I=f('ItClass').strip("'\n ")
V={'अ':'a','आ':'A','इ':'i','ई':'I','उ':'u','ऊ':'U','ऋ':'f','ॠ':'F','ऌ':'x','ॡ':'X','ए':'e','ऐ':'E','ओ':'o','औ':'O'}
M={'ा':'A','ि':'i','ी':'I','ु':'u','ू':'U','ृ':'f','ॄ':'F','ॢ':'x','ॣ':'X','े':'e','ै':'E','ो':'o','ौ':'O'}
C={'क':'k','ख':'K','ग':'g','घ':'G','ङ':'N','च':'c','छ':'C','ज':'j','झ':'J','ञ':'Y','ट':'w','ठ':'W','ड':'q','ढ':'Q','ण':'R','त':'t','थ':'T','द':'d','ध':'D','न':'n','प':'p','फ':'P','ब':'b','भ':'B','म':'m','य':'y','र':'r','ल':'l','व':'v','श':'S','ष':'z','स':'s','ह':'h','ळ':'L'}
def slp(w):
    o=[];i=0
    while i<len(w):
        ch=w[i]
        if ch in V: o.append(V[ch])
        elif ch in C:
            o.append(C[ch])
            nx=w[i+1] if i+1<len(w) else ''
            if nx=='्': i+=1
            elif nx in M: o.append(M[nx]); i+=1
            else: o.append('a')
        elif ch in M: o.append(M[ch])
        elif ch=='ँ': o.append('~')
        elif ch=='ं': o.append('M')
        elif ch=='ः': o.append('H')
        elif ch in '॒॑ ': pass
        i+=1
    return ''.join(o)
q=lambda s:"'"+s.replace("'","''")+"'"
n=len(R)
out=[':Namespace Dhatu','    ⎕IO←0 ⋄ ⎕ML←1',
"⍝ Dhatu — the Dhātupāṭha entries of the earlier workspace (DhatuPatha namespace), in SLP1.   (MP-15 Sanskrit workspace)",
"⍝   REF      the reference, gaṇa.number            ROOT     the root without its anubandhas",
"⍝   UPA      the upadeśa with anubandhas (~ marks the anunāsika; accents left out)",
"⍝   GANA     1–10      PADA  'P' parasmaipada, 'A' ātmanepada, 'U' both      IT  'S' seṭ, 'A' aniṭ, 'V' veṭ",
"⍝   ARTHA    the meaning, Devanagari",
"⍝     Find 'BU'      the entries for a root (or a reference such as '1.1')",
"    REF←("+' '.join(q(x) for x in Rf)+")",
"    ROOT←("+' '.join(q(x) for x in R)+")",
"    UPA←("+' '.join(q(slp(x)) for x in U)+")",
"    GANA←"+' '.join(G),
"    PADA←"+q(P),
"    IT←"+q(I),
"    ARTHA←("+' '.join(q(x) for x in A)+")",
"    Find←{r←⍸(ROOT∊⊂⍵)∨REF∊⊂⍵ ⋄ r}",
"    Entry←{(⍵⊃REF)(⍵⊃ROOT)(⍵⊃UPA)(⍵⊃GANA)(⍵⊃PADA)(⍵⊃IT)}",
':EndNamespace']
open(os.path.join(HERE,'..','apl','sanskrit','Dhatu.apln'),'w',encoding='utf8',newline='\n').write('\n'.join(out)+'\n')
print(f'{n} roots written to apl/sanskrit/Dhatu.apln')
