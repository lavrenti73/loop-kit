# JavaScript package: standards

How the core standards read in JavaScript, TypeScript, React and CSS. The core leads: [code](../../docs/standards/code.md), [screens](../../docs/standards/design.md), [architecture](../../docs/standards/architecture.md). This file never weakens a core rule.

## 1. JavaScript and TypeScript

**How the house rules read**

| # | Core rule | In JavaScript and TypeScript |
| --- | --- | --- |
| JS-1 | STD-C3 | Two dots at most. Calls in a row, such as `filter(...).map(...)`, are allowed |
| JS-2 | STD-C4 | A promise returned inside `try` is awaited, so that `catch` sees its failure |
| JS-3 | STD-C5 | A single `?:` is welcome. A chain of `?:` has at most two conditions. No `?:` stands in the middle or in the condition of another one |
| JS-4 | STD-C6 | Counts `for` and `while`. `break` is allowed. Callbacks inside callbacks are judged by the reviewer in the same way |
| JS-5 | STD-C7 | Leave with `return`, `throw` or `continue` |

**What a tool can prove**

`npm run check` runs the recommended ESLint set on JavaScript today. The rules below are the target for the package's own checker, which the kit does not have yet. Until then the reviewer checks them. Three rules of JS-9 are in that set and run today: `no-unreachable`, `no-cond-assign` and `no-useless-escape`.

A tool rule named in JS-6 to JS-9 counts as a rule without a number: one line may switch it off, with the reason ([code](../../docs/standards/code.md), section 4).

- **JS-6.** Compiler, for TypeScript: strict types, unused names, missing returns, fall-through cases.
- **JS-7.** Promises: `no-floating-promises`, `no-misused-promises`, `await-thenable`, `return-await`.
- **JS-8.** Types: `switch-exhaustiveness-check`, `no-explicit-any`.
- **JS-9.** Language: `eqeqeq`, `no-else-return`, `no-unreachable`, `no-cond-assign`, `no-useless-escape`, `prefer-const`, `no-var`.
- **JS-10.** House rules: STD-C1, STD-C3, STD-C5 and STD-C6 block. STD-C2 is reported only, until all code is formatted once.

`== null` is allowed: it means "null or undefined".

**Base for what the house rules leave open:** the [Google TypeScript Style Guide](https://google.github.io/styleguide/tsguide.html) for naming, comments and language use, and the rules of [typescript-eslint](https://typescript-eslint.io/rules/).

## 2. React and CSS

For an app with a page.

**Code**

- **JS-11.** A page component has at most 100 lines, in place of the limit of STD-C1. Its helper functions follow STD-C1.
- **JS-12.** State has one owner. An effect is for something outside React. A list key is a stable id.
- **JS-13.** The [Rules of React](https://react.dev/reference/rules) hold. The rules `rules-of-hooks` and `exhaustive-deps` cover part of them.

**Look**

- **JS-14.** A colour value stands only in a `:root` block of a stylesheet. Every other rule uses `var(--name)`.
- **JS-15.** A component sets no colour, no font size and no inline style. It names classes. One exception: a position that is data, such as a bar on a time line.
- **JS-16.** Heights of controls and rows come from size values, never from a number in a rule.
- **JS-17.** A test changes one size value. Every standard control follows, and the command that is sent stays the same.

**One component for one representation**

- **JS-18.** Shared components stand in one folder. A page file outside it writes no `<table`, `<button`, `<input`, `<select` or `<textarea` of its own.
- **JS-19.** A new representation gets a new shared component. Its states are drawn in the mockup first.
- **JS-20.** A page test draws each state once: empty, loading, error and refused. Where a person may look but not change, also that state.

Useful first components: page header, button with its six kinds, field, form actions, list, tabs, alert, notification, picker, help mark.

The reviewer checks these rules until the package has a check for them. That check lists old breaches with counts that only fall.
