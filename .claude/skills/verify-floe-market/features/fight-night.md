# Fight night

Down in the cellar the player rings the gong, a boss walks in with his crowd, the fans fed on the player's soup cheer, and
a win beats the boss.

## Sub-features

- `card`: the gong's card shows the next boss, his numbers and the player's chances.
- `ring`: Ring the gong calls him in.
- `fight`: the two sides pull on the bar at the top.
- `result`: a win counts him beaten and pays his prize.

## How a player gets there

Through the hatch in the dock, after buying into the ring, then to the bell pad in front of the ring.

## Driving it

Start: `node $F start '?stage3=on&cellar&beaten=1&full&gong'`. The next boss is Yokobashiri.

- **Card.** `walk gong`. `words '#gong'` names him, with "Your chances" and "Ring the gong". `shot gong-card`.
- **Ring.** `click '#gongGo'`, then `wait 'now.fight.rush' 40`.
- **Fight.** `wait 'now.fight.phase === "fight"' 90`, then `shot fight`: both wrestlers in the ring and the bar above.
- **Result.** `wait '!now.fight.rush' 60`. `now.fight.beaten` is 2, and `now.money` is $250,000 higher (his 250 chips).

## Gotchas

- `full` hires the whole crew, who cook and serve by themselves. It proves the fight, not the player's cooking.
- `now.fight.win` is already settled when the fight starts. Go by `beaten` once `rush` is gone.
- The screen counts in chips and `now.money` in dollars: 1 chip is $1,000.
- The button says "Wait for the ring to clear" from the moment he's called until it's over. That's right.
