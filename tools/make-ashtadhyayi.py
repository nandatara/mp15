#!/usr/bin/env python3
# Write apl/sanskrit/Ashtadhyayi.apln from the Aṣṭādhyāyī Explorer's search_index.json ([{id, text, page}, …]).
# Usage:  python tools/make-ashtadhyayi.py [data/ashtadhyayi/search_index.json]
import json, os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
src = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, '..', 'data', 'ashtadhyayi', 'search_index.json')
S = json.load(open(src, encoding='utf8'))
q = lambda s: "'" + s.replace("'", "''") + "'"
out = [':Namespace Ashtadhyayi', '    ⎕IO←0 ⋄ ⎕ML←1',
       '⍝ The sūtras of the Aṣṭādhyāyī, from the Explorer\'s search_index.json (tools/make-ashtadhyayi.py).',
       '⍝   ID  the number, adhyāya.pāda.sūtra     TEXT  the sūtra in Devanagari     PAGE  its page in the Explorer',
       "⍝     Sutra '6.1.87'     → आद्गुणः            Find 'गुण'   → the numbers of the sūtras that contain it",
       '    ID←(' + ' '.join(q(s['id']) for s in S) + ')',
       '    TEXT←(' + ' '.join(q(s['text']) for s in S) + ')',
       '    PAGE←' + ' '.join(str(s['page']) for s in S),
       "    Sutra←{i←ID⍳⊂,⍵ ⋄ i=≢ID:'' ⋄ i⊃TEXT}",
       '    Find←{ID/⍨∨/¨(⊂,⍵)⍷¨TEXT}',
       ':EndNamespace']
open(os.path.join(HERE, '..', 'apl', 'sanskrit', 'Ashtadhyayi.apln'), 'w', encoding='utf8', newline='\n').write('\n'.join(out) + '\n')
print(f'{len(S)} sūtras written to apl/sanskrit/Ashtadhyayi.apln')
