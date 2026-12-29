import { CatmullRomCurve3, CylinderGeometry, DoubleSide, Group, type Material, Mesh, MeshLambertMaterial, type Object3D, PlaneGeometry, RepeatWrapping, TubeGeometry, Vector3 } from 'three';
import { cellar, CY } from './cellar';
import { MAMA_COUNTER as kitShapes, RISE, STOOLS, TABLE_SEAT, TABLES } from './ecs/cellarPlan';
import type { Person } from './characters';
import type { Hood } from './family';
import { apart, dice } from './kit';
import { canvasTex, G, mesh } from './render';
import { bubble } from './speech';
import type { Ruin } from './resto';
import type { Front } from './dining/counter';

const PANELLING_STEP_COUNT                       = 18;
export const NOREN_OF_STEP_COUNT                 = 6;
export const SHOP_NOREN_OF_STEP_COUNT            = 7;
export const BUILD_STEP_COUNT                    = 6;
export const BUILD_STEP_COUNT_2                  = 12;
export const WEB_ANGLE_LIMIT                     = 8;
export const WEB_FIRST_LIMIT                     = 8;
export const STAGE_OF_COUNT                      = 6;
export const LOOK_OF_COUNT                       = 8;
export const LOOK_OF_COUNT_2                     = 7;
export const DRESS_ST_LIMIT                      = 3;
export const DRESS_CLEARED_LIMIT                 = 3;
export const TAKER_THRESHOLD                     = 0.01;
export const TAKER_THRESHOLD_2                   = 0.12;
export const EATING_DINER_EAT_THRESHOLD          = 8.5;
export const UPD_RESTO_THRESHOLD_LIMIT           = 3;
export const UPD_RESTO_CHIPS_LIMIT               = 10;
export const LIT_THRESHOLD                       = 0.6;
export const UPD_RESTO_STALL_DOOR_OPEN_THRESHOLD = 0.5;
export const resto                               = apart(() => new Group(), dice(0x4E570));
cellar.add(resto);
export const compute = (x: number, y: number, z: number) => new Vector3(x, y, z);
export const lam     = (color: number, emissive = 0) => new MeshLambertMaterial({ color, emissive });

export const add = <Item extends Object3D>(object: Object3D, object2: Item) =>
{
    object.add(object2);

    return object2;
};

export function box({ object, material: model, x, y, z, sx, sy, sz, cast = true }: { object: Object3D; material: number | Material; x: number; y: number; z: number; sx: number; sy: number; sz: number; cast?: boolean })
{
    const mesh2 = add(object, mesh({ geo: G.box, material: model, x, y: CY + y, z, cast }));
    mesh2.scale.set(sx, sy, sz);

    return mesh2;
}

export function cyl({ object, material: model, x, y, z, radius, height, cast = true }: { object: Object3D; material: number | Material; x: number; y: number; z: number; radius: number; height: number; cast?: boolean })
{
    const mesh2 = add(object, mesh({ geo: G.cyl, material: model, x, y: CY + y, z, cast }));
    mesh2.scale.set(radius, height, radius);

    return mesh2;
}

export function ball({ object, material: model, x, y, z, sx, sy = sx, sz = sx }: { object: Object3D; material: number | Material; x: number; y: number; z: number; sx: number; sy?: number; sz?: number })
{
    const mesh2 = add(object, mesh({ geo: G.sphere, material: model, x, y: CY + y, z }));
    mesh2.scale.set(sx, sy, sz);

    return mesh2;
}

export function sign({ object, x, y, z, width, height, ry, draw, px = 220 }: { object: Object3D; x: number; y: number; z: number; width: number; height: number; ry: number; draw: (context: CanvasRenderingContext2D, width2: number, height2: number) => void; px?: number })
{
    const material2 = new MeshLambertMaterial({ map: canvasTex(Math.round(width * px), Math.round(height * px), draw).tex, side: DoubleSide });
    const mesh2     = add(object, new Mesh(new PlaneGeometry(width, height), material2));
    mesh2.position.set(x, CY + y, z);
    mesh2.rotation.y = ry;
    mesh2.receiveShadow = true;

    return mesh2;
}

export function plane({ object, material: material2, x, y, z, width, height, ry = 0 }: { object: Object3D; material: Material; x: number; y: number; z: number; width: number; height: number; ry?: number })
{
    const mesh2 = add(object, new Mesh(new PlaneGeometry(width, height), material2));
    mesh2.position.set(x, CY + y, z);
    mesh2.rotation.y = ry;
    mesh2.receiveShadow = true;

    return mesh2;
}

export function repeat(px: number, draw: (context: CanvasRenderingContext2D, width: number, height: number) => void)
{
    const tex2 = canvasTex(px, px, draw).tex;

    return (rx: number, ry: number) =>
    {
        const canvasTexture = tex2.clone();
        canvasTexture.wrapS = canvasTexture.wrapT = RepeatWrapping;
        canvasTexture.repeat.set(rx, ry);
        canvasTexture.needsUpdate = true;

        return canvasTexture;
    };
}

export function lantern({ object, material: material2, x, y, z, cord = 0.4 }: { object: Object3D; material: Material; x: number; y: number; z: number; cord?: number })
{
    ball({ object, material: material2, x, y, z, sx: 0.15, sy: 0.2, sz: 0.15 });

    for (const scale2 of [-1, 1])
    {
        cyl({ object, material: 0x1B1A1E, x, y: y + scale2 * 0.19, z, radius: 0.07, height: 0.035, cast: false });
    }

    cyl({ object, material: 0x1B1A1E, x, y: y + 0.2 + cord / 2, z, radius: 0.008, height: cord, cast: false });
}

export const sag = ({ vector, second, drop, count }: { vector: Vector3; second: Vector3; drop: number; count: number }) => Array.from({ length: count + 1 }, (_, i) =>
{
    const time    = i / count;
    const vector2 = vector.clone().lerp(second, time);
    vector2.y -= drop * 4 * time * (1 - time);

    return vector2;
});
export const wire = ({ object, pts, radius, color: color2 }: { object: Object3D; pts: Vector3[]; radius: number; color: number }) => add(object, mesh({ geo: new TubeGeometry(new CatmullRomCurve3(pts), pts.length * 2, radius, 4), material: color2 }));

// ---------- what it's made of ----------
export const matrix = {
    woodDark: lam(0x4A2C1E), stew:     lam(0xC9803A), tofu:     lam(0xF4F0E6), cabbage:  lam(0x7FB850), bowl:     lam(0xEDE6D8),
    paper:    new MeshLambertMaterial({ color: 0xFFF1D6, emissive: 0xFFC46A, emissiveIntensity: 0.9 }),
    red:      new MeshLambertMaterial({ color: 0xE0392B, emissive: 0xB0250F }),
};

export const panelling = repeat(128, (context, width, height) =>
{
    context.fillStyle = '#3E2016';
    context.fillRect(0, 0, width, height);

    for (let i = 0; i < PANELLING_STEP_COUNT; i++)
    {
        context.fillStyle = i % 2 ? 'rgba(20,8,4,.2)' : 'rgba(120,60,30,.1)';
        context.fillRect((i * 37) % width, 0, 2, height);
    }

    context.strokeStyle = '#D2AA4A';
    context.lineWidth = 3;
    context.strokeRect(12, 14, width - 24, height - 28);
});

export function bowlModel()
{
    const group = new Group();
    const plate = add(group, mesh({ geo: G.cyl, material: matrix.bowl, x: 0, y: 0.008, z: 0 }));
    plate.scale.set(0.1, 0.016, 0.1);
    const second = add(group, mesh({ geo: new CylinderGeometry(0.08, 0.05, 0.07, 12), material: matrix.bowl, x: 0, y: 0.05, z: 0, cast: true }));
    second.castShadow = true;
    const mesh2 = add(group, mesh({ geo: G.cyl, material: matrix.stew, x: 0, y: 0.083, z: 0 }));
    mesh2.scale.set(0.07, 0.005, 0.07);
    const tofu = add(group, mesh({ geo: G.box, material: matrix.tofu, x: 0.02, y: 0.088, z: 0.01 }));
    tofu.scale.set(0.035, 0.02, 0.035);
    const leaf = add(group, mesh({ geo: G.box, material: matrix.cabbage, x: -0.025, y: 0.088, z: -0.01 }));
    leaf.scale.set(0.04, 0.012, 0.03);

    return group;
}

const TOP        = kitShapes.h + 0.065;
export const LX0 = kitShapes.x0 + 0.2;
const LX1        = kitShapes.x1 - 0.2;
const LZ0        = kitShapes.z0 + 0.2;
export const LZ1 = kitShapes.z1 - 0.2;
const FOOT       = compute(RISE.x, CY + TOP, LZ0);
// Up through the slot, then back to the belt.
const WAY_UP       = [compute(RISE.x, CY + TOP - 0.3, RISE.z), compute(RISE.x, CY + TOP, RISE.z), FOOT];
const LOOP         = [FOOT, compute(LX0, CY + TOP, LZ0), compute(LX0, CY + TOP, LZ1), compute(LX1, CY + TOP, LZ1), compute(LX1, CY + TOP, LZ0), FOOT];
const lengthOf     = (way: Vector3[]) => way.slice(1).reduce((total, vector, i) => total + vector.distanceTo(way[i]), 0);
export const CHUTE = lengthOf(WAY_UP);
export const LAP   = lengthOf(LOOP);

export function along(distance: number, out: Vector3)
{
    if (distance < CHUTE)
    {
        return pointOn(WAY_UP, distance, out);
    }

    return pointOn(LOOP, (distance - CHUTE) % LAP, out);
}

function pointOn(way: Vector3[], distance: number, out: Vector3)
{
    let left = distance;

    for (let i = 1; i < way.length; i++)
    {
        const length = way[i].distanceTo(way[i - 1]);

        if (left <= length)
        {
            return out.copy(way[i - 1]).lerp(way[i], left / length);
        }

        left -= length;
    }

    return out.copy(FOOT);
}

export const BELT_V = 0.32;
export const GAP    = 0.34;
export const LAPS   = 2;
// ---------- the diners ----------
interface Seat { x: number; z: number; face: number; top: number; counter: boolean }

export const SEATS: Seat[] = [
    ...STOOLS.map(point => ({ x: point.x, z: point.z, face: Math.PI, top: 0.65, counter: true })),
    ...TABLES.flatMap(point => [
        { x: point.x - TABLE_SEAT, z: point.z, face: Math.PI / 2, top: 0.48, counter: false },
        { x: point.x + TABLE_SEAT, z: point.z, face: -Math.PI / 2, top: 0.48, counter: false },
    ]),
];
export const ORDER = [1, 3, 5, 6, 0, 2, 4, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20];
export interface Diner { p: Person; seat: Seat; eat: number; t: number }

export interface Built {
    diners: Diner[]; mama: Hood; bowls: { o: Group; d: number }[]; looks: Group[];
    plain: Front;
    stallB: Group; tapeWhole: Object3D; tapeTorn: Object3D; bulb: Mesh; bulbOn: Material; bulbOff: Material; leak: Mesh;

    tables: { proper: Group; others: Group; meals: Group }; stools: Group; noren: Mesh; norens: Material[]; shopNoren: Mesh; shopNorens: Material[]; ruin: Ruin;
    says: ReturnType<typeof bubble>; opened: boolean;

    middle: Object3D;
}
export const OPENING = 'Open for business, dear.';
