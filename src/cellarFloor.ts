import { RING as RING_SPOT, VAULT as VAULT_SPOT } from './ecs/cellarFurniture';
import { CELLAR_BINS } from './ecs/bins';
import * as floorPlan from './ecs/cellarPlan';
import { Group, type Material, MeshLambertMaterial, type Object3D, Vector3 } from 'three';
import { floorSheet, type FloorPicture } from './cellarFloor/sheet';
import { OFFICE_MIDDLE } from './ecs/cellarPlan';
import { apart, dice } from './kit';
import { ARENA, CELLAR_Y } from './layout';
import { G, mat, mesh, scene } from './render';

export const ON_THRESHOLD                = 0.01;
export const CELLAR_RADIUS_THRESHOLD     = 0.62;
export const CELLAR_DISTANCE_THRESHOLD   = 0.75;
export const CELLAR_DISTANCE_THRESHOLD_2 = 3.6;
export const CELLAR_THRESHOLD            = 0.8;
export const CELLAR_RADIUS_THRESHOLD_2   = 0.45;
export const CELLAR_TIME_THRESHOLD       = 2.6;
export const CELLAR_HEIGHT_THRESHOLD     = 0.5;
export const CLEAR_THRESHOLD             = 0.2;
export const BENCH_TOP_STEP_COUNT        = 3;
export const CELLAR_STEP_COUNT           = 4;
export const CELLAR_SCALE_COUNT          = 4;
export const CELLAR_PLACES_COUNT         = 8;
export const CELLAR_STEP_COUNT_2         = 8;
export const FRESCO_STEP_COUNT           = 70;
export const PUFFER_STEP_COUNT           = 18;
export const WOOD_TOP_STEP_COUNT         = 9;
export const CELLAR_SCALE_COUNT_2        = 3;
export const CELLAR_INDEX_LIMIT          = 10;
export const NAME_STEP_COUNT             = 6;
export const WRAP_STEP_COUNT             = 90;
export const CELLAR_X_THRESHOLD          = 1.06;
export const CELLAR_SCALE_COUNT_3        = 6;
export const TOFU_COLOR_VALUE            = 0xF4F1EA;
export const CELLAR_STEP_COUNT_3         = 18;
export const CELLAR_SCALE_COUNT_4        = 16;
export const CHALK_THRESHOLD_VALUE       = 4;
export const CELLAR_BUILD2_COUNT         = 4;
export const CELLAR_BUILD2_COUNT_2       = 9;
export const CELLAR_BUILD2_COUNT_3       = 5;
export const CELLAR_DZ_THRESHOLD         = 0.5;
export const CELLAR_BUILD_COUNT_2        = 6;
export const CELLAR_BUILD_COUNT_3        = 3;
export const VELVET_STEP_COUNT           = 8;
export const IOU_BOARD_STEP_COUNT        = 14;
export const CELLAR_STEP_COUNT_4         = 0.95;
export const BANQUETTE_POSITION_COUNT    = 7;
export const CELLAR_SCALE_COUNT_5        = 5;
export const CELLAR_ROTATION_COUNT       = 6;
export const CELLAR_SCALE_COUNT_6        = 7;
export const CELLAR_INDEX_LIMIT_2        = 15;
export const CELLAR_STEP_COUNT_5         = 6;
export const CELLAR_INDEX_LIMIT_3        = 4;
export const CELLAR_THRESHOLD_VALUE      = 6;
export const CELLAR_STEP_COUNT_6         = 5;
export const CELLAR_STEP_COUNT_7         = 3;
export const CELLAR_X_THRESHOLD_2        = 0.34;
export const CELLAR_Y_THRESHOLD          = 6.6;
export const SHOW_VENUE_TIME_LIMIT       = 3;
export const OCCLUDE_NY_THRESHOLD        = 0.7;
export const OCCLUDE_HEIGHT_THRESHOLD    = 0.04;
export { CABINET, DAIS, GUESTS, PLANT, RACK, SACKS, TANK } from './ecs/cellarFurniture';
export { cellarWay, LADDER_FOOT, LADDER_PAD, roomAt } from './ecs/cellarPlan';
export const CY      = CELLAR_Y;
export const compute = (x: number, y: number, z: number) => new Vector3(x, y, z);
export type Rect = typeof ARENA;
export const RING         = compute(RING_SPOT.x, CY, RING_SPOT.z);
export const RING_TOP     = 0.6;
export const RING_HALF    = RING_SPOT.half;
export const RING_FOOT    = RING_SPOT.foot;
export const RING_R       = 2.6;
export const BEAM_R       = floorPlan.LADDER_BEAM;
export const LADDER       = compute(floorPlan.LADDER.x, CY, floorPlan.LADDER.z);
export const KITCHEN_BINS = CELLAR_BINS.map(({ x, y, z }) => compute(x, y, z));
export const OFFICE       = compute(OFFICE_MIDDLE.x, CY, OFFICE_MIDDLE.z);
export const VAULT        = compute(VAULT_SPOT.x, CY, VAULT_SPOT.z);
export const LIFT_H       = 4.6;
export const LIFT_LOOP    = { front: 0.25, back: -0.25, bottom: 1.6, top: LIFT_H - 0.45 };
export const POT_TOP      = 1.43;
// ---------- materials ----------
export const WOOD       = 0x8A5A3B;
export const WOOD_DARK  = 0x5B3424;
export const PILE       = 0x4A3A30;
export const STRAW      = 0xD9C47E;
export const IRON       = 0x2E2E33;
export const STEEL_DARK = 0x4B5257;
// Glowing materials (lanterns, the hearth's fire, the hatch's daylight): lit only in the cellar's light.
export const glow          = (color: number, emissive: number) => new MeshLambertMaterial({ color, emissive, emissiveIntensity: 1 });
export const LANTERN_RED   = glow(0xE0392B, 0xB0250F);
export const LANTERN_PAPER = glow(0xFFF1D6, 0xFFC46A);

export const add = <Item extends Object3D>(parent: Object3D, object: Item) =>
{
    parent.add(object);

    return object;
};

export const box = ({ parent, color: color2, x, y, z, sx, sy, sz, cast = true }: { parent: Object3D; color: number | Material; x: number; y: number; z: number; sx: number; sy: number; sz: number; cast?: boolean }) =>
{
    const mesh2 = add(parent, mesh({ geo: G.box, material: color2, x, y, z, cast }));
    mesh2.scale.set(sx, sy, sz);

    return mesh2;
};

export const log = ({ parent, color: color2, x, y, z, radius, height, cast = true }: { parent: Object3D; color: number; x: number; y: number; z: number; radius: number; height: number; cast?: boolean }) =>
{
    const mesh2 = add(parent, mesh({ geo: G.log, material: color2, x, y, z, cast }));
    mesh2.scale.set(radius, height, radius);

    return mesh2;
};

export const toBuild: (() => void)[] = [];

export const later = (callback: () => void) =>
{
    toBuild.push(callback);
};

// The whole cellar, hidden until stage 3. Everything in it is placed in world coordinates (y from CY).
export const cellar = new Group();
cellar.visible = false;
cellar.userData.below = true;
scene.add(cellar);

export const parts = {
    bleachers: new Group(), tier: new Group(), vip: new Group(), drums: new Group(), grow: new Group(), hidden: new Group(),

    ...apart(() => ({ den: new Group(), denHidden: new Group() }), dice(0xDE4)),
};
Object.values(parts).forEach(group =>
{
    group.visible = false;
    cellar.add(group);
});
parts.hidden.visible = parts.denHidden.visible = true;

// ---------- the rooms ----------
const SIDE = mat(0x3A2C22);

const FLOOR_DEPTH = 0.4;
// So the ground's sides never blink through the picture on top.
const UNDER_PICTURE = 0.002;

export function floor({ radius, tex, pad = 0.3, parent = cellar }: { radius: Rect; tex: FloorPicture; pad?: number; parent?: Object3D })
{
    const area   = { x0: radius.x0 - pad, x1: radius.x1 + pad, z0: radius.z0 - pad, z1: radius.z1 + pad };
    const middle = { x: (area.x0 + area.x1) / 2, y: CY - FLOOR_DEPTH / 2 - UNDER_PICTURE, z: (area.z0 + area.z1) / 2 };
    add(parent, floorSheet(tex, area, CY));
    box({ parent, color: SIDE, ...middle, sx: area.x1 - area.x0, sy: FLOOR_DEPTH, sz: area.z1 - area.z0, cast: false });
}

export type Side = 'n' | 's' | 'e' | 'w';
