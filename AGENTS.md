# Rules for agents working on Floe Market

For every agent (Claude Code, Codex and others). Also read [CLAUDE.md](CLAUDE.md): the issue tracker, the legal checks and the design system, and [TASTE.md](TASTE.md): how the owner wants code to look.

Before you finish, run `npm run fix` (tidies the layout of source, tests and scripts), then `npm run check` (types and lint, a few seconds). The check must pass.

## Computers and the Steam Deck, not phones

The game is for computers and the Steam Deck. **Phones aren't supported** (the owner's decision, 25 December 2026): don't design, test or measure for them, and don't hold a change back for them. The phone code that's already there stays as it is, but nothing new needs it. Touch still counts, because the Deck has a touch screen.

## The art stays private

This repo is public. Models, Blender files, the art guide, the graphics plan and the object list live in the private repo `ChefControl/floe-market-art`. Never commit any of them here, or put them in a public issue or pull request. `npm run art` copies the models the game loads into `public/models/`, which Git ignores. Without them the game still builds and runs, with nothing where they'd be. On GitHub only `deploy.yml`'s `build` job gets them. Files a workflow uploads here are public too, so never upload a build that has the models in it.

## Checked automatically

`npm run lint` runs Oxlint (`.oxlintrc.json`, with our own rules in `scripts/lintRules.mjs`). Every finding fails the check locally and in CI.

- A file is at most 700 lines, a function at most 20 statements (tests aside), with at most 4 levels of nesting.
- Everything in [TASTE.md](TASTE.md) that's marked as checked.
- No circular imports, and no `any` or `@ts-ignore`.
- Every promise is awaited or its failure handled. A `switch` covers every case.
- `??`, not `||`, for a missing value, so a real 0 or empty string counts. Throw only `Error`s, and keep the `cause` when you throw a new one.
- No exported `let`: export a function that reads or changes it.
- Nothing new every frame: no `new Vector3()`, `V()` or `.clone()` inside a function named `upd…`, `update`, `tick`, `animate` or `frame`. Make it once outside and reuse it.
- A material with its own `onBeforeCompile` also sets `customProgramCacheKey`.
- Only `src/firebase.ts` imports Firebase.
- No focused or skipped tests, and no test without an assertion.
- Simulation code (`src/ecs`, `src/runnerEcs`, once they exist) never loads three.js, a view or the browser, and never calls `Math.random` or reads the clock. `import type` is fine.

Fix the cause. Don't switch a rule off in a comment or change the Oxlint settings or rules to get past a check. Ask the owner before changing a rule.

## Where a file goes

- **Rules** go in `src/ecs`. What draws goes in `src`.
- **One thing, several files:** the main file sits in `src`, and its parts in a folder of the same name: `src/icons.ts` and `src/icons/food.ts`, `src/sea.ts` and `src/sea/tile.ts`. Inside the folder a name doesn't repeat the folder's. A third file with the same first word means it's time for a folder.
- **`src/dock/`** has its main file in `src/marketGround.ts`.
- **A model** made in Blender is named in the list of its folder, in `src/models/lists`.
- **Tests** go straight in `test`, and tests of rules in `test/ecs`.

Older files that don't follow this yet, such as `src/casinoSalon.ts`, move when nobody else is working on them.

## Checked in review

1. **Rules and visuals stay apart.** Put new game rules (prices, timing, odds, who does what) in modules that don't import three.js. Views read the game's state and ask for changes. They don't change it themselves.
2. **One place changes each fact.** A price, formula or piece of state has one home. Import it, never copy it.
3. **One job per function, and per system.** Describe it in one sentence without "and". Systems are called in one visible order. Split a growing function instead of adding a branch to it.
4. **Content is data.** A new worker, upgrade or boss is an entry in a table. If the table can't say it, extend the table for every entry, not for one name.
5. **Clean up and stay light.** Dispose of geometries, materials and textures you are done with. Reuse arrays and objects in per-frame code that the linter can't see, such as helpers an update function calls.
6. **Libraries are never edited**, in `node_modules` or as a copy. Wrap them.
7. **Build the game, not an engine.** Use what three.js already has. Add a general layer only when two real features need it now.

## Procedures

### Every new or changed feature

The play check (`scripts/play`) is the game's feature map: what each feature is, and a script that plays it as a player would. It only stays true if each feature brings its own part along, in the same PR.

1. **Test the rules** in `test/ecs`, as you build.
2. **Update the map.** New feature: copy `scripts/play/template.mjs` to `scripts/play/features/<name>.mjs` and fill in every line. Changed feature: change its file. A small one can join the file of the feature it belongs to. New panel: name it in `shows`, or in `scripts/play/notPlayed.mjs`.
3. **Evaluate it.** Run `npm run play -- <name>` and see it pass. Plant a fault in the game, see it fail for that reason, put the game back, and write the fault under `broken`.
4. **Evaluate the skill.** Read `.claude/skills/verify-floe-market/SKILL.md` against what you just did. If a command, a place or a tip in it is wrong or missing, fix it there.
5. **Before the PR,** run `npm run play` once, all of it, and look at the screenshots. New features also get `/legals-update` ([CLAUDE.md](CLAUDE.md)).

Skip 2 to 4 only when a player can't see or do anything new, and say so in the PR.

**Several agents at once:** each writes only its own feature's file. Files are found by themselves, so there is no list to share. Only one can play at a time on a computer: if a run is refused, wait for the other to end, and never stop a run you didn't start.

## Every PR says

1. What the player will notice.
2. Which rule above it bends, and why. "None" is a fine answer.
3. Whether any rule or number now lives in two places.
4. How you saw it running: `npm run play` plays the main features. For anything drawn, include the frame rate before and after.
