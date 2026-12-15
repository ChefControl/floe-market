import { giftLayout, type Gift } from './ecs/giftLayout';
import {personal} from './ecs/personal';
import {PRESENT_PAD} from './ecs/commerce';
import {GIFT_COST} from './ecs/personal';
import {gameWorld} from './ecs/session';
// Presents for her: a $100 tile in her front yard, bought again and again just by standing on it (no holding E).
// Each one is left by her door, and she never takes them in, so they pile up against the front wall and spill out
// into the yard.
import { BoxGeometry, Group, type Mesh } from 'three';
import { decal, drawTile } from './decals';
import { highBuilt, isHigh, onQuality } from './graphics';
import { at, Build, quietly } from './kit';
import { HOUSE_PATH_Z } from './layout';
import { popIn } from './pop';
import { present } from './propsWorld';
import { bake, mesh, scene, type Part } from './render';
import { toast, type TipContent } from './ui';
import { FY, type XZ } from './util';

/** The tile, on her lawn on the gate side of the circle. */
export const PRESENT = {
  ...PRESENT_PAD, cost:GIFT_COST,get paid(){return personal(gameWorld()).gifts.paid;},set paid(n:number){personal(gameWorld()).gifts.paid=n;}, icon: '🎁',
  tip: { name: 'A present for her', desc: "Maybe she will take me back (she won't)" } as TipContent,
};
const tile = decal(PRESENT.half * 2, (c, w, h) => drawTile(c, w, h, PRESENT));
tile.mesh.position.set(PRESENT.x, FY + 0.012, PRESENT.z);

export function redrawPresentTile() {
  drawTile(tile.ctx, 256, 256, PRESENT);
  tile.tex.needsUpdate = true;
}
if (document.fonts && document.fonts.ready) document.fonts.ready.then(redrawPresentTile);

/** Standing on the tile. */
export const onPresentTile = (p: XZ) => Math.abs(p.x - PRESENT.x) < PRESENT.half && Math.abs(p.z - PRESENT.z) < PRESENT.half;

// ---------- the pile ----------
/** Presents left so far (once the pile's up to the eaves, more are counted but not drawn). */
export const presents=personal(gameWorld()).gifts;
const gifts: Gift[] = [];
const { nextGift } = giftLayout(HOUSE_PATH_Z);
const BOX = new BoxGeometry(1, 1, 1);
/** A present's parts, by colour, around its base at `o`: the box, a ribbon each way round it, and a bow. */
function parts(g: Gift, o: [number, number, number]): [colour: number, Part][] {
  const [x, y, z] = o, rot: [number, number, number] = [0, g.yaw, 0];
  const c = Math.cos(g.yaw), s = Math.sin(g.yaw);
  const bow = (k: number): Part => ({ geo: BOX, at: [x + k * 0.035 * c, y + g.h + 0.03, z - k * 0.035 * s], rot: [0, g.yaw, k * 0.6], scale: [0.07, 0.05, 0.035] });
  return [
    [g.wrap, { geo: BOX, at: [x, y + g.h / 2, z], rot, scale: [g.w, g.h, g.d] }],
    [g.ribbon, { geo: BOX, at: [x, y + g.h / 2, z], rot, scale: [g.w + 0.012, g.h + 0.012, 0.045] }],
    [g.ribbon, { geo: BOX, at: [x, y + g.h / 2, z], rot, scale: [0.045, g.h + 0.012, g.d + 0.012] }],
    [g.ribbon, bow(1)], [g.ribbon, bow(-1)],
  ];
}

/** Everything but the newest present, baked into one mesh per colour; the newest pops in on its own. */
const pile = new Group();
scene.add(pile);
let newest: Group | null = null;
/**
 * High: the same presents with rounded edges and proper bows (propsWorld.ts), the whole pile one mesh. The newest has
 * its own High version in its group, beside its Low one. On a load that didn't build High (Potato) they're still baked,
 * to keep the scenery's dice in step, but not kept.
 */
const pileHi = quietly(() => new Group());
scene.add(pileHi);
let newestLo: Group | null = null, newestHi: Mesh | null = null;
function showPile() {
  const h = isHigh();
  pile.visible = !h; pileHi.visible = h;
  if (newestLo) newestLo.visible = !h;
  if (newestHi) newestHi.visible = h;
}
showPile();
onQuality(showPile);
/** The presents `gs` as one High mesh, each at its spot less `o`. */
function bakeHigh(gs: Gift[], o: [number, number, number]) {
  const b = new Build();
  for (const g of gs) present(b, g.w, g.h, g.d, g.wrap, g.ribbon, at(g.x - o[0], g.y - o[1], g.z - o[2], g.yaw));
  return b.mesh();
}

function rebuild(upTo: number) {
  pile.children.forEach(m => (m as Mesh).geometry.dispose());
  pile.clear();
  const byColour = new Map<number, Part[]>();
  for (const g of gifts.slice(0, upTo)) {
    for (const [colour, p] of parts(g, [g.x, g.y, g.z])) {
      if (!byColour.has(colour)) byColour.set(colour, []);
      byColour.get(colour)!.push(p);
    }
  }
  for (const [colour, ps] of byColour) pile.add(mesh(bake(ps), colour, 0, 0, 0, true));
  pileHi.children.forEach(m => (m as Mesh).geometry.dispose());
  pileHi.clear();
  if (!upTo) return;
  const hi = quietly(() => bakeHigh(gifts.slice(0, upTo), [0, 0, 0]));
  if (highBuilt) pileHi.add(hi);
}

/** Snubs, in turn, for every present after the first. */
const SNUBS = [
  "She didn't come to the door",
  "The curtains moved. Then they didn't",
  'Her porch light went off',
  "She's seen it. She isn't coming out",
  'Another one for the pile',
];

/** Leaves `n` more presents at her door. `silent` (loading a save) skips the pop-in and the toast. */
export function givePresents(n = 1, silent = false) {
  presents.n += n;
  showGifts(n, silent);
}

export function showGifts(n: number, silent: boolean) {
  let added = false;
  for (let k = 0; k < n; k++) {
    const g = nextGift(presents.n - n + k + 1);
    added = !!g;
    if (g) gifts.push(g);
    else break; // the pile's full: the rest are only counted
  }
  const folding = !!newest;
  if (newest) {
    scene.remove(newest);
    newestLo!.children.forEach(m => (m as Mesh).geometry.dispose());
    newestHi?.geometry.dispose();
    newest = newestLo = newestHi = null;
  }
  // a full pile only needs baking again to fold the last one to pop in back into it
  if (silent || !added) { if (silent || folding) rebuild(gifts.length); }
  else {
    // the newest is its own group, at its base so it grows up out of the pile
    rebuild(gifts.length - 1);
    const g = gifts[gifts.length - 1];
    newest = new Group();
    newest.position.set(g.x, g.y, g.z);
    const lo: Mesh[] = [];
    for (const [colour, p] of parts(g, [0, 0, 0])) lo.push(mesh(bake([p]), colour, 0, 0, 0, true));
    [newestLo, newestHi] = quietly(() => [new Group(), bakeHigh([g], [g.x, g.y, g.z])]);
    if (!highBuilt) newestHi = null;
    newestLo.add(...lo);
    newest.add(newestLo);
    if (newestHi) newest.add(newestHi);
    showPile();
    scene.add(newest);
    popIn(newest);
  }
  if (!silent) toast(presents.n === 1 ? 'You left a present at her door' : SNUBS[(presents.n - 2) % SNUBS.length], 'present');
}
