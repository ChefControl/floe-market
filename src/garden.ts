import {seatDistance as SEAT_D,tableRows as ROWS} from './ecs/dining';
import {backpack} from './ecs/crew';
import {Dining} from './ecs/service';
import {model,showFlight} from './holder';
import {dinerView} from './restaurant';
import { Waiting } from './ecs/service';
import { project } from './ecs/project';
import { bindWalker } from './actorView';
import { registerSeat } from './restaurant';
// Tea tables in the restaurant's front garden (the 'tables' and 'tables2' unlocks): a row of four low tables under
// red parasols either side of the stepping-stone path, two seats each. Diners there don't reach the belt: the chefs
// put their plates on a serving counter against the front wall, and each row comes with a waiter who carries them
// over on a tray, a few at a time. The waiters are only for show: a diner stops waiting once their plate is made.
import { BoxGeometry, CylinderGeometry, Group, type Object3D, type Vector3 } from 'three';
import { animPerson, Person, type Walker } from './characters';
import { Holder } from './holder';
import { at, Build, detail, quietly, seasonLayer } from './kit';
import { servingCounter, stool, teaTable, tray, wagasa } from './propsHall';
import { G, mesh, scene } from './render';
import { PASS, servingPass, sushi, dining } from './restaurant';
import { clink } from './sfx';
import { fwd, V } from './util';

/** The garden's ground height. */
const GY = 0.02;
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
  /** Seconds since the first plate went on the tray. */
  waited: number;
}
export const waiters: Waiter[] = [];

/** A waiter's walking speed, before the kitchen crew upgrade. */
const SPEED = 4.5;
/** Plates a tray holds, how small they're set on it, and how long a waiter waits for more before setting off. */
const TRAY = 4, ON_TRAY = 0.6;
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
  const {e:actor,home:point}=dining.waiters[row];
  const home=project(V(0,0,0),point);
  const g = new Person(0x24476B, 'waiter');
  scene.add(g);
  // Low: a plain disc. High: a lacquered tray with a rim (propsHall.ts). Both in the group the waiter moves about.
  const plain = mesh(trayGeo, 0x8E2B2B, 0, 0, 0, true);
  const [board, rimmed] = quietly(() => [new Group(), tray().mesh()]);
  board.add(plain, rimmed); g.add(board);
  detail(plain, rimmed);
  const w: Waiter = {
    g, row, h: Math.PI, speed: SPEED, moving: false, home, board,
    tray: new Holder(i => trayPos(w, i, w.tray.n), TRAY,backpack(actor)), state: 'home', waited: 0,
  };

  project(w, actor.get(Waiting)!);
  bindWalker(w, actor);

  waiters.push(w);
  return g;
}


function drawWaiter(w:Waiter,dt:number){
  w.g.rotation.y = w.h;
  const carrying = w.tray.n > 0;
  animPerson(w.g, w.moving, dt, carrying);
  // the tray in both hands while it has plates on it, otherwise flat against their side
  if (carrying) { w.board.position.set(0, 0.82, 0.55); w.board.rotation.set(0, 0, 0); }
  else { w.board.position.set(-0.4, 0.55, 0); w.board.rotation.set(0, 0, Math.PI / 2); w.g.arms[0].rotation.x = 0; }
  w.tray.layout(w.h);
}


const gardenView:NonNullable<Parameters<typeof dining.garden>[1]>={
  load(actor,e){
    const waiter=waiters.find(w=>w.entity===actor);
    model(e)?.scale.setScalar(ON_TRAY);
    waiter?.tray.drawArrival(e);
  },
  serve(actor,e){
    const p=model(e),d=dinerView(actor);
    if(!p||!d)return;
    const eating=actor.get(Dining)!.meal===e;
    p.scale.setScalar(1);delete p.userData.diner;
    const at=d.seat.ledge.clone();
    if(eating)at.y+=d.stack.length*0.04;
    showFlight(e,()=>at,eating?undefined:()=>clink(at));
  },
};
export function updGarden(dt:number){
 dining.garden(dt,gardenView);
 if(waiters.length)servingPass.layout();
 for(const w of waiters)drawWaiter(w,dt);
}
// ---------- the unlocks ----------
/** Sets out row `i` of tables (the 'tables' and 'tables2' unlocks) and hires its waiter. Returns them for the pop-in. */
export function addTables(i: number): Object3D[] {
  const r = rows[i];
  r.built = true; r.g.visible = true;
  dining.tables(i);
  while(sushi.seats.length<dining.seats.length){
    const {x,y,z,h,q,via}=dining.stool(sushi.seats.length);
    registerSeat({pos:V(x,y,z),h,q,ledge:V(x,GY+TABLE_H+0.05,r.z+Math.sign(z-r.z)*0.14),
      via:via.map(p=>V(p.x,0,p.z)),diner:null,garden:true});
  }
  if (!i) pass.visible = true;
  return [r.g, ...(i ? [] : [pass]), hireWaiter(i)];
}

/** For saving: plates on the waiters' trays. */
export const waiterPlates = () => waiters.reduce((n, w) => n + w.tray.n, 0);
