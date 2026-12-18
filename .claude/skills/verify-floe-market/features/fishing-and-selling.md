# Fishing and selling

A new player hooks fish, carries the slices to the counter, and picks up the cash customers leave.

## Sub-features

- `lesson`: a card says what to do next.
- `fish`: standing on the fishing pad fills the pile.
- `carry`: standing by the pile fills their arms, six at first.
- `sell`: standing at the counter's pad empties their arms onto it, and customers buy at $4 a slice.
- `cash`: walking over the cash pays it in.

## How a player gets there

It's where a new game starts. The gold arrow points to each place in turn.

## Driving it

Start: `node $F start --saves`. A new game has no crew, so everything that happens is the player's doing.

- **Lesson.** `words '#coach'` says "Stand here to fish".
- **Fish.** `walk fishing`, then `wait 'now.stores.pile >= 6' 90`.
- **Carry.** `walk pile`, then `wait '(now.arms.fish ?? 0) >= 4'`.
- **Sell.** `walk counter`, then `wait '!now.arms.fish'`. `now.stores.counter` has gone up. `wait 'now.tills.counter >= 8' 60`.
- **Cash.** `walk counter-cash`, then `wait 'now.money > 0 && !now.inFlight'`. `now.tills.counter` is back to 0.
- **Proof.** `shot first-sale`: the money at the top left matches `now.money`.

## Gotchas

- In `?stage=1` a runner, a harpoon and a net do the work, so a fuller pile there proves nothing about the player.
- Cash flies to the player: `now.inFlight` is what hasn't landed yet.
