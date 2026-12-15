// What the repeatable upgrades (shop.ts) look like in the world: every level bought shows somewhere.
//   Fine fillets: the price board over the walk-up counter shows the new price, and gains a star.
//   Marketing: each campaign for real (ads.ts): posters, a radio, a billboard, a TV commercial, lanterns, a food critic...
//   Crew training: the player's headband, coloured like a judo belt, from white to black (stage 1 only).
//   Chef's specials: a wooden menu tag over the kitchen line for each, a new dish on every one.
//   Kitchen crew: the chefs' and cooks' toques grow taller.
//   Rice fertilizer: a labelled sack of each kind on a pallet by the fertilizer shed (shed.ts).
//   And stage 3's three, down in the cellar, from a slum to a hall: the arena, the soup square, and the prep hall and
//   its hires (cellarLooks.ts).
// A level bought puts what it changed in the spotlight (spotlight.ts): the camera goes over and in close on it.
import { BoxGeometry, Group, Mesh, MeshLambertMaterial, type Object3D } from 'three';
import { type Ad, marketAds, restaurantAds, updAds } from './ads';
import { updCellarLooks } from './cellarLooks';
import { C1 } from './counters';
import { mods } from './economy';
import { stage } from './layout';
import { player } from './player';
import { drawIcon } from './icons';
import { Build, detail, K, quietly, rbox, seasonLayer, shade, tube } from './kit';
import { popIn } from './pop';
import { signFrame, signSnow } from './props';
import { KITCHEN, sushi } from './restaurant';
import { sacks } from './shed';
import { spotlight } from './spotlight';
import { canvasTex, FONT, G, mat, mesh, rr, scene } from './render';
import { FY } from './util';

export { marketAds, restaurantAds };

/** Stage 1's looks (the price board and the market's campaigns), which go with the market at the stage-up. */
export const marketLooks = new Group();
/** Stage 2's: the menu tags and the restaurant's campaigns. */
const restaurantLooks = new Group();
scene.add(marketLooks, restaurantLooks);

/** A board with `draw` on its front face and wood round the edges. */
function board(width2: number, height2: number, distance: number, px: number, draw: (context: CanvasRenderingContext2D, width3: number, height3: number) => void) {
  const canvasTex2 = canvasTex(px, Math.round(px * height2 / width2), draw);
  const wood = mat(0x6B4A35);
  return { mesh: mesh(new BoxGeometry(width2, height2, distance), [wood, wood, wood, wood, new MeshLambertMaterial({ map: canvasTex2.tex }), wood], 0, 0, 0, true), t: canvasTex2 };
}

// ---------- Fine fillets: the price board ----------
export const priceBoard = board(2.3, 0.58, 0.06, 512, () => {});
{
  const group = new Group(); group.position.set(3, 0, 8.4); marketLooks.add(group);
  priceBoard.mesh.position.y = FY + 2.05; group.add(priceBoard.mesh);
  // Low: two posts. High: a framed sign on rounded posts under a little red roof, with snow on it in winter.
  const posts = quietly(() => new Group()); group.add(posts);
  for (const scale2 of [-1, 1]) {
    const post = mesh(G.cyl, 0x6B4A35, scale2 * 1.12, FY + 1.1, 0, true); post.scale.set(0.05, 2.2, 0.05); posts.add(post);
  }
  const sign = quietly(() => {
    const hi = new Group();
    hi.add(signFrame(2.3, 0.58, FY + 2.05, 2.24).mesh(), seasonLayer(signSnow(2.3, 0.58, FY + 2.05).mesh(false), [1, 0, 0, 0]));
    return hi;
  });
  group.add(sign);
  detail(posts, sign);
}
/** Redraws the price board: today's price, and a star a level (gold-rimmed from five). */
function drawPrice(price: number, level: number) {
  const { ctx: ctx2, canvas, tex } = priceBoard.t, width2 = canvas.width, height2 = canvas.height;
  ctx2.clearRect(0, 0, width2, height2);
  ctx2.fillStyle = '#23384A'; ctx2.fillRect(0, 0, width2, height2);
  ctx2.strokeStyle = level >= 5 ? '#F2C14E' : '#8FB3C9'; ctx2.lineWidth = 8; rr(ctx2, 10, 10, width2 - 20, height2 - 20, 12); ctx2.stroke();
  // the fish on a cream badge, as it would be lost on the dark board
  ctx2.fillStyle = '#FFF4E6'; ctx2.beginPath(); ctx2.arc(70, height2 / 2, 42, 0, 7); ctx2.fill();
  drawIcon(ctx2, '🐟', 70, height2 / 2, 70);
  ctx2.fillStyle = '#FFF4E6'; ctx2.font = `800 70px ${FONT}`; ctx2.textAlign = 'left'; ctx2.textBaseline = 'middle'; ctx2.fillText('$' + price, 122, height2 / 2 + 6);
  ctx2.fillStyle = '#F2C14E'; ctx2.font = `800 46px ${FONT}`; ctx2.textAlign = 'right';
  ctx2.fillText('★'.repeat(Math.min(level, 5)) + (level > 5 ? '+' : ''), width2 - 34, height2 / 2 + 4);
  tex.needsUpdate = true;
}

// ---------- Marketing: the campaigns themselves (ads.ts) ----------
marketAds.forEach(ad => marketLooks.add(ad.g));
restaurantAds.forEach(ad => restaurantLooks.add(ad.g));

// ---------- Chef's specials: menu tags over the kitchen line ----------
const DISHES = ['🍤', '🍙', '🦐', '🐙', '🦑', '🦀', '🍱', '🐡', '🍥', '🍢', '🍵', '🍶'];
const TAG_Y = FY + 2.75;
export const rail = new Group();
/** Where tag `i` hangs along the rail: they fill in from the middle outwards, so any number of them hangs evenly. */
const tagX = (i: number) => (i % 2 ? 1 : -1) * (0.21 + Math.floor(i / 2) * 0.42);
{
  rail.position.set(KITCHEN.x, 0, KITCHEN.z);
  // Low: a square bar on two cords. High: a round pole with knobs on its ends, the cords wrapped round it, and a
  // brass pin for each tag.
  const low = quietly(() => new Group()); rail.add(low);
  const bar = mesh(G.box, 0x4A2418, 0, TAG_Y, 0, true); bar.scale.set(5.4, 0.06, 0.06); low.add(bar);
  for (const scale3 of [-1, 1]) { const cord = mesh(G.box, 0x2B1A14, scale3 * 2.5, TAG_Y + 0.3, 0); cord.scale.set(0.02, 0.6, 0.02); low.add(cord); }
  const high = quietly(() => {
    const build = new Build(), wood = 0x4A2418, cord = 0x2B1A14;
    build.add(tube(0.034, 0.034, 5.4, 8), wood, 0, TAG_Y, 0, [0, 0, Math.PI / 2]);
    for (const scale4 of [-1, 1]) {
      build.add(K.ball, shade(wood, 0.85), scale4 * 2.72, TAG_Y, 0, null, 0.05);
      build.add(tube(0.01, 0.01, 0.6, 6), cord, scale4 * 2.5, TAG_Y + 0.3, 0);
      for (const dx of [-0.025, 0.025]) build.add(K.ring, cord, scale4 * 2.5 + dx, TAG_Y, 0, [0, Math.PI / 2, 0], [0.042, 0.042, 0.3]);
    }
    DISHES.forEach((_, i) => build.add(K.dot, 0xC9A04A, tagX(i), TAG_Y - 0.01, 0.036, null, [0.016, 0.016, 0.012]));
    return build.mesh();
  });
  rail.add(high);
  detail(low, high);
  rail.visible = false;
  restaurantLooks.add(rail);
}
/** The tags, one for each level: Low a plain board, High the same board with its edges rounded. */
export const tags = DISHES.map((dish, i) => {
  const { mesh: mesh2 } = board(0.34, 0.62, 0.03, 96, (context, width2, height2) => {
    context.fillStyle = '#EAD3A6'; context.fillRect(0, 0, width2, height2);
    context.strokeStyle = '#5B3424'; context.lineWidth = 5; context.strokeRect(4, 4, width2 - 8, height2 - 8);
    drawIcon(context, dish, width2 / 2, height2 * 0.38, 62);
    context.fillStyle = '#B83227'; context.beginPath(); context.arc(width2 / 2, height2 * 0.8, 12, 0, 7); context.fill();
  });
  const [group2, round] = quietly(() => [new Group(), new Mesh(rbox(0.34, 0.62, 0.03, 0.012), mesh2.material)] as const);
  round.castShadow = true; round.receiveShadow = true;
  group2.position.set(tagX(i), TAG_Y - 0.36, 0.02);
  group2.add(mesh2, round);
  detail(mesh2, round);
  group2.visible = false;
  rail.add(group2);
  return group2;
});

// ---------- Crew training: the player's headband ----------
/** Judo belt colours, from the first level to the last. */
export const BELTS = [0xF4F4F0, 0xF7D038, 0xF08A24, 0x3FA34D, 0x2F6FD0, 0x7E4CC2, 0x7A4A2A, 0x1E1E1E];

// ---------- keeping them in step ----------
let synced = false, priceKey = '', belt = -1, hat = 0, fillets = 0, crew = 0;
const groupOf = (ad: Ad) => ad.g;
/** What a level bought this frame changed, for the spotlight. */
const fresh: Object3D[] = [];
/** Shows the first `n` of `items`; the newly shown ones pop in unless `quiet`. */
function showFirst(items: Object3D[], count: number, quiet: boolean) {
  items.forEach((object, i) => {
    const want = i < count;
    if (want && !object.visible && !quiet) { popIn(object); fresh.push(object); }
    object.visible = want;
  });
}

/** Brings every upgrade's look up to date. The first call (just after loading) sets them without any pop-ins. */
export function updLooks(dt: number) {
  const quiet = !synced;
  synced = true;
  const key = `${C1.price}|${mods.fillets}`;
  if (key !== priceKey) { priceKey = key; drawPrice(C1.price, mods.fillets); }
  if (mods.fillets > fillets && !quiet) fresh.push(priceBoard.mesh);
  fillets = mods.fillets;
  showFirst(marketAds.map(groupOf), mods.marketing, quiet);
  showFirst(restaurantAds.map(groupOf), mods.promo, quiet);
  showFirst(tags, mods.specials, quiet);
  showFirst(sacks, mods.fertilizer, quiet);
  if (mods.specials > 0 && !rail.visible) { rail.visible = true; if (!quiet) popIn(rail); }
  // the restaurant's carry on in stage 3, up above the ring
  restaurantLooks.visible = stage.n >= 2;
  // The headband is the market's crew training: it comes off when the restaurant opens.
  const wear = stage.n === 1 ? mods.training : 0;
  if (wear !== belt) {
    belt = wear;
    player.g.headband(belt ? BELTS[Math.min(belt, BELTS.length) - 1] : null);
    if (belt && !quiet) { popIn(player.g.band!); fresh.push(player.g); }
  }
  // toques grow up to their new height rather than jumping
  hat = quiet ? mods.crew : Math.min(mods.crew, hat + dt * 2);
  for (const cook of [...sushi.chefs, ...sushi.cooks]) cook.g.toque(hat);
  if (mods.crew > crew && !quiet) fresh.push(...[...sushi.chefs, ...sushi.cooks].map(point => point.g));
  crew = mods.crew;
  if (fresh.length) spotlight(fresh.splice(0));
  updCellarLooks();
  updAds(dt);
}
