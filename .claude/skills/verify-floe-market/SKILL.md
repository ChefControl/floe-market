---
name: verify-floe-market
description: Use to prove a change to Floe Market works by playing the real game as a player would (walk, fish, sell, buy, gamble, fight, save and reload) with real keys and clicks, and to take screenshots as proof. Use it once the code is written, before a PR says "how you saw it running", or when asked to verify, play through or smoke-test the game. Not for measuring speed, and not for phones (mobile-test).
---

# Verify Floe Market

Two ways to play the real game in a Chrome nobody sees:

- **The features that matter most**, by script: `npm run play`, or `npm run play -- casino` for one. GitHub runs them on
  every pull request. Each is a file in `scripts/play/features/`, and they are the map: how a player gets there, what they
  do, and what must be true afterwards. Screenshots go to `PLAY_OUT`.
- **Anything else**, by hand: `scripts/play/floe.mjs` takes one command at a time, as below. Use it for what your change
  touches that no feature plays.

```bash
F=scripts/play/floe.mjs                          # run everything from the repo's root
node $F start '?stage=1' --out <folder>           # the demo build, at stage 1
node $F walk pile
node $F wait '(now.arms.fish ?? 0) >= 4'
node $F shot carrying
node $F stop
```

It needs Google Chrome and Node 22, and nothing installed beyond `npm ci`. `CHROME=<path>` uses another Chrome.

## Before you start

- **Finish the code first.** While writing, check with the test files that matter. This is the check at the end.
- **One run at a time.** The game keeps the Mac busy. `start` refuses a second run in this login.
- **Never for speed.** An unseen Chrome's frame rate says nothing about a player's.

## Launch

| Command | The game it starts |
| --- | --- |
| `start` | Demo build: Floe Sushi, fully built |
| `start '?stage=1'` | Demo build: the fish market, with every upgrade but the last |
| `start '?upto=plot3'` | Demo build: Floe Sushi with the upgrades after `plot3` still to buy |
| `start '?stage3=on&cellar&beaten=1&full&gong'` | Demo build: the cellar, one boss beaten, all bought, standing at the gong |
| `start --saves` | The normal game as a brand-new player. The only one that saves |

It comes back once the loading screen has gone and the game's clock is going. `open '<query>'` switches state without a
restart. The demo build writes its own game each time it loads, so `reload` starts it over; with `--saves`, `reload`
carries on.

**It can't reach the owner's game.** Each run has its own port, a throwaway Chrome profile and no internet, so there is no
sign-in and no cloud save. Never point it at port 5175.

## Doctor

`node $F doctor` whenever something looks off. Every line should be `true`: our server and Chrome are up, the page is ours
and started from this folder with the packages `package.json` asks for, the game is silent, offline, going, and has logged no errors.

## Drive

| Command | What it does |
| --- | --- |
| `walk <place>` | Walks there with the arrow keys, round the furniture. `node $F` alone lists the places |
| `walk tile:<id>` | To an upgrade's square, by its id in `src/ecs/upgradePlan.ts` |
| `walk <x> <z>` | To a spot on the floor |
| `press <key>` | One press: `e`, `1`, `Escape`, `Enter` |
| `hold <key> <seconds>` or `hold <key> '<condition>'` | Holds it. Buying a tile is `hold e 'now.owned.includes("kiosk")'` |
| `click '<selector>'` or `click '<words>'` | A real click. It fails if the button is still hidden, covered or disabled after 5 seconds |
| `wait '<condition>' [seconds]` | Until it's so, at most 30 seconds of the game's clock unless you say. Never sleep for a guessed time |
| `state` | What the game holds: `now` in a condition is this |
| `words '<selector>'` | What a panel says, or null when it isn't showing |
| `look '<code>'` | Any other question to the page. Only to look: changing the game this way proves nothing |
| `shot <name>` | A screenshot of the whole screen |

A failed command says why and exits with 1.

## Evidence

- **Play it the way a player does.** The address may set the scene. After that, only keys and clicks.
- **Show the action and what came of it:** `state` before, the command, `state` after, and a `shot`.
- **Check more than the picture.** Money came in *and* the goods went out. Saved *and* still there after `reload`.
- **Look at the screenshots** with Read. A blank world passes every other check.
- Finish with `doctor`: `noErrors` covers everything since the page loaded.
- Screenshots go to `--out`, or to `floe-evidence` in the temp folder. Keep them out of git.

## Clean up

`node $F stop` closes the server and the Chrome it started, and deletes the profile. Screenshots stay. Run it after a
failed check too. It only ever closes its own two programs.

## Keeping it true

In the same pull request as the change:

- **A feature that works differently:** change its file. `npm run play` fails until you do.
- **A new feature:** add a file beside the others, and to `FEATURES` in `index.mjs`. Break the feature on purpose once and
  see the script fail. A script that can't fail proves nothing.
- **A new panel:** name it in a feature's `shows`, or in `NOT_PLAYED` with what it is. `test/play.test.ts` fails until then.

Write only what a player does and sees. Places live in the game's own files; `PLACES` in `scripts/play/player.mjs` only
names them. Wait for something to be so, never for a time, and never check what luck decides.

## Good to know

- The demo games have crews who work by themselves. Prove what *the player* did by their arms and their money.
- `now.inFlight` is cash that hasn't landed yet. `now.withCustomers` is fish that customers hold and haven't paid for: a
  reload puts it back on the counter.
- Down in the cellar the screen counts in chips and `now.money` in dollars: 1 chip is $1,000.
- `PLAY_SMALL=on` plays as GitHub does, with no graphics card. Cloud saves can't be checked: a run is always offline.
