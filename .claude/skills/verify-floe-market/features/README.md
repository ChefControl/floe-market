# Floe Market feature map

How a player reaches each feature, how to drive it, and what proves it works. Every command here has been run.

| Feature | Start it with |
| --- | --- |
| [Fishing and selling](fishing-and-selling.md) | `start --saves` |
| [The sushi kitchen](sushi-kitchen.md) | `start '?upto=plot3'` |
| [The casino](casino.md) | `start '?stage=1'` |
| [Fight night](fight-night.md) | `start '?stage3=on&cellar&beaten=1&full&gong'` |
| [Saving](saving.md) | `start --saves` |

**Not mapped yet:** blackjack, the cooking show at the pot, Mr. Fugu's offer and the way down, the Undertow, the beach, her
house, presents, seasons, the player's look, settings, reports, and everything by touch.

## Rules of the map

- `F` is `scripts/play/floe.mjs`. Start each recipe from the state it names.
- A step that can't be done is a failure to report, with the command and what it said. Don't prove it another way.
- Crews work by themselves in the demo games. Prove what *the player* did by their arms and their money.

## What each file holds

A title and a line on what the player sees, then four headings: `Sub-features`, `How a player gets there`,
`Driving it`, `Gotchas`. Only what a player does and what can be seen. How the code works stays out.
