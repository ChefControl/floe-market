# Persistence at the session boundary

The V7 writer is ecs/snapshot.ts. Supply a timestamp after a complete step. The result is plain data. Both the device adapter (save.ts) and createGame({snapshot}) read through migrate. Rebuild in catalogue order before filling stores. Only the browser handles local defaults, stale tabs, backup, cloud selection and view registration. Numeric sessions have no device preferences. Guard callbacks using session.guard and stop the old session when replacing a game.

| Fields | Live source and reconstruction |
| --- | --- |
| v, savedAt | Version 7 and caller time in epoch milliseconds. Migration rejects non-record roots. |
| money, best | Wallet including pending credits. Restore the balance and high-water mark once. |
| tiles, mods, reviews | Unlock entities in purchase catalogue order, upgrade levels and rolling review history. Apply completed tiles silently, then prices and rating gates. |
| pile, back, backRice | Market stock, chopping yield, landed runner fish, player stock upstairs. Cap at the destination capacity. |
| c1, c1c, c2, c2c | Open counters with customer-held orders and bill values. Redirect closed sled stock and cash on load. |
| fish, rice, plates, cash | Kitchen stock, in-progress inputs, ready meals including waiter loads and unpaid checks. Restore the belt first. Excess meals become inputs. |
| boxes, tcash, field | Takeout stock, kiosk cash and harvested bags including porter stock and landed runner loads. |
| season, seasonT | SeasonState index and elapsed whole seconds. Restore in the selected season. |
| fugu, presents, presentPaid | Personal offer answer and gift ledger. Partial gift payment is bounded below the next price. |
| level, hands | Level and seven carried kinds downstairs. Restore to fresh player cargo, then position on the selected floor without stowing twice. |
| ring, till | Cellar fight projection through fightFrom and resetFight. Till holds upstairs money. A null till selects the legacy chip migration. |
| look, learnt, matkot | Personal appearance, known lesson IDs in catalogue order and session beach record. |

## Verification

ecsSnapshot checks the exact 33 keys, transitions, payments, inventory, corruption and restart. ecsProjection compares all fields after a browser save and a new numeric session at the original timestamp in stages 1, 2 and 3. It also checks the authored catalogue. Existing storage and cloud tests exercise the browser boundary.

The V7 projection intentionally omits runner cargo still in flight into the backpack. The separate v7-runner-pickup decision remains paused. Active views, directions, entities, customer queues, held keys, random streams and UI timers are transient. Loading reconstructs playable state and does not promise tick-exact continuation of those details.
