# Floe Market simulation

Each game uses one Koota world. The browser assembles a game when it loads the game modules. A restart or cloud replacement reloads that module graph. Independent simulations can call startSession and stop directly. The session initializes the clock, stock transit, stage, upgrades, wallet, farm, kitchen and cellar with fresh records. Browser input, Three.js, saves and effects remain adapters. The game has no dependency on Factory at runtime.

## Ownership

- src/game.ts retains the ordered tick, including the cooking show, pause, offer, coin, level and balance-simulation exceptions. The browser clamps elapsed time to 0 through 0.05 seconds. Zero is a valid step.
- src/ecs/motion.ts owns numeric poses and steering. src/actorView.ts exposes live coordinates to existing Vector3 callers and detaches a superseded view. Hires and packs survive restaurant opening.
- src/runnerEcs and src/ecs/farm.ts implement different worker rules. Runner handles are indexed by hire slot. Only previously landed stock can move. Planning rice never locks it against the porter.
- src/ecs/inventory.ts owns cargo, location, launch and landing. Stack indices use gameplay order. The receiver counts a moving item immediately. New launches are excluded from the current flight pass. Stock at handover and already committed fillets can temporarily exceed the ordinary pile limit, as in the original game. New pickups remain blocked. Each handover bill keeps its own collection time. A full till folds new proceeds into its top landed bill. When all bills are inbound, another bill flies in at the original base duration. These outcomes do not depend on a rendered frame.
- src/ecs/service.ts owns the kitchen, preparation, dining, seat claims, counter orders and their save projections. The restaurant keeps ordered view lists for route and service dispatch. Scene objects never enter the stock or order traits.
- src/ecs/progress.ts owns payments. Cash earned in transit contributes to saved money. src/fight.ts exposes only the live cellar. Its synchronous rehearsals use copies and restore their private execution context in a finally block. src/ecs/bowls.ts preserves identity across live transfers and projects plain booleans for forecasts and V7. Player handoff still prices the first bowl and removes the last. A separate price trait retains this V7 behavior without rewriting ingredients.
- Static environment art and effects remain presentation objects. Tables, paths, audio and model bindings live outside the serialized simulation. Production browser modules still use live adapters where a call mixes rules and presentation. The Node suite can exercise simulation operations without installing Three.js views or DOM fixtures.

## Authoring

Use one file per definition under src/ecs/prefabs. The actor and pack group uses prefab-v1.schema.json. The catalog checks references and required roles during Vite build and before play. A variant can specify a supported role, a registered appearance, a capacity and initial timing. The system owns legal initial activities and commitments. Add a new behavior in the owning system before exposing it to content. No content script runs on spawn.

## Verification

Run the following from the game checkout with the lockfile dependencies installed.

- `npm run build` checks TypeScript, content and distribution licenses.
- `npx vitest run test/ecsWorld.test.ts` covers renderer-free session, stock, recipe, payment and cellar behavior.
- `npx vitest run test/ecsIntegration.test.ts test/ecs*Replay.test.js` checks handover, replacement views, forecast isolation and 22 frozen observations in test/ecsGolden.json.
- `npx vitest run --maxWorkers=1 --testTimeout=60000` runs the desktop regression suite. The emulator-only rules suite uses a separate command.

V7 continues counting landed runner goods by kind. Mid-pickup saves can restore two of three fish or fifteen of sixteen rice bags. The porter counts inbound stock as before. Fixing these historical cases would change game economics and needs its own compatibility decision.
