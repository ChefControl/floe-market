# Rules for agents working on Floe Market

For every agent (Claude Code, Codex and others). Also read [CLAUDE.md](CLAUDE.md): the issue tracker, the legal checks and the design system, and [TASTE.md](TASTE.md): how the owner wants code to look.

Before you finish, run `npm run fix` (tidies the layout of new files), then `npm run check` (types and lint, a few seconds). The check must pass.

## Checked automatically

`npm run lint` runs Oxlint (`.oxlintrc.json`, with our own rules in `scripts/lintRules.mjs`) and compares the result with `lint-baseline.json`, the problems the code already had. Old ones don't block you. A new one fails, here and in CI.

- A file is at most 700 lines, a function at most 20 statements (tests aside), with at most 4 levels of nesting.
- Everything in [TASTE.md](TASTE.md) that's marked as checked.
- No new circular imports, and no `any` or `@ts-ignore`.
- Every promise is awaited or its failure handled. A `switch` covers every case.
- `??`, not `||`, for a missing value, so a real 0 or empty string counts. Throw only `Error`s, and keep the `cause` when you throw a new one.
- No new exported `let`: export a function that reads or changes it.
- Nothing new every frame: no `new Vector3()`, `V()` or `.clone()` inside a function named `upd…`, `update`, `tick`, `animate` or `frame`. Make it once outside and reuse it.
- A material with its own `onBeforeCompile` also sets `customProgramCacheKey`.
- Only `src/firebase.ts` imports Firebase.
- No focused or skipped tests, and no test without an assertion.
- Simulation code (`src/ecs`, `src/runnerEcs`, once they exist) never loads three.js, a view or the browser, and never calls `Math.random` or reads the clock. `import type` is fine.

Fix the cause. Don't switch a rule off in a comment, change the `.oxlintrc` files or the rules in `scripts/`, raise a number in `lint-baseline.json`, or add a file to `layout-later.json`: ask the owner. When you fix old problems, run `npm run lint -- --update` and commit the smaller baseline. If you move or rename a file, its old problems count as new: say so in the PR.

## Checked in review

1. **Rules and visuals stay apart.** Put new game rules (prices, timing, odds, who does what) in modules that don't import three.js. Views read the game's state and ask for changes. They don't change it themselves.
2. **One place changes each fact.** A price, formula or piece of state has one home. Import it, never copy it.
3. **One job per function, and per system.** Describe it in one sentence without "and". Systems are called in one visible order. Split a growing function instead of adding a branch to it.
4. **Content is data.** A new worker, upgrade or boss is an entry in a table. If the table can't say it, extend the table for every entry, not for one name.
5. **Clean up and stay light.** Dispose of geometries, materials and textures you are done with. Reuse arrays and objects in per-frame code that the linter can't see, such as helpers an update function calls.
6. **Libraries are never edited**, in `node_modules` or as a copy. Wrap them.
7. **Build the game, not an engine.** Use what three.js already has. Add a general layer only when two real features need it now.

## Every PR says

1. What the player will notice.
2. Which rule above it bends, and why. "None" is a fine answer.
3. Whether any rule or number now lives in two places.
4. How you saw it running. For anything drawn, include the frame rate before and after.
