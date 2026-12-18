# The sushi kitchen

In Floe Sushi the player brings fish and rice to the kitchen line, the chefs make plates, diners pay at the register, and
the money buys the next upgrade.

## Sub-features

- `fish-in`, `rice-in`: fish and rice go from the player's arms to the kitchen's tray and pot.
- `register`: the diners' money waits there to be collected.
- `buy-tile`: holding E on an upgrade's square pays for it.
- `shop`: the upgrade square opens the list of levels.

## How a player gets there

By opening Floe Sushi from the gold square at the end of stage 1.

## Driving it

Start: `node $F start '?upto=plot3'`. The takeout kiosk is still for sale.

- **Fish.** `walk pile`, `wait '(now.arms.fish ?? 0) >= 4'`, `walk fish-tray`, `wait '!now.arms.fish'`.
- **Rice.** `walk rice-stack`, `wait '(now.arms.rice ?? 0) >= 2'`, `walk rice-pot`, `wait '!now.arms.rice'`.
- **Register.** Note `now.money`, `walk register`, then wait for it to go up. `now.tills.register` falls.
- **Buy.** `walk tile:kiosk`, `hold e 'now.owned.includes("kiosk")'`. `now.money` is $500,000 lower. `shot kiosk-bought`.
- **Shop.** `walk sushi-square`. `now.showing` has `shop`, and `words '#shop'` lists the levels.

## Gotchas

- The crew also fills the tray and the pot, so watch the player's arms, not the tray.
- The player holds nothing at the pile while it's empty, as it can be for the first seconds. Wait for it.
- The demo starts with $9,999,000, so wait for an upgrade to be owned, not for an amount.
