import { marketLeftovers as drainMarket } from './ecs/handover';
import {createTraffic, Driver, windows, type WindowId} from './ecs/traffic';
import {gameSession} from './ecs/session';
import {backpack} from './ecs/crew';
import { Calm } from './ecs/progress';
import { gameWorld } from './ecs/session';
import { project } from './ecs/project';
import type { Entity } from './vendor/koota/index';
import { Order, CounterState, Lineup } from './ecs/service';
import { bindWalker } from './actorView';

// Counters and the customers who queue at them. Stage 1 has the walk-up fish counter and the sled window, where
// snowmobiles buy fish in bulk; both close at the stage-up, and the sled window stays up, shut, with a sign for the
// takeout to come till the takeout kiosk opens. Stage 2 has the takeout kiosk by the restaurant,
// where snowmobiles buy boxes of sushi. Each road has a lane each way: customers keep to the one by their counter,
// and now and then someone comes the other way up the far lane and drives on by.
import { BoxGeometry, Group, Mesh, MeshBasicMaterial, Object3D, PlaneGeometry, Sprite, SpriteMaterial, Vector3 } from 'three';
import { drawBubble, moodMat, newMoodSprite, patienceStep, type OrderIcon } from './bubble';
import { animPerson, makeSled, PARKAS, Person } from './characters';
import { decal, drawPad } from './decals';
import { drawIcon } from './icons';
import { boost, FISH_PRICE, priced } from './economy';
import { KIOSK } from './hall';
import { glint } from './fx';
import { carrySlot, Holder, type Slot } from './holder';

import { detail, quietly } from './kit';
import { groundY } from './layout';
import { playerPosition, player } from './player';
import { stall } from './props';


import { boop, honk, review, till } from './sfx';
import { canvasTex, FONT, mesh, rr, scene, type CanvasTex } from './render';
import { popStars, popText } from './ui';
import { FY, money, pick, V } from './util';
import { crowd } from './wardrobe';
import { gapLogs } from './world';

export interface Customer {
  readonly entity?: Entity;
  readonly position?: Vector3;
  g: Group;
  want: number;
  got: number;
  h: number;
  speed: number;
  isSled: boolean;
  moving: boolean;
  arrived: boolean;
  /** Has reached the queue; patience runs from then until served. */
  queued: boolean;
  /** Seconds spent waiting in the queue. */
  wait: number;
  payT: number;
  bubble: Sprite;
  bt: CanvasTex;
  /** What the bubble was last drawn with (items left and patience step), to skip needless redraws. */
  drawn: number;
  /** Face shown over customers further back once they're getting impatient. */
  mood: Sprite;

  hands: Holder;
  /** A driver's seconds held up by the player in the road ahead, and whether it's stopped this frame (for anyone behind). */
  held: number;
  stopped: boolean;

}

interface CounterSpec {
  /** Price per item, for items that don't carry their own (fish; boxes carry theirs). */
  price: number;
  /** Where fish is dropped off for it (the stage 1 counters; the kiosk is stocked by the chefs). */
  dropPos?: Vector3;
  key: WindowId;
  maxQ: number;
  patience: number;
  enabled: boolean;
  isSled: boolean;
  icon: OrderIcon;
  cashPos: Vector3;
  stockSlot: Slot;
}

export interface Counter extends CounterSpec {
  queue: Customer[];
  spawnT: number;
  /** Seconds till the next driver on the far lane. */
  passT: number;
  serveT: number;
  /** The counter itself, and its drop-off marking. */
  meshes: Object3D[];
  stock: Holder;
  cash: Holder;
}

function makeCounter(o: CounterSpec, stockCap: number): Counter {
  const counter: Counter = {
    ...o, queue: [], spawnT: 1, passT: 5, serveT: 0, meshes: [],
    stock: new Holder(o.stockSlot, stockCap),
    cash: new Holder(i => {
      const j = i % 6;
      return V(o.cashPos.x + ((j % 2) - 0.5) * 0.44, FY + 0.03 + Math.floor(i / 6) * 0.065, o.cashPos.z + (Math.floor(j / 2) - 1) * 0.28);
    }, 90),
  };
  counter.stock.entity.add(CounterState, Lineup);
  const lineup=counter.stock.entity.get(Lineup)!;
  Object.defineProperty(counter,'queue',{get:()=>lineup.customers.map(e=>buyers.get(e)!)});
  const data = counter.stock.entity.get(CounterState)!;
  data.price = o.price; data.maxQ=o.maxQ; data.patience=o.patience; data.enabled = o.enabled;
  return project(counter, data);
}

/** Puts a counter's meshes in the scene, hidden unless it's open. */
function place(C: Counter, ...ms: Object3D[]) {
  for (const m of ms) { if (!m.parent) scene.add(m); m.visible = C.enabled; C.meshes.push(m); }
}
/**
 * A counter `len` long and `depth` deep, its top in `top`'s colour, standing at (x, z) and turned `ry` (its customers on
 * its +z side before the turn). Low: two boxes. High: a fish stall (props.ts).
 */
function counterModel(len: number, depth: number, top: number, x: number, z: number, ry: number) {
  const body = mesh(new BoxGeometry(len, 0.9, depth), 0xE8F1F6, 0, 0.45, 0, true);
  const lid = mesh(new BoxGeometry(len + 0.1, 0.08, depth + 0.1), top, 0, 0.9, 0, true);
  const [g, low, high] = quietly(() => [new Group(), new Group(), stall(len, depth, top).mesh()]);
  g.position.set(x, FY, z); g.rotation.y = ry;
  low.add(body, lid);
  g.add(low, high);
  detail(low, high);
  return g;
}
function dropPad(at: Vector3, icon: string) {
  const d = decal(1.9, (c, w, h) => drawPad(c, w, h, icon));
  d.mesh.position.set(at.x, FY + 0.01, at.z);
  return d.mesh;
}

/** The walk-up fish counter in the gap of the south fence, where the game starts out. */
export const C1 = makeCounter({
  key:'counter', ...windows.counter, enabled: true, isSled: false, icon: 'fish',
  dropPos: V(3, FY, 6.65), cashPos: V(5.3, 0, 6.55),
  stockSlot: i => {
    const j = i % 6;
    return V(3 + ((j % 3) - 1) * 0.45, FY + 0.94 + Math.floor(i / 6) * 0.085, 7.95 + (Math.floor(j / 3) - 0.5) * 0.42);
  },
}, 48);
place(C1, counterModel(2.2, 0.9, 0x5FA8C8, 3, 7.95, 0), dropPad(C1.dropPos!, '🐟'));

/**
 * The sled window in the east fence (the 'sled' unlock): snowmobiles on the road buy fish in bulk. They come up the
 * road from the south, and the far lane's traffic goes down it.
 */
const WIN1 = { x: 7.95, z: -1 };
export const SLED = makeCounter({
  key:'sled', ...windows.sled, enabled: false, isSled: true, icon: 'fish',
  dropPos: V(6.55, FY, -1), cashPos: V(6.55, 0, 1.25),
  stockSlot: i => {
    const j = i % 6;
    return V(WIN1.x + ((j % 2) - 0.5) * 0.4, FY + 0.94 + Math.floor(i / 6) * 0.085, WIN1.z + (Math.floor(j / 2) - 1) * 0.42);
  },
}, 48);
place(SLED, counterModel(2.2, 0.9, 0xF2B33D, WIN1.x, WIN1.z, Math.PI / 2), dropPad(SLED.dropPos!, '🚗'));

/**
 * Stage 2's takeout kiosk, out by the road east of the restaurant; its cash lands just inside the east wall.
 * Snowmobiles come down the road from the north and queue back up it, clear of the crossing to her house; the far
 * lane's traffic comes up it.
 */
export const TAKEOUT = makeCounter({
  key:'takeout', ...windows.takeout, enabled: false, isSled: true, icon: 'box',
  cashPos: V(8.9, 0, KIOSK.z),
  stockSlot: i => {
    const j = i % 6;
    return V(KIOSK.x + ((j % 2) - 0.5) * 0.4, FY + 0.94 + Math.floor(i / 6) * 0.105, KIOSK.z + (Math.floor(j / 2) - 1) * 0.42);
  },
}, 24);
place(TAKEOUT, counterModel(KIOSK.len, 0.8, 0xF2B33D, KIOSK.x, KIOSK.z, Math.PI / 2));

export const COUNTERS = [C1, SLED, TAKEOUT];

/** Opens a counter: it starts taking customers, and its meshes show. Returns them for the pop-in. */
function open(C: Counter) {
  C.enabled = true;
  C.meshes.forEach(m => { m.visible = true; });
  return C.meshes;
}

/** Fine fillets: fish sells for more at both stage 1 counters. */
export function repriceFish() {
  C1.price = priced(FISH_PRICE.walk, boost('fillets'));
  SLED.price = priced(FISH_PRICE.sled, boost('fillets'));
}

/** The 'sled' unlock: opens the sled window in the fence. */
export function openSled() {
  gapLogs.forEach(l => { l.visible = false; });
  return open(SLED);
}

/** The 'kiosk' unlock (stage 2) opens the takeout kiosk by the road, and the old sled window comes down. */
export function openTakeout() {
  if (shut) { shut.visible = false; shut = null; }
  return open(TAKEOUT);
}

/** The old sled window, stood shut in stage 2 till the takeout kiosk opens (null once it's down, or if never built). */
let shut: Object3D | null = null;
/**
 * The stage-up: the sled window stays up by the dock's east edge, shut, with a sign on its counter for what's to come
 * (a player asked what became of the old business, report 15): "Sushi takeout · Coming soon". The takeout kiosk takes
 * over from it (`openTakeout`). Returns the sign, if the window was built, for the stage-up to bring in.
 */
export function shutSledWindow() {
  const stall = SLED.meshes[0];
  if (!stall.visible || shut) return null;
  const { tex } = canvasTex(320, 150, (c, w, h) => {
    c.fillStyle = '#C0392B'; rr(c, 4, 4, w - 8, h - 8, 18); c.fill();
    c.strokeStyle = '#F2C14E'; c.lineWidth = 6; rr(c, 12, 12, w - 24, h - 24, 12); c.stroke();
    c.fillStyle = '#FFF4E6'; c.beginPath(); c.arc(62, h / 2, 38, 0, Math.PI * 2); c.fill();
    drawIcon(c, '🥡', 62, h / 2, 54);
    // the two lines, each shrunk to fit beside the badge
    const line = (text: string, y: number, size: number, colour: string) => {
      c.font = `800 ${size}px ${FONT}`;
      const k = Math.min(1, 186 / c.measureText(text).width);
      c.save(); c.translate(206, y); c.scale(k, k);
      c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = colour; c.fillText(text, 0, 0);
      c.restore();
    };
    line('Sushi takeout', 58, 40, '#FFF4E6');
    line('Coming soon', 102, 36, '#F2C14E');
  });
  // a board on two legs, stood on the counter and turned to the camera (the window's turned a quarter, to the road)
  const sign = new Group();
  sign.position.y = 0.94; sign.rotation.y = SIGN_TURN - stall.rotation.y;
  // (lit by itself, as the restaurant's signs are, so it reads in the restaurant's shade)
  const board = new Mesh(new PlaneGeometry(1.6, 0.75), new MeshBasicMaterial({ map: tex }));
  board.position.y = 0.6;
  const back = mesh(new BoxGeometry(1.66, 0.81, 0.04), 0x7A1F17, 0, 0.6, -0.025, true);
  sign.add(board, back);
  for (const x of [-0.5, 0.5]) sign.add(mesh(new BoxGeometry(0.05, 0.25, 0.05), 0x5A3A22, x, 0.12, -0.03, true));
  stall.add(sign);
  shut = stall;
  return sign;
}
/** How the sign on the shut window is turned: square to the camera, which looks from the south-east (render.ts OFF). */
const SIGN_TURN = Math.atan2(5, 12);

// ---------- customers ----------
/** Customers on their way home, and drivers going by. */
export const leaving: Customer[] = [];

/** A customer for `C` at `at`, wanting `want` (none, for a driver going by). */
const buyers=new Map<Entity,Customer>();
function newCustomer(C: Counter, actor:Entity) {
  const want=actor.get(Order)!.want;
  const isSled = C.isSled;
  const g = isSled ? makeSled(pick(PARKAS), pick(PARKAS), crowd()) : new Person(pick(PARKAS), 'parka', crowd());
  scene.add(g);
  const bt = canvasTex(128, 128, (c, w, h) => drawBubble(c, w, h, want, 1, C.icon));
  const sp = new Sprite(new SpriteMaterial({ map: bt.tex, depthTest: false }));
  sp.scale.set(0.8, 0.8, 1); sp.position.set(0, isSled ? 2.0 : 1.75, 0); sp.renderOrder = 5; sp.visible = false;
  g.add(sp);
  const mood = newMoodSprite(isSled ? 1.75 : 1.55);
  g.add(mood);
  const c: Customer = {
    g, want, got: 0, h: 0, speed: isSled ? 5 : 2.4, isSled,
    moving: false, arrived: false, queued: false, wait: 0, payT: 0, bubble: sp, bt, drawn: -1, mood, held: 0, stopped: false,

    hands: new Holder(isSled
      // on the seat behind the driver, whichever way the sled is facing
      ? i => { const p = g.position, j = i % 2; return V(p.x + (j - 0.5) * 0.36, 0.66 + Math.floor(i / 2) * 0.105, p.z - Math.cos(c.h) * 0.52); }
      : i => carrySlot(c, i), 12, backpack(actor)),
  };
  project(c, actor.get(Order)!);
  bindWalker(c, actor);
  buyers.set(actor,c);
}

/** Redraws the order bubble when the count or the patience ring has changed. */
function showOrder(C: Counter, c: Customer, left: number) {
  const key = (c.want - c.got) * 100 + patienceStep(left);
  if (key === c.drawn) return;
  c.drawn = key;
  drawBubble(c.bt.ctx, 128, 128, c.want - c.got, left, C.icon);
  c.bt.tex.needsUpdate = true;
}


export const calm = gameWorld().get(Calm)!;
const byKey = { counter:C1, sled:SLED, takeout:TAKEOUT };
export const traffic = createTraffic(gameSession(),player.entity!,{
  counter:C1.stock.entity, sled:SLED.stock.entity, takeout:TAKEOUT.stock.entity,
  walkCash:C1.cash.entity, sledCash:SLED.cash.entity, boxCash:TAKEOUT.cash.entity,
},{
  spawned(key,e){newCustomer(byKey[key],e);},
  queue(key,e,i,left){
    const c=buyers.get(e)!;
    c.bubble.visible = i === 0 && c.arrived && c.got < c.want;
    if (c.bubble.visible) showOrder(byKey[key], c, left);
    if (c.held) return;
    c.mood.visible = i > 0 && c.queued && left < 0.5;
    if (c.mood.visible) c.mood.material = moodMat(left < 0.25 ? 'angry' : 'meh');
  },
  moved(item,e){buyers.get(e)?.hands.drawArrival(item);},
  blocked(e,was,held){
    const c=buyers.get(e)!;
    if(was<0.6&&held>=0.6)honk(c.position!);
    const blasts = (t: number) => (t < 2.5 ? 0 : 1 + Math.floor((t - 2.5) / 2.2));
    if(blasts(held)>blasts(was))honk(c.position!,true);
    c.mood.visible=held>1.2;
    if(c.mood.visible)c.mood.material=moodMat(held>2.5?'angry':'meh');
  },
  driver(e,dt){
    const c=buyers.get(e)!, driver=e.get(Driver);
    const d=c.g.children.find((o):o is Person=>o instanceof Person);
    if(!d)return;
    if(!driver){
      d.position.set(0,0.28,0.1);d.rotation.y=0;d.scale.setScalar(0.85*d.style.height);
      d.legs.forEach(l=>{l.rotation.x=0;});
      d.arms.forEach(a=>{a.rotation.x=-1.1;});
      c.mood.position.set(0,1.75,0);c.mood.visible=false;return;
    }
    const {at,k,h,step,t}=driver;
    const p=c.position!,dx=at.x-p.x,dz=at.z-p.z,cs=Math.cos(c.h),sn=Math.sin(c.h);
    const ground=groundY(at)-p.y;
    const y=0.28+(ground-0.28)*k+Math.sin(Math.PI*k)*0.25;
    d.position.set(dx*cs-dz*sn,y,dx*sn+dz*cs);
    d.rotation.y=h-c.h;
    d.scale.setScalar((0.85+0.15*k)*d.style.height);
    if(step==='walk'||step==='back')animPerson(d,driver.moving,dt,false);
    if(step==='shove')d.arms.forEach(a=>{a.rotation.x=t<0.2?0.5*t/0.2:-1.6;});
    c.mood.position.set(d.position.x,y+1.55*d.style.height,d.position.z);
    c.mood.visible=true;c.mood.material=moodMat('angry');
  },
  shoved(){boop(playerPosition);popText('Boop!',playerPosition);},
  leaving(key,e,receipt,stars){
    const C=byKey[key],c=buyers.get(e)!;
    if(receipt?.total){
      const from=c.position!.clone();from.y=1;
      C.cash.drawBills(receipt,from);
      popText('+'+money(receipt.total),C.cashPos);till(C.cashPos);glint(V(C.cashPos.x,FY+0.5,C.cashPos.z));
    }
    if(stars!==undefined){popStars(stars,c.position!);review(stars,c.position!);}
    c.bubble.visible=false;c.mood.visible=false;leaving.push(c);
  },
  retired(e){
    const c=buyers.get(e)!;
    scene.remove(c.g);c.bt.tex.dispose();c.bubble.material.dispose();
    buyers.delete(e);leaving.splice(leaving.indexOf(c),1);
  },
});
export function updCounter(C:Counter,dt:number){traffic.turn(C.key,dt);}
export function closeMarket(){traffic.close('counter');traffic.close('sled');}
export const updLeaving=traffic.leave;
export const marketStores = {
  counter: C1.stock.entity, sled: SLED.stock.entity,
  walkCash: C1.cash.entity, sledCash: SLED.cash.entity,
};
export function marketLeftovers() { return drainMarket(marketStores); }

/** Facing, walk animation and carried items for every customer. */
export function postCustomers(dt: number) {
  for (const c of leaving.concat(...COUNTERS.map(C => C.queue))) {
    c.g.rotation.y = c.h;
    if (c.g instanceof Person) { animPerson(c.g, c.moving, dt, c.hands.n > 0); c.hands.layout(c.h); }
    else c.hands.layout(0);
  }
}
