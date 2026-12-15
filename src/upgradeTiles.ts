// Purchasable upgrades: pay-in tiles and what they build. Stage 1 has the fish market's upgrades, then the gold tile
// that opens Floe Sushi (stage 2), which has upgrades of its own; then, once Mr. Fugu's offer is taken, the gold tile
// at his hatch that buys into the ring under the dock (stage 3). Down there they're priced in Fugu Chips 🐡 (still the
// same wallet): another machine for a line (up to six, each dearer), the big machine upgrades, the hires and the
// venue's tiers, all sold at the cookware shop as a tree whose bands open boss by boss (the practice fight opens the two
// hires, then each boss the next band), some needing another bought first; and once all five are beaten, the gold tile in
// Mr. Fugu's office: buying him out.



import { CY } from './cellar';

import { decal, drawTile, type Decal } from './decals';

import { BOSSES, BUYOUT, CHIP, FAST_BEAT, FAST_COST, FAST_SLIDE, currentFight, HALL_COST, HALL_SHARE, HIRES, type Ing, MACH, MACH_COST, MAMA_BEAT, MAMA_COST, practiceDue, RESTO_SHARE, SLIDE, SLIDE_BEAT, SLIDE_COST, TIER_BEAT, TIER_COST, TIERS, UPS } from './fight';


import { KORKI } from './korki';

import { casinoBoat, GAMES, HATCH_AT, stage, TERRACES, type StageN } from './layout';


import { offer } from './offerState';
import { pointAt } from './pointers';

import { rating } from './rating';





import { chime } from './sfx';


import { staging } from './stageView';
import { showStage, toast, type TipContent } from './ui';
import { chips, FY, price } from './util';
import { MAX_MACHINES, type MenuRoom, ROOM_MENUS } from './cellarPlan';


export type UnlockId =
  | 'pack' | 'turret' | 'roulette' | 'runner' | 'boots' | 'sled' | 'runner2' | 'net' | 'runner3' | 'sushi'
  | 'paddy' | 'seats' | 'chef' | 'farmer' | 'porter' | 'plot2' | 'tables' | 'chef3' | 'tables2' | 'plot3' | 'kiosk'
  | 'premium' | 'korki' | 'blackjack' | 'slots'
  | 'dohyo' | 'rack' | 'barrel' | 'bed' | 'washer' | 'salter' | 'picker' | 'cook' | 'attendant' | 'steam' | 'smoke' | 'shelves'
  | 'slide' | 'fastslide' | 'mama' | 'hall' | 'tier1' | 'tier2' | 'tier3' | 'buyout';
interface Unlock {
  id: UnlockId;
  cost: number;
  x: number;
  z: number;
  icon: string;
  /** A drawing of its own for the tile, in place of the icon's (icons.ts); the icon stays for the page. */
  art?: string;
  name: string;
  desc: string;
  stage: StageN;
  /** Rating needed before the tile takes money. */
  stars?: number;
  /** Offered only once this is bought (the terraces' upgrades need the first terrace). */
  needs?: UnlockId;
  /** On offer all through its stage, outside the two-at-a-time queue (and not counted toward the stage). */
  always?: boolean;
  /** Out from the start of its stage (once what it needs is bought), outside the two-at-a-time queue, showing the
   *  rating it needs until it's reached. It counts toward the stage. */
  shown?: boolean;
  /** On offer in every stage (Korki's statue). */
  everywhere?: boolean;
  /** A gold tile that ends its stage (and opens the next): bigger, and offered once the rest of the stage is built. */
  gold?: boolean;
  /** Ground height under the tile, where it isn't the deck (the terraces and the path). */
  y?: number;
  /** Down in the cellar (stage 3): how many bosses must be beaten before it's found (it's hidden till then), the line
   *  it adds another machine to (bought again and again, each dearer, up to six), and how big it is. */
  beat?: number;
  /** Down in the cellar: on sale only once the practice fight's won (a game that's beaten a boss has). */
  spar?: boolean;
  line?: Ing;
  size?: number;
  /** Sold on its room's upgrade square, in a menu with the room's other upgrades, rather than on a tile of its own. */
  menu?: MenuRoom;
}
export interface Tile extends Unlock {
  paid: number;
  done: boolean;
  /** The star requirement has been met. It stays met even if the rating drops later. */
  open: boolean;
  d: Decal;
  /** What the tip shows while the player stands on the tile. */
  tip: TipContent;
  /** Half its width, for standing on it. */
  half: number;
}

const onTerrace = (i: number) => ({ x: (TERRACES[i].x0 + TERRACES[i].x1) / 2, z: 0.8, y: TERRACES[i].top + 0.08 });
/** Down in the cellar (stage 3's upgrades are on its floor). */
const below = (x: number, z: number) => ({ x, z, y: CY + 0.02 });
/** A tile in the cellar: priced in chips (a machine's, as its line has it now), found once `beat` bosses are beaten. */
function ring({ id, x, z, icon, name, desc, beat, chipCost, line, needs }: { id: UnlockId; x: number; z: number; icon: string; name: string; desc: string; beat: number; chipCost: number; line?: Ing; needs?: UnlockId }): Unlock[] {
  return [{ id, cost: chipCost * CHIP, ...below(x, z), icon, name, desc, stage: 3, beat, line, needs, size: 1.6 }];
}

// The price list. Upgrades roughly double in price each time, and stage 2 starts about ten times higher than
// stage 1 (see economy.ts; the repeatable price, marketing and crew upgrades are on the upgrade squares, shop.ts).
export const UNLOCKS: Unlock[] = [
  { id: 'pack', cost: 30, x: -1.3, z: 6.0, icon: '🎒', name: 'Bigger arms', desc: 'Carry 14 things at once', stage: 1 },
  { id: 'turret', cost: 90, x: -6.0, z: -3.3, icon: '🎯', name: 'Auto harpoon', desc: 'Keeps catching fish while you are away', stage: 1 },
  // by the gap in the west fence the jetty goes out through, so the jetty builds out from where you stand; a ticket
  // aboard, not the boat: the casino isn't yours, so its takings aren't either (report 24)
  { id: 'roulette', cost: 150, x: -6.3, z: -1.2, icon: '🎟️', name: 'Casino boat ticket', desc: 'Board Lady Luck and play roulette', stage: 1 },
  { id: 'runner', cost: 300, x: -4.0, z: 3.6, icon: '🏃', name: 'Hire a runner', desc: 'Carries fish from the pile to your counters', stars: 3.5, stage: 1 },
  { id: 'boots', cost: 500, x: -6.0, z: 6.2, icon: '🥾', name: 'Snow boots', desc: 'Walk faster', stage: 1 },
  { id: 'sled', cost: 900, x: 6.55, z: -1.0, icon: '🚗', name: 'Drive-up window', desc: 'Drivers on the road buy fish in bulk, for half as much again', stars: 3.8, stage: 1 },
  { id: 'runner2', cost: 1200, x: -4.0, z: 3.6, icon: '🏃', name: 'Second runner', desc: 'Another runner carrying fish to your counters', stars: 3.9, needs: 'runner', stage: 1 },
  { id: 'net', cost: 1600, x: -1.9, z: -4.4, icon: '🥅', name: 'Ice net', desc: 'Hauls in fish nonstop', stars: 4.0, stage: 1 },
  { id: 'sushi', cost: 12000, x: -1.6, z: 1.4, icon: '🏯', name: 'Open Floe Sushi', desc: 'Stage 2: rebuild the market as a sushi restaurant, with rice terraces to the west', stage: 1, gold: true },
  // Stage 2's money is ten times stage 1's (a plate sells for $300), so its prices are too. The farmer comes straight
  // after the terrace, so rice is carried by hand only for the first few minutes: from then on the runners carry it in
  // whenever the kitchen line is shorter of rice than fish. More room for diners comes before each terrace, so rice
  // runs short just before a terrace fixes it, and the porter comes with the kiosk, once the fertilizer outgrows the
  // runners.
  { id: 'paddy', cost: 5000, ...onTerrace(0), z: -1.4 /* north of the starting patch */, icon: '🌾', name: 'Rice terrace', desc: 'Plant the rest of the bottom terrace round your patch: three times the rice', stage: 2 },
  // out on the deck by the west end of the kitchen line, where rice comes in from the farm door: in the open (the
  // restaurant's west wall and roof hide the farm path from most of the room) and passed on every trip for rice
  { id: 'farmer', cost: 8000, x: -6.4, z: 0.6, icon: '🧑‍🌾', name: 'Hire a farmer', desc: 'Harvests the terraces onto a stack on the path, and your runners carry it in', needs: 'paddy', stage: 2 },
  { id: 'seats', cost: 15000, x: -8.0, z: 9.0, icon: '🪑', name: 'More seats', desc: 'Eight more seats at the bar', stars: 3.6, stage: 2 },
  { id: 'chef', cost: 30000, x: 8.0, z: 9.0, icon: '🔪', name: 'Second chef', desc: 'Another chef at the bar', stars: 3.6, shown: true, stage: 2 },
  { id: 'tables', cost: 80000, x: 6.2, z: 17.7, y: 0.02, icon: '⛱️', name: 'Garden tables', desc: 'Four tables in the front garden, and a waiter to serve them', stars: 4.2, stage: 2 },
  { id: 'plot2', cost: 120000, ...onTerrace(1), icon: '🌱', name: 'Second terrace', desc: 'Plant the middle terrace: rice for more diners', stars: 4.1, needs: 'paddy', stage: 2 },
  // (a market upgrade till the market's runners turned out to have nothing more to carry; out on the deck east of
  // the fish drop-off, where the runners come in)
  { id: 'runner3', cost: 180000, x: 4.8, z: -0.5, icon: '🏃', name: 'Third runner', desc: 'Another pair of hands carrying fish and rice to the kitchen line', needs: 'runner2', stage: 2 },
  { id: 'chef3', cost: 250000, x: 8.0, z: 11.8, icon: '🔪', name: 'Third chef', desc: 'A third chef at the bar', stars: 4.3, needs: 'chef', shown: true, stage: 2 },
  { id: 'tables2', cost: 320000, x: -2.6, z: 21.2, y: 0.02, icon: '⛱️', name: 'More garden tables', desc: 'Four more tables west of the path, and a second waiter', stars: 4.3, needs: 'tables', stage: 2 },
  { id: 'plot3', cost: 400000, ...onTerrace(2), icon: '🌱', name: 'Third terrace', desc: 'Rice right up to the hot spring, for a full garden', stars: 4.4, needs: 'plot2', stage: 2 },
  { id: 'kiosk', cost: 500000, x: 8.2, z: 3.6, icon: '🥡', name: 'Takeout kiosk', desc: 'Drivers on the road buy boxes of sushi with the rice to spare; the chefs pack them', stars: 4.4, stage: 2 },
  // the porter carries from the farmer's stack, which only the farmer fills; with the fertilizer (the kiosk opens its
  // shed) the terraces grow more than the runners can carry
  { id: 'porter', cost: 300000, x: -8.2, z: 5.0, icon: '🧺', name: 'Rice porter', desc: 'Carries harvested rice in to the kitchen line, 18 bags a trip', stars: 4.1, needs: 'kiosk', stage: 2 },
  { id: 'premium', cost: 600000, x: -6.2, z: 13.6, icon: '🏮', name: 'Premium menu', desc: 'Everything sells for 60% more', stars: 4.5, stage: 2 },
  // by Mr. Fugu's hatch, once the player has said yes to him
  // (just in front of his hatch, on the restaurant's side, where the player stands to meet him: any nearer the
  // restaurant and its eaves hide it from the camera)
  { id: 'dohyo', cost: 1_000_000, x: HATCH_AT.x, z: HATCH_AT.z + 1.65, size: 2.0, icon: '🐡', art: 'mrFugu', name: 'Buy into the ring', desc: "Stage 3: Mr. Fugu's sumo ring under the dock. Your cash stays in the till", stage: 2, gold: true },
  // down in the cellar, priced in chips (all but the buyout sold at the cookware shop: these spots are only where their
  // tiles were), and the buyout in Mr. Fugu's office; what each does in 8 words or fewer, so the line under the shop's
  // tree never runs out of room on a phone (report 30)
  ...ring({ id: 'rack', x: 13.2, z: 3.9, icon: '🌾', name: 'Another drying rack', desc: 'More room on the rice line', beat: 0, chipCost: MACH_COST.rice, line: 'rice' }),
  ...ring({ id: 'washer', x: 14.8, z: 3.9, icon: '🧺', name: HIRES.washer.name, desc: 'Fills the racks, carries rice to the pot', beat: HIRES.washer.beat, chipCost: HIRES.washer.cost }),
  ...ring({ id: 'steam', x: 16.4, z: 3.9, icon: '♨️', name: MACH.rice[1].name, desc: `Racks steam: ${MACH.rice[1].cap} rice every ${MACH.rice[1].time} s`, beat: UPS.rice.beat, chipCost: UPS.rice.cost }),
  ...ring({ id: 'barrel', x: 13.2, z: 5.9, icon: '🛢️', name: 'Another salt barrel', desc: 'More room on the fish line', beat: 0, chipCost: MACH_COST.fish, line: 'fish' }),
  ...ring({ id: 'salter', x: 14.8, z: 5.9, icon: '🧂', name: HIRES.salter.name, desc: 'Fills the barrels, carries fish to the pot', beat: HIRES.salter.beat, chipCost: HIRES.salter.cost }),
  ...ring({ id: 'smoke', x: 16.4, z: 5.9, icon: '🏚️', name: MACH.fish[1].name, desc: `Barrels smoke: ${MACH.fish[1].cap} fish every ${MACH.fish[1].time} s`, beat: UPS.fish.beat, chipCost: UPS.fish.cost }),
  ...ring({ id: 'bed', x: 13.3, z: -3.95, icon: '🍄', name: 'Another mushroom bed', desc: 'More room on the mushroom line', beat: 1, chipCost: MACH_COST.mush, line: 'mush' }),
  ...ring({ id: 'picker', x: 14.7, z: -3.95, icon: '🧑‍🌾', name: HIRES.picker.name, desc: 'Picks the beds, carries mushrooms to the pot', beat: HIRES.picker.beat, chipCost: HIRES.picker.cost }),
  ...ring({ id: 'shelves', x: 16.1, z: -3.95, icon: '✨', name: 'Glowing grow shelves', desc: `Beds glow: ${MACH.mush[1].cap} mushrooms, one every ${MACH.mush[1].time} s`, beat: UPS.mush.beat, chipCost: UPS.mush.cost }),
  ...ring({ id: 'attendant', x: 9.6, z: 5.9, icon: '🍲', name: HIRES.attendant.name, desc: 'Carries counter bowls to the soup bar', beat: HIRES.attendant.beat, chipCost: HIRES.attendant.cost }),
  ...ring({ id: 'slide', x: 8.6, z: 5.9, icon: '🛝', name: 'Bowl slide', desc: `${SLIDE} bowls a second to the soup bar`, beat: SLIDE_BEAT, chipCost: SLIDE_COST }),
  ...ring({ id: 'cook', x: 7.6, z: 5.9, icon: '👨‍🍳', name: HIRES.cook.name, desc: "Cooks while you're away, ladles twice as fast", beat: HIRES.cook.beat, chipCost: HIRES.cook.cost }),
  ...ring({ id: 'fastslide', x: 6.6, z: 5.9, icon: '⏩', name: 'Faster belt', desc: `Slide runs ${FAST_SLIDE} bowls a second, not ${SLIDE}`, beat: FAST_BEAT, chipCost: FAST_COST }),
  ...ring({ id: 'mama', x: 5.6, z: 5.9, icon: '🍜', name: "Mama Moray's", desc: `Sells spare bowls out front, ${RESTO_SHARE * 100}% to you`, beat: MAMA_BEAT, chipCost: MAMA_COST }),
  ...ring({ id: 'hall', x: 4.6, z: 5.9, icon: '🍽️', name: "Mama's dining hall", desc: `Mama pays ${HALL_SHARE * 100}% a bowl, not ${RESTO_SHARE * 100}%`, beat: BOSSES.length, chipCost: HALL_COST }),
  ...[1, 2, 3].flatMap(i => ring({ id: `tier${i}` as UnlockId, x: 1.6, z: 1.9, icon: ['', '🏮', '🥁', '⛩️'][i], name: TIERS[i].name,
    desc: `The venue seats ${TIERS[i].seats}${i === 2 ? ', with taiko drummers' : ''}`, beat: TIER_BEAT[i], chipCost: TIER_COST[i], line: undefined, needs: i > 1 ? `tier${i - 1}` as UnlockId : undefined })),
  { id: 'buyout', cost: BUYOUT * CHIP, ...below(7.55, -5.25), icon: '🐡', name: 'Buy back all his chips', desc: 'His 30% ends, and the till comes back', stage: 3, gold: true, beat: BOSSES.length },
  { id: 'korki', cost: 10, x: KORKI.x, z: KORKI.z, icon: '🛴', name: "Korki's golden statue", desc: 'In memory of a good scooter', stage: 1, always: true, everywhere: true },
  // the casino boat's other games, on its deck: fun extras, for sale from when the boat's moored; passes, as the boat
  // isn't yours (the staff open the table for you)
  { id: 'slots', cost: 250, ...GAMES.slots, icon: '🎰', name: 'Slots pass', desc: 'Opens a slot machine for you', stage: 1, always: true, everywhere: true, needs: 'roulette' },
  { id: 'blackjack', cost: 400, ...GAMES.blackjack, icon: '🃏', name: 'Blackjack pass', desc: 'Opens a blackjack table for you', stage: 1, always: true, everywhere: true, needs: 'roulette' },
];

// The cellar's rooms sell their upgrades at the cookware shop (shop.ts's tree): the prep hall's racks, barrels,
// steamers, smokehouse and the two hires who run its lines; the grow room's beds, picker and shelves; the hearth room's
// attendant and cook; and the venue's tiers.
const MENU_OF: Partial<Record<UnlockId, MenuRoom>> = {
  rack: 'prep', barrel: 'prep', washer: 'prep', salter: 'prep', steam: 'prep', smoke: 'prep',
  bed: 'grow', picker: 'grow', shelves: 'grow', attendant: 'hearth', slide: 'hearth', cook: 'hearth', fastslide: 'hearth', mama: 'hearth', hall: 'hearth', tier1: 'venue', tier2: 'venue', tier3: 'venue',
};
// The tree's lines: a line's big upgrade needs its hand first (the bowl slide the attendant: it takes over his
// carrying, and he works its motor), and the cook the attendant (the tiers need the one before, above). The two
// lines' hands wait for the practice fight, whose prize hires them.
const NEEDS: Partial<Record<UnlockId, UnlockId>> = { steam: 'washer', smoke: 'salter', shelves: 'picker', slide: 'attendant', cook: 'attendant', fastslide: 'slide', mama: 'slide', hall: 'mama' };
for (const unlock of UNLOCKS) {
  const room = MENU_OF[unlock.id];
  if (room) Object.assign(unlock, { menu: room, ...below(ROOM_MENUS[room].x, ROOM_MENUS[room].z) });
  if (NEEDS[unlock.id]) unlock.needs = NEEDS[unlock.id];
  if (unlock.id === 'washer' || unlock.id === 'salter') unlock.spar = true;
}

export const locked = (tile: Tile) => !!tile.stars && !tile.open;
export function tipOf(tile: Tile): TipContent {
  if (locked(tile)) return { name: tile.name, desc: `Needs a ★${tile.stars!.toFixed(1)} rating (now ★${rating().toFixed(1)}) · ${price(tile.cost)}` };
  if (tile.line) return { name: tile.name, desc: `${tile.desc} (${currentFight().lines[tile.line].n} of ${MAX_MACHINES}) · ${chips({ dollars: tile.cost, up: true })}` };
  return tile.stage === 3 ? { name: tile.name, desc: `${tile.desc} · ${chips({ dollars: tile.cost, up: true })}` } : tile;
}

export const tiles: Tile[] = UNLOCKS.map(unlock2 => {
  const size = unlock2.size ?? (unlock2.gold ? 2.6 : 2.0);
  const state = { ...unlock2, paid: 0, done: false, open: false };
  const tile: Tile = Object.assign(state, { d: decal(size, (context, width, height) => drawTile({ context, width, height, progress: state })), tip: unlock2, half: size / 2 });
  tile.tip = tipOf(tile);
  tile.d.mesh.position.set(tile.x, (tile.y ?? FY) + 0.012, tile.z);
  tile.d.mesh.visible = false;
  return tile;
});

export function redrawTile(tile: Tile) {
  drawTile({ context: tile.d.ctx, width: 256, height: 256, progress: { ...tile, chips: tile.stage === 3 } });
  tile.d.tex.needsUpdate = true;
}
// Tiles drawn before the web font loaded fall back to a system font; redraw once it's ready.
document.fonts?.ready?.then(() => tiles.forEach(redrawTile)).catch(() => {});

/** Whether an upgrade tile has been bought. */
export const isDone = (id: UnlockId) => tiles.some(tile => tile.id === id && tile.done);
/** A stage's own upgrades: what its progress chip counts. */
export const goal = (stageN: StageN) => tiles.filter(tile => tile.stage === stageN && !tile.always && !tile.gold);
const built = (stageN: StageN) => goal(stageN).every(tile => tile.done);
/** All of a stage's own upgrades are built. */
export const stageBuilt = built;

export function offered(tile: Tile) {
  // down in the cellar, once the bosses that reveal them are beaten (the buyout too)
  if (tile.stage === 3) return stage.n === 3 && !staging() && currentFight().beaten >= (tile.beat ?? 0) && (!tile.spar || !practiceDue()) && (!tile.needs || isDone(tile.needs));
  // the gold tiles, once their stage is built: stage 2's only once Mr. Fugu's offer has been taken
  if (tile.gold) {
    if (tile.stage !== stage.n || staging() || !built(tile.stage)) return false;
    return tile.stage !== 2 || offer.answer === 2;
  }
  // a new stage's tiles wait for the stage-up's show to finish
  if (tile.stage !== stage.n || staging()) return false;
  return !tile.needs || isDone(tile.needs);
}

/** Upgrades on offer all through the current stage (or every stage), once the stage-up's show is over and what they need is bought
 *  (the casino boat's games: and it's sailed in, as their tiles are on its deck). */
const always = (tile: Tile) => !!tile.always && !staging() && (!tile.needs || isDone(tile.needs)) && (!!tile.everywhere || tile.stage === stage.n)
  && (tile.needs !== 'roulette' || casinoBoat.docked);

/** The tiles on offer last time, to spot new ones; null before the first look (at a fresh start or a loaded save). */
let before: Set<Tile> | null = null;
/** The tiles on offer, as of the last look (`visibleTiles`, every tick). */
export const onOffer = () => [...before ?? []];

/** At most two unpaid upgrades are offered at a time, in order, plus any that are always on offer or shown. (Down in
 *  the cellar, every one that's been found: the arena's tiers and the buyout on tiles, the rest in their rooms' menus.) */
/** `quiet`: point the way to what's new, but say nothing (a boss's win card has said it already: gong.ts). */
export function visibleTiles(quiet = false) {
  const next = tiles.filter(tile => !tile.done && !tile.always && !tile.shown && tile.stage !== 3 && offered(tile)).slice(0, 2);
  const tile = tiles.filter(tile2 => !tile2.done && !tile2.menu && (always(tile2) || ((!!tile2.shown || tile2.stage === 3) && offered(tile2)) || next.includes(tile2)));
  tiles.forEach(tile2 => { tile2.d.mesh.visible = tile.includes(tile2); });
  // (and what's on the rooms' menus, for saying what's new)
  const all = [...tile, ...menuOffer()];
  if (before) announce({ fresh: all.filter(tile2 => !before!.has(tile2)), quiet });
  before = new Set(all);
  return tile;
}
/** The cellar's upgrades on sale in the rooms' menus now. */
export const menuOffer = () => tiles.filter(tile => tile.menu && !tile.done && offered(tile));
/** A room's upgrades, in the menu's order: everything it sells, bought, on sale or still to be found. */
export const menuTiles = (room: MenuRoom) => tiles.filter(tile => tile.menu === room);
/** The menus the player has looked at since something new came on sale in them (till then, an arrow points at it). */
export const menuSeen = new Set<MenuRoom>();
/** Says what's newly on offer, and points the way to it until the player has seen it (a room's menu: until they've
 *  looked at it). */
function announce({ fresh, quiet = false }: { fresh: Tile[]; quiet?: boolean }) {
  for (const tile of fresh) {
    if (tile.menu) {
      const room = tile.menu;
      menuSeen.delete(room);
      pointAt({ x: tile.x, y: tile.y ?? FY, z: tile.z }, tile.icon, () => !tile.done && !menuSeen.has(room) && offered(tile));
    } else pointAt({ x: tile.x, y: tile.y ?? FY, z: tile.z }, tile.icon, () => tile.d.mesh.visible);
  }
  // the gold tile has its own message ("Floe Sushi is ready to open")
  const named = fresh.filter(tile2 => !tile2.gold).map(tile2 => tile2.name);
  if (named.length && !quiet) { toast(named.length === 1 ? `New upgrade: ${named[0]}` : `New upgrades: ${named.join(', ')}`); chime(); }
}

/** How much of this stage's upgrades are bought, 0 to 1 (the music brings in more parts as it grows). Down in the
 *  cellar, how many of the bosses are beaten. */
export function stageProgress() {
  if (stage.n === 3) return currentFight().beaten / BOSSES.length;
  const tile = goal(stage.n);
  return tile.filter(tile2 => tile2.done).length / tile.length;
}

/** Updates the stage chip: upgrades built, or (stage 3) bosses beaten. */
export function showProgress() {
  if (stage.n === 3) { showStage(3, currentFight().beaten, BOSSES.length); return; }
  const tile = goal(stage.n);
  showStage(stage.n, tile.filter(tile2 => tile2.done).length, tile.length);
}
showProgress();

