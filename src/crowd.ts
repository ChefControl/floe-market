// The Undertow's locals (stage 3): the fish who fill the club of an evening, there to make it feel alive. None of them
// has a word for you (the regulars and the Family do the talking). A dozen in the audience at the little tables fanned
// round the stage, in twos and threes, watching the show, nodding along on the beat, now and then a sip of their drink
// or a word with whoever they're with, and a round of applause at the end of each time through the tune; pairs in the
// booths round the walls, talking across their tables, taking turns; three on the bar stools; two talking at the high
// table by the bar; two couples dancing slowly on the dance floor in front of the band; and a shrimp of
// a waiter in a white jacket doing the rounds with a tray, from the bar to the tables and the booths and back. Built like the Family (family.ts),
// each from one of a few fish heads in its own colours, and each figure's still parts merged into a few meshes.
import { CylinderGeometry, Group, MeshLambertMaterial, type Object3D, TorusGeometry } from 'three';
import { groove } from './band';
import { CY, parts } from './cellar';
import { AUDIENCE_CHAIRS, BAR_STOOLS, BOOTH_SEATS, CHAT, DANCERS, STAGE, WAITER_ROUND } from './cellarPlan';
import { Hood, settle } from './family';
import { eye } from './regulars';
import { G, mesh } from './render';

const put = <Item extends Object3D>(parent: Object3D, model: Item) => { parent.add(model); return model; };
const glowing = (color: number, emissive: number) => new MeshLambertMaterial({ color, emissive });
const DRINK = glowing(0xE8A83A, 0x5A3200), WINE = glowing(0xB8324A, 0x3A0812);

// ---------- their heads ----------
type Shape = 'round' | 'long' | 'tall' | 'flat' | 'clown' | 'spiky';
interface Fish {
  shape: Shape; skin: number; belly: number; fin: number; iris?: number; lid?: number;
  coat: number; lapel: number; shirt: number;
  hat?: 'fedora' | 'cloche' | 'cap'; hatColor?: number; band?: number;
  pearls?: boolean; monocle?: boolean; stripes?: number; lips?: number;
}
/** A stripe round a fish's head (`r` round `at`, its radii), `d` from its middle along its length and `w` wide, tipped
 *  forward `tilt`: a slice of the head's own shape, a shade bigger, so it hugs the head instead of standing out of it
 *  like a card; with `arch`, only over the top (a stripe across the back). */
function band(object: Object3D, color2: number, at: readonly number[], radius: readonly number[], distance: number, width: number, tilt = 0, arch = false) {
  const slice = (z: number) => Math.sqrt(Math.max(0.04, 1 - (z / radius[2]) ** 2)) * 1.03;
  const geo = new CylinderGeometry(slice(distance + width / 2), slice(distance - width / 2), 1, 16, 1, false, arch ? Math.PI / 2 : 0, arch ? Math.PI : Math.PI * 2);
  const second = put(object, mesh(geo, color2, at[0], at[1] - distance * Math.sin(tilt), at[2] + distance * Math.cos(tilt)));
  second.scale.set(radius[0], width, radius[1]); second.rotation.x = Math.PI / 2 + tilt;
  return second;
}
/** One of the locals: a Hood in its coat, and a fish's head on it, `f`'s shape and colours, its hat and its trimmings. */
function local(fish2: Fish) {
  const hood = new Hood({ coat: fish2.coat, lapel: fish2.lapel, shirt: fish2.shirt, hand: fish2.skin }), head2 = hood.head;
  const eyes = (x: number, y: number, z: number, radius: number) => { for (const sx of [-1, 1]) eye(head2, sx * x, y, z, radius, { skin: fish2.skin, white: 0xF2EEE2, iris: fish2.iris ?? 0x2A2A2E, lid: fish2.lid ?? -0.1 }); };
  const fin = (x: number, y: number, z: number, sx: number, sy: number, sz: number, rx = 0) => { const mesh2 = put(head2, mesh(G.cone, fish2.fin, x, y, z)); mesh2.scale.set(sx, sy, sz); mesh2.rotation.x = rx; return mesh2; };
  let top = 0.38;
  if (fish2.shape === 'round' || fish2.shape === 'clown') {
    put(head2, mesh(G.sphere, fish2.skin, 0, 0.2, 0.02, true)).scale.set(0.2, 0.2, 0.21);
    put(head2, mesh(G.sphere, fish2.belly, 0, 0.12, 0.08)).scale.set(0.15, 0.1, 0.15);
    eyes(0.1, 0.25, 0.15, 0.05);
    const lip = put(head2, mesh(new TorusGeometry(0.04, 0.018, 6, 12), fish2.lips ?? fish2.fin, 0, 0.14, 0.215)); lip.scale.set(1, 0.8, 1);
    fin(0, 0.42, -0.05, 0.02, 0.1, 0.12, -0.5);
    if (fish2.shape === 'clown') for (const distance of [0.1, -0.1]) band(head2, 0xF6F2EA, [0, 0.2, 0.02], [0.2, 0.2, 0.21], distance, 0.06, 0.15);
  } else if (fish2.shape === 'long') {
    put(head2, mesh(G.sphere, fish2.skin, 0, 0.2, 0.06, true)).scale.set(0.15, 0.16, 0.27);
    put(head2, mesh(G.sphere, fish2.belly, 0, 0.12, 0.1)).scale.set(0.12, 0.07, 0.22);
    const snout = put(head2, mesh(G.cone, fish2.skin, 0, 0.18, 0.36)); snout.scale.set(0.07, 0.14, 0.06); snout.rotation.x = Math.PI / 2;
    put(head2, mesh(G.box, 0x2A2A30, 0, 0.13, 0.3)).scale.set(0.08, 0.008, 0.09);
    for (let i = 0; i < (fish2.stripes ?? 0); i++) band(head2, fish2.fin, [0, 0.2, 0.06], [0.15, 0.16, 0.27], -0.2 + i * 0.075, 0.025, 0, true);
    eyes(0.1, 0.24, 0.2, 0.04);
    fin(0, 0.38, -0.05, 0.02, 0.12, 0.16, -0.6);
    top = 0.33;
  } else if (fish2.shape === 'tall' || fish2.shape === 'spiky') {
    put(head2, mesh(G.sphere, fish2.skin, 0, 0.22, 0.03, true)).scale.set(0.13, 0.24, 0.2);
    for (let i = 0; i < (fish2.stripes ?? 0); i++) band(head2, fish2.fin, [0, 0.22, 0.03], [0.13, 0.24, 0.2], -0.15 + i * 0.09, 0.03);
    eyes(0.08, 0.27, 0.15, 0.045);
    put(head2, mesh(G.sphere, fish2.lips ?? 0x2A2A30, 0, 0.12, 0.21)).scale.set(0.035, 0.02, 0.015);
    if (fish2.shape === 'spiky') for (let i = 0; i < 5; i++) fin(0, 0.44 + (i % 2) * 0.03, -0.12 + i * 0.06, 0.012, 0.2, 0.012, -0.35 + i * 0.12);
    else { fin(0, 0.52, -0.06, 0.018, 0.22, 0.1, -0.5); fin(0, -0.02, -0.06, 0.018, 0.18, 0.08, Math.PI + 0.5); }
    top = 0.44;
  } else {
    // a flatfish: wide and low, both eyes up on top on one side, a crooked mouth
    put(head2, mesh(G.sphere, fish2.skin, 0, 0.16, 0.03, true)).scale.set(0.27, 0.11, 0.22);
    for (const [x, z] of [[-0.15, 0.06], [0.12, -0.08], [0.02, 0.1], [0.18, 0.08]]) put(head2, mesh(G.sphere, fish2.fin, x, 0.255, z)).scale.set(0.03, 0.01, 0.03);
    for (const [x, z] of [[-0.03, 0.12], [0.09, 0.08]]) eye(head2, x, 0.26, z, 0.04, { skin: fish2.skin, white: 0xF2EEE2, iris: fish2.iris ?? 0x6A5A2A, lid: -0.4 });
    const mesh2 = put(head2, mesh(G.box, 0x3A2E24, -0.08, 0.12, 0.23)); mesh2.scale.set(0.1, 0.01, 0.01); mesh2.rotation.z = 0.25;
    top = 0.27;
  }
  if (fish2.hat === 'fedora') {
    const hat = put(head2, new Group()); hat.position.set(0, top, -0.01); hat.rotation.set(-0.08, 0, 0.06);
    put(hat, mesh(new CylinderGeometry(0.13, 0.15, 0.12, 16), fish2.hatColor ?? 0x2A2A30, 0, 0.06, 0));
    put(hat, mesh(new CylinderGeometry(0.25, 0.25, 0.014, 20), fish2.hatColor ?? 0x2A2A30, 0, 0, 0));
    put(hat, mesh(new CylinderGeometry(0.152, 0.152, 0.025, 16), fish2.band ?? 0x8E1E2E, 0, 0.018, 0));
  } else if (fish2.hat === 'cloche') {
    const hat = put(head2, new Group()); hat.position.set(0, top - 0.06, -0.01); hat.rotation.set(-0.15, 0, 0);
    put(hat, mesh(G.sphere, fish2.hatColor ?? 0x6A1E3A, 0, 0.02, 0)).scale.set(0.19, 0.12, 0.2);
    put(hat, mesh(new CylinderGeometry(0.21, 0.23, 0.02, 18), fish2.hatColor ?? 0x6A1E3A, 0, -0.04, 0.01));
    put(hat, mesh(G.sphere, fish2.band ?? 0xF2E2B0, 0.13, 0.04, 0.08)).scale.set(0.03, 0.03, 0.02);
  } else if (fish2.hat === 'cap') {
    const hat = put(head2, new Group()); hat.position.set(0, top - 0.02, 0.02); hat.rotation.set(-0.12, 0, 0);
    put(hat, mesh(G.sphere, fish2.hatColor ?? 0x5A4E3A, 0, 0.02, -0.02)).scale.set(0.18, 0.06, 0.2);
    put(hat, mesh(G.box, fish2.hatColor ?? 0x5A4E3A, 0, 0.0, 0.17)).scale.set(0.2, 0.015, 0.12);
  }
  if (fish2.pearls) for (let i = 0; i < 9; i++) { const angle = -1.2 + 2.4 * i / 8; put(hood.body, mesh(G.sphere, 0xF4F0E4, Math.sin(angle) * 0.17, 0.9 - Math.cos(angle) * 0.05, 0.12 + Math.cos(angle) * 0.1)).scale.setScalar(0.022); }
  if (fish2.monocle) { const mesh3 = put(head2, mesh(new TorusGeometry(0.05, 0.007, 5, 16), 0xC9A23A, 0.1, fish2.shape === 'long' ? 0.24 : 0.25, 0.2)); mesh3.rotation.y = 0.3; }
  return hood;
}

/** A shrimp of a waiter: a long pink head curling forward to a spike, its shell in bands, eyes on stalks, long feelers
 *  swept back; a short white jacket and a black bow tie, a tray of drinks held up on one hand. */
function shrimp() {
  const PINK = 0xF08A6A, PALE = 0xF8C8B0, hood = new Hood({ coat: 0xF2EEE6, lapel: 0xDCD6CA, shirt: 0xF2EEE6, hand: PINK }), head2 = hood.head;
  put(hood.body, mesh(G.sphere, 0x111114, -0.04, 0.88, 0.235)).scale.set(0.04, 0.025, 0.02);
  put(hood.body, mesh(G.sphere, 0x111114, 0.04, 0.88, 0.235)).scale.set(0.04, 0.025, 0.02);
  for (let i = 0; i < 4; i++) put(head2, mesh(G.sphere, i % 2 ? PINK : PALE, 0, 0.12 + i * 0.07, 0.04 - i * 0.03, true)).scale.set(0.16 - i * 0.015, 0.06, 0.18 - i * 0.02);
  const spike = put(head2, mesh(G.cone, PINK, 0, 0.36, 0.2)); spike.scale.set(0.02, 0.2, 0.02); spike.rotation.x = 1.3;
  for (const sx of [-1, 1]) {
    const stalk = put(head2, mesh(G.cyl, PINK, sx * 0.07, 0.36, 0.1)); stalk.scale.set(0.012, 0.08, 0.012);
    put(head2, mesh(G.sphere, 0x111114, sx * 0.07, 0.41, 0.11)).scale.setScalar(0.028);
    const feeler = put(head2, mesh(G.cyl, PINK, sx * 0.06, 0.55, -0.15)); feeler.scale.set(0.005, 0.5, 0.005); feeler.rotation.set(-0.9, 0, -sx * 0.25);
  }
  const tray = put(hood.arms[0], new Group()); tray.position.set(0, -0.4, 0.02);
  put(tray, mesh(new CylinderGeometry(0.17, 0.17, 0.015, 20), 0xC9CDD2, 0, 0, 0));
  put(tray, mesh(new CylinderGeometry(0.03, 0.025, 0.09, 10), DRINK, 0.06, 0.05, 0.03));
  put(tray, mesh(new CylinderGeometry(0.03, 0.025, 0.09, 10), WINE, -0.05, 0.05, -0.04));
  return { g: hood, tray };
}

/** A drink in a hand: on the hand at the end of arm `a`. */
const holding = (group: Group, mat: MeshLambertMaterial) => put(group, mesh(new CylinderGeometry(0.03, 0.025, 0.09, 10), mat, 0, -0.42, 0.04));

// ---------- who's in ----------
/** Their colours: a fish's skin, belly and fins. */
const KIND = {
  goldfish: [0xF29A3A, 0xF8D08A, 0xE0602A], mackerel: [0x5A7A9A, 0xD8E0E8, 0x2A3A4E], angel: [0xE8E2C0, 0xF4F0E0, 0x1E1E22],
  carp: [0xB89A5A, 0xE0CC98, 0x8A6A34], flounder: [0x9A8A6A, 0xD8CCA8, 0x6A5A3E], tuna: [0x2E3E5E, 0xC8D0D8, 0xE8C43A],
  betta: [0x8A2A6A, 0xC85A9A, 0x5A1A8A], snapper: [0xD8604A, 0xF0A890, 0xA83A2A], herring: [0xB8C4CC, 0xE8EEF2, 0x4E7A8E],
  cod: [0x7A8A5A, 0xC8CCA0, 0x4E5A34], parrot: [0x3AB8A0, 0xA8E8D8, 0x2A7A9A], tang: [0x2A5AC8, 0x8AB0F0, 0xF2C83A],
  yellow: [0xF2D03A, 0xF8E890, 0xC8A020], wrasse: [0x6AC86A, 0xC8F0C0, 0x2A6A3A], clown: [0xF07A2A, 0xF8B070, 0x1E1E22],
} as const;
/** Their clothes: coat, lapels, shirt. */
const DRESS = {
  plum: [0x7A1E3A, 0x5A1028, 0xF2E2D0], charcoal: [0x2E3440, 0x22272F, 0xE8E2D4], teal: [0x2A4A5A, 0x1E3844, 0xF2EEE2],
  tweed: [0x4A3A2A, 0x3A2C1E, 0xE8E0CC], navy: [0x1E2A3A, 0x141C28, 0xF2EEE2], moss: [0x3A4A3A, 0x2A382A, 0xE8E2D0],
  black: [0x1A1A20, 0x0E0E12, 0xF2EEE2], violet: [0x2A1A3A, 0x1E1028, 0xE8D8E8], camel: [0x8A6A44, 0x6A5034, 0xF2E8D8],
  wine: [0x5A1A24, 0x401018, 0xF2E2D0], cream: [0xE8E0CC, 0xCFC6B0, 0x3A2A2A],
} as const;
const fish = (shape: Shape, kind: keyof typeof KIND, dress: keyof typeof DRESS, more: Partial<Fish> = {}): Fish => {
  const [skin, belly, fin] = KIND[kind], [coat, lapel, shirt] = DRESS[dress];
  return { shape, skin, belly, fin, coat, lapel, shirt, ...more };
};
/** Someone sat down: who they look at (the stage, or whoever they're with), how often they drink, how much they nod,
 *  whether they clap at the end of the tune; and, if they're with someone, who, and when it's their turn to talk. */
interface Sitter { g: Hood; sip: number; every: number; nod: number; claps: boolean; watch: { x: number; z: number } | null; mate?: Hood; turn: number }
const sitters: Sitter[] = [];
const watchStage = { x: STAGE.x, z: STAGE.z + 0.3 };
const seat = (fish2: Fish, at: { x: number; z: number; face: number }, height: number, drink: MeshLambertMaterial, partial: Partial<Sitter> = {}) => {
  const hood = local(fish2).sit(height);
  hood.position.set(at.x, CY, at.z); hood.rotation.y = at.face;
  holding(hood.arms[1], drink);
  settle(hood); parts.den.add(hood);
  const count = sitters.length;
  const sitter: Sitter = { g: hood, sip: 2 + (count * 2.9) % 9, every: 8 + (count * 2.3) % 7, nod: [0.08, 0.05, 0.1, 0.03, 0.09, 0.06, 0.07, 0.04][count % 8], claps: true, watch: null, turn: (count * 3.7) % 11, ...partial };
  sitters.push(sitter);
  return sitter;
};
// (the audience, at the tables fanned round the stage: who sits where, chair by chair; the rest of the chairs empty)
const AUDIENCE_FISH: (Fish | null)[] = [
  fish('round', 'goldfish', 'plum', { hat: 'cloche', hatColor: 0x8E1E2E, pearls: true, lips: 0xD8402A }), fish('long', 'mackerel', 'charcoal', { stripes: 4, hat: 'fedora', hatColor: 0x3A3E46 }),
  null, fish('tall', 'angel', 'teal', { stripes: 3, pearls: true, lips: 0xC8324A }),
  fish('round', 'carp', 'tweed', { hat: 'cap', monocle: true }), fish('clown', 'clown', 'navy', { lips: 0xD85A1A }),
  fish('tall', 'betta', 'violet', { hat: 'cloche', hatColor: 0x1E1028, band: 0xE8C43A, lips: 0xE8486A }), fish('long', 'tuna', 'black', { stripes: 2, hat: 'fedora', hatColor: 0x6A6E74, band: 0x1A1A20 }),
  fish('flat', 'flounder', 'moss', { iris: 0x2A6A3A }), null, fish('round', 'snapper', 'charcoal', { hat: 'fedora' }),
  null, fish('round', 'yellow', 'camel', { hat: 'cloche', hatColor: 0x3A6A8A, pearls: true }), null,
  fish('long', 'tang', 'wine', { stripes: 0, hat: 'fedora', hatColor: 0x2A2A30, band: 0xC9A23A }), fish('tall', 'wrasse', 'cream', { stripes: 2, lips: 0xC8324A }), fish('round', 'cod', 'tweed', { hat: 'cap', hatColor: 0x5A4E3A }),
];
const audience: Sitter[] = [];
AUDIENCE_FISH.forEach((fish2, i) => { if (fish2) audience.push(seat(fish2, AUDIENCE_CHAIRS[i], 0.47, i % 3 === 1 ? WINE : DRINK, { watch: watchStage })); });
// (those sat at the same table are together: now and then one turns to the other for a word)
for (const sitter of audience) {
  const mate = audience.filter(second => second !== sitter).sort((x, y) => x.g.position.distanceTo(sitter.g.position) - y.g.position.distanceTo(sitter.g.position))[0];
  if (mate && mate.g.position.distanceTo(sitter.g.position) < 1.1) sitter.mate = mate.g;
}
// (in the booths round the walls, facing each other across their tables, talking; the first booth's Doc Murk's)
const BOOTH_FISH: [Fish | null, Fish | null][] = [
  [null, null],
  [fish('long', 'herring', 'camel', { hat: 'cap', hatColor: 0x3A3430 }), fish('round', 'parrot', 'wine', { hat: 'cloche', hatColor: 0x2A5A6A, pearls: true, lips: 0xE87A9A })],
  [fish('tall', 'angel', 'black', { stripes: 3, hat: 'fedora', hatColor: 0x1A1A20 }), fish('round', 'goldfish', 'teal', { pearls: true, lips: 0xD8402A })],
  [fish('flat', 'flounder', 'charcoal', {}), null],
  [fish('long', 'mackerel', 'navy', { stripes: 3, monocle: true }), fish('tall', 'betta', 'plum', { hat: 'cloche', hatColor: 0x5A1A8A, lips: 0xE8486A })],
];
BOOTH_FISH.forEach((pair, index) => {
  const placed = pair.map((fish2, index2) => (fish2 ? seat(fish2, BOOTH_SEATS[index][index2], 0.51, index2 ? WINE : DRINK, { claps: false }) : null));
  if (placed[0] && placed[1]) { placed[0].mate = placed[1].g; placed[1].mate = placed[0].g; placed[1].turn = placed[0].turn + 4; }
});
// (three at the bar, sat on the stools either side of where you order, their backs to the room)
const BAR_FISH: [number, Fish][] = [
  [0, fish('long', 'herring', 'tweed', { stripes: 0, hat: 'cap', hatColor: 0x3A3430 })],
  [1, fish('round', 'cod', 'violet', { hat: 'fedora', hatColor: 0x4A3A2A })],
  [4, fish('round', 'snapper', 'moss', { hat: 'cap', hatColor: 0x2A3A2A })],
];
const bar = BAR_FISH.map(([i, fish2]) => seat(fish2, { ...BAR_STOOLS[i], face: Math.PI }, 0.85, DRINK, { claps: false, nod: 0.05 }));

// (the two at the high table by the bar: a barracuda and a parrotfish, taking turns)
const talkers = [
  local(fish('long', 'herring', 'tweed', { stripes: 3, hat: 'fedora', hatColor: 0x22262C, band: 0xC9A23A })),
  local(fish('round', 'parrot', 'plum', { hat: 'cloche', hatColor: 0x2A5A6A, pearls: true, lips: 0xE87A9A })),
];
talkers.forEach((hood, index) => {
  const at = index ? CHAT.b : CHAT.a;
  hood.position.set(at.x, CY, at.z); hood.rotation.y = at.face;
  holding(hood.arms[0], index ? WINE : DRINK);
  settle(hood); parts.den.add(hood);
});

// (two couples on the dance floor in front of the band: a lionfish in red with a sailfish in a white dinner jacket, and
// a goldfish in green with a tuna in a dark suit)
const dancers = [
  local({ shape: 'spiky', skin: 0xF2E2D0, belly: 0xF8F0E4, fin: 0xC83A2A, stripes: 4, coat: 0xA81E2E, lapel: 0x7A1020, shirt: 0xF2E2D0, lips: 0xC8243A, pearls: true }),
  local({ shape: 'long', skin: 0x2A4A8A, belly: 0xD0D8E8, fin: 0x1A2A5A, stripes: 0, coat: 0xF2EEE6, lapel: 0xDCD6CA, shirt: 0x1A1A20 }),
  local(fish('round', 'goldfish', 'moss', { hat: 'cloche', hatColor: 0x1E3A2E, band: 0xE8C43A, lips: 0xD8402A })),
  local(fish('long', 'tuna', 'charcoal', { stripes: 2, hat: 'fedora', hatColor: 0x22262C })),
];
for (const dancer of dancers) { settle(dancer); parts.den.add(dancer); }

// (the waiter)
const waiter = shrimp();
settle(waiter.g, true);
waiter.g.position.set(WAITER_ROUND[0].x, CY, WAITER_ROUND[0].z);
parts.den.add(waiter.g);
waiter.g.arms[0].rotation.set(-1.45, 0, 0.2);
let leg = 0, next = 1, pause = 0;

/** Everyone, for the tests. */
export const crowd = { audience: audience.map(sitter2 => sitter2.g), booths: sitters.filter(sitter2 => !sitter2.claps && !bar.includes(sitter2)).map(sitter2 => sitter2.g), bar: bar.map(sitter2 => sitter2.g), talkers, dancers, waiter: waiter.g };

let time = 0, clap = 0, lastBar = 0, turn = 0;
/** The locals, every frame (once the club's found). */
export function updCrowd(dt: number) {
  time += dt;
  // the end of the tune, each time round: a round of applause from the audience
  if (lastBar === 15 && groove.bar === 0) clap = 2.6;
  lastBar = groove.bar;
  clap = Math.max(0, clap - dt);
  for (const sitter2 of sitters) {
    // a word with whoever they're with now and then (the booths, all the time, taking turns)
    const cycle = sitter2.watch ? 14 : 8, into = (time + sitter2.turn) % cycle, talking = !!sitter2.mate && into < (sitter2.watch ? 2.2 : 3.6);
    sitter2.g.watch = talking ? sitter2.mate!.position : sitter2.watch;
    sitter2.g.talking = talking;
    if (talking && Math.floor((time + sitter2.turn) * 4) !== Math.floor((time + sitter2.turn - dt) * 4)) sitter2.g.syllable();
    sitter2.g.update(dt);
    sitter2.g.head.rotation.x += groove.beat * sitter2.nod;
    sitter2.sip -= dt;
    if (sitter2.sip < -1.6) sitter2.sip += sitter2.every;
    const sip = sitter2.sip < 0 ? Math.sin(Math.PI * -sitter2.sip / 1.6) : 0;
    if (sitter2.claps && clap > 0) {
      const factor = Math.min(1, clap / 0.4, (2.6 - clap) / 0.25), open = Math.abs(Math.sin(time * 17));
      for (const [i, group] of sitter2.g.arms.entries()) { const sd = i ? 1 : -1; group.rotation.set(-0.5 - factor * 0.75, 0, -sd * factor * (0.3 + 0.25 * open)); }
    } else {
      sitter2.g.arms[0].rotation.set(talking ? -0.9 + Math.sin(time * 3.3) * 0.25 : -0.45, 0, 0.05);
      sitter2.g.arms[1].rotation.set(-0.45 - sip * 1.6, 0, -0.05 - sip * 0.35);
    }
  }
  // the two at the high table: one talking a while, hands going, the other nodding, then the other way about
  const who = Math.floor(time / 4.5) % 2;
  talkers.forEach((hood, index) => {
    const on = index === who;
    hood.talking = on;
    if (on && Math.floor(time * 4) !== Math.floor((time - dt) * 4)) hood.syllable();
    hood.update(dt);
    if (!on) hood.head.rotation.x += Math.max(0, Math.sin(time * 2.4)) * 0.06;
    hood.arms[1].rotation.set(on ? -0.9 + Math.sin(time * 3.1 + index) * 0.3 : -0.25, 0, on ? -0.25 + Math.sin(time * 2.3) * 0.15 : -0.05);
    hood.arms[0].rotation.set(-0.7, 0, 0.15);
  });
  // the dancers: round and round, slowly, facing each other, swaying with the music
  turn += dt * 0.35;
  dancers.forEach((hood, index) => {
    const at = DANCERS[index >> 1], angle = turn * (index >> 1 ? -1 : 1) + (index & 1) * Math.PI, x = at.x + Math.sin(angle) * 0.3, z = at.z + Math.cos(angle) * 0.3;
    hood.position.set(x, CY, z); hood.rotation.y = angle + Math.PI;
    hood.update(dt);
    hood.body.rotation.z = groove.sway * 0.07;
    hood.head.rotation.x += groove.beat * 0.03;
    for (const [i, arm] of hood.arms.entries()) arm.rotation.set(-1.2 + (i === (index & 1) ? -0.25 : 0), 0, (i ? -1 : 1) * 0.35);
    for (const [i, left] of hood.legs.entries()) left.rotation.x = Math.sin(time * 2.2 + i * Math.PI) * 0.12;
  });
  // the waiter: from the bar round the tables and the booths, a pause at each
  const hood = waiter.g, to = WAITER_ROUND[next], dx = to.x - hood.position.x, dz = to.z - hood.position.z, distance = Math.hypot(dx, dz);
  if (pause > 0) { pause -= dt; leg *= 0.8; }
  else if (distance < 0.05) { pause = WAITER_ROUND[next].stop ? 1.6 : 0.3; next = (next + 1) % WAITER_ROUND.length; }
  else {
    const step = Math.min(distance, 0.85 * dt);
    hood.position.x += dx / distance * step; hood.position.z += dz / distance * step;
    let turnTo = Math.atan2(dx, dz) - hood.rotation.y; turnTo = Math.atan2(Math.sin(turnTo), Math.cos(turnTo));
    hood.rotation.y += turnTo * Math.min(1, dt * 8);
    leg += dt * 7;
  }
  hood.update(dt);
  hood.legs.forEach((left, i) => { left.rotation.x = Math.sin(leg + i * Math.PI) * 0.45 * (pause > 0 ? 0 : 1); });
  hood.arms[1].rotation.x = -Math.sin(leg + Math.PI) * 0.3 * (pause > 0 ? 0 : 1);
}
