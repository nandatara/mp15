#!/usr/bin/env python3
import re, os, sys
# Rebuild apl/sanskrit/Dhatu.apln from the DhatuPatha arrays exported from Dyalog (array notation, .apla files).
# Usage:  python tools/make-dhatu.py <folder with Root.*.apla, Upadesha.*.apla, Gana, Pada, ItClass, Ref, Artha> [dhatu-full.json]
#         python tools/make-dhatu.py --json <dhatu-full.json>
# Example: python tools/make-dhatu.py C:\Users\taran\Documents\Projects\aplan\DhatuPatha data\dhatu-699-full.json
# The JSON (the browser page's data/dhatu-699-full.json) adds the accented upadeśa, the two accents, karma and notes,
# matched by reference. With --json alone, they are added to the Dhatu.apln that is already there.
#         python tools/make-dhatu.py --full <dhatu-2212-full.json>
# With --full, the whole namespace is built from the JSON alone (every field is in it). The roots already in Dhatu.apln keep
# their order (Find returns the first match, so a root such as 'pac' keeps meaning 1.1151); new roots follow in Dhātupāṭha order.
import json
HERE=os.path.dirname(os.path.abspath(__file__))
OUT=os.path.join(HERE,'..','apl','sanskrit','Dhatu.apln')
args=sys.argv[1:]
JS=None
FULL=bool(args) and args[0]=='--full'
if FULL: JS=args[1]; D='-'
elif args and args[0]=='--json': JS=args[1]; D=None
else: D=args[0] if args else 'aplan/DhatuPatha'; JS=args[1] if len(args)>1 else None
f=lambda p:open(os.path.join(D,[x for x in os.listdir(D) if x.startswith(p+'.')][0]),encoding='utf8').read()
strs=lambda t:re.findall(r"'((?:[^']|'')*)'",t)
q=lambda s:"'"+s.replace("'","''")+"'"
EXTRA='⍝ from the JSON'
def extra(Rf):
    if not JS: return []
    J={d['ref']:d for d in json.load(open(JS,encoding='utf8'))}
    g=lambda k,r,dflt:str(J[r].get(k,dflt)) if r in J else dflt
    one=lambda k:q(''.join((g(k,r,' ')+' ')[0] for r in Rf))
    print(f'{sum(r in J for r in Rf)} of {len(Rf)} roots matched in {os.path.basename(JS)}')
    return [EXTRA+": UPADEVA the upadeśa with accents; RSVARA root accent, TSVARA accent of the it ('U' 'A' 'S', '-' none);",
            EXTRA+": KARMA 'A' akarmaka 'S' sakarmaka 'D' dvikarmaka '?' not yet; NOTE notes. A blank means not in the JSON.",
            "    UPADEVA←("+' '.join(q(g('upadesha',r,'')) for r in Rf)+")",
            "    RSVARA←"+one('rootSvara'), "    TSVARA←"+one('tagSvara'), "    KARMA←"+one('karma'),
            "    NOTE←("+' '.join(q(g('note',r,'')) for r in Rf)+")"]
if D is None:
    old=[l for l in open(OUT,encoding='utf8').read().split('\n') if not l.startswith(EXTRA) and not l.lstrip().startswith(('UPADEVA←','RSVARA←','TSVARA←','KARMA←','NOTE←'))]
    Rf=strs([l for l in old if l.lstrip().startswith('REF←')][0])
    i=[k for k,l in enumerate(old) if l.lstrip().startswith('Find←')][0]
    new=old[:i]+extra(Rf)+old[i:]
    open(OUT,'w',encoding='utf8',newline='\n').write('\n'.join(new).rstrip('\n')+'\n')
    print('Dhatu.apln updated'); sys.exit()
if FULL:
    old=re.findall(r"'((?:[^']|'')*)'",[l for l in open(OUT,encoding='utf8') if l.lstrip().startswith('REF←')][0]) if os.path.exists(OUT) else []
    pos={r:i for i,r in enumerate(old)}
    J=sorted(json.load(open(JS,encoding='utf8')),key=lambda d:(pos.get(d['ref'],len(pos)),)+tuple(map(int,d['ref'].split('.'))))
    Rf=[d['ref'] for d in J]; R=[d['rootSlp1'] for d in J]; U=[d['upadesha'] for d in J]; A=[d['artha'] for d in J]
    G=[str(d['gana']) for d in J]; P=''.join(d['pada'] for d in J); I=''.join(d['itClass'] for d in J)
else:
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
n=len(R)
out=[':Namespace Dhatu','    ⎕IO←0 ⋄ ⎕ML←1',
"⍝ Dhatu — the Dhātupāṭha, all 2212 lexical roots, in SLP1.   (MP-15 Sanskrit workspace)",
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
*extra(Rf),
"    Find←{r←⍸(ROOT∊⊂⍵)∨REF∊⊂⍵ ⋄ r}",
"    Entry←{(⍵⊃REF)(⍵⊃ROOT)(⍵⊃UPA)(⍵⊃GANA)(⍵⊃PADA)(⍵⊃IT)}",
':EndNamespace']
open(OUT,'w',encoding='utf8',newline='\n').write('\n'.join(out)+'\n')
print(f'{n} roots written to apl/sanskrit/Dhatu.apln')
