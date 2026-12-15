import {
  BoxGeometry, type BufferGeometry, CylinderGeometry, type Material, MathUtils, type Mesh, MeshLambertMaterial, Object3D,
} from 'three';
import { isHigh, onQuality } from './graphics';
import { type Build, dice, pack, quietly, rbox } from './kit';
import { pooled } from './pooled';
import { boxLid, boxTray, nigiri as roundNigiri, plate as roundPlate, roundSlice } from './propsKitchen';
import { bakePainted, canvasTex, type Draw, G, mesh, painted, scene } from './render';
import { rand } from './util';

// Stacks hold up to 90 of these, so each draws in one call (and every one of a kind in the same call: pooled.ts).
// three.js draws a mesh once per face group, even when the groups share a material, so a box with a picture on top and
// plain sides would cost six. Instead each item has one texture: the top's picture, a few rows repeating its bottom
// edge (so it blurs into itself, as at the clamped edge it had before), then a strip of the side colour that every
// other face samples from its middle.
const GUTTER = 4, STRIP = 8;

/**
 * One material and geometry for an item: `geo`'s `top` groups show `draw` (w×h), the other faces `side`. `fit` lays
 * the same picture over another shape made the same way (High's rounder one), so both share the texture.
 */
function oneSkin({ geo, top, side, width, height, draw }: { geo: BufferGeometry; top: number[]; side: string; width: number; height: number; draw: Draw }) {
  const height2 = height + GUTTER + STRIP;
  const { tex } = canvasTex(width, height2, context => {
    draw(context, width, height);
    context.drawImage(context.canvas, 0, height - 1, width, 1, 0, height, width, GUTTER);
    context.fillStyle = side; context.fillRect(0, height + GUTTER, width, STRIP);
  });
  // Canvas row 0 is the texture's top (v = 1), so the picture spans v from 1 - h/H to 1 and the strip 0 to STRIP/H.
  const fit = (geo: BufferGeometry) => {
    const geometry2 = geo.clone(), uv = geometry2.attributes.uv, factor = height / height2, done = new Set<number>();
    for (const grp of geometry2.groups) {
      const onTop = top.includes(grp.materialIndex ?? 0);
      for (let i = grp.start; i < grp.start + grp.count; i++) {
        // a face's triangles share its vertices (but faces don't share theirs), so each is moved once
        const value2 = geometry2.index!.getX(i);
        if (done.has(value2)) continue;
        done.add(value2);
        uv.setXY(value2, onTop ? uv.getX(value2) : 0.5, onTop ? 1 - factor + uv.getY(value2) * factor : STRIP / 2 / height2);
      }
    }
    geometry2.clearGroups();
    return geometry2;
  };
  const geometry2 = fit(geo);
  return { geo: geometry2, mat: new MeshLambertMaterial({ map: tex }), fit };
}

// ---------- High and Low ----------
// Items come and go by the hundred, so rather than a High mesh beside each Low one (twice the meshes, and the game's
// luck), each item is one mesh that wears the Low look or the High one: the shape (and for some the material) is
// swapped when the graphics change (for every item in the scene), and as it's drawn (for any that weren't).
interface Look { geo: BufferGeometry; mat: Material }
const wearing = new WeakMap<Object3D, () => void>();
/** Dresses `m` in `low` or `high` for the graphics there are, now and from then on. */
function looks<Item extends Mesh>(model: Item, low: Look, high: Look) {
  const wear = () => {
    const look = isHigh() ? high : low;
    if (model.geometry !== look.geo) { model.geometry = look.geo; model.material = look.mat; }
  };
  wear();
  model.onBeforeRender = wear;
  wearing.set(model, wear);
  return model;
}
onQuality(() => scene.traverse(object => wearing.get(object)?.()));

/**
 * A bluefin tuna fillet's face, drawn on a round slice's cap (across the picture is across the fillet, up it towards the
 * tail): the dark blue skin down one long edge with a silver line and a layer of white fat under it, then the red flesh
 * with its white fat lines in chevrons pointing to the tail. In its colours: fresh, or cured.
 */
const filletFace = ({ flesh, deep, line, skin, sheen }: { flesh: string; deep: string; line: string; skin: string; sheen: string }) => (context: CanvasRenderingContext2D, width: number, height: number) => {
  context.save();
  context.beginPath(); context.arc(width / 2, height / 2, width / 2 - 1, 0, Math.PI * 2); context.clip();
  const canvasGradient = context.createLinearGradient(0, 0, width, 0); canvasGradient.addColorStop(0, deep); canvasGradient.addColorStop(0.55, flesh); canvasGradient.addColorStop(1, deep);
  context.fillStyle = canvasGradient; context.fillRect(0, 0, width, height);
  context.strokeStyle = line; context.lineWidth = 2.5; context.lineCap = 'round';
  const mid = width * 0.58;
  for (let y = -20; y < height + 40; y += 15) {
    context.beginPath(); context.moveTo(width * 0.22, y + 18); context.quadraticCurveTo(mid - 14, y + 4, mid, y); context.quadraticCurveTo(mid + 14, y + 6, width, y + 20); context.stroke();
  }
  context.lineWidth = 1.5; context.beginPath(); context.moveTo(mid, 0); context.lineTo(mid, height); context.stroke();
  context.fillStyle = 'rgba(255,240,242,.85)'; context.fillRect(width * 0.17, 0, width * 0.05, height);
  context.fillStyle = sheen; context.fillRect(width * 0.14, 0, width * 0.035, height);
  context.fillStyle = skin; context.fillRect(0, 0, width * 0.145, height);
  context.restore();
};
/** Pulls a round slice out into a block off the loin: longer than it's wide, narrowing towards the tail end (+x). */
function asFillet(geo: BufferGeometry, radius = 0.19) {
  const geometry2 = geo.clone(), point = geometry2.attributes.position, normal2 = geometry2.attributes.normal;
  for (let i = 0; i < point.count; i++) {
    const x = point.getX(i), width = 0.85 * (1 - 0.38 * Math.max(0, x / radius));
    point.setXYZ(i, x * 1.12, point.getY(i), point.getZ(i) * width);
    normal2.setXYZ(i, normal2.getX(i) / 1.12, normal2.getY(i), normal2.getZ(i) / width);
  }
  geometry2.normalizeNormals();
  return geometry2;
}
const fillet = oneSkin({ geo: asFillet(G.fillet), top: [1, 2], side: '#C62F48', width: 128, height: 128, draw: filletFace({ flesh: '#E23A57', deep: '#B81F3D', line: 'rgba(255,226,232,.8)', skin: '#16203A', sheen: '#6F8CB8' }) });
/** The same fillet out of the salt barrel: cured brown. */
const cured = oneSkin({ geo: asFillet(G.fillet), top: [1, 2], side: '#7A4626', width: 128, height: 128, draw: filletFace({ flesh: '#AE6A3E', deep: '#8A4E2C', line: 'rgba(242,214,178,.7)', skin: '#2B2622', sheen: '#8A7A6A' }) });

// box faces: +x, -x, +y (the top), -y, +z, -z
const bill = oneSkin({ geo: G.bill, top: [2], side: '#3FAE52', width: 128, height: 80, draw: (context, width, height) => {
  context.fillStyle = '#55C866'; context.fillRect(0, 0, width, height);
  context.strokeStyle = '#2E8C40'; context.lineWidth = 6; context.strokeRect(7, 7, width - 14, height - 14);
  context.fillStyle = '#2E8C40'; context.font = 'bold 48px sans-serif'; context.textAlign = 'center'; context.textBaseline = 'middle';
  context.fillText('$', width / 2, height / 2 + 3);
} });

/** High's items: the same pictures, on rounded shapes of the same size. */
const ROUND = quietly(() => ({
  fillet: fillet.fit(asFillet(roundSlice({ radius: 0.19, height: 0.08, second: 0.022 }))),
  cured: cured.fit(asFillet(roundSlice({ radius: 0.19, height: 0.08, second: 0.022 }))),
  bill: bill.fit(rbox({ width: 0.4, height: 0.06, depth: 0.24, radius: 0.012 })),
}));

// ---------- Fugu Chips (stage 3, chipPiles.ts) ----------
/** A Fugu Chip's face: a casino chip in its colour, white inlays round the rim and a ring inside them, and a puffer in
 *  the middle, spines out, looking right. */
const chipFace = (face: string, inlay: string, ink: string) => (context: CanvasRenderingContext2D, width: number, height: number) => {
  const x = width / 2, y = height / 2, right = width / 2;
  context.fillStyle = face; context.fillRect(0, 0, width, height);
  context.fillStyle = inlay;
  for (let i = 0; i < 8; i++) {
    context.save(); context.translate(x, y); context.rotate(i * Math.PI / 4); context.fillRect(-right * 0.13, -right * 0.99, right * 0.26, right * 0.24); context.restore();
  }
  context.strokeStyle = inlay; context.lineWidth = width * 0.035;
  context.beginPath(); context.arc(x, y, right * 0.64, 0, Math.PI * 2); context.stroke();
  // (the puffer: its tail fin, spines all round, the body, an eye)
  context.fillStyle = ink;
  context.beginPath(); context.moveTo(x - right * 0.22, y); context.lineTo(x - right * 0.48, y - right * 0.16); context.lineTo(x - right * 0.48, y + right * 0.16); context.fill();
  for (let i = 0; i < 12; i++) {
    const angle = i * Math.PI / 6, r0 = right * 0.26, r1 = right * 0.38, distance = 0.16;
    context.beginPath();
    context.moveTo(x + 0.04 * right + Math.cos(angle - distance) * r0, y + Math.sin(angle - distance) * r0);
    context.lineTo(x + 0.04 * right + Math.cos(angle) * r1, y + Math.sin(angle) * r1);
    context.lineTo(x + 0.04 * right + Math.cos(angle + distance) * r0, y + Math.sin(angle + distance) * r0);
    context.fill();
  }
  context.beginPath(); context.arc(x + 0.04 * right, y, right * 0.28, 0, Math.PI * 2); context.fill();
  context.fillStyle = inlay; context.beginPath(); context.arc(x + right * 0.16, y - right * 0.08, right * 0.08, 0, Math.PI * 2); context.fill();
  context.fillStyle = ink; context.beginPath(); context.arc(x + right * 0.18, y - right * 0.08, right * 0.04, 0, Math.PI * 2); context.fill();
};
/** A chip's size: across, and thick. */
export const CHIP_R = 0.11, CHIP_H = 0.03;
// (made quietly: these come after the scenery's luck is drawn, and mustn't change it)
const CHIPS = quietly(() => {
  const skin = ({ face, inlay, ink, side }: { face: string; inlay: string; ink: string; side: string }) => {
    const factor = oneSkin({ geo: new CylinderGeometry(CHIP_R, CHIP_R, CHIP_H, 20), top: [1, 2], side, width: 96, height: 96, draw: chipFace(face, inlay, ink) });
    return { low: factor, high: { geo: factor.fit(roundSlice({ radius: CHIP_R, height: CHIP_H, second: 0.006, seg: 20 })), mat: factor.mat } };
  };
  return { pink: skin({ face: '#E0567F', inlay: '#FFF4F6', ink: '#8E1F45', side: '#D04A72' }), gold: skin({ face: '#F2C14E', inlay: '#FFF8E2', ink: '#8A5A12', side: '#E0AE3C' }) };
});
/** A Fugu Chip, pink or gold. */
export function newChip(gold = false) {
  const factor = gold ? CHIPS.gold : CHIPS.pink;
  return pooled(looks(mesh({ geo: factor.low.geo, material: factor.low.mat }), factor.low, factor.high));
}

/** What a carried or stocked item is, so mixed stacks can be sorted at drop-offs. */
export type Kind = 'fish' | 'rice' | 'box' | 'bowl' | 'rrice' | 'cfish' | 'mush';
export const kindOf = (object: Object3D): Kind | undefined => object.userData.kind as Kind | undefined;

/** A fish slice (drawn as a block of bluefin tuna fillet), as it comes off the chopping block. */
export function newFillet() {
  const mesh2 = looks(mesh({ geo: fillet.geo, material: fillet.mat }), fillet, { geo: ROUND.fillet, mat: fillet.mat });
  mesh2.userData.kind = 'fish';
  return pooled(mesh2);
}

const sack = oneSkin({ geo: new BoxGeometry(0.3, 0.08, 0.24), top: [2], side: '#E6DBC0', width: 64, height: 64, draw: context => {
  context.fillStyle = '#F1E8D2'; context.fillRect(0, 0, 64, 64);
  context.fillStyle = '#C0392B'; context.fillRect(0, 26, 64, 12);
  context.fillStyle = '#FFFDF5'; context.font = 'bold 22px sans-serif'; context.textAlign = 'center'; context.textBaseline = 'middle';
  context.fillText('米', 32, 33);
} });
const roundSack = quietly(() => sack.fit(rbox({ width: 0.3, height: 0.08, depth: 0.24, radius: 0.032 })));

/** A bag of rice: enough for one plate. */
export function newRice() {
  const mesh2 = looks(mesh({ geo: sack.geo, material: sack.mat, x: 0, y: 0, z: 0, cast: true }), sack, { geo: roundSack, mat: sack.mat });
  mesh2.userData.kind = 'rice';
  return pooled(mesh2);
}

const boxGeo = new BoxGeometry(0.34, 0.08, 0.26), lidGeo = new BoxGeometry(0.35, 0.025, 0.27);
/** High: a rounded box, its lid banded with paper (cream on red; red on the premium menu's gold). */
const baked = (build: Build): Look => ({ geo: pack(build.pieces), mat: painted });
const BOX = quietly(() => ({
  tray: baked(boxTray()), lid: baked(boxLid(0xC0392B, 0xF4EBDD, 0xC0392B)), gold: baked(boxLid(0xF2C14E, 0xC0392B, 0xF2C14E)),
}));

/** A takeout box of sushi; `value` is its price. */
export function newBox({ value, premium }: { value: number; premium: boolean }) {
  const mesh2 = mesh({ geo: boxGeo, material: 0x22262B, x: 0, y: 0, z: 0, cast: true });
  looks(mesh2, { geo: boxGeo, mat: mesh2.material as Material }, BOX.tray);
  const lid = mesh({ geo: lidGeo, material: premium ? 0xF2C14E : 0xC0392B, x: 0, y: 0.045, z: 0 });
  mesh2.add(looks(lid, { geo: lidGeo, mat: lid.material as Material }, premium ? BOX.gold : BOX.lid));
  mesh2.userData.kind = 'box';
  mesh2.userData.value = value;
  return pooled(mesh2);
}

const bowlGeo = new CylinderGeometry(0.17, 0.11, 0.1, 14), stewGeo = new CylinderGeometry(0.155, 0.155, 0.01, 14);
const bitGeo = new BoxGeometry(0.05, 0.03, 0.05), capGeo = new CylinderGeometry(0.03, 0.075, 0.05, 9);
/** A bowl of chanko from the pot in the cellar (stage 3): rice and fish in it, and mushrooms too once there are some
 *  (`mush`, a bowl that sells for double). */
export function newBowl({ mush = false }: { mush?: boolean } = {}) {
  const mesh2 = mesh({ geo: bowlGeo, material: 0xA8322D, x: 0, y: 0, z: 0, cast: true });
  // (the stew a little over the bowl's top, not level with it: two faces at one height flicker)
  mesh2.add(mesh({ geo: stewGeo, material: mush ? 0xA8743E : 0xC98A3E, x: 0, y: 0.056, z: 0 }));
  for (const [x, z, color] of [[-0.05, 0.03, 0x6FAF4F], [0.06, -0.02, 0xF4F1EA], [0.0, -0.07, 0xE59A6B]] as const) mesh2.add(mesh({ geo: bitGeo, material: color, x, y: 0.068, z }));
  if (mush) mesh2.add(mesh({ geo: capGeo, material: 0x7A5236, x: 0.04, y: 0.075, z: 0.06 }));
  mesh2.userData.kind = 'bowl';
  mesh2.userData.mush = mush;
  return pooled(mesh2);
}

// The cellar's ingredients once a line has done its work: a ball of washed, dried rice; a salted fish, gone brown; a
// mushroom from the grow room.
const ballGeo = new CylinderGeometry(0.1, 0.12, 0.09, 10);
const stemGeo = new CylinderGeometry(0.035, 0.04, 0.08, 7), bigCapGeo = new CylinderGeometry(0.04, 0.13, 0.07, 10);
/** The rice ball's strip of nori: one shape for them all (pooled.ts draws a call for each shape), made off the luck. */
const noriGeo = quietly(() => new BoxGeometry(0.06, 0.092, 0.02), dice(0x2051));
/** Rice off the racks, ready for the pot. */
export function newReadyRice() {
  const mesh2 = mesh({ geo: ballGeo, material: 0xFFFBEF, x: 0, y: 0, z: 0, cast: true });
  // (each used to make its strip's shape afresh, which drew its name from the luck: drawn still, so the luck's the same)
  MathUtils.generateUUID();
  mesh2.add(mesh({ geo: noriGeo, material: 0x2E3A2E, x: 0, y: 0, z: 0.11 }));
  mesh2.userData.kind = 'rrice';
  return pooled(mesh2);
}
/** Fish out of the salt barrels: the market's fillet, cured brown. */
export function newCuredFish() {
  const mesh2 = looks(mesh({ geo: cured.geo, material: cured.mat, x: 0, y: 0, z: 0, cast: true }), cured, { geo: ROUND.cured, mat: cured.mat });
  mesh2.userData.kind = 'cfish';
  return pooled(mesh2);
}
/** A mushroom, picked. */
export function newMushroom() {
  const mesh2 = mesh({ geo: stemGeo, material: 0xEDE2CC, x: 0, y: 0, z: 0, cast: true });
  mesh2.add(mesh({ geo: bigCapGeo, material: 0x8C6542, x: 0, y: 0.06, z: 0 }));
  mesh2.userData.kind = 'mush';
  return pooled(mesh2);
}

export function newBill(value2: number) {
  const mesh2 = looks(mesh({ geo: bill.geo, material: bill.mat }), bill, { geo: ROUND.bill, mat: bill.mat });
  mesh2.userData.value = value2;
  mesh2.rotation.y = rand(-.15, .15);
  return pooled(mesh2);
}

/** Cash value carried by a bill mesh. */
export const billValue = (object: Object3D): number => object.userData.value as number;
export const addBillValue = (object: Object3D, value2: number) => { object.userData.value += value2; };

const plateGeo = new CylinderGeometry(0.2, 0.16, 0.035, 16);
const riceGeo = new BoxGeometry(0.09, 0.055, 0.15), fishGeo = new BoxGeometry(0.1, 0.025, 0.17);
const SALMON = 0xFF8A5C, TUNA = 0xD8394B;
/** The nigiri on a plate, baked into one mesh: rice, with its fish on top. */
const nigiri = (tops: number[]) => bakePainted(tops.flatMap((top2, i) => {
  const x = (i - (tops.length - 1) / 2) * 0.11;
  return [{ geo: riceGeo, c: 0xFFFDF5, at: [x, 0.045, 0] }, { geo: fishGeo, c: top2, at: [x, 0.085, 0] }];
}));
const NIGIRI = { plain: nigiri([SALMON, SALMON]), premium: nigiri([TUNA, SALMON, TUNA]) };
/** High: plates with a foot, a well and a line round the rim (navy on white, darker gold on gold), and rounder nigiri. */
const PLATE = quietly(() => ({
  plain: baked(roundPlate(0xF4F7FA, 0x2C4A6B)), premium: baked(roundPlate(0xF2C14E, 0xB8862A)),
  nigiri: baked(roundNigiri([SALMON, SALMON])), premiumNigiri: baked(roundNigiri([TUNA, SALMON, TUNA])),
}));

/** A sushi plate: two salmon nigiri, or three on a gold plate from the premium menu. `value` is its price. */
export function newPlate({ value, premium }: { value: number; premium: boolean }) {
  const point = mesh({ geo: plateGeo, material: premium ? 0xF2C14E : 0xF4F7FA, x: 0, y: 0, z: 0, cast: true });
  looks(point, { geo: plateGeo, mat: point.material as Material }, premium ? PLATE.premium : PLATE.plain);
  const mesh2 = mesh({ geo: premium ? NIGIRI.premium : NIGIRI.plain, material: painted });
  point.add(looks(mesh2, { geo: mesh2.geometry, mat: painted }, premium ? PLATE.premiumNigiri : PLATE.nigiri));
  point.userData.value = value;
  return pooled(point);
}
