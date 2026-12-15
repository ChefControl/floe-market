// The demo build of Mr. Fugu's offer (VITE_FUGU_DEMO=1): Floe Sushi fully built, so he knocks at once, and the arrow
// points the way. Or, with ?cellar in the address, down in his cellar (stage 3) with chips to spend, to try fight
// night (&chips=N for N chips, not 2,000; &beaten=N with N of the bosses beaten already, and what they open open: from
// 2, Mr. Fugu with his matchbook for the out-of-order stall in Mama Moray's restroom, or with &south already through
// it; &pot to start at the pot, for its cooking game; &gong on the gong's pad; &full with all of the cellar bought, the
// Grand Hall's stands and every hand, line and level, for the biggest crowd: beaten=4&full is Fukure's rush, for timing
// the graphics; &stuck as report 22 left a player, by the salt barrels with an armful of rice, the ledge, the pot and
// the bowl counter all full). Or ?stage=1 for a stage 1 market instead (the 🛠 panel's buttons, demo.ts, open these), or
// ?upto=ID for Floe Sushi built up to the upgrade ID, the rest still to buy (upto=chef: the third chef's tile on offer).
// Any of them with &shame puts ten made-up players' worst bets on the casino's wall of shame (the demo never goes
// online for the real one).
// Nothing is kept, so every visit starts over, the tutorial included.
import { forgetHold } from './casinoKit';
import { GONG_PAD, machinePad, MAX_MACHINES, POT_PAD } from './cellarPlan';
import { currentFight, LEDGE_CAP } from './fight';
import { player } from './player';
import { REGISTER } from './restaurant';
import { deviceStore, load } from './save';
import { forgetLessons } from './tutorial';
import { tiles } from './unlocks';
import { FY } from './util';
import { fakeWall } from './wallOfShame';

export const DEMO = import.meta.env.VITE_FUGU_DEMO === '1';

/** A cellar with all of it bought (&full): every hand, six of each machine upgraded, the slide, the Grand Hall's stands. */
const FULL = (beaten: number) => ({
  beaten, tier: 3, slide: true, fast: true, mama: beaten >= 2, hall: beaten >= 5, resto: 3, pantry: { rice: LEDGE_CAP, fish: LEDGE_CAP, mush: LEDGE_CAP },
  hires: { washer: true, salter: true, picker: true, attendant: true, cook: true },
  lines: { rice: { n: MAX_MACHINES, up: 1 }, fish: { n: MAX_MACHINES, up: 1 }, mush: { n: MAX_MACHINES, up: 1 } },
  den: { book: beaten >= 2, way: beaten >= 2, door: beaten >= 2, met: { eddie: beaten >= 2, harry: beaten >= 2, tommy: beaten >= 2 } },
});

/** Ten made-up worst bets for the wall of shame (&shame), the worst first, a few days apart. */
const SHAMED = ['Dana Levi', 'Sam Okafor', 'Yuki Tanaka', 'Noa Ben-David', 'Chris P.', 'Avery Quinn', 'Mo Haddad', 'Lior',
  'Rin Sato', 'Jordan Blake'].map((name, i) => ({
  uid: `demo${i}`, name, lost: Math.round(9_900_000 / (1 + i * i * 0.6)), game: (['roulette', 'blackjack', 'slots'] as const)[i % 3],
  ...(i % 3 === 0 ? { on: ['black', 'red'][i % 2] } : {}), broke: i % 4 === 0, at: Date.now() - i * 3 * 86_400_000,
}));

/** A market game for the 🛠 panel (demo.ts): stage 1 built (Floe Sushi to come), or stages 1 and 2 with none of the
 *  ring's tiles (they wait for Mr. Fugu's offer). */
/** Report 22's cellar (&stuck): the first boss beaten, two racks and two barrels, the washer and the picker, and the
 *  ledge's rice, the pot (too full for a batch) and the bowl counter all full. */
const STUCK = {
  beaten: 1, sparred: true, lines: { rice: { n: 2 }, fish: { n: 2 }, mush: { n: 1 } }, hires: { washer: true, picker: true },
  pantry: { rice: LEDGE_CAP, fish: 15, mush: LEDGE_CAP }, pot: Array<boolean>(31).fill(false), counter: Array<boolean>(40).fill(false),
};

export function marketSave(stage: 1 | 2) {
  const done = (time: { id: string; stage: number }) => (stage === 2 ? time.stage < 3 && time.id !== 'dohyo' : time.stage === 1 && time.id !== 'sushi');
  return JSON.stringify({
    v: 7, savedAt: Date.now(), money: stage === 2 ? 3_000_000 : 9_000, best: 3_000_000,
    tiles: tiles.map(tile => ({ id: tile.id, paid: done(tile) ? tile.cost : 0, done: done(tile), open: true })),
    mods: stage === 2 ? { fillets: 6, marketing: 8, training: 8, specials: 8, promo: 8, crew: 8 } : { fillets: 4, marketing: 5, crew: 3 },
    reviews: Array(20).fill(5), pile: 20, back: 0, backRice: 0, c1: 5, c1c: 0, c2: 4, c2c: 0, fish: 8, rice: 8, plates: 6,
    cash: 0, boxes: 2, tcash: 0, field: 6, season: 0, seasonT: 30, presents: 2, presentPaid: 0,
    learnt: ['fish', 'pick', 'sell', 'cash', 'buy', 'shop', 'harpoon', 'stars'],
  });
}

export function startDemo() {
  // (and the tutorial's lessons from a visit before, which the device keeps apart from the save, and Undo's HOLD tag)
  forgetLessons(); forgetHold();
  const uRLSearchParams = new URLSearchParams(location.search), cellar = uRLSearchParams.has('cellar');
  if (uRLSearchParams.has('shame')) fakeWall(SHAMED);
  // (?stage=1: a stage 1 market instead, from the 🛠 panel)
  if (!cellar && uRLSearchParams.get('stage') === '1') { deviceStore.write(marketSave(1)); load(); return; }
  // (&chips=0 is broke, as coming down from the buy-in leaves you)
  const character = uRLSearchParams.get('chips'), chips = Math.max(0, character !== null && character !== '' && Number.isFinite(Number(character)) ? Number(character) : 2_000), beaten = Math.max(0, Math.floor(Number(uRLSearchParams.get('beaten')) || 0));
  const south = uRLSearchParams.has('south'), full = cellar && uRLSearchParams.has('full'), stuck = cellar && uRLSearchParams.has('stuck');
  // (?upto=ID: Floe Sushi's upgrades after ID still to buy)
  const sushi: string[] = tiles.filter(tile => tile.stage === 2).map(tile => tile.id), upto = cellar ? -1 : sushi.indexOf(uRLSearchParams.get('upto') ?? '');
  const toBuy = (time: { id: string; stage: number }) => upto >= 0 && time.stage === 2 && sushi.indexOf(time.id) > upto;
  deviceStore.write(JSON.stringify({
    v: 4, savedAt: Date.now(), money: cellar ? chips * 1_000 : 999_900,
    // (stages 1 and 2 built; the ring's own tiles, its $1M buy-in included, wait for his offer)
    tiles: tiles.filter(tile => (tile.stage < 3 && tile.id !== 'dohyo' && !toBuy(tile)) || (cellar && tile.id === 'dohyo') || (full && tile.stage === 3 && !tile.gold))
      .map(tile => ({ id: tile.id, paid: tile.cost, done: true, open: true })),
    mods: { fillets: 6, marketing: 8, training: 8, specials: 8, promo: 8, crew: 8, ...(full ? { bowls: 8, street: 8, cellarcrew: 8 } : {}) },
    reviews: Array(20).fill(5), pile: 20, back: 0, backRice: 0, c1: 0, c1c: 0, c2: 0, c2c: 0,
    fish: 12, rice: 12, plates: 8, cash: 240, boxes: 3, tcash: 0, field: 10, season: 3, seasonT: 60, fugu: cellar ? 2 : 0, till: 0,
    ...(cellar ? { level: 1 } : {}),
    ...(stuck ? { hands: { rrice: 99 } } : {}),
    // (the grow room open with its first bed, as beating the first boss leaves it; or, just come down, the doors shut
    // till the first soup's out and the practice fight still to come)
    ...(cellar ? { v: 6, ring: full ? FULL(beaten) : stuck ? STUCK : beaten ? { beaten, lines: { mush: { n: 1 } }, den: { book: south, way: south } } : { practice: true, quiet: true } } : {}),
  }));
  load();
  if (!cellar) player.g.position.set(REGISTER.x - 1.6, FY, REGISTER.z - 1.4);
  // (with a full ledge, so the show can be played again and again)
  // (on the gong's pad, to ring the next boss in)
  else if (stuck) player.g.position.set(machinePad('fish', 0, 2).x, player.g.position.y, machinePad('fish', 0, 2).z);
  else if (uRLSearchParams.has('gong')) player.g.position.set(GONG_PAD.x, player.g.position.y, GONG_PAD.z);
  else if (uRLSearchParams.has('pot')) { player.g.position.set(POT_PAD.x, player.g.position.y, POT_PAD.z); currentFight().pantry = { rice: LEDGE_CAP, fish: LEDGE_CAP, mush: LEDGE_CAP }; }
}
