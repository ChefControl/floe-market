// Korki's golden statue: a memorial to a NAMI Klima One, bought on a $10 tile.
// Standing on its pad opens the memoir panel; walking off closes it, and so does its ✕ (until the player steps back on).
// Lingering there fades in his tune (korkiTune.ts; music.ts plays it).
import {
  BoxGeometry, BufferGeometry, CylinderGeometry, ExtrudeGeometry, Group, Material, Mesh, MeshPhongMaterial, Shape, TorusGeometry,
} from 'three';
import { decal, drawPad } from './decals';
import { detail, quietly } from './kit';
import { level } from './layout';
import { player } from './player';
import { bakeByMaterial } from './propsMachines';
import { CAM_YAW, canvasTex, FONT, mat, mesh, rr, scene } from './render';
import { d2xz, FY } from './util';

/**
 * Statue centre, out on the snow past the bottom fence where no one walks, and its heading:
 * turned a little so the camera sees the side and a bit of the front. Stage 2 moves it to the restaurant's garden.
 */
export const STATUE = { x: -3.7, y: FY, z: 10.3, h: CAM_YAW - 0.35 };
/**
 * Where the player stands to read the memoir (and where the $10 tile sits until it's bought):
 * on the deck just inside the fence, clear of every upgrade tile. In stage 2, on the garden path beside it.
 */
export const KORKI = { x: -3.7, y: FY, z: 6.75 };
/** The statue's and pad's spots in the restaurant's front garden (stage 2). */
export const GARDEN_SPOT = { statue: { x: -6.6, z: 18.7 }, pad: { x: -5.0, z: 17.3 } };

// ---------- materials ----------
const gold = new MeshPhongMaterial({ color: 0xC99A22, specular: 0xFFE8A0, shininess: 90, emissive: 0x140C00 });
/** Darker gold for the "rubber" parts (tires, grips) so the shape still reads in one metal. */
const deepGold = new MeshPhongMaterial({ color: 0x8E6414, specular: 0xC9A04A, shininess: 40, emissive: 0x0A0600 });

function part({ geo, material = gold, x = 0, y = 0, z = 0 }: { geo: BufferGeometry; material?: Material | Material[]; x?: number; y?: number; z?: number }) {
  const mesh2 = new Mesh(geo, material);
  mesh2.position.set(x, y, z);
  mesh2.castShadow = true;
  mesh2.receiveShadow = true;
  return mesh2;
}

type position2 = [x: number, y: number];
/** Flat bar between two side-view points. */
function strut({ first, second, time, width, z = 0 }: { first: position2; second: position2; time: number; width: number; z?: number }) {
  const dx = second[0] - first[0], dy = second[1] - first[1];
  const mesh2 = part({ geo: new BoxGeometry(Math.hypot(dx, dy), time, width), material: gold, x: (first[0] + second[0]) / 2, y: (first[1] + second[1]) / 2, z });
  mesh2.rotation.z = Math.atan2(dy, dx);
  return mesh2;
}
/** Round tube between two side-view points. */
function rod({ first, second, radius, z = 0, meshPhongMaterial = gold }: { first: position2; second: position2; radius: number; z?: number; meshPhongMaterial?: MeshPhongMaterial }) {
  const dx = second[0] - first[0], dy = second[1] - first[1];
  const mesh2 = part({ geo: new CylinderGeometry(radius, radius, Math.hypot(dx, dy), 12), material: meshPhongMaterial, x: (first[0] + second[0]) / 2, y: (first[1] + second[1]) / 2, z });
  mesh2.rotation.z = Math.atan2(dy, dx) - Math.PI / 2;
  return mesh2;
}
/** Coil-over shock absorber from `a` to `b`. */
function shock(first: position2, second: position2, z = 0) {
  const dx = second[0] - first[0], dy = second[1] - first[1], len = Math.hypot(dx, dy);
  const group = new Group();
  group.position.set(first[0], first[1], z);
  group.rotation.z = Math.atan2(dy, dx) - Math.PI / 2;
  group.add(part({ geo: new CylinderGeometry(0.012, 0.012, len, 8), material: gold, x: 0, y: len / 2, z: 0 }));
  group.add(part({ geo: new CylinderGeometry(0.024, 0.024, 0.03, 12), material: gold, x: 0, y: len * 0.1, z: 0 }));
  const coil = new TorusGeometry(0.022, 0.006, 6, 14);
  for (let i = 0; i < 7; i++) {
    const mesh2 = part({ geo: coil, material: gold, x: 0, y: len * (0.22 + i * 0.1), z: 0 });
    mesh2.rotation.x = Math.PI / 2;
    group.add(mesh2);
  }
  return group;
}

/** 10-inch wheel: fat tire, split five-spoke rim, disc brake; the rear has the hub motor. */
const right = 0.132;
function wheel({ x, rear }: { x: number; rear: boolean }) {
  const group = new Group();
  group.position.set(x, right, 0);
  group.add(part({ geo: new TorusGeometry(0.095, 0.037, 10, 28), material: deepGold }));
  group.add(part({ geo: new TorusGeometry(0.07, 0.012, 6, 24) }));
  for (let i = 0; i < 5; i++) {
    const angle = i * Math.PI * 2 / 5;
    const mesh2 = part({ geo: new BoxGeometry(0.07, 0.014, 0.05), material: gold, x: Math.cos(angle) * 0.04, y: Math.sin(angle) * 0.04, z: 0 });
    mesh2.rotation.z = angle;
    group.add(mesh2);
  }
  const hub = part({ geo: new CylinderGeometry(rear ? 0.05 : 0.025, rear ? 0.05 : 0.025, 0.07, 16) });
  hub.rotation.x = Math.PI / 2;
  group.add(hub);
  const disc = part({ geo: new CylinderGeometry(0.066, 0.066, 0.004, 24), material: gold, x: 0, y: 0, z: -0.042 });
  disc.rotation.x = Math.PI / 2;
  group.add(disc);
  return group;
}

/** Fender: a flattened ring arc over a wheel, from angle `a0` sweeping `arc` (radians, 0 = forward). */
function fender(x: number, a0: number, arc: number) {
  const mesh2 = part({ geo: new TorusGeometry(0.15, 0.018, 6, 20, arc), material: gold, x, y: right, z: 0 });
  mesh2.rotation.z = a0;
  mesh2.scale.z = 2.6;
  return mesh2;
}

/** NAMI deck grip plate with the logo. */
const logo = canvasTex(512, 192, (context, width, height) => {
  context.fillStyle = '#D9A13A'; context.fillRect(0, 0, width, height);
  context.fillStyle = 'rgba(120,80,15,.25)';
  for (let y = 8; y < height; y += 16) for (let x = 8; x < width; x += 16) context.fillRect(x, y, 3, 3);
  context.fillStyle = '#7A5210'; context.font = `800 120px ${FONT}`; context.textAlign = 'center'; context.textBaseline = 'middle';
  context.fillText('NAMI', width / 2, height / 2 + 6);
});
const logoMat = new MeshPhongMaterial({ map: logo.tex, specular: 0xFFF0B0, shininess: 60 });

/**
 * The scooter itself, modelled in metres from the Klima One's side profile (wheelbase ~0.95 m,
 * bars ~1.33 m high, 62 cm wide). +x is forward, the deck runs along x, the axles along z.
 */
function buildScooter() {
  const group = new Group();

  // Chassis side profile: deck, the swan neck rising to the steering head, and the rear kick-tail.
  const shape = new Shape();
  shape.moveTo(-0.27, 0.21);
  shape.lineTo(0.12, 0.21);
  shape.quadraticCurveTo(0.27, 0.21, 0.37, 0.38);
  shape.lineTo(0.44, 0.44);
  shape.lineTo(0.41, 0.49);
  shape.quadraticCurveTo(0.26, 0.31, 0.12, 0.30);
  shape.lineTo(-0.22, 0.30);
  shape.lineTo(-0.30, 0.40);
  shape.lineTo(-0.44, 0.41);
  shape.lineTo(-0.45, 0.375);
  shape.lineTo(-0.335, 0.365);
  shape.lineTo(-0.27, 0.27);
  shape.closePath();
  const chassis = new ExtrudeGeometry(shape, { depth: 0.2, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.01, bevelSegments: 2, curveSegments: 12 });
  chassis.translate(0, 0, -0.1);
  group.add(part({ geo: chassis }));
  group.add(part({ geo: new BoxGeometry(0.46, 0.004, 0.17), material: [gold, gold, logoMat, gold, gold, gold], x: -0.04, y: 0.3155, z: 0 }));

  // Steering head and the raked stem (it leans back ~7.5°), with the folding clamp near the bottom.
  const rake = 0.13, up: position2 = [-Math.sin(rake), Math.cos(rake)];
  const at = (from: position2, distance: number): position2 => [from[0] + up[0] * distance, from[1] + up[1] * distance];
  const headBase: position2 = [0.43, 0.42];
  group.add(rod({ first: headBase, second: at(headBase, 0.2), radius: 0.045 }));
  const stemBase = at(headBase, 0.2), top = at(stemBase, 0.75);
  group.add(rod({ first: stemBase, second: top, radius: 0.021 }));
  group.add(rod({ first: at(stemBase, 0.06), second: at(stemBase, 0.13), radius: 0.032 }));

  // Handlebar: T-bar with grips, brake levers, the round display in the middle.
  const bar = part({ geo: new CylinderGeometry(0.016, 0.016, 0.62, 10), material: gold, x: top[0], y: top[1], z: 0 });
  bar.rotation.x = Math.PI / 2;
  group.add(bar);
  for (const z of [-1, 1]) {
    const grip = part({ geo: new CylinderGeometry(0.023, 0.023, 0.12, 10), material: deepGold, x: top[0], y: top[1], z: z * 0.25 });
    grip.rotation.x = Math.PI / 2;
    group.add(grip);
    const lever = part({ geo: new BoxGeometry(0.1, 0.008, 0.012), material: gold, x: top[0] + 0.05, y: top[1] - 0.01, z: z * 0.21 });
    lever.rotation.y = z * 0.25;
    group.add(lever);
  }
  const display = part({ geo: new CylinderGeometry(0.042, 0.042, 0.022, 20), material: gold, x: top[0] - 0.01, y: top[1] + 0.035, z: 0 });
  display.rotation.z = 0.9;
  group.add(display);

  // Front suspension: twin arms from under the head to the axle, a shock on each side.
  const frontAxle: position2 = [0.5, right];
  for (const z of [-0.055, 0.055]) {
    group.add(strut({ first: [0.41, 0.39], second: frontAxle, time: 0.03, width: 0.016, z }));
    group.add(shock([0.47, 0.44], [0.49, 0.2], z));
  }

  // Rear: swingarms pivoting at the deck's end, the coil-over standing under the kick-tail,
  // the folding hook sticking out back.
  const rearAxle: position2 = [-0.47, right];
  for (const z of [-0.055, 0.055]) group.add(strut({ first: [-0.27, 0.25], second: rearAxle, time: 0.045, width: 0.016, z }));
  group.add(shock([-0.36, 0.2], [-0.35, 0.39]));
  group.add(strut({ first: [-0.42, 0.42], second: [-0.52, 0.43], time: 0.02, width: 0.07 }));

  group.add(wheel({ x: frontAxle[0], rear: false }), wheel({ x: rearAxle[0], rear: true }));
  group.add(fender(frontAxle[0], 0.35, 1.65), fender(rearAxle[0], Math.PI / 2 - 0.2, Math.PI / 2 + 0.6));
  group.add(part({ geo: new BoxGeometry(0.04, 0.03, 0.08), material: gold, x: rearAxle[0] - 0.1, y: right + 0.15, z: 0 }));

  // Kickstand, down from the deck on the left side.
  const stand = strut({ first: [0.0, 0.215], second: [-0.05, 0.0], time: 0.015, width: 0.015, z: 0.12 });
  group.add(stand);
  return group;
}

/** Plaque on the pedestal's front. */
const plaque = canvasTex(512, 128, (context, width, height) => {
  context.fillStyle = '#2B3A46'; rr({ context, x: 0, y: 0, width, height, radius: 18 }); context.fill();
  context.strokeStyle = '#E3A92B'; context.lineWidth = 6; rr({ context, x: 8, y: 8, width: width - 16, height: height - 16, radius: 12 }); context.stroke();
  context.textAlign = 'center'; context.textBaseline = 'middle'; context.fillStyle = '#F2C14E';
  context.font = `800 62px ${FONT}`; context.fillText('KORKI', width / 2, 52);
  context.font = `600 24px ${FONT}`; context.fillText('NAMI Klima One · 5,000 km · Tel Aviv', width / 2, 98);
});

/**
 * The statue on its pedestal. It's some seventy shapes; on High they're baked, a mesh for each material (the gold, the
 * darker gold, the pedestal) and the two textured ones (the deck's logo, the plaque) as they are, so it looks the same
 * for a handful of draw calls. Low keeps the shapes as they were.
 */
function buildStatue() {
  const group = new Group();
  group.position.set(STATUE.x, STATUE.y, STATUE.z);
  group.rotation.y = STATUE.h;
  const low = quietly(() => new Group());
  group.add(low);
  low.add(mesh({ geo: new BoxGeometry(1.9, 0.18, 0.95), material: 0xD3DCE2, x: 0, y: 0.09, z: 0, cast: true }));
  low.add(mesh({ geo: new BoxGeometry(1.7, 0.32, 0.8), material: 0xEEF2F5, x: 0, y: 0.34, z: 0, cast: true }));
  const point = mesh({ geo: new BoxGeometry(1.1, 0.26, 0.01), material: [mat(0x2B3A46), mat(0x2B3A46), mat(0x2B3A46), mat(0x2B3A46), new MeshPhongMaterial({ map: plaque.tex }), mat(0x2B3A46)], x: 0, y: 0.34, z: 0.402 });
  low.add(point);
  const scooter = buildScooter();
  scooter.scale.setScalar(1.25);
  scooter.position.y = 0.5;
  low.add(scooter);
  const high = quietly(() => bakeByMaterial(low));
  group.add(high);
  detail(low, high);
  scene.add(group);
  return group;
}

// ---------- state ----------
const pad = decal(1.9, (context, width, height) => drawPad({ context, width, height, icon: '🛴' }));
pad.mesh.position.set(KORKI.x, KORKI.y + 0.01, KORKI.z);
pad.mesh.visible = false;

const panel = document.getElementById('korki')!;
const memo = panel.querySelector('.memo')!;
let statue: Group | null = null;
let open = false;
/** The player closed the memoir with its ✕ while on the pad: it stays shut until they step off and back on. */
let shut = false;
document.getElementById('korkiClose')!.addEventListener('click', () => { shut = true; open = false; panel.hidden = true; });

/** The statue, once it's built. */
export const korkiStatue = () => statue;

/** Moves the statue and its pad to the restaurant's garden (stage 2). */
export function moveKorki() {
  Object.assign(STATUE, GARDEN_SPOT.statue, { y: 0 });
  Object.assign(KORKI, GARDEN_SPOT.pad, { y: 0.02 });
  pad.mesh.position.set(KORKI.x, KORKI.y + 0.01, KORKI.z);
  statue?.position.set(STATUE.x, STATUE.y, STATUE.z);
}

/** The 'korki' unlock: raises the statue and its pad. Returns the statue for the pop-in. */
export function enableKorki() {
  statue = buildStatue();
  pad.mesh.visible = true;
  return statue;
}

// ---------- music ----------
/** Seconds on the pad before his tune starts. */
const LINGER = 3;
/**
 * Seconds for his tune to fade in, and out. The fade out is shorter than LINGER, so stepping back on the pad always
 * lets it fade all the way out before it comes in again, from the top.
 */
const FADE_IN = 6, FADE_OUT = 2.5;
/** Seconds the player has been on the pad. */
let stood = 0;
/** How far his tune has faded in, 0 to 1. */
let tuneK = 0;
/** How far his tune has faded in, 0 to 1, for music.ts. */
export const korkiK = () => tuneK;

/** Shows the memoir while the player stands on the pad, and plays his tune if they stay. */
export function updKorki(dt: number) {
  if (!statue) return;
  const near = !level.down && d2xz(player.g.position, KORKI) < 0.95 * 0.95;
  if (!near) shut = false;
  // on a phone the memoir covers much of the view, so its ✕ lets the player stay on the pad (and hear the tune) without it
  const show = near && !shut;
  if (show !== open) {
    open = show;
    panel.hidden = !open;
    if (open) memo.scrollTop = 0;
  }
  stood = near ? stood + dt : 0;
  tuneK = stood >= LINGER ? Math.min(1, tuneK + dt / FADE_IN) : Math.max(0, tuneK - dt / FADE_OUT);
}
