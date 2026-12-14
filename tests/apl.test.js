// Phase 10a tests: the APL interpreter. Expected outputs are Dyalog APL 20 session output (⎕IO 1, ⎕PP 10).
import test from 'node:test';
import assert from 'node:assert/strict';
import { Interp } from '../js/apl/interp.js';
import { sys } from '../js/apl/fn.js';

const fresh = () => { sys.IO = 1; sys.PP = 10; sys.CT = 1e-14; const I = new Interp(); I.debug = true; return I; };
const run = (I, src) => I.session(src).join('\n');
const eq = (I, src, want) => assert.equal(run(I, src), want, src);

test('scalar functions, pervasion and extension', () => {
  const I = fresh();
  eq(I, '1 2 3+4', '5 6 7');
  eq(I, '2×⍳5', '2 4 6 8 10');
  eq(I, '10÷4', '2.5');
  eq(I, '÷3', '0.3333333333');
  eq(I, '¯3|7', '¯2');
  eq(I, '3|¯7', '2');
  eq(I, '2*10', '1024');
  eq(I, '!5', '120');
  eq(I, '3!5', '10');
  eq(I, '⌊2.7 ¯2.7', '2 ¯3');
  eq(I, '12∨18', '6');
  eq(I, '4∧6', '12');
  eq(I, '(1 2)(3 4)+10', ' 11 12  13 14 ');
  eq(I, '1 2 3=1 5 3', '1 0 1');
  eq(I, "'abc'='abd'", '1 1 0');
  eq(I, '0.1+0.2=0.3', '0.1');                 // right to left: 0.2=0.3 is 0
  eq(I, '(0.1+0.2)=0.3', '1');                 // tolerant equality
  eq(I, '1○○0.5', '1');
});

test('structural functions', () => {
  const I = fresh();
  eq(I, '2 3⍴⍳6', '1 2 3\n4 5 6');
  eq(I, '⍴2 3⍴⍳6', '2 3');
  eq(I, ',2 2⍴⍳4', '1 2 3 4');
  eq(I, '(⍳3),10', '1 2 3 10');
  eq(I, '(2 2⍴⍳4)⍪9', '1 2\n3 4\n9 9');
  eq(I, '⌽⍳4', '4 3 2 1');
  eq(I, '2⌽⍳5', '3 4 5 1 2');
  eq(I, '⊖2 2⍴⍳4', '3 4\n1 2');
  eq(I, '⍉2 3⍴⍳6', '1 4\n2 5\n3 6');
  eq(I, '2↑⍳5', '1 2');
  eq(I, '¯2↑⍳5', '4 5');
  eq(I, '7↑⍳3', '1 2 3 0 0 0 0');
  eq(I, '2↓⍳5', '3 4 5');
  eq(I, '↑(1 2)(3 4 5)', '1 2 0\n3 4 5');
  eq(I, '↓2 3⍴⍳6', ' 1 2 3  4 5 6 ');
  eq(I, '⊃(1 2)(3 4)', '1 2');
  eq(I, '2⊃(1 2)(3 4)', '3 4');
  eq(I, '∊(1 2)(3(4 5))', '1 2 3 4 5');
  eq(I, '2 3∊1 2', '1 0');
  eq(I, "'hello'⍳'lo'", '3 5');
  eq(I, '⍸0 1 1 0 1', '2 3 5');
  eq(I, '2⌷10 20 30', '20');
  eq(I, '≡(1 2)(3 4)', '2');
  eq(I, '≢2 3⍴0', '2');
  eq(I, '⍋3 1 2', '2 3 1');
  eq(I, "⍒'cab'", '1 3 2');
  eq(I, '∪1 2 1 3 2', '1 2 3');
  eq(I, '1 2 3 4~2 4', '1 3');
  eq(I, '1 2 3∩2 3 4', '2 3');
  eq(I, "'an'⍷'banana'", '0 1 0 1 0 0');
  eq(I, '2⊥1 0 1', '5');
  eq(I, '2 2 2⊤5', '1 0 1');
  eq(I, '5 11⌹2 2⍴1 2 3 4', '1 2');
  eq(I, '1 0 1/⍳3', '1 3');
  eq(I, '1 0 1\\1 2', '1 0 2');
  eq(I, '1 0 0 1 0⊂⍳5', ' 1 2 3  4 5 ');
  eq(I, '1 1 2 2 0 1⊆⍳6', ' 1 2  3 4  6 ');
});

test('operators', () => {
  const I = fresh();
  eq(I, '+/⍳10', '55');
  eq(I, '×/⍳5', '120');
  eq(I, '+\\⍳5', '1 3 6 10 15');
  eq(I, '+/2 3⍴⍳6', '6 15');
  eq(I, '+⌿2 3⍴⍳6', '5 7 9');
  eq(I, '2+/⍳5', '3 5 7 9');
  eq(I, '{⍵×2}¨1 2 3', '2 4 6');
  eq(I, "⍴¨'abc' 'de'", ' 3  2 ');
  eq(I, '∘.×⍨⍳3', '1 2 3\n2 4 6\n3 6 9');
  eq(I, '+.×⍨2 2⍴1 2 3 4', ' 7 10\n15 22');
  eq(I, '1 2 3+.×4 5 6', '32');
  eq(I, '-⍨10', '0');
  eq(I, '2-⍨10', '8');
  eq(I, '(+/÷≢)1 2 3 4', '2.5');
  eq(I, '{⍵∨⍵∨.∧⍵}⍣≡3 3⍴0 1 0 0 0 1 0 0 0', '0 1 1\n0 0 1\n0 0 0');
  eq(I, '(2∘×)⍣3⊢1', '8');
  eq(I, '+/⍤1⊢2 3⍴⍳6', '6 15');
  eq(I, '(10×⊢)@2 4⊢⍳5', '1 20 3 40 5');
  eq(I, '0@(2∘|)⍳6', '0 2 0 4 0 6');
  eq(I, '{⍺,≢⍵}⌸1 1 2 3 3 3', '1 2\n2 1\n3 3');
  eq(I, '|⍥-¯3', '3');
  eq(I, ',/(1 2)(3 4)', ' 1 2 3 4 ');
});

test('assignment, indexing and dfns', () => {
  const I = fresh();
  eq(I, 'x←⍳5 ⋄ x[2 3]←0 ⋄ x', '1 0 0 4 5');
  eq(I, 'm←3 3⍴⍳9 ⋄ m[2;]', '4 5 6');
  eq(I, 'm[;1 3]', '1 3\n4 6\n7 9');
  eq(I, 'a b←1 2 ⋄ a+b', '3');
  eq(I, '(c d)←10 20 ⋄ d-c', '10');
  eq(I, 'x←5 ⋄ x+←1 ⋄ x', '6');
  eq(I, '{⍺←10 ⋄ ⍺+⍵}3', '13');
  eq(I, '2{⍺←10 ⋄ ⍺+⍵}3', '5');
  eq(I, '{⍵≤1:⍵ ⋄ (∇⍵-1)+∇⍵-2}15', '610');
  eq(I, "{0::'caught' ⋄ 1÷0}0", 'caught');
  eq(I, '{11::⎕EN ⋄ ÷0}0', '11');
  eq(I, 'f←{⍵+1} ⋄ f f 1', '3');
  eq(I, 'twice←{⍺⍺ ⍺⍺ ⍵} ⋄ (1∘+)twice 5', '7');
  eq(I, 'comp←{⍺⍺ ⍵⍵ ⍵} ⋄ -comp| ¯4', '¯4');
});

test('traditional functions and control structures', () => {
  const I = fresh();
  I.defineSource([' r←Fact n', ' r←1', ' :While n>1', '     r←r×n ⋄ n←n-1', ' :EndWhile'], I.root);
  I.defineSource([' r←Sign x', ' :If x<0 ⋄ r←¯1', ' :ElseIf x=0 ⋄ r←0', ' :Else ⋄ r←1', ' :EndIf'], I.root);
  I.defineSource([' r←SumSq v;x', ' r←0', ' :For x :In v', '     r+←x*2', ' :EndFor'], I.root);
  I.defineSource([' r←a Div b', ' :Trap 11', '     r←a÷b', ' :Else', "     r←'zero'", ' :EndTrap'], I.root);
  I.defineSource([' r←Count n;i', ' r←⍬ ⋄ i←0', 'L1:i←i+1 ⋄ r,←i', ' →(i<n)/L1'], I.root);
  I.defineSource([' r←Kind x', ' :Select x', " :Case 1 ⋄ r←'one'", " :CaseList 2 3 ⋄ r←'few'", " :Else ⋄ r←'many'", ' :EndSelect'], I.root);
  I.defineSource([' r←Rep n;k', ' r←0 ⋄ k←0', ' :Repeat', '     k+←1 ⋄ r+←k', ' :Until k≥n'], I.root);
  I.defineSource([' r←Stamp'], I.root);
  eq(I, 'Fact 6', '720');
  eq(I, 'Sign¨¯5 0 5', '¯1 0 1');
  eq(I, 'SumSq 1 2 3', '14');
  eq(I, '1 Div 0', 'zero');
  eq(I, '8 Div 2', '4');
  eq(I, 'Count 4', '1 2 3 4');
  eq(I, 'Kind¨1 3 9', ' one  few  many ');
  eq(I, 'Rep 4', '10');
});

test('namespaces and system functions', () => {
  const I = fresh();
  I.defineSource([' N←Make stem;c', " N←⎕NS''", ' N.stem←stem', " :For c :In 'nom' 'acc'", "     N.tmp←c,'-',stem", "     N.⍎c,'←tmp'", ' :EndFor', " N.⎕EX'tmp'"], I.root);
  eq(I, "n←Make 'rAma' ⋄ n.acc", 'acc-rAma');
  eq(I, 'n.⎕NL 2', 'acc\nnom\nstem');
  eq(I, "ns←⎕NS'' ⋄ ns.x←42 ⋄ ns.x×2", '84');
  eq(I, 'ns', '#.[Namespace]');
  eq(I, "⎕NC 'ns'", '9');
  eq(I, '⎕IO←0 ⋄ ⍳3', '0 1 2');
  eq(I, '⎕IO←1 ⋄ ⍳3', '1 2 3');
  eq(I, "⎕UCS 'अ'", '2309');
  eq(I, '⎕UCS 2309 2310', 'अआ');
  eq(I, "1 ⎕C 'abc'", 'ABC');
  eq(I, "(⎕JSON '{\"a\":[1,2]}').a", '1 2');
  eq(I, '⎕JSON 1 2 3', '[1,2,3]');
  eq(I, "'a+' ⎕R 'X' ⊢ 'baaad'", 'bXd');
  eq(I, "'([aeiou])' ⎕R '<\\1>' ⊢ 'sandhi'", 's<a>ndh<i>');
  eq(I, "'my error' ⎕SIGNAL 500", 'my error');
  eq(I, '{0::⎕EN ⋄ ⎕SIGNAL 11}0', '11');
});

test('Devanagari strings and display', () => {
  const I = fresh();
  eq(I, "'राम' 'रामौ'", ' राम  रामौ ');
  eq(I, "⌽'राम'", 'मार');
  eq(I, '1.5 ¯2 1E10', '1.5 ¯2 10000000000');
  eq(I, '1E¯7', '1E¯7');
  eq(I, '2 2⍴1 2.5 3 4', '1 2.5\n3 4');
  eq(I, "'abc' 1", ' abc  1 ');
});

test('array notation, ref.(expr) and loading an exported workspace', async () => {
  const I = fresh();
  eq(I, '⍴[1 2 ⋄ 3 4]', '2 2');
  eq(I, "⍴['abc' ⋄ 'de']", '2 3');
  eq(I, '(1 2 ⋄ 3 4)', ' 1 2  3 4 ');
  eq(I, "x←(a:1 ⋄ b:'two') ⋄ x.b", 'two');
  eq(I, 'y←(\n p:(\n  q:42\n )\n) ⋄ y.p.q', '42');
  eq(I, "rs←(a:1 ⋄ b:2)(a:3 ⋄ b:4) ⋄ rs.a", '1 3');
  eq(I, 'rs.(a+b)', '3 7');
  const { loadWorkspace } = await import('../js/apl/workspace.js');
  const W = fresh();
  const r = loadWorkspace(W, [
    { path: 'mp15src/Greet.aplf', text: " r←Greet name\n r←'Hello ',name\n" },
    { path: 'mp15src/ns/Sp/Twice.aplf', text: ' Twice←{\n     2×⍵   ⍝ doubles\n }\n' },
    { path: 'mp15src/aplan/#/Tbl.3.apla', text: '[\n 1 2\n 3 4\n]\n' },
    { path: 'mp15src/aplan/Sp/Info.0.apla', text: "(\n a:1\n b:'x'\n)\n" },
  ], { io: 1 });
  assert.deepEqual([r.functions, r.arrays, r.failed.length], [2, 2, 0]);
  eq(W, "Greet 'world'", 'Hello world');
  eq(W, 'Sp.Twice 21', '42');
  eq(W, '+/,Tbl', '10');
  eq(W, 'Sp.Info.b', 'x');
});
