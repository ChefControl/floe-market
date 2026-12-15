import {trip as waiterTrip,returnTrip} from './ecs/service';
import {Stack} from './ecs/inventory';
import {loadTray,tableStops,reassign,deliverTray,Dining} from './ecs/service';
import {model,showFlight} from './holder';
import {dinerView} from './restaurant';
import { Waiting } from './ecs/service';
import { gameWorld } from './ecs/session';
import { project } from './ecs/project';
import { equip } from './ecs/inventory';
import { bindWalker } from './actorView';
import { registerSeat } from './restaurant';
// Tea tables in the restaurant's front garden (the 'tables' and 'tables2' unlocks): a row of four low tables under
// red parasols either side of the stepping-stone path, two seats each. Diners there don't reach the belt: the chefs
// put their plates on a serving counter against the front wall, and each row comes with a waiter who carries them
// over on a tray, a few at a time. The waiters are only for show: a diner stops waiting once their plate is made.
import { BoxGeometry, CylinderGeometry, Group, type Object3D, type Vector3 } from 'three';
import { animPerson, moveEnt, Person, type Walker } from './characters';
import { boost } from './economy';
import { Holder } from './holder';
import { at, Build, detail, quietly, seasonLayer } from './kit';
import { servingCounter, stool, teaTable, tray, wagasa } from './propsHall';
import { groundY, pushOutOfBox } from './layout';
import { G, mesh, scene } from './render';
import { PASS, servingPass, sushi, type Diner } from './restaurant';
import { clink } from './sfx';
import { fwd, V } from './util';

/** The garden's ground height. */
const GY = 0.02;
/**
 * The rows: east of the path first, then west of it, south of Korki's statue. `side` is which end of the bar the
 * row's waiter works from.
 */
const ROWS = [
  { side: 1 as const, z: 19.9, xs: [4.5, 5.8, 7.1, 8.4] },
  { side: -1 as const, z: 21.0, xs: [-4.5, -5.8, -7.1, -8.4] },
];
/** How far each table's two seats are from it (one north, one south), and where diners walk past them. */
const SEAT_D = 0.58, LANE_D = 1.15;
/** Where diners and waiters turn off the garden path towards a row. */
const TURN_X = 3.6;
const TABLE_H = 0.72;
/** Snow shows in winter and melts away in spring. */
const SNOWY: [number, number, number, number] = [1, 0, 0, 0];

/**
 * Moves what's in `g` so far into a group shown on Low graphics, and adds the group `build` makes (off the game's
 * luck) beside it, shown on High; `g` itself still shows, hides and pops in as before.
 */
function hiLo(g: Group, build: () => Object3D) {
  const [low, high] = quietly(() => {
    const low = new Group();
    low.add(...g.children);
    const high = build();
    g.add(low, high);
    return [low, high];
  });
  detail(low, high);
}

const rows = ROWS.map(r => {
  const g = new Group(); g.visible = false; scene.add(g);
  for (const x of r.xs) {
    g.add(mesh(new BoxGeometry(0.8, 0.06, 0.62), 0x6B4A2E, x, GY + TABLE_H, r.z, true));
    const leg = mesh(G.cyl, 0x4A3220, x, GY + TABLE_H / 2, r.z, true); leg.scale.set(0.08, TABLE_H, 0.08); g.add(leg);
    for (const s of [-1, 1]) {
      const stool = mesh(G.cyl, 0xC0392B, x, GY + 0.24, r.z + s * SEAT_D, true); stool.scale.set(0.22, 0.48, 0.22); g.add(stool);
    }
    // a red parasol over each table, as at a tea house
    const pole = mesh(G.cyl, 0x6B4A2E, x + 0.3, GY + 1.05, r.z, true); pole.scale.set(0.035, 2.1, 0.035); g.add(pole);
    const shade = mesh(G.cone, 0xC0392B, x + 0.3, GY + 2.15, r.z, true); shade.scale.set(0.8, 0.32, 0.8); g.add(shade);
  }
  // High: oval tables on pedestals, round stools like little barrels, and paper parasols with their ribs showing
  // (snow on them in winter), the row baked into one mesh
  hiLo(g, () => {
    const hi = new Group(), b = new Build(), snow = new Build(), table = teaTable(TABLE_H), seat = stool();
    const sh = new Build(), parasol = wagasa(2.1, 2.15, 0.8, 0.32, sh);
    for (const x of r.xs) {
      b.addAll(table, at(x, GY, r.z));
      for (const s of [-1, 1]) b.addAll(seat, at(x, GY, r.z + s * SEAT_D));
      b.addAll(parasol, at(x + 0.3, GY, r.z));
      snow.addAll(sh, at(x + 0.3, GY, r.z));
    }
    hi.add(b.mesh(), seasonLayer(snow.mesh(false), SNOWY));
    return hi;
  });
  return { ...r, g, built: false };
});

// ---------- the serving counter ----------
const pass = new Group(); pass.visible = false; scene.add(pass);
{
  pass.add(mesh(new BoxGeometry(PASS.w, PASS.h - 0.05, PASS.d), 0x6B4A2E, PASS.x, GY + (PASS.h - 0.05) / 2, PASS.z, true));
  pass.add(mesh(new BoxGeometry(PASS.w + 0.1, 0.05, PASS.d + 0.08), 0x8A5A3B, PASS.x, GY + PASS.h - 0.025, PASS.z, true));
  // a red cloth along the front, and a bell to ring when an order's up
  pass.add(mesh(new BoxGeometry(PASS.w - 0.1, 0.3, 0.02), 0xC0392B, PASS.x, GY + PASS.h - 0.22, PASS.z + PASS.d / 2 + 0.011));
  const bell = mesh(G.sphere, 0xF2C14E, PASS.x + PASS.w / 2 - 0.12, GY + PASS.h, PASS.z - 0.12, true);
  bell.scale.set(0.07, 0.06, 0.07); pass.add(bell);
  // High: framed panels on a plinth, a top with a lip, the cloth in three panels on a rod, and a desk bell
  hiLo(pass, () => {
    const m = servingCounter(PASS.w, PASS.d, PASS.h, [PASS.w / 2 - 0.12, -0.12]).mesh();
    m.position.set(PASS.x, GY, PASS.z);
    return m;
  });
}

// ---------- waiters ----------
interface Waiter extends Walker {
  g: Person;
  /** Which row of tables is theirs, and where they wait by the serving counter. */
  row: number;
  home: Vector3;
  tray: Holder;
  /** The round tray: carried flat in front with plates on it, or tucked under an arm when empty. */
  board: Object3D;
  state: 'home' | 'out';
  /** Where to walk next; a stop with a diner is where they set that diner's plates down. */
  path: { at: Vector3; d?: Diner }[];
  /** Seconds since the first plate went on the tray. */
  waited: number;
}
export const waiters: Waiter[] = [];

/** A waiter's walking speed, before the kitchen crew upgrade. */
const SPEED = 4.5;
/** Plates a tray holds, how small they're set on it, and how long a waiter waits for more before setting off. */
const TRAY = 4, ON_TRAY = 0.6, LINGER = 0.8;
/** Where each plate sits on the tray, by how many there are, as (sideways, forward) from its centre. */
const TRAY_SPOTS: [number, number][][] = [
  [], [[0, 0]], [[-0.12, 0], [0.12, 0]], [[-0.12, -0.08], [0.12, -0.08], [0, 0.12]],
  [[-0.12, -0.12], [0.12, -0.12], [-0.12, 0.12], [0.12, 0.12]],
];
const trayGeo = new CylinderGeometry(0.32, 0.3, 0.03, 20);

/** Where plate `i` of `n` sits on a waiter's tray, held in front of them at chest height. */
function trayPos(w: Waiter, i: number, n: number) {
  const f = fwd(w.h), [sx, sz] = TRAY_SPOTS[Math.min(TRAY, Math.max(1, n))][Math.min(i, TRAY - 1)] ?? [0, 0];
  const cx = w.position!.x + f.x * (0.55 + sz), cz = w.position!.z + f.z * (0.55 + sz);
  return V(cx + f.z * sx, w.position!.y + 0.84, cz - f.x * sx);
}

function hireWaiter(row: number) {
  const home = V(PASS.x + (row ? 0.5 : -0.5), 0, PASS.z + PASS.d / 2 + 0.55);
  const g = new Person(0x24476B, 'waiter');
  g.position.set(home.x, groundY(home), home.z); scene.add(g);
  // Low: a plain disc. High: a lacquered tray with a rim (propsHall.ts). Both in the group the waiter moves about.
  const plain = mesh(trayGeo, 0x8E2B2B, 0, 0, 0, true);
  const [board, rimmed] = quietly(() => [new Group(), tray().mesh()]);
  board.add(plain, rimmed); g.add(board);
  detail(plain, rimmed);
  const w: Waiter = {
    g, row, h: Math.PI, speed: SPEED, moving: false, home, board,
    tray: new Holder(i => trayPos(w, i, w.tray.n), TRAY), state: 'home', path: [], waited: 0,
  };
  const actor = gameWorld().spawn(Waiting);
  project(w, actor.get(Waiting)!);
  bindWalker(w, actor);
  equip(gameWorld(), actor, w.tray.entity);
  waiters.push(w);
  return g;
}

/** Which row a garden diner sits in. */
const rowOf = (d: Diner) => (rows[0].xs.includes(d.seat.pos.x) ? 0 : 1);

/**
 * The way from the serving counter to each row, round the stone lanterns (the west row's crosses the path above the
 * menu board). The last point is where the row's lanes start.
 */
function trip(w:Waiter,stops:Diner[]):Waiter['path']{
 return waiterTrip(w,stops,d=>({row:rowOf(d),via:d.seat.via})).map(({at,d})=>({at:V(at.x,0,at.z),d}));
}
function home(w:Waiter,from:Vector3):Waiter['path']{
 return returnTrip(w,from).map(({at})=>({at:V(at.x,0,at.z)}));
}

function updWaiter(w: Waiter, dt: number) {
  w.speed = SPEED * Math.min(2, boost('crew')); // the kitchen crew upgrade covers the waiters too
  if (w.state === 'home') {
    moveEnt(w, w.home, dt);
    if (!w.moving) w.h = Math.PI; // facing the counter
    // picks up what's come out for them once they're standing at the counter
    if(!w.moving){
      const other=waiters.some(o=>o!==w&&o.state==='home');
      for(const e of loadTray(gameWorld(),servingPass.entity,w.tray.entity,w.row,other)){
        model(e)?.scale.setScalar(ON_TRAY);
        w.tray.drawArrival(e);
      }
    }
    servingPass.layout();
    if (w.tray.n) w.waited += dt;
    // off as soon as the tray's full, or once nothing more for them has come out for a moment
    if (w.tray.landed && !w.tray.incoming && (!w.tray.hasRoom() || w.waited > LINGER)) {
      const stops=tableStops(gameWorld(),w.tray.entity).map(dinerView);
      if(!stops.length)return;
      w.state = 'out'; w.path = trip(w, stops); w.waited = 0;
    }
  } else {
    const stop = w.path[0];
    if (moveEnt(w, stop.at, dt)) {
      w.path.shift();
      const d = stop.d;
      if (d) {
        for(const e of deliverTray(gameWorld(),w.tray.entity,d.entity!)){
          const p=model(e);
          if(!p)continue;
          const eating=d.entity!.get(Dining)!.meal===e;
          p.scale.setScalar(1);delete p.userData.diner;
          const at=d.seat.ledge.clone();
          if(eating)at.y+=d.stack.length*0.04;
          showFlight(e,()=>at,eating?undefined:()=>clink(at));
        }
        if (!w.path.some(x => x.d)) w.path = home(w, stop.at); // last table: head back
      }
      if (!w.path.length) w.state = 'home';
    }
  }
  w.position!.y = groundY(w.position!);
  w.g.rotation.y = w.h;
  const carrying = w.tray.n > 0;
  animPerson(w.g, w.moving, dt, carrying);
  // the tray in both hands while it has plates on it, otherwise flat against their side
  if (carrying) { w.board.position.set(0, 0.82, 0.55); w.board.rotation.set(0, 0, 0); }
  else { w.board.position.set(-0.4, 0.55, 0); w.board.rotation.set(0, 0, Math.PI / 2); w.g.arms[0].rotation.x = 0; }
  w.tray.layout(w.h);
}

/** A plate whose diner has gone (it shouldn't happen: their wait stops once it's made) goes to the next one owed. */
export function updGarden(dt:number){
 const list=sushi.diners.map(d=>d.entity!);
 function repair(h:Holder){
   for(const p of h.entity.get(Stack)!.landed)reassign(gameWorld(),p,list);
 }
 repair(servingPass);
 for(const w of waiters){repair(w.tray);updWaiter(w,dt);}
}

// ---------- the unlocks ----------
/** Sets out row `i` of tables (the 'tables' and 'tables2' unlocks) and hires its waiter. Returns them for the pop-in. */
export function addTables(i: number): Object3D[] {
  const r = rows[i];
  r.built = true; r.g.visible = true;
  const turn = r.side * TURN_X;
  for (const x of r.xs) {
    for (const s of [-1, 1] as const) {
      const lane = r.z + s * LANE_D;
      registerSeat({
        pos: V(x, GY + 0.25, r.z + s * SEAT_D), h: s < 0 ? 0 : Math.PI, q: -1,
        ledge: V(x, GY + TABLE_H + 0.05, r.z + s * 0.14),
        via: [V(turn, 0, lane), V(x, 0, lane)], diner: null, garden: true,
      });
    }
  }
  if (!i) pass.visible = true;
  return [r.g, ...(i ? [] : [pass]), hireWaiter(i)];
}

/** Keeps the player out of the tables and the serving counter. */
export function collideGarden(p: Vector3) {
  if (rows[0].built) pushOutOfBox(p, PASS.x, PASS.z, PASS.w / 2 + 0.3, PASS.d / 2 + 0.3);
  for (const r of rows) {
    if (!r.built) continue;
    for (const x of r.xs) pushOutOfBox(p, x, r.z, 0.45, SEAT_D + 0.3);
  }
}

/** For saving: plates on the waiters' trays. */
export const waiterPlates = () => waiters.reduce((n, w) => n + w.tray.n, 0);
