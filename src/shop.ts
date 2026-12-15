import { SHOPS, type Square, shop, modOffered } from './shopState';
export { SHOPS, atSquare, modOffered } from './shopState';
// The upgrade square: each stage has one, and standing shop.current it opens a panel of that stage's repeatable upgrades:
// a better product (prices), marketing (customers) and the crew (speed). Stage 2 also gets a fertilizer shed by the
// water wheel (shed.ts) once the takeout kiosk opens, whose square sells rice fertilizer the same way, or with a
// press of E (buy), as it sells only the one thing. The HUD's top left lists every modifier in play, as a percentage:
// Customers there is marketing and the rating together, as both bring customers in faster. Stage 3's square is down
// in the cellar, at the shop counter in the cookware shop, priced in Fugu Chips: pricier bowls, fix up the arena (fans)
// and the cellar crew; and under them a tree of everything else, bought outright (shopTree.ts): each room's machines,
// hires and big upgrades and the venue's tiers, in bands that open fight by fight (the practice fight, then each boss).
import { touchBuy } from './buy';
import { type MenuRoom } from './cellarPlan';
import { currentFight, MACH, NAME, practiceDue } from './fight';
import { repriceFish } from './counters';
import { decal, drawMenu } from './decals';
import { boost, MOD, modCost, MODS, mods, type ModId } from './economy';
import { buyHeld } from './input';
import { CELLAR_Y, level, SHED_YARD, shedYard, stage, type StageN } from './layout';
import { player } from './player';
import { demand } from './rating';
import { repriceSushi, sushiBoost } from './restaurant';
import { requestSave } from './deviceSave';
import { levelUp } from './sfx';
import { SHED_AT } from './shed';
import { spotOn } from './spotlight';
import { staging } from './stageView';
import { GATES, gateOf, gateOpen, LANES, levelGate, nextGate, type Place, PLACES } from './shopTree';
import { buyFromMenu, isDone, menuSeen, offered, type Tile, tiles } from './unlocks';
import { MAX_MACHINES } from './cellarPlan';
import { toast } from './ui';
import { chips, FY, price } from './util';
import { viewSize } from './viewSize';
import { wallet } from './wallet';

/** The rooms whose upgrades the shop sells (all of them, in its tree). */
const MENU_ROOMS: MenuRoom[] = ['prep', 'grow', 'hearth', 'venue'];
/** Half the square's side. */
const HALF = 0.95;

const SQUARES: Square[] = [
  { ...SHOPS[0], stage: 1, title: 'Market upgrades', shed: false },
  { ...SHOPS[1], stage: 2, title: 'Restaurant upgrades', shed: false },
  { ...SHED_AT, stage: 2, title: 'Fertilizer shed', shed: true },
  { ...SHOPS[2], stage: 3, title: 'Cookware shop', shed: false, bench: true, label: 'Shop' },
];
const pads = SQUARES.map(square => {
  const decal2 = decal(HALF * 2, (context, width2, height2) => square.shed ? drawMenu({ context, width: width2, height: height2, icon: '🌿', label: 'Fertilizer' }) : drawMenu({ context, width: width2, height: height2, icon: square.bench ? '🍳' : '📈', label: square.label ?? 'Upgrade' }));
  decal2.mesh.position.set(square.x, (square.shed ? SHED_YARD.y : square.stage === 3 ? CELLAR_Y : FY) + 0.01, square.z);
  return decal2;
});

/**
 * Whether a square is in place: its stage's (after the stage-up's show), and the shed's once it's open. Stage 3's is
 * only there for the player down in the cellar, and the others only up in the world.
 */
const active = (square: Square) =>
  square.stage === stage.n && !(stage.n >= 2 && staging()) && (!square.shed || shedYard.open) && (square.stage === 3) === level.down;
/** Whether an upgrade's next level is open: the ring's wait shop.current the bosses, two levels each (shopTree.ts's levelGate). */
export const modOpen = (id: ModId) => MOD[id].stage !== 3 || gateOpen(levelGate(mods[id] + 1));
/** The upgrades shop.current sale shop.current a square. */
const sold = (square: Square) => MODS.filter(mod2 => mod2.stage === square.stage && !!mod2.shed === square.shed && modOffered(mod2.id));

const elementById = (id: string) => document.getElementById(id)!;
const panel = elementById('shop'), title = elementById('shopTitle'), rows = elementById('shopRows'), tabsEl = elementById('shopTabs');
const pct = (factor: number) => (factor >= 1 ? '+' : '−') + Math.round(Math.abs(factor - 1) * 100) + '%';
const EFFECT = { price: 'Prices', customers: 'Customers', speed: 'Speed', growth: 'Rice growth' } as const;
const RING_EFFECT = { price: 'Bowl price', customers: 'Fans', speed: 'Crew', growth: 'Growth' } as const;

/** What a level of an upgrade is called: the marketing campaign, or just its level. */
function levelName(id: ModId, count: number) {
  const names = MOD[id].levels;
  return names ? names[Math.min(count, names.length) - 1] : `level ${count}`;
}

/** Buys the next level of an upgrade, if there's money for it. Returns whether it did. */
export function buyMod(id: ModId) {
  const cost = modCost(id);
  if (cost === null || wallet.money < cost || !modOffered(id) || !modOpen(id)) return false;
  wallet.money -= cost;
  mods[id]++;
  repriceFish(); repriceSushi();
  toast(`${MOD[id].name}: ${levelName(id, mods[id])}`, 'shop');
  levelUp();
  shown = '';
  requestSave();
  return true;
}

// ---------- the cookware shop's tree ----------
/** How a node stands: bought (or its line full), shop.current sale, waiting shop.current another bought first, or behind a fight not won. */
type NodeState = 'done' | 'open' | 'needs' | 'boss';
/** What's still to win before a band opens: shop.current its nodes, and shop.current the Buy button under the tree (so the line beside it
 *  is left for what the thing does, all of it: report 30). */
function gateWhy(group: number) {
  const { face } = GATES[group];
  return { tag: `🔒 ${face}`, lock: group === 1 ? '🔒 Practice fight' : `🔒 Beat ${face}` };
}
/** One thing the shop sells, as its node and the line under the tree show it: the ring's next level of an upgrade, or
 *  a room's upgrade (or the buyout, sold at Mr. Fugu's office, at the end of the tree). */
interface Item {
  key: string; icon: string; name: string; desc: string; tag: string; sale: boolean; done?: boolean; cost: number | null; buy: () => boolean;
  /** Behind a fight not won: what the Buy button says instead. */
  lock?: string;
  state: NodeState;
  /** Its name shop.current its node: a ring level's effect, a tile's short name. */
  label: string;
  /** A ring level's level now. */
  level?: number;
  /** A line's machines: how many it has of how many (the node's dots). */
  pips?: [number, number];
  /** A room's upgrade: its tile, its place in the tree and the gate it's behind. */
  tile?: Tile; place?: Place; gate?: number;
}
function modItem(mod2: (typeof MODS)[number]): Item {
  const cost = modCost(mod2.id), now = boost(mod2.id), lv = mods[mod2.id];
  const then = mod2.add ? now + mod2.per - 1 : now * mod2.per, what = mod2.kind === 'speed' ? 'Crew' : RING_EFFECT[mod2.kind];
  // (its next level behind a boss not beaten yet: locked, saying who)
  const shut = cost !== null && !modOpen(mod2.id), gate = levelGate(lv + 1);
  const next = `${mod2.levels ? levelName(mod2.id, lv + 1) + ': ' : ''}${what} ${pct(now)} → ${pct(then)}`;
  return {
    key: 'mod:' + mod2.id, icon: mod2.icon, name: cost === null ? `${mod2.name} · ${levelName(mod2.id, lv)}` : `${mod2.name} ${lv + 1}`, label: what, level: lv,
    desc: cost === null ? `${what} ${pct(now)} · fully upgraded` : next,
    tag: cost === null ? 'Max' : shut ? gateWhy(gate).tag : chips({ dollars: cost, up: true }), lock: shut ? gateWhy(gate).lock : undefined,
    sale: cost !== null && !shut, done: cost === null, cost, buy: () => buyMod(mod2.id),
    state: cost === null ? 'done' : shut ? 'boss' : 'open',
  };
}
function tileItem(tile2: Tile): Item {
  const place = PLACES[tile2.id] ?? {}, gate = gateOf(tile2), count = tile2.line ? currentFight().lines[tile2.line].n : 0, label = place.label ?? tile2.name;
  const state: NodeState = tile2.done ? 'done' : !gateOpen(gate) ? 'boss' : tile2.needs && !isDone(tile2.needs) ? 'needs' : offered(tile2) ? 'open' : 'boss';
  const need = tile2.needs ? tiles.find(x => x.id === tile2.needs) : undefined, needName = need ? PLACES[need.id]?.label ?? need.name : '';
  const lower = (text2: string) => text2.charAt(0).toLowerCase() + text2.slice(1);
  return {
    key: 'tile:' + tile2.id, icon: tile2.icon, name: tile2.line ? `${label} ${count}/${MAX_MACHINES}` : label, label, tile: tile2, place, gate, state,
    desc: state === 'done' ? (tile2.line ? `The ${NAME[tile2.line]} line is full` : tile2.desc) : state === 'needs' ? `Buy the ${lower(needName)} first`
      : state === 'open' && tile2.gold ? "At Mr. Fugu's office" : tile2.desc,
    tag: state === 'done' ? (tile2.line ? 'Max' : '✓') : state === 'boss' ? gateWhy(gate).tag : chips({ dollars: tile2.cost, up: true }),
    lock: state === 'boss' ? gateWhy(gate).lock : undefined,
    sale: state === 'open' && !tile2.gold, done: state === 'done', cost: tile2.cost,
    buy: () => { if (tile2.gold) return false; const ok = buyFromMenu(tile2); if (ok) requestSave(); return ok; },
    pips: tile2.line ? [count, MAX_MACHINES] : undefined,
  };
}
/** Everything the shop sells, in its place whatever's bought (so the tree keeps its shape): the ring's three levels,
 *  then the rooms' upgrades and the buyout. */
const treeTiles = () => tiles.filter(tile2 => tile2.stage === 3 && PLACES[tile2.id]);
function benchItems(square: Square): { levels: Item[]; nodes: Item[]; items: Item[] } {
  const levels = sold(square).map(modItem), nodes = treeTiles().map(tileItem);
  return { levels, nodes, items: [...levels, ...nodes] };
}
/** With a mouse there's room for the whole road: a wide board, a column a gate (Start, the practice fight, the five
 *  bosses) and a row a room, its things bought with a click shop.current their price. On a touch screen, a ladder down the
 *  bottom sheet: a column a room, a bar a gate, a node picked with a tap and bought with the Buy button under it. */
const boardMode = () => !touchBuy();
/** The board's sizes, in pixels: the rooms' column, a gate's column, a node, the gates' heads, the gap between rows. */
const BOARD = { lane: 64, col: 156, w: 148, h: 54, head: 50, gap: 6 };
/** The ladder's: a node, a gate's bar, the gap between rows (across, it's a fifth of the sheet a room). */
const LADDER = { h: 80, bar: 30, gap: 8 };
/** The line under the mouse, which E buys and the line under the tree describes. */
let hovered = '';
/** The node picked by a thumb, to show what it does and buy it: by default the first there are the chips for. */
let picked = '';
const canBuy = (it: Item) => it.sale && it.cost !== null && wallet.money >= it.cost;
const purseEl = elementById('shopPurse'), keysEl = elementById('shopKeys'), pickEl = elementById('shopPick');
/** A gate's look: won (stamped), the next fight (red), or later (dark). */
const gateLook = (group: number) => (gateOpen(group) ? 'won' : group === nextGate() ? 'next' : 'later');
const div = (cls: string, css: Partial<CSSStyleDeclaration> = {}) => { const element = document.createElement('div'); element.className = cls; Object.assign(element.style, css); return element; };
/** A node: its icon, its name (a line's machines as dots under it) and its price, which a mouse clicks to buy it. */
function nodeEl({ it, board }: { it: Item; board: boolean }) {
  const button = document.createElement(board ? 'div' : 'button');
  if (!board) { (button as HTMLButtonElement).type = 'button'; button.setAttribute('aria-pressed', String(it.key === picked)); }
  button.className = `node ${it.state}${it.state === 'boss' || it.state === 'needs' ? ' locked' : ''}${it.tile?.gold ? ' gold' : ''}${it.level !== undefined ? ' lv' : ''}`;
  button.dataset.key = it.key;
  if (it.tile) button.dataset.tile = it.tile.id; else button.dataset.mod = it.key.slice(4);
  // (the price, and a line's dots beside it: under the name shop.current the board, under each other shop.current the ladder)
  button.innerHTML = `<span class="ic" aria-hidden="true"></span><span class="txt"><b></b></span><span class="foot">${board ? '<button type="button" class="cost"></button>' : '<span class="cost"></span>'}</span>`;
  button.children[0].textContent = it.icon;
  const name = button.children[1].children[0] as HTMLElement;
  name.textContent = it.label;
  if (it.level !== undefined) { const element = document.createElement('small'); element.textContent = `Level ${it.level}`; button.children[1].append(element); }
  if (it.pips) {
    const [count, max] = it.pips, dots = document.createElement('span');
    dots.className = 'pips'; dots.setAttribute('role', 'img'); dots.setAttribute('aria-label', `${count} of ${max}`);
    for (let i = 0; i < max; i++) { const element2 = document.createElement('i'); if (i < count) element2.className = 'on'; dots.append(element2); }
    button.children[2].append(dots);
  }
  if (it.state === 'done' && !it.pips && it.level === undefined) { const tick = document.createElement('span'); tick.className = 'tick'; tick.textContent = '✓'; tick.setAttribute('aria-hidden', 'true'); button.append(tick); }
  const element3 = button.querySelector('.cost')!;
  element3.textContent = it.tag;
  if (board) {
    const second = element3 as HTMLButtonElement;
    second.dataset.key = it.key; second.disabled = !canBuy(it);
    second.setAttribute('aria-label', it.sale ? `Buy ${it.name}, ${it.tag}` : `${it.name}: ${it.tag}`);
  } else button.setAttribute('aria-label', `${it.name}: ${it.tag}`);
  button.classList.toggle('can', canBuy(it));
  return button;
}
/** A line from the node a node needs to it: gold once it's bought, lit while it's shop.current sale, dashed while it waits. */
function edgeEl(it: Item, css: Partial<CSSStyleDeclaration>) {
  return div(`edge ${it.state === 'done' ? 'gold' : it.state === 'open' ? 'lit' : 'dim'}`, css);
}
/** The ring's three levels, a strip above the tree. */
function levelStrip(levels: Item[], board: boolean) {
  const element = div('levels');
  element.append(...levels.map(it => nodeEl({ it, board })));
  return element;
}
/** The board: the gates' heads along the top (stuck there as it scrolls), a row a room, and the buyout at the end. */
function boardEl(nodes: Item[]) {
  const end = BOARD, rowsOf = LANES.map(left2 => 1 + Math.max(0, ...nodes.filter(i => i.place?.lane === left2.id).map(i => i.place?.sub ?? 0)));
  const top: number[] = [];
  let y = 6;
  rowsOf.forEach((count, i) => { top[i] = y; y += count * (end.h + end.gap) + 6; });
  const winner = end.lane + GATES.length * end.col, height2 = y;
  const head = div('treeHead', { width: winner + 'px', height: end.head + 'px' }), body = div('treeBody', { width: winner + 'px', height: height2 + 'px' });
  GATES.forEach((gate2, i) => {
    const look = i === 0 ? 'start' : gateLook(i), x = end.lane + i * end.col, element = div(`gate ${look}`, { left: x + 4 + 'px', width: end.col - 8 + 'px', height: end.head - 6 + 'px' });
    element.dataset.gate = String(i);
    element.innerHTML = '<span class="face" aria-hidden="true"></span><span class="nm"></span>';
    element.children[0].textContent = gate2.face;
    element.children[1].textContent = look === 'next' ? `Next: ${gate2.name}` : look === 'later' ? `🔒 ${gate2.name}` : gate2.name;
    if (look === 'won') { const hTMLSpanElement = document.createElement('span'); hTMLSpanElement.className = 'hanko'; hTMLSpanElement.textContent = '勝'; hTMLSpanElement.setAttribute('aria-label', 'beaten'); element.children[0].append(hTMLSpanElement); }
    head.append(element);
    if (look === 'next' || look === 'later') body.append(div('shade', { left: x + 3 + 'px', width: end.col - 6 + 'px', top: '2px', height: height2 - 4 + 'px' }));
    if (i > 0) body.append(div(`gateLine${look === 'next' ? ' next' : ''}`, { left: x + 'px', top: '0', height: height2 + 'px' }));
  });
  LANES.forEach((left2, i) => {
    const element = div('laneName', { left: '0', width: end.lane - 6 + 'px', top: top[i] + (rowsOf[i] * (end.h + end.gap) - end.gap) / 2 - 18 + 'px' });
    element.innerHTML = '<span class="ic" aria-hidden="true"></span><span></span>';
    element.children[0].textContent = left2.icon; element.children[1].textContent = left2.name;
    body.append(element);
  });
  const at = new Map<string, { x: number; y: number }>();
  for (const it of nodes) {
    const li = it.place?.lane ? LANES.findIndex(left2 => left2.id === it.place!.lane) : 2;
    const x = end.lane + it.gate! * end.col + (end.col - end.w) / 2;
    const yy = it.place?.lane ? top[li] + (it.place.sub ?? 0) * (end.h + end.gap) : top[li] + (rowsOf[li] * (end.h + end.gap) - end.gap - end.h) / 2;
    at.set(it.tile!.id, { x, y: yy });
  }
  for (const it of nodes) {
    const from = it.place?.from && at.get(it.place.from), to = at.get(it.tile!.id)!;
    if (!from) continue;
    body.append(from.x === to.x
      ? edgeEl(it, { left: from.x + end.w / 2 - 1.5 + 'px', top: from.y + end.h + 'px', width: '3px', height: to.y - from.y - end.h + 'px' })
      : edgeEl(it, { left: from.x + end.w + 'px', top: to.y + end.h / 2 - 1.5 + 'px', width: to.x - from.x - end.w + 'px', height: '3px' }));
  }
  for (const it of nodes) {
    const point = at.get(it.tile!.id)!, button = nodeEl({ it, board: true });
    Object.assign(button.style, { left: point.x + 'px', top: point.y + 'px', width: end.w + 'px', height: end.h + 'px' });
    body.append(button);
  }
  tree0 = { w: winner, h: end.head + height2 };
  return { els: [head, body], jump: () => {} };
}
/** The ladder: the rooms' names along the top (stuck there as it scrolls), then a band a gate, each under its bar. */
function ladderEl(nodes: Item[]) {
  const loser = LADDER, head = div('treeHead');
  LANES.forEach((left2, i) => {
    const element = div('laneName', { left: i * 20 + '%', width: '20%' });
    element.innerHTML = '<span class="ic" aria-hidden="true"></span><span></span>';
    element.children[0].textContent = left2.icon; element.children[1].textContent = left2.name;
    head.append(element);
  });
  const body = div('treeBody'), band: number[] = [], at = new Map<string, { col: number; y: number }>();
  let y = 6;
  GATES.forEach((gate2, i) => {
    if (i > 0) {
      const look = gateLook(i), bar = div(`bar ${look}`, { top: y + 'px', height: loser.bar - 6 + 'px' });
      bar.dataset.gate = String(i);
      bar.textContent = look === 'won' ? `${gate2.face} ${gate2.name}` : look === 'next' ? (i === 1 ? `🔒 Win the practice fight ${gate2.face}` : `🔒 Beat ${gate2.name} ${gate2.face}`) : `🔒 ${gate2.name} ${gate2.face}`;
      if (look === 'won') { const hTMLSpanElement = document.createElement('span'); hTMLSpanElement.className = 'hanko'; hTMLSpanElement.textContent = '勝'; hTMLSpanElement.setAttribute('aria-label', 'beaten'); bar.append(hTMLSpanElement); }
      body.append(bar);
      y += loser.bar;
    }
    band[i] = y;
    const here = nodes.filter(item => item.gate === i);
    for (const it of here) at.set(it.tile!.id, { col: it.place?.lane ? LANES.findIndex(left2 => left2.id === it.place!.lane) : -1, y: y + (it.place?.sub ?? 0) * (loser.h + loser.gap) });
    y += (here.length ? 1 + Math.max(0, ...here.map(item => item.place?.sub ?? 0)) : 0) * (loser.h + loser.gap) + 4;
  });
  body.style.height = y + 'px';
  for (const it of nodes) {
    const from = it.place?.from && at.get(it.place.from), to = at.get(it.tile!.id)!;
    if (from) body.append(edgeEl(it, { left: `calc(${to.col * 20 + 10}% - 1.5px)`, top: from.y + loser.h + 'px', width: '3px', height: to.y - from.y - loser.h + 'px' }));
  }
  for (const it of nodes) {
    const point = at.get(it.tile!.id)!, button = nodeEl({ it, board: false });
    Object.assign(button.style, point.col < 0 ? { left: 'calc(30% + 3px)', width: 'calc(40% - 6px)' } : { left: `calc(${point.col * 20}% + 3px)`, width: 'calc(20% - 6px)' }, { top: point.y + 'px', height: loser.h + 'px' });
    body.append(button);
  }
  // (it opens at the newest band, with the bar above it in view)
  return { els: [head, body], jump: (tree: HTMLElement) => { tree.scrollTop = Math.max(0, band[Math.max(0, nextGate() - 1)] - loser.bar - 34); } };
}
/** The board's own size, before it's shrunk to fit. */
let tree0 = { w: 0, h: 0 };
/** The board never scrolls: it's shrunk to fit what the screen leaves it (the panel's tallest, less its title, the
 *  ring's levels and the line under it), across and down. */
function fitBoard() {
  const tree = rows.querySelector<HTMLElement>('.tree');
  if (!tree || !panel.classList.contains('board') || panel.hidden || !panel.offsetHeight) return;
  const top = parseFloat(getComputedStyle(panel).top) || 76, room = viewSize.h - top - 16;
  tree.style.display = 'none';
  const rest = panel.getBoundingClientRect().height + 8, across = panel.clientWidth - 20;
  tree.style.display = '';
  const factor = Math.min(1, (room - rest - 4) / tree0.h, across / tree0.w);
  tree.style.width = tree0.w + 'px';
  tree.style.zoom = String(Math.max(0.4, factor));
}
addEventListener('resize', fitBoard);
/** Whether the next build of the tree scrolls to the newest band (shop.current opening it), or keeps its scroll. */
let jump = true;
/** The shop's tree, the same shape whatever's bought: the ring's levels, the tree, and under it the line for the node
 *  under the mouse (or picked): what it does, and its Buy button. */
function renderBench(square: Square) {
  const board = boardMode();
  panel.classList.toggle('board', board); panel.classList.toggle('ladder', !board);
  title.textContent = square.title;
  tabsEl.hidden = true;
  rows.classList.remove('cards');
  const { levels, nodes, items } = benchItems(square);
  if (!board && !items.some(it => it.key === picked)) picked = (items.find(canBuy) ?? items.find(x => x.state === 'open') ?? items[0])?.key ?? '';
  const old = rows.querySelector<HTMLElement>('.tree'), keep = old && !jump ? [old.scrollTop, old.scrollLeft] : null;
  const tree = div('tree'), drawn = board ? boardEl(nodes) : ladderEl(nodes);
  tree.append(...drawn.els);
  rows.replaceChildren(levelStrip(levels, board), tree);
  if (board) fitBoard();
  else if (keep) { tree.scrollTop = keep[0]; tree.scrollLeft = keep[1]; } else drawn.jump(tree);
  jump = false;
  pickEl.hidden = false;
  pickEl.replaceChildren();
  const txt = document.createElement('div'); txt.className = 'what';
  txt.innerHTML = '<b></b><span></span>';
  const buy = document.createElement('button');
  buy.type = 'button'; buy.className = 'buy';
  pickEl.append(txt, buy);
  shownPick = '';
  syncBench(square);
}
/** The item the line under the tree is about: the node under the mouse, or picked by a thumb (else the first there
 *  are the chips for). */
function pickedItem(items: Item[]) {
  const want = boardMode() ? hovered : picked;
  return items.find(x => x.key === want) ?? (boardMode() ? items.find(canBuy) ?? items.find(x => x.state === 'open') : undefined);
}
/** What the line under the tree shows, to rewrite it only when it changes. */
let shownPick = '';
/** What changes with the chips: which nodes can be bought now, the purse, and the line under the tree. */
function syncBench(square: Square) {
  const { items } = benchItems(square), byKey = new Map(items.map(it => [it.key, it]));
  for (const element of rows.querySelectorAll<HTMLElement>('.node[data-key]')) {
    const it = byKey.get(element.dataset.key!), can = !!it && canBuy(it);
    if (element.classList.contains('can') !== can) element.classList.toggle('can', can);
    const button = element.querySelector<HTMLButtonElement>('button.cost');
    if (button && button.disabled === can) button.disabled = !can;
  }
  const purse = chips({ dollars: wallet.money });
  if (purseEl.textContent !== purse) purseEl.textContent = purse;
  const it = pickedItem(items), buy = pickEl.querySelector<HTMLButtonElement>('.buy');
  const key = it ? `${it.key}|${it.name}|${it.desc}|${it.tag}|${it.lock}|${it.state}` : '';
  if (key !== shownPick && buy) {
    shownPick = key;
    const what = pickEl.querySelector('.what')!;
    what.children[0].textContent = it?.name ?? ''; what.children[1].textContent = it?.desc ?? '';
    buy.textContent = !it ? '' : it.state === 'done' ? (it.pips || it.level !== undefined ? 'Max' : 'Done ✓') : it.tile?.gold && it.state === 'open' ? 'At his office' : it.sale ? `Buy · ${it.tag}` : it.state === 'needs' ? '🔒' : it.lock ?? it.tag;
    buy.hidden = !it;
  }
  if (buy) { const off = !it || !canBuy(it); if (buy.disabled !== off) buy.disabled = off; }
}
rows.addEventListener('click', event => {
  if (!shop.current?.bench) return;
  const element = event.target as HTMLElement, node = element.closest<HTMLElement>('.node[data-key]');
  if (!node) return;
  // (a computer's board: a click shop.current a node, its price or not, buys it; a touch screen's ladder: a tap picks it)
  if (boardMode()) {
    const it = benchItems(shop.current).items.find(x => x.key === node.dataset.key);
    if (it && canBuy(it) && it.buy()) { built = ''; syncRows(shop.current); }
    return;
  }
  picked = node.dataset.key!;
  built = '';
  syncRows(shop.current);
});
rows.addEventListener('pointerover', event => { hovered = (event.target as HTMLElement).closest<HTMLElement>('.node[data-key]')?.dataset.key ?? ''; });
rows.addEventListener('pointerleave', () => { hovered = ''; });
pickEl.addEventListener('click', event => {
  const button = (event.target as HTMLElement).closest<HTMLButtonElement>('.buy');
  if (!button || button.disabled || !shop.current?.bench) return;
  const it = pickedItem(benchItems(shop.current).items);
  if (it && canBuy(it) && it.buy()) { built = ''; syncRows(shop.current); }
});
/** The Shop button's badge: how many things there are the chips for. */
function syncCount(square: Square) {
  const count = benchItems(square).items.filter(canBuy).length, text = count ? String(count) : '';
  if (countEl.textContent !== text) countEl.textContent = text;
}
/** On a touch screen the shop's tree opens folded: no panel, just a round Shop button where the Buy button goes, out
 *  of the way of a thumb coming down to walk off, until it's tapped (or E). With a mouse it opens whole. Either way the
 *  big red ✕ in its corner folds it away to the Shop button (and so does Esc), to see the cellar past the board. */
let unfolded = false;
const craftEl = elementById('craft'), countEl = elementById('craftN'), shutEl = elementById('shopShut');
function fold(open: boolean) {
  unfolded = open;
  panel.hidden = !open; craftEl.hidden = open; shutEl.hidden = !open;
  built = ''; jump = true;
}
craftEl.addEventListener('click', () => fold(true));
shutEl.addEventListener('click', () => fold(false));
window.addEventListener('keydown', event => { if (event.key === 'Escape' && shop.current?.bench && unfolded) fold(false); });
/** What the tree shows: each node's state and price, and the gates won (for rebuilding it). */
const treeKey = () => treeTiles().map(tile2 => `${tile2.id}${tile2.done ? '+' : offered(tile2) ? '' : '-'}${tile2.cost}`).join() + currentFight().beaten + practiceDue() + MACH.rice[0].cap;

// ---------- panel ----------
/** One row per upgrade sold shop.current square `q`: what the next level does, and its price shop.current a button. */
function renderRows(square: Square) {
  purseEl.hidden = !square.bench; keysEl.hidden = !(square.bench && boardMode());
  if (square.bench) { renderBench(square); return; }
  panel.classList.remove('board', 'ladder');
  rows.classList.remove('cards');
  pickEl.hidden = true;
  title.textContent = square.title;
  rows.replaceChildren(...sold(square).map(mod2 => modRow(mod2, square.stage)));
}
/** One row for an upgrade's next level: what it does, and its price shop.current a button. */
function modRow(mod2: (typeof MODS)[number], stageN: StageN) {
  {
    const cost = modCost(mod2.id), now = boost(mod2.id), lv = mods[mod2.id];
    const button = document.createElement('button');
    button.type = 'button'; button.className = 'mod'; button.dataset.mod = mod2.id;
    button.disabled = cost === null || wallet.money < cost;
    const what = mod2.kind === 'speed' ? ['Fish, chop, runners', 'Kitchen', 'Training'][stageN - 1] : stageN === 3 ? RING_EFFECT[mod2.kind] : EFFECT[mod2.kind];
    const then = mod2.add ? now + mod2.per - 1 : now * mod2.per;
    const next = cost === null ? `${what} ${pct(now)} · fully upgraded` : `${what} ${pct(now)} → ${pct(then)}`;
    const head = cost === null ? `${mod2.name} · ${levelName(mod2.id, lv)}` : `${mod2.name} · ${mod2.levels ? 'next: ' + levelName(mod2.id, lv + 1) : 'level ' + (lv + 1)}`;
    button.innerHTML = '<span class="ic"></span><span class="txt"><b></b><span></span></span><span class="cost"></span>';
    button.children[0].textContent = mod2.icon;
    button.children[1].children[0].textContent = head;
    button.children[1].children[1].textContent = next;
    button.children[2].textContent = cost === null ? 'Max' : stageN === 3 ? chips({ dollars: cost, up: true }) : price(cost);
    return button;
  }
}
/** Which square's rows are built, at which levels. */
let built = '';
/**
 * Keeps the rows current without rebuilding them while the money ticks over, which would be most frames (and a button
 * replaced mid-tap loses its click): only a new level, an upgrade coming shop.current sale, or another square rebuilds them.
 */
function syncRows(square: Square) {
  const key = square.title + (square.bench ? (boardMode() ? 'board' : 'ladder' + picked) + treeKey() : '') + MODS.map(mod2 => modOffered(mod2.id) ? mods[mod2.id] : '-').join();
  if (square.bench) syncCount(square);
  if (key !== built) { built = key; renderRows(square); return; }
  if (square.bench) { syncBench(square); return; }
  const tiles: Tile[] = [];
  for (const button of rows.children as HTMLCollectionOf<HTMLButtonElement>) {
    let off: boolean;
    if (button.dataset.tile) { const tile2 = tiles.find(x => x.id === button.dataset.tile)!; off = tile2.done || !offered(tile2) || wallet.money < tile2.cost; }
    else if (button.dataset.mod) { const cost = modCost(button.dataset.mod as ModId); off = cost === null || wallet.money < cost; }
    else continue;
    if (button.disabled !== off) button.disabled = off;
  }
}
rows.addEventListener('click', event => {
  if (shop.current?.bench) return;
  const button = (event.target as HTMLElement).closest<HTMLButtonElement>('[data-mod]');
  if (button && !button.disabled && shop.current && buyMod(button.dataset.mod as ModId)) syncRows(shop.current);
});

// ---------- overview ----------
const overview = elementById('mods');
let shown = '';
/**
 * The modifiers in play this stage: each upgrade's effect, with Customers counting the rating in too (×0.6 at ★1 to
 * ×1.4 at ★5), as customers arrive at marketing × rating.
 */
function modifiers(): [icon: string, label: string, factor: number][] {
  if (stage.n === 1) return [['🐟', 'Prices', boost('fillets')], ['📣', 'Customers', boost('marketing') * demand()], ['💪', 'Speed', boost('training')]];
  // stage 3 has no rating: fixing up the arena alone brings the fans
  if (stage.n === 3) return [['🏷️', 'Bowl price', boost('bowls')], ['📣', 'Fans', boost('street')], ['🧑‍🍳', 'Crew', boost('cellarcrew')]];
  const out: [string, string, number][] = [['🍣', 'Prices', sushiBoost()], ['📣', 'Customers', boost('promo') * demand()], ['🧑‍🍳', 'Kitchen', boost('crew')]];
  if (shedYard.open) out.push(['🌿', 'Rice growth', boost('fertilizer')]);
  return out;
}
function renderOverview() {
  const list = modifiers(), key = list.map(radius => radius.join()).join('|');
  if (key === shown) return;
  shown = key;
  overview.replaceChildren(...list.map(([icon, label, factor]) => {
    const row = document.createElement('div');
    row.className = 'row';
    row.innerHTML = '<span class="i"></span><span></span><b></b>';
    row.children[0].textContent = icon;
    row.children[1].textContent = label;
    row.children[2].textContent = pct(factor);
    row.children[2].className = factor > 1.0005 ? 'up' : factor < 0.9995 ? 'down' : '';
    return row;
  }));
}

/** Whether buy (E) was held last frame: a square buys once per press, not every frame it's held. */
let held = false;
/**
 * Opens the panel while the player stands shop.current a square that's in place, and keeps it and the overview current. On a
 * square that sells just one upgrade (the shed), pressing buy buys its next level too.
 */
export function updShop() {
  const point = player.g.position;
  let here: Square | null = null;
  SQUARES.forEach((square, i) => {
    const live = active(square);
    pads[i].mesh.visible = live;
    if (live && Math.abs(point.x - square.x) < HALF && Math.abs(point.z - square.z) < HALF) here = square;
  });
  if (here !== shop.current) {
    shop.current = here;
    panel.hidden = !shop.current;
    // (the bench's menu leaves the camera where it is: ui.ts's keepInSight slides the view for the rest)
    panel.dataset.still = (shop.current as Square | null)?.bench ? '1' : '';
    tabsEl.hidden = true;
    if ((shop.current as Square | null)?.bench) fold(boardMode());
    else { craftEl.hidden = shutEl.hidden = true; unfolded = false; }
    built = ''; jump = true;
  }
  const bench = !!(shop.current as Square | null)?.bench;
  if (bench) for (const menuRoom of MENU_ROOMS) menuSeen.add(menuRoom);
  // while what was just bought has the camera, the menu (and its Shop button) steps out of the way; E still buys (the
  // spotlight goes straight shop.current over to the next one, spotlight.ts), as the shed's square sells a level a press
  const away = spotOn();
  panel.classList.toggle('away', away); craftEl.classList.toggle('away', away);
  const press = buyHeld() && !held;
  held = buyHeld();
  if (shop.current && press) {
    if (bench && !unfolded) fold(true);
    else if (bench) {
      // E buys the picked node (with a mouse, the one under it), or else the first there are the chips for
      const { items } = benchItems(shop.current), want = boardMode() ? hovered : picked;
      const it = items.find(x => x.key === want && canBuy(x)) ?? items.find(canBuy);
      if (it && it.buy()) built = '';
    } else {
      const only = sold(shop.current);
      if (only.length === 1) buyMod(only[0].id);
    }
  }
  // every frame: the money changes most frames, and an upgrade comes shop.current sale with a hire (crew training)
  if (shop.current) syncRows(shop.current);
  renderOverview();
}
