// The upgrade square: each stage has one, and standing on it opens a panel of that stage's repeatable upgrades:
// a better product (prices), marketing (customers) and the crew (speed). Stage 2 also gets a fertilizer shed by the
// water wheel (shed.ts) once the takeout kiosk opens, whose square sells rice fertilizer the same way, or with a
// press of E (buy), as it sells only the one thing. The HUD's top left lists every modifier in play, as a percentage:
// Customers there is marketing and the rating together, as both bring customers in faster. Stage 3's square is down
// in the cellar, at the shop counter in the cookware shop, priced in Fugu Chips: pricier bowls, fix up the arena (fans)
// and the cellar crew; and under them a tree of everything else, bought outright (shopTree.ts): each room's machines,
// hires and big upgrades and the venue's tiers, in bands that open fight by fight (the practice fight, then each boss).

import { BENCH_PAD } from './cellarPlan';



import { MOD, type ModId } from './economy';

import { shedYard, type StageN } from './layout';









import { isDone } from './upgradeTiles';






/** Where each stage's square is: by the walk-up counter, in the restaurant's aisle by the kitchen line, and in front of
 *  the shop counter down in the cellar's cookware shop. */
export const SHOPS = [{ x: 0.9, z: 5.4 }, { x: -3.6, z: 5.0 }, { x: BENCH_PAD.x, z: BENCH_PAD.z }];
export interface Square {
  x: number;
  z: number;
  stage: StageN;
  /** The panel's title. */
  title: string;
  /** The fertilizer shed's square, which sells only what's bought there (and the upgrade squares, everything else). */
  shed: boolean;
  /** The shop counter's square: the stage's levels, and every cellar room's upgrades (unlocks.ts's menu tiles). */
  bench?: boolean;
  /** What's on its square, under the icon. */
  label?: string;
}
/** The square whose panel is open, if any. */
export const shop: { current: Square | null } = {current: null};
/** Whether this phone's player is on a square, with its panel open. */
export const atSquare = () => shop.current !== null;
/** Whether an upgrade can be bought yet: fertilizer once the shed is open, crew training once there's a crew. */
export const modOffered = (id: ModId) => (!MOD[id].shed || shedYard.open) && (!MOD[id].needs || isDone(MOD[id].needs));
