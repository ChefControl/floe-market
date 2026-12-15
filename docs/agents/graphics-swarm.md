# Floe Market · Parallel graphics implementation

**winter01 • Desktop only • 15 December 2026**

Use four long-lived agents in four separate Git worktrees. One coordinator integrates and tests while three specialists work in parallel. Leave the current graphics checkout available for the owner. It is outside the four.

**All visual work requires GPT-6.3 Astra with High reasoning.** The [first winter pass](#first-round-style) sets the standard for every prototype and review.

**First decision** — Can the player be followed past the flags at Floe Sushi? Start a spring outfit and a market pail in parallel. Keep them out of the first flag comparison. Accept the visibility result before repeating any restaurant furniture.

## Dispatch map

| Wave | A · Service | B · Cast | C · World |
| --- | --- | --- | --- |
| 1 | [A1 · Keep the player visible](#a1) | [B1 · Fit one spring jacket](#b1) | [C1 · Test one market pail](#c1) |
| 2 | [A2 · Prototype one sushi station](#a2) | [B2 · Fit summer and autumn](#b2) | [C2 · Complete catch to sale](#c2) |
| 3 | [A3 · Extend dinner service](#a3) | [B3 · Finish hats and staff](#b3) | [C3 · Prototype one channel](#c3) |
| 4 | [A4 · Check feedback in motion](#a4) | [B4 · Frame the arena and supporters](#b4) | [C4 · Finish farm and coastal review](#c4) |
| 5 | [A5 · Follow soup service](#a5) | [B5 · Check the finish and recovery](#b5) | [C5 · Stage the Undertow](#c5) |
| 6 | [A6 · Audit the final cast](#a6) | [B6 · Audit the final world](#b6) | [C6 · Audit the final service](#c6) |

Each column belongs to a single agent for the run. The coordinator handles G0 before wave 1 and reviews the combined result at G1 through G6. Each wave ends with an evidence check. The graphics plan defines the art direction. This runbook defines ownership and the order of execution. The JSON manifest supplies exact paths, task dependencies, tests and dispatch prompts.

**Scope** — Develop and verify a local candidate on a new integration branch. Production rollout, GitHub issues, pushes, PRs, deployment, automatic worktree removal and changes to the original branch are outside this run. The plan does not install a persistent scheduler. During an active run, the lead dispatches and resumes the same three workers.

## 1. Preserve the starting point

The planning checkout is `feature/game-graphics-look-uplift` at `ccb0dc8` plus local changes. Starting all agents at that commit would lose the winter parka, scale adjustments, dock assets and plan. Treat those local files as part of the baseline.

1. **Inspect.** From the source checkout, record the physical path, branch, current HEAD, tracked diff, staged diff and untracked paths. Compare with `observed_head` and `baseline_review_paths` in the manifest. Reconcile drift first. Leave unrelated or uncertain edits in place. Never stage, stash, reset or switch the source checkout.
2. **Create the coordinator first.** Choose one unused lowercase run ID, such as `winter01`. Check for existing paths, branches and occupied ports. Create the integration tree from the actual reviewed HEAD. Link it to the chat. From then on the lead works inside its own tree.
3. **Snapshot.** Copy the exact current bytes of the reviewed graphics paths into the integration tree, including new files and the two swarm documents. Compare paths, modes and SHA-256 hashes with the source before and after copying. Account for any deletions explicitly. Exclude credentials, ignored outputs, dependencies and scratch files. Inspect the staged diff of just the reviewed paths and make a local baseline commit S. Record the full SHA. Confirm the original files, index and HEAD are unchanged. If the source changes mid-copy, repeat the affected comparison.
4. **Measure S.** Install from the lockfile in the integration tree. Run build and tests, then record the reference views below. Separate existing failures from new failures. The historical study is context. S is the playable winter reference.
5. **Prepare G0.** The lead prepares only the minimum shared loader, exporter and review fixtures needed for the prototypes. Prove the no-pack path matches S, including the winter scale, quality modes and cold loads. Commit the verified setup as G0, or use S when no setup changes are necessary. Create A, B and C from that exact commit only after this check.

## 2. Isolate all four checkouts

Use `$HOME/.codex/worktrees/<name>/floe-market` and expand the home directory before using manifest paths. Replace `{run}` consistently throughout the manifest. Every location below is a distinct working directory. No agent is assigned to the source checkout.

| ID | Agent | Worktree name | Local branch | Demo port |
| --- | --- | --- | --- | --- |
| I | Coordinator | `floe-{run}-integrate` | `gfx/{run}/integrate` | 5180 |
| A | Service and visibility | `floe-{run}-service` | `gfx/{run}/service` | 5181 |
| B | Characters and arena | `floe-{run}-cast` | `gfx/{run}/cast` | 5182 |
| C | Market and environments | `floe-{run}-world` | `gfx/{run}/world` | 5183 |

**Creation pattern for the coordinator.** Supply the reviewed values of `RUN` and `SOURCE_SHA` before use. For each worker repeat the command from the integration tree with its slug and the verified G0 SHA. Immediately attach each new Git worktree to the chat using the available Desktop worktree attachment tool. If linking is unavailable, record its absolute path.

```sh
git worktree add -b "gfx/$RUN/integrate" "$HOME/.codex/worktrees/floe-$RUN-integrate/floe-market" "$SOURCE_SHA"
```

**Each agent checks in.** Pin all tool calls to the assigned absolute root. Inherited working directories are unsafe here. The lead checks `git worktree list --porcelain` against four replies containing agent identity, `pwd -P`, `git rev-parse --show-toplevel`, branch, HEAD, clean status and port. Require four distinct physical roots, four distinct branches and four matching base SHAs. Stop a mismatched agent before it writes. Allocate a fresh branch and worktree to any replacement agent. Never let a replacement inherit a live checkout.

**Private resources.** Run `npm ci` separately in each checkout. Keep dependencies, browser profile, Vite cache, Blender scratch, coverage and build output private. Use a distinct `work/{run}/<slug>/` inside each worktree for untracked evidence and temporary files. Stage only explicit production paths. Record legitimate scratch in the run log. Treat unexpected untracked files as drift. Use a unique unused port if a suggested port is busy and record the change. Preserve the original sessions on 5175 and 5177.

```sh
VITE_FUGU_DEMO=1 npm run dev -- --mode demo --host 127.0.0.1 --port "$PORT" --strictPort
```

Use only the isolated demo. Confirm the chosen port, demo panel and disposable save before staging progress. Mobile helper scripts assume port 5177. Point a private test setup at the assigned port, or use the assigned demo URL directly. Never use the signed-in save for a test.

**What Git still shares.** Linked worktrees share refs, configuration and stash storage. Only the lead creates branches or worktrees and performs cross-branch integration. Workers commit locally to their own branches. Avoid shared configuration changes, stashes, force updates, destructive resets and branch cleanup. A Git worktree separates files but does not sandbox processes. If the runtime cannot constrain writes, enforce ownership by dispatch, inspection and rejection before integration.

## 3. Assign one writer per file

The manifest lists permitted writes, including proposed new files. Read any relevant source in your own checkout. Edit only the subset required by your current assignment. The lead owns every integration decision. No one edits an unassigned file without an explicit, logged change to the allocation. Review tasks allow only private evidence and logs.

### I · Coordinator

Own the common base, asset loading, integration, independent visual checks and release decision.

`src/boot.ts` `src/dockModels.ts` `src/visualPacks.ts` `src/main.ts` `src/render.ts` `src/graphics.ts` `src/batch.ts` `src/levelCull.ts` `src/stage.ts` `src/cellar.ts` `src/palette.ts` `src/season.ts` `src/ui.ts` `src/uiKit.ts` `src/uiKit.css` `scripts/export-pack.py` `scripts/graphics-review.mjs` `test/visualPacks.test.ts` `test/graphics.test.ts` `test/eyecandy.test.ts` `docs/graphics.md` `docs/graphics-plan.md`

### A · Service and visibility

Own the flag crossing, conveyor, kitchen, interaction cues and soup presentation.

`src/ads.ts` `src/propsAds.ts` `src/flagVisibility.ts` `src/hall.ts` `src/propsKitchen.ts` `src/propsHall.ts` `src/restaurant.ts` `src/garden.ts` `src/items.ts` `src/decals.ts` `src/bubble.ts` `src/pop.ts` `src/spotlight.ts` `src/ringKitchen.ts` `src/chanko.ts` `src/bowlLine.ts` `src/serviceArt.ts` `test/flagVisibility.test.ts` `test/serviceArt.test.ts` `test/sushi.test.ts` `test/garden.test.ts` `test/chanko.test.ts` `art/service.blend` `src/models/service.glb` `art/soup.blend` `src/models/soup.glb`

### B · Characters and arena

Own the shared body, outfits, uniforms, poses, arena and instanced supporters.

`src/characters.ts` `src/wardrobe.ts` `src/customize.ts` `src/holder.ts` `src/runner.ts` `src/looks.ts` `src/poses.ts` `src/castArt.ts` `src/dohyo.ts` `src/swarm.ts` `src/cellarLooks.ts` `src/epicFx.ts` `src/finishRig.ts` `src/rikishi.ts` `test/castArt.test.ts` `test/people.test.ts` `test/customize.test.ts` `test/looks.test.ts` `test/stage3Arena.test.ts` `test/cellarLooks.test.ts` `art/wardrobe.blend` `src/models/wardrobe.glb` `art/arena.blend` `src/models/arena.glb`

### C · Market and environments

Own work surfaces, equipment, coast, seasonal terrain, farm, band and club setting.

`src/props.ts` `src/propsMachines.ts` `src/propsWorld.ts` `src/stations.ts` `src/counters.ts` `src/fishModel.ts` `src/fishing.ts` `src/world.ts` `src/sea.ts` `src/farm.ts` `src/propsFarm.ts` `src/propsSpring.ts` `src/shed.ts` `src/beachEdge.ts` `src/casinoSalon.ts` `src/clubArt.ts` `src/band.ts` `src/clubFog.ts` `src/crowd.ts` `src/regulars.ts` `src/worldArt.ts` `test/worldArt.test.ts` `test/season.test.ts` `test/spring.test.ts` `test/shed.test.ts` `test/crowd.test.ts` `test/undertow.test.ts` `art/market.blend` `src/models/market.glb` `art/farm.blend` `src/models/farm.glb` `art/club.blend` `src/models/club.glb`

### Shared code and asset agreements

- **Common files.** Submit a request to the lead with the consumer, required interface, example input and output, affected test and fallback. The lead makes the smallest shared change and issues a new verified base if work depends on it. A owns stool and plate geometry in `propsKitchen.ts` and `items.ts`. B owns joint placement and stack attachment. C owns the head bucket in `propsMachines.ts` and its position in `stations.ts`. Only the lead changes camera hooks or room attachment in `cellar.ts`.
- **Separate Blender exports.** The existing `scripts/export-dock.py` hardcodes `src/models/dock.glb`. Preserve the original dock pair and exporter. For new packs the lead supplies a parameterised exporter with a validated source and destination per owner. Refuse a path outside the assigned pack. Reopen each .blend in Blender 5.2, export to private scratch, check pivots, named slots, bounds, indexed normals and byte size, then commit source and matching GLB together. Never hand-merge binary files. Regenerate from the accepted source.
- **Load safely.** Define optional named pack access before consumers import it. The lead wires only available assets into the build and tests the production URLs. Keep winter parts independent. Handle missing or malformed packs individually with working procedural fallbacks. Keep Potato free of GLB fetches and preserve the Low appearance. Measure Low startup bytes and High switching before adding another eager load. Use separate loading for costly later rooms if justified.
- **Visual invariants.** Keep Three.js, the existing palette, seasonal timing, game RNG, collision, progression, save format, input, order logic, stack spacing and renderer quality rules. Preserve the distinctive working miniature and compare at the playing camera. Review the design reference when available. Its external book was inaccessible in the original study. Use existing game tokens and flag any new design decision for review.

## 4. Run the queue

### Required model

Use **GPT-6.3 Astra · High** for A, B and C and every subagent creating, adjusting or reviewing visuals, models, shading, animation or UI. This covers later waves, revisions, replacements and any delegated coordinator review. Apply the exact spawn parameters in the manifest on every new launch.

```json
{"model":"gpt-6.3-astra","reasoning_effort":"high","fork_turns":"none"}
```

Send a self-contained brief because the worker starts without the parent conversation. Include its absolute checkout, branch, SHA, port, assignment, write limits, reference paths, style criteria and test commands. Log the actual launch arguments and returned agent ID. Reuse only agents with a matching launch record. If unavailable or mismatched, hold the affected work and report it. Never substitute a different model or effort. Continue independent nonvisual checks.

### First-round style

Open the two images in the assigned checkout before editing or reviewing. Verify their hashes against the manifest at G0. Preserve the originals through all six waves. Inspect `art/dock.blend` for proportions, paint slots and bevels.

1. [Winter cast at playing distance](../images/winter-cast.jpg) sets the scale. Keep the rounded, compact silhouettes, simple faces, soft hood trim and clear mitten contact. The player, workers and NPCs sharing the hooded parka stand at the same 90% scale. Keep seated drivers fitted to the sled.
2. [Winter dock materials](../images/winter-materials.jpg) shows softened edges, painted colours, fine cedar grain and small highlights. It predates the size adjustment. Use it for surfaces only. Carry these qualities into each room while keeping the hall warm, the coast cool and the club dark.

**Before each merge** compare the original winter reference, the unchanged target scene and the candidate at normal zoom. Match the last two for light, load and camera. Attach standard and wide desktop frames plus a motion clip for moving work. State what stayed consistent in silhouette, relative scale, colour, material detail and readability. Return drift for revision even when tests pass. Compare each combined wave with the same originals to catch gradual changes.

**Coordinator loop**

1. Load the manifest and create a private run ledger in the integration tree. Record run ID, base SHA, live agent IDs, branch tips, worktrees, reservations, observed tests and evidence. A new run starts with all tasks queued. One writer updates the ledger. The manifest describes the plan and stays unchanged.
2. At each verified base, select one assignment per available worker. All prerequisites must have an accepted outcome and the prior gate must have passed. Use the same three worker identities throughout. Dispatch together. The coordinator keeps the fourth slot. No nested agents.
3. Checkpoint on every dispatch, handoff, review and integration. While workers design or test, prepare the next fixtures, inspect finished changes and review evidence. Pause competing builds, Blender exports and captures during performance measurements. Workers can continue light work outside timed runs.
4. Review each handoff independently. Accept a tested implementation or a documented decision to keep the existing appearance when the original plan permits it. Send failing work back to its owner. Use the exact failing view and expected correction. A worker waiting on a dependency may collect references and investigate a later scene in its own worktree without editing later work.
5. Close the wave only when all three outcomes and the combined checks pass. Record the accepted integration SHA as the next gate. Workers fast-forward their own clean branches to that SHA before starting the next wave. On the last wave, return a local release report.

**States** — queued → assigned → submitted → verified → integrated. Evidence-only reviews end at verified. A failed check goes to revision. A missing permission, unavailable device or unresolved design decision is recorded as blocked against the specific task. Keep other independent tasks moving.

**Failure and resumption** — After two failed revisions on the same defect, isolate the smallest reproducible example. Prefer the previously accepted visual if it still satisfies the brief. Otherwise report the affected dependency and continue independent work. On interruption, read the ledger, compare each checkout and tip against the last recorded state, and reuse accepted evidence only for the same build and scene. Reconnect an existing worker or assign a replacement its own new worktree based on the last verified SHA. Preserve any stranded work until recovered.

### Worker instructions

Verify the dispatch against your checkout. Read the named section of `docs/graphics-plan.md`, the relevant part of `docs/graphics.md` and the source in your checkout. Capture before editing. Change one visual idea at a time. Run the task tests and check rendered play. Verify the staged paths against your exact allowance. Commit only your own changes and send the handoff. Wait for the coordinator before advancing.

```text
Dispatch   <run> <task ID> <agent> <absolute checkout> <branch> <full base SHA> <port>
Profile    <agent ID and spawn record> <winter reference paths and hashes>
Style      <comparison to first pass> <matched before and after> <discrepancies>
Read       <plan section> <manifest task> <write allowance>
Return     <base and tip SHAs> <changed paths> <source and GLB hashes if relevant>
Evidence   <absolute paths to paired clips, stills and timings> <settings and device>
Checks     <commands and results> <limitations> <shared requests>
Outcome    <keep change | keep original with evidence | revise | blocked>
```

## 5. Assignment cards

### Wave 1 · Prove the three ideas

#### A1

**Keep the player visible** · One walk past the conveyor

Repeat the eight hall walks. Hide only the cloth in a diagnostic run. If that restores visibility, test a local High fade on the foreground cloth using projected player and stack bounds. Preserve the shared atlas, batch and Low material. Send any camera hook request to the lead.

**Done when** — All eight clips keep the player, stack and plates legible in both directions. No flicker, lingering fade, dimmed neighbours or new Auto drop. If cloth is innocent, identify the real obstruction and test one reversible fix. Leave the camera framing intact.

**Primary files** — `src/ads.ts` `src/propsAds.ts` `src/flagVisibility.ts`

**Run** `npx --no-install vitest run test/graphics.test.ts test/eyecandy.test.ts test/sushi.test.ts`

#### B1

**Fit one spring jacket** · One cast across four seasons

Fit one jacket, cuff and cap to the existing pivots. Compare headwear and a bare head against the approved winter silhouette with a runner and customer beside the player.

**Done when** — Walk, turn, breathe and unload. Verify both builds, hair, face accessories, feet and mitten contact. Standing wearers of the shared hooded parka stay at 90%. Seated drivers still fit. Other outfits retain their own sizing.

**Primary files** — `src/characters.ts` `src/holder.ts` `src/wardrobe.ts` `src/castArt.ts`

**Run** `npx --no-install vitest run test/people.test.ts test/customize.test.ts test/looks.test.ts`

#### C1

**Test one market pail** · Follow the catch to the till

Compare the existing High headBucket with a rolled rim, enamel and readable handle at the same location. Check the 0.78 m cutting surface and sharpen contact shadows only where needed.

**Done when** — The handle reads from the gameplay camera, no item floats and the first arrow stays clear. Retain the current pail if the new detail disappears at normal zoom. Keep Low intact.

**Primary files** — `src/stations.ts` `src/propsMachines.ts` `src/props.ts`

**Run** `npx --no-install vitest run test/stage.test.ts test/graphics.test.ts test/eyecandy.test.ts`

> **G1** — The lead reviews the flag crossing first, then spring proportions, then the pail. A result can be keep, revise or retain the original with evidence.

### Wave 2 · Build the busiest scenes

#### A2

**Prototype one sushi station** · Keep the oval easy to read

Trial one existing-height stool, serving section and plate rim. Use a matte top and restrained lacquer. Track a chef handoff, both belt bends and a diner at dusk.

**Done when** — Repeat the crossing and check a nearly expired order with a passing full stack. Keep belt timing, seats and plate pooling intact. If the first trial fails, change one material at a time.

**Primary files** — `src/propsKitchen.ts` `src/restaurant.ts` `src/items.ts`

**Run** `npx --no-install vitest run test/sushi.test.ts test/underBelt.test.ts test/pooled.test.ts`

#### B2

**Fit summer and autumn** · One cast across four seasons

Extend the accepted spring rig to sleeves, shorts, shades, knit cap and scarf. Compare each in a separate commit. Never bake the animated stack into the figure.

**Done when** — Check wrists, knees, saved custom faces, handoff and autumn flag crossing. Preserve item spacing and capacity. Reload a saved outfit after a seasonal change.

**Primary files** — `src/characters.ts` `src/customize.ts` `src/wardrobe.ts` `src/castArt.ts`

**Run** `npx --no-install vitest run test/people.test.ts test/customize.test.ts test/season.test.ts test/persist.test.ts`

#### C2

**Complete catch to sale** · Follow the catch to the till

Inspect the fishing pad, post caps, rope, bench, tray, cash and price board on fresh and upgraded docks. Improve visible weak points only. Check both walk-up and sled counters and the boat route.

**Done when** — Track a swim, 0.60 s flip, 0.26 s landing, three cuts, one, half and full loads, then a sale. Check both carriers. Keep item slots, footprints, upgrade effects and swim wakes intact.

**Primary files** — `src/props.ts` `src/propsWorld.ts` `src/stations.ts` `src/counters.ts` `src/fishModel.ts` `src/fishing.ts` `src/world.ts` `src/sea.ts`

**Run** `npx --no-install vitest run test/stage.test.ts test/harpoon.test.ts test/player.test.ts test/pooled.test.ts`

> **G2** — The lead checks the combined wardrobe, carried stack, station and sale. Only an accepted station can be repeated.

### Wave 3 · Expand the approved designs

#### A3

**Extend dinner service** · Keep the oval easy to read

Repeat accepted station details with shared geometry. Cover kitchen, ledge, takeout, garden tables and order contrast. Coordinate toque contact with B through a reference image.

**Done when** — Follow the full delivery in a rush, rerun eight walks, read every plate, menu tag and patience ring. If the pilot retained existing furniture, carry that result forward.

**Primary files** — `src/propsKitchen.ts` `src/propsHall.ts` `src/garden.ts` `src/restaurant.ts` `src/hall.ts`

**Run** `npx --no-install vitest run test/sushi.test.ts test/garden.test.ts test/underBelt.test.ts test/stage2.sim.test.ts`

#### B3

**Finish hats and staff** · One cast across four seasons

Fit bobble, ear muffs and trapper variants. Refine chef, server and farm clothing. Give A the hat attachment dimensions for propsKitchen. Keep seasonal pieces swappable.

**Done when** — Verify four transitions, farmer tools, chef hat growth, training bands and saved looks in a line-up of workers, customers and player. Recheck the 90% shared winter scale.

**Primary files** — `src/characters.ts` `src/runner.ts` `src/looks.ts` `src/wardrobe.ts`

**Run** `npx --no-install vitest run test/people.test.ts test/looks.test.ts test/customize.test.ts test/season.test.ts`

#### C3

**Prototype one channel** · Keep the hillside recognisable

Compare one spring channel and the winter equivalent from the mint pool to the first field. Try a rounded lip, wet edge and lantern. Preserve flow, the source and every path.

**Done when** — The direction of flow and walkable bank stay clear in both views. Confirm the rice delivery still reaches the correct location and a season blend leaves no floating stone.

**Primary files** — `src/propsSpring.ts` `src/propsFarm.ts` `src/farm.ts`

**Run** `npx --no-install vitest run test/rice.test.ts test/spring.test.ts test/season.test.ts`

> **G3** — The lead checks role identity through a full service and watches every season boundary. Record the finished hall as the comparison for later work.

### Wave 4 · Check the whole scene

#### A4

**Check feedback in motion** · What players should see change

Review action circles, purchase squares, hold progress, order rings, stack handoffs, specials and 0.45 s purchase pops. Fix only documented visibility defects. Report shared HTML and token requests to the lead.

**Done when** — Use keyboard and mouse, reduced motion, full queues, all four UI skins and a first tutorial. Cover the money display and identify the upgrade. Check controls never cover primary targets.

**Primary files** — `src/decals.ts` `src/bubble.ts` `src/pop.ts` `src/spotlight.ts`

**Run** `npx --no-install vitest run test/ui.test.ts test/uiKit.test.ts test/tutorial.test.ts test/looks.test.ts`

#### B4

**Frame the arena and supporters** · The crowd shows the score

Compare an empty ring, gong and largest rush. Refine the boundary and fan silhouettes. Preserve instancing, team colours and all upgrade levels. Request shared cellar geometry from the lead.

**Done when** — Follow one bowl to its supporter and confirm the score strip agrees. Verify fighter visibility through the rush. Retain crowd batch counts unless measured gains justify a change.

**Primary files** — `src/cellarLooks.ts` `src/swarm.ts` `src/dohyo.ts`

**Run** `npx --no-install vitest run test/stage3Arena.test.ts test/stage3Graphics.test.ts test/cellarLooks.test.ts test/stage3Gong.test.ts`

#### C4

**Finish farm and coastal review** · Keep the hillside recognisable

Repeat the accepted channel where useful. Review wheel, shed, sacks, quay, yacht salon and beach. Capture secondary locations first. Defer work without a visible defect and record why.

**Done when** — Check rice delivery, boat arrival, a salon game and a rally. Film all four six-second season blends and check snow, moss, crops, pier, pads and foliage at normal zoom.

**Primary files** — `src/propsSpring.ts` `src/propsFarm.ts` `src/farm.ts` `src/shed.ts` `src/world.ts` `src/beachEdge.ts` `src/casinoSalon.ts`

**Run** `npx --no-install vitest run test/spring.test.ts test/shed.test.ts test/rice.test.ts test/beach.test.ts test/casino.test.ts test/season.test.ts`

> **G4** — The lead checks that cues still work in daytime and evening, then profiles the ring and checks the farm route. The ring review precedes the two cellar rooms.

### Wave 5 · Complete the cellar

#### A5

**Follow soup service** · The crowd shows the score

Keep the stew matte and input cues readable at the pot. Track an ingredient, seasoning, foam and heat through cooking into the bowl line. Leave timing, scoring and recipes intact.

**Done when** — In the close camera the pour line and targets stay visible. Match bowl handoff to the fan change in B’s integrated review. No new opacity sorting issues.

**Primary files** — `src/chanko.ts` `src/ringKitchen.ts` `src/bowlLine.ts`

**Run** `npx --no-install vitest run test/chanko.test.ts test/stage3.test.ts test/stage3Graphics.test.ts`

#### B5

**Check the finish and recovery** · The crowd shows the score

Review a low-angle finish, impact frame, special effects and return to the stands. Adjust only effects that hide a fighter. Verify the crowd remains batched and score feedback stays legible.

**Done when** — Show a standard and special finish with reduced motion on and off. Check the hidden level and away earnings on return. Escalate culling changes to the lead.

**Primary files** — `src/dohyo.ts` `src/epicFx.ts` `src/finishRig.ts` `src/swarm.ts`

**Run** `npx --no-install vitest run test/finish.test.ts test/finishers.test.ts test/stage3Away.test.ts test/stage3Graphics.test.ts`

#### C5

**Stage the Undertow** · The crowd shows the score

Check entrance, door, booths and bar. Keep Velvet in pink against burgundy with small highlights separating the instruments. Preserve seating, interactions and band timing. Send room attachment requests to the lead.

**Done when** — Watch a complete phrase, visit the bar and return through the hatch. Show that the singer remains the focus and the ring and club lights stay local.

**Primary files** — `src/band.ts` `src/regulars.ts` `src/crowd.ts` `src/clubFog.ts` `src/clubArt.ts`

**Run** `npx --no-install vitest run test/undertow.test.ts test/singer.test.ts test/crowd.test.ts test/cellarFrame.test.ts`

> **G5** — The lead reviews cooking, the fight finish and the club separately, then tests both hatch directions and the combined cost.

### Wave 6 · Verify the candidate

#### A6

**Audit the final cast** · One cast across four seasons

Independently review B’s four seasons, winter scale and wardrobe saves on the combined build. Include handoffs during the eight hall walks.

**Done when** — Report every combination checked, the worst frame for each problem and an exact route to reproduce it. Return findings to B and the lead.

**Review only.** Keep the candidate unchanged.

**Run** `npx --no-install vitest run test/people.test.ts test/customize.test.ts test/looks.test.ts test/season.test.ts`

#### B6

**Audit the final world** · Keep the hillside recognisable

Independently review C’s catch-to-sale route, secondary locations, season boundaries and club. Include one wide desktop farming run.

**Done when** — Deliver paired footage and a list of any floating geometry, hidden targets or lighting leaks. Return findings to C and the lead.

**Review only.** Keep the candidate unchanged.

**Run** `npx --no-install vitest run test/stage.test.ts test/rice.test.ts test/shed.test.ts test/undertow.test.ts`

#### C6

**Audit the final service** · Keep the oval easy to read

Independently review A’s eight crossings, orders, purchase feedback and soup service. Check autumn and winter with keyboard and mouse.

**Done when** — Report each crossing individually with the exact obstruction or pass. Include one cooking close-up and a purchase. Return findings to A and the lead.

**Review only.** Keep the candidate unchanged.

**Run** `npx --no-install vitest run test/sushi.test.ts test/ui.test.ts test/chanko.test.ts test/graphics.test.ts`

> **G6** — All three workers inspect the same unchanged candidate. The lead runs the release checks alone and records remaining owner decisions.

## 6. Integrate without mixing work

1. **Validate each submission.** Require the assigned base to be an ancestor of the submitted tip. Inspect the full range, including intermediate commits, deletions, both sides of renames and binary assets. Use `git diff --no-renames --name-only "$BASE" "$TIP"` and `git diff --check "$BASE" "$TIP"`. Reject foreign merges, unexpected paths, generated build output, unrelated changes or missing asset sources. Review source and rendered evidence separately. Verify a clean production tree at handoff.
2. **Integrate by exact SHA.** The coordinator merges only into its own branch. Use one local `git merge --no-ff --no-commit "$TIP"` at a time from a clean state. Inspect the staged result, run typecheck and focused tests, then commit the merge. Record the pre-merge and post-merge SHAs. Skip a merge for an evidence-only outcome. Integrate A1 first and recheck that walk alone, then B1 and C1. In later waves integrate the smallest independent change first.
3. **Restore a passing state.** On a pending merge failure, the lead aborts only that merge after confirming the pre-merge tree was clean. Return the issue to its owner. For a committed regression, isolate the offending change and use a new corrective commit or a reviewed revert in the integration tree. Retain history and rerun affected checks. Never mark a feature complete just because it was reverted. Keep dependent tasks blocked until a valid disposition.
4. **Validate the combination.** Run `npm run typecheck`, `npm run build`, all affected suites and the same scene on the combined tree. Rerun shared crossings whenever proportions, flags or service surfaces change. Check for a new Auto drop. Record the gate SHA and evidence. Before another wave each worker verifies a clean production tree and runs `git merge --ff-only "$GATE_SHA"` in its own directory. If that fails, stop that checkout and reconcile its history with the lead.
5. **Freeze the candidate.** G5 fixes one exact SHA for the three independent G6 reviews. Reopen any failed task with its original owner on that base, merge the correction and reissue a new candidate. Revalidate the changed scenes and all release checks on the final SHA.

## 7. Evidence and acceptance

Keep paired evidence under `work/{run}/<slug>/<task>/<sha>/<scene>/` inside each checkout. Record the seed or save fixture, camera, season, load, viewport, graphics choice and actual quality, device, browser, route and elapsed simulation time. Workers send absolute paths. The lead copies accepted evidence into its own report and verifies the hashes. Never time two builds concurrently.

| Check | Evidence required |
| --- | --- |
| S and G0 | Fresh tutorial and upgraded market, busy hall, winter lineup, spring terrace, ring rush and club. Include one missing-GLB boot. Compare G0 with S for setup drift. |
| Hall visibility | At the normal camera, walk through the red gate past the near middle stools, turn toward the kitchen and return. Pair desktop 1280 × 720 and wide desktop 1920 × 1080, autumn and winter, empty hands and full stack. Save eight before and eight after clips with entry, overlap and exit stills. Repeat a Low crossing and Auto rush. |
| Locations | Follow the original graphics plan’s scene checklist. Capture matched High and Low views on standard and wide desktop, winter and summer where applicable. Include all four seasonal transitions, a purchase, the hatch in both directions and a busy fight. |
| Quality and state | Check cold and switched High and Low, fresh Potato with no GLB request and its 30 fps cap, Auto fallback, saved outfits and identical seeded game outcomes with packs loaded, absent, slow and invalid. Inspect live frames because stub tests cannot see obstructions. |
| Performance | Let customers build for 20 seconds. Collect three 30-second trials per version on an idle machine at normal speed and 4× CPU slowdown. Report median and slowest trace, p90/p95/p99 frame times, draw calls, shadow-inclusive triangles, startup and transfer size. Recheck the documented 60 fps desktop slowdown reference. |
| Final checks | Run `npm run build` and `npm test` on the integrated SHA. Keep existing coverage thresholds. Check all worker tests and compare failures with S. Document any unavailable review, asset provenance and repository pre-merge checks. |

**Desktop review.** Check keyboard and mouse at 1280 × 720 and 1920 × 1080. Preserve existing input support. Record browser, renderer and CPU load with timings.

**Final handoff.** Report the integration branch and SHA, all four checkout paths, accepted changes and deliberate deferrals by task, paired views, metrics against S, test results, known risks, outstanding approvals and a per-merge rollback list. Use **ready for owner review**, **desktop measurement pending** or **blocked** according to the evidence. Leave the candidate local and preserve the original checkout.

## 8. Launch brief

Use this instruction only when execution is requested. The coordinator fills the run ID, verified commits and checkout assignments at launch.

> Run the local graphics plan under docs/agents/graphics-swarm.md. You are the coordinator (I). Keep the original checkout untouched, verify G0, assign A, B and C their own linked worktrees and issue one task per worker at a time. Preserve the integration record and advance through G6 by evidence. Stop at a local candidate, recording all unresolved reviews. Never publish or deploy. For every visual or modelling subagent, including A, B, C and all reviewers and replacements, explicitly use GPT-6.3 Astra with High reasoning. Apply visual_policy.spawn, with no fallback. Supply a complete standalone dispatch, both winter references and the task. Record the selected configuration and verify the visual comparison before every merge.

**Worker brief**

> Work only in the assigned worktree, on your assigned branch and task. Verify your checkout against the dispatch before editing. Read the matching section of docs/graphics-plan.md and the worker instructions in docs/agents/graphics-swarm.md. Treat the JSON allowlist as an upper bound. Test the result and send the handoff fields to the lead. Stop before the next task. This assignment requires GPT-6.3 Astra with High reasoning. Inspect both winter images from visual_policy.references and the relevant dock source first. Return a comparison against the first winter pass and your matched baseline. Flag missing references or dispatch mismatches before editing.

**References** — [Graphics plan](../graphics-plan.md) · [Graphics implementation](../graphics.md) · [Task manifest](graphics-swarm.json)
