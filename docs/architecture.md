# Architecture

MP-15 is a static site: plain HTML, CSS and JavaScript modules, with no build step.
The browser loads `index.html` → `js/main.js` → `js/ui/app.js`, and everything else is imported from there.

## Layers

```
 index.html, css/          what you see
 js/ui/                    DOM: keyboard, LCD, panel, input         (browser only)
 js/keys.js                key layout and labels                    (data)
 js/ops.js                 what each key does, per shift layer      (the table you extend)
 js/core/dispatch.js       press(id): shifts, assembly, program mode, errors
 js/core/exec.js           exec(instruction, ctx): runs one instruction
 js/programming/           assembler (keys → instructions), runner (flow control),
                           codes (key codes, mnemonics), solve.js, integrate.js
 js/core/stack.js          RPN stack, number entry, unary/binary wrappers
 js/core/state.js          machine state, persistence, hooks to the UI
 js/core/precision.js      Decimal, working precision, done(), withPrec()
 js/functions/…            pure maths on Decimal values
```

Everything below `js/ui/` runs without a browser. The tests in `tests/` drive the calculator with
`keys('2 enter 3 add')` and check the result.

## Keystrokes, instructions, programs

Every key press goes through `press(id)`:

1. **Shift keys** (f, g, h) set the layer for the next key.
2. **Assembly.** A key listed in `ARGSPEC` (`programming/assembler.js`) opens a pending instruction, such as `STO`, `LBL` or `FIX`.
   The following keys fill its argument (`+`, `.`, `3` …) until it is complete.
3. **A complete instruction** `{ op: 'layer:id', a: {…}, keys: [...] }` is either stored as a program
   step (program mode) or passed to `exec(ins, 'kbd')`.
4. **A running program** calls `step()`, which runs `exec(ins, 'prog')`. Flow control (`CONTROL` in
   `runner.js`) behaves differently by context. For example, a test skips the next line in a program, but shows true/false from the keyboard.
5. **SOLVE and ∫** evaluate the user's program through `callFn(label, x)`, which runs it as a subroutine
   with x in every stack register.

The browser runs programs in 25 ms slices (`ui/app.js`), so any key can stop them. Tests run them
synchronously (`runSync`).

## Complex numbers and matrices

- **Imaginary stack.** Each stack register has an imaginary twin (`xi`, `yi`, `zi`, `ti`, `lasti`) that
  moves with it. Outside complex mode (flag 8) these stay 0, so real-mode code can ignore them.
- **Matrix descriptors.** A stack or storage register can hold a `MatRef` (`core/matref.js`) that names
  one of the matrices A–E in `S.M`.
- **One function, three versions.** `unary(fn, { cx, mat })` and `binary(fn, { cx, mat })` pick the
  matrix version when X or Y is a descriptor, the complex version in complex mode, and otherwise `fn`.
  A function with no `mat` version gives Error 1 on a matrix.
  A function with no `cx` version acts on the real part only, as on the 15C.

## The extension keypad

`js/pad/index.js` lists the tabs, and each tab (`js/pad/stats.js`, …) lists groups of keys, each with
`{ id, label, hint, op }`. A pad key is an ordinary instruction with op `p:<tab>.<key>`:

- `padOps()` merges the keys into `OPS`, so they run like any other key and can be recorded in programs.
- In program mode a pad key shows two codes: the tab's code (Statistics = 51) and the key's number.
- To add a tab, write `js/pad/<name>.js` like `stats.js` and list it in `PADS`. Placeholder tabs have `soon` text.

Wrappers for stack conventions: `unary` (X), `binary` (Y, X), `ternary` (Z, Y, X), and `push2(a, b)`
(a to X, b to Y).

## Rules that keep it extensible

1. **Maths functions are pure.** They take and return `Decimal` values, and they throw `E(0)` when the argument is outside the domain.
   They never touch the stack or the DOM.
2. **Precision has one owner.** Read it with `getP()`. Computation already runs with 12 guard digits.
   Ask for more with `withPrec(extra, () => …)`, and round final results with `done()`, which the `unary` and `binary` wrappers call for you.
3. **The engine never touches the DOM.** It talks out through `hooks.msg`, `hooks.temp` and `hooks.copy`.
4. **One table maps keys to behaviour.** A key's labels live in `keys.js`, and its actions live in `ops.js` under `'layer:id'`.

## Adding a function (example: the Bessel function J₀ on h + 4)

1. Write `js/functions/special/bessel.js`:
   ```js
   import { D, E, withPrec } from '../../core/precision.js';
   export function besselJ0(x) { return withPrec(10, () => { /* series or asymptotic */ }); }
   ```
2. Put the label in `js/keys.js`: change `['4','4','x⇄','SF','']` to `['4','4','x⇄','SF','J₀']`.
3. Add one line to `OPS` in `js/ops.js`: `'h:4': unary(besselJ0),`. It is now programmable as well.
4. Add a test with a known value from A&S tables.

## Running out of keys

The 10×4 keyboard has about 40 h-layer slots. Later phases will need more, so two options are planned:

- **Menus.** For example, h + SIN opens a menu of special-function families on the LCD, and number keys pick a function.
- **A second keyboard panel** beside the calculator for a phase's functions, such as Bessel, elliptic or TVM.

Both of these use the same `OPS` table, with new key ids.
