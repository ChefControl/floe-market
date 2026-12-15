// What the cellar's three repeatable upgrades (economy.ts) look like down there (stage 3): every level bought shows, and
// each track climbs from the slum Mr. Fugu's cellar starts as to an elegant hall, in the arena's own language at the top
// (dark wood, thin gold, purple). Nothing's put on the floor where anyone walks or anything's built later, nothing in
// front of a doorway, a pad or the soup square's flap, and nothing moves. Each level puts what it changed in the
// spotlight (spotlight.ts), as a level bought upstairs does (looks.ts).
//   Fix up the arena: 1 scrap tin on the back walls, a hand-painted ARENA board, bare bulbs on a wire;
//     2 sawdust, pallets and cardboard on the dirt, the ring mended with rope, plank scraps, a sack of salt; 3 fixed up:
//     fresh plank walls, a plank walkway to the ring, navy cushions, a salt box; 4 nobori banners along the walls and a
//     scroll over the tunnel; 5 a stone floor, a polished walkway and a deck round the ring; 6 dark panelled walls with
//     thin gold trim, the banners purple and gold; 7 purple cushions; 8 a tournament dohyo: ochre clay, golden bales with
//     the four bulges, clay steps, red salt boxes and a wooden water bucket.
//   Pricier bowls, the soup square: 1 rags on its bamboo, bare bulbs in tin shades, a cardboard sign; 2 fixed up: white
//     paper lanterns and a small wooden sign; 3 slim dark wooden posts and rails, an indigo noren on the ring side; 4 gold
//     bands on the posts, a gold line round the counters' tops, a fugu lantern by the queue. (It has no last level: the
//     looks stop at 4.)
//   Cellar crew, the prep hall and the hires: 1 rags; 2 clean grey work clothes and white headscarves; 3 white plaster
//     panels framed in dark wood on the hall's walls; 4 two indigo crest hangings; 5 three warm pendant lamps; 6 chef
//     whites with indigo trim; 7 the arena's stone floor with a wood border; 8 dark wood panels with gold trim, round the
//     hearth room and the cookware shop too, and purple collars with a gold crest.
import { AdditiveBlending, type BufferGeometry, CatmullRomCurve3, CircleGeometry, CylinderGeometry, DoubleSide, Group, type Material, Matrix4, Mesh, MeshBasicMaterial, MeshLambertMaterial, type Object3D, PlaneGeometry, TorusGeometry, TubeGeometry, Vector3 } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { barFrame, cellar, CY, parts, PIT_STEPS, type Place, places, RING, RING_HALF, RING_R, RING_TOP, WALL } from './cellar';
import { BAR, FLAP, TUNNEL_W, TUNNELS } from './cellarPlan';
import { belowGround, Person } from './characters';
import { mods } from './economy';
import { currentFight, type Role } from './fight';
import { apart, Build, detail, dice, K, quietly, rbox, tube } from './kit';
import { ARENA, CRAFT, DOORS, KITCHEN, PREP, stage } from './layout';
import { player } from './player';
import { popIn } from './pop';
import { canvasTex, type CanvasTex, type Draw, FONT, G, MINCHO, mesh } from './render';
import { dressCrew } from './ringKitchen';
import { spotlight } from './spotlight';
import { staging } from './stageView';

/** Everything here, in the cellar from the start (so it's no furniture of the cellar's to bake: cellar.ts), but empty
 *  until stage 3's first wanted. */
export const cellarLooks = apart(() => new Group(), dice(0x100C4));
cellar.add(cellarLooks);

const compute = (x: number, y: number, z: number) => new Vector3(x, y, z);
const glow = (color: number, emissive: number) => new MeshLambertMaterial({ color, emissive, emissiveIntensity: 1 });
/** A texture drawn once, repeating every `w` by `h` metres where it's laid. */
function tiles(px: number, draw: Draw) {
  let canvasTex2: CanvasTex | null = null;
  return (width: number, height: number) => {
    canvasTex2 ??= canvasTex(px, px, draw);
    const tex = canvasTex2.tex.clone(); tex.wrapS = tex.wrapT = 1000; tex.repeat.set(width, height); tex.needsUpdate = true; // RepeatWrapping
    return tex;
  };
}
/** The same number for the same i, between 0 and 1 (never the game's luck). */
const hash = (i: number) => { const x = Math.sin(i * 12.9898 + 4.1) * 43758.5453; return x - Math.floor(x); };

// ---------- the levels ----------
/** A look: shown from level `from` up to (not at) `to`; positioned at its foot, so it pops in from there. */
interface Look { o: Group; from: number; to: number }
interface Track {
  id: 'street' | 'bowls' | 'cellarcrew';
  looks: Look[];
  /** The level it's dressed for (-1: not yet). */
  at: number;
  /** How close the camera comes for level n. */
  close: (count: number) => number;
}
const tracks: Record<Track['id'], Track> = {
  street: { id: 'street', looks: [], at: -1, close: count => [0.6, 0.8, 0.7, 0.85, 0.8, 0.9, 0.85, 0.75, 0.6][count] ?? 0.8 },
  bowls: { id: 'bowls', looks: [], at: -1, close: () => 0.45 },
  cellarcrew: { id: 'cellarcrew', looks: [], at: -1, close: count => [0.6, 0.55, 0.55, 0.65, 0.55, 0.65, 0.55, 0.7, 0.65][count] ?? 0.6 },
};
/** Each track's looks, and the levels each shows at (for tests). */
export const looksOf = (id: Track['id']): readonly Readonly<Look>[] => tracks[id].looks;
/** A new look for `t` from level `from` to `to`, at (x, y, z): what goes in it goes in in the cellar's own coordinates
 *  (the group returned). */
function look(track: Track, from: number, to: number, x: number, y: number, z: number) {
  const group = new Group(); group.position.set(x, y, z); group.visible = false;
  const inner = new Group(); inner.position.set(-x, -y, -z);
  group.add(inner);
  cellarLooks.add(group);
  track.looks.push({ o: group, from, to });
  return inner;
}
const add = <Item extends Object3D>(object: Object3D, object2: Item) => { object.add(object2); return object2; };
/** A flat picture facing +z (or turned `ry`), `w` by `h`, its middle at (x, y, z). */
function sheet(object: Object3D, material: Material, x: number, y: number, z: number, width: number, height: number, ry = 0, rz = 0) {
  const mesh2 = add(object, new Mesh(new PlaneGeometry(width, height), material));
  mesh2.position.set(x, y, z); mesh2.rotation.set(0, ry, rz); mesh2.receiveShadow = true;
  return mesh2;
}
/** Many flat pictures in one material, merged into one mesh: each (x, y, z, w, h, ry, rz). */
function sheets(object: Object3D, material: Material, list: [number, number, number, number, number, number?, number?][]) {
  const m4 = new Matrix4(), geos = list.map(([x, y, z, width, height, ry = 0, rz = 0]) => {
    const geometry = new PlaneGeometry(width, height);
    geometry.applyMatrix4(m4.makeRotationZ(rz)); geometry.applyMatrix4(m4.makeRotationY(ry)); geometry.translate(x, y, z);
    return geometry;
  });
  const mesh2 = add(object, new Mesh(mergeGeometries(geos)!, material));
  mesh2.receiveShadow = true;
  geos.forEach(planeGeometry => planeGeometry.dispose());
  return mesh2;
}
/** Pictures lying flat on the floor at height `y`, in one material, merged: each (x, z, w, d). */
function flat(object: Object3D, material: Material, list: [number, number, number, number][], y: number) {
  const geos = list.map(([x, z, width, distance]) => { const geometry = new PlaneGeometry(width, distance); geometry.rotateX(-Math.PI / 2); geometry.translate(x, y, z); return geometry; });
  const mesh2 = add(object, new Mesh(mergeGeometries(geos)!, material));
  mesh2.receiveShadow = true;
  geos.forEach(planeGeometry => planeGeometry.dispose());
  return mesh2;
}
/** Small round things in one glowing material, merged: each a ball at (x, y, z), `r` across. */
function balls(object: Object3D, material: Material, at: Vector3[], radius: number, ry = radius) {
  const geos = at.map(vector => { const sphereGeometry = K.ball.clone(); sphereGeometry.scale(radius, ry, radius); sphereGeometry.translate(vector.x, vector.y, vector.z); return sphereGeometry; });
  const mesh2 = add(object, new Mesh(mergeGeometries(geos)!, material));
  geos.forEach(sphereGeometry => sphereGeometry.dispose());
  return mesh2;
}
/** A point every 1/`n` of the way along a string hung from `a` to `b`, sagging `drop` in the middle. */
const sag = (vector: Vector3, second: Vector3, drop: number, count: number) => Array.from({ length: count + 1 }, (_, i) => {
  const time = i / count, vector2 = vector.clone().lerp(second, time); vector2.y -= drop * 4 * time * (1 - time); return vector2;
});
const wire = (object: Object3D, pts: Vector3[], radius: number, color2: number) => add(object, mesh(new TubeGeometry(new CatmullRomCurve3(pts), pts.length * 2, radius, 4), color2));

// ---------- the pictures ----------
/** Rusty corrugated tin: ribs down it, rust running from its rivets. */
const tin = (base: string, rust: string) => tiles(128, (context, width, height) => {
  context.fillStyle = base; context.fillRect(0, 0, width, height);
  for (let x = 0; x < width; x += 8) { context.fillStyle = 'rgba(255,255,255,.14)'; context.fillRect(x, 0, 3, height); context.fillStyle = 'rgba(0,0,0,.18)'; context.fillRect(x + 5, 0, 2, height); }
  for (let i = 0; i < 26; i++) {
    context.fillStyle = rust; context.globalAlpha = 0.25 + hash(i) * 0.45;
    context.beginPath(); context.ellipse(hash(i + 50) * width, hash(i + 90) * height, 3 + hash(i + 7) * 10, 6 + hash(i + 3) * 22, 0, 0, Math.PI * 2); context.fill();
  }
  context.globalAlpha = 1; context.fillStyle = '#2E2A26';
  for (let x = 6; x < width; x += 20) { context.fillRect(x, 4, 3, 3); context.fillRect(x, height - 7, 3, 3); }
});
const TIN = [tin('#8A9096', '#8E4A22'), tin('#9A7A5E', '#6E3416')];
/** Fresh plank boards, standing up, a batten across. */
const planks = tiles(256, (context, width, height) => {
  const count = 8, tones = ['#C9A06A', '#BF955F', '#D1A872', '#C49A64'];
  for (let i = 0; i < count; i++) {
    context.fillStyle = tones[i % 4]; context.fillRect(i * width / count, 0, width / count, height);
    context.fillStyle = 'rgba(120,80,40,.12)'; for (let index = 0; index < 4; index++) context.fillRect(i * width / count + 4 + hash(i * 9 + index) * (width / count - 8), 0, 1.5, height);
    context.fillStyle = 'rgba(70,40,20,.55)'; context.fillRect(i * width / count, 0, 2, height);
  }
  context.fillStyle = '#A57A48'; context.fillRect(0, height * 0.46, width, height * 0.06);
  context.fillStyle = 'rgba(70,40,20,.4)'; context.fillRect(0, height * 0.52, width, 2);
  context.fillStyle = '#5B3424'; for (let i = 0; i < count; i++) { context.fillRect(i * width / count + 8, height * 0.48, 3, 3); context.fillRect((i + 1) * width / count - 11, height * 0.48, 3, 3); }
});
/** Dark wood panelling, two panels a tile, each framed in a thin gold line. */
const panels = tiles(256, (context, width, height) => {
  context.fillStyle = '#4A2618'; context.fillRect(0, 0, width, height);
  for (let i = 0; i < 40; i++) { context.fillStyle = i % 2 ? 'rgba(20,8,4,.18)' : 'rgba(120,60,30,.10)'; context.fillRect(hash(i) * width, 0, 1.5 + hash(i + 3) * 2, height); }
  context.fillStyle = '#3A1C12'; context.fillRect(0, 0, width, 10); context.fillRect(0, height - 10, width, 10); context.fillRect(0, 0, 8, height); context.fillRect(width / 2 - 6, 0, 12, height);
  context.strokeStyle = '#D2AA4A'; context.lineWidth = 3;
  for (const x of [0, width / 2]) context.strokeRect(x + 22, 26, width / 2 - 44, height - 52);
});
/** Big grey stone tiles, a metre each, in a few tones. */
const stoneTiles = tiles(256, (context, width, height) => {
  context.fillStyle = '#3A3836'; context.fillRect(0, 0, width, height);
  const count = 4, scale2 = width / count;
  for (let i = 0; i < count; i++) for (let j = 0; j < count; j++) {
    const group = 118 + Math.floor(hash(i * 7 + j * 13) * 26);
    context.fillStyle = `rgb(${group},${group - 2},${group - 6})`; context.fillRect(i * scale2 + 2, j * scale2 + 2, scale2 - 4, scale2 - 4);
    context.fillStyle = 'rgba(255,255,255,.06)'; context.fillRect(i * scale2 + 4, j * scale2 + 4, scale2 - 8, 4);
  }
});
/** Sawdust spilled on the dirt: pale shavings, thinning out at the edge. */
let sawdustTex: CanvasTex | null = null;
const sawdust = () => (sawdustTex ??= canvasTex(128, 128, (context, width, height) => {
  for (let i = 0; i < 700; i++) {
    const angle = hash(i) * Math.PI * 2, root = Math.sqrt(hash(i + 900)) * width * 0.48;
    context.fillStyle = i % 3 ? 'rgba(226,196,140,.85)' : 'rgba(190,150,96,.8)';
    context.fillRect(width / 2 + Math.cos(angle) * root, height / 2 + Math.sin(angle) * root, 2 + hash(i + 3) * 3, 1.5);
  }
}));
/** A nobori banner: a coloured field, a band across the top, 相撲 brushed down it. */
const banner = (field: string, band: string, ink: string) => canvasTex(64, 256, (context, width, height) => {
  context.fillStyle = field; context.fillRect(0, 0, width, height);
  context.fillStyle = band; context.fillRect(0, 0, width, 22); context.fillRect(0, height - 10, width, 10);
  context.fillStyle = ink; context.font = `800 46px ${MINCHO}`; context.textAlign = 'center'; context.textBaseline = 'middle';
  ['相', '撲'].forEach((ch, i) => context.fillText(ch, width / 2, 70 + i * 66));
  context.font = `800 22px ${MINCHO}`; context.fillText('撲', width / 2, 206);
});
/** A board with `text` on it, as `draw` paints it. */
const board = (width: number, height: number, draw: Draw) => new MeshLambertMaterial({ map: canvasTex(width, height, draw).tex });
/** A round crest: a puffer fish in a ring, `ink` on the cloth. */
function crest(context: CanvasRenderingContext2D, x: number, y: number, radius: number, ink: string) {
  context.strokeStyle = ink; context.fillStyle = ink; context.lineWidth = radius * 0.12;
  context.beginPath(); context.arc(x, y, radius, 0, Math.PI * 2); context.stroke();
  context.beginPath(); context.ellipse(x - radius * 0.08, y, radius * 0.5, radius * 0.4, 0, 0, Math.PI * 2); context.fill();
  context.beginPath(); context.moveTo(x + radius * 0.35, y); context.lineTo(x + radius * 0.72, y - radius * 0.3); context.lineTo(x + radius * 0.72, y + radius * 0.3); context.fill();
}
let indigoCloth: MeshLambertMaterial | null = null;
/** Indigo cloth with a white crest, both sides. */
const crestCloth = () => (indigoCloth ??= new MeshLambertMaterial({
  side: DoubleSide,
  map: canvasTex(128, 160, (context, width, height) => {
    context.fillStyle = '#26345E'; context.fillRect(0, 0, width, height);
    context.fillStyle = 'rgba(255,255,255,.06)'; for (let y = 0; y < height; y += 6) context.fillRect(0, y, width, 1);
    crest(context, width / 2, height * 0.5, width * 0.3, '#F4F1EA');
  }).tex,
}));

// ---------- Fix up the arena ----------
const right = RING_TOP;
/** The arena's tall back walls, north and west: the stretches each side of its fans' tunnel, and over the tunnel (from
 *  its frame up). `face` is where a sheet on it hangs, just in front of its piles' beams. */
const BACK = (['n', 'w'] as const).flatMap(side => {
  const time = TUNNELS.find(progress => progress.side === side)!, g0 = time.at - TUNNEL_W / 2 - 0.35, g1 = time.at + TUNNEL_W / 2 + 0.35;
  const [a0, a1] = side === 'n' ? [ARENA.x0 - 0.3, ARENA.x1 + 0.3] : [ARENA.z0 - 0.3, ARENA.z1 + 0.3];
  const face = side === 'n' ? ARENA.z0 - 0.135 : ARENA.x0 - 0.135;
  return [{ side, a0, a1: g0, y0: 0.5, face }, { side, a0: g0, a1: g1, y0: 2.15, face: face + 0.045 }, { side, a0: g1, a1, y0: 0.5, face }].filter(scale2 => scale2.a1 - scale2.a0 > 0.4);
});
/** A spot on a back wall: `a` along it, `y` up, `out` from its face; and which way a sheet there faces. */
const onBack = (side: 'n' | 'w', first2: number, y: number, out: number): [number, number, number, number] =>
  side === 'n' ? [first2, CY + y, ARENA.z0 - 0.135 + out, 0] : [ARENA.x0 - 0.135 + out, CY + y, first2, Math.PI / 2];
/** Covers the back walls from their footings to under their caps in `tex` (a tile every 2 m). */
function clad(object: Object3D, tex: (width: number, height: number) => MeshLambertMaterial['map']) {
  for (const scale2 of BACK) {
    const width = scale2.a1 - scale2.a0, height = 6.1 - scale2.y0, material = new MeshLambertMaterial({ map: tex(width / 2, height / 2) });
    const [x, y, z, ry] = scale2.side === 'n' ? [(scale2.a0 + scale2.a1) / 2, CY + (scale2.y0 + 6.1) / 2, scale2.face, 0] : [scale2.face, CY + (scale2.y0 + 6.1) / 2, (scale2.a0 + scale2.a1) / 2, Math.PI / 2];
    sheet(object, material, x, y, z, width, height, ry);
  }
}
/** Where the arena's wall lanterns hang (cellar.ts): along the north wall, and the west. */
const LANTERNS = {
  n: Array.from({ length: Math.floor((ARENA.x1 - 1 - ARENA.x0 - 1.5) / 2.4) + 1 }, (_, i) => ARENA.x0 + 1.5 + i * 2.4),
  w: Array.from({ length: Math.floor((ARENA.z1 - 1 - ARENA.z0 - 1.5) / 2.4) + 1 }, (_, i) => ARENA.z0 + 1.5 + i * 2.4),
};
/** Where the banners hang: between the lanterns, clear of the RING sign, the tunnel and the corners. */
const BANNERS: { side: 'n' | 'w'; a: number }[] = [
  ...[-10.75, -8.4, -3.45, -1.2, 1.2, 3.1].map(first2 => ({ side: 'n' as const, a: first2 })),
  ...[-6.8, -4.4, -2.0, 0.4, 2.8].map(first2 => ({ side: 'w' as const, a: first2 })),
];
/** The seats' cushions, a part of the stands each, shown with it (cellar.ts' parts). */
const seatGroups: { g: Object3D; part: Place['part'] }[] = [];

function buildStreet() {
  const street2 = tracks.street, NX = (ARENA.x0 + ARENA.x1) / 2, NZ = ARENA.z0 - 0.1;
  // 1–2: scrap tin patched over the piles, the ARENA board, and bare bulbs on a wire (the bulbs stay)
  {
    const group = look(street2, 1, 3, NX, CY, NZ);
    const patches: [('n' | 'w'), number, number, number, number][] = [
      ['n', -9.9, 1.6, 1.5, 1.9], ['n', -8.0, 2.9, 1.2, 1.5], ['n', -6.6, 1.3, 1.6, 1.4], ['n', -2.8, 1.7, 1.4, 2.0], ['n', -1.0, 3.4, 1.1, 1.3],
      ['n', 0.9, 1.5, 1.5, 1.7], ['n', 2.7, 2.6, 1.2, 1.8], ['n', -13.3, 2.2, 0.8, 1.6], ['n', -4.6, 4.9, 1.3, 1.0],
      ['w', -8.5, 1.8, 1.4, 1.9], ['w', -6.4, 3.2, 1.2, 1.4], ['w', -4.0, 1.5, 1.6, 1.6], ['w', -1.4, 2.6, 1.3, 2.1], ['w', 1.3, 1.6, 1.5, 1.5],
      ['w', 3.6, 2.9, 1.2, 1.6],
    ];
    TIN.forEach((tex, index) => sheets(group, new MeshLambertMaterial({ map: tex(0.7, 0.7) }), patches.filter((_, i) => i % 2 === index).map(([side, first2, y, width, height], i) => {
      const [x, yy, z, ry] = onBack(side, first2, y, 0.01 + (i % 2) * 0.004);
      return [x, yy, z, width, height, ry, (hash(i + index * 20) - 0.5) * 0.08];
    })));
    // the board, hand-painted, nailed up over the RING sign, above the lanterns
    const sign = board(256, 80, (context, width, height) => {
      context.fillStyle = '#7A5A3C'; context.fillRect(0, 0, width, height);
      for (let y = 0; y < height; y += 20) { context.fillStyle = 'rgba(30,18,10,.35)'; context.fillRect(0, y, width, 2); }
      context.fillStyle = '#F2EBDD'; context.font = `800 52px ${FONT}`; context.textAlign = 'center'; context.textBaseline = 'middle';
      context.save(); context.translate(width / 2, height / 2 + 4); context.rotate(-0.03); context.fillText('ARENA', 0, 0); context.restore();
      context.fillStyle = 'rgba(242,235,221,.5)'; context.fillRect(width * 0.62, height * 0.72, 3, 12);
    });
    sheet(group, sign, NX, CY + 4.75, ARENA.z0 - 0.085, 2.0, 0.62, 0, 0.03);
    const nails = new Build();
    for (const scale2 of [-1, 1]) nails.add(K.dot, 0x2E2E33, NX + scale2 * 0.9, CY + 4.75 + scale2 * 0.03, ARENA.z0 - 0.07, null, 0.03);
    add(group, nails.mesh(false));
  }
  {
    const group2 = look(street2, 1, 99, NX, CY + 4.4, NZ), offsetY = CY + 4.45, bulbs: Vector3[] = [];
    const run = (side: 'n' | 'w', hooks: number[]) => {
      const pt = (first2: number, y: number) => side === 'n' ? compute(first2, y, ARENA.z0 + 0.06) : compute(ARENA.x0 + 0.06, y, first2);
      const pts: Vector3[] = [];
      for (let i = 0; i + 1 < hooks.length; i++) {
        const span = sag(pt(hooks[i], offsetY), pt(hooks[i + 1], offsetY), 0.28, 8);
        pts.push(...(i ? span.slice(1) : span));
        for (const factor of [2, 4, 6]) bulbs.push(span[factor].clone().setY(span[factor].y - 0.1));
      }
      wire(group2, pts, 0.01, 0x1A1614);
    };
    run('n', [ARENA.x0 + 0.2, ...LANTERNS.n, ARENA.x1 - 0.2]);
    run('w', [ARENA.z0 + 0.2, ...LANTERNS.w, ARENA.z1 - 0.2]);
    balls(group2, glow(0xFFF1C8, 0xFFC872), bulbs, 0.055, 0.07);
    const caps = new Build();
    for (const bulb of bulbs) caps.add(tube(0.025, 0.025, 0.06, 6), 0x2A2420, bulb.x, bulb.y + 0.08, bulb.z);
    add(group2, caps.mesh(false));
  }
  // 2: sawdust over the dirt, pallets and flattened cardboard laid down to the ring, plank scraps leaning on it, a sack of
  // salt by its west steps
  {
    const group3 = look(street2, 2, 3, RING.x - 4.5, CY, RING.z + 3.5);
    const dust = new MeshLambertMaterial({ map: sawdust().tex, transparent: true, depthWrite: false });
    flat(group3, dust, [[-9.6, -3.2, 2.0, 1.6], [-9.2, 2.6, 2.4, 1.8], [-6.2, 3.6, 2.2, 1.4], [-2.6, 3.4, 1.8, 1.4], [-0.2, -2.0, 1.8, 1.6], [-6.6, -6.2, 2.0, 1.4]], CY + 0.006);
    const build = new Build(), PAL = [0xA88760, 0x9A7A52, 0xB0906A];
    /** A pallet, its slats along z, at (x, z). */
    const pallet = (x: number, z: number, factor: number) => {
      for (const dx of [-0.5, 0, 0.5]) build.add(G.box, 0x6A4E32, x + dx, CY + 0.04, z, null, [0.1, 0.08, 1.1]);
      for (let j = 0; j < 5; j++) build.add(G.box, PAL[(j + factor) % 3], x, CY + 0.09, z - 0.48 + j * 0.24, null, [1.2, 0.025, 0.16]);
    };
    pallet(-9.6, 4.6, 0); pallet(-9.6, 3.2, 1); pallet(-9.4, 1.9, 2);
    for (const [x, z, radius] of [[-8.0, 4.2, 0.3], [-7.0, 5.0, -0.2], [-8.6, 5.6, 0.5]]) build.add(G.box, 0xB8936A, x, CY + 0.01, z, [0, radius, 0], [1.0, 0.012, 0.8]);
    // plank scraps leaning on the ring's south and west sides
    for (const [x, rz] of [[-6.6, 0.12], [-5.4, -0.08], [-1.8, 0.15]]) build.add(G.box, x < -6 ? 0x7A6248 : 0x8E7050, RING.x + x + 4.4, CY + 0.36, RING.z + RING_HALF + 0.14, [-0.28, 0, rz], [0.24, 0.8, 0.035]);
    for (const [z, rx] of [[-3.7, 0.1], [0.7, -0.12]]) build.add(G.box, 0x84684C, RING.x - RING_HALF - 0.14, CY + 0.36, RING.z + z + 1.4, [rx, 0, 0.28], [0.035, 0.8, 0.24]);
    // the sack
    build.add(K.ball, 0xC9B98E, -8.1, CY + 0.24, -3.5, null, [0.24, 0.26, 0.2]);
    build.add(K.ball, 0xF4F1EA, -8.1, CY + 0.47, -3.5, null, [0.13, 0.05, 0.11]);
    build.add(tube(0.05, 0.07, 0.1, 6), 0x8A7A52, -8.1, CY + 0.5, -3.5);
    add(group3, build.mesh(true));
  }
  // 2–7: the ring's bales mended, a rope tied round them here and there (High: its loose ends)
  {
    const group4 = look(street2, 2, 8, RING.x, CY, RING.z), second = new Build(), ends = new Build(), out = RING_HALF - 0.08;
    for (let side = 0; side < 4; side++) {
      const angle = (side * Math.PI) / 2, nx = Math.cos(angle), nz = Math.sin(angle), alongZ = side % 2 === 0;
      for (const scale3 of [-1.6, 0.5, 2.3]) {
        const x = RING.x + nx * out - nz * scale3, z = RING.z + nz * out + nx * scale3;
        for (const y of [0.15, 0.44]) second.add(new TorusGeometry(0.17, 0.028, 4, 12), 0x5A4428, x, CY + y, z, alongZ ? [0, 0, 0] : [0, Math.PI / 2, 0]);
        for (const factor of [-1, 1]) ends.add(G.cone, 0x6E5530, x + nx * 0.2, CY + 0.5, z + nz * 0.2 + factor * 0.04 * (alongZ ? 1 : 0), [nz * 0.6, 0, -nx * 0.6], [0.025, 0.14, 0.025]);
      }
    }
    add(group4, second.mesh(false));
    const hi = add(group4, ends.mesh(false));
    detail(null, hi);
  }
  // 3–7: a wooden salt box over the tin bucket on the ring's north-east corner
  {
    const color2 = RING_HALF - 0.55, x = RING.x + color2, z = RING.z - color2, group5 = look(street2, 3, 8, x, CY + right, z), build2 = new Build();
    build2.add(rbox(0.52, 0.42, 0.52, 0.02), 0xB8925E, x, CY + right + 0.21, z);
    build2.add(rbox(0.56, 0.05, 0.56, 0.01), 0x6E4C30, x, CY + right + 0.41, z);
    build2.add(G.box, 0xF4F1EA, x, CY + right + 0.425, z, null, [0.44, 0.01, 0.44]);
    add(group5, build2.mesh(true));
  }
  // 3: the tin's down for fresh plank walls, and a walkway of planks to the ring's west steps (3–4: then polished, 5–)
  clad(look(street2, 3, 6, NX, CY, NZ), planks);
  const walkway = (from: number, to: number, color3: number[]) => {
    const group6 = look(street2, from, to, -9.6, CY, 2.4), build3 = new Build(), steps = RING.x - RING_HALF - PIT_STEPS[1].out - 0.2;
    for (let i = 0, z = 6.3; z > RING.z + 0.45; z -= 0.22, i++) build3.add(G.box, color3[i % color3.length], -9.6, CY + 0.012, z, null, [0.95, 0.024, 0.2]);
    for (let i = 0, x = -9.1; x < steps; x += 0.22, i++) build3.add(G.box, color3[(i + 1) % color3.length], x + 0.11, CY + 0.012, RING.z, null, [0.2, 0.024, 0.95]);
    for (const scale4 of [-1, 1]) build3.add(G.box, color3[2], -9.6 + scale4 * 0.5, CY + 0.014, (6.4 + RING.z + 0.45) / 2, null, [0.06, 0.028, 6.4 - RING.z - 0.45]);
    add(group6, build3.mesh(false));
  };
  walkway(3, 5, [0xD1A872, 0xC49A64, 0xA57A48]);
  // the cushions: navy (3–6), then purple (7–)
  const cushions = (from: number, to: number, color3: number, piping: number) => {
    const group6 = look(street2, from, to, ARENA.x0 + 2, CY + 1, ARENA.z0 + 2), geo = rbox(0.42, 0.07, 0.38, 0.025);
    const byPart = new Map<Place['part'], Build>();
    for (const place of places) {
      const build3 = byPart.get(place.part) ?? byPart.set(place.part, new Build()).get(place.part)!;
      // (the VIP boxes' seats are a cushion on each box's mat, under where the fan kneels)
      const y = place.part === 'vip' ? CY + 0.455 : place.pos.y + 0.06, z = place.part === 'vip' ? place.pos.z + 0.1 : place.pos.z;
      build3.add(geo, color3, place.pos.x, y, z);
      build3.add(G.box, piping, place.pos.x, y + 0.036, z, null, [0.3, 0.004, 0.02]);
    }
    for (const [part, build4] of byPart) { const mesh2 = add(group6, build4.mesh(false)); seatGroups.push({ g: mesh2, part }); }
  };
  cushions(3, 7, 0x2B3A67, 0x3E5088);
  // 4: nobori banners between the lanterns, and a scroll over the north tunnel: white and indigo (4–5), then purple and
  // gold (6–)
  const banners = (from: number, to: number, mats: MeshLambertMaterial[]) => {
    const group6 = look(street2, from, to, NX, CY + 3, NZ), build3 = new Build();
    mats.forEach((material, index) => sheets(group6, material, BANNERS.filter((_, i) => i % 2 === index).map(({ side, a }) => {
      const [x, y, z, ry] = onBack(side, a, 3.05, 0.05);
      return [x, y, z, 0.55, 2.3, ry];
    })));
    for (const { side, a } of BANNERS) for (const y of [4.22, 1.88]) {
      const [x, yy, z] = onBack(side, a, y, 0.07);
      build3.add(G.cyl, 0x2A1810, x, yy, z, side === 'n' ? [0, 0, Math.PI / 2] : [Math.PI / 2, 0, 0], [0.025, 0.66, 0.025]);
    }
    add(group6, build3.mesh(false));
  };
  const tex = (field: string, band: string, ink: string) => new MeshLambertMaterial({ map: banner(field, band, ink).tex, side: DoubleSide });
  banners(4, 6, [tex('#F2EEE4', '#26345E', '#1E1A18'), tex('#26345E', '#F2EEE4', '#F4F1EA')]);
  banners(6, 99, [tex('#4A2266', '#C9A23A', '#F2D06B'), tex('#5B2A86', '#C9A23A', '#F4F1EA')]);
  {
    const tx = TUNNELS.find(progress => progress.side === 'n')!.at, group6 = look(street2, 4, 99, tx, CY + 5.2, NZ);
    const scroll = board(128, 192, (context, width, height) => {
      context.fillStyle = '#EFE6CF'; context.fillRect(0, 0, width, height);
      context.strokeStyle = '#8A6A3A'; context.lineWidth = 4; context.strokeRect(8, 8, width - 16, height - 16);
      context.fillStyle = '#1E1A18'; context.font = `800 62px ${MINCHO}`; context.textAlign = 'center'; context.textBaseline = 'middle';
      context.fillText('相', width / 2, height * 0.32); context.fillText('撲', width / 2, height * 0.68);
    });
    sheet(group6, scroll, tx, CY + 5.2, ARENA.z0 - 0.06, 0.8, 1.2);
    const rods = new Build();
    for (const y of [5.82, 4.58]) rods.add(G.cyl, 0x2A1810, tx, CY + y, ARENA.z0 - 0.05, [0, 0, Math.PI / 2], [0.03, 0.92, 0.03]);
    add(group6, rods.mesh(false));
  }
  // 5: a stone floor, the walkway polished dark, and a deck of it round the ring's foot
  {
    const group7 = look(street2, 5, 99, RING.x, CY, RING.z), width = ARENA.x1 - ARENA.x0 + 0.2, distance = ARENA.z1 - ARENA.z0 + 0.2;
    const mesh2 = add(group7, new Mesh(new PlaneGeometry(width, distance), new MeshLambertMaterial({ map: stoneTiles(width / 4, distance / 4) })));
    mesh2.rotation.x = -Math.PI / 2; mesh2.position.set((ARENA.x0 + ARENA.x1) / 2, CY + 0.003, (ARENA.z0 + ARENA.z1) / 2); mesh2.receiveShadow = true;
    const build3 = new Build(), seams = new Build(), IN = RING_HALF - 0.05, OUT = RING_HALF + 1.0, mid = (IN + OUT) / 2;
    for (const [sx, sz, len, alongX] of [[0, -1, OUT * 2, true], [0, 1, OUT * 2, true], [-1, 0, IN * 2, false], [1, 0, IN * 2, false]] as const) {
      const x = RING.x + sx * mid, z = RING.z + sz * mid;
      build3.add(G.box, 0x4A2A1C, x, CY + 0.016, z, null, alongX ? [len, 0.026, OUT - IN] : [OUT - IN, 0.026, len]);
      for (let angle2 = -len / 2 + 0.3; angle2 < len / 2; angle2 += 0.3) seams.add(G.box, 0x2E1810, alongX ? x + angle2 : x, CY + 0.03, alongX ? z : z + angle2, null, alongX ? [0.012, 0.002, OUT - IN] : [OUT - IN, 0.002, 0.012]);
    }
    add(group7, build3.mesh(false));
    detail(null, add(group7, seams.mesh(false)));
  }
  walkway(5, 99, [0x4A2A1C, 0x52301F, 0x2E1810]);
  // 6: dark panelling with thin gold trim
  clad(look(street2, 6, 99, NX, CY, NZ), panels);
  // 7: purple cushions
  cushions(7, 99, 0x5B2A86, 0xC9A23A);
  // 8: a tournament dohyo, built over the pit: a mound of ochre clay with sloping sides, golden straw bales round the
  // ring with the four bulges out at north, south, east and west, more along the top's edge, steps cut into the clay,
  // raked sand round the ring, red lacquer salt boxes on two corners and a wooden water bucket on another
  {
    const group8 = look(street2, 8, 99, RING.x, CY, RING.z), build4 = new Build(), TOP = RING_HALF + 0.12, FOOT = RING_HALF + 0.32;
    const CLAY = 0xC98A4E, STRAW = 0xE2C064;
    // (the mound's a square frustum: a cylinder of four sides, turned to square up)
    build4.add(new CylinderGeometry(TOP * Math.SQRT2, FOOT * Math.SQRT2, right + 0.004, 4, 1), CLAY, RING.x, CY + (right + 0.004) / 2, RING.z, [0, Math.PI / 4, 0]);
    const top = canvasTex(512, 512, (context, width2, height) => {
      const px = width2 / (TOP * 2), cx = width2 / 2, radius2 = RING_R * px;
      context.fillStyle = '#D29A5C'; context.fillRect(0, 0, width2, height);
      const shine = context.createRadialGradient(cx, cx, radius2 * 0.2, cx, cx, radius2);
      shine.addColorStop(0, 'rgba(240,190,120,.35)'); shine.addColorStop(1, 'rgba(240,190,120,0)');
      context.fillStyle = shine; context.fillRect(0, 0, width2, height);
      // the band of raked sand round the ring, combed in rings
      context.fillStyle = '#E6CFA2'; context.beginPath(); context.arc(cx, cx, radius2 + 0.6 * px, 0, Math.PI * 2); context.arc(cx, cx, radius2 + 0.12 * px, 0, Math.PI * 2, true); context.fill();
      context.strokeStyle = 'rgba(150,110,60,.35)'; context.lineWidth = 1.5;
      for (let index = 0.18; index < 0.6; index += 0.07) { context.beginPath(); context.arc(cx, cx, radius2 + index * px, 0, Math.PI * 2); context.stroke(); }
    });
    const face = add(group8, new Mesh(new PlaneGeometry(TOP * 2, TOP * 2), new MeshLambertMaterial({ map: top.tex })));
    face.rotation.x = -Math.PI / 2; face.position.set(RING.x, CY + right + 0.006, RING.z); face.receiveShadow = true;
    // the ring of bales over the hawser, and the four bulges just out from it
    build4.add(new TorusGeometry(RING_R, 0.15, 6, 64), STRAW, RING.x, CY + right + 0.07, RING.z, [Math.PI / 2, 0, 0]);
    for (let index = 0; index < 4; index++) {
      const angle3 = (index * Math.PI) / 2;
      build4.add(new TorusGeometry(RING_R + 0.3, 0.12, 6, 10, 0.24), STRAW, RING.x, CY + right + 0.07, RING.z, [Math.PI / 2, 0, angle3 - 0.12]);
    }
    // bales along the top's four edges, and a band of rope on each
    for (let index2 = 0; index2 < 4; index2++) {
      const alongX = index2 % 2 === 0, scale4 = index2 < 2 ? -1 : 1, x = RING.x + (alongX ? 0 : scale4 * (TOP - 0.16)), z = RING.z + (alongX ? scale4 * (TOP - 0.16) : 0);
      build4.add(G.cyl, STRAW, x, CY + right + 0.09, z, alongX ? [0, 0, Math.PI / 2] : [Math.PI / 2, 0, 0], [0.1, TOP * 2 - 0.4, 0.1]);
    }
    // the steps, cut into the clay over the pallets, east and west, edged in straw
    for (const sx of [-1, 1]) for (const { out, top: top2 } of PIT_STEPS) {
      const x = RING.x + sx * (RING_HALF + out);
      build4.add(G.box, CLAY, x, CY + top2 / 2, RING.z, null, [0.5, top2 + 0.01, 1.32]);
      build4.add(G.cyl, STRAW, x + sx * 0.23, CY + top2 - 0.02, RING.z, [Math.PI / 2, 0, 0], [0.045, 1.3, 0.045]);
    }
    // the salt boxes, red lacquer on black stands, over the tin buckets' corners, and the water bucket
    const color3 = RING_HALF - 0.55;
    for (const [dx, dz] of [[color3, -color3], [-color3, -color3]]) {
      const x = RING.x + dx, z = RING.z + dz;
      build4.add(rbox(0.5, 0.12, 0.5, 0.015), 0x1E1612, x, CY + right + 0.06, z);
      build4.add(rbox(0.46, 0.3, 0.46, 0.02), 0xB0302A, x, CY + right + 0.27, z);
      build4.add(G.box, 0xF4F1EA, x, CY + right + 0.425, z, null, [0.38, 0.01, 0.38]);
    }
    build4.add(tube(0.26, 0.23, 0.36, 14), 0x9A6A3E, RING.x - color3, CY + right + 0.18, RING.z + color3);
    for (const y of [0.08, 0.28]) build4.add(new TorusGeometry(0.25, 0.015, 4, 16), 0x2E2E33, RING.x - color3, CY + right + y, RING.z + color3, [Math.PI / 2, 0, 0]);
    build4.add(tube(0.235, 0.235, 0.01, 14), 0x3C6E8F, RING.x - color3, CY + right + 0.34, RING.z + color3);
    add(group8, build4.mesh(true));
  }
}

// ---------- Pricier bowls: the soup square ----------
/** The square's corner posts (where its bamboo poles stand: cellar.ts), how high they stand, and where its back and
 *  sides hang their things. */
const POST = (() => {
  const { x0, x1, z0, z1 } = BAR;
  return [compute(x0 + 0.08, 0, z0 + 0.08), compute(x1 - 0.14, 0, z0 + 0.08), compute(x1 - 0.14, 0, z1 - 0.12), compute(x0 + 0.08, 0, z1 - 0.12)];
})();
const POLE = 2.7;
/** The square's three hung sides, post to post (none across the front, the camera's): west, back, east. */
const SIDES: [number, number][] = [[3, 0], [0, 1], [1, 2]];

function buildBowls() {
  const bowls2 = tracks.bowls, { x0, x1, z0, d, top: TOP } = BAR, MX = (x0 + x1) / 2;
  const tops = POST.map(vector => compute(vector.x, CY + POLE - 0.1, vector.z));
  // 1–2: its bamboo poles and the crossbar along its back, as they were
  {
    const group = look(bowls2, 1, 3, MX, CY, BAR.z), build = new Build(), SEG = POLE / 3;
    for (const vector of POST) for (let index = 0; index < 3; index++) {
      build.add(G.cyl, index % 2 ? 0x8FA552 : 0x7E9446, vector.x, CY + (index + 0.5) * SEG, vector.z, null, [0.06, SEG, 0.06]);
      build.add(G.cyl, 0x5E6E30, vector.x, CY + (index + 1) * SEG, vector.z, null, [0.072, 0.04, 0.072]);
    }
    build.add(G.cyl, 0x7E9446, MX, CY + POLE - 0.04, z0 + 0.08, [0, 0, Math.PI / 2], [0.05, x1 - x0 - 0.1, 0.05]);
    add(group, build.mesh(true));
  }
  /** Strings sagging between the poles, round the three sides, and what hangs off them: `hang(b, at, side, k)`. */
  const strings = (object: Object3D, hang: (at: Vector3, side: number, factor: number) => void) => {
    SIDES.forEach(([i, j], side) => {
      const along = sag(tops[i], tops[j], 0.3, 10);
      wire(object, along, 0.012, 0x1A1614);
      for (let index2 = 2; index2 < 10; index2 += 2) hang(along[index2], side, index2 / 2);
    });
  };
  // 1: rags on the frame, bare bulbs in tin-can shades on the strings, and a scrap of cardboard for a sign
  {
    const group2 = look(bowls2, 1, 2, MX, CY + POLE, z0), second = new Build(), bulbs: Vector3[] = [], RAG = [0x9A5A48, 0x5E6E7A, 0xA8946A, 0x7A6E5E];
    strings(group2, (point, side, factor) => {
      if ((factor + side) % 2) {
        bulbs.push(compute(point.x, point.y - 0.32, point.z));
        second.add(tube(0.05, 0.09, 0.1, 8, true), 0x8A9096, point.x, point.y - 0.18, point.z);
        second.add(G.cyl, 0x2A2420, point.x, point.y - 0.06, point.z, null, [0.008, 0.14, 0.008]);
      } else second.add(G.box, RAG[(factor + side) % 4], point.x, point.y - 0.26, point.z, [0, side === 1 ? 0 : Math.PI / 2, (factor % 2 ? 1 : -1) * 0.12], [0.26, 0.52, 0.015]);
    });
    // (rags over the crossbar too, between where the strings hang)
    for (let i = 0; i < 4; i++) second.add(G.box, RAG[(i + 1) % 4], x0 + 0.55 + i * 0.85, CY + POLE - 0.36, z0 + 0.11, [0, 0, (i % 2 ? 1 : -1) * 0.07], [0.46, 0.62, 0.015]);
    balls(group2, glow(0xFFF6D8, 0xFFD27A), bulbs, 0.085, 0.11);
    add(group2, second.mesh(true));
    const card = board(128, 64, (context, width, height) => {
      context.fillStyle = '#B08A5C'; context.fillRect(0, 0, width, height);
      context.fillStyle = 'rgba(90,60,30,.25)'; for (let x = 0; x < width; x += 6) context.fillRect(x, 0, 2, height);
      context.fillStyle = '#1E1612'; context.font = `800 30px ${MINCHO}`; context.textAlign = 'center'; context.textBaseline = 'middle';
      context.save(); context.translate(width / 2, height / 2 + 2); context.rotate(-0.06); context.fillText('ちゃんこ', 0, 0); context.restore();
    });
    sheet(group2, card, MX, CY + POLE + 0.2, z0 + 0.13, 1.05, 0.52, 0, 0.07);
  }
  /** The small plain wooden sign, standing over the back. */
  const woodSign = () => board(128, 48, (context, width, height) => {
    context.fillStyle = '#C9A877'; context.fillRect(0, 0, width, height);
    context.fillStyle = 'rgba(120,80,40,.18)'; for (let y = 4; y < height; y += 7) context.fillRect(0, y, width, 1.5);
    context.strokeStyle = '#5B3424'; context.lineWidth = 4; context.strokeRect(2, 2, width - 4, height - 4);
    context.fillStyle = '#2A1810'; context.font = `800 28px ${MINCHO}`; context.textAlign = 'center'; context.textBaseline = 'middle'; context.fillText('ちゃんこ', width / 2, height / 2 + 2);
  });
  const PAPER = glow(0xFFF6E6, 0xFFD48A);
  // 2: white paper lanterns on the strings, and a small wooden sign
  {
    const group3 = look(bowls2, 2, 3, MX, CY + POLE, z0), build2 = new Build(), lit: Vector3[] = [];
    strings(group3, point => {
      lit.push(compute(point.x, point.y - 0.22, point.z));
      for (const scale2 of [-1, 1]) build2.add(G.cyl, 0x1B2430, point.x, point.y - 0.22 + scale2 * 0.175, point.z, null, [0.07, 0.03, 0.07]);
    });
    balls(group3, PAPER, lit, 0.14, 0.18);
    add(group3, build2.mesh(false));
    sheet(group3, woodSign(), MX, CY + POLE + 0.12, z0 + 0.1, 0.8, 0.3);
  }
  // 3–: slim dark wooden posts, rails along the back and sides, lanterns hung from the side rails, the sign on the back
  // one, and a short indigo noren under it, high over the counter
  {
    const group4 = look(bowls2, 3, 99, MX, CY, BAR.z), build3 = new Build(), lit: Vector3[] = [], RAIL = CY + POLE - 0.06;
    for (const point of POST) build3.add(rbox(0.1, POLE, 0.1, 0.015), 0x3A2116, point.x, CY + POLE / 2, point.z);
    for (const [i, j] of SIDES) {
      const vector2 = POST[i], vector3 = POST[j], alongX = Math.abs(vector2.x - vector3.x) > 0.1, len = alongX ? Math.abs(vector2.x - vector3.x) : Math.abs(vector2.z - vector3.z);
      build3.add(rbox(alongX ? len + 0.1 : 0.08, 0.08, alongX ? 0.08 : len + 0.1, 0.01), 0x3A2116, (vector2.x + vector3.x) / 2, RAIL, (vector2.z + vector3.z) / 2);
      if (alongX) continue;
      for (let index2 = 1; index2 <= 3; index2++) {
        const z = vector2.z + (vector3.z - vector2.z) * (index2 / 4);
        lit.push(compute(vector2.x, RAIL - 0.3, z));
        build3.add(G.cyl, 0x1B2430, vector2.x, RAIL - 0.1, z, null, [0.006, 0.16, 0.006]);
        for (const scale2 of [-1, 1]) build3.add(G.cyl, 0x1B2430, vector2.x, RAIL - 0.3 + scale2 * 0.175, z, null, [0.07, 0.03, 0.07]);
      }
    }
    balls(group4, PAPER, lit, 0.14, 0.18);
    add(group4, build3.mesh(true));
    sheet(group4, woodSign(), MX, RAIL + 0.2, z0 + 0.08, 0.8, 0.3);
    const span = POST[1].x - POST[0].x - 0.16, width = span / 3;
    sheets(group4, crestCloth(), [0, 1, 2].map(factor => [POST[0].x + 0.08 + width * (factor + 0.5), RAIL - 0.33, z0 + 0.08, width - 0.04, 0.54] as [number, number, number, number, number]));
  }
  // 4: gold bands on the posts, a thin gold line round the counters' tops (not the flap's: it lifts), and a fugu
  // lantern hung out from the front corner post over the queue, high over their heads and clear of the flap
  {
    const group5 = look(bowls2, 4, 99, MX, CY + TOP, BAR.z), build4 = new Build(), GOLD = 0xD2AA4A, y = CY + TOP + 0.009;
    for (const vector4 of POST) for (const height of [0.12, POLE - 0.2]) build4.add(G.box, GOLD, vector4.x, CY + height, vector4.z, null, [0.11, 0.05, 0.11]);
    const line = (ax: number, az: number, bx: number, bz: number) => build4.add(G.box, GOLD, (ax + bx) / 2, y, (az + bz) / 2, null, [Math.max(0.02, Math.abs(bx - ax)), 0.006, Math.max(0.02, Math.abs(bz - az))]);
    // (the north counter's top, then the west one's, each just in from its edges)
    line(x0 - 0.01, z0 - 0.01, x1, z0 - 0.01); line(x0 + d + 0.01, z0 + d + 0.01, x1, z0 + d + 0.01);
    line(x0 - 0.01, z0 - 0.01, x0 - 0.01, FLAP.z0 - 0.02); line(x0 + d + 0.01, z0 + d + 0.01, x0 + d + 0.01, FLAP.z0 - 0.02);
    add(group5, build4.mesh(false));
    const vector5 = POST[3], fx = vector5.x - 0.46, fy = CY + 2.25, fz = vector5.z - 0.05, arm = new Build();
    arm.add(rbox(0.5, 0.05, 0.05, 0.01), 0x3A2116, vector5.x - 0.22, CY + 2.6, vector5.z);
    arm.add(G.cyl, 0x1B2430, fx, CY + 2.47, fz, null, [0.008, 0.26, 0.008]);
    arm.add(K.dot, 0x1E1612, fx - 0.2, fy + 0.04, fz + 0.08, null, 0.035);
    arm.add(K.dot, 0x1E1612, fx - 0.2, fy + 0.04, fz - 0.08, null, 0.035);
    add(group5, arm.mesh(false));
    const body = add(group5, mesh(K.ball, glow(0xF6C552, 0xE89A2A), fx, fy, fz));
    body.scale.set(0.26, 0.22, 0.22);
    // (High: its spines, its tail and fins)
    const fins = new Build();
    for (let i = 0; i < 14; i++) {
      const angle = (i / 14) * Math.PI * 2, entry = (i % 2 ? 0.5 : -0.3);
      fins.add(G.cone, 0xE8A23A, fx + Math.cos(angle) * 0.25, fy + Math.sin(entry) * 0.12, fz + Math.sin(angle) * 0.21, [Math.sin(angle) * 1.3, 0, -Math.cos(angle) * 1.3], [0.025, 0.07, 0.025]);
    }
    fins.add(G.cone, 0xE8A23A, fx + 0.3, fy, fz, [0, 0, -Math.PI / 2], [0.1, 0.14, 0.03]);
    for (const scale3 of [-1, 1]) fins.add(G.cone, 0xE8A23A, fx - 0.02, fy - 0.04, fz + scale3 * 0.2, [scale3 * 1.2, 0, 0], [0.05, 0.1, 0.02]);
    detail(null, add(group5, fins.mesh(false)));
  }
}

// ---------- Cellar crew: the prep hall and the hires ----------
/** The walls the camera sees the inside of, where the crew's panelling goes: the prep hall's north one (stone till the
 *  grow room's found, then planks), up to the grow room's gate's frame, and its west one, the hearth room's, either side
 *  of the doorway; and (`hall` false: the panelling only, not the plaster) the hearth room's and the cookware shop's
 *  north and west walls, round their doorways. `face` is where a panel on it stands. */
const WALLS = (() => {
  const door = (first2: string, second: string) => DOORS.find(object => object.a === first2 && object.b === second)!;
  const gate = door('prep', 'grow'), prep = door('kitchen', 'prep'), landing = door('landing', 'kitchen'), arena = door('kitchen', 'arena'), shop = door('kitchen', 'craft');
  return [
    { hall: true, side: 'n' as const, a0: PREP.x0 - 0.3, a1: gate.x0 - 0.9, face: PREP.z0 - 0.09 },
    { hall: true, side: 'w' as const, a0: PREP.z0 - 0.3, a1: prep.z0 - 0.3, face: PREP.x0 - 0.2 },
    { hall: true, side: 'w' as const, a0: prep.z1 + 0.3, a1: PREP.z1 + 0.1, face: PREP.x0 - 0.2 },
    { hall: false, side: 'n' as const, a0: KITCHEN.x0 - 0.3, a1: landing.x0 - 0.3, face: KITCHEN.z0 - 0.2 },
    { hall: false, side: 'n' as const, a0: landing.x1 + 0.3, a1: KITCHEN.x1 + 0.3, face: KITCHEN.z0 - 0.2 },
    { hall: false, side: 'w' as const, a0: KITCHEN.z0 - 0.3, a1: arena.z0 - 0.3, face: KITCHEN.x0 - 0.2 },
    { hall: false, side: 'w' as const, a0: arena.z1 + 0.3, a1: KITCHEN.z1 + 0.3, face: KITCHEN.x0 - 0.2 },
    { hall: false, side: 'n' as const, a0: CRAFT.x0 - 0.3, a1: shop.x0 - 0.3, face: CRAFT.z0 - 0.2 },
    { hall: false, side: 'n' as const, a0: shop.x1 + 0.3, a1: CRAFT.x1 + 0.3, face: CRAFT.z0 - 0.2 },
    { hall: false, side: 'w' as const, a0: CRAFT.z0 - 0.3, a1: CRAFT.z1 + 0.1, face: CRAFT.x0 },
  ];
})();
/** Panels along the hall's walls (or `all` of WALLS), below their rails: `fill` in a frame of `frame`, a post every metre
 *  or so, and (if `trim`) a thin line of it inset round each. */
function wainscot(object: Object3D, fill: number, frame: number, trim?: number, all = false) {
  const build = new Build(), y0 = 0.2, y1 = WALL - 0.08, height = y1 - y0;
  for (const scale2 of WALLS.filter(width => all || width.hall)) {
    const len = scale2.a1 - scale2.a0, count = Math.max(1, Math.round(len / 1.2)), at = (first2: number, out: number): [number, number] => scale2.side === 'n' ? [first2, scale2.face + out] : [scale2.face + out, first2];
    const piece = (first2: number, y: number, width: number, hh: number, out: number, depth: number, color2: number) => {
      const [x, z] = at(first2, out);
      build.add(G.box, color2, x, CY + y, z, null, scale2.side === 'n' ? [width, hh, depth] : [depth, hh, width]);
    };
    piece((scale2.a0 + scale2.a1) / 2, (y0 + y1) / 2, len, height, 0, 0.02, fill);
    for (const y of [y0, y1]) piece((scale2.a0 + scale2.a1) / 2, y, len, 0.06, 0.012, 0.03, frame);
    for (let index = 0; index <= count; index++) piece(scale2.a0 + (len * index) / count, (y0 + y1) / 2, 0.07, height, 0.012, 0.03, frame);
    if (trim !== undefined) for (let index2 = 0; index2 < count; index2++) {
      const a0 = scale2.a0 + (len * index2) / count + 0.12, a1 = scale2.a0 + (len * (index2 + 1)) / count - 0.12;
      for (const y of [y0 + 0.1, y1 - 0.1]) piece((a0 + a1) / 2, y, a1 - a0, 0.012, 0.016, 0.004, trim);
      for (const first2 of [a0, a1]) piece(first2, (y0 + y1) / 2, 0.012, height - 0.2, 0.016, 0.004, trim);
    }
  }
  return add(object, build.mesh(false));
}
/** The three pendant lamps, high over the middle of the hall, clear of the racks and barrels. */
const LAMPS = [13.8, 16.1, 18.4].map(x => compute(x, CY + 2.7, (PREP.z0 + PREP.z1) / 2 + 0.2));

function buildCrew() {
  const cellarcrew2 = tracks.cellarcrew, NX = (PREP.x0 + PREP.x1) / 2;
  // 3–7: white plaster panels framed in dark wood; 8–: dark wood panels with thin gold trim, round the hearth room and
  // the cookware shop too
  wainscot(look(cellarcrew2, 3, 8, NX, CY, PREP.z0), 0xEFEBE2, 0x3A2116);
  wainscot(look(cellarcrew2, 8, 99, KITCHEN.x1, CY, KITCHEN.z1), 0x4A2618, 0x2E160E, 0xD2AA4A, true);
  // 4–: two indigo hangings with the crest, standing on the north wall's rail beside the PREP sign (above the rice racks
  // that'll stand along it)
  {
    const group = look(cellarcrew2, 4, 99, NX, CY + WALL, PREP.z0 - 0.3), z = PREP.z0 - 0.3, build = new Build();
    const at = [PREP.x0 + 1.5, PREP.x0 + 4.5];
    sheets(group, crestCloth(), at.map(x => [x, CY + 1.6, z, 0.5, 0.7] as [number, number, number, number, number]));
    for (const x of at) {
      build.add(G.cyl, 0x2A1810, x, CY + 1.97, z, [0, 0, Math.PI / 2], [0.02, 0.62, 0.02]);
      for (const scale2 of [-1, 1]) build.add(G.box, 0x2A1810, x + scale2 * 0.3, CY + (WALL + 0.08 + 1.97) / 2, z, null, [0.03, 1.97 - WALL - 0.08, 0.03]);
    }
    add(group, build.mesh(false));
  }
  // 5–: three warm pendant lamps on long cords (High: the light pooled on the floor under each)
  {
    const group2 = look(cellarcrew2, 5, 99, NX, CY + 2.7, LAMPS[0].z), second = new Build();
    for (const vector of LAMPS) {
      second.add(G.cyl, 0x1E1612, vector.x, vector.y + 1.9, vector.z, null, [0.008, 3.6, 0.008]);
      second.add(tube(0.06, 0.26, 0.2, 14, true), 0xB8862E, vector.x, vector.y + 0.06, vector.z);
      second.add(tube(0.04, 0.06, 0.05, 8), 0x2A2420, vector.x, vector.y + 0.18, vector.z);
    }
    add(group2, second.mesh(false));
    balls(group2, glow(0xFFE6B0, 0xFFB850), LAMPS.map(left => compute(left.x, left.y - 0.02, left.z)), 0.09);
    const pool = canvasTex(64, 64, (context, width, height) => {
      const gr = context.createRadialGradient(width / 2, height / 2, 2, width / 2, height / 2, width / 2);
      gr.addColorStop(0, 'rgba(255,200,120,.55)'); gr.addColorStop(1, 'rgba(255,200,120,0)');
      context.fillStyle = gr; context.fillRect(0, 0, width, height);
    });
    const material = new MeshBasicMaterial({ map: pool.tex, transparent: true, depthWrite: false, blending: AdditiveBlending });
    const pools = new Group();
    for (const left of LAMPS) {
      const mesh2 = add(pools, new Mesh(new CircleGeometry(1.1, 20), material));
      mesh2.rotation.x = -Math.PI / 2; mesh2.position.set(left.x, CY + 0.02, left.z); mesh2.renderOrder = 2;
    }
    detail(null, add(group2, pools));
  }
  // 7–: the arena's stone floor (as its level 5 lays), a border of dark wood round it
  {
    const group3 = look(cellarcrew2, 7, 99, NX, CY, (PREP.z0 + PREP.z1) / 2), width = PREP.x1 - PREP.x0, distance = PREP.z1 - PREP.z0;
    const mesh3 = add(group3, new Mesh(new PlaneGeometry(width, distance), new MeshLambertMaterial({ map: stoneTiles(width / 4, distance / 4) })));
    mesh3.rotation.x = -Math.PI / 2; mesh3.position.set(NX, CY + 0.003, (PREP.z0 + PREP.z1) / 2); mesh3.receiveShadow = true;
    const build2 = new Build(), end = 0.14;
    for (const scale3 of [-1, 1]) {
      build2.add(G.box, 0x4A2A1C, NX, CY + 0.005, (PREP.z0 + PREP.z1) / 2 + scale3 * (distance / 2 - end / 2), null, [width, 0.006, end]);
      build2.add(G.box, 0x4A2A1C, NX + scale3 * (width / 2 - end / 2), CY + 0.005, (PREP.z0 + PREP.z1) / 2, null, [end, 0.006, distance - end * 2]);
    }
    add(group3, build2.mesh(false));
  }
}

/** What the hires wear at each level of Cellar crew, if anything but their own. */
const RAGS: Record<Role, [number, number]> = {
  washer: [0x7A6650, 0x9A8A6A], salter: [0x6B6F5E, 0xA8977A], picker: [0x857257, 0x8A7A62],
  cook: [0x6E5E52, 0x9C8A6A], attendant: [0x7C6A5C, 0xA8977A],
};
/** Something worn on a hire's body (it moves with them): a mesh of `geo` in `c`, sewn on (baked in with the rest of
 *  them; made as a mesh still, so the luck it's made on draws as it did). */
const wear = (person: Person, geo: BufferGeometry, color2: number, x: number, y: number, z: number, scale2: [number, number, number], rx = 0) => {
  const mesh2 = mesh(geo, color2, x, y, z); mesh2.scale.set(...scale2); mesh2.rotation.x = rx; person.sew(mesh2); return mesh2;
};
let collarGeo: TorusGeometry | null = null;
const COLLAR = () => (collarGeo ??= new TorusGeometry(0.19, 0.035, 5, 14));
/** Clothes for level `n` (from the outfit before, in the levels that change no clothes), or null for their own. */
function uniform(count: number): ((role: Role) => Person) | null {
  if (count <= 0) return null;
  if (count === 1) {
    return role => {
      const [shirt, rag] = RAGS[role], person = belowGround(new Person(shirt));
      person.headband(rag);
      // patches sewn on, front and back
      wear(person, G.box, 0x5E4E3C, 0.09, 0.64, 0.255, [0.1, 0.09, 0.02]);
      wear(person, G.box, 0x9A8466, -0.1, 0.5, -0.27, [0.11, 0.1, 0.02]);
      return person;
    };
  }
  if (count < 6) return () => { const person = belowGround(new Person(0x6A7A8C)); person.headband(0xF4F1EA); return person; };
  const [band, collar] = count < 8 ? [0x2B3A67, 0x2B3A67] : [0x5B2A86, 0x5B2A86];
  return () => {
    const person = belowGround(new Person(0xF4F6F8));
    person.headband(band);
    wear(person, G.cyl, 0xF4F6F8, 0, 1.21, 0.02, [0.18, 0.12, 0.18]);
    wear(person, COLLAR(), collar, 0, 0.9, 0.02, [1, 1, 1], Math.PI / 2);
    if (count >= 8) wear(person, K.dot, 0xD2AA4A, 0.08, 0.72, 0.265, [0.035, 0.035, 0.012]);
    return person;
  };
}
/** The levels at which the hires' clothes change. */
const dressedAt = (count: number) => (count <= 0 ? 0 : count === 1 ? 1 : count < 6 ? 2 : count < 8 ? 6 : 8);
let dressed = -1;

// ---------- keeping them in step ----------
let made = false;
/** Not with a boss in, nor while a scene has the player: then what's new just pops in (as for the cellar's tiles). */
const free = () => !currentFight().rush && !player.held && !staging();

/** Shows each of the cellar's upgrades as it is, the first time quietly (just loaded), and puts what a level bought
 *  changed in the spotlight. Stage 3 only. */
export function updCellarLooks() {
  if (stage.n !== 3) return;
  if (!made) {
    made = true;
    apart(() => { buildStreet(); buildBowls(); buildCrew(); }, dice(0x100C5));
  }
  for (const seatGroup of seatGroups) seatGroup.g.visible = seatGroup.part === 'base' || parts[seatGroup.part].visible;
  for (const track of Object.values(tracks)) {
    const count = mods[track.id];
    if (count === track.at) continue;
    const up = track.at >= 0 && count > track.at, lit: Object3D[] = [];
    for (const left of track.looks) {
      const want = left.from <= count && count < left.to;
      if (want && !left.o.visible && up) { popIn(left.o); lit.push(left.o); }
      left.o.visible = want;
    }
    if (track.id === 'bowls') barFrame.visible = count === 0;
    if (track.id === 'cellarcrew' && dressedAt(count) !== dressed) {
      // (in their own clothes to begin with: nothing to change; and clothes made off the game's luck, as scenery is)
      const first = dressed < 0;
      dressed = dressedAt(count);
      const hires = first && !dressed ? [] : quietly(() => dressCrew(uniform(dressed)));
      // (the spotlight's on the prep hall's own, if any are hired)
      if (up) { const here = hires.filter(object => object.position.x > PREP.x0 && object.position.x < PREP.x1); lit.push(...(here.length ? here : hires)); }
    }
    track.at = count;
    if (up && lit.length && free()) spotlight(lit, { close: track.close(Math.min(count, 8)), when: free });
  }
}
