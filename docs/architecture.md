# Architecture

MP-15 is a static site: plain HTML, CSS and JavaScript modules, with no build step.
The browser loads `index.html` → `js/main.js` → `js/ui/app.js`, and everything else is imported from there.

## Layers

```
 index.html, css/          what you see
 js/ui/                    DOM: keyboard, LCD, panel, input         (browser only)
 js/keys.js                key layout and labels                    (data)
 js/ops.js                 what each key does, per shift layer      (the table you extend)
 js/core/dispatch.js       press(id): shifts, prefixes, errors
 js/core/stack.js          RPN stack, number entry, unary/binary wrappers
 js/core/state.js          machine state, persistence, hooks to the UI
 js/core/precision.js      Decimal, working precision, done(), withPrec()
 js/functions/…            pure maths on Decimal values
```

Everything below `js/ui/` runs without a browser. The tests in `tests/` drive the calculator with
`keys('2 enter 3 add')` and check the result.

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
3. Add one line to `OPS` in `js/ops.js`: `'h:4': unary(besselJ0),`
4. Add a test with a known value from A&S tables.

## Running out of keys

The 10×4 keyboard has about 40 h-layer slots. Later phases will need more, so two options are planned:

- **Menus.** For example, h + SIN opens a menu of special-function families on the LCD, and number keys pick a function.
- **A second keyboard panel** beside the calculator for a phase's functions, such as Bessel, elliptic or TVM.

Both of these use the same `OPS` table, with new key ids.
