# The casino

On the riverboat the player steps onto a game's pad, chooses to play, sets a stake, and wins or loses real market money.

## Sub-features

- `ask`: stepping on a pad asks first. Only Play sits them down.
- `slots`: pull, and three symbols say what it pays.
- `roulette`: pick a colour and a stake, then spin.
- `leave`: walking off leaves the table.

## How a player gets there

Along the quay, up the gangway and the stairs to the salon, once they have the boat's ticket and the game's pass.

## Driving it

Start: `node $F start '?stage=1'`. It has the ticket and every pass, and $9,000.

- **Ask.** `walk slots`. `now.showing` has `slotsAsk`, not `slots`. `click Play` swaps them.
- **Slots.** `words '#pull'` gives the stake. `click '#pull'` takes it at once. Then
  `wait '!document.querySelector("#pull").disabled'` and `words '#slotsMsg'` says what came up.
- **Roulette.** `walk roulette`, `click Play`, `click '[data-bet=red]'`, `click '#roulette [data-stake="2"]'`. `words '#spin'`
  gives the stake and the colour. `click '#spin'`, then
  `wait 'document.querySelector("#history").textContent.trim()'` and `words '#rouletteMsg'`.
- **Proof.** Work the money out: before, less the stake, plus what the message says it paid. It must equal `now.money`.
  `shot roulette-result`.

## Gotchas

- A $25 chip is already down, so one more $100 chip makes $125.
- Luck is new on every visit. Check the sum, never a particular result.
- Walking away from one game closes it, so the next `walk` needs no Escape.
