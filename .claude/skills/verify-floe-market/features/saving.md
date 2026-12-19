# Saving

The game saves itself every few seconds, and opens again just as it was left.

## Sub-features

- `autosave`: what's saved on the device catches up with the game.
- `reopen`: after a reload, money, goods and cash on the counter are as they were.
- `restart`: erasing everything takes two separate taps.

## How a player gets there

It happens by itself. Restart is in the settings, under the gear.

## Driving it

Start: `node $F start --saves`, and earn something first with [Fishing and selling](fishing-and-selling.md).

- **Autosave.** `walk 0 2`, away from the cash, then
  `wait 'JSON.parse(localStorage.getItem("floe-market-v1")).money === now.money' 10`.
- **Reopen.** Note `state`, then `reload` and `state` again. `money`, `stores` and `tills` match,
  but for slices in customers' hands (see Gotchas). `shot after-reload`.
- **Restart.** `click '#gear'`, `click '#restart'`. `words '#restartText'` says "Tap again to erase progress", and nothing
  is gone yet.

## Gotchas

- The demo build never saves what's played. Only `--saves` proves anything here.
- The player comes back at the starting spot, not where they stood. That's how it works.
- A customer still waiting for the rest of their order hasn't paid, so a reload puts the slices they hold back on the
  counter. `now.withCustomers` counts them. Compare the counter and those slices together.
- Customers go on buying while you look, so a slice sold between two looks isn't a fault either.
- Cloud saves can't be checked here: a run is always offline.
