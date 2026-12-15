# ECS release checks

The simulation entry point is [createGame](../src/game.ts). It creates one session per game. The browser attaches its input, presentation and platform adapters through [browserGame](../src/browserGame.ts). Both run the same [simulation step](../src/ecs/simulation.ts). Never keep a handle across a stop or use an entity ID as a save key.

## Scope of these checks

The frozen replay fixtures cover controlled routes. [Live market tests](../test/ecsLiveMarket.test.ts) also run the browser and standalone game with autonomous traffic, kitchen service, growing crops, worker deliveries and late handover. [Node checks](../test/ecsLiveNode.test.ts) repeat the crosswalk scenario without DOM fixtures. [Commerce tests](../test/ecsCommerce.test.ts) exercise the half-dollar payout, payment commitment, proximity and both transition speeds. [Encounter tests](../test/ecsActivities.test.ts) drive timed cooking, rallies, club access and casino settlement. These are targeted comparisons. They cannot establish equivalence for every possible input sequence.

## Reproduce the comparisons

Run the full Vitest suite with the locked dependencies, then the opt-in suites in separate processes. Keep each output alongside the commit ID and compare it with the corresponding file from the pre-migration base at ccb0dc8dedaea67fa635e5dfea381af7f5ef1967. Use the same Node, container and fixtures.

```sh
npm run build
npx vitest run
SIM=1 SIM_STAGE=1 SIM_MINUTES=60 SIM_OUT=/tmp/fresh.txt npx vitest run test/balance.sim.test.ts
SIM=1 SIM_STAGE=2 SIM_MINUTES=50 SIM_OUT=/tmp/pacing.txt npx vitest run test/stage2.sim.test.ts
SIM=1 SIM_STAGE=3 SIM_MINUTES=40 SIM_OUT=/tmp/cellar.txt npx vitest run test/balance.sim.test.ts
SIM=1 SIM_OUT=/tmp/capacity.txt npx vitest run test/capacity.sim.test.ts
```

- [Dependency checks](../test/ecsImports.test.ts) follow the production import graph. The guard catches direct platform references and flags new module variables and constructed singletons for review. It cannot prove absence of mutation through arbitrary aliases. Session tests also interleave live worlds and replay after teardown.
- [Live checks](../test/ecsCertification.test.ts) run normal browser traffic separately from the matched routes. At each route stop both drivers receive the same positions and mixed steps. The comparison covers all 33 [V7 fields](ecs-v7.md) and normalized player coordinates. Failure output includes the prefix of route positions and the step. Controlled routes hold new arrivals outside the comparison. The [Node](../test/ecsTraceNode.test.ts) and [browser adapter](../test/ecsTraceBrowser.test.ts) tests independently execute [one route script](../test/ecsTrace.ts) per stage using seed 1 and the same initial V7 records. The [checked trace](../test/ecsDecisions.json) records every post-tick pose and save as a SHA-256 digest, plus the ordered changes of wallet, cargo, floor and lessons. The browser adapter uses the test DOM. The separate GPU probes use Chromium. Keep the trace fixed when diagnosing differences. Inspect the first reported tick with its input prefix. The routes exercise a bar collision, fresh tutorial progress and both ladder directions. [Service checks](../test/ecsIntegration.test.ts) supply an explicit customer, seat and order. [Stage checks](../test/ecsSnapshot.test.ts) exercise purchase, handover, floor changes and restart.
- The 22 [replay expectations](../test/ecsGolden.json) retain the original movement, inventory and save observations. For the 15 crew routes we replay [historical dining inputs](../test/ecsDiningInputs.json). The reference run on `884856d` recorded the three restaurant draws for arrival timing, seat and order size. All 15 original hashes matched before removing the global `Math.random` call count from the reference records and hashing them again. This count included decorative work. The tests now check every recorded dining draw is consumed, each frame of worker state and each sampled save. The live market suite separately runs the current random streams. Preserve the V7 runner pickup exception until its separate decision. Runner stock still arriving in a pack is excluded. The porter counts incoming bags.
- On one exclusive RX 9070 XT worker, alternate five original and candidate pairs with the same seeded desktop scene and GPU readback. Warm up 600 ticks, measure 3,600, collect garbage twice. Compare medians of run p95 against +0.10 ms for workers and +1.00 ms for frames. Allow +4 MiB for the median retained heap. Check the 36,000-tick lifetime trend, context recovery and teardown separately. Compare 240 crew ticks and 279 porter ticks at 1280 × 720 and 1920 × 1080. Review captures for pickup, crossing, entry, unloading, blocked wait and return.
- [Lifecycle tests](../test/main.test.ts) cover both pagehide modes and a failing frame. A page may resume after either event. Only explicit session shutdown destroys the world. Read-only tutorial prompts require acknowledgement from the host.
- Run a shard serially on a memory-constrained worker with `--maxWorkers=1` or `FLOE_SERIAL_TESTS=1`. Merge all three coverage reports before applying the repository thresholds.

## Regression index

| Finding | Regression | Assertion |
| --- | --- | --- |
| F01 | Production tick in Node | [ecsSession](../test/ecsSession.test.ts) |
| F02 | Restart without a page reload | [ecsSession](../test/ecsSession.test.ts) |
| F03 | A view can steer the player | [ecsIntegration](../test/ecsIntegration.test.ts) |
| F04 | Transfer fails after commit | [ecsIntegration](../test/ecsIntegration.test.ts) |
| F05 | Retire can partially destroy stock | [ecsIntegration](../test/ecsIntegration.test.ts) |
| F06 | Cross-session bill | [ecsTransfers](../test/ecsTransfers.test.ts) |
| F07 | Duplicate flight | [ecsTransfers](../test/ecsTransfers.test.ts) |
| F08 | Duplicate actors | [ecsWorld](../test/ecsWorld.test.ts) |
| F09 | Closed seat | [ecsService](../test/ecsService.test.ts) |
| F10 | Invalid recipe | [ecsService](../test/ecsService.test.ts) |
| F11 | Raw destruction | [ecsTransfers](../test/ecsTransfers.test.ts) |

## Ownership and test index

Each row links the source of the operation and a focused test. The final six rows are presentation, platform and tooling boundaries.

| Area | Code | Operation | Coverage |
| --- | --- | --- | --- |
| 1. Session and clock | [session](../src/ecs/session.ts), [simulation](../src/ecs/simulation.ts) | Start, order and stop the session clock | [ecsSession](../test/ecsSession.test.ts) |
| 2. Paused play and scene holds | [simulation](../src/ecs/simulation.ts), [personal](../src/ecs/personal.ts), [activity](../src/ecs/activity.ts) | Gate ticks on offer, coin, pause and cooking state | [ecsActivities](../test/ecsActivities.test.ts), [offer](../test/offer.test.ts), [chanko](../test/chanko.test.ts) |
| 3. Time, luck and effects | [session](../src/ecs/session.ts), [fight](../src/ecs/fight.ts) | Isolate gameplay streams by session and keep rehearsals on copies. | [ecsSession](../test/ecsSession.test.ts), [balance.sim](../test/balance.sim.test.ts) |
| 4. Entry, save and cloud replacement | [snapshot](../src/ecs/snapshot.ts), [save](../src/save.ts) | Migrate, project and guard replacement callbacks | [ecsProjection](../test/ecsProjection.test.ts), [cloud](../test/cloud.test.ts), [persist](../test/persist.test.ts) |
| 5. Level and stage changes | [restore](../src/ecs/restore.ts), [personal](../src/ecs/personal.ts) | Change stage, move between floors and reopen | [ecsSnapshot](../test/ecsSnapshot.test.ts), [stage](../test/stage.test.ts) |
| 6. Location, capacity and slot order | [inventory](../src/ecs/inventory.ts) | Index a single holder and enforce capacity | [ecsTransfers](../test/ecsTransfers.test.ts) |
| 7. Flight and receipt | [inventory](../src/ecs/inventory.ts), [holder](../src/holder.ts) | Advance flights once and release pending slots | [ecsTransfers](../test/ecsTransfers.test.ts), [ecsIntegration](../test/ecsIntegration.test.ts) |
| 8. Container retirement and discard | [inventory](../src/ecs/inventory.ts) | Preflight retirement and remove outstanding claims | [ecsTransfers](../test/ecsTransfers.test.ts) |
| 9. Packs and trays | [crew](../src/ecs/crew.ts), [inventory](../src/ecs/inventory.ts) | Bind a unique pack and own ordered stock | [ecsWorld](../test/ecsWorld.test.ts) |
| 10. Cargo creation and metadata | [inventory](../src/ecs/inventory.ts), [goods](../src/goods.ts) | Create typed cargo and optional item models | [ecsTransfers](../test/ecsTransfers.test.ts), [ecsIntegration](../test/ecsIntegration.test.ts) |
| 11. Cash and bills | [progress](../src/ecs/progress.ts) | Debit and settle receipts exactly once | [ecsTransfers](../test/ecsTransfers.test.ts), [ecsIntegration](../test/ecsIntegration.test.ts) |
| 12. Scene binding and pose | [motion](../src/ecs/motion.ts), [actorView](../src/actorView.ts) | Project the authoritative pose into disposable models | [ecsIntegration](../test/ecsIntegration.test.ts) |
| 13. Player | [motion](../src/ecs/motion.ts), [market](../src/ecs/market.ts) | Integrate intent and teleport through explicit commands | [ecsSession](../test/ecsSession.test.ts), [player](../test/player.test.ts) |
| 14. Collision, pads and ground | [layout](../src/ecs/layout.ts), [motion](../src/ecs/motion.ts) | Resolve ground and collisions with the active layout | [place](../test/place.test.ts), [player](../test/player.test.ts), [ecsWorld](../test/ecsWorld.test.ts) |
| 15. Backpack attachment and reach | [crew](../src/ecs/crew.ts), [holder](../src/holder.ts) | Transfer by pack membership and position the visual attachment | [ecsIntegration](../test/ecsIntegration.test.ts) |
| 16. Market runners | [runnerEcs](../src/runnerEcs/index.ts), [market](../src/ecs/market.ts) | Hire by slot and resolve routes in hire order | [ecsCrewReplay](../test/ecsCrewReplay.test.js), [runnerEcsCore](../test/runnerEcsCore.test.ts) |
| 17. Rice porter | [farm](../src/ecs/farm.ts), [production](../src/ecs/production.ts) | Reserve, load, transport and unload rice | [ecsPorterReplay](../test/ecsPorterReplay.test.js), [rice](../test/rice.test.ts) |
| 18. Farmer and crop claims | [farm](../src/ecs/farm.ts) | Claim crops and collect the harvest | [ecsService](../test/ecsService.test.ts), [rice](../test/rice.test.ts) |
| 19. Rice plots and terraces | [farm](../src/ecs/farm.ts), [restore](../src/ecs/restore.ts) | Create plots and grow the crop | [ecsService](../test/ecsService.test.ts), [rice](../test/rice.test.ts) |
| 20. Fish school | [fishing](../src/ecs/fishing.ts) | Advance the school and pick a free fish | [ecsService](../test/ecsService.test.ts) |
| 21. Rod, catch and chopping | [fishing](../src/ecs/fishing.ts) | Hook, land and cut a fish into three portions | [ecsService](../test/ecsService.test.ts), [ecsIntegration](../test/ecsIntegration.test.ts) |
| 22. Automatic fishing gear | [fishing](../src/ecs/fishing.ts), [machines](../src/machines.ts) | Run gear cooldowns and commit catches | [harpoon](../test/harpoon.test.ts), [ecsService](../test/ecsService.test.ts) |
| 23. Market windows and kiosk | [production](../src/ecs/production.ts), [service](../src/ecs/service.ts) | Enable windows, enqueue patrons and settle the till | [ecsService](../test/ecsService.test.ts) |
| 24. Customers, drivers and passersby | [traffic](../src/ecs/traffic.ts), [service](../src/ecs/service.ts) | Run demand, passing traffic, driver collisions and departures | [ecsLiveMarket](../test/ecsLiveMarket.test.ts) |
| 25. Kitchen trays, pass and register | [service](../src/ecs/service.ts), [production](../src/ecs/production.ts) | Move actual stock to the kitchen and preserve overflow | [ecsService](../test/ecsService.test.ts), [ecsIntegration](../test/ecsIntegration.test.ts) |
| 26. Chef, cook and recipe | [service](../src/ecs/service.ts) | Check recipes before detaching ingredients | [ecsService](../test/ecsService.test.ts) |
| 27. Belt, plates and takeout boxes | [service](../src/ecs/service.ts), [production](../src/ecs/production.ts) | Assign plates and package orders | [ecsService](../test/ecsService.test.ts), [sushi](../test/sushi.test.ts) |
| 28. Seats, diners and tabs | [service](../src/ecs/service.ts) | Seat diners and release orders and bills | [ecsService](../test/ecsService.test.ts), [sushi](../test/sushi.test.ts) |
| 29. Garden, waiters and tables | [production](../src/ecs/production.ts), [service](../src/ecs/service.ts) | Assign tables, route waiters and settle meals | [ecsService](../test/ecsService.test.ts), [garden](../test/garden.test.ts) |
| 30. Player bins and tossing | [production](../src/ecs/production.ts), [inventory](../src/ecs/inventory.ts) | Commit disposal before drawing the flight | [bin](../test/bin.test.ts), [ecsActivities](../test/ecsActivities.test.ts) |
| 31. Unlocks, purchases and upgrades | [restore](../src/ecs/restore.ts), [personal](../src/ecs/personal.ts) | Validate payment, eligibility and purchase order | [ecsSnapshot](../test/ecsSnapshot.test.ts), [unlocks](../test/unlocks.test.ts) |
| 32. Ratings, reviews and seasonal time | [progress](../src/ecs/progress.ts), [restore](../src/ecs/restore.ts) | Advance seasons, record reviews and release star gates | [ecsSnapshot](../test/ecsSnapshot.test.ts), [season](../test/season.test.ts), [stars](../test/stars.test.ts) |
| 33. Home and presents | [personal](../src/ecs/personal.ts), [restore](../src/ecs/restore.ts) | Accumulate partial gift charges and award the result | [ecsSnapshot](../test/ecsSnapshot.test.ts), [presents](../test/presents.test.ts) |
| 34. Beach paddle rally | [personal](../src/ecs/personal.ts), [restore](../src/ecs/restore.ts) | Advance a rally and record the best result | [ecsSnapshot](../test/ecsSnapshot.test.ts), [beach](../test/beach.test.ts) |
| 35. Mr. Fugu and the offer | [personal](../src/ecs/personal.ts), [restore](../src/ecs/restore.ts) | Gate an offer, record its answer and release play | [ecsSnapshot](../test/ecsSnapshot.test.ts), [offer](../test/offer.test.ts) |
| 36. Tutorial and player look | [personal](../src/ecs/personal.ts), [look](../src/ecs/look.ts) | Project lessons and appearance, keeping device defaults local | [ecsProjection](../test/ecsProjection.test.ts), [tutorial](../test/tutorial.test.ts), [customize](../test/customize.test.ts) |
| 37. Casino access and seating | [casino](../src/ecs/casino.ts), [restore](../src/ecs/restore.ts) | Check arrival, eligibility, proximity and departure grace | [ecsActivities](../test/ecsActivities.test.ts), [casino](../test/casino.test.ts) |
| 38. Blackjack, roulette and slots | [casino](../src/ecs/casino.ts), [blackjack](../src/ecs/blackjack.ts), [roulette](../src/ecs/roulette.ts), [slots](../src/ecs/slots.ts) | Deal, settle pending credits and handle departure | [ecsActivities](../test/ecsActivities.test.ts), [casinoBlackjack](../test/casinoBlackjack.test.ts), [casinoRoulette](../test/casinoRoulette.test.ts), [casinoSlots](../test/casinoSlots.test.ts) |
| 39. Casino extras and records | [casino](../src/ecs/casino.ts), [progress](../src/ecs/progress.ts) | Account for loss, waiter, champagne and relief. Score reporting is external. | [casino](../test/casino.test.ts), [wallOfShame](../test/wallOfShame.test.ts) |
| 40. Cellar state, fighters and bosses | [fight](../src/ecs/fight.ts), [cellar](../src/ecs/cellar.ts) | Own one live fight, progress and outcome | [stage3](../test/stage3.test.ts), [stage3Arena](../test/stage3Arena.test.ts) |
| 41. Cellar workers and routes | [fight](../src/ecs/fight.ts), [hands](../src/ecs/hands.ts) | Route the crew and move carried ingredients | [ecsActivities](../test/ecsActivities.test.ts), [stage3](../test/stage3.test.ts) |
| 42. Racks, barrels, beds and pantry | [ingredients](../src/ecs/ingredients.ts), [fight](../src/ecs/fight.ts) | Convert stock in place and consume the recipe | [ecsActivities](../test/ecsActivities.test.ts) |
| 43. Pot, counter, stall and bowls | [bowls](../src/ecs/bowls.ts), [hands](../src/ecs/hands.ts) | Preserve serving identity and first-bowl price | [ecsActivities](../test/ecsActivities.test.ts) |
| 44. Fans, soup sales and Mama Moray | [fight](../src/ecs/fight.ts), [activity](../src/ecs/activity.ts) | Resolve fan demand, prizes and restaurant income | [stage3](../test/stage3.test.ts), [stage3Away](../test/stage3Away.test.ts) |
| 45. Cooking show, gong and bout holds | [activity](../src/ecs/activity.ts), [show](../src/ecs/show.ts) | Hold the clock and score completed steps | [ecsActivities](../test/ecsActivities.test.ts), [chanko](../test/chanko.test.ts), [stage3Gong](../test/stage3Gong.test.ts) |
| 46. Forecasts and away income | [fight](../src/ecs/fight.ts), [activity](../src/ecs/activity.ts) | Copy a rehearsal and accrue away earnings | [ecsActivities](../test/ecsActivities.test.ts), [capacity.sim](../test/capacity.sim.test.ts) |
| 47. Cellar chip piles and debt | [activity](../src/ecs/activity.ts), [loan](../src/ecs/loan.ts) | Transfer piles, service debt and reject repeat claims | [ecsActivities](../test/ecsActivities.test.ts) |
| 48. Undertow, Family, table and drinks | [activity](../src/ecs/activity.ts), [monte](../src/ecs/monte.ts) | Unlock the club, meet hosts and take timed actions | [ecsActivities](../test/ecsActivities.test.ts), [undertow](../test/undertow.test.ts), [monte](../test/monte.test.ts) |
| 49. Korki, signs and prompts | [korki](../src/korki.ts), [ui](../src/ui.ts) | Display prompts and signs from the current state | [korki](../test/korki.test.ts), [ui](../test/ui.test.ts) |
| 50. Character models and batches | [actorView](../src/actorView.ts), [characters](../src/characters.ts) | Bind replaceable rigs and batch supporting scenery | [ecsIntegration](../test/ecsIntegration.test.ts), [batch](../test/batch.test.ts) |
| 51. Sky, sea, lighting and scenery | [world](../src/world.ts), [sea](../src/sea.ts) | Render scenery and recover the canvas | [glLost](../test/glLost.test.ts) |
| 52. HUD, particles, sound and camera | [main](../src/main.ts), [ui](../src/ui.ts) | Render HUD, particles and sound from observed state | [ui](../test/ui.test.ts), [sound](../test/sound.test.ts) |
| 53. Cloud, settings, scores and reports | [save](../src/save.ts), [cloud](../src/cloud.ts) | Handle storage, reports and account boundaries outside the tick | [cloud](../test/cloud.test.ts), [report](../test/report.test.ts) |
| 54. Cooking Hazard prototype and demo tools | [hazard](../src/hazard.ts), [fuguDemo](../src/fuguDemo.ts) | Keep isolated prototypes and demo setup outside simulation imports | [hazard](../test/hazard.test.ts), [ecsImports](../test/ecsImports.test.ts) |
