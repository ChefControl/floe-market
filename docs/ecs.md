# Floe Market simulation

Each game owns one Koota world. Both [browserGame](../src/browserGame.ts) and [createGame](../src/game.ts) bind [simulate](../src/ecs/simulation.ts) to that world. A browser page owns one set of scene bindings. Node callers can run independent games concurrently and release each slot with `game.stop()`. The [vendored handle layout](../src/vendor/koota/README.md) supports up to 64 concurrent worlds per module instance. Factory is a development tool and has no runtime role.

## Running without a scene

```ts
import { createGame } from './src/game';

const game = createGame({ seed: 1, reducedMotion: false });
try {
  game.intent({ x: 1, z: 0 });
  for (let frame = 0; frame < 60; frame++) game.tick(1 / 60);
} finally {
  game.stop();
}
```

Replay the same initial V7 data, seed, motion setting, commands, acknowledgements and time steps. Sessions isolate the random streams for layout, fish, demand and games of chance. Browser boot supplies a fresh seed. V7 is a save format, so loading a save alone cannot reproduce every previous draw. The accelerated balance harness explicitly skips surface work. A game without a renderer still runs surface gameplay by default.

## Ownership

- src/ecs/simulation.ts runs the ordered tick, including the cooking show, pause, offer, coin, level and balance-simulation exceptions. The browser clamps elapsed time to 0 through 0.05 seconds. Zero is a valid step.
- src/ecs/motion.ts owns numeric poses and steering. src/actorView.ts exposes live coordinates to existing Vector3 callers and detaches a superseded view. Hires and packs survive restaurant opening.
- src/runnerEcs and src/ecs/farm.ts implement different worker rules. Runner handles are indexed by hire slot. Only previously landed stock can move. Planning rice never locks it against the porter.
- src/ecs/inventory.ts owns cargo, location, launch and landing. Stack indices use gameplay order. The receiver counts a moving item immediately. A new item launched by a landing callback advances in the same pass. Each identity advances at most once per pass. Stock at handover and already committed fillets can temporarily exceed the ordinary pile limit, as in the original game. New pickups remain blocked. Each handover bill keeps its own collection time. A full till folds new proceeds into its top landed bill. When all bills are inbound, another bill flies in at the original base duration. These outcomes do not depend on a rendered frame.
- src/ecs/service.ts owns the kitchen, preparation, dining, seat claims, counter orders and their save projections. src/ecs/dining.ts dispatches chefs and diners from simulation state. src/ecs/traffic.ts owns orders and passing drivers, including contact with the player. Scene objects never enter the stock or order traits.
- src/ecs/progress.ts owns payments. Cash earned in transit contributes to saved money. src/fight.ts exposes only the live cellar. Its synchronous rehearsals use copies and restore their private execution context in a finally block. src/ecs/bowls.ts preserves identity across live transfers and projects plain booleans for forecasts and V7. Player handoff still prices the first bowl and removes the last. A separate price trait retains this V7 behavior without rewriting ingredients.
- src/ecs/commerce.ts checks eligibility and applies installments in whole dollars. A half-dollar remainder stays in the wallet. Once an unlock commits, a failed notification cannot refund the purchase. src/ecs/stageTransition.ts uses the session motion setting for milestone timing.
- src/ecs/restoreWorld.ts rebuilds V7 state in catalogue order. A cloud response must still match the local progress and account that started the read before it can replace a save.
- Static environment art and effects remain presentation objects. Tables, paths, audio and model bindings live outside the serialized simulation. Production browser modules still use live adapters where a call mixes rules and presentation. The Node suite can exercise simulation operations without installing Three.js views or DOM fixtures.

## Authoring

Add one JSON file per definition under src/ecs/prefabs and import it into actorDefinitions in src/ecs/crew.ts. The browser and Node load that same list. The actor and pack group uses prefab-v1.schema.json. The catalog checks references and required roles during Vite build and before play. A variant can specify a supported role, a registered appearance, a capacity and initial timing. The system owns legal initial activities and commitments. Add a new behavior in the owning system before exposing it to content. No content script runs on spawn.

## Verification

Run the following from the game checkout with the lockfile dependencies installed.

- `npm run build` checks TypeScript, content and distribution licenses.
- `npx vitest run test/ecsWorld.test.ts` covers renderer-free session, stock, recipe, payment and cellar behavior.
- `npx vitest run test/ecsIntegration.test.ts test/ecs*Replay.test.js` checks handover, replacement views, forecast isolation and 22 frozen observations in test/ecsGolden.json.
- `npx vitest run test/ecsLiveMarket.test.ts test/ecsLiveNode.test.ts test/ecsCommerce.test.ts` compares live traffic, farm, restaurant and payment behavior and exercises the Node entry without browser fixtures.
- `npx vitest run --maxWorkers=1 --testTimeout=60000` runs the desktop regression suite. The emulator-only rules suite uses a separate command.

V7 continues counting landed runner goods by kind. Mid-pickup saves can restore two of three fish or fifteen of sixteen rice bags. The porter counts inbound stock as before. Fixing these historical cases would change game economics and needs its own compatibility decision.
